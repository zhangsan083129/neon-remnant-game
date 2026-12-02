import { PALETTE } from '../../core/Config';
import {
  ECHO_VIOLET,
  HAMMER_GOLD,
  HAMMER_ORANGE,
  SLATE_DEPLETED_CORE,
  SLATE_DEPLETED_MID,
  SLATE_DEPLETED_OUTER,
  fillDiamondCut,
  fillStarCross,
  fillTaperedCrescent,
  type SlashArc,
} from './SlashSmearPrimitives';

export function renderChargeMeteorSlash(
  ctx: CanvasRenderingContext2D,
  s: SlashArc,
  ratio: number,
  progress: number,
  time: number,
): void {
  // v3.0 Blazing downward meteor-thunder crescent + plunging comet wake + lightning forks!
  const widthScale = Math.pow(ratio, 0.78);

  // 1. Vertical meteor-thunder plunging comet lance above boots
  ctx.fillStyle = PALETTE.NEON_CYAN;
  ctx.globalAlpha = ratio * 0.36;
  ctx.fillRect(-10 * widthScale, -62, 20 * widthScale, 74);
  ctx.fillStyle = PALETTE.WHITE;
  ctx.globalAlpha = Math.min(1, ratio * 1.25);
  ctx.fillRect(-3 * widthScale, -56, 6 * widthScale, 68);

  // 2. Colossal blazing downward meteor-thunder inverted crescent dome
  const leadU = Math.min(1, 0.65 + progress * 2.8);
  const tailU = Math.pow(progress, 1.5) * 0.82;
  if (leadU > tailU + 0.02) {
    const span = s.endAngle - s.startAngle;
    const curStart = s.startAngle + span * tailU;
    const curEnd = s.startAngle + span * leadU;
    const thick = s.thickness * (0.35 + 0.65 * widthScale);

    // Outer amber-gold thunder corona
    ctx.fillStyle = PALETTE.NEON_AMBER;
    ctx.globalAlpha = ratio * 0.48;
    fillTaperedCrescent(ctx, s.radius + 6, thick + 10, curStart, curEnd, 0.68);

    // Vibrant electric cyan meteor dome
    ctx.fillStyle = PALETTE.NEON_CYAN;
    ctx.globalAlpha = Math.min(1, ratio * 1.1);
    fillTaperedCrescent(ctx, s.radius + 1.5, thick + 2, curStart, curEnd, 0.72);

    // Blinding white razor meteor cutting core
    ctx.fillStyle = PALETTE.WHITE;
    ctx.globalAlpha = Math.min(1, ratio * 1.45);
    fillTaperedCrescent(ctx, s.radius + 3, Math.max(2, thick * 0.42), curStart, curEnd, 0.78);
  }

  // 3. Crackling jagged thunder forks branching radially out of meteor core!
  const forkCount = 4;
  for (let f = 0; f < forkCount; f++) {
    const baseAng = 0.28 + (f / (forkCount - 1)) * (Math.PI - 0.56);
    const jitter = Math.sin(time * 55 + f * 3.7) * 0.16;
    const ang = baseAng + jitter;
    const r1 = 12;
    const r2 = s.radius * 0.68;
    const r3 = s.radius + 14;
    const perp = ang + Math.PI * 0.5;
    const kink = (f % 2 === 0 ? 1 : -1) * 7 * widthScale;

    const x1 = Math.cos(ang) * r1;
    const y1 = Math.sin(ang) * r1;
    const x2 = Math.cos(ang) * r2 + Math.cos(perp) * kink;
    const y2 = Math.sin(ang) * r2 + Math.sin(perp) * kink;
    const x3 = Math.cos(ang) * r3 - Math.cos(perp) * kink * 0.4;
    const y3 = Math.sin(ang) * r3 - Math.sin(perp) * kink * 0.4;

    ctx.strokeStyle = f % 2 === 0 ? PALETTE.NEON_CYAN : PALETTE.NEON_AMBER;
    ctx.globalAlpha = ratio * 0.85;
    ctx.lineWidth = 2.6 * widthScale;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.stroke();

    ctx.strokeStyle = PALETTE.WHITE;
    ctx.globalAlpha = Math.min(1, ratio * 1.2);
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // 4. Blazing nadir meteor impact starburst
  if (ratio > 0.25) {
    const flash = (ratio - 0.25) / 0.75;
    ctx.fillStyle = PALETTE.WHITE;
    ctx.globalAlpha = Math.min(1, flash * 1.25);
    fillStarCross(ctx, 0, s.radius * 0.72, 26 * flash, 16 * flash, 2.5 * flash);
  }
}

/**
 * v8.0 Blade Hit 3 (`blade_combo_3` — 旋身·回天残影斩):
 * High-speed 360° horizontal dual cyan-violet elliptical ring slash encircling the samurai!
 */
export function renderSpin360RingSlash(
  ctx: CanvasRenderingContext2D,
  s: SlashArc,
  ratio: number,
  progress: number,
): void {
  const isDepleted = !s.parryReady;
  const rankTier = s.comboTier;
  const rx = s.radius * (0.86 + progress * 0.26) + rankTier * 3;
  const ry = rx * 0.34;
  const spin = progress * Math.PI * 2.4;
  const thick = Math.max(1.5, s.thickness * (0.35 + 0.65 * ratio));

  // 1. Wide outer violet-cyan 360° elliptical bloom ring
  ctx.strokeStyle = isDepleted ? SLATE_DEPLETED_OUTER : ECHO_VIOLET;
  ctx.globalAlpha = ratio * (0.42 + rankTier * 0.08);
  ctx.lineWidth = thick + 8;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx + 2, ry + 1.5, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 2. Primary full 360° neon cyan horizontal blade ring
  ctx.strokeStyle = isDepleted ? SLATE_DEPLETED_MID : PALETTE.NEON_CYAN;
  ctx.globalAlpha = Math.min(1, ratio * 1.15);
  ctx.lineWidth = thick;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, spin, spin + Math.PI * 1.72);
  ctx.stroke();

  // 3. Interlocking counter-phased violet-magenta horizontal ring
  ctx.strokeStyle = isDepleted ? SLATE_DEPLETED_OUTER : ECHO_VIOLET;
  ctx.globalAlpha = Math.min(1, ratio * 0.92);
  ctx.lineWidth = Math.max(1.6, thick * 0.66);
  ctx.beginPath();
  ctx.ellipse(0, 2, rx * 0.94, ry * 0.92, 0, spin + Math.PI * 0.85, spin + Math.PI * 2.55);
  ctx.stroke();

  // 4. Blistering pure-white razor leading horizontal filament
  ctx.strokeStyle = isDepleted ? SLATE_DEPLETED_CORE : PALETTE.WHITE;
  ctx.globalAlpha = Math.min(1, ratio * 1.4);
  ctx.lineWidth = Math.max(1.2, thick * 0.32);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx + 1, ry + 0.5, 0, spin + 0.2, spin + Math.PI * 1.45);
  ctx.stroke();

  // 5. Twin orbiting blade-tip cross-stars on opposite sides of the 360° spin!
  if (ratio > 0.3) {
    const flash = (ratio - 0.3) / 0.7;
    for (let k = 0; k < 2; k++) {
      const ang = spin + k * Math.PI;
      const tx = Math.cos(ang) * rx;
      const ty = Math.sin(ang) * ry;
      ctx.fillStyle = k === 0 ? PALETTE.NEON_CYAN : ECHO_VIOLET;
      ctx.globalAlpha = flash * 0.75;
      fillStarCross(ctx, tx, ty, 15 * flash, 7 * flash, 2.2 * flash);
      ctx.fillStyle = PALETTE.WHITE;
      ctx.globalAlpha = Math.min(1, flash * 1.15);
      fillStarCross(ctx, tx, ty, 11 * flash, 5 * flash, 1.3 * flash);
    }
  }
}

