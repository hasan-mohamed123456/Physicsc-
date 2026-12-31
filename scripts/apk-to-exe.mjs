#!/usr/bin/env node
/**
 * Converts a built Capacitor Android APK (or its extracted web bundle)
 * directly into a Windows EXE using Tauri v2.
 *
 * Usage:
 *   node scripts/apk-to-exe.mjs <path-to-app.apk>
 *   node scripts/apk-to-exe.mjs --extract-only <path-to-app.apk>
 *   node scripts/apk-to-exe.mjs --verify-only
 */

import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const OVERRIDE_CONFIG_PATH = path.join(ROOT_DIR, 'src-tauri', '.tauri-apk-override.json');

const NATIVE_SW_SELF_DESTRUCT = `// Native WebView self-destruct guard: clear legacy SW caches
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (event) {
  event.waitUntil((async function () {
    try {
      var keys = await caches.keys();
      await Promise.all(keys.map(function (k) { return caches.delete(k); }));
    } catch (e) {}
    try { await self.registration.unregister(); } catch (e) {}
    try {
      var list = await self.clients.matchAll({ type: "window" });
      for (var i = 0; i < list.length; i++) { list[i].navigate(list[i].url); }
    } catch (e) {}
  })());
});
`;

function findEocdOffset(buf) {
  const minOffset = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= minOffset; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      return i;
    }
  }
  throw new Error('Invalid APK/ZIP archive: End of Central Directory signature not found.');
}

function extractApkWebAssets(apkPath, outDir) {
  const resolvedApk = path.resolve(process.cwd(), apkPath);
  if (!fs.existsSync(resolvedApk)) {
    throw new Error(`APK file not found: ${resolvedApk}`);
  }

  const buf = fs.readFileSync(resolvedApk);
  const eocdOffset = findEocdOffset(buf);
  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);

  if (fs.existsSync(outDir)) {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
  fs.mkdirSync(outDir, { recursive: true });

  const prefix = 'assets/public/';
  let offset = cdOffset;
  let extractedCount = 0;

  for (let i = 0; i < totalEntries; i++) {
    const sig = buf.readUInt32LE(offset);
    if (sig !== 0x02014b50) {
      throw new Error(`Invalid Central Directory header at offset ${offset}`);
    }

    const compressionMethod = buf.readUInt16LE(offset + 10);
    const compressedSize = buf.readUInt32LE(offset + 20);
    const fileNameLen = buf.readUInt16LE(offset + 28);
    const extraLen = buf.readUInt16LE(offset + 30);
    const commentLen = buf.readUInt16LE(offset + 32);
    const localHeaderOffset = buf.readUInt32LE(offset + 42);

    const fileName = buf.toString('utf8', offset + 46, offset + 46 + fileNameLen);
    offset += 46 + fileNameLen + extraLen + commentLen;

    if (!fileName.startsWith(prefix) || fileName.endsWith('/')) {
      continue;
    }

    const relPath = fileName.slice(prefix.length);
    if (!relPath) continue;

    const targetPath = path.resolve(outDir, relPath);
    if (!targetPath.startsWith(outDir + path.sep) && targetPath !== outDir) {
      throw new Error(`Blocked unsafe ZIP path: ${fileName}`);
    }

    const lfhSig = buf.readUInt32LE(localHeaderOffset);
    if (lfhSig !== 0x04034b50) {
      throw new Error(`Invalid Local File Header for ${fileName}`);
    }
    const lfhNameLen = buf.readUInt16LE(localHeaderOffset + 26);
    const lfhExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + lfhNameLen + lfhExtraLen;
    const compressedData = buf.subarray(dataStart, dataStart + compressedSize);

    let fileData;
    if (compressionMethod === 0) {
      fileData = compressedData;
    } else if (compressionMethod === 8) {
      fileData = zlib.inflateRawSync(compressedData);
    } else {
      throw new Error(`Unsupported ZIP compression method (${compressionMethod}) for ${fileName}`);
    }

    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, fileData);
    extractedCount++;
  }

  if (extractedCount === 0) {
    throw new Error('No Capacitor web assets (assets/public/*) were found inside this APK.');
  }

  // Ensure any sw.js inside the extracted bundle cannot cache stale files in WebView2
  fs.writeFileSync(path.join(outDir, 'sw.js'), NATIVE_SW_SELF_DESTRUCT, 'utf8');
  return extractedCount;
}

