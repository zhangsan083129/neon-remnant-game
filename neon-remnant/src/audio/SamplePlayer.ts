// ============================================================================
// NEON REMNANT v3.0 — Hybrid Verified CC0 Sample Player
// Strictly loads ONLY verified CC0 audio files explicitly listed in SFX_MANIFEST
// under `public/sfx/` (relative `./sfx/<file>` URLs matching Vite `base: './'`).
// Zero 404 requests; instant zero-latency fallback to procedural SynthAudio
// whenever a sample is absent, still decoding, or unsupported by a codec.
// ============================================================================

export type SfxSampleKey =
  | 'blade_whoosh'
  | 'blade_draw'
  | 'metal_deflect'
  | 'hammer_impact'
  | 'ui_nav'
  | 'ui_confirm';

/**
 * Verified CC0 1.0 (Kenney.nl) audio files present in `public/sfx/`.
 * Every entry MUST exist in `public/sfx/` and have validated audio headers.
 */
export const SFX_MANIFEST: Readonly<Partial<Record<SfxSampleKey, string>>> = {
  blade_whoosh: 'blade_whoosh.ogg',
  blade_draw: 'blade_draw.ogg',
  metal_deflect: 'metal_deflect.ogg',
  hammer_impact: 'hammer_impact.ogg',
  ui_nav: 'ui_nav.wav',
  ui_confirm: 'ui_confirm.wav',
};

export interface SamplePlayOptions {
  /** Base playbackRate (default 1.0) */
  playbackRate?: number;
  /** Symmetric random rate jitter ratio, e.g. 0.05 -> ±5% (default 0.04) */
  rateJitter?: number;
  /** Output gain routed into SynthAudio's mastering chain (default 0.35) */
  gain?: number;
  /** Optional high-pass filter cutoff (Hz) to clear rumble while preserving blade air weight */
  highpassHz?: number;
  /** Optional low-pass filter cutoff (Hz) to tame harsh upper transients */
  lowpassHz?: number;
  /** Optional peaking/bandpass sculpting center frequency (Hz) for seamless layer blending */
  bandpassHz?: number;
  /** Optional Q factor for bandpass sculpting (default 1.2) */
  bandpassQ?: number;
  /** Optional high-shelf tilt (dB) at `shelfHz` (default 3200Hz) */
  shelfGainDb?: number;
  /** Optional high-shelf frequency (Hz, default 3200) */
  shelfHz?: number;
  /** Optional stereo pan (-1..1) when playing directly to an unpanned bus */
  pan?: number;
  /** Optional gentle attack fade-in in seconds to prevent clicks when blending with synth transients */
  fadeInSec?: number;
  /** Optional buffer start offset in seconds */
  offsetSec?: number;
  /** Optional max playback duration in seconds (with smooth fade-out tail) */
  durationSec?: number;
  /** Optional scheduled AudioContext start time (defaults to ctx.currentTime) */
  startTime?: number;
  /** Optional parallel auxiliary send destination (e.g., extra cyber-metal convolver send) */
  sendOut?: AudioNode;
  /** Optional parallel auxiliary send gain (0..1) */
  sendGain?: number;
}

export class SamplePlayer {
  private readonly buffers = new Map<SfxSampleKey, AudioBuffer>();
  private preloadStarted = false;
  private preloadPromise: Promise<void> | null = null;
  private destroyed = false;

  /**
   * Lazily fetches & decodes every sample explicitly listed in `SFX_MANIFEST`.
   * Never throws and never blocks gameplay audio.
   */
  public preload(ctx: AudioContext): void {
    if (this.preloadStarted || this.destroyed) return;
    if (typeof fetch !== 'function') return;
    this.preloadStarted = true;

    const entries = Object.entries(SFX_MANIFEST) as Array<[SfxSampleKey, string | undefined]>;
    const tasks: Array<Promise<void>> = [];
    for (let i = 0; i < entries.length; i++) {
      const [key, filename] = entries[i];
      if (!filename) continue;
      tasks.push(this.loadOne(ctx, key, `./sfx/${filename}`));
    }
    this.preloadPromise = Promise.all(tasks).then(() => undefined);
  }

  public async waitUntilReady(): Promise<void> {
    if (this.preloadPromise) {
      await this.preloadPromise;
    }
  }

  public has(key: SfxSampleKey): boolean {
    return this.buffers.has(key);
  }

