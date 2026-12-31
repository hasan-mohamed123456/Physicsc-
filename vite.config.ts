import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  const isNativeBuild =
    process.env.DISABLE_PWA === 'true' || Boolean(process.env.TAURI_ENV_PLATFORM);

  return {
    plugins: [
      react(),
      tailwindcss(),
      !isNativeBuild &&
        VitePWA({
          registerType: 'autoUpdate',
          injectRegister: false,
          includeAssets: ['favicon.png', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'],
          manifest: {
            id: '/',
            name: 'PHYSICS LAB — المختبر التفاعلي',
            short_name: 'PHYSICS LAB',
            description: 'مختبر الفيزياء التفاعلي ثلاثي الأبعاد لطلاب الثالث المتوسط والسادس العلمي في العراق.',
            theme_color: '#071120',
            background_color: '#071120',
            display: 'standalone',
            dir: 'rtl',
            lang: 'ar',
            start_url: '/',
            scope: '/',
            icons: [
              {
                src: '/icon-192.png',
                sizes: '192x192',
                type: 'image/png',
                purpose: 'any',
              },
              {
                src: '/icon-512.png',
                sizes: '512x512',
                type: 'image/png',
                purpose: 'any maskable',
              },
            ],
          },
          workbox: {
            skipWaiting: true,
            clientsClaim: true,
            cleanupOutdatedCaches: true,
            globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
            maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          },
          devOptions: {
            enabled: false,
          },
        }),
      // Copies src/assets into dist/ so root-relative URLs still resolve in production builds.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Ensures native WebViews (Tauri/Capacitor) immediately unregister legacy cached SWs.
      {
        name: 'native-sw-guard',
        apply: 'build',
        enforce: 'post',
        closeBundle: {
          order: 'post',
          handler(error?: Error): void {
            if (error) {
              return;
            }
            const distDir = path.resolve(import.meta.dirname, 'dist');
            if (!fs.existsSync(distDir)) {
              return;
            }
            const swPath = path.resolve(distDir, 'sw.js');
            const selfDestructBody = [
              '  self.addEventListener("install", function () { self.skipWaiting(); });',
              '  self.addEventListener("activate", function (event) {',
              '    event.waitUntil((async function () {',
              '      try { var keys = await caches.keys(); await Promise.all(keys.map(function (k) { return caches.delete(k); })); } catch (e) {}',
              '      try { await self.registration.unregister(); } catch (e) {}',
              '      try { var list = await self.clients.matchAll({ type: "window" }); for (var i = 0; i < list.length; i++) { list[i].navigate(list[i].url); } } catch (e) {}',
              '    })());',
              '  });',
            ].join('\n');

            if (!fs.existsSync(swPath)) {
              fs.writeFileSync(
                swPath,
                `// Native WebView self-destruct guard (PWA disabled)\n${selfDestructBody}\n`,
                'utf8',
              );
              return;
            }

            const originalSw = fs.readFileSync(swPath, 'utf8');
            if (originalSw.includes('Native WebView self-destruct guard')) {
              return;
            }
            const guard = [
              '// Native WebView self-destruct guard: clear legacy SW caches in Tauri/Capacitor',
              'if (self.location.hostname === "tauri.localhost" || self.location.hostname.endsWith(".localhost") || (self.location.hostname === "localhost" && !self.location.port) || self.location.protocol === "capacitor:" || self.location.protocol === "tauri:") {',
              selfDestructBody,
              '} else {',
              '',
            ].join('\n');
            fs.writeFileSync(swPath, `${guard}${originalSw}\n}\n`, 'utf8');
          },
        },
      },
    ].filter(Boolean),
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