/**
 * v8.0 Blade Hit 4 (`blade_combo_4_a` '\' cyan & `blade_combo_4_b` '/' magenta — 疾影·十字双闪):
 * Blazing diagonal X-cross twin flash slash marks with razor core & intersection burst!
 */
export function renderXCrossSlash(
  ctx: CanvasRenderingContext2D,
  s: SlashArc,
  ratio: number,
  progress: number,
): void {
  const isSecond = s.style === 'blade_combo_4_b';
  const isDepleted = !s.parryReady;
  const rankTier = s.comboTier;
  const ang = isSecond ? -0.76 : 0.76;
  const ext = 0.78 + Math.min(1, progress * 4.8) * 0.3;
  const halfLen = (s.radius + rankTier * 5) * ext;
  const thick = Math.max(1.4, s.thickness * Math.pow(ratio, 0.92));

  const primaryCol = isDepleted
    ? SLATE_DEPLETED_MID
    : isSecond
      ? PALETTE.NEON_MAGENTA
      : PALETTE.NEON_CYAN;
  const secondaryCol = isDepleted
    ? SLATE_DEPLETED_OUTER
    : isSecond
      ? ECHO_VIOLET
      : ECHO_VIOLET;

  ctx.save();
  ctx.rotate(ang);

  // 1. Wide diagonal outer chromatic dispersion bloom
  ctx.fillStyle = secondaryCol;
  ctx.globalAlpha = ratio * (0.44 + rankTier * 0.08);
  fillDiamondCut(ctx, halfLen * 1.12, thick * 1.05);

  // 2. Saturated neon cyan ('\') or magenta ('/') diagonal slash blade body
  ctx.fillStyle = primaryCol;
  ctx.globalAlpha = Math.min(1, ratio * 1.18);
  fillDiamondCut(ctx, halfLen * 1.04, thick * 0.56);

  // 3. Blazing pure-white razor central diamond cut
  ctx.fillStyle = isDepleted ? SLATE_DEPLETED_CORE : PALETTE.WHITE;
  ctx.globalAlpha = Math.min(1, ratio * 1.45);
  fillDiamondCut(ctx, halfLen * 1.15, Math.max(1.2, thick * 0.26));

  // 4. Crisp offset speed hairlines flanking the diagonal X stroke
  ctx.strokeStyle = primaryCol;
  ctx.globalAlpha = ratio * 0.82;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-halfLen * 0.8, -thick * 0.65);
  ctx.lineTo(halfLen * 0.85, -thick * 0.35);
  ctx.moveTo(-halfLen * 0.75, thick * 0.65);
  ctx.lineTo(halfLen * 0.8, thick * 0.35);
  ctx.stroke();

  ctx.restore();

  // 5. Dazzling X-center cross-star flare!
  if (ratio > 0.25) {
    const flash = (ratio - 0.25) / 0.75;
    ctx.fillStyle = primaryCol;
    ctx.globalAlpha = flash * 0.65;
    fillStarCross(ctx, 0, 0, 24 * flash, 24 * flash, 3.2 * flash);
    ctx.fillStyle = PALETTE.WHITE;
    ctx.globalAlpha = Math.min(1, flash * 1.25);
    fillStarCross(ctx, 0, 0, 18 * flash, 18 * flash, 1.9 * flash);
  }
}

