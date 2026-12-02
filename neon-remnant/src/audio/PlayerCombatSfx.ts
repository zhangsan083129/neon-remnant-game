// ============================================================================
// NEON REMNANT v9.0 — Player Combat, Weapon, Parry & Locomotion Foley SFX
// Strict whiff vs. impact acoustic separation:
// - Empty swings/dashes/footsteps route to `whiffSubBus` (trimmed low-end).
// - Hits, crits, parries & slams route to `impactSubBus` + dual-stage ducking.
// ============================================================================

import type { ChargeEvolutionLevel, SlashStyle, WeaponId } from '../types/game';
import type { AudioMasteringGraph } from './AudioMasteringGraph';
import { playArpeggio } from './AudioSynthPrimitives';
import type { OfflineImpactBaker } from './OfflineImpactBaker';
import type { SamplePlayer } from './SamplePlayer';

interface ActiveChargeVoice {
  weaponId: WeaponId;
  gain: GainNode;
  oscA: OscillatorNode;
  oscB: OscillatorNode;
  filter: BiquadFilterNode;
  noiseSrc?: AudioBufferSourceNode;
  noiseFilter?: BiquadFilterNode;
  lfo?: OscillatorNode;
  stopped: boolean;
}

export interface EnemyHitSfxParams {
  worldX?: number;
  isCrit: boolean;
  isBackstab: boolean;
  isFinisher: boolean;
  isHeavy: boolean;
  weaponId?: WeaponId;
  comboStep: number;
  isChargeAttack: boolean;
  isMorphAttack: boolean;
  isStaggerBreak: boolean;
}

const clamp = (v: number, min: number, max: number): number =>
  Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : min;

export class PlayerCombatSfx {
  private readonly graph: AudioMasteringGraph;
  private readonly baker: OfflineImpactBaker;
  private readonly samples: SamplePlayer;
  private activeCharge: ActiveChargeVoice | null = null;
  private parryChainCount = 0;
  private lastParryTimeMs = -Infinity;

  constructor(graph: AudioMasteringGraph, baker: OfflineImpactBaker, samples: SamplePlayer) {
    this.graph = graph;
    this.baker = baker;
    this.samples = samples;
  }

  public destroy(): void {
    this.stopChargeVoice(true);
  }

  public isChargeVoiceActive(): boolean {
    return this.activeCharge !== null && !this.activeCharge.stopped;
  }

  // ==========================================================================
  // CONTINUOUS CHARGE VOICE
  // ==========================================================================

  public setChargeProgress(active: boolean, ratio: number, weaponId: WeaponId): void {
    if (!active || this.graph.isMuted() || this.graph.isDestroyed()) {
      this.stopChargeVoice(false);
      return;
    }
    const ctx = this.graph.getContext();
    const sfxBus = this.graph.getSfxBus();
    if (!ctx || !sfxBus || ctx.state !== 'running') return;

    const r = clamp(ratio, 0, 1);
    const now = ctx.currentTime;
    if (!this.activeCharge || this.activeCharge.stopped || this.activeCharge.weaponId !== weaponId) {
      this.stopChargeVoice(false);
      this.startChargeVoice(ctx, sfxBus, weaponId, r);
    }

    const v = this.activeCharge;
    if (!v || v.stopped) return;
    try {
      const boost = r >= 0.99 ? 1.12 : 1.0;
      if (weaponId === 'neon_blade') {
        const f = 340 + Math.pow(r, 1.35) * 1160;
        v.oscA.frequency.setTargetAtTime(f, now, 0.032);
        v.oscB.frequency.setTargetAtTime(f * 2.015, now, 0.032);
        v.filter.frequency.setTargetAtTime(1400 + r * 4200, now, 0.035);
        v.noiseFilter?.frequency.setTargetAtTime(1800 + r * 3600, now, 0.035);
        v.gain.gain.setTargetAtTime((0.042 + r * 0.08) * boost, now, 0.03);
      } else {
        const f = 68 + Math.pow(r, 1.25) * 172;
        v.oscA.frequency.setTargetAtTime(f, now, 0.038);
        v.oscB.frequency.setTargetAtTime(f * 2.0, now, 0.038);
        v.filter.frequency.setTargetAtTime(250 + Math.pow(r, 1.3) * 1100, now, 0.038);
        v.noiseFilter?.frequency.setTargetAtTime(920 + r * 2400, now, 0.038);
        v.gain.gain.setTargetAtTime((0.055 + r * 0.095) * boost, now, 0.032);
      }
    } catch { /* ignore */ }
  }

  public stopChargeVoice(immediate: boolean): void {
    const v = this.activeCharge;
    this.activeCharge = null;
    if (!v || v.stopped) return;
    v.stopped = true;
    const ctx = this.graph.getContext();
    try {
      if (ctx && !immediate) {
        const now = ctx.currentTime;
        v.gain.gain.cancelScheduledValues(now);
        v.gain.gain.setValueAtTime(Math.max(0.0001, v.gain.gain.value), now);
        v.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
        const stopAt = now + 0.075;
        v.oscA.stop(stopAt);
        v.oscB.stop(stopAt);
        v.lfo?.stop(stopAt);
        v.noiseSrc?.stop(stopAt);
      } else {
        v.oscA.stop();
        v.oscB.stop();
        v.lfo?.stop();
        v.noiseSrc?.stop();
        v.gain.disconnect();
      }
    } catch { /* ignore */ }
  }

