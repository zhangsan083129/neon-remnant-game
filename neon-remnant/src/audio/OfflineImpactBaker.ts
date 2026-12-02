// ============================================================================
// NEON REMNANT v9.0 — Offline Composite Impact & Resonance Pre-Baker
// Pre-bakes stereo Round-Robin impact, parry, kill, and cyber-metal IR buffers
// once asynchronously via OfflineAudioContext. Zero per-frame GC allocation.
// ============================================================================

interface WebkitOfflineWindow extends Window {
  webkitOfflineAudioContext?: typeof OfflineAudioContext;
}

export type BakedBufferKey =
  | 'airSwoosh'
  | 'railBoom'
  | 'crystalShatter'
  | 'katanaHitFleshArmor_0'
  | 'katanaHitFleshArmor_1'
  | 'katanaHitFleshArmor_2'
  | 'katanaHitCritGore_0'
  | 'katanaHitCritGore_1'
  | 'hammerCrushImpact_0'
  | 'hammerCrushImpact_1'
  | 'parrySteelClang_0'
  | 'parrySteelClang_1'
  | 'parrySteelClang_2'
  | 'enemyCoreKill_0'
  | 'enemyCoreKill_1';

export type BakedGroupKey =
  | 'katanaHitFleshArmor'
  | 'katanaHitCritGore'
  | 'hammerCrushImpact'
  | 'parrySteelClang'
  | 'enemyCoreKill';

export interface BakedPlayOptions {
  startTime?: number;
  playbackRate?: number;
  rateJitter?: number;
  gain?: number;
  highpassHz?: number;
  lowpassHz?: number;
  offsetSec?: number;
  durationSec?: number;
}

const GROUP_KEYS: Readonly<Record<BakedGroupKey, readonly BakedBufferKey[]>> = {
  katanaHitFleshArmor: ['katanaHitFleshArmor_0', 'katanaHitFleshArmor_1', 'katanaHitFleshArmor_2'],
  katanaHitCritGore: ['katanaHitCritGore_0', 'katanaHitCritGore_1'],
  hammerCrushImpact: ['hammerCrushImpact_0', 'hammerCrushImpact_1'],
  parrySteelClang: ['parrySteelClang_0', 'parrySteelClang_1', 'parrySteelClang_2'],
  enemyCoreKill: ['enemyCoreKill_0', 'enemyCoreKill_1'],
};

const clamp = (v: number, min: number, max: number): number =>
  Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : min;

export function createSoftClipCurve(drive = 1.4, samples = 1024, asymmetry = 0): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  const norm = Math.tanh(drive) || 1;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    curve[i] = Math.tanh((x + asymmetry * x * x) * drive) / norm;
  }
  return curve;
}

function createStereoNoise(ctx: BaseAudioContext, durSec: number, seed: number): AudioBuffer {
  const len = Math.max(128, Math.floor(ctx.sampleRate * durSec));
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  let s = seed | 0;
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    s = (s ^ (ch * 0x9e3779b9)) | 0;
    for (let i = 0; i < len; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) | 0;
      d[i] = (s >>> 8) / 0x00800000 - 1;
    }
  }
  return buf;
}

export function createFallbackCyberMetalIR(ctx: AudioContext): AudioBuffer {
  const sr = ctx.sampleRate || 44100;
  const len = Math.floor(sr * 0.36);
  const buf = ctx.createBuffer(2, len, sr);
  const taps = [[0.005, 0.013, 0.022, 0.035, 0.05], [0.007, 0.016, 0.027, 0.04, 0.056]];
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let k = 0; k < taps[ch].length; k++) {
      d[Math.min(len - 1, Math.floor(taps[ch][k] * sr))] += (ch === 0 ? 1 : -1) * (0.4 / (k + 1));
    }
    let prev = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      d[i] += (w - prev * 0.58) * Math.exp(-(i / sr) * 11.2) * 0.26;
      prev = w;
    }
  }
  return buf;
}

function wirePan(ctx: OfflineAudioContext, node: AudioNode, dest: AudioNode, panVal: number, t: number): void {
  if (Math.abs(panVal) > 0.02 && typeof ctx.createStereoPanner === 'function') {
    const p = ctx.createStereoPanner();
    p.pan.setValueAtTime(clamp(panVal, -1, 1), t);
    node.connect(p);
    p.connect(dest);
  } else {
    node.connect(dest);
  }
}

