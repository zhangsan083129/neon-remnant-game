import type { TrailerClipMarker } from './TrailerTypes';

const REC_W = 1920;
const REC_H = 1080;
const REC_FPS = 60;
const VIDEO_BPS = 22_000_000;
const AUDIO_BPS = 256_000;
const FONT_STACK = "'JetBrains Mono', 'Cascadia Code', 'Microsoft YaHei', 'PingFang SC', 'Noto Sans CJK SC', sans-serif";

export interface ActCardState {
  kicker: string;
  title: string;
  subtitle: string;
  accent: string;
  elapsed: number;
  duration: number;
}

export class TrailerRecorder {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly scanlineCanvas: HTMLCanvasElement;
  private recorder: MediaRecorder | null = null;
  private compositeStream: MediaStream | null = null;
  private mimeType = 'video/webm';
  private recordStartMs = 0;
  private recording = false;
  private renderedFrames = 0;
  private chunkQueue: Promise<void> = Promise.resolve();
  private localFallbackChunks: Blob[] = [];

  private transitionTimer = 0;
  private transitionDuration = 0.28;
  private transitionAccent = '#00F0FF';
  private actCard: ActCardState | null = null;
  private outroActive = false;
  private outroElapsed = 0;
  private outroDuration = 2.8;
  private globalTime = 0;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = REC_W;
    this.canvas.height = REC_H;
    const ctx = this.canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('TrailerRecorder: failed to acquire 2D context');
    this.ctx = ctx;

