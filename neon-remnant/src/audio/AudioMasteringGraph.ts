// NEON REMNANT v9.0 — Mastering Bus, Spatialization & Dual-Stage Sidechain Ducking
// whiffSubBus -> whiffDuckGain & impactSubBus (sat + 85Hz EQ) -> sfxBus (Dry+15% IR) -> slowMoLP -> mixBus
// bgmBus -> bgmDuckGain -> bgmPauseLP/Gain -> ambientSlowMoLP -> mixBus | uiBus (dry) -> mixBus
// mixBus -> SoftClip -> HighShelf -> Compressor (attack=10ms transient protection) -> masterGain -> out

import { LOGICAL_WIDTH } from '../core/Config';
import type { AudioMixerSettings } from '../types/game';
import {
  createSeamlessAmbientNoiseBuffer,
  createWhiteNoiseBuffer,
  playAirPressureSweep as primAirSweep,
  playBladeEdgeSweep as primBladeSweep,
  playFmPartial as primFm,
  playNoise as primNoise,
  playPlasmaCrackle as primCrackle,
  playSubPunch as primSubPunch,
  playTone as primTone,
} from './AudioSynthPrimitives';
import { createSoftClipCurve } from './OfflineImpactBaker';

interface WebkitAudioWindow extends Window { webkitAudioContext?: typeof AudioContext; }
export type AudioBusTarget = 'whiff' | 'impact' | 'sfx' | 'ui';
export interface ReadyAudioContext { ctx: AudioContext; out: AudioNode; now: number; }
interface SlowMoBedRig { oscSub: OscillatorNode; oscOct: OscillatorNode; gain: GainNode; }

const MASTER_CEILING_GAIN = 0.8;
const REVERB_WET_TARGET = 0.15;

const clamp = (v: number, min: number, max: number): number =>
  Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : min;

export class AudioMasteringGraph {
  private ctx: AudioContext | null = null;
  private sfxBus: GainNode | null = null;
  private whiffSubBus: GainNode | null = null;
  private whiffDuckGain: GainNode | null = null;
  private impactSubBus: GainNode | null = null;
  private bgmBus: GainNode | null = null;
  private bgmDuckGain: GainNode | null = null;
  private bgmPauseFilter: BiquadFilterNode | null = null;
  private bgmPauseGain: GainNode | null = null;
  private uiBus: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private speakerGain: GainNode | null = null;
  private captureDest: MediaStreamAudioDestinationNode | null = null;
  private slowMoFilter: BiquadFilterNode | null = null;
  private ambientSlowMoFilter: BiquadFilterNode | null = null;
  private convolver: ConvolverNode | null = null;
  private reverbWetGain: GainNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private ambientNoiseBuffer: AudioBuffer | null = null;
  private slowMoBed: SlowMoBedRig | null = null;

  private masterVolume = 0.85;
  private sfxVolume = 1.0;
  private ambientVolume = 0.65;
  private muted = false;

  private listenerX = Number.NaN;
  private inSlowMoState = false;
  private lastSlowMoTargetHz = 20000;
  private hasExternalTimeScaleSync = false;
  private paused = false;
  private destroyed = false;
  private readonly lastPlayedMs = new Map<string, number>();

  public isDestroyed(): boolean { return this.destroyed; }
  public getContext(): AudioContext | null { return this.ctx; }
  public getSfxBus(): GainNode | null { return this.sfxBus; }
  public getBgmInput(): GainNode | null { return this.bgmBus; }
  public getNoiseBuffer(): AudioBuffer | null { return this.noiseBuffer; }
  public getAmbientNoiseBuffer(): AudioBuffer | null { return this.ambientNoiseBuffer; }

