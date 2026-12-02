#!/usr/bin/env node
// ============================================================================
// NEON REMNANT v1.0.0 — Zero-Dependency Cyber-Samurai Icon Generator
// Generates Desktop PNG/ICO, PWA PNGs, and Android Adaptive/Legacy Mipmaps.
// ============================================================================

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

// ---- Pure-Node PNG Encoder (RGBA8, CRC32 + zlib) ----
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([lenBuf, body, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- Multi-Size Windows ICO Encoder (PNG-in-ICO, Vista/10/11 & electron-builder compatible) ----
function encodeIco(entries) {
  const count = entries.length;
  const header = Buffer.alloc(6 + count * 16);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type = icon
  header.writeUInt16LE(count, 4);

  let offset = header.length;
  const parts = [header];
  for (let i = 0; i < count; i++) {
    const { size, png } = entries[i];
    const base = 6 + i * 16;
    header[base + 0] = size >= 256 ? 0 : size;
    header[base + 1] = size >= 256 ? 0 : size;
    header[base + 2] = 0; // color palette
    header[base + 3] = 0;
    header.writeUInt16LE(1, base + 4); // planes
    header.writeUInt16LE(32, base + 6); // bpp
    header.writeUInt32LE(png.length, base + 8);
    header.writeUInt32LE(offset, base + 12);
    offset += png.length;
    parts.push(png);
  }
  return Buffer.concat(parts);
}

// ---- Math & SDF Primitives for Procedural Cyber-Samurai Emblem ----
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const denom = bax * bax + bay * bay || 1e-6;
  const h = clamp((pax * bax + pay * bay) / denom, 0, 1);
  return Math.hypot(pax - bax * h, pay - bay * h);
}

function sdBox(px, py, cx, cy, hx, hy) {
  const dx = Math.abs(px - cx) - hx;
  const dy = Math.abs(py - cy) - hy;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0);
}

function sdPolygon(px, py, pts) {
  let d = Infinity;
  let inside = false;
  const n = pts.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = pts[i][0];
    const yi = pts[i][1];
    const xj = pts[j][0];
    const yj = pts[j][1];
    const seg = sdSegment(px, py, xi, yi, xj, yj);
    if (seg < d) d = seg;
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi) {
      inside = !inside;
    }
  }
  return inside ? -d : d;
}

function blendPixel(dst, r, g, b, a) {
  if (a <= 0.001) return;
  const srcA = clamp(a, 0, 1);
  const inv = 1 - srcA;
  const outA = srcA + dst[3] * inv;
  if (outA <= 1e-6) return;
  dst[0] = (r * srcA + dst[0] * dst[3] * inv) / outA;
  dst[1] = (g * srcA + dst[1] * dst[3] * inv) / outA;
  dst[2] = (b * srcA + dst[2] * dst[3] * inv) / outA;
  dst[3] = outA;
}

function addGlow(dst, r, g, b, intensity) {
  if (intensity <= 0.001) return;
  dst[0] = clamp(dst[0] + r * intensity, 0, 255);
  dst[1] = clamp(dst[1] + g * intensity, 0, 255);
  dst[2] = clamp(dst[2] + b * intensity, 0, 255);
  dst[3] = clamp(dst[3] + intensity * 0.85, 0, 1);
}

const HELMET_POLY = [
  [0, -0.56],
  [0.24, -0.48],
  [0.41, -0.25],
  [0.44, 0.03],
  [0.34, 0.16],
  [0.29, 0.36],
  [0.14, 0.51],
  [0, 0.56],
  [-0.14, 0.51],
  [-0.29, 0.36],
  [-0.34, 0.16],
  [-0.44, 0.03],
  [-0.41, -0.25],
  [-0.24, -0.48],
];

const JAW_POLY = [
  [-0.29, 0.11],
  [0.29, 0.11],
  [0.25, 0.34],
  [0.12, 0.47],
  [0, 0.51],
  [-0.12, 0.47],
  [-0.25, 0.34],
];

const CREST_LEFT = [
  [-0.03, -0.34],
  [-0.14, -0.44],
  [-0.42, -0.68],
  [-0.24, -0.44],
  [-0.08, -0.27],
];

const CREST_RIGHT = [
  [0.03, -0.34],
  [0.14, -0.44],
  [0.42, -0.68],
  [0.24, -0.44],
  [0.08, -0.27],
];

const VISOR_POLY = [
  [-0.33, -0.11],
  [-0.12, -0.04],
  [0, -0.09],
  [0.12, -0.04],
  [0.33, -0.11],
  [0.28, 0.05],
  [0.1, 0.08],
  [0, 0.03],
  [-0.1, 0.08],
  [-0.28, 0.05],
];

