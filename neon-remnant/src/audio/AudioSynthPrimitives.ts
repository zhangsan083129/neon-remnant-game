// ============================================================================
// NEON REMNANT v9.0 — Shared Zero-Allocation WebAudio Synthesis Primitives
// Reusable stateless voice helpers shared by Mastering, Player, Enemy & UI SFX.
// ============================================================================

export function playTone(
  ctx: AudioContext,
  out: AudioNode,
  type: OscillatorType,
  startFreq: number,
  endFreq: number,
  startTime: number,
  duration: number,
  peakGain: number,
  attack = 0.005,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, startFreq), startTime);
  if (Math.abs(endFreq - startFreq) > 0.5) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
  }
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(Math.max(0.0002, peakGain), startTime + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  osc.connect(gain);
  gain.connect(out);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

export function playNoise(
  ctx: AudioContext,
  out: AudioNode,
  noiseBuffer: AudioBuffer | null,
  filterType: BiquadFilterType,
  startFreq: number,
  endFreq: number,
  q: number,
  startTime: number,
  duration: number,
  peakGain: number,
  attack = 0.004,
): void {
  if (!noiseBuffer) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.Q.setValueAtTime(q, startTime);
  filter.frequency.setValueAtTime(Math.max(40, startFreq), startTime);
  if (Math.abs(endFreq - startFreq) > 1) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);
  }
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(Math.max(0.0002, peakGain), startTime + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(out);
  const maxOffset = Math.max(0, noiseBuffer.duration - duration - 0.05);
  src.start(startTime, Math.random() * maxOffset, duration + 0.03);
}

export function playAirPressureSweep(
  ctx: AudioContext,
  out: AudioNode,
  noiseBuffer: AudioBuffer | null,
  startFreq: number,
  endFreq: number,
  q: number,
  startTime: number,
  duration: number,
  peakGain: number,
  attack = 0.004,
): void {
  playNoise(ctx, out, noiseBuffer, 'bandpass', Math.max(120, startFreq), Math.max(120, endFreq), q, startTime, duration, peakGain, attack);
}

export function playBladeEdgeSweep(
  ctx: AudioContext,
  out: AudioNode,
  noiseBuffer: AudioBuffer | null,
  hpCutoff: number,
  startFreq: number,
  endFreq: number,
  q: number,
  startTime: number,
  duration: number,
  peakGain: number,
  attack = 0.003,
): void {
  if (!noiseBuffer) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(Math.max(200, hpCutoff), startTime);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.setValueAtTime(q, startTime);
  bp.frequency.setValueAtTime(Math.max(300, startFreq), startTime);
  bp.frequency.exponentialRampToValueAtTime(Math.max(300, endFreq), startTime + duration);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, startTime);
  g.gain.linearRampToValueAtTime(Math.max(0.0002, peakGain), startTime + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  src.connect(hp);
  hp.connect(bp);
  bp.connect(g);
  g.connect(out);
  const maxOffset = Math.max(0, noiseBuffer.duration - duration - 0.05);
  src.start(startTime, Math.random() * maxOffset, duration + 0.03);
}

export function playPlasmaCrackle(
  ctx: AudioContext,
  out: AudioNode,
  noiseBuffer: AudioBuffer | null,
  startTime: number,
  intensity = 0.8,
  pitchScale = 1.0,
): void {
  if (!noiseBuffer) return;
  const count = intensity > 1.05 ? 3 : 2;
  for (let i = 0; i < count; i++) {
    const t = startTime + i * 0.011;
    const fStart = (5200 + i * 1150) * pitchScale;
    playNoise(ctx, out, noiseBuffer, 'highpass', fStart, fStart * 0.55, 2.2, t, 0.016 + i * 0.006, 0.11 * intensity, 0.001);
  }
}

export function playFmPartial(
  ctx: AudioContext,
  out: AudioNode,
  carrierHz: number,
  modHz: number,
  modDepthStart: number,
  modDepthEnd: number,
  startTime: number,
  duration: number,
  peakGain: number,
  attack = 0.0015,
): void {
  const car = ctx.createOscillator();
  const mod = ctx.createOscillator();
  const modG = ctx.createGain();
  const amp = ctx.createGain();
  car.type = 'sine';
  mod.type = 'sine';
  car.frequency.setValueAtTime(Math.max(40, carrierHz), startTime);
  mod.frequency.setValueAtTime(Math.max(40, modHz), startTime);
  modG.gain.setValueAtTime(Math.max(1, modDepthStart), startTime);
  modG.gain.exponentialRampToValueAtTime(Math.max(1, modDepthEnd), startTime + duration * 0.72);
  amp.gain.setValueAtTime(0.0001, startTime);
  amp.gain.linearRampToValueAtTime(Math.max(0.0002, peakGain), startTime + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  mod.connect(modG);
  modG.connect(car.frequency);
  car.connect(amp);
  amp.connect(out);
  car.start(startTime);
  mod.start(startTime);
  car.stop(startTime + duration + 0.02);
  mod.stop(startTime + duration + 0.02);
}

export function playSubPunch(
  ctx: AudioContext,
  out: AudioNode,
  startFreq: number,
  endFreq: number,
  startTime: number,
  duration: number,
  peakGain: number,
): void {
  playTone(ctx, out, 'sine', startFreq, endFreq, startTime, duration, peakGain, 0.0018);
}

export function playArpeggio(
  ctx: AudioContext,
  out: AudioNode,
  notes: readonly number[],
  startTime: number,
  stepSec: number,
  durSec: number,
  gain: number,
  wave: OscillatorType = 'triangle',
): void {
  for (let i = 0; i < notes.length; i++) {
    playTone(ctx, out, wave, notes[i], notes[i], startTime + i * stepSec, durSec, gain, 0.0025);
  }
}

export function createWhiteNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const len = Math.max(128, Math.floor(ctx.sampleRate * durationSec));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

export function createSeamlessAmbientNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const len = Math.max(256, Math.floor(ctx.sampleRate * durationSec));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + w * 0.029;
    b1 = 0.985 * b1 + w * 0.032;
    b2 = 0.95 * b2 + w * 0.048;
    const sample = (b0 + b1 + b2 + w * 0.18) * 1.4;
    data[i] = sample < -1 ? -1 : sample > 1 ? 1 : sample;
  }
  const fade = Math.min(2048, Math.floor(len * 0.06));
  for (let i = 0; i < fade; i++) {
    const k = i / fade;
    data[len - fade + i] = data[len - fade + i] * (1 - k) + data[i] * k;
  }
  return buf;
}
