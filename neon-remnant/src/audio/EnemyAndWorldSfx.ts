// ============================================================================
// NEON REMNANT v9.0 — Enemy Telegraphs, Enemy Strikes, Bosses & World SFX
// Rebuilt non-beep mechanical/energy telegraphs, tactile enemy strike cues,
// visceral core-overload kills, and world/progression acoustic feedback.
// ============================================================================

import type {
  BiomeId,
  ChestTier,
  ComboRank,
  EnemyTelegraphKind,
  GameEventMap,
} from '../types/game';
import type { AudioMasteringGraph } from './AudioMasteringGraph';
import { playArpeggio } from './AudioSynthPrimitives';
import type { OfflineImpactBaker } from './OfflineImpactBaker';
import type { SamplePlayer } from './SamplePlayer';

const clamp = (v: number, min: number, max: number): number =>
  Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : min;

export class EnemyAndWorldSfx {
  private readonly graph: AudioMasteringGraph;
  private readonly baker: OfflineImpactBaker;
  private readonly samples: SamplePlayer;

  constructor(graph: AudioMasteringGraph, baker: OfflineImpactBaker, samples: SamplePlayer) {
    this.graph = graph;
    this.baker = baker;
    this.samples = samples;
  }

  public playEnemyKill(isBoss: boolean, isElite: boolean, worldX?: number): void {
    const key = isBoss ? 'boss_kill' : isElite ? 'elite_kill' : 'enemy_kill';
    const r = this.graph.ready(key, 38, worldX, 'impact');
    if (!r) return;
    const { ctx, out, now } = r;
    this.graph.triggerImpactDuck(isBoss ? 1.0 : isElite ? 0.88 : 0.68);

    if (isBoss) {
      this.baker.play(ctx, out, 'railBoom', { startTime: now, playbackRate: 0.74, gain: 0.62 });
      this.baker.playGroup(ctx, out, 'enemyCoreKill', { startTime: now + 0.02, playbackRate: 0.78, gain: 0.66 });
      this.baker.play(ctx, out, 'crystalShatter', { startTime: now + 0.06, playbackRate: 0.88, gain: 0.46 });
      this.graph.playSubPunch(ctx, out, 158, 22, now, 0.82, 0.56);
      this.graph.playNoise(ctx, out, 'lowpass', 2200, 110, 1.2, now, 0.68, 0.36);
      playArpeggio(ctx, out, [261.63, 329.63, 392.0, 523.25], now + 0.24, 0.04, 0.68, 0.095, 'sawtooth');
      return;
    }

    this.baker.playGroup(ctx, out, 'enemyCoreKill', { startTime: now, playbackRate: isElite ? 0.9 : 1.03, rateJitter: 0.04, gain: isElite ? 0.76 : 0.64 });
    this.graph.playSubPunch(ctx, out, isElite ? 168 : 148, isElite ? 28 : 38, now, isElite ? 0.22 : 0.13, isElite ? 0.44 : 0.28);
    if (isElite) {
      this.baker.play(ctx, out, 'crystalShatter', { startTime: now + 0.02, playbackRate: 1.08, gain: 0.34, highpassHz: 1800, durationSec: 0.26 });
      this.graph.playFmPartial(ctx, out, 2240, 3580, 1150, 30, now + 0.05, 0.22, 0.15, 0.002);
      this.graph.playNoise(ctx, out, 'bandpass', 1800, 420, 1.6, now + 0.06, 0.24, 0.22, 0.004);
    }
  }

