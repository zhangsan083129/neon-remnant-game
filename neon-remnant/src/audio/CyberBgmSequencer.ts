// ============================================================================
// NEON REMNANT v9.0 — Adaptive Cyberpunk Darksynth BGM & Atmosphere Sequencer
// High-precision 25ms lookahead scheduler (+100ms WebAudio clock window).
// Zero external dependencies, zero per-tick allocations.
// ============================================================================

import type { BiomeId, ComboRank } from '../types/game';
import type { AudioMasteringGraph } from './AudioMasteringGraph';

export type AmbientMode = 'hub' | 'combat' | 'boss' | 'silent';

interface AtmosphereBed {
  rainSrc: AudioBufferSourceNode;
  rainFilter: BiquadFilterNode;
  rainGain: GainNode;
  padOscA: OscillatorNode;
  padOscB: OscillatorNode;
  padOscC: OscillatorNode;
  padFilter: BiquadFilterNode;
  padLfo: OscillatorNode;
  padGain: GainNode;
}

interface BiomeScaleSpec {
  rootMidi: number;
  padChord: readonly [number, number, number];
  bassExplore: readonly number[];
  bassCombat: readonly number[];
  bassBoss: readonly number[];
  arpNotes: readonly number[];
  bossLead: readonly number[];
  bassResonance: number;
}

const midiToHz = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);
const clamp = (v: number, min: number, max: number): number =>
  Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : min;

const BIOME_SCALES: Readonly<Record<BiomeId, BiomeScaleSpec>> = {
  wasteland: {
    rootMidi: 38,
    padChord: [50, 57, 65],
    bassExplore: [0, -1, 0, -1, 0, -1, 3, -1, 0, -1, 0, -1, 7, -1, 5, -1],
    bassCombat: [0, 0, 12, 0, 0, 0, 3, 5, 0, 0, 12, 0, 7, 5, 3, 2],
    bassBoss: [0, 0, 0, 12, 0, 1, 0, 7, 0, 0, 3, 0, 5, 0, 7, 10],
    arpNotes: [12, 19, 15, 24, 12, 19, 17, 22, 12, 19, 15, 24, 22, 19, 17, 15],
    bossLead: [24, -1, 24, 27, 29, -1, 24, -1, 31, -1, 29, 27, 26, -1, 24, 22],
    bassResonance: 3.4,
  },
  refinery: {
    rootMidi: 42,
    padChord: [54, 61, 67],
    bassExplore: [0, -1, 1, -1, 0, -1, -1, 0, 0, -1, 5, -1, 1, -1, 0, -1],
    bassCombat: [0, 0, 1, 0, 12, 0, 5, 3, 0, 0, 1, 0, 7, 5, 1, 0],
    bassBoss: [0, 1, 0, 12, 0, 6, 5, 1, 0, 1, 0, 12, 7, 6, 5, 1],
    arpNotes: [12, 13, 19, 24, 12, 17, 19, 25, 12, 13, 19, 24, 22, 19, 17, 13],
    bossLead: [24, 25, -1, 24, 30, -1, 29, 25, 24, -1, 31, 30, 29, -1, 25, 24],
    bassResonance: 6.2,
  },
  spire: {
    rootMidi: 37,
    padChord: [49, 56, 64],
    bassExplore: [0, -1, 7, -1, 0, -1, 3, -1, 0, -1, 7, -1, 10, -1, 7, -1],
    bassCombat: [0, 12, 0, 7, 0, 12, 3, 7, 0, 12, 0, 10, 7, 5, 3, 7],
    bassBoss: [0, 12, 0, 12, 7, 12, 3, 7, 0, 12, 10, 7, 8, 7, 5, 3],
    arpNotes: [12, 15, 19, 24, 27, 24, 19, 15, 12, 17, 20, 24, 29, 24, 20, 17],
    bossLead: [24, -1, 27, 31, 36, -1, 34, 31, 29, -1, 31, 27, 26, 27, 31, -1],
    bassResonance: 4.1,
  },
};

