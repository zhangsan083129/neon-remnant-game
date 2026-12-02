// ============================================================================
// NEON REMNANT v9.0 — Dry Tactical Terminal UI SFX
// Always routed directly to dry `uiBus` (bypasses slow-mo LPF & sidechain
// ducking) for crisp, zero-blur feedback in pause, keybind, shop & forge UI.
// ============================================================================

import type { AudioMasteringGraph } from './AudioMasteringGraph';
import type { SamplePlayer } from './SamplePlayer';

const clamp = (v: number, min: number, max: number): number =>
  Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : min;

export class UiSfx {
  private readonly graph: AudioMasteringGraph;
  private readonly samples: SamplePlayer;

  constructor(graph: AudioMasteringGraph, samples: SamplePlayer) {
    this.graph = graph;
    this.samples = samples;
  }

  public playUiNav(index?: number, pitch?: number): void {
    const r = this.graph.ready('ui_nav', 18, undefined, 'ui');
    if (!r) return;
    const { ctx, out, now } = r;

    const indexShift = typeof index === 'number' ? 1 + (index % 4) * 0.032 : 1;
    const scale = clamp((pitch ?? 1) * indexShift, 0.82, 1.32);

    // Crisp tactical switch micro-tick + clean glass overtone
    this.graph.playTone(ctx, out, 'sine', 2950 * scale, 4200 * scale, now, 0.02, 0.1, 0.001);
    this.graph.playNoise(ctx, out, 'highpass', 5600, 4400, 1.4, now, 0.011, 0.06, 0.0008);
    this.samples.play(ctx, out, 'ui_nav', {
      startTime: now,
      playbackRate: 1.24 * scale,
      rateJitter: 0.02,
      gain: 0.21,
      highpassHz: 1800,
      durationSec: 0.032,
    });
  }

  public playUiConfirm(kind: 'relic' | 'shop' | 'upgrade' | 'default'): void {
    const r = this.graph.ready('ui_confirm', 55, undefined, 'ui');
    if (!r) return;
    const { ctx, out, now } = r;

    const notes =
      kind === 'upgrade'
        ? [880, 1108.73, 1318.5, 1760]
        : kind === 'shop'
          ? [783.99, 987.77, 1174.66, 1567.98]
          : [659.25, 987.77, 1318.5, 1975.53];

    for (let i = 0; i < notes.length; i++) {
      const t = now + i * 0.036;
      const dur = i === notes.length - 1 ? 0.2 : 0.11;
      this.graph.playTone(ctx, out, 'triangle', notes[i], notes[i], t, dur, 0.11, 0.0018);
      this.graph.playTone(ctx, out, 'sine', notes[i] * 2, notes[i] * 2, t, dur * 0.7, 0.05, 0.0018);
    }
    this.graph.playNoise(ctx, out, 'highpass', 6200, 4600, 1.5, now, 0.016, 0.065, 0.001);

    this.samples.play(ctx, out, 'ui_confirm', {
      startTime: now,
      playbackRate: kind === 'upgrade' ? 1.1 : 1.0,
      rateJitter: 0.02,
      gain: 0.23,
      highpassHz: 420,
      durationSec: 0.24,
    });
  }

  public playUiClick(pitch: number): void {
    const r = this.graph.ready('ui_click', 22, undefined, 'ui');
    if (!r) return;
    const { ctx, out, now } = r;

    const freq = clamp(2550 * pitch, 520, 4200);
    this.graph.playTone(ctx, out, 'sine', freq, freq * 1.22, now, 0.022, 0.095, 0.0012);
    this.graph.playNoise(ctx, out, 'highpass', 5200, 3800, 1.5, now, 0.01, 0.045, 0.0008);
    this.samples.play(ctx, out, 'ui_nav', {
      startTime: now,
      playbackRate: clamp(pitch, 0.8, 1.5),
      rateJitter: 0.02,
      gain: 0.17,
      highpassHz: 1600,
      durationSec: 0.032,
    });
  }

  public playShopReroll(): void {
    const r = this.graph.ready('shop_reroll', 120, undefined, 'ui');
    if (!r) return;
    const { ctx, out, now } = r;

    const ticks = [660, 880, 1100, 1320];
    for (let i = 0; i < ticks.length; i++) {
      const t = now + i * 0.034;
      this.graph.playTone(ctx, out, 'triangle', ticks[i], ticks[i] * 1.15, t, 0.05, 0.09, 0.0015);
      this.graph.playNoise(ctx, out, 'highpass', 4800, 3200, 1.8, t, 0.014, 0.055, 0.001);
    }
  }
}
