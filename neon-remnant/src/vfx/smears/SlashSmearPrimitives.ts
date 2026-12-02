import { PALETTE } from '../../core/Config';
import type { ChargeEvolutionLevel, Direction, SlashStyle } from '../../types/game';

export interface SlashArc {
  active: boolean;
  x: number;
  y: number;
  facing: Direction;
  style: SlashStyle;
  radius: number;
  startAngle: number;
  endAngle: number;
  thickness: number;
  color: string;
  midColor: string;
  coreColor: string;
  life: number;
  maxLife: number;
  isCrit: boolean;
  /** v7.0 Whether Deflect Capacitor had >= 1 cell when this katana swing started */
  parryReady: boolean;
  /** v8.0 World-space tangent angle (radians) for rotated 8-way dash-slash & X-cross cuts */
  tangentAngle: number;
  /** v8.0 Active combo VFX tier at swing spawn (0 = D/C, 1 = B, 2 = A, 3 = S) */
  comboTier: number;
  /** v8.0 Charge Evolution tier (1 | 2 | 3) for Half-Moon Cleave / Hammer Air Slam */
  chargeLevel: ChargeEvolutionLevel;
}

export interface SlashCut {
  active: boolean;
  x: number;
  y: number;
  angle: number;
  length: number;
  color: string;
  life: number;
  maxLife: number;
}

export const HAMMER_ORANGE = '#FF6B00';
export const HAMMER_GOLD = '#FFE066';
export const SILVER_CYAN = '#D8FCFF';
export const SLATE_DEPLETED_OUTER = '#5C708A';
export const SLATE_DEPLETED_MID = '#889BB5';
export const SLATE_DEPLETED_CORE = '#CEDBE8';
export const ECHO_VIOLET = PALETTE.CHARGE_ECHO_VIOLET;
export const CRESCENT_SAMPLES = 20;

export const IAI_NEEDLE_Y: readonly number[] = [-10, -5, 5, 10, -14, 13];
export const IAI_NEEDLE_X: readonly number[] = [-18, -6, -12, -2, 6, -16];
export const IAI_NEEDLE_LEN: readonly number[] = [42, 60, 52, 40, 34, 32];
export const DASH_NEEDLE_Y: readonly number[] = [-12, -7, -3, 3, 7, 12, -16, 15];
export const DASH_NEEDLE_X: readonly number[] = [-26, -10, 8, -16, 4, -22, 18, 12];
export const DASH_NEEDLE_LEN: readonly number[] = [56, 78, 86, 72, 82, 54, 46, 48];
export const CHARGE_IAI_NEEDLE_Y: readonly number[] = [-20, -14, -9, -4, 4, 9, 14, 20, -25, 24];
export const CHARGE_IAI_NEEDLE_X: readonly number[] = [-52, -24, 10, -34, 6, -42, 22, -18, 34, 26];
export const CHARGE_IAI_NEEDLE_LEN: readonly number[] = [96, 128, 142, 118, 136, 108, 112, 92, 84, 88];

// Module-scoped zero-GC scratch buffers for tapered crescent polygon vertex generation
const outerXs = new Float32Array(CRESCENT_SAMPLES + 1);
const outerYs = new Float32Array(CRESCENT_SAMPLES + 1);
const innerXs = new Float32Array(CRESCENT_SAMPLES + 1);
const innerYs = new Float32Array(CRESCENT_SAMPLES + 1);

export function fillTaperedCrescent(
  ctx: CanvasRenderingContext2D,
  outerRadius: number,
  maxThickness: number,
  startAngle: number,
  endAngle: number,
  peakBias: number,
): void {
  const samples = CRESCENT_SAMPLES;
  const span = endAngle - startAngle;
  for (let k = 0; k <= samples; k++) {
    const v = k / samples;
    const ang = startAngle + span * v;
    // Asymmetric sine taper: sharp pointed tail (v=0), fat near leading blade, razor tip (v=1)
    const shaped = Math.pow(v, peakBias);
    const width = maxThickness * Math.sin(shaped * Math.PI);
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    // Slight outer bulge near blade crest for dramatic sweeping energy
    const rOut = outerRadius + width * 0.16;
    const rIn = Math.max(2, rOut - width);
    outerXs[k] = ca * rOut;
    outerYs[k] = sa * rOut;
    innerXs[k] = ca * rIn;
    innerYs[k] = sa * rIn;
  }

  ctx.beginPath();
  ctx.moveTo(outerXs[0], outerYs[0]);
  for (let k = 1; k <= samples; k++) {
    ctx.lineTo(outerXs[k], outerYs[k]);
  }
  for (let k = samples; k >= 0; k--) {
    ctx.lineTo(innerXs[k], innerYs[k]);
  }
  ctx.closePath();
  ctx.fill();
}

export function fillStarCross(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  armH: number,
  armV: number,
  halfThick: number,
): void {
  // Horizontal diamond specular ray
  ctx.beginPath();
  ctx.moveTo(cx - armH, cy);
  ctx.lineTo(cx, cy - halfThick);
  ctx.lineTo(cx + armH, cy);
  ctx.lineTo(cx, cy + halfThick);
  ctx.closePath();
  ctx.fill();

  // Vertical diamond specular ray
  ctx.beginPath();
  ctx.moveTo(cx, cy - armV);
  ctx.lineTo(cx + halfThick, cy);
  ctx.lineTo(cx, cy + armV);
  ctx.lineTo(cx - halfThick, cy);
  ctx.closePath();
  ctx.fill();
}

export function fillHorizontalLance(
  ctx: CanvasRenderingContext2D,
  xLeft: number,
  xRight: number,
  xMid: number,
  halfHeight: number,
): void {
  ctx.beginPath();
  ctx.moveTo(xLeft, 0);
  ctx.lineTo(xMid, -halfHeight);
  ctx.lineTo(xRight, 0);
  ctx.lineTo(xMid, halfHeight);
  ctx.closePath();
  ctx.fill();
}

export function fillDiamondCut(
  ctx: CanvasRenderingContext2D,
  halfLen: number,
  halfThick: number,
): void {
  ctx.beginPath();
  ctx.moveTo(-halfLen, 0);
  ctx.lineTo(0, -halfThick);
  ctx.lineTo(halfLen, 0);
  ctx.lineTo(0, halfThick);
  ctx.closePath();
  ctx.fill();
}