    this.scanlineCanvas = document.createElement('canvas');
    this.scanlineCanvas.width = REC_W;
    this.scanlineCanvas.height = REC_H;
    this.bakeScanlineOverlay();
  }

  public getWidth(): number { return REC_W; }
  public getHeight(): number { return REC_H; }
  public getRenderedFrames(): number { return this.renderedFrames; }

  public getElapsedSec(): number {
    return this.recording && this.recordStartMs > 0 ? Math.max(0, (performance.now() - this.recordStartMs) / 1000) : 0;
  }

  public triggerSceneTransition(accent = '#00F0FF', durationSec = 0.28): void {
    this.transitionAccent = accent;
    this.transitionDuration = Math.max(0.12, durationSec);
    this.transitionTimer = this.transitionDuration;
  }

  public showActCard(kicker: string, title: string, subtitle: string, accent: string, duration = 2.1): void {
    this.actCard = { kicker, title, subtitle, accent, elapsed: 0, duration };
  }

  public beginOutro(durationSec = 2.8): void {
    this.outroActive = true;
    this.outroElapsed = 0;
    this.outroDuration = Math.max(2.0, durationSec);
    this.actCard = null;
  }

  public async startRecording(audioStream: MediaStream | null): Promise<string> {
    if (this.recording) return this.mimeType;
    this.mimeType = this.pickBestMimeType();
    const videoStream = this.canvas.captureStream(REC_FPS);
    const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
    if (audioStream) tracks.push(...audioStream.getAudioTracks());
    this.compositeStream = new MediaStream(tracks);
    this.localFallbackChunks = [];
    this.chunkQueue = Promise.resolve();
    this.renderedFrames = 0;

    const bridge = window.neonTrailerBridge;
    if (bridge?.beginRecording) {
      await bridge.beginRecording({ mimeType: this.mimeType, width: REC_W, height: REC_H, fps: REC_FPS });
    }

    const opts: MediaRecorderOptions = { videoBitsPerSecond: VIDEO_BPS, audioBitsPerSecond: AUDIO_BPS };
    if (this.mimeType) opts.mimeType = this.mimeType;

    const rec = new MediaRecorder(this.compositeStream, opts);
    rec.ondataavailable = (ev: BlobEvent) => {
      if (!ev.data || ev.data.size <= 0) return;
      if (bridge?.pushChunk) {
        const blob = ev.data;
        this.chunkQueue = this.chunkQueue.then(async () => {
          const buf = await blob.arrayBuffer();
          await bridge.pushChunk?.(buf);
        });
      } else {
        this.localFallbackChunks.push(ev.data);
      }
    };

    this.recorder = rec;
    this.recordStartMs = performance.now();
    this.recording = true;
    rec.start(250);
    return this.mimeType;
  }

  public async stopRecording(clips: TrailerClipMarker[]): Promise<number> {
    if (!this.recording || !this.recorder) return 0;
    const durationSec = this.getElapsedSec();
    const rec = this.recorder;

    await new Promise<void>((resolve) => {
      rec.onstop = () => resolve();
      try {
        if (rec.state !== 'inactive') rec.stop();
        else resolve();
      } catch { resolve(); }
    });

    await this.chunkQueue;
    this.recording = false;
    this.recorder = null;

    if (this.compositeStream) {
      for (const track of this.compositeStream.getVideoTracks()) {
        try { track.stop(); } catch { /* ignore */ }
      }
      this.compositeStream = null;
    }

    const bridge = window.neonTrailerBridge;
    if (bridge?.finishRecording) {
      await bridge.finishRecording({ durationSec, clips, mimeType: this.mimeType });
    } else if (this.localFallbackChunks.length > 0) {
      const blob = new Blob(this.localFallbackChunks, { type: this.mimeType || 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'NEON_REMNANT_trailer_1080p60.webm';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      this.localFallbackChunks = [];
    }
    return durationSec;
  }

  public compositeFrame(gameCanvas: HTMLCanvasElement, hiDpiCanvas: HTMLCanvasElement | null, dt: number): void {
    const safeDt = Math.max(0, Math.min(0.05, dt));
    this.globalTime += safeDt;
    if (this.recording) this.renderedFrames += 1;

    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#05070C';
    ctx.fillRect(0, 0, REC_W, REC_H);

    // 1. Exact 3x integer nearest-neighbor pixel canvas upscale (640x360 -> 1920x1080)
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(gameCanvas, 0, 0, REC_W, REC_H);

    // 2. Subtle pre-baked cyber scanlines & soft edge vignette
    ctx.drawImage(this.scanlineCanvas, 0, 0);

    // 3. Native 1920x1080 crisp vector High-DPI HUD
    if (hiDpiCanvas && hiDpiCanvas.width > 0 && hiDpiCanvas.height > 0) {
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(hiDpiCanvas, 0, 0, REC_W, REC_H);
    }

    // 4. Snappy cyber arc/glitch scene transition
    if (this.transitionTimer > 0) {
      this.transitionTimer = Math.max(0, this.transitionTimer - safeDt);
      this.renderTransitionGlitch(ctx, this.transitionTimer / this.transitionDuration);
    }

    // 5. Lower-left act lower-third card
    if (this.actCard && !this.outroActive) {
      this.actCard.elapsed += safeDt;
      if (this.actCard.elapsed >= this.actCard.duration) this.actCard = null;
      else this.renderActCard(ctx, this.actCard);
    }

    // 6. 2.8s final neon glitch title outro card
    if (this.outroActive) {
      this.outroElapsed = Math.min(this.outroDuration, this.outroElapsed + safeDt);
      this.renderOutroCard(ctx, this.outroElapsed, this.outroDuration);
    }
  }

  private pickBestMimeType(): string {
    const candidates = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm;codecs=h264,opus', 'video/webm'];
    for (const mime of candidates) {
      if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) return mime;
    }
    return '';
  }

  private bakeScanlineOverlay(): void {
    const sctx = this.scanlineCanvas.getContext('2d');
    if (!sctx) return;
    sctx.clearRect(0, 0, REC_W, REC_H);
    sctx.fillStyle = 'rgba(0, 0, 0, 0.085)';
    for (let y = 2; y < REC_H; y += 3) sctx.fillRect(0, y, REC_W, 1);
    const vig = sctx.createRadialGradient(REC_W * 0.5, REC_H * 0.5, REC_H * 0.42, REC_W * 0.5, REC_H * 0.5, REC_W * 0.68);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(3, 5, 11, 0.24)');
    sctx.fillStyle = vig;
    sctx.fillRect(0, 0, REC_W, REC_H);
  }

  private renderTransitionGlitch(ctx: CanvasRenderingContext2D, t: number): void {
    ctx.save();
    if (t > 0.55) {
      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = ((t - 0.55) / 0.45) * 0.62;
      ctx.fillRect(0, 0, REC_W, REC_H);
    }
    for (let i = 0; i < 9; i++) {
      const seed = Math.sin(this.globalTime * 87 + i * 19.7);
      const y = Math.floor(((i + 0.5) / 9) * REC_H + seed * 32);
      const h = Math.max(4, Math.floor((14 + (i % 3) * 10) * t));
      ctx.globalAlpha = t * 0.55;
      ctx.fillStyle = i % 2 === 0 ? this.transitionAccent : '#FF2A85';
      ctx.fillRect(0, y, REC_W, h);
    }
    ctx.restore();
  }

  private renderActCard(ctx: CanvasRenderingContext2D, card: ActCardState): void {
    const fadeIn = Math.min(1, card.elapsed / 0.18);
    const fadeOut = Math.min(1, (card.duration - card.elapsed) / 0.42);
    const alpha = Math.max(0, Math.min(fadeIn, fadeOut));
    if (alpha <= 0.01) return;

    const x = 42 + (1 - fadeIn) * -36;
    const y = REC_H - 134;
    ctx.save();
    ctx.globalAlpha = alpha * 0.9;
    ctx.fillStyle = 'rgba(6, 10, 20, 0.84)';
    ctx.fillRect(x, y, 636, 90);
    ctx.fillStyle = card.accent;
    ctx.fillRect(x, y, 6, 90);
    ctx.fillRect(x, y, 220, 2);

    ctx.globalAlpha = alpha;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = `700 17px ${FONT_STACK}`;
    ctx.fillStyle = card.accent;
    ctx.fillText(card.kicker, x + 22, y + 12);
    ctx.font = `900 30px ${FONT_STACK}`;
    ctx.fillStyle = '#F2F7FF';
    ctx.fillText(card.title, x + 22, y + 34);
    ctx.font = `600 16px ${FONT_STACK}`;
    ctx.fillStyle = '#A8C0DC';
    ctx.fillText(card.subtitle, x + 22, y + 68, 596);
    ctx.restore();
  }

  private renderOutroCard(ctx: CanvasRenderingContext2D, t: number, total: number): void {
    const bgAlpha = Math.min(1, t / 0.38);
    const contentIn = Math.max(0, Math.min(1, (t - 0.16) / 0.42));
    const fadeOut = t > total - 0.42 ? Math.max(0, (total - t) / 0.42) : 1;

    ctx.save();
    ctx.fillStyle = '#05070C';
    ctx.globalAlpha = bgAlpha;
    ctx.fillRect(0, 0, REC_W, REC_H);

    const glow = ctx.createRadialGradient(REC_W * 0.5, REC_H * 0.45, 30, REC_W * 0.5, REC_H * 0.45, 680);
    glow.addColorStop(0, 'rgba(0, 240, 255, 0.16)');
    glow.addColorStop(0.55, 'rgba(255, 42, 133, 0.08)');
    glow.addColorStop(1, 'rgba(5, 7, 12, 0)');
    ctx.globalAlpha = contentIn * fadeOut;
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, REC_W, REC_H);

    const barW = 760 * contentIn;
    ctx.fillStyle = '#00F0FF';
    ctx.globalAlpha = contentIn * fadeOut * 0.75;
    ctx.fillRect(REC_W * 0.5 - barW * 0.5, REC_H * 0.34, barW, 2);
    ctx.fillStyle = '#FF2A85';
    ctx.fillRect(REC_W * 0.5 - barW * 0.38, REC_H * 0.65, barW * 0.76, 2);

    const glitchOffset = Math.sin(t * 28) > 0.78 ? (Math.sin(t * 91) > 0 ? 7 : -6) : 2.5;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 124px ${FONT_STACK}`;

    ctx.globalAlpha = contentIn * fadeOut * 0.72;
    ctx.fillStyle = '#FF2A85';
    ctx.fillText('NEON REMNANT', REC_W * 0.5 - glitchOffset, REC_H * 0.455);
    ctx.fillStyle = '#00F0FF';
    ctx.fillText('NEON REMNANT', REC_W * 0.5 + glitchOffset, REC_H * 0.455);

    ctx.globalAlpha = contentIn * fadeOut;
    ctx.shadowColor = '#00F0FF';
    ctx.shadowBlur = 28;
    ctx.fillStyle = '#F5FAFF';
    ctx.fillText('NEON REMNANT', REC_W * 0.5, REC_H * 0.455);
    ctx.shadowBlur = 0;

    ctx.font = `900 46px ${FONT_STACK}`;
    ctx.fillStyle = '#FFAE00';
    ctx.shadowColor = 'rgba(255, 174, 0, 0.55)';
    ctx.shadowBlur = 16;
    ctx.fillText('霓   虹   残   响', REC_W * 0.5, REC_H * 0.565);
    ctx.shadowBlur = 0;

    ctx.font = `700 24px ${FONT_STACK}`;
    ctx.fillStyle = '#C7E8FF';
    ctx.fillText('48ms 极限弹反  ·  八向相位瞬斩  ·  双武器变形连携  ·  三阶次元满月奥义', REC_W * 0.5, REC_H * 0.715);

    ctx.font = `600 18px ${FONT_STACK}`;
    ctx.fillStyle = '#7F96B4';
    ctx.fillText('2D CYBER-SAMURAI ACTION ROGUELITE  //  100% REAL-TIME ENGINE FOOTAGE', REC_W * 0.5, REC_H * 0.775);

    if (fadeOut < 1) {
      ctx.globalAlpha = 1 - fadeOut;
      ctx.fillStyle = '#05070C';
      ctx.fillRect(0, 0, REC_W, REC_H);
    }
    ctx.restore();
  }
}