/**
 * v8.0 Blade 180° Half-Moon Cleave (`blade_charge_cleave`, `blade_charge_cleave_echo`, `blade_charge_cleave_lv3`):
 * - Lv.1 (`blade_charge_cleave`): Huge 3-layer gradient 180° cyan-white half-moon blade curtain!
 * - Lv.2 Echo (`blade_charge_cleave_echo`): Delayed violet-cyan phantom echo crescent sweeping in reverse!
 * - Lv.3 (`blade_charge_cleave_lv3`): Colossal crimson-cyan interwoven dual full-moon curtain + dimensional cuts!
 */
export function renderHalfMoonCleave(
  ctx: CanvasRenderingContext2D,
  s: SlashArc,
  ratio: number,
  progress: number,
): void {
  const isEcho = s.style === 'blade_charge_cleave_echo';
  const isLv3 = s.style === 'blade_charge_cleave_lv3' || s.chargeLevel >= 3;
  const leadU = Math.min(1, 0.66 + progress * 2.55);
  const tailU = Math.pow(progress, 1.48) * 0.86;
  if (leadU <= tailU + 0.02) return;

  const span = s.endAngle - s.startAngle;
  const curStart = s.startAngle + span * tailU;
  const curEnd = s.startAngle + span * leadU;
  const anticlockwise = curEnd < curStart;
  const baseThick = s.thickness * (0.34 + 0.66 * Math.pow(ratio, 0.72));

  // Layer 0 (Gradient Blade Curtain Interior Veil): translucent half-moon energy sheet
  const veilOuter = isLv3
    ? PALETTE.SPIRE_CRIMSON
    : isEcho
      ? ECHO_VIOLET
      : PALETTE.NEON_CYAN;
  const veilMid = isLv3
    ? PALETTE.NEON_CYAN
    : isEcho
      ? PALETTE.NEON_CYAN
      : PALETTE.NEON_CYAN_DIM;

  ctx.fillStyle = veilOuter;
  ctx.globalAlpha = ratio * (isLv3 ? 0.24 : isEcho ? 0.22 : 0.16);
  fillTaperedCrescent(ctx, s.radius + 8, baseThick + 22, curStart, curEnd, 0.6);

  // Layer 1: Wide dramatic outer chromatic curtain (crimson at Lv.3, violet on echo, deep cyan/violet at Lv.1)
  ctx.fillStyle = isLv3 ? PALETTE.SPIRE_CRIMSON : isEcho ? ECHO_VIOLET : ECHO_VIOLET;
  ctx.globalAlpha = ratio * (isLv3 ? 0.72 : isEcho ? 0.74 : 0.44);
  fillTaperedCrescent(
    ctx,
    s.radius + 5.5,
    baseThick + (isLv3 ? 12 : 8),
    curStart,
    curEnd,
    0.66,
  );

  // Layer 2: Bold saturated primary half-moon blade curtain (cyan or violet-cyan)
  ctx.fillStyle = isEcho ? PALETTE.NEON_CYAN : veilMid === PALETTE.NEON_CYAN_DIM ? PALETTE.NEON_CYAN : s.midColor;
  ctx.globalAlpha = Math.min(1, ratio * (isEcho ? 0.96 : 1.15));
  fillTaperedCrescent(ctx, s.radius + 1.2, baseThick, curStart, curEnd, 0.72);

  // Lv.3 Interwoven Dual Full-Moon secondary counter-sweeping crimson-gold crescent!
  if (isLv3) {
    const revStart = s.endAngle - span * tailU;
    const revEnd = s.endAngle - span * leadU;
    ctx.fillStyle = PALETTE.SPIRE_CRIMSON;
    ctx.globalAlpha = Math.min(1, ratio * 0.94);
    fillTaperedCrescent(
      ctx,
      s.radius - 7.5,
      Math.max(4, baseThick * 0.64),
      revStart,
      revEnd,
      0.7,
    );
    ctx.fillStyle = PALETTE.WHITE;
    ctx.globalAlpha = Math.min(1, ratio * 1.15);
    fillTaperedCrescent(
      ctx,
      s.radius - 6.0,
      Math.max(1.8, baseThick * 0.24),
      revStart + (revEnd - revStart) * 0.12,
      revEnd,
      0.78,
    );
  }

  // Layer 3: Blinding pure-white razor outer 180° cutting core!
  ctx.fillStyle = PALETTE.WHITE;
  ctx.globalAlpha = Math.min(1, ratio * (isEcho ? 1.12 : 1.48));
  fillTaperedCrescent(
    ctx,
    s.radius + 3.4,
    Math.max(2.2, baseThick * (isLv3 ? 0.42 : 0.34)),
    curStart + (curEnd - curStart) * 0.06,
    curEnd,
    0.8,
  );

  // Layer 4: Concentric razor filament rings & radial shear strokes inside the 180° blade curtain
  ctx.strokeStyle = PALETTE.WHITE;
  ctx.globalAlpha = Math.min(1, ratio * 1.25);
  ctx.lineWidth = Math.max(1.1, (isLv3 ? 2.2 : 1.7) * ratio);
  ctx.beginPath();
  ctx.arc(0, 0, s.radius + 4.8, curStart + (curEnd - curStart) * 0.1, curEnd, anticlockwise);
  ctx.stroke();

  ctx.strokeStyle = isLv3 ? PALETTE.SPIRE_CRIMSON : ECHO_VIOLET;
  ctx.globalAlpha = ratio * 0.72;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(10, s.radius - baseThick * 0.72), curStart, curEnd, anticlockwise);
  ctx.stroke();

  // Sweeping razor tip cross-star flash!
  if (ratio > 0.32) {
    const flash = (ratio - 0.32) / 0.68;
    const tipR = s.radius + 3;
    const tx = Math.cos(curEnd) * tipR;
    const ty = Math.sin(curEnd) * tipR;
    const arm = (isLv3 ? 19 : isEcho ? 13 : 15) * flash;
    ctx.fillStyle = veilOuter;
    ctx.globalAlpha = flash * 0.8;
    fillStarCross(ctx, tx, ty, arm * 1.2, arm * 0.9, 2.8 * flash);
    ctx.fillStyle = PALETTE.WHITE;
    ctx.globalAlpha = Math.min(1, flash * 1.25);
    fillStarCross(ctx, tx, ty, arm, arm * 0.72, 1.6 * flash);
  }
}