  public playTelegraph(kind: EnemyTelegraphKind, worldX?: number): void {
    const r = this.graph.ready(`telegraph_${kind}`, 110, worldX, 'sfx');
    if (!r) return;
    const { ctx, out, now } = r;
    const j = 0.96 + Math.random() * 0.08;

    switch (kind) {
      case 'laser':
      case 'aim_line':
        this.graph.playNoise(ctx, out, 'highpass', 5200 * j, 3400 * j, 2.4, now, 0.018, 0.14, 0.001);
        this.graph.playFmPartial(ctx, out, 2400 * j, 3600 * j, 620, 18, now, 0.065, 0.11, 0.001);
        this.graph.playTone(ctx, out, 'sawtooth', 320 * j, 860 * j, now + 0.03, 0.19, 0.075, 0.012);
        this.graph.playNoise(ctx, out, 'bandpass', 1900, 4200, 4.5, now + 0.04, 0.16, 0.085, 0.01);
        break;
      case 'slam':
      case 'charge':
      case 'roll':
        this.graph.playTone(ctx, out, 'sawtooth', 95 * j, 240 * j, now, 0.17, 0.12, 0.01);
        this.graph.playNoise(ctx, out, 'bandpass', 900 * j, 2200 * j, 2.4, now, 0.14, 0.14, 0.006);
        this.graph.playFmPartial(ctx, out, 1420 * j, 2240 * j, 740, 22, now + 0.015, 0.06, 0.13, 0.001);
        break;
      case 'acid':
      case 'explode':
      case 'bio_core':
        this.graph.playNoise(ctx, out, 'bandpass', 720 * j, 1960 * j, 5.2, now, 0.11, 0.14, 0.006);
        this.graph.playNoise(ctx, out, 'bandpass', 1650 * j, 680 * j, 4.8, now + 0.055, 0.1, 0.12, 0.005);
        this.graph.playTone(ctx, out, 'sawtooth', 165 * j, 92 * j, now, 0.14, 0.1, 0.008);
        break;
      case 'teleport':
      case 'gravity':
      case 'blink_ambush':
        this.graph.playAirPressureSweep(ctx, out, 380 * j, 2200 * j, 2.2, now, 0.095, 0.18, 0.004);
        this.graph.playNoise(ctx, out, 'highpass', 5000 * j, 2200 * j, 2.2, now, 0.065, 0.14, 0.001);
        this.graph.playFmPartial(ctx, out, 2800 * j, 4120 * j, 900, 25, now + 0.012, 0.08, 0.1, 0.001);
        break;
      case 'pulse':
      case 'heal':
        this.graph.playNoise(ctx, out, 'bandpass', 2400, 4800, 4.5, now, 0.14, 0.085, 0.01);
        this.graph.playFmPartial(ctx, out, 1180 * j, 1770 * j, 420, 16, now, 0.16, 0.095, 0.006);
        break;
      case 'parry':
        this.baker.playGroup(ctx, out, 'parrySteelClang', { startTime: now, playbackRate: 1.38 * j, gain: 0.34, highpassHz: 1200, durationSec: 0.14 });
        this.graph.playNoise(ctx, out, 'highpass', 4800, 2800, 2.0, now, 0.025, 0.12, 0.001);
        break;
      case 'flame':
        this.graph.playNoise(ctx, out, 'highpass', 5600, 3200, 2.4, now, 0.018, 0.15, 0.001);
        this.graph.playNoise(ctx, out, 'bandpass', 760 * j, 2100 * j, 2.0, now + 0.014, 0.13, 0.16, 0.005);
        this.graph.playTone(ctx, out, 'sawtooth', 145 * j, 290 * j, now + 0.014, 0.11, 0.09, 0.005);
        break;
      case 'judgment':
        this.graph.playFmPartial(ctx, out, 2640, 3960, 1450, 38, now, 0.26, 0.16, 0.004);
        this.graph.playFmPartial(ctx, out, 1760, 2640, 980, 28, now + 0.02, 0.24, 0.12, 0.004);
        this.graph.playSubPunch(ctx, out, 110, 58, now, 0.18, 0.16);
        break;
      case 'anti_air':
        this.graph.playNoise(ctx, out, 'highpass', 5400, 3400, 2.6, now, 0.02, 0.16, 0.001);
        this.graph.playNoise(ctx, out, 'highpass', 6200, 4000, 2.6, now + 0.052, 0.02, 0.16, 0.001);
        this.graph.playFmPartial(ctx, out, 3120 * j, 4420 * j, 920, 24, now + 0.01, 0.12, 0.12, 0.001);
        this.graph.playAirPressureSweep(ctx, out, 460 * j, 1520 * j, 1.8, now, 0.11, 0.16, 0.004);
        break;
      case 'frost_charge': this.playFrostCharge(worldX); break;
      case 'counter_windup': this.playCounterWindup(worldX); break;
      case 'canopy_discharge': this.playCanopyDischarge('telegraph', worldX); break;
      case 'spore_lock': this.playSporeLock(worldX); break;
      default:
        // Melee servo actuator windup + blade/shield tension snap (zero microwave beep!)
        this.graph.playNoise(ctx, out, 'bandpass', 2400 * j, 4200 * j, 2.6, now, 0.045, 0.15, 0.0015);
        this.graph.playFmPartial(ctx, out, 1980 * j, 3120 * j, 680, 22, now, 0.065, 0.12, 0.001);
        this.graph.playTone(ctx, out, 'sawtooth', 180 * j, 340 * j, now, 0.055, 0.08, 0.002);
        break;
    }
  }