  public unlock(): boolean {
    try {
      if (this.destroyed || typeof window === 'undefined') return false;
      let created = false;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as WebkitAudioWindow).webkitAudioContext;
        if (!AudioCtx) return false;
        const ctx = new AudioCtx();
        const now = ctx.currentTime;

        const sfxBus = ctx.createGain();
        sfxBus.gain.setValueAtTime(this.computeVolumeGain(this.sfxVolume), now);

        const whiffSubBus = ctx.createGain();
        const whiffDuckGain = ctx.createGain();
        whiffSubBus.connect(whiffDuckGain);
        whiffDuckGain.connect(sfxBus);

        // Impact sub-bus: asymmetric soft saturation + 85Hz chest punch + 34Hz rumble clean HP
        const impactSubBus = ctx.createGain();
        const impactSat = ctx.createWaveShaper();
        impactSat.curve = createSoftClipCurve(1.48, 512, 0.14);
        impactSat.oversample = '2x';
        const impactPunchEq = ctx.createBiquadFilter();
        impactPunchEq.type = 'peaking';
        impactPunchEq.frequency.setValueAtTime(85, now);
        impactPunchEq.Q.setValueAtTime(1.15, now);
        impactPunchEq.gain.setValueAtTime(2.6, now);
        const impactSubHp = ctx.createBiquadFilter();
        impactSubHp.type = 'highpass';
        impactSubHp.frequency.setValueAtTime(34, now);
        impactSubBus.connect(impactSat);
        impactSat.connect(impactPunchEq);
        impactPunchEq.connect(impactSubHp);
        impactSubHp.connect(sfxBus);

        const uiBus = ctx.createGain();
        uiBus.gain.setValueAtTime(this.computeVolumeGain(this.sfxVolume), now);

        const bgmBus = ctx.createGain();
        bgmBus.gain.setValueAtTime(this.computeVolumeGain(this.ambientVolume), now);
        const bgmDuckGain = ctx.createGain();
        const bgmPauseFilter = ctx.createBiquadFilter();
        bgmPauseFilter.type = 'lowpass';
        bgmPauseFilter.frequency.setValueAtTime(this.paused ? 1500 : 20000, now);
        const bgmPauseGain = ctx.createGain();
        bgmPauseGain.gain.setValueAtTime(this.paused ? 0.595 : 1.0, now);

        const sfxDryGain = ctx.createGain();
        const reverbPreHp = ctx.createBiquadFilter();
        reverbPreHp.type = 'highpass';
        reverbPreHp.frequency.setValueAtTime(300, now);
        const convolver = ctx.createConvolver();
        convolver.normalize = true;
        const reverbWetGain = ctx.createGain();
        reverbWetGain.gain.setValueAtTime(0.0, now);

        const slowMoFilter = ctx.createBiquadFilter();
        slowMoFilter.type = 'lowpass';
        slowMoFilter.frequency.setValueAtTime(20000, now);
        const ambientSlowMoFilter = ctx.createBiquadFilter();
        ambientSlowMoFilter.type = 'lowpass';
        ambientSlowMoFilter.frequency.setValueAtTime(18500, now);

        const mixBus = ctx.createGain();
        const saturator = ctx.createWaveShaper();
        saturator.curve = createSoftClipCurve(1.32, 1024, 0.04);
        saturator.oversample = '2x';
        const highShelf = ctx.createBiquadFilter();
        highShelf.type = 'highshelf';
        highShelf.frequency.setValueAtTime(3800, now);
        highShelf.gain.setValueAtTime(2.0, now);

        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.setValueAtTime(-11, now);
        compressor.knee.setValueAtTime(9, now);
        compressor.ratio.setValueAtTime(4.5, now);
        // 10ms attack protects golden physical impact transients from getting squashed!
        compressor.attack.setValueAtTime(0.01, now);
        compressor.release.setValueAtTime(0.105, now);

        const master = ctx.createGain();
        master.gain.setValueAtTime(this.computeMasterGain(), now);
        const speakerGain = ctx.createGain();
        speakerGain.gain.setValueAtTime(1.0, now);

        sfxBus.connect(sfxDryGain); sfxDryGain.connect(slowMoFilter);
        sfxBus.connect(reverbPreHp); reverbPreHp.connect(convolver);
        convolver.connect(reverbWetGain); reverbWetGain.connect(slowMoFilter);
        slowMoFilter.connect(mixBus);
        bgmBus.connect(bgmDuckGain); bgmDuckGain.connect(bgmPauseFilter);
        bgmPauseFilter.connect(bgmPauseGain); bgmPauseGain.connect(ambientSlowMoFilter);
        ambientSlowMoFilter.connect(mixBus);
        uiBus.connect(mixBus);
        mixBus.connect(saturator); saturator.connect(highShelf);
        highShelf.connect(compressor); compressor.connect(master);
        master.connect(speakerGain); speakerGain.connect(ctx.destination);

        this.ctx = ctx; this.sfxBus = sfxBus; this.whiffSubBus = whiffSubBus; this.whiffDuckGain = whiffDuckGain;
        this.impactSubBus = impactSubBus; this.bgmBus = bgmBus; this.bgmDuckGain = bgmDuckGain;
        this.bgmPauseFilter = bgmPauseFilter; this.bgmPauseGain = bgmPauseGain; this.uiBus = uiBus;
        this.masterGain = master; this.speakerGain = speakerGain;
        this.slowMoFilter = slowMoFilter; this.ambientSlowMoFilter = ambientSlowMoFilter;
        this.convolver = convolver; this.reverbWetGain = reverbWetGain;
        this.noiseBuffer = createWhiteNoiseBuffer(ctx, 1.8);
        this.ambientNoiseBuffer = createSeamlessAmbientNoiseBuffer(ctx, 4.0);
        this.initSlowMoBed(ctx, slowMoFilter);
        created = true;
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
      return created;
    } catch { return false; }
  }

  public suspend(): void {
    try {
      if (this.ctx && this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      }
    } catch {
      // Ignore WebAudio suspend failures on backgrounded tabs
    }
  }

  public resume(): void {
    try {
      if (!this.destroyed && this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
    } catch {
      // Ignore WebAudio resume failures prior to user gesture
    }
  }

  public createCaptureAudioStream(muteSpeakers = false): MediaStream | null {
    try {
      this.unlock();
      if (!this.ctx || !this.masterGain) return null;
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      if (!this.captureDest) {
        if (typeof this.ctx.createMediaStreamDestination !== 'function') return null;
        this.captureDest = this.ctx.createMediaStreamDestination();
        this.masterGain.connect(this.captureDest);
      }
      if (this.speakerGain) {
        this.speakerGain.gain.setValueAtTime(muteSpeakers ? 0.0 : 1.0, this.ctx.currentTime);
      }
      return this.captureDest.stream;
    } catch {
      return null;
    }
  }

  public installImpulseResponse(buffer: AudioBuffer): void {
    if (this.destroyed || !this.ctx || !this.convolver || !this.reverbWetGain) return;
    try {
      this.convolver.buffer = buffer;
      this.reverbWetGain.gain.setTargetAtTime(REVERB_WET_TARGET, this.ctx.currentTime, 0.04);
    } catch { /* ignore */ }
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.slowMoBed) {
      try {
        this.slowMoBed.oscSub.stop();
        this.slowMoBed.oscOct.stop();
        this.slowMoBed.gain.disconnect();
      } catch { /* ignore */ }
      this.slowMoBed = null;
    }
    if (this.ctx) {
      if (this.captureDest) {
        try { this.masterGain?.disconnect(this.captureDest); } catch { /* ignore */ }
        this.captureDest = null;
      }
      this.speakerGain = null;
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.sfxBus = this.whiffSubBus = this.whiffDuckGain = this.impactSubBus = null;
      this.bgmBus = this.bgmDuckGain = this.bgmPauseGain = this.uiBus = this.masterGain = null;
      this.bgmPauseFilter = this.slowMoFilter = this.ambientSlowMoFilter = null;
      this.convolver = null;
      this.reverbWetGain = null;
      this.noiseBuffer = this.ambientNoiseBuffer = null;
    }
  }

  public getSettings(): AudioMixerSettings {
    return { masterVolume: this.masterVolume, sfxVolume: this.sfxVolume, ambientVolume: this.ambientVolume, muted: this.muted };
  }

  public setMasterVolume(value: number): void {
    this.masterVolume = clamp(value, 0, 1);
    if (this.ctx && this.masterGain) {
      try { this.masterGain.gain.setTargetAtTime(this.computeMasterGain(), this.ctx.currentTime, 0.018); } catch { /* ignore */ }
    }
  }

  public setSfxVolume(value: number): void {
    this.sfxVolume = clamp(value, 0, 1);
    if (this.ctx && this.sfxBus && this.uiBus) {
      const g = this.computeVolumeGain(this.sfxVolume);
      const now = this.ctx.currentTime;
      try {
        this.sfxBus.gain.setTargetAtTime(g, now, 0.018);
        this.uiBus.gain.setTargetAtTime(g, now, 0.018);
      } catch { /* ignore */ }
    }
  }

  public setAmbientVolume(value: number): void {
    this.ambientVolume = clamp(value, 0, 1);
    if (this.ctx && this.bgmBus) {
      try { this.bgmBus.gain.setTargetAtTime(this.computeVolumeGain(this.ambientVolume), this.ctx.currentTime, 0.025); } catch { /* ignore */ }
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = Boolean(muted);
    if (this.ctx && this.masterGain) {
      try { this.masterGain.gain.setTargetAtTime(this.computeMasterGain(), this.ctx.currentTime, 0.015); } catch { /* ignore */ }
    }
  }

  public isMuted(): boolean { return this.muted; }

  public setListenerCenter(worldX: number, worldY?: number): void {
    if (Number.isFinite(worldX)) this.listenerX = worldX;
    void worldY;
  }

  public setPaused(paused: boolean): void {
    const next = Boolean(paused);
    if (this.paused === next) return;
    this.paused = next;
    if (!this.ctx || !this.bgmPauseFilter || !this.bgmPauseGain) return;
    const now = this.ctx.currentTime;
    try {
      this.bgmPauseFilter.frequency.setTargetAtTime(next ? 1500 : 20000, now, 0.06);
      this.bgmPauseGain.gain.setTargetAtTime(next ? 0.595 : 1.0, now, 0.06);
    } catch { /* ignore */ }
  }

  /**
   * Dual-Stage Sidechain Impact Ducking:
   * - Ducks `whiffSubBus` (-6..-9dB in 3ms, hold 65ms) so hits carve cleanly out of swing air tails.
   * - Ducks `bgmBus` (-3..-6.5dB, recover 90..160ms) so heavy strikes cleave through the music.
   */
  public triggerImpactDuck(intensity: number): void {
    if (!this.ctx || this.muted || this.destroyed || this.ctx.state !== 'running') return;
    const t = clamp(intensity, 0.15, 1.0);
    const now = this.ctx.currentTime;
    try {
      if (this.whiffDuckGain) {
        const g = this.whiffDuckGain.gain;
        const floor = 0.5 - t * 0.145;
        g.cancelScheduledValues(now);
        g.setValueAtTime(Math.max(floor, g.value), now);
        g.linearRampToValueAtTime(floor, now + 0.003);
        g.setValueAtTime(floor, now + 0.068);
        g.exponentialRampToValueAtTime(1.0, now + 0.145);
      }
      if (this.bgmDuckGain) {
        const g = this.bgmDuckGain.gain;
        const floor = 0.708 - t * 0.235;
        const hold = 0.025 + t * 0.02;
        const rec = 0.09 + t * 0.07;
        g.cancelScheduledValues(now);
        g.setValueAtTime(Math.max(floor, g.value), now);
        g.linearRampToValueAtTime(floor, now + 0.005);
        g.setValueAtTime(floor, now + 0.005 + hold);
        g.exponentialRampToValueAtTime(1.0, now + 0.005 + hold + rec);
      }
    } catch { /* ignore */ }
  }

  public setTimeScale(timeScale: number, inSlowMo: boolean): void {
    this.hasExternalTimeScaleSync = true;
    const safeScale = clamp(timeScale, 0.05, 2.0);
    const active = Boolean(inSlowMo) || safeScale < 0.75;
    if (!this.ctx || !this.slowMoFilter || !this.ambientSlowMoFilter) {
      this.inSlowMoState = active;
      return;
    }
    const now = this.ctx.currentTime;
    const wasActive = this.inSlowMoState;
    this.inSlowMoState = active;
    const targetHz = active ? clamp(660 + ((safeScale - 0.2) / 0.55) * 240, 650, 920) : 20000;
    if (active !== wasActive || Math.abs(targetHz - this.lastSlowMoTargetHz) > 18) {
      this.lastSlowMoTargetHz = targetHz;
      const tau = active ? 0.035 : 0.075;
      try {
        this.slowMoFilter.frequency.setTargetAtTime(targetHz, now, tau);
        this.slowMoFilter.Q.setTargetAtTime(active ? 1.65 : 0.707, now, tau);
        this.ambientSlowMoFilter.frequency.setTargetAtTime(active ? Math.min(480, targetHz * 0.65) : 18500, now, tau);
        if (this.slowMoBed) this.slowMoBed.gain.gain.setTargetAtTime(active ? 0.17 : 0.0, now, active ? 0.045 : 0.09);
      } catch { /* ignore */ }
    }
    if (active && !wasActive) this.playSlowMoDive();
  }

  public onSlowMoEvent(scale: number, durationMs: number, recoverMs: number): void {
    if (this.hasExternalTimeScaleSync || !this.ctx || !this.slowMoFilter || !this.ambientSlowMoFilter) return;
    const now = this.ctx.currentTime;
    const hold = Math.max(0.05, durationMs / 1000);
    const rec = Math.max(0.08, recoverMs / 1000);
    const targetHz = clamp(660 + ((clamp(scale, 0.2, 0.75) - 0.2) / 0.55) * 240, 650, 920);
    const sweep = (p: AudioParam, dipHz: number, endHz: number) => {
      p.cancelScheduledValues(now);
      p.setValueAtTime(p.value, now);
      p.exponentialRampToValueAtTime(dipHz, now + 0.04);
      p.setValueAtTime(dipHz, now + hold);
      p.exponentialRampToValueAtTime(endHz, now + hold + rec);
    };
    try {
      sweep(this.slowMoFilter.frequency, targetHz, 20000);
      sweep(this.ambientSlowMoFilter.frequency, 460, 18500);
    } catch { /* ignore */ }
    this.playSlowMoDive();
  }

  public ready(key: string, cooldownMs: number, worldX?: number, bus: AudioBusTarget = 'sfx'): ReadyAudioContext | null {
    if (this.muted || this.destroyed || !this.ctx || this.ctx.state !== 'running') return null;
    const targetBus = bus === 'ui' ? this.uiBus : bus === 'whiff' ? this.whiffSubBus : bus === 'impact' ? this.impactSubBus : this.sfxBus;
    if (!targetBus) return null;

    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - (this.lastPlayedMs.get(key) ?? -Infinity) < cooldownMs) return null;
    this.lastPlayedMs.set(key, nowMs);

    const now = this.ctx.currentTime;
    if (bus === 'ui' || worldX === undefined || typeof this.ctx.createStereoPanner !== 'function') {
      return { ctx: this.ctx, out: targetBus, now };
    }
    const panVal = this.computePan(worldX);
    if (Math.abs(panVal) < 0.025) return { ctx: this.ctx, out: targetBus, now };
    const panner = this.ctx.createStereoPanner();
    panner.pan.setValueAtTime(panVal, now);
    panner.connect(targetBus);
    return { ctx: this.ctx, out: panner, now };
  }

  // Thin delegates to shared synthesis primitives
  public playTone(ctx: AudioContext, out: AudioNode, type: OscillatorType, f0: number, f1: number, t: number, dur: number, gain: number, atk = 0.005): void {
    primTone(ctx, out, type, f0, f1, t, dur, gain, atk);
  }
  public playNoise(ctx: AudioContext, out: AudioNode, ft: BiquadFilterType, f0: number, f1: number, q: number, t: number, dur: number, gain: number, atk = 0.004): void {
    primNoise(ctx, out, this.noiseBuffer, ft, f0, f1, q, t, dur, gain, atk);
  }
  public playAirPressureSweep(ctx: AudioContext, out: AudioNode, f0: number, f1: number, q: number, t: number, dur: number, gain: number, atk = 0.004): void {
    primAirSweep(ctx, out, this.noiseBuffer, f0, f1, q, t, dur, gain, atk);
  }
  public playBladeEdgeSweep(ctx: AudioContext, out: AudioNode, hp: number, f0: number, f1: number, q: number, t: number, dur: number, gain: number, atk = 0.003): void {
    primBladeSweep(ctx, out, this.noiseBuffer, hp, f0, f1, q, t, dur, gain, atk);
  }
  public playPlasmaCrackle(ctx: AudioContext, out: AudioNode, t: number, intensity = 0.8, pitchScale = 1.0): void {
    primCrackle(ctx, out, this.noiseBuffer, t, intensity, pitchScale);
  }
  public playFmPartial(ctx: AudioContext, out: AudioNode, car: number, mod: number, d0: number, d1: number, t: number, dur: number, gain: number, atk = 0.0015): void {
    primFm(ctx, out, car, mod, d0, d1, t, dur, gain, atk);
  }
  public playSubPunch(ctx: AudioContext, out: AudioNode, f0: number, f1: number, t: number, dur: number, gain: number): void {
    primSubPunch(ctx, out, f0, f1, t, dur, gain);
  }

  private computeVolumeGain(normalized: number): number {
    const v = clamp(normalized, 0, 1);
    return v <= 0.001 ? 0 : Math.pow(v, 1.25);
  }
  private computeMasterGain(): number {
    return this.muted ? 0 : this.computeVolumeGain(this.masterVolume) * MASTER_CEILING_GAIN;
  }
  private computePan(worldX?: number): number {
    if (worldX === undefined || !Number.isFinite(worldX) || !Number.isFinite(this.listenerX)) return 0;
    return clamp(((worldX - this.listenerX) / (LOGICAL_WIDTH * 0.55)) * 0.72, -0.78, 0.78);
  }

  private initSlowMoBed(ctx: AudioContext, target: AudioNode): void {
    try {
      const now = ctx.currentTime;
      const oscSub = ctx.createOscillator();
      const oscOct = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      oscSub.type = 'sine';
      oscOct.type = 'triangle';
      oscSub.frequency.setValueAtTime(44, now);
      oscOct.frequency.setValueAtTime(88.5, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(160, now);
      gain.gain.setValueAtTime(0.0, now);
      oscSub.connect(filter);
      oscOct.connect(filter);
      filter.connect(gain);
      gain.connect(target);
      oscSub.start(now);
      oscOct.start(now);
      this.slowMoBed = { oscSub, oscOct, gain };
    } catch { this.slowMoBed = null; }
  }

  private playSlowMoDive(): void {
    const r = this.ready('slowmo_dive', 180, undefined, 'sfx');
    if (!r) return;
    this.playSubPunch(r.ctx, r.out, 125, 36, r.now, 0.24, 0.26);
    this.playNoise(r.ctx, r.out, 'lowpass', 1800, 260, 1.4, r.now, 0.19, 0.14, 0.008);
  }
}