function addOsc(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  wave: OscillatorType,
  f0: number,
  f1: number,
  t: number,
  dur: number,
  peak: number,
  atk = 0.0018,
  lpHz?: number,
  lpEnd?: number,
  lpQ = 2.0,
): void {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(f0, t);
  if (Math.abs(f1 - f0) > 0.5) osc.frequency.exponentialRampToValueAtTime(Math.max(18, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  if (lpHz) {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.setValueAtTime(lpQ, t);
    lp.frequency.setValueAtTime(lpHz, t);
    if (lpEnd) lp.frequency.exponentialRampToValueAtTime(lpEnd, t + dur);
    osc.connect(lp);
    lp.connect(g);
  } else {
    osc.connect(g);
  }
  g.connect(dest);
  osc.start(t);
  osc.stop(t + dur + 0.015);
}

function addNoise(
  ctx: OfflineAudioContext,
  noiseBuf: AudioBuffer,
  dest: AudioNode,
  ft: BiquadFilterType,
  f0: number,
  f1: number,
  q: number,
  t: number,
  dur: number,
  peak: number,
  atk = 0.0018,
  panVal = 0,
  offset = 0,
): void {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = ft;
  f.Q.setValueAtTime(q, t);
  f.frequency.setValueAtTime(f0, t);
  if (Math.abs(f1 - f0) > 1) f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f);
  f.connect(g);
  wirePan(ctx, g, dest, panVal, t);
  src.start(t, offset, dur + 0.02);
}

function addFm(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  carHz: number,
  modHz: number,
  depth: number,
  t: number,
  dur: number,
  peak: number,
  panVal = 0,
  pitchBendRatio = 1,
  bendSec = 0.048,
): void {
  const car = ctx.createOscillator();
  const mod = ctx.createOscillator();
  const modG = ctx.createGain();
  const amp = ctx.createGain();
  car.type = 'sine';
  mod.type = 'sine';
  car.frequency.setValueAtTime(carHz * pitchBendRatio, t);
  if (pitchBendRatio !== 1) car.frequency.exponentialRampToValueAtTime(carHz, t + Math.min(dur, bendSec));
  mod.frequency.setValueAtTime(modHz, t);
  modG.gain.setValueAtTime(depth, t);
  modG.gain.exponentialRampToValueAtTime(16, t + dur * 0.65);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.linearRampToValueAtTime(peak, t + 0.0012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  mod.connect(modG);
  modG.connect(car.frequency);
  car.connect(amp);
  wirePan(ctx, amp, dest, panVal, t);
  car.start(t);
  mod.start(t);
  car.stop(t + dur + 0.015);
  mod.stop(t + dur + 0.015);
}

export class OfflineImpactBaker {
  private readonly buffers = new Map<BakedBufferKey, AudioBuffer>();
  private readonly rrIndex: Record<BakedGroupKey, number> = {
    katanaHitFleshArmor: 0,
    katanaHitCritGore: 0,
    hammerCrushImpact: 0,
    parrySteelClang: 0,
    enemyCoreKill: 0,
  };

  public clear(): void { this.buffers.clear(); }

  public nextVariant(group: BakedGroupKey): BakedBufferKey {
    const list = GROUP_KEYS[group];
    const idx = this.rrIndex[group] % list.length;
    this.rrIndex[group] = (idx + 1) % list.length;
    return list[idx];
  }

  public playGroup(ctx: AudioContext, out: AudioNode, group: BakedGroupKey, opts?: BakedPlayOptions): boolean {
    return this.play(ctx, out, this.nextVariant(group), opts);
  }

  public play(ctx: AudioContext, out: AudioNode, key: BakedBufferKey, opts?: BakedPlayOptions): boolean {
    const buffer = this.buffers.get(key);
    if (!buffer) return false;
    try {
      const t = Math.max(ctx.currentTime, opts?.startTime ?? ctx.currentTime);
      const rate = clamp((opts?.playbackRate ?? 1) * (1 + (Math.random() * 2 - 1) * (opts?.rateJitter ?? 0.03)), 0.35, 3.2);
      const gainVal = Math.max(0.0001, opts?.gain ?? 0.45);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.setValueAtTime(rate, t);

      let head: AudioNode = src;
      if (opts?.highpassHz && opts.highpassHz > 20) {
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(opts.highpassHz, t);
        head.connect(hp);
        head = hp;
      }
      if (opts?.lowpassHz && opts.lowpassHz > 40) {
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(opts.lowpassHz, t);
        head.connect(lp);
        head = lp;
      }
      const g = ctx.createGain();
      g.gain.setValueAtTime(gainVal, t);
      head.connect(g);
      g.connect(out);

      const offset = clamp(opts?.offsetSec ?? 0, 0, Math.max(0, buffer.duration * 0.85));
      if (opts?.durationSec && opts.durationSec > 0.015) {
        const d = opts.durationSec;
        g.gain.setValueAtTime(gainVal, Math.max(t, t + d - 0.018));
        g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        src.start(t, offset, Math.max(d + 0.025, (d + 0.025) * rate));
      } else {
        src.start(t, offset);
      }
      return true;
    } catch { return false; }
  }

  public async prebakeAll(
    ctx: AudioContext,
    onIrReady: (ir: AudioBuffer) => void,
    isDestroyed: () => boolean,
  ): Promise<void> {
    const sr = clamp(Math.round(ctx.sampleRate || 44100), 22050, 48000);
    const OfflineCtx = typeof window !== 'undefined'
      ? window.OfflineAudioContext || (window as WebkitOfflineWindow).webkitOfflineAudioContext
      : undefined;
    if (!OfflineCtx) {
      if (!isDestroyed()) onIrReady(createFallbackCyberMetalIR(ctx));
      return;
    }

    try {
      const jobs: Array<[BakedBufferKey, Promise<AudioBuffer | null>]> = [
        ['airSwoosh', this.bakeAirSwoosh(OfflineCtx, sr).catch(() => null)],
        ['railBoom', this.bakeRailBoom(OfflineCtx, sr).catch(() => null)],
        ['crystalShatter', this.bakeCrystalShatter(OfflineCtx, sr).catch(() => null)],
        ['katanaHitFleshArmor_0', this.bakeKatanaFleshArmor(OfflineCtx, sr, 0).catch(() => null)],
        ['katanaHitFleshArmor_1', this.bakeKatanaFleshArmor(OfflineCtx, sr, 1).catch(() => null)],
        ['katanaHitFleshArmor_2', this.bakeKatanaFleshArmor(OfflineCtx, sr, 2).catch(() => null)],
        ['katanaHitCritGore_0', this.bakeKatanaCritGore(OfflineCtx, sr, 0).catch(() => null)],
        ['katanaHitCritGore_1', this.bakeKatanaCritGore(OfflineCtx, sr, 1).catch(() => null)],
        ['hammerCrushImpact_0', this.bakeHammerCrush(OfflineCtx, sr, 0).catch(() => null)],
        ['hammerCrushImpact_1', this.bakeHammerCrush(OfflineCtx, sr, 1).catch(() => null)],
        ['parrySteelClang_0', this.bakeParrySteelClang(OfflineCtx, sr, 0).catch(() => null)],
        ['parrySteelClang_1', this.bakeParrySteelClang(OfflineCtx, sr, 1).catch(() => null)],
        ['parrySteelClang_2', this.bakeParrySteelClang(OfflineCtx, sr, 2).catch(() => null)],
        ['enemyCoreKill_0', this.bakeEnemyCoreKill(OfflineCtx, sr, 0).catch(() => null)],
        ['enemyCoreKill_1', this.bakeEnemyCoreKill(OfflineCtx, sr, 1).catch(() => null)],
      ];
      const [ir, ...results] = await Promise.all([
        this.bakeCyberMetalIR(OfflineCtx, sr).catch(() => createFallbackCyberMetalIR(ctx)),
        ...jobs.map((j) => j[1]),
      ]);
      if (isDestroyed()) return;
      if (ir) onIrReady(ir);
      for (let i = 0; i < jobs.length; i++) {
        if (results[i]) this.buffers.set(jobs[i][0], results[i]!);
      }
    } catch {
      if (!isDestroyed()) onIrReady(createFallbackCyberMetalIR(ctx));
    }
  }

  private async bakeCyberMetalIR(OfflineCtx: typeof OfflineAudioContext, sr: number): Promise<AudioBuffer> {
    const dur = 0.4;
    const off = new OfflineCtx(2, Math.floor(sr * dur), sr);
    const n = createStereoNoise(off, dur, 101);
    const taps = [0.005, 0.012, 0.019, 0.029, 0.041, 0.055];
    for (let i = 0; i < taps.length; i++) {
      addNoise(off, n, off.destination, 'bandpass', 1650 + i * 510, 1650 + i * 510, 1.8, taps[i], 0.018, 0.34 / Math.pow(i + 1, 0.72), 0.001, i % 2 === 0 ? -0.55 : 0.55);
    }
    const tail = off.createBufferSource();
    tail.buffer = n;
    const hp = off.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(380, 0);
    const lp = off.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(7400, 0);
    lp.frequency.exponentialRampToValueAtTime(2100, dur);
    const pk = off.createBiquadFilter();
    pk.type = 'peaking';
    pk.frequency.setValueAtTime(2450, 0);
    pk.Q.setValueAtTime(2.5, 0);
    pk.gain.setValueAtTime(3.0, 0);
    const g = off.createGain();
    g.gain.setValueAtTime(0.0001, 0);
    g.gain.linearRampToValueAtTime(0.4, 0.009);
    g.gain.exponentialRampToValueAtTime(0.0001, dur);
    tail.connect(hp);
    hp.connect(lp);
    lp.connect(pk);
    pk.connect(g);
    g.connect(off.destination);
    tail.start(0);
    return off.startRendering();
  }

  private async bakeAirSwoosh(OfflineCtx: typeof OfflineAudioContext, sr: number): Promise<AudioBuffer> {
    const dur = 0.2;
    const off = new OfflineCtx(2, Math.floor(sr * dur), sr);
    const n = createStereoNoise(off, dur + 0.04, 202);
    const shaper = off.createWaveShaper();
    shaper.curve = createSoftClipCurve(1.35, 512, 0.08);
    shaper.connect(off.destination);
    const hp = off.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(210, 0);
    hp.connect(shaper);
    addNoise(off, n, hp, 'bandpass', 840, 290, 1.1, 0, dur * 0.92, 0.62, 0.015);
    addNoise(off, n, hp, 'bandpass', 5100, 1550, 3.2, 0, dur * 0.8, 0.58, 0.009);
    return off.startRendering();
  }

  private async bakeKatanaFleshArmor(OfflineCtx: typeof OfflineAudioContext, sr: number, v: 0 | 1 | 2): Promise<AudioBuffer> {
    const dur = 0.19;
    const off = new OfflineCtx(2, Math.floor(sr * dur), sr);
    const n = createStereoNoise(off, dur + 0.04, 300 + v * 73);
    const p = v === 0 ? 1.0 : v === 1 ? 1.065 : 0.945;
    const shaper = off.createWaveShaper();
    shaper.curve = createSoftClipCurve(2.25, 512, 0.22);
    shaper.connect(off.destination);

    // 0-3.5ms asymmetric metal cut-in snap + high-pass crack
    addOsc(off, shaper, 'sawtooth', 2950 * p, 420 * p, 0, 0.0045, 0.72, 0.0004);
    addNoise(off, n, shaper, 'highpass', 3600 * p, 2400 * p, 1.2, 0, 0.028, 0.82, 0.0012);
    // 180-1050Hz cyber-fiber & flesh tearing midrange + harmonic mid-body crunch
    addNoise(off, n, shaper, 'bandpass', 1040 * p, 215 * p, 1.22, 0, 0.105, 0.84, 0.0022);
    addOsc(off, shaper, 'triangle', 440 * p, 155 * p, 0, 0.056, 0.42, 0.0018, 1300);
    // Restrained short-damped forged steel bite partials
    addFm(off, shaper, 1680 * p, 2650 * p, 980, 0, 0.068, 0.22, -0.22, 1.04, 0.05);
    addFm(off, shaper, 3180 * p, 4520 * p, 980, 0, 0.075, 0.18, 0.24, 1.03, 0.05);
    // Tight 125->38Hz chest thump
    addOsc(off, shaper, 'sine', 125 * (0.97 + v * 0.025), 38, 0, 0.082, 0.68, 0.0015);
    return off.startRendering();
  }

  private async bakeKatanaCritGore(OfflineCtx: typeof OfflineAudioContext, sr: number, v: 0 | 1): Promise<AudioBuffer> {
    const dur = 0.27;
    const off = new OfflineCtx(2, Math.floor(sr * dur), sr);
    const n = createStereoNoise(off, dur + 0.04, 410 + v * 89);
    const s = v === 0 ? 1.0 : 1.05;
    const shaper = off.createWaveShaper();
    shaper.curve = createSoftClipCurve(2.5, 512, 0.24);
    shaper.connect(off.destination);

    addOsc(off, shaper, 'sine', 142 * s, 29, 0, 0.155, 0.78, 0.0018);
    // Stereo micro-offset L/R twin-blade rip
    addNoise(off, n, shaper, 'bandpass', 1220 * s, 220 * s, 1.3, 0, 0.145, 0.76, 0.0018, -0.48, 0);
    addNoise(off, n, shaper, 'bandpass', 1480 * s, 265 * s, 1.3, 0.0055, 0.145, 0.76, 0.0018, 0.52, 0.02);
    addNoise(off, n, shaper, 'highpass', 4200, 2000, 1.4, 0, 0.15, 0.68, 0.0015);
    addFm(off, shaper, 4350 * s, 6150 * s, 1650, 0.002, 0.21, 0.24, -0.35);
    addFm(off, shaper, 6240 * s, 8820 * s, 1650, 0.002, 0.18, 0.18, 0.35);
    return off.startRendering();
  }

  private async bakeHammerCrush(OfflineCtx: typeof OfflineAudioContext, sr: number, v: 0 | 1): Promise<AudioBuffer> {
    const dur = 0.44;
    const off = new OfflineCtx(2, Math.floor(sr * dur), sr);
    const n = createStereoNoise(off, dur + 0.05, 520 + v * 67);
    const s = v === 0 ? 1.0 : 0.94;
    const shaper = off.createWaveShaper();
    shaper.curve = createSoftClipCurve(2.4, 512, 0.26);
    shaper.connect(off.destination);

    addOsc(off, shaper, 'sine', 155 * s, 24, 0, 0.38, 0.82, 0.0025);
    addOsc(off, shaper, 'sawtooth', 235 * s, 58 * s, 0, 0.23, 0.62, 0.002, 620, 150, 2.2);
    addNoise(off, n, shaper, 'bandpass', 1250 * s, 170, 1.15, 0, 0.29, 0.74, 0.002);
    addFm(off, shaper, 1180 * s, 1920 * s, 1350, 0, 0.16, 0.28, 0, 1.12, 0.12);
    const gravel = [[0.014, -0.58, 2800], [0.042, 0.52, 3400], [0.078, -0.35, 2500], [0.124, 0.44, 3900], [0.178, -0.42, 3100]];
    for (let i = 0; i < gravel.length; i++) {
      addNoise(off, n, shaper, 'highpass', gravel[i][2], gravel[i][2] * 0.7, 1.4, gravel[i][0], 0.048, 0.32 / (1 + i * 0.28), 0.0018, gravel[i][1], 0.04 * i);
    }
    return off.startRendering();
  }

  private async bakeParrySteelClang(OfflineCtx: typeof OfflineAudioContext, sr: number, v: 0 | 1 | 2): Promise<AudioBuffer> {
    const dur = 0.34;
    const off = new OfflineCtx(2, Math.floor(sr * dur), sr);
    const n = createStereoNoise(off, dur + 0.04, 640 + v * 53);
    const s = v === 0 ? 1.0 : v === 1 ? 1.045 : 0.962;
    const shaper = off.createWaveShaper();
    shaper.curve = createSoftClipCurve(1.9, 512, 0.14);
    shaper.connect(off.destination);

    addNoise(off, n, shaper, 'highpass', 4300, 2800, 1.4, 0, 0.024, 0.84, 0.0009);
    addOsc(off, shaper, 'triangle', 640 * s, 240 * s, 0, 0.032, 0.46, 0.001);
    const modes = [
      [1860 * s, 1.58, 0.25, 0.24, -0.34],
      [2940 * s, 1.414, 0.3, 0.26, 0.36],
      [4320 * s, 1.618, 0.28, 0.22, -0.22],
      [5980 * s, 1.414, 0.22, 0.16, 0.26],
      [7860 * s, 1.732, 0.16, 0.11, -0.14],
    ];
    for (let i = 0; i < modes.length; i++) {
      const [f, ratio, d, amp, pan] = modes[i];
      addFm(off, shaper, f, f * ratio, f * 0.26, 0, d, amp, pan, 1.032, 0.048);
    }
    return off.startRendering();
  }

  private async bakeEnemyCoreKill(OfflineCtx: typeof OfflineAudioContext, sr: number, v: 0 | 1): Promise<AudioBuffer> {
    const dur = 0.38;
    const off = new OfflineCtx(2, Math.floor(sr * dur), sr);
    const n = createStereoNoise(off, dur + 0.04, 750 + v * 71);
    const s = v === 0 ? 1.0 : 1.055;
    const shaper = off.createWaveShaper();
    shaper.curve = createSoftClipCurve(2.2, 512, 0.18);
    shaper.connect(off.destination);

    addOsc(off, shaper, 'sawtooth', 1160 * s, 82 * s, 0, 0.23, 0.42, 0.003, 2800, 220, 3.0);
    addOsc(off, shaper, 'sine', 168 * s, 36, 0.004, 0.175, 0.72, 0.003);
    addNoise(off, n, shaper, 'bandpass', 1450 * s, 210, 1.25, 0, 0.19, 0.72, 0.0025);
    const sparks = [[0.026, -0.55, 4400], [0.064, 0.58, 5200], [0.112, -0.4, 3900], [0.168, 0.45, 5800]];
    for (let i = 0; i < sparks.length; i++) {
      addNoise(off, n, shaper, 'highpass', sparks[i][2], sparks[i][2] * 0.7, 1.5, sparks[i][0], 0.042, 0.32 / (1 + i * 0.25), 0.0015, sparks[i][1], 0.03 * i);
    }
    return off.startRendering();
  }

  private async bakeRailBoom(OfflineCtx: typeof OfflineAudioContext, sr: number): Promise<AudioBuffer> {
    const dur = 0.46;
    const off = new OfflineCtx(2, Math.floor(sr * dur), sr);
    const n = createStereoNoise(off, dur + 0.05, 811);
    const shaper = off.createWaveShaper();
    shaper.curve = createSoftClipCurve(2.0, 512, 0.16);
    shaper.connect(off.destination);
    addOsc(off, shaper, 'sine', 150, 24, 0, 0.42, 0.75, 0.003);
    addOsc(off, shaper, 'sawtooth', 640, 60, 0, 0.27, 0.38, 0.0025, 1800, 185, 2.5);
    addNoise(off, n, shaper, 'bandpass', 1080, 140, 1.1, 0, 0.36, 0.64, 0.003);
    return off.startRendering();
  }

  private async bakeCrystalShatter(OfflineCtx: typeof OfflineAudioContext, sr: number): Promise<AudioBuffer> {
    const dur = 0.34;
    const off = new OfflineCtx(2, Math.floor(sr * dur), sr);
    const n = createStereoNoise(off, dur + 0.04, 922);
    addNoise(off, n, off.destination, 'highpass', 4200, 1600, 1.2, 0, 0.22, 0.54, 0.0015);
    const shards = [
      [5850, 1.414, 0.0, 0.21, -0.58],
      [4420, 1.618, 0.012, 0.23, 0.54],
      [7260, 1.414, 0.022, 0.18, -0.34],
      [3380, 1.618, 0.036, 0.2, 0.44],
      [6420, 1.732, 0.052, 0.17, -0.44],
      [2680, 1.618, 0.074, 0.18, 0.34],
    ];
    for (let i = 0; i < shards.length; i++) {
      const [f, ratio, t, d, pan] = shards[i];
      addFm(off, off.destination, f, f * ratio, f * 0.38, t, d, 0.22 / (1 + i * 0.12), pan);
    }
    return off.startRendering();
  }
}