  public playEnemyAttackSfx(kind: GameEventMap['enemy:attack_sfx']['kind'], worldX?: number): void {
    const cd = kind === 'acid_splash' || kind === 'roller_bounce' || kind === 'flame_jet' || kind === 'enemy_jump' || kind === 'anti_air_strike' || kind === 'stalker_lunge' ? 48 : kind === 'anti_air_telegraph' ? 85 : 65;
    const r = this.graph.ready(`enemy_atk_${kind}`, cd, worldX, 'sfx');
    if (!r) return;
    const { ctx, out, now } = r;
    const j = 0.96 + Math.random() * 0.08;

    switch (kind) {
      case 'stalker_lunge':
        this.graph.playAirPressureSweep(ctx, out, 680 * j, 240 * j, 1.3, now, 0.1, 0.24, 0.002);
        this.graph.playBladeEdgeSweep(ctx, out, 1300, 4200 * j, 1650 * j, 3.6, now, 0.085, 0.26, 0.002);
        this.graph.playTone(ctx, out, 'sawtooth', 260 * j, 120 * j, now, 0.08, 0.1, 0.002);
        break;
      case 'riot_bash':
        this.graph.playSubPunch(ctx, out, 148 * j, 48 * j, now, 0.11, 0.3);
        this.graph.playAirPressureSweep(ctx, out, 480 * j, 180 * j, 1.15, now, 0.11, 0.28, 0.002);
        this.graph.playFmPartial(ctx, out, 1120 * j, 1820 * j, 920, 26, now, 0.1, 0.15, 0.001);
        break;
      case 'acid_throw':
        this.graph.playAirPressureSweep(ctx, out, 340 * j, 860 * j, 1.2, now, 0.11, 0.26, 0.004);
        this.graph.playNoise(ctx, out, 'bandpass', 1800, 3400, 4.2, now + 0.01, 0.08, 0.13, 0.004);
        break;
      case 'acid_splash':
        this.baker.play(ctx, out, 'crystalShatter', { startTime: now, playbackRate: 1.38 * j, gain: 0.26, highpassHz: 1800, durationSec: 0.12 });
        this.graph.playSubPunch(ctx, out, 126, 52, now, 0.07, 0.18);
        this.graph.playNoise(ctx, out, 'bandpass', 3200 * j, 5800 * j, 3.2, now, 0.17, 0.22, 0.002);
        this.graph.playNoise(ctx, out, 'bandpass', 960 * j, 2100 * j, 4.5, now + 0.02, 0.18, 0.16, 0.005);
        break;
      case 'roller_charge':
        this.graph.playTone(ctx, out, 'sawtooth', 140 * j, 620 * j, now, 0.32, 0.14, 0.012);
        this.graph.playNoise(ctx, out, 'highpass', 4400, 6600, 3.0, now + 0.04, 0.24, 0.12, 0.01);
        this.graph.playPlasmaCrackle(ctx, out, now + 0.1, 0.85, 1.1);
        break;
      case 'roller_bounce':
        this.graph.playSubPunch(ctx, out, 162, 46, now, 0.12, 0.34);
        this.graph.playFmPartial(ctx, out, 1850 * j, 2990 * j, 1400, 36, now, 0.16, 0.19, 0.001);
        this.graph.playNoise(ctx, out, 'bandpass', 2400, 880, 2.4, now, 0.08, 0.2, 0.001);
        break;
      case 'assassin_blink':
        this.graph.playNoise(ctx, out, 'highpass', 5200, 1750, 2.8, now, 0.075, 0.24, 0.001);
        this.graph.playTone(ctx, out, 'sawtooth', 1960 * j, 420 * j, now, 0.044, 0.12, 0.001);
        this.graph.playFmPartial(ctx, out, 4400 * j, 6220 * j, 1200, 28, now + 0.01, 0.085, 0.11, 0.001);
        break;
      case 'assassin_slash':
        this.baker.play(ctx, out, 'airSwoosh', { startTime: now, playbackRate: 1.34 * j, gain: 0.38, durationSec: 0.13 });
        this.graph.playBladeEdgeSweep(ctx, out, 1350, 5800 * j, 1650 * j, 4.4, now, 0.1, 0.4, 0.0015);
        this.graph.playBladeEdgeSweep(ctx, out, 1450, 6400 * j, 1900 * j, 4.6, now + 0.025, 0.09, 0.3, 0.0015);
        this.graph.playPlasmaCrackle(ctx, out, now, 1.1, 1.2);
        break;
      case 'pylon_shield':
        this.graph.playSubPunch(ctx, out, 118, 72, now, 0.15, 0.16);
        this.graph.playFmPartial(ctx, out, 1980, 2970, 950, 24, now + 0.015, 0.24, 0.14, 0.002);
        this.graph.playNoise(ctx, out, 'bandpass', 2200, 4800, 4.2, now, 0.15, 0.12, 0.008);
        break;
      case 'volatile_explode':
        this.graph.triggerImpactDuck(0.86);
        this.baker.play(ctx, out, 'railBoom', { startTime: now, playbackRate: 0.88, gain: 0.56 });
        this.baker.play(ctx, out, 'crystalShatter', { startTime: now + 0.012, playbackRate: 1.04, gain: 0.34, durationSec: 0.24 });
        this.graph.playSubPunch(ctx, out, 172, 24, now, 0.42, 0.52);
        this.graph.playNoise(ctx, out, 'lowpass', 2400, 140, 1.3, now, 0.38, 0.36, 0.002);
        this.graph.playPlasmaCrackle(ctx, out, now, 1.4, 0.95);
        break;
      case 'flame_jet':
        this.graph.playNoise(ctx, out, 'bandpass', 1100 * j, 420 * j, 1.4, now, 0.18, 0.28, 0.008);
        this.graph.playNoise(ctx, out, 'highpass', 2600, 1400, 1.6, now, 0.12, 0.14, 0.005);
        this.graph.playTone(ctx, out, 'sawtooth', 145 * j, 92 * j, now, 0.16, 0.11, 0.006);
        break;
      case 'turret_fire':
        this.graph.playSubPunch(ctx, out, 150, 56, now, 0.085, 0.24);
        this.graph.playTone(ctx, out, 'sawtooth', 1320 * j, 280 * j, now, 0.09, 0.17, 0.0015);
        this.graph.playNoise(ctx, out, 'highpass', 3400, 1500, 2.0, now, 0.055, 0.16, 0.001);
        break;
      case 'ronin_parry':
        this.baker.playGroup(ctx, out, 'parrySteelClang', { startTime: now, playbackRate: 1.12 * j, gain: 0.6 });
        break;
      case 'ronin_slash':
        this.baker.play(ctx, out, 'airSwoosh', { startTime: now, playbackRate: 1.42 * j, gain: 0.42, durationSec: 0.14 });
        this.graph.playBladeEdgeSweep(ctx, out, 1600, 6400 * j, 1800 * j, 4.8, now, 0.1, 0.44, 0.0012);
        this.graph.playFmPartial(ctx, out, 4600 * j, 6505 * j, 1400, 30, now, 0.14, 0.14, 0.001);
        break;
      case 'gravity_cast':
        this.graph.playSubPunch(ctx, out, 138, 34, now, 0.28, 0.3);
        this.graph.playTone(ctx, out, 'sine', 420 * j, 98 * j, now, 0.34, 0.18, 0.01);
        this.graph.playNoise(ctx, out, 'bandpass', 1800, 340, 3.6, now, 0.28, 0.16, 0.012);
        break;
      case 'medibot_heal':
        this.graph.playTone(ctx, out, 'sine', 587.33 * j, 880 * j, now, 0.18, 0.1, 0.01);
        this.graph.playNoise(ctx, out, 'bandpass', 3200, 5200, 5.0, now, 0.14, 0.07, 0.01);
        break;
      case 'spore_beep':
        this.graph.playFmPartial(ctx, out, 1480 * j, 2220 * j, 480, 18, now, 0.07, 0.11, 0.002);
        this.graph.playNoise(ctx, out, 'highpass', 4200, 2800, 2.4, now, 0.025, 0.08, 0.001);
        break;
      case 'spore_boom':
        this.graph.triggerImpactDuck(0.74);
        this.baker.play(ctx, out, 'railBoom', { startTime: now, playbackRate: 0.96 * j, gain: 0.48, durationSec: 0.3 });
        this.graph.playSubPunch(ctx, out, 158, 32, now, 0.28, 0.42);
        this.graph.playNoise(ctx, out, 'bandpass', 2400, 480, 2.0, now, 0.25, 0.3, 0.002);
        break;
      case 'chimera_roar':
        this.graph.triggerImpactDuck(0.75);
        this.graph.playSubPunch(ctx, out, 145, 26, now, 0.56, 0.5);
        this.graph.playTone(ctx, out, 'sawtooth', 165, 52, now, 0.52, 0.25, 0.01);
        this.graph.playTone(ctx, out, 'sawtooth', 173, 55, now, 0.5, 0.18, 0.01);
        this.graph.playNoise(ctx, out, 'bandpass', 1800, 360, 2.4, now, 0.46, 0.3, 0.008);
        break;
      case 'chimera_lob':
        this.graph.playSubPunch(ctx, out, 140, 44, now, 0.16, 0.32);
        this.graph.playAirPressureSweep(ctx, out, 280 * j, 760 * j, 1.2, now, 0.16, 0.3, 0.004);
        this.graph.playNoise(ctx, out, 'bandpass', 1400, 2800, 3.5, now + 0.015, 0.12, 0.15, 0.004);
        break;
      case 'seraph_blink':
        this.graph.playFmPartial(ctx, out, 5280 * j, 7467 * j, 1550, 32, now, 0.15, 0.16, 0.001);
        this.graph.playNoise(ctx, out, 'highpass', 5600, 2400, 2.2, now, 0.07, 0.22, 0.001);
        break;
      case 'seraph_judgment':
        this.graph.triggerImpactDuck(0.9);
        this.baker.play(ctx, out, 'crystalShatter', { startTime: now, playbackRate: 1.12, gain: 0.5, durationSec: 0.32 });
        this.baker.play(ctx, out, 'railBoom', { startTime: now, playbackRate: 1.05, gain: 0.42, durationSec: 0.3 });
        this.graph.playSubPunch(ctx, out, 160, 30, now, 0.34, 0.48);
        this.graph.playBladeEdgeSweep(ctx, out, 1800, 6800, 2100, 5.0, now, 0.14, 0.42, 0.0015);
        break;
      case 'frost_pulse':
        this.baker.play(ctx, out, 'crystalShatter', { startTime: now, playbackRate: 1.32 * j, gain: 0.36, highpassHz: 1400, durationSec: 0.22 });
        this.graph.playFmPartial(ctx, out, 4186 * j, 6279 * j, 1200, 28, now, 0.24, 0.15, 0.0015);
        break;
      case 'enemy_jump':
        this.graph.playSubPunch(ctx, out, 126 * j, 62 * j, now, 0.06, 0.16);
        this.graph.playNoise(ctx, out, 'bandpass', 1350 * j, 3400 * j, 2.8, now, 0.08, 0.14, 0.002);
        this.graph.playFmPartial(ctx, out, 1260 * j, 1980 * j, 420, 20, now, 0.045, 0.08, 0.001);
        break;
      case 'anti_air_telegraph': this.playTelegraph('anti_air', worldX); break;
      case 'anti_air_strike':
        this.baker.play(ctx, out, 'airSwoosh', { startTime: now, playbackRate: 1.38 * j, gain: 0.4, durationSec: 0.14 });
        this.graph.playSubPunch(ctx, out, 144, 54, now, 0.085, 0.26);
        this.graph.playAirPressureSweep(ctx, out, 300 * j, 1080 * j, 1.08, now, 0.13, 0.34, 0.0025);
        this.graph.playBladeEdgeSweep(ctx, out, 1450, 2400 * j, 6400 * j, 4.4, now, 0.115, 0.42, 0.0015);
        this.graph.playPlasmaCrackle(ctx, out, now, 1.15, 1.24 * j);
        break;
      case 'frost_charge': this.playFrostCharge(worldX); break;
      case 'gravity_collapse': this.playGravityCollapse(worldX); break;
      case 'counter_windup': this.playCounterWindup(worldX); break;
      case 'canopy_discharge': this.playCanopyDischarge('active', worldX); break;
      case 'biocore_throw': this.playBioCoreThrow(worldX); break;
      case 'spore_lock': this.playSporeLock(worldX); break;
      case 'unparryable_alert': this.playUnparryableAlert(worldX); break;
    }
  }

