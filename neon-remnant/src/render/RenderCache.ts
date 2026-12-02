import {
  PALETTE,
} from '../core/Config';
import {
  bakeSolidTint,
} from '../assets/PixelUtils';

/** Shared camera viewport origin tracked by WorldTileBaker for clamping edge danger badges */
export interface CameraBoundsState {
  lastCameraX: number;
  lastCameraY: number;
  hasCameraBounds: boolean;
}

/** Lazily cached tinted silhouettes & amber hyperarmor outlines (zero per-frame GC) */
export class RenderTintCache {
  private amberOutlineCache = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
  private ghostTintCache = new WeakMap<HTMLCanvasElement, Map<string, HTMLCanvasElement>>();

  public getAmberOutline(whiteOutline: HTMLCanvasElement): HTMLCanvasElement {
    const cached = this.amberOutlineCache.get(whiteOutline);
    if (cached) return cached;
    const tinted = bakeSolidTint(whiteOutline, PALETTE.NEON_AMBER);
    this.amberOutlineCache.set(whiteOutline, tinted);
    return tinted;
  }

  public getGhostTint(src: HTMLCanvasElement, color: string): HTMLCanvasElement {
    let byColor = this.ghostTintCache.get(src);
    if (!byColor) {
      byColor = new Map<string, HTMLCanvasElement>();
      this.ghostTintCache.set(src, byColor);
    }
    const cached = byColor.get(color);
    if (cached) return cached;
    const tinted = bakeSolidTint(src, color);
    byColor.set(color, tinted);
    return tinted;
  }
}
