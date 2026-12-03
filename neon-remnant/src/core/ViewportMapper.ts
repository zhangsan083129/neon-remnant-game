import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from './Config';
import type { Vec2, ViewportTransform } from '../types/game';

/**
 * Synchronizes the High-DPI overlay canvas backing store with the underlying
 * pixel-art canvas display rect (`displayWidth * dpr` x `displayHeight * dpr`)
 * and provides exact worldToScreen / logicalToScreen coordinate mapping.
 * Handles mobile browser chrome collapse & orientation changes via visualViewport + orientationchange.
 */
export class ViewportMapper {
  private readonly baseCanvas: HTMLCanvasElement;
  private readonly overlayCanvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private resizeObserver: ResizeObserver | null = null;
  private readonly handleResize: () => void;
  private readonly handleOrientationChange: () => void;
  private orientationTimer: number | null = null;

  private displayWidth = LOGICAL_WIDTH;
  private displayHeight = LOGICAL_HEIGHT;
  private dpr = 1;
  private backingWidth = 0;
  private backingHeight = 0;
  private forcedSize: { width: number; height: number } | null = null;

  constructor(baseCanvas: HTMLCanvasElement, overlayCanvas: HTMLCanvasElement) {
    this.baseCanvas = baseCanvas;
    this.overlayCanvas = overlayCanvas;
    const ctx = overlayCanvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D context for High-DPI overlay canvas');
    }
    this.ctx = ctx;

    this.handleResize = () => {
      this.syncSize();
    };

    this.handleOrientationChange = () => {
      this.syncSize();
      if (typeof window !== 'undefined') {
        if (this.orientationTimer !== null) {
          window.clearTimeout(this.orientationTimer);
        }
        // Re-sync after mobile browser finishes layout & viewport bar reflow
        this.orientationTimer = window.setTimeout(() => {
          this.orientationTimer = null;
          this.syncSize();
        }, 120);
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('resize', this.handleResize);
      window.addEventListener('orientationchange', this.handleOrientationChange);
      window.visualViewport?.addEventListener('resize', this.handleResize);
      window.visualViewport?.addEventListener('scroll', this.handleResize);
    }
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.handleResize);
      this.resizeObserver.observe(this.baseCanvas);
      if (this.baseCanvas.parentElement) {
        this.resizeObserver.observe(this.baseCanvas.parentElement);
      }
    }

    this.syncSize();
  }

  public getContext(): CanvasRenderingContext2D {
    return this.ctx;
  }

  public getCanvas(): HTMLCanvasElement {
    return this.overlayCanvas;
  }

  public setForcedRenderSize(width: number | null, height?: number): void {
    if (width === null || !height || width <= 0 || height <= 0) {
      this.forcedSize = null;
    } else {
      this.forcedSize = { width: Math.round(width), height: Math.round(height) };
    }
    this.syncSize();
  }

  /**
   * Ensures overlay backing store strictly matches `baseCanvas.clientWidth/Height * devicePixelRatio`.
   * Safe to call every frame (only reallocates canvas buffer on actual size/DPR changes).
   */
  public syncSize(): void {
    let cssW: number;
    let cssH: number;
    let dpr: number;
    if (this.forcedSize) {
      cssW = this.forcedSize.width;
      cssH = this.forcedSize.height;
      dpr = 1;
    } else {
      const rect = this.baseCanvas.getBoundingClientRect();
      cssW = Math.max(1, rect.width || this.baseCanvas.clientWidth || LOGICAL_WIDTH);
      cssH = Math.max(1, rect.height || this.baseCanvas.clientHeight || LOGICAL_HEIGHT);
      dpr = Math.max(
        1,
        Math.min(4, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1),
      );
    }

    const nextBackingW = Math.max(1, Math.round(cssW * dpr));
    const nextBackingH = Math.max(1, Math.round(cssH * dpr));

    this.displayWidth = cssW;
    this.displayHeight = cssH;
    this.dpr = dpr;

    if (nextBackingW !== this.backingWidth || nextBackingH !== this.backingHeight) {
      this.backingWidth = nextBackingW;
      this.backingHeight = nextBackingH;
      this.overlayCanvas.width = nextBackingW;
      this.overlayCanvas.height = nextBackingH;
    }
  }

  /**
   * Clears the HiDPI overlay, applies `ctx.setTransform(dpr, 0, 0, dpr, 0, 0)` for crisp
   * CSS-pixel vector/text rendering, and returns the frame's `ViewportTransform`.
   */
  public beginFrame(cameraX: number, cameraY: number): ViewportTransform {
    this.syncSize();

    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.backingWidth, this.backingHeight);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;

    const displayWidth = this.displayWidth;
    const displayHeight = this.displayHeight;
    const scaleX = displayWidth / LOGICAL_WIDTH;
    const scaleY = displayHeight / LOGICAL_HEIGHT;
    const dpr = this.dpr;

    return {
      displayWidth,
      displayHeight,
      scaleX,
      scaleY,
      dpr,
      cameraX,
      cameraY,
      worldToScreen(wx: number, wy: number): Vec2 {
        return {
          x: (wx - cameraX) * scaleX,
          y: (wy - cameraY) * scaleY,
        };
      },
      logicalToScreen(lx: number, ly: number): Vec2 {
        return {
          x: lx * scaleX,
          y: ly * scaleY,
        };
      },
    };
  }

  public destroy(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', this.handleResize);
      window.removeEventListener('orientationchange', this.handleOrientationChange);
      window.visualViewport?.removeEventListener('resize', this.handleResize);
      window.visualViewport?.removeEventListener('scroll', this.handleResize);
      if (this.orientationTimer !== null) {
        window.clearTimeout(this.orientationTimer);
        this.orientationTimer = null;
      }
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
  }
}