  public playLaserFire(isBoss: boolean, phase: 'telegraph' | 'active', worldX?: number): void {
    const r = this.graph.ready(`laser_${phase}_${isBoss ? 'b' : 'e'}`, phase === 'active' ? 120 : 140, worldX, phase === 'active' ? 'impact' : 'sfx');
    if (!r) return;
    if (phase === 'telegraph') {
      this.graph.playTone(r.ctx, r.out, 'sawtooth', isBoss ? 190 : 340, isBoss ? 820 : 1140, r.now, isBoss ? 0.42 : 0.24, 0.11, 0.015);
      this.graph.playNoise(r.ctx, r.out, 'bandpass', 1800, 4800, 4.0, r.now, isBoss ? 0.38 : 0.22, 0.11, 0.012);
      return;
    }
    this.graph.triggerImpactDuck(isBoss ? 0.85 : 0.55);
    this.graph.playSubPunch(r.ctx, r.out, isBoss ? 155 : 132, 34, r.now, isBoss ? 0.34 : 0.16, isBoss ? 0.44 : 0.26);
    this.graph.playTone(r.ctx, r.out, 'sawtooth', isBoss ? 680 : 1240, isBoss ? 140 : 280, r.now, isBoss ? 0.42 : 0.18, 0.2, 0.002);
    this.graph.playNoise(r.ctx, r.out, 'bandpass', 3200, 780, 1.8, r.now, isBoss ? 0.4 : 0.16, 0.26, 0.002);
  }

