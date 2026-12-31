import * as THREE from 'three';

/**
 * Generates crisp sunlit procedural PBR CanvasTextures for PHYSICS LAB.
 * Zero external image/network dependencies — works 100% offline.
 */

export function createLabMatTexture(theme: 'light' | 'dark' = 'dark'): THREE.CanvasTexture {
  const isLight = theme === 'light';
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // ESD anti-static precision drafting mat harmonized with app theme
  const grad = ctx.createRadialGradient(size / 2, size / 2, 80, size / 2, size / 2, size * 0.78);
  if (isLight) {
    grad.addColorStop(0, '#f8fbff');
    grad.addColorStop(0.6, '#ebf2fb');
    grad.addColorStop(1, '#dbe6f5');
  } else {
    grad.addColorStop(0, '#0f2344');
    grad.addColorStop(0.55, '#0a1932');
    grad.addColorStop(1, '#050d1c');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Delicate matte ESD micro-texture grain
  for (let i = 0; i < 8000; i++) {
    const gx = (i * 197.3) % size;
    const gy = (i * 353.7) % size;
    ctx.fillStyle = isLight
      ? i % 2 === 0
        ? 'rgba(37, 99, 235, 0.025)'
        : 'rgba(15, 23, 42, 0.022)'
      : i % 2 === 0
        ? 'rgba(56, 189, 248, 0.022)'
        : 'rgba(2, 6, 23, 0.08)';
    ctx.fillRect(gx, gy, 2, 2);
  }

  // Ultra-fine millimeter grid
  ctx.strokeStyle = isLight ? 'rgba(37, 99, 235, 0.09)' : 'rgba(56, 189, 248, 0.11)';
  ctx.lineWidth = 1;
  const stepSmall = size / 40;
  for (let i = 0; i <= 40; i++) {
    const p = i * stepSmall;
    ctx.beginPath();
    ctx.moveTo(p, 26);
    ctx.lineTo(p, size - 26);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(26, p);
    ctx.lineTo(size - 26, p);
    ctx.stroke();
  }

  // Major crisp centimeter grid
  ctx.strokeStyle = isLight ? 'rgba(37, 99, 235, 0.22)' : 'rgba(56, 189, 248, 0.28)';
  ctx.lineWidth = 1.5;
  const stepMajor = size / 8;
  for (let i = 1; i < 8; i++) {
    const p = i * stepMajor;
    ctx.beginPath();
    ctx.moveTo(p, 26);
    ctx.lineTo(p, size - 26);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(26, p);
    ctx.lineTo(size - 26, p);
    ctx.stroke();
  }

  // Luminous intersection ticks at major grid nodes
  ctx.fillStyle = isLight ? 'rgba(37, 99, 235, 0.45)' : 'rgba(125, 211, 252, 0.58)';
  for (let xi = 1; xi < 8; xi++) {
    for (let yi = 1; yi < 8; yi++) {
      ctx.beginPath();
      ctx.arc(xi * stepMajor, yi * stepMajor, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Center precision alignment reticle
  ctx.strokeStyle = isLight ? 'rgba(37, 99, 235, 0.42)' : 'rgba(56, 189, 248, 0.52)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 28, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(size / 2 - 46, size / 2);
  ctx.lineTo(size / 2 - 14, size / 2);
  ctx.moveTo(size / 2 + 14, size / 2);
  ctx.lineTo(size / 2 + 46, size / 2);
  ctx.moveTo(size / 2, size / 2 - 46);
  ctx.lineTo(size / 2, size / 2 - 14);
  ctx.moveTo(size / 2, size / 2 + 14);
  ctx.lineTo(size / 2, size / 2 + 46);
  ctx.stroke();

  // Crisp double-line precision perimeter frame
  ctx.strokeStyle = isLight ? 'rgba(37, 99, 235, 0.55)' : 'rgba(37, 99, 235, 0.72)';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(20, 20, size - 40, size - 40);
  ctx.strokeStyle = isLight ? 'rgba(59, 130, 246, 0.32)' : 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(30, 30, size - 60, size - 60);

  // Corner calibration brackets
  ctx.strokeStyle = isLight ? '#2563eb' : '#38bdf8';
  ctx.lineWidth = 4.5;
  const bl = 38;
  const inset = 20;
  const corners: [number, number, number, number][] = [
    [inset, inset, 1, 1],
    [size - inset, inset, -1, 1],
    [inset, size - inset, 1, -1],
    [size - inset, size - inset, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * bl, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * bl);
    ctx.stroke();
  }

  // Sharp ruler ticks & CM numerals along top and bottom edges
  ctx.fillStyle = isLight ? 'rgba(30, 64, 175, 0.78)' : 'rgba(186, 230, 253, 0.84)';
  ctx.strokeStyle = isLight ? 'rgba(37, 99, 235, 0.48)' : 'rgba(56, 189, 248, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.font = '600 15px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  for (let i = 1; i < 8; i++) {
    const x = i * stepMajor;
    ctx.beginPath();
    ctx.moveTo(x, 20);
    ctx.lineTo(x, 38);
    ctx.moveTo(x, size - 20);
    ctx.lineTo(x, size - 38);
    ctx.stroke();
    ctx.fillText(`${i * 10}`, x, 54);
    ctx.fillText(`${i * 10}`, x, size - 44);
  }
  for (let i = 1; i < 40; i++) {
    const x = i * stepSmall;
    ctx.beginPath();
    ctx.moveTo(x, 20);
    ctx.lineTo(x, 28);
    ctx.moveTo(x, size - 20);
    ctx.lineTo(x, size - 28);
    ctx.stroke();
  }

  // Technical workbench engraving
  ctx.textAlign = 'left';
  ctx.fillStyle = isLight ? 'rgba(30, 64, 175, 0.62)' : 'rgba(125, 211, 252, 0.72)';
  ctx.font = '600 15px "IBM Plex Mono", monospace';
  ctx.fillText('PHYSICS LAB 3 · ESD WORKBENCH', 48, size - 44);
  ctx.textAlign = 'right';
  ctx.fillText('OHM ENGINE · SCALE 1:10', size - 48, size - 44);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Brushed anodized laboratory slab texture (porcelain silver in light mode, dark navy in dark mode).
 */
export function createOakWoodTexture(theme: 'light' | 'dark' = 'dark'): THREE.CanvasTexture {
  const isLight = theme === 'light';
  const width = 1024;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const baseGrad = ctx.createLinearGradient(0, 0, width, height);
  if (isLight) {
    baseGrad.addColorStop(0, '#dde7f4');
    baseGrad.addColorStop(0.5, '#eaf1fa');
    baseGrad.addColorStop(1, '#d3e0f0');
  } else {
    baseGrad.addColorStop(0, '#0c1a33');
    baseGrad.addColorStop(0.5, '#102446');
    baseGrad.addColorStop(1, '#09152a');
  }
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  // Machined horizontal brushed grain
  for (let y = 0; y < height; y += 2) {
    const wave = Math.sin(y * 0.37) * 0.5 + Math.cos(y * 1.19) * 0.5;
    if (isLight) {
      ctx.fillStyle =
        wave > 0
          ? `rgba(255, 255, 255, ${(0.08 + wave * 0.08).toFixed(4)})`
          : `rgba(30, 58, 138, ${(0.015 + -wave * 0.025).toFixed(4)})`;
    } else {
      ctx.fillStyle =
        wave > 0
          ? `rgba(56, 189, 248, ${(0.015 + wave * 0.025).toFixed(4)})`
          : `rgba(2, 6, 23, ${(0.04 + -wave * 0.05).toFixed(4)})`;
    }
    ctx.fillRect(0, y, width, 1);
  }

  // Subtle architectural panel seams
  ctx.fillStyle = isLight ? 'rgba(148, 163, 184, 0.35)' : 'rgba(2, 6, 23, 0.5)';
  for (let s = 1; s < 4; s++) {
    ctx.fillRect(0, (s * height) / 4, width, 2);
  }
  ctx.fillStyle = isLight ? 'rgba(255, 255, 255, 0.5)' : 'rgba(56, 189, 248, 0.14)';
  for (let s = 1; s < 4; s++) {
    ctx.fillRect(0, (s * height) / 4 + 2, width, 1);
  }

  // Soft diagonal specular band
  const sheen = ctx.createLinearGradient(0, 0, width, height);
  sheen.addColorStop(0, isLight ? 'rgba(255, 255, 255, 0.25)' : 'rgba(56, 189, 248, 0.09)');
  sheen.addColorStop(0.48, 'rgba(56, 189, 248, 0)');
  sheen.addColorStop(1, isLight ? 'rgba(37, 99, 235, 0.07)' : 'rgba(37, 99, 235, 0.08)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, width, height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Seamless studio floor texture with subtle technical grid seams.
 */
export function createStudioFloorTexture(theme: 'light' | 'dark' = 'dark'): THREE.CanvasTexture {
  const isLight = theme === 'light';
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 40, size / 2, size / 2, size * 0.72);
  if (isLight) {
    grad.addColorStop(0, '#f4f7fb');
    grad.addColorStop(0.65, '#e8eef7');
    grad.addColorStop(1, '#dce6f3');
  } else {
    grad.addColorStop(0, '#0a162b');
    grad.addColorStop(0.65, '#071122');
    grad.addColorStop(1, '#040a16');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle architectural tile seams
  ctx.strokeStyle = isLight ? 'rgba(37, 99, 235, 0.075)' : 'rgba(56, 189, 248, 0.08)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(0, 0, size / 2, size / 2);
  ctx.strokeRect(size / 2, 0, size / 2, size / 2);
  ctx.strokeRect(0, size / 2, size / 2, size / 2);
  ctx.strokeRect(size / 2, size / 2, size / 2, size / 2);

  for (let i = 0; i < 4000; i++) {
    const px = (i * 157.7) % size;
    const py = (i * 293.3) % size;
    ctx.fillStyle = isLight
      ? i % 2 === 0
        ? 'rgba(37, 99, 235, 0.014)'
        : 'rgba(15, 23, 42, 0.016)'
      : i % 2 === 0
        ? 'rgba(56, 189, 248, 0.018)'
        : 'rgba(0, 0, 0, 0.06)';
    ctx.fillRect(px, py, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

export function createDigitalScreenCanvas(width = 512, height = 220) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, texture };
}

export function drawDigitalScreen(
  ctx: CanvasRenderingContext2D,
  texture: THREE.CanvasTexture,
  title: string,
  value: string,
  subtitle = '',
  accent = '#38bdf8'
) {
  const { width, height } = ctx.canvas;
  // Deep navy OLED panel with crisp electric-blue frame for high contrast
  ctx.fillStyle = '#06101f';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = 'rgba(56, 189, 248, 0.045)';
  for (let y = 0; y < height; y += 6) {
    ctx.fillRect(0, y, width, 2);
  }

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, width - 16, height - 16);

  ctx.fillStyle = '#bae6fd';
  ctx.font = 'bold 26px "Cairo", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, width / 2, 46);

  ctx.fillStyle = accent;
  ctx.font = 'bold 74px "IBM Plex Mono", monospace';
  ctx.fillText(value, width / 2, height / 2 + 28);

  if (subtitle) {
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 22px "IBM Plex Mono", monospace';
    ctx.fillText(subtitle, width / 2, height - 26);
  }

  texture.needsUpdate = true;
}

export function createCapacitorLabelTexture(capLabel: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0e7490';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(380, 0, 48, 256);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 42px monospace';
  ctx.textAlign = 'center';
  for (let y = 55; y < 240; y += 64) {
    ctx.fillText('−', 404, y);
  }

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 58px "IBM Plex Mono", monospace';
  ctx.fillText(capLabel, 190, 128);
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 26px monospace';
  ctx.fillText('25V  ELECTROLYTIC', 190, 178);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLabelPlateTexture(text: string, bg = '#0b1930', fg = '#7dd3fc'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 320, 96);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 312, 88);
  ctx.fillStyle = fg;
  ctx.font = 'bold 38px "Cairo", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 160, 50);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.56)');
  grad.addColorStop(0.55, 'rgba(2, 6, 23, 0.24)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export function createGlowHaloTexture(
  innerColor = 'rgba(255, 250, 205, 1)',
  midColor = 'rgba(251, 191, 36, 0.55)',
  outerColor = 'rgba(245, 158, 11, 0)'
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.28, midColor);
  grad.addColorStop(0.65, outerColor.replace(/,\s*0\)$/, ', 0.14)'));
  grad.addColorStop(1, outerColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Crisp glossy 3D badge sprite for electrostatic '+' and '−' charges */
export function createChargeBadgeTexture(sign: '+' | '−'): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const r = 46;

  // Soft outer rim shadow for clarity against bright chrome sphere
  ctx.beginPath();
  ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.fill();

  // Glossy radial sphere gradient
  const grad = ctx.createRadialGradient(cx - 14, cy - 16, 4, cx, cy, r);
  if (sign === '+') {
    grad.addColorStop(0, '#fca5a5');
    grad.addColorStop(0.32, '#ef4444');
    grad.addColorStop(1, '#991b1b');
  } else {
    grad.addColorStop(0, '#93c5fd');
    grad.addColorStop(0.32, '#2563eb');
    grad.addColorStop(1, '#1e3a8a');
  }
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Crisp white border ring
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.stroke();

  // Bold high-contrast '+' or '−' symbol
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 68px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(15, 23, 42, 0.35)';
  ctx.shadowBlur = 4;
  ctx.fillText(sign, cx, cy + (sign === '+' ? 2 : 1));

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Subtle brushed metallic finish texture for lab instruments and conducting spheres */
export function createBrushedMetalTexture(baseHex = '#dbe4ee', alpha = 0.08): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    const shade = (Math.sin(y * 1.7) * 0.5 + Math.cos(y * 0.43) * 0.5) * alpha;
    ctx.fillStyle = shade >= 0 ? `rgba(255,255,255,${shade})` : `rgba(15,23,42,${-shade})`;
    ctx.fillRect(0, y, size, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