function verifyDist() {
  const indexHtml = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(indexHtml)) {
    throw new Error(`dist/index.html is missing at ${indexHtml}`);
  }
  const html = fs.readFileSync(indexHtml, 'utf8');
  if (!html.includes('<div id="root">')) {
    throw new Error('dist/index.html does not look like a valid PHYSICS LAB bundle.');
  }
  const assetsDir = path.join(DIST_DIR, 'assets');
  const assetFiles = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir) : [];
  if (assetFiles.length === 0) {
    throw new Error('dist/assets is empty; cannot build EXE from incomplete APK bundle.');
  }
  console.log(`[apk-to-exe] Verified dist bundle (${assetFiles.length} asset files, index.html ready).`);
}

function findLatestApk(dir) {
  if (!fs.existsSync(dir)) return null;
  const candidates = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isFile() && entry.name.toLowerCase().endsWith('.apk')) {
      candidates.push(full);
    }
  }
  return candidates[0] || null;
}

function runCommand(cmd) {
  console.log(`[apk-to-exe] > ${cmd}`);
  execSync(cmd, { cwd: ROOT_DIR, stdio: 'inherit' });
}

function main() {
  const args = process.argv.slice(2);

  if (args.includes('--verify-only')) {
    verifyDist();
    return;
  }

  const extractOnly = args.includes('--extract-only');
  const positional = args.filter((a) => !a.startsWith('--'));
  let apkPath = positional[0];

  if (!apkPath) {
    apkPath =
      findLatestApk(path.join(ROOT_DIR, 'release-artifacts')) ||
      findLatestApk(ROOT_DIR) ||
      findLatestApk(path.join(ROOT_DIR, 'android', 'app', 'build', 'outputs', 'apk', 'debug'));
  }

  if (!apkPath) {
    console.error(
      'Usage: node scripts/apk-to-exe.mjs <path-to-file.apk>\n' +
        'Place your .apk file in the project folder or pass its path as an argument.'
    );
    process.exit(1);
  }

  console.log(`[apk-to-exe] Extracting web bundle from APK: ${apkPath}`);
  const count = extractApkWebAssets(apkPath, DIST_DIR);
  console.log(`[apk-to-exe] Extracted ${count} files from APK assets/public into dist/.`);
  verifyDist();

  if (extractOnly) {
    return;
  }

  if (process.platform !== 'win32') {
    console.log(
      '[apk-to-exe] Extracted APK assets into dist/ cleanly. Run this on Windows (or via GitHub Actions) to compile the .exe installer.'
    );
    return;
  }

  fs.writeFileSync(
    OVERRIDE_CONFIG_PATH,
    JSON.stringify({
      build: {
        beforeBuildCommand: 'node scripts/apk-to-exe.mjs --verify-only',
      },
    }),
    'utf8'
  );

  try {
    try {
      runCommand('cargo clean --manifest-path src-tauri/Cargo.toml -p physics-lab --release');
    } catch {
      // Ignore if target/release does not exist yet
    }
    runCommand(`npx tauri build --bundles nsis --config "${OVERRIDE_CONFIG_PATH}"`);

    const outDir = path.join(ROOT_DIR, 'release-artifacts');
    fs.mkdirSync(outDir, { recursive: true });
    const nsisDir = path.join(ROOT_DIR, 'src-tauri', 'target', 'release', 'bundle', 'nsis');
    if (fs.existsSync(nsisDir)) {
      const setupExe = fs.readdirSync(nsisDir).find((f) => f.toLowerCase().endsWith('.exe'));
      if (setupExe) {
        fs.copyFileSync(
          path.join(nsisDir, setupExe),
          path.join(outDir, 'PHYSICS-LAB-windows-setup.exe')
        );
      }
    }
    const portableExe = path.join(ROOT_DIR, 'src-tauri', 'target', 'release', 'physics-lab.exe');
    if (fs.existsSync(portableExe)) {
      fs.copyFileSync(portableExe, path.join(outDir, 'PHYSICS-LAB-windows-portable.exe'));
    }
    console.log('[apk-to-exe] Done! Windows EXE files saved inside release-artifacts/.');
  } finally {
    if (fs.existsSync(OVERRIDE_CONFIG_PATH)) {
      fs.unlinkSync(OVERRIDE_CONFIG_PATH);
    }
  }
}

main();