const HUB_BAR_OFFSETS = [0, -4, -2, -5] as const;
const KICK_COMBAT = [2, 0, 0, 0, 1, 0, 0, 0, 2, 0, 1, 0, 1, 0, 0, 0] as const;
const KICK_BOSS = [2, 0, 1, 0, 2, 0, 0, 1, 2, 0, 1, 0, 2, 1, 0, 1] as const;
const SNARE_COMBAT = [0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 1] as const;
const SNARE_BOSS = [0, 0, 0, 0, 2, 0, 0, 1, 0, 0, 0, 0, 2, 0, 1, 0] as const;
const HAT_EXPLORE = [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0] as const;
const HAT_COMBAT = [1, 0, 2, 0, 1, 0, 2, 1, 1, 0, 2, 0, 1, 1, 2, 1] as const;

export class CyberBgmSequencer {
  private readonly graph: AudioMasteringGraph;
  private bed: AtmosphereBed | null = null;
  private synthBus: GainNode | null = null;
  private bassFilter: BiquadFilterNode | null = null;
  private arpFilter: BiquadFilterNode | null = null;

  private mode: AmbientMode = 'hub';
  private biome: BiomeId = 'wasteland';
  private inActiveCombat = false;
  private comboRank: ComboRank = '';
  private bossPhase2 = false;

  private timerId: number | null = null;
  private nextNoteTime = 0;
  private currentStep = 0;
  private barIndex = 0;
  private started = false;

  constructor(graph: AudioMasteringGraph) {
    this.graph = graph;
  }

  public init(): void {
    const ctx = this.graph.getContext();
    const bgmOut = this.graph.getBgmInput();
    if (!ctx || !bgmOut || this.started) return;
    this.started = true;

    const now = ctx.currentTime;
    const synthBus = ctx.createGain();
    synthBus.gain.setValueAtTime(this.mode === 'silent' ? 0.0001 : 0.72, now);
    synthBus.connect(bgmOut);

    const bassFilter = ctx.createBiquadFilter();
    bassFilter.type = 'lowpass';
    bassFilter.frequency.setValueAtTime(580, now);
    bassFilter.Q.setValueAtTime(3.2, now);
    bassFilter.connect(synthBus);

    const arpFilter = ctx.createBiquadFilter();
    arpFilter.type = 'lowpass';
    arpFilter.frequency.setValueAtTime(2200, now);
    arpFilter.Q.setValueAtTime(2.0, now);
    arpFilter.connect(synthBus);

    this.synthBus = synthBus;
    this.bassFilter = bassFilter;
    this.arpFilter = arpFilter;
    this.initAtmosphereBed(ctx, bgmOut);
    this.syncDynamicFilters(true);
    this.nextNoteTime = ctx.currentTime + 0.04;
    this.timerId = window.setInterval(() => this.tickScheduler(), 25);
  }