  private startChargeVoice(ctx: AudioContext, target: AudioNode, weaponId: WeaponId, initR: number): void {
    try {
      const now = ctx.currentTime;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.038 + initR * 0.04, now + 0.04);
      const filter = ctx.createBiquadFilter();
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const oscBGain = ctx.createGain();

      if (weaponId === 'neon_blade') {
        oscA.type = 'sawtooth';
        oscB.type = 'triangle';
        oscA.frequency.setValueAtTime(340, now);
        oscB.frequency.setValueAtTime(685, now);
        oscBGain.gain.setValueAtTime(0.42, now);
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1450, now);
        filter.Q.setValueAtTime(2.6, now);
      } else {
        oscA.type = 'sawtooth';
        oscB.type = 'square';
        oscA.frequency.setValueAtTime(68, now);
        oscB.frequency.setValueAtTime(136, now);
        oscBGain.gain.setValueAtTime(0.32, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(260, now);
        filter.Q.setValueAtTime(3.0, now);
      }
      oscA.connect(filter);
      oscB.connect(oscBGain);
      oscBGain.connect(filter);
      filter.connect(gain);
      gain.connect(target);

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(weaponId === 'neon_blade' ? 7.5 : 4.2, now);
      lfoGain.gain.setValueAtTime(weaponId === 'neon_blade' ? 18 : 6, now);
      lfo.connect(lfoGain);
      lfoGain.connect(oscA.frequency);

      let noiseSrc: AudioBufferSourceNode | undefined;
      let noiseFilter: BiquadFilterNode | undefined;
      const nBuf = this.graph.getNoiseBuffer();
      if (nBuf) {
        noiseSrc = ctx.createBufferSource();
        noiseSrc.buffer = nBuf;
        noiseSrc.loop = true;
        noiseFilter = ctx.createBiquadFilter();
        noiseFilter.type = 'bandpass';
        noiseFilter.frequency.setValueAtTime(weaponId === 'neon_blade' ? 1900 : 960, now);
        noiseFilter.Q.setValueAtTime(3.2, now);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.18, now);
        noiseSrc.connect(noiseFilter);
        noiseFilter.connect(ng);
        ng.connect(gain);
        noiseSrc.start(now);
      }
      oscA.start(now);
      oscB.start(now);
      lfo.start(now);
      this.activeCharge = { weaponId, gain, oscA, oscB, filter, noiseSrc, noiseFilter, lfo, stopped: false };
    } catch { this.activeCharge = null; }
  }

  // ==========================================================================
  // NEON BLADE WHIFF SWINGS (LEAN LOW-END -> WHIFF SUB-BUS!)
  // ==========================================================================

  public playNeonBlade(
    comboStep: number,
    slashStyle: SlashStyle | undefined,
    isAltSwing: boolean,
    worldX?: number,
    chargeLevel: ChargeEvolutionLevel = 1,
  ): void {
    const style: SlashStyle =
      slashStyle ??
      (comboStep >= 4 ? 'blade_combo_5' : comboStep === 3 ? 'blade_combo_4_a' : comboStep === 2 ? 'blade_combo_3' : comboStep === 1 ? 'blade_combo_2' : 'blade_combo_1');
    const key = style === 'blade_dash_slash' || style === 'blade_dash_slash_8way' ? 'blade_dash_slash' : style === 'blade_combo_4_b' ? 'blade_x_second' : 'blade';
    const r = this.graph.ready(key, 24, worldX, 'whiff');
    if (!r) return;
    const { ctx, out, now } = r;
    const j = 0.965 + Math.random() * 0.07;

    switch (style) {
      case 'blade_dash_slash':
      case 'blade_dash_slash_8way': {
        this.baker.play(ctx, out, 'airSwoosh', { startTime: now, playbackRate: style === 'blade_dash_slash_8way' ? 1.32 : 1.24, gain: 0.44, highpassHz: 230, durationSec: 0.16 });
        this.graph.playAirPressureSweep(ctx, out, 940 * j, 270 * j, 1.1, now, 0.13, 0.36, 0.0025);
        this.graph.playBladeEdgeSweep(ctx, out, 1450, 6000 * j, 1650 * j, 4.4, now, 0.125, 0.46, 0.002);
        this.graph.playPlasmaCrackle(ctx, out, now, 1.15, 1.2 * j);
        this.samples.play(ctx, out, 'blade_whoosh', { startTime: now, playbackRate: 1.3, rateJitter: 0.04, gain: 0.26, highpassHz: 360, shelfGainDb: 2.0, durationSec: 0.14 });
        return;
      }

      case 'blade_combo_3': {
        this.baker.play(ctx, out, 'airSwoosh', { startTime: now, playbackRate: 1.18, gain: 0.4, highpassHz: 240, durationSec: 0.17 });
        this.graph.playAirPressureSweep(ctx, out, 740 * j, 290 * j, 1.1, now, 0.125, 0.32, 0.003);
        this.graph.playAirPressureSweep(ctx, out, 360 * j, 980 * j, 1.15, now + 0.036, 0.115, 0.28, 0.004);
        this.graph.playBladeEdgeSweep(ctx, out, 1350, 5100 * j, 1800 * j, 4.2, now, 0.115, 0.4, 0.002);
        this.graph.playBladeEdgeSweep(ctx, out, 1550, 2700 * j, 5600 * j, 4.5, now + 0.04, 0.095, 0.32, 0.003);
        this.graph.playFmPartial(ctx, out, 2920 * j, 4120 * j, 980, 26, now + 0.018, 0.14, 0.1, 0.002);
        this.graph.playPlasmaCrackle(ctx, out, now, 0.95, 1.14 * j);
        this.samples.play(ctx, out, 'blade_whoosh', { startTime: now, playbackRate: 1.24, rateJitter: 0.04, gain: 0.26, highpassHz: 340, durationSec: 0.155 });
        return;
      }

      case 'blade_combo_4_a':
      case 'blade_combo_4_b': {
        const sec = style === 'blade_combo_4_b';
        const p = (sec ? 1.15 : 1.0) * j;
        this.baker.play(ctx, out, 'airSwoosh', { startTime: now, playbackRate: sec ? 1.46 : 1.32, gain: 0.34, highpassHz: 350, durationSec: 0.1 });
        this.graph.playAirPressureSweep(ctx, out, 980 * p, 340 * p, 1.2, now, 0.075, 0.32, 0.0018);
        this.graph.playBladeEdgeSweep(ctx, out, 1750, 6400 * p, 2150 * p, 5.2, now, 0.075, 0.46, 0.0015);
        this.graph.playFmPartial(ctx, out, (sec ? 4750 : 3900) * j, (sec ? 6700 : 5500) * j, 1200, 30, now, 0.1, sec ? 0.14 : 0.1, 0.001);
        this.graph.playPlasmaCrackle(ctx, out, now, sec ? 1.05 : 0.85, 1.26 * p);
        this.samples.play(ctx, out, 'blade_whoosh', { startTime: now, playbackRate: sec ? 1.48 : 1.34, rateJitter: 0.03, gain: 0.22, highpassHz: 420, durationSec: 0.09 });
        return;
      }

      case 'blade_combo_5': {
        this.baker.play(ctx, out, 'airSwoosh', { startTime: now, playbackRate: 1.3, gain: 0.48, highpassHz: 210, durationSec: 0.18 });
        this.baker.play(ctx, out, 'crystalShatter', { startTime: now + 0.008, playbackRate: 1.28, gain: 0.22, highpassHz: 2600, durationSec: 0.18 });
        this.graph.playSubPunch(ctx, out, 138, 48, now, 0.075, 0.18);
        this.graph.playAirPressureSweep(ctx, out, 1080 * j, 250 * j, 1.05, now, 0.155, 0.42, 0.002);
        this.graph.playBladeEdgeSweep(ctx, out, 1500, 6800 * j, 1650 * j, 4.8, now, 0.14, 0.5, 0.0015);
        this.graph.playFmPartial(ctx, out, 3850 * j, 5440 * j, 1900, 35, now, 0.22, 0.17, 0.001);
        this.graph.playPlasmaCrackle(ctx, out, now, 1.32, 1.24 * j);
        this.samples.play(ctx, out, 'blade_whoosh', { startTime: now, playbackRate: 1.32, rateJitter: 0.03, gain: 0.3, highpassHz: 320, durationSec: 0.16 });
        return;
      }

      case 'blade_up_slash':
      case 'blade_up_slash_alt': {
        const alt = style === 'blade_up_slash_alt' || isAltSwing;
        const p = (alt ? 1.09 : 1.0) * j;
        this.baker.play(ctx, out, 'airSwoosh', { startTime: now, playbackRate: alt ? 1.24 : 1.12, gain: 0.28, highpassHz: 300, durationSec: 0.115 });
        this.graph.playAirPressureSweep(ctx, out, 320 * p, 900 * p, 1.1, now, 0.09, 0.3, 0.003);
        this.graph.playBladeEdgeSweep(ctx, out, 1350, 2500 * p, 5400 * p, 3.9, now, 0.048, 0.34, 0.0025);
        this.graph.playBladeEdgeSweep(ctx, out, 1450, 5200 * p, 1900 * p, 4.1, now + 0.02, 0.08, 0.34, 0.0025);
        this.graph.playPlasmaCrackle(ctx, out, now, alt ? 0.72 : 0.52, p);
        this.samples.play(ctx, out, 'blade_whoosh', { startTime: now, playbackRate: alt ? 1.28 : 1.18, rateJitter: 0.035, gain: 0.22, highpassHz: 380, durationSec: 0.105 });
        return;
      }

      case 'blade_down_slash':
      case 'blade_down_slash_alt':
      case 'blade_air_slash':
      case 'blade_air_slash_alt': {
        const alt = style === 'blade_down_slash_alt' || style === 'blade_air_slash_alt' || isAltSwing;
        const isDown = style === 'blade_down_slash' || style === 'blade_down_slash_alt';
        const p = (alt ? 1.09 : 0.99) * j;
        this.baker.play(ctx, out, 'airSwoosh', { startTime: now, playbackRate: alt ? 1.21 : 1.09, gain: 0.31, highpassHz: 280, durationSec: isDown ? 0.11 : 0.125 });
        this.graph.playAirPressureSweep(ctx, out, (isDown ? 860 : 780) * p, 290 * p, 1.1, now, 0.095, 0.32, 0.003);
        this.graph.playBladeEdgeSweep(ctx, out, 1350, (isDown ? 5250 : 4950) * p, 1720 * p, 4.1, now, 0.092, 0.38, 0.0022);
        this.graph.playPlasmaCrackle(ctx, out, now, alt ? 0.7 : 0.52, p);
        this.samples.play(ctx, out, 'blade_whoosh', { startTime: now, playbackRate: alt ? 1.21 : 1.11, rateJitter: 0.038, gain: 0.23, highpassHz: 345, durationSec: 0.105 });
        return;
      }

      case 'blade_combo_2': {
        const p = 1.09 * j;
        this.baker.play(ctx, out, 'airSwoosh', { startTime: now, playbackRate: 1.16, gain: 0.32, highpassHz: 270, durationSec: 0.125 });
        this.graph.playAirPressureSweep(ctx, out, 460 * p, 920 * p, 1.1, now, 0.095, 0.32, 0.0028);
        this.graph.playBladeEdgeSweep(ctx, out, 1380, 4600 * p, 1850 * p, 4.2, now, 0.095, 0.4, 0.0022);
        this.graph.playPlasmaCrackle(ctx, out, now, 0.74, p);
        this.samples.play(ctx, out, 'blade_whoosh', { startTime: now, playbackRate: 1.18, rateJitter: 0.04, gain: 0.24, highpassHz: 340, durationSec: 0.115 });
        return;
      }

      default: {
        const lvl = 1 + (chargeLevel - 1) * 0.03;
        const p = j * lvl;
        this.baker.play(ctx, out, 'airSwoosh', { startTime: now, playbackRate: 1.04 * lvl, gain: 0.3, highpassHz: 260, durationSec: 0.12 });
        this.graph.playAirPressureSweep(ctx, out, 760 * p, 270 * p, 1.08, now, 0.095, 0.3, 0.003);
        this.graph.playBladeEdgeSweep(ctx, out, 1320, 4450 * p, 1650 * p, 4.0, now, 0.09, 0.38, 0.0025);
        this.graph.playPlasmaCrackle(ctx, out, now, 0.56, p);
        this.samples.play(ctx, out, 'blade_whoosh', { startTime: now, playbackRate: 1.06, rateJitter: 0.04, gain: 0.23, highpassHz: 330, durationSec: 0.11 });
      }
    }
  }

  // ==========================================================================
  // VISCERAL ENEMY IMPACT (ROUND-ROBIN + SIDECHAIN DUCKING)
  // ==========================================================================

  public playEnemyHit(params: EnemyHitSfxParams): void {
    const { worldX, isCrit, isBackstab, isFinisher, isHeavy, weaponId, comboStep, isChargeAttack, isMorphAttack, isStaggerBreak } = params;
    const hammerHit = isHeavy || weaponId === 'rail_hammer';
    const highTier = isCrit || isFinisher || comboStep >= 4 || isChargeAttack || isMorphAttack || isStaggerBreak;
    const key = hammerHit ? 'enemy_hit_heavy' : highTier ? 'enemy_hit_crit' : 'enemy_hit_light';
    const r = this.graph.ready(key, 22, worldX, 'impact');
    if (!r) return;
    const { ctx, out, now } = r;

    const duck = hammerHit
      ? isChargeAttack || isStaggerBreak ? 1.0 : 0.85
      : highTier ? 0.78 : 0.48 + Math.min(0.18, comboStep * 0.045);
    this.graph.triggerImpactDuck(duck);
    const det = 0.965 + Math.random() * 0.07;

    if (hammerHit) {
      this.baker.playGroup(ctx, out, 'hammerCrushImpact', { startTime: now, playbackRate: isChargeAttack ? 0.92 : 1.02, rateJitter: 0.035, gain: isChargeAttack ? 0.76 : 0.64, durationSec: isChargeAttack ? 0.42 : 0.3 });
      this.graph.playSubPunch(ctx, out, 142, 26, now, isChargeAttack ? 0.22 : 0.15, isChargeAttack ? 0.44 : 0.36);
      this.graph.playTone(ctx, out, 'sawtooth', 180 * det, 72 * det, now + 0.01, 0.11, 0.16, 0.002);
      this.samples.play(ctx, out, 'hammer_impact', { startTime: now, playbackRate: isChargeAttack ? 0.9 : 1.02, rateJitter: 0.05, gain: 0.38, lowpassHz: 4600 });
    } else {
      const stepPitch = isChargeAttack ? 0.96 : 0.97 + Math.min(4, comboStep) * 0.032;
      this.baker.playGroup(ctx, out, 'katanaHitFleshArmor', { startTime: now, playbackRate: stepPitch, rateJitter: 0.03, gain: highTier ? 0.68 : 0.56 + Math.min(4, comboStep) * 0.03 });
      this.graph.playNoise(ctx, out, 'bandpass', 1080 * det, 280 * det, 1.35, now, 0.052, 0.24, 0.001);
      this.graph.playSubPunch(ctx, out, 122 + Math.min(4, comboStep) * 4, 39, now, highTier ? 0.075 : 0.055, highTier ? 0.32 : 0.22 + Math.min(4, comboStep) * 0.02);
    }

    if (highTier) {
      this.baker.playGroup(ctx, out, 'katanaHitCritGore', { startTime: now, playbackRate: isChargeAttack ? 0.96 : 1.05, rateJitter: 0.03, gain: isChargeAttack || isFinisher ? 0.54 : 0.4 });
      this.graph.playFmPartial(ctx, out, 4850 * det, 6860 * det, 1450, 32, now + 0.002, 0.18, 0.13, 0.001);
    }
    if (isBackstab) {
      this.graph.playFmPartial(ctx, out, 5900 * det, 8850 * det, 1150, 28, now + 0.004, 0.12, 0.11, 0.001);
    }
  }

  // ==========================================================================
  // SEKIRO / KATANA ZERO STEEL PARRY & CHAIN PITCH ESCALATION
  // ==========================================================================

  private nextParryRate(): number {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.parryChainCount = nowMs - this.lastParryTimeMs < 1800 ? Math.min(7, this.parryChainCount + 1) : 0;
    this.lastParryTimeMs = nowMs;
    return 1 + this.parryChainCount * 0.04;
  }

  public playBulletDeflect(worldX?: number): void {
    const r = this.graph.ready('bullet_deflect', 28, worldX, 'impact');
    if (!r) return;
    const rate = this.nextParryRate();
    this.graph.triggerImpactDuck(0.86);
    this.baker.playGroup(r.ctx, r.out, 'parrySteelClang', { startTime: r.now, playbackRate: rate, rateJitter: 0.02, gain: 0.72 });
    this.graph.playSubPunch(r.ctx, r.out, 165, 52, r.now, 0.055, 0.24);
    this.samples.play(r.ctx, r.out, 'metal_deflect', { startTime: r.now, playbackRate: 1.04 * rate, rateJitter: 0.025, gain: 0.34, highpassHz: 480, durationSec: 0.24 });
  }

  public playParryClang(broken: boolean, worldX?: number): void {
    const r = this.graph.ready('parry_clang', 36, worldX, 'impact');
    if (!r) return;
    const rate = this.nextParryRate();
    this.graph.triggerImpactDuck(broken ? 0.96 : 0.88);
    this.baker.playGroup(r.ctx, r.out, 'parrySteelClang', { startTime: r.now, playbackRate: broken ? 0.92 : rate, rateJitter: 0.02, gain: broken ? 0.78 : 0.7 });
    this.graph.playSubPunch(r.ctx, r.out, 175, 44, r.now, broken ? 0.14 : 0.08, broken ? 0.36 : 0.24);
    if (broken) this.baker.play(r.ctx, r.out, 'crystalShatter', { startTime: r.now + 0.012, playbackRate: 1.1, gain: 0.42, durationSec: 0.26 });
    this.samples.play(r.ctx, r.out, 'metal_deflect', { startTime: r.now, playbackRate: (broken ? 0.9 : 1.05) * rate, rateJitter: 0.03, gain: 0.36, highpassHz: 420, durationSec: 0.26 });
  }

  public playParryBurst(count: number, worldX?: number): void {
    const r = this.graph.ready('parry_burst', 55, worldX, 'impact');
    if (!r) return;
    const extra = Math.min(4, Math.max(0, count - 1));
    this.graph.triggerImpactDuck(0.92);
    this.baker.playGroup(r.ctx, r.out, 'parrySteelClang', { startTime: r.now, playbackRate: 1.08 + extra * 0.055, rateJitter: 0.02, gain: 0.72 });
    this.baker.play(r.ctx, r.out, 'crystalShatter', { startTime: r.now + 0.008, playbackRate: 1.2 + extra * 0.06, gain: 0.32, highpassHz: 2400, durationSec: 0.2 });
    this.graph.playSubPunch(r.ctx, r.out, 170, 42, r.now, 0.12, 0.32);
  }

  // ==========================================================================
  // RAIL HAMMER, SYNC-FIXED MORPH & DEDUPLICATED CHARGE RELEASES
  // ==========================================================================

  public playHammerChargeHum(durationMs: number, worldX?: number): void {
    const durSec = clamp(durationMs / 1000, 0.05, 0.26);
    const r = this.graph.ready('hammer_windup', 65, worldX, 'whiff');
    if (!r) return;
    this.graph.playTone(r.ctx, r.out, 'sawtooth', 78, 175, r.now, durSec, 0.1, 0.008);
    this.graph.playNoise(r.ctx, r.out, 'bandpass', 520, 1450, 2.2, r.now, durSec, 0.12, 0.006);
  }

  public playRailHammerSlam(slashStyle: SlashStyle | undefined, worldX?: number, chargeLevel: ChargeEvolutionLevel = 1): void {
    if (slashStyle === 'hammer_rising_cleave') {
      const r = this.graph.ready('hammer_rising', 65, worldX, 'impact');
      if (!r) return;
      this.graph.triggerImpactDuck(0.76);
      this.baker.playGroup(r.ctx, r.out, 'hammerCrushImpact', { startTime: r.now, playbackRate: 1.18, rateJitter: 0.03, gain: 0.5, durationSec: 0.24 });
      this.graph.playAirPressureSweep(r.ctx, r.out, 260, 1080, 1.15, r.now, 0.14, 0.36, 0.003);
      this.graph.playTone(r.ctx, r.out, 'sawtooth', 120, 340, r.now, 0.12, 0.14, 0.003);
      this.graph.playPlasmaCrackle(r.ctx, r.out, r.now + 0.01, 0.95, 1.08);
      return;
    }
    const r = this.graph.ready('hammer_slam', 60, worldX, 'impact');
    if (!r) return;
    this.graph.triggerImpactDuck(0.84);
    this.baker.playGroup(r.ctx, r.out, 'hammerCrushImpact', { startTime: r.now, playbackRate: 1.02 - (chargeLevel - 1) * 0.04, rateJitter: 0.035, gain: 0.62, durationSec: 0.32 });
    this.graph.playAirPressureSweep(r.ctx, r.out, 620, 160, 1.05, r.now, 0.13, 0.28, 0.002);
    this.samples.play(r.ctx, r.out, 'hammer_impact', { startTime: r.now, playbackRate: 0.96, rateJitter: 0.05, gain: 0.34, lowpassHz: 4400 });
  }

  /** Frame 0 of `player:morph_attack` — mechanical rail/sheath lock + leap anticipation ONLY (ZERO midair slam boom!). */
  public playMorphTransform(toWeapon: WeaponId, worldX?: number): void {
    const r = this.graph.ready(`morph_xfm_${toWeapon}`, 70, worldX, 'whiff');
    if (!r) return;
    if (toWeapon === 'rail_hammer') {
      this.graph.playFmPartial(r.ctx, r.out, 1680, 2640, 820, 25, r.now, 0.055, 0.18, 0.001);
      this.graph.playTone(r.ctx, r.out, 'square', 220, 480, r.now, 0.042, 0.1, 0.0015);
      this.graph.playAirPressureSweep(r.ctx, r.out, 340, 1380, 1.3, r.now + 0.01, 0.095, 0.28, 0.003);
      this.graph.playNoise(r.ctx, r.out, 'highpass', 3600, 1800, 1.8, r.now, 0.032, 0.16, 0.001);
    } else {
      this.graph.playFmPartial(r.ctx, r.out, 3200, 4800, 720, 22, r.now, 0.05, 0.15, 0.001);
      this.samples.play(r.ctx, r.out, 'blade_draw', { startTime: r.now, playbackRate: 1.24, rateJitter: 0.03, gain: 0.26, highpassHz: 600, durationSec: 0.09 });
    }
  }

  /** Active hitbox frame (`player:attack` with `isMorphAttack: true`) — frame-locked strike! */
  public playMorphStrike(weaponId: WeaponId, slashStyle: SlashStyle | undefined, worldX?: number): void {
    if (weaponId === 'rail_hammer' || slashStyle === 'hammer_morph_slam') {
      const r = this.graph.ready('morph_hammer_slam', 80, worldX, 'impact');
      if (!r) return;
      this.graph.triggerImpactDuck(0.94);
      this.baker.playGroup(r.ctx, r.out, 'hammerCrushImpact', { startTime: r.now, playbackRate: 0.94, rateJitter: 0.03, gain: 0.78 });
      this.baker.play(r.ctx, r.out, 'railBoom', { startTime: r.now, playbackRate: 0.98, gain: 0.44, durationSec: 0.36 });
      this.samples.play(r.ctx, r.out, 'hammer_impact', { startTime: r.now, playbackRate: 0.92, rateJitter: 0.04, gain: 0.4, lowpassHz: 4600 });
    } else {
      const r = this.graph.ready('morph_blade_slash', 60, worldX, 'whiff');
      if (!r) return;
      this.baker.play(r.ctx, r.out, 'airSwoosh', { startTime: r.now, playbackRate: 1.32, gain: 0.48, highpassHz: 230, durationSec: 0.16 });
      this.graph.playAirPressureSweep(r.ctx, r.out, 980, 260, 1.05, r.now, 0.13, 0.36, 0.002);
      this.graph.playBladeEdgeSweep(r.ctx, r.out, 1500, 6200, 1750, 4.6, r.now, 0.12, 0.48, 0.0015);
      this.graph.playPlasmaCrackle(r.ctx, r.out, r.now, 1.2, 1.24);
    }
  }

  /** Brief 55ms coil-release ignition snap for `hammer_charge_quake` windup (NO premature explosion). */
  public playChargeReleaseIgnition(worldX?: number): void {
    const r = this.graph.ready('charge_rel_ign', 60, worldX, 'whiff');
    if (!r) return;
    this.graph.playTone(r.ctx, r.out, 'sawtooth', 160, 460, r.now, 0.05, 0.14, 0.002);
    this.graph.playNoise(r.ctx, r.out, 'highpass', 3200, 1400, 1.8, r.now, 0.045, 0.16, 0.001);
  }

  public playChargeRelease(
    weaponId: WeaponId,
    slashStyle: SlashStyle,
    chargeRatio: number,
    isFullCharge: boolean,
    worldX?: number,
    chargeLevel: ChargeEvolutionLevel = 1,
  ): void {
    const isHammer = weaponId === 'rail_hammer' || slashStyle === 'hammer_charge_quake';
    const r = this.graph.ready(`charge_rel_${slashStyle}`, 75, worldX, isHammer ? 'impact' : 'whiff');
    if (!r) return;
    const { ctx, out, now } = r;
    const scale = (isFullCharge ? 1.0 : 0.8) * (1 + (chargeLevel - 1) * 0.08);

    if (isHammer) {
      this.graph.triggerImpactDuck(0.96);
      this.baker.playGroup(ctx, out, 'hammerCrushImpact', { startTime: now, playbackRate: 0.88 - (chargeLevel - 1) * 0.03, gain: 0.82 * clamp(chargeRatio, 0.7, 1.1) });
      this.baker.play(ctx, out, 'railBoom', { startTime: now, playbackRate: 0.9, gain: 0.52 });
      this.samples.play(ctx, out, 'hammer_impact', { startTime: now, playbackRate: 0.86, rateJitter: 0.04, gain: 0.42, lowpassHz: 4400 });
      return;
    }

    this.graph.triggerImpactDuck(0.58);
    this.baker.play(ctx, out, 'airSwoosh', { startTime: now, playbackRate: slashStyle === 'blade_charge_rising' ? 1.34 : 1.18, gain: 0.52, highpassHz: 200, durationSec: 0.19 });
    this.baker.play(ctx, out, 'crystalShatter', { startTime: now + 0.006, playbackRate: 1.14 + (chargeLevel - 1) * 0.08, gain: 0.28 * scale, highpassHz: 2200, durationSec: 0.24 });
    this.graph.playSubPunch(ctx, out, 145, 42, now, 0.11, 0.24 * scale);

    if (slashStyle === 'blade_charge_rising') {
      this.graph.playAirPressureSweep(ctx, out, 320, 1280, 1.1, now, 0.16, 0.4, 0.002);
      this.graph.playBladeEdgeSweep(ctx, out, 1400, 2200, 6800, 4.6, now, 0.15, 0.48, 0.0018);
    } else if (slashStyle === 'blade_charge_meteor') {
      this.graph.playAirPressureSweep(ctx, out, 1240, 240, 1.05, now, 0.18, 0.42, 0.002);
      this.graph.playBladeEdgeSweep(ctx, out, 1300, 6600, 1400, 4.4, now, 0.16, 0.46, 0.0018);
    } else {
      this.graph.playAirPressureSweep(ctx, out, 980, 230, 1.0, now, 0.18, 0.44, 0.002);
      this.graph.playBladeEdgeSweep(ctx, out, 1450, 6400, 1550, 4.6, now, 0.16, 0.5, 0.0015);
      this.graph.playFmPartial(ctx, out, 3960, 5600, 1900, 35, now, 0.24, 0.18 * scale, 0.001);
    }
    this.graph.playPlasmaCrackle(ctx, out, now, 1.3 * scale, 1.18);
  }

  public playHammerAirSpin(durationSec = 0.24, worldX?: number): void {
    const r = this.graph.ready('hammer_air_spin', 90, worldX, 'whiff');
    if (!r) return;
    const dur = clamp(durationSec, 0.16, 0.45);
    this.baker.play(r.ctx, r.out, 'airSwoosh', { startTime: r.now, playbackRate: 0.92, gain: 0.48, durationSec: dur });
    this.graph.playAirPressureSweep(r.ctx, r.out, 320, 920, 1.25, r.now, dur * 0.5, 0.36, 0.004);
    this.graph.playAirPressureSweep(r.ctx, r.out, 920, 280, 1.25, r.now + dur * 0.45, dur * 0.55, 0.36, 0.004);
    this.graph.playTone(r.ctx, r.out, 'sawtooth', 140, 290, r.now, dur, 0.12, 0.008);
    this.graph.playPlasmaCrackle(r.ctx, r.out, r.now + 0.02, 1.0, 1.05);
  }

  public playHammerAirMeteorSlam(chargeLevel: ChargeEvolutionLevel = 1, worldX?: number): void {
    const r = this.graph.ready('hammer_air_slam', 90, worldX, 'impact');
    if (!r) return;
    this.graph.triggerImpactDuck(1.0);
    this.baker.playGroup(r.ctx, r.out, 'hammerCrushImpact', { startTime: r.now, playbackRate: 0.84, gain: 0.86 * (1 + (chargeLevel - 1) * 0.09) });
    this.baker.play(r.ctx, r.out, 'railBoom', { startTime: r.now, playbackRate: 0.82, gain: 0.56 });
    this.graph.playSubPunch(r.ctx, r.out, 165, 22, r.now, 0.36, 0.52);
    this.samples.play(r.ctx, r.out, 'hammer_impact', { startTime: r.now, playbackRate: 0.82, rateJitter: 0.03, gain: 0.44, lowpassHz: 4200 });
  }

  // ==========================================================================
  // CHARGE EVENTS, SHEATHE, CHIBURI, SWAP, SHIELDS & LOCOMOTION FOLEY
  // ==========================================================================

  public playChargeStart(weaponId: WeaponId, worldX?: number): void {
    const r = this.graph.ready('charge_start', 80, worldX, 'whiff');
    if (!r) return;
    if (weaponId === 'neon_blade') {
      this.graph.playTone(r.ctx, r.out, 'triangle', 420, 880, r.now, 0.09, 0.09, 0.004);
      this.graph.playNoise(r.ctx, r.out, 'highpass', 3600, 5200, 2.0, r.now, 0.06, 0.07, 0.004);
    } else {
      this.graph.playTone(r.ctx, r.out, 'sawtooth', 75, 165, r.now, 0.11, 0.1, 0.005);
      this.graph.playNoise(r.ctx, r.out, 'bandpass', 640, 1450, 2.4, r.now, 0.08, 0.08, 0.005);
    }
  }

  public playChargeFullLock(weaponId: WeaponId, worldX?: number): void {
    const r = this.graph.ready('charge_full', 120, worldX, 'sfx');
    if (!r) return;
    if (weaponId === 'neon_blade') {
      this.graph.playFmPartial(r.ctx, r.out, 3520, 4978, 1200, 25, r.now, 0.22, 0.16, 0.001);
      this.graph.playTone(r.ctx, r.out, 'sine', 1760, 2637, r.now, 0.14, 0.1, 0.002);
    } else {
      this.graph.playSubPunch(r.ctx, r.out, 140, 62, r.now, 0.12, 0.22);
      this.graph.playFmPartial(r.ctx, r.out, 1980, 3200, 1100, 28, r.now, 0.18, 0.15, 0.001);
    }
  }

  public playChargeCancel(weaponId: WeaponId, worldX?: number): void {
    const r = this.graph.ready('charge_cancel', 90, worldX, 'whiff');
    if (!r) return;
    this.graph.playTone(r.ctx, r.out, 'triangle', weaponId === 'neon_blade' ? 740 : 210, weaponId === 'neon_blade' ? 280 : 72, r.now, 0.085, 0.08, 0.003);
  }

  public playChargeCooldownReady(weaponId: WeaponId, worldX?: number): void {
    const r = this.graph.ready('charge_cd_ready', 140, worldX, 'sfx');
    if (!r) return;
    const base = weaponId === 'neon_blade' ? 1318.5 : 880;
    this.graph.playTone(r.ctx, r.out, 'sine', base, base * 1.25, r.now, 0.08, 0.09, 0.002);
    this.graph.playTone(r.ctx, r.out, 'triangle', base * 1.5, base * 1.5, r.now + 0.045, 0.12, 0.08, 0.002);
  }

  public playChargeEchoResonance(chargeLevel: ChargeEvolutionLevel, worldX?: number): void {
    const r = this.graph.ready('charge_echo', 60, worldX, 'sfx');
    if (!r) return;
    const p = chargeLevel >= 3 ? 1.18 : 1.04;
    this.baker.play(r.ctx, r.out, 'crystalShatter', { startTime: r.now, playbackRate: 1.22 * p, gain: 0.34, highpassHz: 2000, durationSec: 0.22 });
    this.graph.playBladeEdgeSweep(r.ctx, r.out, 1600, 5600 * p, 1900 * p, 4.8, r.now, 0.13, 0.34, 0.002);
    this.graph.playFmPartial(r.ctx, r.out, 4186 * p, 6279 * p, 1400, 28, r.now, 0.22, 0.14, 0.001);
  }

  public playChargeEvolution(newLevel: ChargeEvolutionLevel, worldX?: number): void {
    const r = this.graph.ready('charge_evo', 180, worldX, 'sfx');
    if (!r) return;
    playArpeggio(r.ctx, r.out, newLevel >= 3 ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [440, 554.37, 659.25, 880], r.now, 0.055, 0.24, 0.12);
    this.baker.play(r.ctx, r.out, 'crystalShatter', { startTime: r.now + 0.04, playbackRate: 1.15, gain: 0.3, durationSec: 0.28 });
  }

  public playDrawSlash(worldX?: number): void {
    const r = this.graph.ready('draw_slash', 45, worldX, 'whiff');
    if (!r) return;
    this.graph.playFmPartial(r.ctx, r.out, 3960, 5600, 950, 24, r.now, 0.14, 0.13, 0.001);
    this.graph.playNoise(r.ctx, r.out, 'highpass', 4800, 2600, 2.2, r.now, 0.045, 0.16, 0.001);
    this.samples.play(r.ctx, r.out, 'blade_draw', { startTime: r.now, playbackRate: 1.16, rateJitter: 0.04, gain: 0.28, highpassHz: 540, durationSec: 0.14 });
  }

  public playSheatheStart(worldX?: number): void {
    const r = this.graph.ready('sheathe_start', 120, worldX, 'whiff');
    if (r) this.graph.playNoise(r.ctx, r.out, 'bandpass', 2600, 1400, 2.8, r.now, 0.085, 0.1, 0.005);
  }

  public playSheatheClick(worldX?: number): void {
    const r = this.graph.ready('sheathe_click', 100, worldX, 'sfx');
    if (!r) return;
    this.graph.playFmPartial(r.ctx, r.out, 4680, 6618, 920, 20, r.now, 0.12, 0.15, 0.0008);
    this.graph.playTone(r.ctx, r.out, 'triangle', 1280, 620, r.now, 0.022, 0.14, 0.0008);
    this.graph.playNoise(r.ctx, r.out, 'highpass', 5400, 3200, 2.0, r.now, 0.018, 0.14, 0.0008);
  }

  public playChiburiFlick(worldX?: number): void {
    const r = this.graph.ready('chiburi', 120, worldX, 'whiff');
    if (!r) return;
    this.graph.playBladeEdgeSweep(r.ctx, r.out, 2200, 6800, 2800, 5.2, r.now, 0.068, 0.28, 0.0012);
    this.graph.playFmPartial(r.ctx, r.out, 5280, 7467, 880, 22, r.now + 0.016, 0.14, 0.11, 0.001);
  }

  public playWeaponSwap(weaponId: WeaponId, worldX?: number): void {
    const r = this.graph.ready('weapon_swap', 90, worldX, 'sfx');
    if (!r) return;
    if (weaponId === 'neon_blade') {
      this.graph.playFmPartial(r.ctx, r.out, 3420, 4836, 860, 22, r.now, 0.13, 0.14, 0.001);
      this.samples.play(r.ctx, r.out, 'blade_draw', { startTime: r.now, playbackRate: 1.12, rateJitter: 0.03, gain: 0.26, highpassHz: 520, durationSec: 0.14 });
    } else {
      this.graph.playSubPunch(r.ctx, r.out, 148, 62, r.now, 0.085, 0.22);
      this.graph.playFmPartial(r.ctx, r.out, 1340, 2120, 900, 26, r.now, 0.1, 0.15, 0.001);
      this.graph.playTone(r.ctx, r.out, 'sawtooth', 180, 340, r.now + 0.02, 0.075, 0.09, 0.002);
    }
  }

  public playShieldDeflect(worldX?: number): void {
    const r = this.graph.ready('shield_deflect', 50, worldX, 'impact');
    if (!r) return;
    this.graph.triggerImpactDuck(0.55);
    this.graph.playFmPartial(r.ctx, r.out, 1620, 2620, 1250, 30, r.now, 0.16, 0.22, 0.001);
    this.graph.playSubPunch(r.ctx, r.out, 145, 58, r.now, 0.065, 0.2);
    this.graph.playNoise(r.ctx, r.out, 'bandpass', 2800, 1200, 2.4, r.now, 0.048, 0.18, 0.001);
  }

  public playShieldShatter(worldX?: number): void {
    const r = this.graph.ready('shield_shatter', 80, worldX, 'impact');
    if (!r) return;
    this.graph.triggerImpactDuck(0.92);
    this.baker.play(r.ctx, r.out, 'crystalShatter', { startTime: r.now, playbackRate: 1.0, gain: 0.56 });
    this.baker.playGroup(r.ctx, r.out, 'hammerCrushImpact', { startTime: r.now, playbackRate: 1.12, gain: 0.44, durationSec: 0.24 });
    this.graph.playSubPunch(r.ctx, r.out, 155, 34, r.now, 0.18, 0.38);
  }

  public playAcidDotSizzle(worldX?: number): void {
    const r = this.graph.ready('acid_dot', 140, worldX, 'sfx');
    if (r) this.graph.playNoise(r.ctx, r.out, 'bandpass', 4200, 6400, 4.4, r.now, 0.068, 0.09, 0.004);
  }

  public playFootstep(weaponId: WeaponId, speedRatio: number, worldX?: number): void {
    const r = this.graph.ready('player_footstep', 130, worldX, 'whiff');
    if (!r) return;
    const heavy = weaponId === 'rail_hammer';
    const j = 0.93 + Math.random() * 0.14;
    const vol = (heavy ? 0.135 : 0.105) * (0.78 + clamp(speedRatio, 0.4, 1.35) * 0.22);
    this.graph.playNoise(r.ctx, r.out, 'bandpass', (heavy ? 1280 : 1680) * j, (heavy ? 480 : 620) * j, 2.4, r.now, 0.022, vol * 1.15, 0.001);
    this.graph.playTone(r.ctx, r.out, 'triangle', (heavy ? 145 : 175) * j, (heavy ? 64 : 82) * j, r.now, 0.024, vol * 0.72, 0.001);
  }

  public playWallSlideScrape(worldX?: number): void {
    const r = this.graph.ready('player_wall_slide', 125, worldX, 'whiff');
    if (!r) return;
    const j = 0.92 + Math.random() * 0.16;
    this.graph.playNoise(r.ctx, r.out, 'bandpass', 2400 * j, 1750 * j, 3.2, r.now, 0.095, 0.095, 0.008);
    this.graph.playNoise(r.ctx, r.out, 'highpass', 5200 * j, 3800 * j, 2.0, r.now, 0.045, 0.06, 0.003);
  }

  public playPhaseDash(_dirX: number, dirY: number, leavesArc: boolean, worldX?: number): void {
    const r = this.graph.ready('phase_dash', 65, worldX, 'whiff');
    if (!r) return;
    const p = dirY < -0.35 ? 1.12 : dirY > 0.35 ? 0.92 : 1.0;
    this.graph.playAirPressureSweep(r.ctx, r.out, 920 * p, 240 * p, 1.15, r.now, 0.12, 0.32, 0.002);
    this.graph.playNoise(r.ctx, r.out, 'highpass', 3400 * p, 1500 * p, 1.8, r.now, 0.095, 0.2, 0.0015);
    this.graph.playTone(r.ctx, r.out, 'sine', 620 * p, 240 * p, r.now, 0.085, 0.11, 0.002);
    if (leavesArc) this.graph.playPlasmaCrackle(r.ctx, r.out, r.now + 0.015, 0.85, 1.15 * p);
  }

  public playJump(isDoubleJump: boolean, isWallJump: boolean, worldX?: number): void {
    const r = this.graph.ready('player_jump', 45, worldX, 'whiff');
    if (!r) return;
    if (isDoubleJump) {
      this.graph.playAirPressureSweep(r.ctx, r.out, 460, 1650, 1.4, r.now, 0.11, 0.24, 0.003);
      this.graph.playTone(r.ctx, r.out, 'triangle', 320, 740, r.now, 0.095, 0.11, 0.002);
      this.graph.playPlasmaCrackle(r.ctx, r.out, r.now, 0.65, 1.2);
    } else if (isWallJump) {
      this.graph.playNoise(r.ctx, r.out, 'bandpass', 1850, 820, 2.2, r.now, 0.045, 0.2, 0.001);
      this.graph.playTone(r.ctx, r.out, 'triangle', 220, 560, r.now, 0.08, 0.12, 0.002);
    } else {
      this.graph.playNoise(r.ctx, r.out, 'bandpass', 1200, 480, 1.8, r.now, 0.042, 0.14, 0.002);
      this.graph.playTone(r.ctx, r.out, 'triangle', 175, 410, r.now, 0.075, 0.1, 0.002);
    }
  }

  public playLand(impactSpeed: number, worldX?: number): void {
    const r = this.graph.ready('player_land', 65, worldX, 'whiff');
    if (!r) return;
    const w = clamp((impactSpeed - 140) / 380, 0.25, 1.0);
    this.graph.playSubPunch(r.ctx, r.out, 128, 48, r.now, 0.055, 0.14 * w);
    this.graph.playNoise(r.ctx, r.out, 'bandpass', 980, 320, 1.6, r.now, 0.045, 0.16 * w, 0.001);
  }

  public playDownDashSlam(impactSpeed: number, worldX?: number): void {
    const r = this.graph.ready('down_dash_slam', 80, worldX, 'impact');
    if (!r) return;
    const w = clamp(impactSpeed / 480, 0.6, 1.1);
    this.graph.triggerImpactDuck(0.65);
    this.graph.playSubPunch(r.ctx, r.out, 152, 34, r.now, 0.16, 0.36 * w);
    this.graph.playNoise(r.ctx, r.out, 'bandpass', 1420, 260, 1.4, r.now, 0.12, 0.3 * w, 0.001);
  }

  public playPogoBounce(fromBullet: boolean, worldX?: number): void {
    const r = this.graph.ready('pogo_bounce', 45, worldX, 'impact');
    if (!r) return;
    this.graph.triggerImpactDuck(0.5);
    const base = fromBullet ? 520 : 380;
    this.graph.playTone(r.ctx, r.out, 'triangle', base, base * 2.1, r.now, 0.09, 0.16, 0.0015);
    this.graph.playFmPartial(r.ctx, r.out, fromBullet ? 3600 : 2400, fromBullet ? 5100 : 3500, 820, 24, r.now, 0.09, 0.12, 0.001);
  }

  public playPhaseBarrierProc(worldX?: number): void {
    const r = this.graph.ready('phase_barrier', 90, worldX, 'sfx');
    if (!r) return;
    this.graph.playTone(r.ctx, r.out, 'sine', 660, 1320, r.now, 0.14, 0.14, 0.002);
    this.graph.playFmPartial(r.ctx, r.out, 3100, 4650, 900, 25, r.now, 0.16, 0.12, 0.001);
  }

  public playDeflectCapacitorDepleted(worldX?: number): void {
    const r = this.graph.ready('deflect_cap_dep', 120, worldX, 'sfx');
    if (!r) return;
    this.graph.playTone(r.ctx, r.out, 'sawtooth', 540, 140, r.now, 0.16, 0.14, 0.003);
    this.graph.playNoise(r.ctx, r.out, 'bandpass', 2200, 680, 2.5, r.now, 0.11, 0.12, 0.002);
  }

  public playDeflectCapacitorRecharged(cells: number, full: boolean, worldX?: number): void {
    const r = this.graph.ready('deflect_cap_rec', 70, worldX, 'sfx');
    if (!r) return;
    const p = 780 + Math.min(3, cells) * 180;
    this.graph.playTone(r.ctx, r.out, 'sine', p, p * (full ? 1.5 : 1.18), r.now, full ? 0.14 : 0.075, 0.1, 0.002);
  }

  public playFlaskUse(worldX?: number): void {
    const r = this.graph.ready('flask_use', 150, worldX, 'sfx');
    if (!r) return;
    this.graph.playNoise(r.ctx, r.out, 'bandpass', 2400, 5200, 3.2, r.now, 0.14, 0.16, 0.003);
    playArpeggio(r.ctx, r.out, [523.25, 659.25, 783.99, 1046.5], r.now + 0.02, 0.036, 0.18, 0.1, 'sine');
  }

  public playFlaskRefill(worldX?: number): void {
    const r = this.graph.ready('flask_refill', 120, worldX, 'sfx');
    if (!r) return;
    this.graph.playTone(r.ctx, r.out, 'triangle', 659.25, 987.77, r.now, 0.1, 0.1, 0.002);
    this.graph.playTone(r.ctx, r.out, 'sine', 987.77, 1318.5, r.now + 0.05, 0.14, 0.1, 0.002);
  }

  public playFlaskFull(isFullHp = true, worldX?: number): void {
    const r = this.graph.ready('flask_empty', 140, worldX, 'ui');
    if (!r) return;
    const f = isFullHp ? 620 : 280;
    this.graph.playTone(r.ctx, r.out, 'triangle', f, f * 0.85, r.now, 0.065, 0.1, 0.002);
    this.graph.playTone(r.ctx, r.out, 'triangle', f * 0.85, f * 0.72, r.now + 0.06, 0.075, 0.08, 0.002);
  }

  public playHealChime(worldX?: number): void {
    const r = this.graph.ready('player_heal', 110, worldX, 'sfx');
    if (!r) return;
    this.graph.playTone(r.ctx, r.out, 'sine', 659.25, 987.77, r.now, 0.14, 0.11, 0.004);
    this.graph.playTone(r.ctx, r.out, 'triangle', 987.77, 1318.5, r.now + 0.055, 0.16, 0.09, 0.004);
  }

  public playPlayerHurt(worldX?: number): void {
    const r = this.graph.ready('player_hurt', 90, worldX, 'impact');
    if (!r) return;
    this.graph.triggerImpactDuck(0.82);
    this.graph.playSubPunch(r.ctx, r.out, 165, 36, r.now, 0.16, 0.42);
    this.graph.playTone(r.ctx, r.out, 'sawtooth', 260, 84, r.now, 0.14, 0.2, 0.002);
    this.graph.playNoise(r.ctx, r.out, 'bandpass', 1800, 420, 1.8, r.now, 0.12, 0.28, 0.001);
  }

  public playPlayerDie(worldX?: number): void {
    const r = this.graph.ready('player_die', 300, worldX, 'impact');
    if (!r) return;
    this.graph.triggerImpactDuck(1.0);
    this.baker.play(r.ctx, r.out, 'railBoom', { startTime: r.now, playbackRate: 0.72, gain: 0.5 });
    this.graph.playSubPunch(r.ctx, r.out, 140, 24, r.now, 0.65, 0.48);
    this.graph.playTone(r.ctx, r.out, 'sawtooth', 320, 46, r.now, 0.58, 0.18, 0.005);
    this.graph.playNoise(r.ctx, r.out, 'lowpass', 1800, 140, 1.2, r.now, 0.52, 0.28, 0.004);
  }
}