const OCT_FRAME = [
  [-0.78, -0.92],
  [0.78, -0.92],
  [0.92, -0.78],
  [0.92, 0.78],
  [0.78, 0.92],
  [-0.78, 0.92],
  [-0.92, 0.78],
  [-0.92, -0.78],
];

/**
 * Renders the Cyber-Samurai + Crossed Neon Twin Blades icon at arbitrary resolution.
 * mode: 'square' | 'round' | 'foreground'
 */
function renderEmblem(size, mode = 'square') {
  const rgba = Buffer.alloc(size * size * 4);
  const aa = 2.2 / size;
  const motifScale = mode === 'foreground' ? 1.48 : 1.04;

  for (let py = 0; py < size; py++) {
    const ny = ((py + 0.5) / size) * 2 - 1;
    for (let px = 0; px < size; px++) {
      const nx = ((px + 0.5) / size) * 2 - 1;
      const col = [0, 0, 0, 0];

      // 1. Background (square or round; transparent for Android adaptive foreground)
      if (mode !== 'foreground') {
        const radial = Math.hypot(nx, ny * 0.95);
        const bgR = clamp(12 + (1 - clamp(radial, 0, 1.3)) * 18 + (nx > 0 ? 7 : 0), 6, 36);
        const bgG = clamp(16 + (1 - clamp(radial, 0, 1.3)) * 22, 8, 44);
        const bgB = clamp(28 + (1 - clamp(radial, 0, 1.3)) * 34 + (nx < 0 ? 10 : 0), 14, 72);
        col[0] = bgR;
        col[1] = bgG;
        col[2] = bgB;
        col[3] = 1;

        // Subtle cyber scanline & diagonal circuit grid
        if ((py & 3) === 0) {
          col[0] *= 0.9;
          col[1] *= 0.92;
          col[2] *= 0.94;
        }
        const grid = Math.min(Math.abs(((nx * 6 + 6) % 1) - 0.5), Math.abs(((ny * 6 + 6) % 1) - 0.5));
        if (grid < 0.015) {
          addGlow(col, 0, 210, 255, 0.06);
        }

        // Ambient cyan (left) & magenta (right) radial rim aura
        const glowCyan = Math.exp(-Math.hypot(nx + 0.42, ny + 0.15) * 2.5) * 0.34;
        const glowMag = Math.exp(-Math.hypot(nx - 0.42, ny - 0.12) * 2.5) * 0.32;
        addGlow(col, 0, 240, 255, glowCyan);
        addGlow(col, 255, 42, 133, glowMag);

        // Chamfered cyber octagon border (square icon) or neon ring (round icon)
        if (mode === 'square') {
          const octD = Math.abs(sdPolygon(nx, ny, OCT_FRAME));
          const borderAlpha = 1 - smoothstep(0.014, 0.014 + aa * 1.5, octD);
          const mixT = clamp((nx + ny) * 0.5 + 0.5, 0, 1);
          const br = 0 * (1 - mixT) + 255 * mixT;
          const bg = 240 * (1 - mixT) + 42 * mixT;
          const bb = 255 * (1 - mixT) + 133 * mixT;
          blendPixel(col, br, bg, bb, borderAlpha * 0.85);
          addGlow(col, br, bg, bb, Math.exp(-octD * 22) * 0.25);
        }
      }

      // Scaled motif coordinates
      const mx = nx * motifScale;
      const my = ny * motifScale + 0.03;

      // 2. Crossed Neon Twin Katana Blades behind helmet
      // Blade A (Top-left to bottom-right — Cyan Plasma Katana)
      const dBladeA = sdSegment(mx, my, -0.74, -0.68, 0.72, 0.72);
      const bladeACore = 1 - smoothstep(0.036, 0.036 + aa * motifScale, dBladeA);
      const bladeAInner = 1 - smoothstep(0.014, 0.014 + aa * motifScale, dBladeA);
      addGlow(col, 0, 240, 255, Math.exp(-dBladeA * 10.5) * 0.62);
      blendPixel(col, 0, 224, 255, bladeACore * 0.92);
      blendPixel(col, 232, 252, 255, bladeAInner * 0.95);

      // Blade B (Top-right to bottom-left — Crimson-Magenta Plasma Katana)
      const dBladeB = sdSegment(mx, my, 0.74, -0.68, -0.72, 0.72);
      const bladeBCore = 1 - smoothstep(0.036, 0.036 + aa * motifScale, dBladeB);
      const bladeBInner = 1 - smoothstep(0.014, 0.014 + aa * motifScale, dBladeB);
      addGlow(col, 255, 42, 133, Math.exp(-dBladeB * 10.5) * 0.62);
      blendPixel(col, 255, 42, 133, bladeBCore * 0.92);
      blendPixel(col, 255, 228, 240, bladeBInner * 0.95);

      // Tsuba (guards) near blade handles
      const dGuardA = sdSegment(mx, my, 0.44, 0.56, 0.62, 0.38);
      const dGuardB = sdSegment(mx, my, -0.44, 0.56, -0.62, 0.38);
      const guardMask = 1 - smoothstep(0.025, 0.025 + aa * motifScale, Math.min(dGuardA, dGuardB));
      blendPixel(col, 255, 190, 56, guardMask);

      // 3. Cyber-Samurai Helmet & Oni Mask Silhouette
      const dHelmet = sdPolygon(mx, my, HELMET_POLY);
      const helmetFill = 1 - smoothstep(0, aa * 1.4 * motifScale, dHelmet);
      if (helmetFill > 0.001) {
        const shade = clamp(0.6 + (-my * 0.55) - Math.abs(mx) * 0.35, 0.25, 1);
        const hr = 18 + shade * 28;
        const hg = 25 + shade * 38;
        const hb = 42 + shade * 54;
        blendPixel(col, hr, hg, hb, helmetFill);
      }

      // Metallic helmet edge rim highlight
      const helmetEdge = 1 - smoothstep(0.012, 0.012 + aa * 1.3 * motifScale, Math.abs(dHelmet));
      const rimMix = clamp(mx * 0.9 + 0.5, 0, 1);
      blendPixel(col, 40 + 215 * rimMix, 230 - 150 * rimMix, 255 - 100 * rimMix, helmetEdge * 0.9);

      // Helmet crown ridge line
      const dRidge = sdSegment(mx, my, 0, -0.53, 0, -0.14);
      blendPixel(col, 132, 178, 215, (1 - smoothstep(0.014, 0.014 + aa * motifScale, dRidge)) * 0.85);

      // 4. Golden/Amber Cyber Kabuto V-Crest
      const dCrest = Math.min(sdPolygon(mx, my, CREST_LEFT), sdPolygon(mx, my, CREST_RIGHT));
      const crestMask = 1 - smoothstep(0, aa * 1.3 * motifScale, dCrest);
      addGlow(col, 255, 174, 0, Math.exp(-Math.max(0, dCrest) * 18) * 0.45);
      if (crestMask > 0.001) {
        const gGrad = clamp(1 - (-my - 0.25) * 0.6, 0.65, 1.1);
        blendPixel(col, clamp(255 * gGrad, 0, 255), clamp(192 * gGrad, 0, 255), 42, crestMask);
      }
      // Forehead diamond gem
      const dGem = Math.abs(mx) + Math.abs(my + 0.31) - 0.068;
      const gemMask = 1 - smoothstep(0, aa * 1.3 * motifScale, dGem);
      blendPixel(col, 255, 240, 160, gemMask);

      // 5. Armored Respirator Jaw Plate + Vents
      const dJaw = sdPolygon(mx, my, JAW_POLY);
      const jawMask = 1 - smoothstep(0, aa * 1.3 * motifScale, dJaw);
      if (jawMask > 0.001) {
        blendPixel(col, 15, 20, 34, jawMask * 0.96);
      }
      const jawEdge = 1 - smoothstep(0.009, 0.009 + aa * motifScale, Math.abs(dJaw));
      blendPixel(col, 72, 114, 158, jawEdge * 0.85);

      // Glowing cyber respirator fangs/slits
      const dVent1 = sdSegment(mx, my, -0.16, 0.23, -0.05, 0.27);
      const dVent2 = sdSegment(mx, my, 0.16, 0.23, 0.05, 0.27);
      const dVent3 = sdSegment(mx, my, -0.12, 0.34, -0.04, 0.37);
      const dVent4 = sdSegment(mx, my, 0.12, 0.34, 0.04, 0.37);
      const dVents = Math.min(dVent1, dVent2, dVent3, dVent4);
      addGlow(col, 255, 42, 133, Math.exp(-dVents * 28) * 0.55);
      blendPixel(col, 255, 92, 164, 1 - smoothstep(0.011, 0.011 + aa * motifScale, dVents));

      // 6. Iconic Luminous Cyan Cyber-Samurai Visor Slit
      const dVisor = sdPolygon(mx, my, VISOR_POLY);
      const visorGlow = Math.exp(-Math.max(0, dVisor) * 14) * 0.85;
      addGlow(col, 0, 240, 255, visorGlow);
      const visorFill = 1 - smoothstep(0, aa * 1.3 * motifScale, dVisor);
      if (visorFill > 0.001) {
        const innerBright = 1 - smoothstep(-0.045, -0.008, dVisor);
        const vr = 0 + innerBright * 230;
        const vg = 238 + innerBright * 17;
        const vb = 255;
        blendPixel(col, vr, vg, vb, visorFill);
      }

      // Visor center reflection streak
      const dStreak = sdBox(mx, my, 0, -0.015, 0.23, 0.011);
      blendPixel(col, 255, 255, 255, (1 - smoothstep(0, aa * motifScale, dStreak)) * 0.72);

      // 7. Circular Mask & Rim for Android ic_launcher_round
      if (mode === 'round') {
        const dist = Math.hypot(nx, ny);
        const circleAlpha = 1 - smoothstep(0.955, 0.955 + aa * 1.6, dist);
        const ringAlpha = 1 - smoothstep(0.022, 0.022 + aa * 1.4, Math.abs(dist - 0.925));
        blendPixel(col, 0, 240, 255, ringAlpha * 0.75);
        col[3] *= circleAlpha;
      }

      const idx = (py * size + px) * 4;
      rgba[idx + 0] = Math.round(clamp(col[0], 0, 255));
      rgba[idx + 1] = Math.round(clamp(col[1], 0, 255));
      rgba[idx + 2] = Math.round(clamp(col[2], 0, 255));
      rgba[idx + 3] = Math.round(clamp(col[3] * 255, 0, 255));
    }
  }
  return rgba;
}