  public playPoiseBreak(worldX?: number): void {
    const r = this.graph.ready('poise_break', 90, worldX, 'impact');
    if (!r) return;
    this.graph.triggerImpactDuck(0.95);
    this.baker.play(r.ctx, r.out, 'crystalShatter', { startTime: r.now, playbackRate: 0.96, gain: 0.58 });
    this.baker.playGroup(r.ctx, r.out, 'hammerCrushImpact', { startTime: r.now, playbackRate: 1.08, gain: 0.46, durationSec: 0.26 });
    this.graph.playSubPunch(r.ctx, r.out, 162, 30, r.now, 0.24, 0.44);
    this.graph.playFmPartial(r.ctx, r.out, 2860, 4045, 1600, 35, r.now, 0.26, 0.18, 0.001);
  }

  public playPoiseWakeup(worldX?: number): void {
    const r = this.graph.ready('poise_wakeup', 120, worldX, 'sfx');
    if (!r) return;
    this.graph.playTone(r.ctx, r.out, 'sawtooth', 120, 420, r.now, 0.18, 0.13, 0.008);
    this.graph.playFmPartial(r.ctx, r.out, 1680, 2520, 880, 26, r.now, 0.16, 0.13, 0.002);
  }

  public playBossPhase2(worldX?: number): void {
    const r = this.graph.ready('boss_p2', 500, worldX, 'impact');
    if (!r) return;
    this.graph.triggerImpactDuck(1.0);
    this.baker.play(r.ctx, r.out, 'railBoom', { startTime: r.now, playbackRate: 0.72, gain: 0.64 });
    this.baker.play(r.ctx, r.out, 'crystalShatter', { startTime: r.now + 0.04, playbackRate: 0.85, gain: 0.42 });
    this.graph.playSubPunch(r.ctx, r.out, 170, 22, r.now, 0.72, 0.56);
    this.graph.playTone(r.ctx, r.out, 'sawtooth', 110, 440, r.now + 0.06, 0.62, 0.18, 0.02);
  }

  public playBossStagger(source: 'charge' | 'deflect' | 'heavy', worldX?: number): void {
    const r = this.graph.ready('boss_stagger', 180, worldX, 'impact');
    if (!r) return;
    this.graph.triggerImpactDuck(1.0);
    this.baker.playGroup(r.ctx, r.out, source === 'deflect' ? 'parrySteelClang' : 'hammerCrushImpact', { startTime: r.now, playbackRate: 0.86, gain: 0.8 });
    this.baker.play(r.ctx, r.out, 'crystalShatter', { startTime: r.now + 0.015, playbackRate: 0.9, gain: 0.52 });
    this.graph.playSubPunch(r.ctx, r.out, 175, 24, r.now, 0.38, 0.52);
  }

  public playUnparryableAlert(worldX?: number): void {
    const r = this.graph.ready('unparryable_alert', 140, worldX, 'sfx');
    if (!r) return;
    this.graph.playFmPartial(r.ctx, r.out, 1420, 2110, 1450, 40, r.now, 0.18, 0.2, 0.001);
    this.graph.playFmPartial(r.ctx, r.out, 2130, 3165, 1600, 45, r.now + 0.055, 0.16, 0.18, 0.001);
    this.graph.playTone(r.ctx, r.out, 'sawtooth', 240, 115, r.now, 0.18, 0.14, 0.003);
    this.graph.playNoise(r.ctx, r.out, 'highpass', 4400, 2600, 2.4, r.now, 0.05, 0.14, 0.001);
  }

  public playUnparryableReject(worldX?: number): void {
    const r = this.graph.ready('unparryable_reject', 90, worldX, 'impact');
    if (!r) return;
    this.graph.triggerImpactDuck(0.7);
    this.graph.playSubPunch(r.ctx, r.out, 165, 42, r.now, 0.16, 0.38);
    this.graph.playTone(r.ctx, r.out, 'sawtooth', 360, 96, r.now, 0.15, 0.18, 0.002);
  }

  public playFrostCharge(worldX?: number, durationSec = 0.75): void {
    const r = this.graph.ready('frost_charge', 160, worldX, 'sfx');
    if (!r) return;
    const d = clamp(durationSec * 0.45, 0.16, 0.4);
    this.graph.playNoise(r.ctx, r.out, 'bandpass', 2800, 6200, 4.5, r.now, d, 0.14, 0.01);
    this.graph.playFmPartial(r.ctx, r.out, 3520, 5280, 900, 24, r.now, d, 0.11, 0.008);
  }

