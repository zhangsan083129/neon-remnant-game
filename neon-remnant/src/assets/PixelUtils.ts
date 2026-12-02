import { PALETTE } from '../core/Config';
import type { AfterimageTint } from '../types/game';

export interface SpritePair {
  normal: HTMLCanvasElement;
  flash: HTMLCanvasElement;
}

export interface EnemySpriteSet extends SpritePair {
  /** Pre-baked 1px crisp pure-white outer silhouette outline canvas, sized (w+2) x (h+2) */
  outline: HTMLCanvasElement;
}

export interface PlayerSpriteSet extends SpritePair {
  /** Pre-baked pure tinted silhouette canvases for zero-GC afterimage rendering */
  tints: Record<AfterimageTint, HTMLCanvasElement>;
}

export type PixelColorMap = Record<string, string>;

export const AFTERIMAGE_TINT_COLORS: Record<AfterimageTint, string> = {
  cyan: PALETTE.NEON_CYAN,
  magenta: PALETTE.NEON_MAGENTA,
  amber: PALETTE.NEON_AMBER,
};

export function createOffscreenCanvas(
  w: number,
  h: number,
): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D context for offscreen sprite canvas');
  }
  ctx.imageSmoothingEnabled = false;
  return [canvas, ctx];
}

export function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
): void {
  if (w <= 0 || h <= 0) return;
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
}

export function drawMatrix(
  ctx: CanvasRenderingContext2D,
  rows: readonly string[],
  colors: PixelColorMap,
  ox = 0,
  oy = 0,
  scale = 1,
): void {
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === '.' || ch === ' ') continue;
      const color = colors[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(ox + c * scale, oy + r * scale, scale, scale);
    }
  }
}

export function bakeSolidTint(src: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const [canvas, ctx] = createOffscreenCanvas(src.width, src.height);
  ctx.drawImage(src, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, src.width, src.height);
  ctx.globalCompositeOperation = 'source-over';
  return canvas;
}

export function bakeWhiteFlash(src: HTMLCanvasElement): HTMLCanvasElement {
  return bakeSolidTint(src, PALETTE.WHITE);
}

/**
 * Pre-bakes a razor-sharp 1px pure-white outer silhouette outline canvas sized (w+2) x (h+2).
 * Only exterior 4-connected neighbors of opaque source pixels are filled so the sprite interior
 * remains untouched when overlaid at offset (-1, -1). Zero runtime allocation.
 */
export function bakeWhiteOutline(src: HTMLCanvasElement): HTMLCanvasElement {
  const w = src.width;
  const h = src.height;
  const srcCtx = src.getContext('2d');
  const [outCanvas, outCtx] = createOffscreenCanvas(w + 2, h + 2);
  if (!srcCtx) {
    return outCanvas;
  }

  const srcData = srcCtx.getImageData(0, 0, w, h).data;
  const outImg = outCtx.createImageData(w + 2, h + 2);
  const outData = outImg.data;

  const isOpaque = (sx: number, sy: number): boolean => {
    if (sx < 0 || sx >= w || sy < 0 || sy >= h) return false;
    return srcData[(sy * w + sx) * 4 + 3] > 128;
  };

  const ow = w + 2;
  const oh = h + 2;

  for (let oy = 0; oy < oh; oy++) {
    const sy = oy - 1;
    for (let ox = 0; ox < ow; ox++) {
      const sx = ox - 1;
      if (isOpaque(sx, sy)) continue;
      if (
        isOpaque(sx - 1, sy) ||
        isOpaque(sx + 1, sy) ||
        isOpaque(sx, sy - 1) ||
        isOpaque(sx, sy + 1)
      ) {
        const idx = (oy * ow + ox) * 4;
        outData[idx] = 255;
        outData[idx + 1] = 255;
        outData[idx + 2] = 255;
        outData[idx + 3] = 255;
      }
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

export function bakePlayerSpriteSet(
  w: number,
  h: number,
  drawFn: (ctx: CanvasRenderingContext2D) => void,
): PlayerSpriteSet {
  const [normal, ctx] = createOffscreenCanvas(w, h);
  drawFn(ctx);
  return {
    normal,
    flash: bakeWhiteFlash(normal),
    tints: {
      cyan: bakeSolidTint(normal, AFTERIMAGE_TINT_COLORS.cyan),
      magenta: bakeSolidTint(normal, AFTERIMAGE_TINT_COLORS.magenta),
      amber: bakeSolidTint(normal, AFTERIMAGE_TINT_COLORS.amber),
    },
  };
}

export function bakeEnemySpriteSet(
  w: number,
  h: number,
  drawFn: (ctx: CanvasRenderingContext2D) => void,
): EnemySpriteSet {
  const [normal, ctx] = createOffscreenCanvas(w, h);
  drawFn(ctx);
  return {
    normal,
    flash: bakeWhiteFlash(normal),
    outline: bakeWhiteOutline(normal),
  };
}

export function hashCell(col: number, row: number): number {
  let n = (col * 374761393 + row * 668265263) ^ 0x5bf03635;
  n = (n ^ (n >> 13)) * 1274126177;
  return (n ^ (n >> 16)) >>> 0;
}

export function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}