/**
 * v8.0 Hammer Air 360° Windmill Spin (`hammer_air_spin` — 天穹回旋磁暴砸):
 * Dazzling amber-gold & cyan-lightning 360° windmill plasma ring!
 */
export function renderHammerAirSpinRing(
  ctx: CanvasRenderingContext2D,
  s: SlashArc,
  ratio: number,
  progress: number,
  time: number,
): void {
  const r = s.radius * (0.9 + progress * 0.18);
  const spin = progress * Math.PI * 3.8;
  const thick = Math.max(2, s.thickness * (0.4 + 0.6 * ratio));

  // 1. Wide scorching molten-orange outer windmill aura
  ctx.strokeStyle = HAMMER_ORANGE;
  ctx.globalAlpha = ratio * 0.42;
  ctx.lineWidth = thick + 10;
  ctx.beginPath();
  ctx.arc(0, 0, r + 2, 0, Math.PI * 2);
  ctx.stroke();

  // 2. Blazing amber-gold 360° windmill sweeping crescent blades (twin opposed 150° arcs!)
  ctx.fillStyle = PALETTE.NEON_AMBER;
  ctx.globalAlpha = Math.min(1, ratio * 1.05);
  fillTaperedCrescent(ctx, r + 2, thick, spin, spin + Math.PI * 1.25, 0.72);
  fillTaperedCrescent(ctx, r, thick * 0.8, spin + Math.PI, spin + Math.PI * 2.15, 0.72);

  // 3. Hot-gold & white leading edge cores
  ctx.fillStyle = HAMMER_GOLD;
  ctx.globalAlpha = ratio * 0.95;
  fillTaperedCrescent(ctx, r + 3.5, Math.max(2, thick * 0.48), spin + 0.2, spin + Math.PI * 1.25, 0.78);

  ctx.fillStyle = PALETTE.WHITE;
  ctx.globalAlpha = Math.min(1, ratio * 1.35);
  fillTaperedCrescent(ctx, r + 4.5, Math.max(1.4, thick * 0.24), spin + 0.45, spin + Math.PI * 1.25, 0.84);

  // 4. Crackling cyan-lightning outer 360° electric arcs!
  ctx.strokeStyle = PALETTE.NEON_CYAN;
  ctx.globalAlpha = Math.min(1, ratio * 0.95);
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  const zigSteps = 18;
  for (let k = 0; k <= zigSteps; k++) {
    const a = spin + (k / zigSteps) * Math.PI * 2;
    const jit = Math.sin(time * 68 + k * 3.7) * 4.2 * ratio;
    const pxPos = Math.cos(a) * (r + 5 + jit);
    const pyPos = Math.sin(a) * (r + 5 + jit);
    if (k === 0) ctx.moveTo(pxPos, pyPos);
    else ctx.lineTo(pxPos, pyPos);
  }
  ctx.closePath();
  ctx.stroke();

  ctx.strokeStyle = PALETTE.WHITE;
  ctx.globalAlpha = ratio * 0.8;
  ctx.lineWidth = 1;
  ctx.stroke();
}