function writeFileEnsure(filePath, buf) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, buf);
}

function main() {
  console.log('[NEON REMNANT] Generating v1.0.0 procedural Cyber-Samurai icons...');

  // 1. Desktop 512x512 PNG & Multi-size Windows ICO (256, 64, 48, 32, 16)
  const png512 = encodePng(512, 512, renderEmblem(512, 'square'));
  const png192 = encodePng(192, 192, renderEmblem(192, 'square'));
  writeFileEnsure(path.join(ROOT, 'build', 'icon.png'), png512);
  writeFileEnsure(path.join(ROOT, 'public', 'icon-512.png'), png512);
  writeFileEnsure(path.join(ROOT, 'public', 'icon-192.png'), png192);

  const icoSizes = [256, 64, 48, 32, 16];
  const icoEntries = icoSizes.map((s) => ({
    size: s,
    png: encodePng(s, s, renderEmblem(s, 'square')),
  }));
  writeFileEnsure(path.join(ROOT, 'build', 'icon.ico'), encodeIco(icoEntries));

  // 2. Android Launcher & Adaptive Icons (mdpi -> xxxhdpi)
  const densities = [
    { name: 'mipmap-mdpi', legacy: 48, fg: 108 },
    { name: 'mipmap-hdpi', legacy: 72, fg: 162 },
    { name: 'mipmap-xhdpi', legacy: 96, fg: 216 },
    { name: 'mipmap-xxhdpi', legacy: 144, fg: 324 },
    { name: 'mipmap-xxxhdpi', legacy: 192, fg: 432 },
  ];

  const androidStageDir = path.join(ROOT, 'build', 'android-icons');
  const androidResDir = path.join(ROOT, 'android', 'app', 'src', 'main', 'res');
  const hasAndroidProj = fs.existsSync(androidResDir);

  const bgXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#0B0E17</color>
</resources>
`;
  writeFileEnsure(path.join(androidStageDir, 'values', 'ic_launcher_background.xml'), Buffer.from(bgXml, 'utf8'));
  if (hasAndroidProj) {
    writeFileEnsure(path.join(androidResDir, 'values', 'ic_launcher_background.xml'), Buffer.from(bgXml, 'utf8'));
  }

  for (const d of densities) {
    const legacyPng = encodePng(d.legacy, d.legacy, renderEmblem(d.legacy, 'square'));
    const roundPng = encodePng(d.legacy, d.legacy, renderEmblem(d.legacy, 'round'));
    const fgPng = encodePng(d.fg, d.fg, renderEmblem(d.fg, 'foreground'));

    const targets = [path.join(androidStageDir, d.name)];
    if (hasAndroidProj) targets.push(path.join(androidResDir, d.name));

    for (const dir of targets) {
      writeFileEnsure(path.join(dir, 'ic_launcher.png'), legacyPng);
      writeFileEnsure(path.join(dir, 'ic_launcher_round.png'), roundPng);
      writeFileEnsure(path.join(dir, 'ic_launcher_foreground.png'), fgPng);
    }
  }

  console.log('[NEON REMNANT] Generated build/icon.png, build/icon.ico, public/icon-{192,512}.png');
  console.log(
    hasAndroidProj
      ? '[NEON REMNANT] Synced Android adaptive & legacy mipmap icons into android/app/src/main/res/'
      : '[NEON REMNANT] Staged Android mipmap icons in build/android-icons/ (will sync after cap add android)',
  );
}

main();