  public playCanopyDischarge(phase: 'telegraph' | 'active', worldX?: number, durationSec = 0.6): void {
    const r = this.graph.ready(`canopy_${phase}`, 120, worldX, phase === 'active' ? 'impact' : 'sfx');
    if (!r) return;
    if (phase === 'telegraph') {
      this.graph.playTone(r.ctx, r.out, 'sawtooth', 140, 580, r.now, clamp(durationSec * 0.55, 0.18, 0.45), 0.12, 0.015);
      this.graph.playPlasmaCrackle(r.ctx, r.out, r.now + 0.04, 1.0, 1.15);
    } else {
      this.graph.triggerImpactDuck(0.88);
      this.baker.play(r.ctx, r.out, 'railBoom', { startTime: r.now, playbackRate: 1.04, gain: 0.48, durationSec: 0.34 });
      this.graph.playPlasmaCrackle(r.ctx, r.out, r.now, 1.5, 1.3);
      this.graph.playSubPunch(r.ctx, r.out, 162, 30, r.now, 0.28, 0.44);
    }
  }

  public playCounterWindup(worldX?: number): void {
    const r = this.graph.ready('counter_windup', 120, worldX, 'sfx');
    if (!r) return;
    this.graph.playFmPartial(r.ctx, r.out, 2860, 4120, 1100, 28, r.now, 0.15, 0.14, 0.001);
    this.graph.playAirPressureSweep(r.ctx, r.out, 620, 1980, 2.0, r.now, 0.12, 0.16, 0.003);
  }

  public playGravityCollapse(worldX?: number): void {
    const r = this.graph.ready('gravity_collapse', 120, worldX, 'impact');
    if (!r) return;
    this.graph.triggerImpactDuck(0.82);
    this.baker.play(r.ctx, r.out, 'railBoom', { startTime: r.now, playbackRate: 0.84, gain: 0.5, durationSec: 0.36 });
    this.graph.playSubPunch(r.ctx, r.out, 165, 24, r.now, 0.34, 0.48);
  }

  public playSporeLock(worldX?: number): void {
    const r = this.graph.ready('spore_lock', 120, worldX, 'sfx');
    if (!r) return;
    this.graph.playFmPartial(r.ctx, r.out, 1760, 2640, 760, 24, r.now, 0.11, 0.13, 0.001);
    this.graph.playTone(r.ctx, r.out, 'sawtooth', 320, 740, r.now, 0.12, 0.1, 0.004);
  }

  public playBioCoreThrow(worldX?: number): void {
    const r = this.graph.ready('biocore_throw', 90, worldX, 'sfx');
    if (!r) return;
    this.graph.playAirPressureSweep(r.ctx, r.out, 280, 920, 1.5, r.now, 0.15, 0.28, 0.003);
    this.graph.playNoise(r.ctx, r.out, 'bandpass', 1400, 3100, 4.0, r.now, 0.13, 0.16, 0.004);
  }

  public playTremorPillar(index: number, total: number, worldX?: number): void {
    const r = this.graph.ready(`tremor_${index}`, 35, worldX, 'impact');
    if (!r) return;
    const ratio = total > 1 ? index / (total - 1) : 0;
    this.graph.triggerImpactDuck(0.55);
    this.baker.play(r.ctx, r.out, 'railBoom', { startTime: r.now, playbackRate: 1.05 + ratio * 0.18, gain: 0.34, durationSec: 0.22 });
    this.graph.playSubPunch(r.ctx, r.out, 142 + ratio * 24, 34, r.now, 0.16, 0.3);
  }

  public playDimensionalCut(count: number, worldX?: number): void {
    const r = this.graph.ready('dim_cut', 75, worldX, 'impact');
    if (!r) return;
    this.graph.triggerImpactDuck(0.75);
    this.baker.play(r.ctx, r.out, 'crystalShatter', { startTime: r.now, playbackRate: 1.18, gain: 0.42, durationSec: 0.25 });
    for (let i = 0; i < clamp(count, 1, 4); i++) {
      this.graph.playBladeEdgeSweep(r.ctx, r.out, 1800, 6800, 2100, 5.2, r.now + i * 0.028, 0.075, 0.3, 0.001);
    }
  }

  public playOrbitalPillar(index: number, worldX?: number): void {
    const r = this.graph.ready(`orbital_${index}`, 45, worldX, 'impact');
    if (!r) return;
    this.graph.triggerImpactDuck(0.78);
    this.baker.play(r.ctx, r.out, 'railBoom', { startTime: r.now, playbackRate: 1.08 + index * 0.06, gain: 0.46, durationSec: 0.28 });
    this.graph.playPlasmaCrackle(r.ctx, r.out, r.now, 1.35, 1.25);
  }

  public playShockwave(worldX?: number): void {
    const r = this.graph.ready('shockwave', 65, worldX, 'impact');
    if (!r) return;
    this.graph.triggerImpactDuck(0.58);
    this.graph.playSubPunch(r.ctx, r.out, 155, 34, r.now, 0.22, 0.36);
    this.graph.playNoise(r.ctx, r.out, 'bandpass', 780, 160, 2.0, r.now, 0.16, 0.22);
  }

  public playChainLightning(worldX?: number): void {
    const r = this.graph.ready('chain_lightning', 40, worldX, 'sfx');
    if (!r) return;
    this.graph.playTone(r.ctx, r.out, 'square', 1680, 420, r.now, 0.052, 0.11);
    this.graph.playNoise(r.ctx, r.out, 'highpass', 3600, 1600, 2.4, r.now, 0.08, 0.16);
  }