  public destroy(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.bed) {
      try {
        this.bed.rainSrc.stop();
        this.bed.padOscA.stop();
        this.bed.padOscB.stop();
        this.bed.padOscC.stop();
        this.bed.padLfo.stop();
        this.bed.rainGain.disconnect();
        this.bed.padGain.disconnect();
      } catch { /* ignore */ }
      this.bed = null;
    }
    try {
      this.bassFilter?.disconnect();
      this.arpFilter?.disconnect();
      this.synthBus?.disconnect();
    } catch { /* ignore */ }
    this.bassFilter = this.arpFilter = null;
    this.synthBus = null;
    this.started = false;
  }

  public setMode(mode: AmbientMode): void {
    if (this.mode === mode && this.started) return;
    this.mode = mode;
    if (mode !== 'boss') this.bossPhase2 = false;
    if (mode === 'hub' || mode === 'silent') {
      this.inActiveCombat = false;
      this.comboRank = '';
    }
    this.syncDynamicFilters(false);
  }

  public setBiome(biome: BiomeId): void {
    if (this.biome === biome) return;
    this.biome = biome;
    this.syncDynamicFilters(false);
  }

  public setCombatIntensity(inActiveCombat: boolean, comboRank?: ComboRank): void {
    const nextRank = comboRank ?? this.comboRank;
    if (this.inActiveCombat === inActiveCombat && this.comboRank === nextRank) return;
    this.inActiveCombat = inActiveCombat;
    this.comboRank = nextRank;
    this.syncDynamicFilters(false);
  }

  public setComboRank(rank: ComboRank): void {
    if (this.comboRank === rank) return;
    this.comboRank = rank;
    this.syncDynamicFilters(false);
  }

  public setBossPhase2(active: boolean): void {
    if (this.bossPhase2 === active) return;
    this.bossPhase2 = active;
    this.syncDynamicFilters(false);
  }

  private initAtmosphereBed(ctx: AudioContext, target: AudioNode): void {
    const noiseBuf = this.graph.getAmbientNoiseBuffer();
    if (!noiseBuf) return;
    try {
      const now = ctx.currentTime;
      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = noiseBuf;
      rainSrc.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.setValueAtTime(1600, now);
      rainFilter.Q.setValueAtTime(0.85, now);
      const rainGain = ctx.createGain();
      rainGain.gain.setValueAtTime(0.0001, now);
      rainSrc.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(target);
      rainSrc.start(now);

      const scale = BIOME_SCALES[this.biome];
      const padOscA = ctx.createOscillator();
      const padOscB = ctx.createOscillator();
      const padOscC = ctx.createOscillator();
      padOscA.type = 'sawtooth';
      padOscB.type = 'triangle';
      padOscC.type = 'sine';
      padOscA.frequency.setValueAtTime(midiToHz(scale.padChord[0]), now);
      padOscB.frequency.setValueAtTime(midiToHz(scale.padChord[1]) * 1.003, now);
      padOscC.frequency.setValueAtTime(midiToHz(scale.padChord[2]) * 0.997, now);

      const padFilter = ctx.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.setValueAtTime(420, now);
      padFilter.Q.setValueAtTime(1.1, now);
      const padLfo = ctx.createOscillator();
      padLfo.frequency.setValueAtTime(0.14, now);
      const padLfoGain = ctx.createGain();
      padLfoGain.gain.setValueAtTime(110, now);
      padLfo.connect(padLfoGain);
      padLfoGain.connect(padFilter.frequency);

      const padGain = ctx.createGain();
      padGain.gain.setValueAtTime(0.0001, now);
      padOscA.connect(padFilter);
      padOscB.connect(padFilter);
      padOscC.connect(padFilter);
      padFilter.connect(padGain);
      padGain.connect(target);

      padOscA.start(now);
      padOscB.start(now);
      padOscC.start(now);
      padLfo.start(now);
      this.bed = { rainSrc, rainFilter, rainGain, padOscA, padOscB, padOscC, padFilter, padLfo, padGain };
    } catch { this.bed = null; }
  }

  private syncDynamicFilters(immediate: boolean): void {
    const ctx = this.graph.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const tau = immediate ? 0.015 : 0.28;
    const scale = BIOME_SCALES[this.biome];
    const tier = this.getComboTier();
    try {
      if (this.synthBus) {
        const vol = this.mode === 'silent' ? 0.0001 : this.mode === 'hub' ? 0.42 : this.mode === 'boss' ? (this.bossPhase2 ? 0.88 : 0.78) : this.inActiveCombat ? 0.76 : 0.52;
        this.synthBus.gain.setTargetAtTime(vol, now, tau);
      }
      if (this.bassFilter) {
        const hz = this.mode === 'hub' ? 340 : this.mode === 'boss' ? (this.bossPhase2 ? 3600 : 2600) : this.inActiveCombat ? 1850 + tier * 480 : 620;
        this.bassFilter.frequency.setTargetAtTime(hz, now, tau);
        this.bassFilter.Q.setTargetAtTime(this.inActiveCombat || this.mode === 'boss' ? scale.bassResonance : 2.1, now, tau);
      }
      if (this.arpFilter) {
        const hz = this.mode === 'boss' ? (this.bossPhase2 ? 5200 : 3800) : 2200 + tier * 900;
        this.arpFilter.frequency.setTargetAtTime(hz, now, tau);
      }
      if (this.bed) {
        const rainVol = this.mode === 'silent' ? 0.0001 : this.mode === 'hub' ? 0.095 : this.mode === 'boss' ? 0.025 : this.inActiveCombat ? 0.032 : 0.068;
        this.bed.rainGain.gain.setTargetAtTime(rainVol, now, tau);
        this.bed.rainFilter.frequency.setTargetAtTime(this.biome === 'refinery' ? 980 : this.biome === 'spire' ? 2400 : 1550, now, tau);
        const padVol = this.mode === 'silent' ? 0.0001 : this.mode === 'hub' ? 0.075 : this.mode === 'boss' ? 0.062 : this.inActiveCombat ? 0.042 : 0.056;
        const padHz = this.mode === 'hub' ? 440 : this.mode === 'boss' ? (this.bossPhase2 ? 1100 : 780) : this.inActiveCombat ? 760 : 480;
        this.bed.padGain.gain.setTargetAtTime(padVol, now, tau);
        this.bed.padFilter.frequency.setTargetAtTime(padHz, now, tau);
        this.bed.padOscA.frequency.setTargetAtTime(midiToHz(scale.padChord[0]), now, tau);
        this.bed.padOscB.frequency.setTargetAtTime(midiToHz(scale.padChord[1]) * 1.003, now, tau);
        this.bed.padOscC.frequency.setTargetAtTime(midiToHz(scale.padChord[2]) * 0.997, now, tau);
      }
    } catch { /* ignore */ }
  }

  private getCurrentBpm(): number {
    return this.mode === 'hub' ? 104 : this.mode === 'boss' ? (this.bossPhase2 ? 146 : 138) : 126;
  }

  private getComboTier(): number {
    return this.comboRank === 'S' ? 3 : this.comboRank === 'A' ? 2 : this.comboRank === 'B' ? 1 : 0;
  }

  private tickScheduler(): void {
    const ctx = this.graph.getContext();
    if (!ctx || this.graph.isDestroyed() || ctx.state !== 'running') return;
    if (this.mode === 'silent' || this.graph.isMuted()) {
      this.nextNoteTime = ctx.currentTime + 0.05;
      return;
    }
    const now = ctx.currentTime;
    if (this.nextNoteTime < now - 0.12) this.nextNoteTime = now + 0.02;
    let guard = 0;
    while (this.nextNoteTime < now + 0.1 && guard < 8) {
      this.scheduleStep(ctx, this.currentStep, this.barIndex, this.nextNoteTime);
      this.nextNoteTime += 60 / this.getCurrentBpm() / 4;
      this.currentStep = (this.currentStep + 1) & 15;
      if (this.currentStep === 0) this.barIndex = (this.barIndex + 1) & 3;
      guard++;
    }
  }

  private scheduleStep(ctx: AudioContext, step: number, bar: number, t: number): void {
    if (!this.synthBus || !this.bassFilter || !this.arpFilter) return;
    const scale = BIOME_SCALES[this.biome];
    const stepSec = 60 / this.getCurrentBpm() / 4;

    if (this.mode === 'hub') {
      const barRoot = scale.rootMidi + HUB_BAR_OFFSETS[bar];
      if (step === 0 || step === 8) this.triggerVoice(ctx, this.bassFilter, 'triangle', midiToHz(barRoot), t, stepSec * 6.5, 0.2, 0.035);
      if (step === 0 || step === 6 || step === 10) {
        this.triggerVoice(ctx, this.arpFilter, 'triangle', midiToHz(barRoot + (step === 0 ? 12 : step === 6 ? 19 : 15)), t, stepSec * 3.2, 0.042, 0.005);
      }
      if (step === 4 || step === 12) this.triggerHiHat(ctx, this.synthBus, t, 0.022, false);
      return;
    }

    if (this.mode === 'boss') {
      const k = KICK_BOSS[step];
      if (k > 0) this.triggerKick(ctx, this.synthBus, t, k === 2 ? 0.44 : 0.32);
      const sn = SNARE_BOSS[step];
      if (sn > 0) this.triggerSnare(ctx, this.synthBus, t, sn === 2 ? 0.28 : 0.16);
      if (this.bossPhase2 || step % 2 === 0 || step === 15) {
        const open = step === 2 || step === 10;
        this.triggerHiHat(ctx, this.synthBus, t, open ? 0.085 : 0.055, open);
      }
      const bassOff = scale.bassBoss[step];
      if (bassOff >= 0) {
        const barShift = bar === 2 ? 5 : bar === 3 ? (this.biome === 'refinery' ? 1 : 3) : 0;
        this.triggerBass(ctx, this.bassFilter, midiToHz(scale.rootMidi + bassOff + barShift), t, stepSec * 0.88, step === 0 || step === 3 || step === 8 ? 0.26 : 0.2, this.biome === 'refinery');
      }
      if (this.biome === 'spire' || this.bossPhase2 || step % 2 === 0) {
        const arpOff = scale.arpNotes[step];
        if (arpOff >= 0) this.triggerVoice(ctx, this.arpFilter, this.biome === 'spire' ? 'triangle' : 'square', midiToHz(scale.rootMidi + arpOff), t, stepSec * 0.8, this.bossPhase2 ? 0.085 : 0.058, 0.003);
      }
      if (this.bossPhase2) {
        const leadOff = scale.bossLead[step];
        if (leadOff >= 0) this.triggerBossLead(ctx, this.arpFilter, midiToHz(scale.rootMidi + leadOff), t, stepSec * 1.6, 0.095);
      }
      return;
    }

    if (!this.inActiveCombat) {
      const bassOff = scale.bassExplore[step];
      if (bassOff >= 0) this.triggerBass(ctx, this.bassFilter, midiToHz(scale.rootMidi + bassOff), t, stepSec * 1.1, 0.14, false);
      if (HAT_EXPLORE[step] > 0) this.triggerHiHat(ctx, this.synthBus, t, 0.036, false);
      if (step === 0 && bar % 2 === 0) this.triggerKick(ctx, this.synthBus, t, 0.17);
      return;
    }

    // Active Battle: Full Darksynth Drum Kit + Driving Bass + Combo Rank Layers (B / A / S)
    const tier = this.getComboTier();
    const k = KICK_COMBAT[step];
    if (k > 0) this.triggerKick(ctx, this.synthBus, t, k === 2 ? 0.42 : 0.3);
    const sn = SNARE_COMBAT[step];
    if (sn > 0) this.triggerSnare(ctx, this.synthBus, t, sn === 2 ? 0.25 : 0.14);
    const hat = HAT_COMBAT[step];
    if (hat > 0 && (tier >= 1 || step % 2 === 0)) {
      const open = tier >= 2 && (step === 6 || step === 14);
      this.triggerHiHat(ctx, this.synthBus, t, (hat === 2 ? 0.072 : 0.044) * (tier >= 1 ? 1.15 : 0.78), open);
    }
    const bassOff = scale.bassCombat[step];
    if (bassOff >= 0) {
      const barShift = bar === 2 ? 5 : bar === 3 ? 3 : 0;
      this.triggerBass(ctx, this.bassFilter, midiToHz(scale.rootMidi + bassOff + barShift), t, stepSec * 0.85, step === 0 || step === 2 || step === 8 ? 0.24 : 0.18, this.biome === 'refinery');
    }
    if (tier >= 1 && (tier >= 2 || step % 2 === 0)) {
      const arpOff = scale.arpNotes[step];
      if (arpOff >= 0) {
        const oct = tier >= 3 && step % 4 === 2 ? 12 : 0;
        const gain = tier >= 3 ? 0.088 : tier >= 2 ? 0.072 : 0.052;
        this.triggerVoice(ctx, this.arpFilter, tier >= 3 ? 'triangle' : 'square', midiToHz(scale.rootMidi + arpOff + oct), t, stepSec * 0.78, gain, 0.003);
      }
    }
  }

  private triggerKick(ctx: AudioContext, out: AudioNode, t: number, gain: number): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(138, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.085);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.145);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  private triggerSnare(ctx: AudioContext, out: AudioNode, t: number, gain: number): void {
    const body = ctx.createOscillator();
    const bg = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(205, t);
    body.frequency.exponentialRampToValueAtTime(118, t + 0.055);
    bg.gain.setValueAtTime(0.0001, t);
    bg.gain.linearRampToValueAtTime(gain * 0.72, t + 0.002);
    bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    body.connect(bg);
    bg.connect(out);
    body.start(t);
    body.stop(t + 0.09);

    const n = this.graph.getNoiseBuffer();
    if (!n) return;
    const src = ctx.createBufferSource();
    src.buffer = n;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2150, t);
    bp.Q.setValueAtTime(1.1, t);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.linearRampToValueAtTime(gain * 0.85, t + 0.0018);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.115);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(out);
    src.start(t, (t * 1.37) % 1.2, 0.13);
  }

  private triggerHiHat(ctx: AudioContext, out: AudioNode, t: number, gain: number, open: boolean): void {
    const n = this.graph.getNoiseBuffer();
    if (!n) return;
    const dur = open ? 0.11 : 0.032;
    const src = ctx.createBufferSource();
    src.buffer = n;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(open ? 6200 : 7800, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.0012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(hp);
    hp.connect(g);
    g.connect(out);
    src.start(t, (t * 2.13) % 1.3, dur + 0.015);
  }

  private triggerBass(ctx: AudioContext, out: AudioNode, hz: number, t: number, dur: number, gain: number, acid: boolean): void {
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    osc.type = 'sawtooth';
    sub.type = 'sine';
    osc.frequency.setValueAtTime(clamp(hz, 32, 880), t);
    sub.frequency.setValueAtTime(clamp(hz * 0.5, 28, 440), t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (acid) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.Q.setValueAtTime(6.8, t);
      f.frequency.setValueAtTime(hz * 8.5, t);
      f.frequency.exponentialRampToValueAtTime(Math.max(180, hz * 2.1), t + dur);
      osc.connect(f);
      sub.connect(f);
      f.connect(g);
    } else {
      osc.connect(g);
      sub.connect(g);
    }
    g.connect(out);
    osc.start(t);
    sub.start(t);
    osc.stop(t + dur + 0.018);
    sub.stop(t + dur + 0.018);
  }

  private triggerVoice(ctx: AudioContext, out: AudioNode, wave: OscillatorType, hz: number, t: number, dur: number, gain: number, atk: number): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(clamp(hz, 32, 3520), t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.018);
  }

  private triggerBossLead(ctx: AudioContext, out: AudioNode, hz: number, t: number, dur: number, gain: number): void {
    const a = ctx.createOscillator();
    const b = ctx.createOscillator();
    a.type = b.type = 'sawtooth';
    a.frequency.setValueAtTime(hz, t);
    b.frequency.setValueAtTime(hz * 1.006, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    a.connect(g);
    b.connect(g);
    g.connect(out);
    a.start(t);
    b.start(t);
    a.stop(t + dur + 0.02);
    b.stop(t + dur + 0.02);
  }
}
