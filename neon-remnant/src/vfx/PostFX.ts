import { JUICE } from '../core/Config';
import type { EventBus } from '../core/EventBus';
import type { IChromaticAberrationFX } from '../types/game';

/**
 * Lightweight, zero-GC pixel-aligned RGB Chromatic Aberration post-FX pass.
 *
 * Uses GPU-accelerated Canvas 2D compositing (`multiply` + `lighter`) over two reusable
 * offscreen buffers that are allocated/resized ONLY when the source canvas dimensions change.
 * Splits Red (`-offset`), Green (`0`, rock-steady center anchor), and Blue (`+offset`) at
 * integer pixel offsets (`±2–4px` decaying over `100ms`) with `imageSmoothingEnabled = false`
 * so pixel art stays razor-crisp at 60fps without CPU readback (`getImageData`).
 */
export class ChromaticAberrationFX implements IChromaticAberrationFX {
  private remaining = 0;
  private duration = JUICE.CHROMATIC_DURATION_MS / 1000;
  private intensityPx = 0;

  private snapshotCanvas: HTMLCanvasElement | null = null;
  private snapshotCtx: CanvasRenderingContext2D | null = null;
  private channelCanvas: HTMLCanvasElement | null = null;
  private channelCtx: CanvasRenderingContext2D | null = null;
  private bufWidth = 0;
  private bufHeight = 0;

  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus) {
    this.bindEvents(bus);
  }

  private bindEvents(bus: EventBus): void {
    this.unsubscribers.push(
      bus.on('vfx:chromatic', ({ durationMs, intensityPx }) => {
        this.trigger(durationMs, intensityPx);
      }),

      bus.on('enemy:hit', (e) => {
        if (e.isCrit && !e.blocked) {
          const px = e.isHeavy ? JUICE.CHROMATIC_HEAVY_PX : JUICE.CHROMATIC_CRIT_PX;
          this.trigger(JUICE.CHROMATIC_DURATION_MS, px);
        }
      }),

      bus.on('player:attack', (e) => {
        if (e.weaponId === 'rail_hammer') {
          this.trigger(JUICE.CHROMATIC_DURATION_MS, JUICE.CHROMATIC_HEAVY_PX);
        }
      }),
    );
  }

  public trigger(
    durationMs: number,
    intensityPx: number = JUICE.CHROMATIC_CRIT_PX,
  ): void {
    const durSec = Math.max(0.01, durationMs / 1000);
    const px = Math.max(0, intensityPx);
    if (px <= 0) return;

    if (this.remaining > 0) {
      // Preserve whichever pulse is currently stronger so overlapping triggers never step backward
      const currentPx = this.getCurrentOffsetPx();
      this.intensityPx = Math.max(currentPx, px);
      this.duration = Math.max(this.remaining, durSec);
      this.remaining = this.duration;
    } else {
      this.intensityPx = px;
      this.duration = durSec;
      this.remaining = durSec;
    }
  }

  public update(realDt: number): void {
    if (this.remaining <= 0) return;
    this.remaining = Math.max(0, this.remaining - Math.max(0, realDt));
    if (this.remaining <= 0) {
      this.intensityPx = 0;
    }
  }

  public isActive(): boolean {
    return this.remaining > 0 && this.getCurrentOffsetPx() >= 0.5;
  }

  public getCurrentOffsetPx(): number {
    if (this.remaining <= 0 || this.duration <= 0) return 0;
    const ratio = Math.max(0, Math.min(1, this.remaining / this.duration));
    // Fast quadratic punch decay: sharp initial split that snaps cleanly back into alignment
    return this.intensityPx * ratio * (0.45 + 0.55 * ratio);
  }

  public apply(ctx: CanvasRenderingContext2D, sourceCanvas: HTMLCanvasElement): void {
    const pxOffset = Math.round(this.getCurrentOffsetPx());
    if (pxOffset < 1) return;

    const w = sourceCanvas.width;
    const h = sourceCanvas.height;
    if (w <= 0 || h <= 0) return;

    if (!this.ensureBuffers(w, h)) return;
    const snapCanvas = this.snapshotCanvas!;
    const snapCtx = this.snapshotCtx!;
    const chCanvas = this.channelCanvas!;
    const chCtx = this.channelCtx!;

    // 1. Copy rendered frame into offscreen snapshot (safe even when ctx.canvas === sourceCanvas)
    snapCtx.globalCompositeOperation = 'source-over';
    snapCtx.imageSmoothingEnabled = false;
    snapCtx.clearRect(0, 0, w, h);
    snapCtx.drawImage(sourceCanvas, 0, 0);

    // 2. Prepare destination canvas with black base for exact additive RGB channel reconstruction
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);

    // 3. Green channel anchored at (0, 0) — keeps pixel art silhouette centered & razor-crisp
    this.extractChannel(chCtx, snapCanvas, '#00FF00', w, h);
    ctx.drawImage(chCanvas, 0, 0);

    // 4. Red channel shifted left (-pxOffset) via additive 'lighter'
    ctx.globalCompositeOperation = 'lighter';
    this.extractChannel(chCtx, snapCanvas, '#FF0000', w, h);
    ctx.drawImage(chCanvas, -pxOffset, 0);

    // 5. Blue channel shifted right (+pxOffset) via additive 'lighter' (forms vivid cyan fringes with G)
    this.extractChannel(chCtx, snapCanvas, '#0000FF', w, h);
    ctx.drawImage(chCanvas, pxOffset, 0);

    ctx.restore();
  }

  public reset(): void {
    this.remaining = 0;
    this.intensityPx = 0;
  }

  public destroy(): void {
    for (let i = 0; i < this.unsubscribers.length; i++) {
      this.unsubscribers[i]();
    }
    this.unsubscribers.length = 0;
    this.reset();
    this.snapshotCanvas = null;
    this.snapshotCtx = null;
    this.channelCanvas = null;
    this.channelCtx = null;
    this.bufWidth = 0;
    this.bufHeight = 0;
  }

  private extractChannel(
    chCtx: CanvasRenderingContext2D,
    snapCanvas: HTMLCanvasElement,
    maskColor: string,
    w: number,
    h: number,
  ): void {
    chCtx.globalCompositeOperation = 'source-over';
    chCtx.imageSmoothingEnabled = false;
    chCtx.clearRect(0, 0, w, h);
    chCtx.drawImage(snapCanvas, 0, 0);
    chCtx.globalCompositeOperation = 'multiply';
    chCtx.fillStyle = maskColor;
    chCtx.fillRect(0, 0, w, h);
  }

  private ensureBuffers(w: number, h: number): boolean {
    if (
      this.snapshotCanvas &&
      this.snapshotCtx &&
      this.channelCanvas &&
      this.channelCtx &&
      this.bufWidth === w &&
      this.bufHeight === h
    ) {
      return true;
    }

    if (typeof document === 'undefined') return false;

    if (!this.snapshotCanvas) {
      this.snapshotCanvas = document.createElement('canvas');
      this.snapshotCtx = this.snapshotCanvas.getContext('2d');
    }
    if (!this.channelCanvas) {
      this.channelCanvas = document.createElement('canvas');
      this.channelCtx = this.channelCanvas.getContext('2d');
    }

    if (!this.snapshotCtx || !this.channelCtx) return false;

    this.snapshotCanvas.width = w;
    this.snapshotCanvas.height = h;
    this.channelCanvas.width = w;
    this.channelCanvas.height = h;
    this.snapshotCtx.imageSmoothingEnabled = false;
    this.channelCtx.imageSmoothingEnabled = false;
    this.bufWidth = w;
    this.bufHeight = h;
    return true;
  }
}