  public playThunderStrike(worldX?: number): void {
    const r = this.graph.ready('thunder_strike', 65, worldX, 'impact');
    if (!r) return;
    this.graph.triggerImpactDuck(0.78);
    this.baker.play(r.ctx, r.out, 'railBoom', { startTime: r.now, playbackRate: 1.15, gain: 0.44, durationSec: 0.28 });
    this.graph.playPlasmaCrackle(r.ctx, r.out, r.now, 1.4, 1.3);
  }

  public playPoiseNova(worldX?: number): void {
    const r = this.graph.ready('poise_nova', 75, worldX, 'impact');
    if (!r) return;
    this.graph.triggerImpactDuck(0.74);
    this.baker.play(r.ctx, r.out, 'crystalShatter', { startTime: r.now, playbackRate: 1.05, gain: 0.4, durationSec: 0.24 });
    this.graph.playSubPunch(r.ctx, r.out, 150, 32, r.now, 0.22, 0.36);
  }

  public playSporeLaunch(worldX?: number): void {
    const r = this.graph.ready('spore_launch', 55, worldX, 'impact');
    if (!r) return;
    this.graph.playSubPunch(r.ctx, r.out, 160, 64, r.now, 0.085, 0.26);
    this.graph.playAirPressureSweep(r.ctx, r.out, 420, 1380, 1.5, r.now, 0.11, 0.24, 0.002);
  }

  public playSporeExplode(friendlyFire: boolean, worldX?: number): void {
    const r = this.graph.ready('spore_explode', 65, worldX, 'impact');
    if (!r) return;
    this.graph.triggerImpactDuck(friendlyFire ? 0.85 : 0.72);
    this.baker.play(r.ctx, r.out, 'railBoom', { startTime: r.now, playbackRate: friendlyFire ? 1.04 : 0.92, gain: 0.48, durationSec: 0.3 });
    this.graph.playSubPunch(r.ctx, r.out, 162, 30, r.now, 0.24, 0.42);
  }

  public playWallBreak(worldX?: number): void {
    const r = this.graph.ready('wall_break', 80, worldX, 'impact');
    if (!r) return;
    this.graph.triggerImpactDuck(0.88);
    this.baker.playGroup(r.ctx, r.out, 'hammerCrushImpact', { startTime: r.now, playbackRate: 0.92, gain: 0.64 });
    this.samples.play(r.ctx, r.out, 'hammer_impact', { startTime: r.now, playbackRate: 0.78, gain: 0.36, lowpassHz: 4200 });
  }

  public playLaserPass(worldX?: number): void {
    const r = this.graph.ready('laser_pass', 70, worldX, 'sfx');
    if (!r) return;
    this.graph.playTone(r.ctx, r.out, 'sine', 660, 1320, r.now, 0.1, 0.14);
    this.graph.playTone(r.ctx, r.out, 'triangle', 1320, 880, r.now + 0.055, 0.11, 0.1);
  }

  public playLockdownStart(): void {
    const r = this.graph.ready('lockdown_start', 200, undefined, 'impact');
    if (!r) return;
    this.graph.triggerImpactDuck(0.75);
    this.graph.playSubPunch(r.ctx, r.out, 148, 30, r.now, 0.32, 0.44);
    this.graph.playFmPartial(r.ctx, r.out, 920, 1460, 1100, 30, r.now, 0.22, 0.2, 0.002);
    this.graph.playTone(r.ctx, r.out, 'sawtooth', 260, 74, r.now + 0.04, 0.28, 0.14, 0.005);
  }

  public playLockdownClear(): void {
    const r = this.graph.ready('lockdown_clear', 220, undefined, 'sfx');
    if (r) playArpeggio(r.ctx, r.out, [523.25, 659.25, 783.99, 1046.5], r.now, 0.055, 0.24, 0.11);
  }

  public playWaveSpawn(): void {
    const r = this.graph.ready('wave_spawn', 180, undefined, 'sfx');
    if (!r) return;
    this.graph.playTone(r.ctx, r.out, 'sawtooth', 180, 520, r.now, 0.22, 0.11, 0.01);
    this.graph.playNoise(r.ctx, r.out, 'bandpass', 1400, 3800, 3.0, r.now, 0.18, 0.14, 0.008);
  }

  public playJumpPad(worldX?: number): void {
    const r = this.graph.ready('jump_pad', 60, worldX, 'sfx');
    if (!r) return;
    this.graph.playSubPunch(r.ctx, r.out, 140, 58, r.now, 0.1, 0.24);
    this.graph.playTone(r.ctx, r.out, 'triangle', 260, 920, r.now, 0.14, 0.14, 0.003);
    this.graph.playAirPressureSweep(r.ctx, r.out, 420, 1680, 1.4, r.now, 0.14, 0.22, 0.003);
  }

  public playCrumbleBreak(worldX?: number): void {
    const r = this.graph.ready('crumble_break', 70, worldX, 'sfx');
    if (!r) return;
    this.graph.playNoise(r.ctx, r.out, 'bandpass', 1200, 340, 1.5, r.now, 0.14, 0.24, 0.002);
    this.graph.playSubPunch(r.ctx, r.out, 128, 44, r.now, 0.1, 0.2);
  }

  public playCrumbleReform(worldX?: number): void {
    const r = this.graph.ready('crumble_reform', 80, worldX, 'sfx');
    if (r) this.graph.playTone(r.ctx, r.out, 'sine', 360, 720, r.now, 0.1, 0.09, 0.004);
  }