  /**
   * Synchronously triggers a decoded CC0 sample routed through `out` (the shared
   * mastering chain or spatial voice panner). Returns `true` if played, `false`
   * if not yet decoded/absent.
   */
  public play(
    ctx: AudioContext,
    out: AudioNode,
    key: SfxSampleKey,
    opts?: SamplePlayOptions,
  ): boolean {
    if (this.destroyed) return false;
    const buffer = this.buffers.get(key);
    if (!buffer) return false;

    try {
      const startTime = Math.max(ctx.currentTime, opts?.startTime ?? ctx.currentTime);
      const baseRate = opts?.playbackRate ?? 1.0;
      const jitter = opts?.rateJitter ?? 0.04;
      const rate = Math.max(
        0.25,
        Math.min(4.0, baseRate * (1 + (Math.random() * 2 - 1) * jitter)),
      );
      const gainVal = Math.max(0.0001, opts?.gain ?? 0.35);

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.setValueAtTime(rate, startTime);

      let head: AudioNode = src;

      if (opts?.highpassHz && opts.highpassHz > 20) {
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(opts.highpassHz, startTime);
        hp.Q.setValueAtTime(0.707, startTime);
        head.connect(hp);
        head = hp;
      }

      if (opts?.bandpassHz && opts.bandpassHz > 40) {
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(opts.bandpassHz, startTime);
        bp.Q.setValueAtTime(Math.max(0.4, opts.bandpassQ ?? 1.2), startTime);
        head.connect(bp);
        head = bp;
      }

      if (opts?.lowpassHz && opts.lowpassHz > 40) {
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(opts.lowpassHz, startTime);
        lp.Q.setValueAtTime(0.707, startTime);
        head.connect(lp);
        head = lp;
      }

      if (opts?.shelfGainDb && Math.abs(opts.shelfGainDb) > 0.1) {
        const shelf = ctx.createBiquadFilter();
        shelf.type = 'highshelf';
        shelf.frequency.setValueAtTime(Math.max(500, opts.shelfHz ?? 3200), startTime);
        shelf.gain.setValueAtTime(opts.shelfGainDb, startTime);
        head.connect(shelf);
        head = shelf;
      }

      const gainNode = ctx.createGain();
      const fadeIn = opts?.fadeInSec ?? 0;
      if (fadeIn > 0.001) {
        gainNode.gain.setValueAtTime(0.0001, startTime);
        gainNode.gain.linearRampToValueAtTime(gainVal, startTime + fadeIn);
      } else {
        gainNode.gain.setValueAtTime(gainVal, startTime);
      }

      head.connect(gainNode);

      let tail: AudioNode = gainNode;
      if (
        opts?.pan !== undefined &&
        Math.abs(opts.pan) > 0.015 &&
        typeof ctx.createStereoPanner === 'function'
      ) {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(Math.max(-1, Math.min(1, opts.pan)), startTime);
        tail.connect(panner);
        tail = panner;
      }

      tail.connect(out);

      if (opts?.sendOut && (opts.sendGain ?? 0) > 0.001) {
        const auxGain = ctx.createGain();
        auxGain.gain.setValueAtTime(Math.min(1, opts.sendGain ?? 0), startTime);
        tail.connect(auxGain);
        auxGain.connect(opts.sendOut);
      }

      const offset = Math.max(0, Math.min(buffer.duration * 0.9, opts?.offsetSec ?? 0));
      if (opts?.durationSec && opts.durationSec > 0.01) {
        const dur = opts.durationSec;
        const fadeStart = Math.max(startTime + fadeIn, startTime + dur - 0.02);
        gainNode.gain.setValueAtTime(gainVal, fadeStart);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
        // Supply generous source-time ceiling so neither fast (>1) nor slow (<1) playback rates truncate early
        const sourceDur = Math.max(dur + 0.025, (dur + 0.025) * rate);
        src.start(startTime, offset, sourceDur);
      } else {
        src.start(startTime, offset);
      }
      return true;
    } catch {
      return false;
    }
  }

  public destroy(): void {
    this.destroyed = true;
    this.buffers.clear();
  }

  private async loadOne(ctx: AudioContext, key: SfxSampleKey, url: string): Promise<void> {
    try {
      const response = await fetch(url);
      if (!response.ok || this.destroyed) return;
      const arrayBuffer = await response.arrayBuffer();
      if (this.destroyed || arrayBuffer.byteLength < 64) return;
      const decoded = await ctx.decodeAudioData(arrayBuffer);
      if (!this.destroyed && decoded && decoded.length > 0) {
        this.buffers.set(key, decoded);
      }
    } catch {
      // Silently fall back to procedural SynthAudio if fetch or codec decode fails
    }
  }
}