  public playStageTransition(biome: BiomeId): void {
    const r = this.graph.ready('stage_trans', 400, undefined, 'sfx');
    if (!r) return;
    const root = biome === 'refinery' ? 370 : biome === 'spire' ? 554.37 : 293.66;
    this.graph.playSubPunch(r.ctx, r.out, 130, 34, r.now, 0.48, 0.34);
    this.graph.playTone(r.ctx, r.out, 'triangle', root, root * 1.5, r.now + 0.04, 0.45, 0.12, 0.02);
  }

  public playTrialStart(): void {
    const r = this.graph.ready('trial_start', 200, undefined, 'sfx');
    if (!r) return;
    this.graph.playSubPunch(r.ctx, r.out, 150, 38, r.now, 0.28, 0.36);
    this.graph.playFmPartial(r.ctx, r.out, 1480, 2220, 1100, 28, r.now, 0.28, 0.18, 0.002);
  }

  public playTrialComplete(success: boolean): void {
    const r = this.graph.ready('trial_complete', 250, undefined, 'sfx');
    if (r) playArpeggio(r.ctx, r.out, success ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [392, 349.23, 293.66], r.now, 0.06, 0.26, 0.12);
  }

  public playChestSpawn(tier: ChestTier, worldX?: number, flawless = false): void {
    const r = this.graph.ready('chest_spawn', 150, worldX, 'sfx');
    if (!r) return;
    this.graph.playSubPunch(r.ctx, r.out, 140, 42, r.now, 0.16, 0.28);
    const notes = tier === 'epic' || flawless ? [587.33, 739.99, 880, 1174.66, 1479.98] : tier === 'golden' ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
    playArpeggio(r.ctx, r.out, notes, r.now + 0.03, 0.05, 0.22, 0.1);
  }

  public playChestOpen(tier: ChestTier, worldX?: number): void {
    const r = this.graph.ready('chest_open', 140, worldX, 'sfx');
    if (!r) return;
    this.graph.playFmPartial(r.ctx, r.out, 1860, 2940, 820, 22, r.now, 0.12, 0.14, 0.001);
    const notes = tier === 'epic' ? [659.25, 880, 1108.73, 1318.5, 1760] : [523.25, 659.25, 783.99, 1046.5];
    playArpeggio(r.ctx, r.out, notes, r.now + 0.02, 0.045, 0.24, 0.11, 'sine');
  }

  public playRoomFlawless(worldX?: number): void {
    const r = this.graph.ready('room_flawless', 300, worldX, 'sfx');
    if (r) playArpeggio(r.ctx, r.out, [587.33, 739.99, 880, 1174.66, 1479.98], r.now, 0.05, 0.28, 0.11);
  }

  public playSynergyUnlocked(): void {
    const r = this.graph.ready('synergy_unlock', 250, undefined, 'ui');
    if (r) playArpeggio(r.ctx, r.out, [523.25, 659.25, 783.99, 1046.5, 1567.98], r.now, 0.055, 0.28, 0.12);
  }

  public playShardPickup(worldX?: number): void {
    const r = this.graph.ready('shard_pickup', 35, worldX, 'sfx');
    if (!r) return;
    const j = 0.96 + Math.random() * 0.1;
    this.graph.playTone(r.ctx, r.out, 'sine', 1180 * j, 1760 * j, r.now, 0.065, 0.09, 0.0015);
  }

  public playRelicArpeggio(): void {
    const r = this.graph.ready('relic_arp', 150, undefined, 'ui');
    if (r) playArpeggio(r.ctx, r.out, [523.25, 659.25, 783.99, 1046.5], r.now, 0.045, 0.2, 0.11);
  }

  public playAbilityUnlockArpeggio(worldX?: number): void {
    const r = this.graph.ready('ability_unlock', 250, worldX, 'sfx');
    if (r) playArpeggio(r.ctx, r.out, [440, 554.37, 659.25, 880, 1108.73, 1318.5], r.now, 0.055, 0.28, 0.11);
  }

  public playComboRankUp(rank: ComboRank): void {
    const r = this.graph.ready(`combo_rank_${rank}`, 120, undefined, 'sfx');
    if (!r) return;
    const root = rank === 'S' ? 880 : rank === 'A' ? 783.99 : rank === 'B' ? 659.25 : 523.25;
    this.graph.playTone(r.ctx, r.out, 'triangle', root, root * 1.25, r.now, 0.11, 0.11, 0.002);
    this.graph.playTone(r.ctx, r.out, 'sine', root * 1.5, root * 2.0, r.now + 0.045, 0.16, 0.1, 0.002);
    if (rank === 'S') this.baker.play(r.ctx, r.out, 'crystalShatter', { startTime: r.now + 0.02, playbackRate: 1.32, gain: 0.26, highpassHz: 2400, durationSec: 0.18 });
  }

  public playComboShatter(prevRank: ComboRank): void {
    const r = this.graph.ready('combo_shatter', 160, undefined, 'sfx');
    if (!r) return;
    const heavy = prevRank === 'S' || prevRank === 'A';
    this.baker.play(r.ctx, r.out, 'crystalShatter', { startTime: r.now, playbackRate: heavy ? 0.88 : 1.04, gain: heavy ? 0.34 : 0.22, durationSec: 0.2 });
    this.graph.playTone(r.ctx, r.out, 'sawtooth', 420, 110, r.now, 0.18, 0.1, 0.003);
  }
}
