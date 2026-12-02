import { DEFLECT_CAPACITOR_CONFIG, PALETTE } from '../../core/Config';
import {
  CHARGE_IAI_NEEDLE_LEN,
  CHARGE_IAI_NEEDLE_X,
  CHARGE_IAI_NEEDLE_Y,
  DASH_NEEDLE_LEN,
  DASH_NEEDLE_X,
  DASH_NEEDLE_Y,
  ECHO_VIOLET,
  IAI_NEEDLE_LEN,
  IAI_NEEDLE_X,
  IAI_NEEDLE_Y,
  SILVER_CYAN,
  SLATE_DEPLETED_CORE,
  SLATE_DEPLETED_MID,
  SLATE_DEPLETED_OUTER,
  fillHorizontalLance,
  fillStarCross,
  type SlashArc,
} from './SlashSmearPrimitives';

export function renderIaiBeamSlash(
  ctx: CanvasRenderingContext2D,
  s: SlashArc,
  ratio: number,
  progress: number,
): void {
  // Combo 3 Katana ZERO piercing horizontal cyan-white Iai lance (~112px) + subtle magenta chromatic edge
  const elapsed = s.maxLife - s.life;
  const isDepleted = !s.parryReady;
  const inParryWindow = s.parryReady && elapsed <= DEFLECT_CAPACITOR_CONFIG.ACTIVE_PARRY_WINDOW_SEC;
  const stretch = 0.88 + Math.min(1, progress * 4.2) * 0.22;
  const backX = -24 * stretch;
  const frontX = 86 * stretch;
  const coreCenterX = 24;
  const thickFactor = Math.pow(ratio, 0.92);

  // 0. Subtle magenta (#FF2A85) chromatic dispersion rail
  if (!isDepleted) {
    ctx.save();
    ctx.translate(-2.5, 1.5);
    ctx.fillStyle = PALETTE.NEON_MAGENTA;
    ctx.globalAlpha = ratio * 0.42;
    fillHorizontalLance(ctx, backX - 2, frontX + 4, coreCenterX, Math.max(1.2, 5.2 * thickFactor));
    ctx.restore();
  }

  // 1. Wide translucent cyber-cyan outer beam aura (duller metallic slate when depleted)
  ctx.fillStyle = isDepleted ? SLATE_DEPLETED_OUTER : inParryWindow ? SILVER_CYAN : PALETTE.NEON_CYAN;
  ctx.globalAlpha = ratio * (isDepleted ? 0.24 : inParryWindow ? 0.5 : 0.38);
  fillHorizontalLance(ctx, backX - 6, frontX + 8, coreCenterX, (inParryWindow ? 15 : 13) * thickFactor);

  // 2. Saturated cyan mid-beam
  ctx.fillStyle = isDepleted ? SLATE_DEPLETED_MID : s.midColor;
  ctx.globalAlpha = Math.min(1, ratio * (isDepleted ? 0.84 : 1.02));
  fillHorizontalLance(ctx, backX, frontX + 4, coreCenterX, 6.2 * thickFactor);

  // 3. Pure-white blazing piercing inner needle
  ctx.fillStyle = isDepleted ? SLATE_DEPLETED_CORE : PALETTE.WHITE;
  ctx.globalAlpha = Math.min(1, ratio * (isDepleted ? 0.98 : 1.35));
  fillHorizontalLance(ctx, backX - 4, frontX + 10, coreCenterX, Math.max(1.2, 2.8 * thickFactor));

  // 4. Crit shimmer accent edge
  if (s.isCrit && ratio > 0.35) {
    ctx.fillStyle = PALETTE.NEON_AMBER;
    ctx.globalAlpha = (ratio - 0.35) * 0.85;
    fillHorizontalLance(ctx, backX + 6, frontX, coreCenterX, 1.3);
  }

  // 5. Central iai flash starburst cross
  if (ratio > 0.22) {
    const flash = (ratio - 0.22) / 0.78;
    const vHalf = 17 * flash;
    const hHalf = 28 * flash;
    ctx.fillStyle = PALETTE.WHITE;
    ctx.globalAlpha = Math.min(1, flash * 1.15);
    ctx.beginPath();
    ctx.moveTo(coreCenterX - hHalf, 0);
    ctx.lineTo(coreCenterX, -2.6 * flash);
    ctx.lineTo(coreCenterX + hHalf, 0);
    ctx.lineTo(coreCenterX, 2.6 * flash);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(coreCenterX, -vHalf);
    ctx.lineTo(coreCenterX + 2.4 * flash, 0);
    ctx.lineTo(coreCenterX, vHalf);
    ctx.lineTo(coreCenterX - 2.4 * flash, 0);
    ctx.closePath();
    ctx.fill();
  }

  // 6. Horizontal speed needles streaking alongside the lunge beam
  ctx.lineWidth = 1;
  for (let k = 0; k < IAI_NEEDLE_Y.length; k++) {
    const shift = progress * (22 + k * 6);
    ctx.strokeStyle = k % 2 === 0 ? PALETTE.WHITE : PALETTE.NEON_CYAN;
    ctx.globalAlpha = ratio * (k % 2 === 0 ? 0.88 : 0.74);
    ctx.beginPath();
    ctx.moveTo(IAI_NEEDLE_X[k] + shift, IAI_NEEDLE_Y[k]);
    ctx.lineTo(IAI_NEEDLE_X[k] + IAI_NEEDLE_LEN[k] + shift, IAI_NEEDLE_Y[k]);
    ctx.stroke();
  }
}

export function renderDashSlashBeam(
  ctx: CanvasRenderingContext2D,
  s: SlashArc,
  ratio: number,
  progress: number,
): void {
  // v2.0 Iai Dash-Slash: dramatic ~145px piercing horizontal cyan-white laser cut line + razor streak flash
  const elapsed = s.maxLife - s.life;
  const isDepleted = !s.parryReady;
  const inParryWindow = s.parryReady && elapsed <= DEFLECT_CAPACITOR_CONFIG.ACTIVE_PARRY_WINDOW_SEC;
  const stretch = 0.9 + Math.min(1, progress * 5.2) * 0.16;
  const backX = -32 * stretch;
  const frontX = 113 * stretch; // ~145px total span!
  const coreCenterX = 36;
  const thickFactor = Math.pow(ratio, 1.12);

  // 0. Dual magenta (#FF2A85) chromatic edge dispersion rails (top/bottom split)
  if (!isDepleted) {
    ctx.fillStyle = PALETTE.NEON_MAGENTA;
    ctx.globalAlpha = ratio * 0.44;
    ctx.save();
    ctx.translate(-3, 2);
    fillHorizontalLance(ctx, backX - 4, frontX + 6, coreCenterX, Math.max(1.1, 4.8 * thickFactor));
    ctx.restore();

    ctx.save();
    ctx.translate(2, -1.8);
    ctx.globalAlpha = ratio * 0.3;
    fillHorizontalLance(ctx, backX, frontX + 2, coreCenterX, Math.max(0.9, 3.0 * thickFactor));
    ctx.restore();
  }

  // 1. Wide cyber-cyan outer laser bloom (silver-cyan in 48ms parry window, metallic slate when depleted)
  ctx.fillStyle = isDepleted ? SLATE_DEPLETED_OUTER : inParryWindow ? SILVER_CYAN : PALETTE.NEON_CYAN;
  ctx.globalAlpha = ratio * (isDepleted ? 0.24 : inParryWindow ? 0.48 : 0.36);
  fillHorizontalLance(ctx, backX - 10, frontX + 12, coreCenterX, (inParryWindow ? 16.5 : 14.5) * thickFactor);

  // 2. High-contrast saturated cyber-cyan piercing cut
  ctx.fillStyle = isDepleted ? SLATE_DEPLETED_MID : s.midColor;
  ctx.globalAlpha = Math.min(1, ratio * (isDepleted ? 0.85 : 1.06));
  fillHorizontalLance(ctx, backX - 4, frontX + 6, coreCenterX, 6.8 * thickFactor);

  // 3. Blazing pure-white razor laser core (~145px)
  ctx.fillStyle = isDepleted ? SLATE_DEPLETED_CORE : PALETTE.WHITE;
  ctx.globalAlpha = Math.min(1, ratio * (isDepleted ? 0.98 : 1.4));
  fillHorizontalLance(ctx, backX - 6, frontX + 14, coreCenterX, Math.max(1.2, 3.2 * thickFactor));

  // 4. Lingering 1px hairline laser cut across the entire ~145px trajectory
  ctx.strokeStyle = PALETTE.WHITE;
  ctx.globalAlpha = Math.min(1, ratio * 1.25);
  ctx.lineWidth = Math.max(1, 1.5 * ratio);
  ctx.beginPath();
  ctx.moveTo(backX - 10, 0);
  ctx.lineTo(frontX + 16, 0);
  ctx.stroke();

  // 5. Razor streak flash: twin sleek offset energy streaks + double 4-point starburst flares
  if (ratio > 0.25) {
    const flash = (ratio - 0.25) / 0.75;
    const spreadY = 5.5 + (1 - flash) * 5;
    ctx.strokeStyle = PALETTE.NEON_CYAN;
    ctx.globalAlpha = flash * 0.85;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(backX + 10, -spreadY);
    ctx.lineTo(frontX - 6, -spreadY * 0.35);
    ctx.moveTo(backX + 10, spreadY);
    ctx.lineTo(frontX - 6, spreadY * 0.35);
    ctx.stroke();

    // Primary blazing starburst at dash-slash focal point
    const hHalf = 40 * flash;
    const vHalf = 21 * flash;
    ctx.fillStyle = PALETTE.NEON_CYAN;
    ctx.globalAlpha = flash * 0.5;
    fillStarCross(ctx, coreCenterX, 0, hHalf * 1.08, vHalf * 1.08, 4.2 * flash);
    ctx.fillStyle = PALETTE.WHITE;
    ctx.globalAlpha = Math.min(1, flash * 1.25);
    fillStarCross(ctx, coreCenterX, 0, hHalf, vHalf, 2.5 * flash);

    // Secondary quick draw-point flash at origin
    ctx.fillStyle = PALETTE.WHITE;
    ctx.globalAlpha = flash * 0.9;
    fillStarCross(ctx, 2, 0, 16 * flash, 10 * flash, 1.8 * flash);
  }

  // 6. Supersonic cyan/white directional speed needles
  ctx.lineWidth = 1;
  for (let k = 0; k < DASH_NEEDLE_Y.length; k++) {
    const shift = progress * (34 + k * 7);
    ctx.strokeStyle = k % 3 === 0 ? PALETTE.WHITE : k % 3 === 1 ? PALETTE.NEON_CYAN : PALETTE.NEON_MAGENTA;
    ctx.globalAlpha = ratio * (k % 3 === 2 ? 0.52 : 0.88);
    ctx.beginPath();
    ctx.moveTo(DASH_NEEDLE_X[k] + shift, DASH_NEEDLE_Y[k]);
    ctx.lineTo(DASH_NEEDLE_X[k] + DASH_NEEDLE_LEN[k] + shift, DASH_NEEDLE_Y[k]);
    ctx.stroke();
  }
}

export function renderChargeIaiBeam(
  ctx: CanvasRenderingContext2D,
  s: SlashArc,
  ratio: number,
  progress: number,
): void {
  // v3.0 Massive screen-splitting cyan-white dimensional iai flash + needle streaks (~250px span!)
  const stretch = 0.88 + Math.min(1, progress * 5.6) * 0.18;
  const backX = -62 * stretch;
  const frontX = 188 * stretch;
  const coreCenterX = 56;
  const thickFactor = Math.pow(ratio, 0.95);

  // 0. Twin magenta chromatic dimensional split rails
  ctx.fillStyle = PALETTE.NEON_MAGENTA;
  ctx.globalAlpha = ratio * 0.48;
  ctx.save();
  ctx.translate(-4, 3);
  fillHorizontalLance(ctx, backX - 8, frontX + 10, coreCenterX, Math.max(1.5, 7.5 * thickFactor));
  ctx.restore();

  ctx.save();
  ctx.translate(3, -2.5);
  ctx.globalAlpha = ratio * 0.36;
  fillHorizontalLance(ctx, backX - 4, frontX + 6, coreCenterX, Math.max(1.2, 5.2 * thickFactor));
  ctx.restore();

  // 1. Massive cyber-cyan outer dimensional flash bloom
  ctx.fillStyle = PALETTE.NEON_CYAN;
  ctx.globalAlpha = ratio * 0.42;
  fillHorizontalLance(ctx, backX - 18, frontX + 20, coreCenterX, 22 * thickFactor);

  // 2. Saturated cyan mid-beam
  ctx.fillStyle = s.midColor;
  ctx.globalAlpha = Math.min(1, ratio * 1.12);
  fillHorizontalLance(ctx, backX - 8, frontX + 10, coreCenterX, 10.5 * thickFactor);

  // 3. Blinding pure-white full-span razor dimensional core
  ctx.fillStyle = PALETTE.WHITE;
  ctx.globalAlpha = Math.min(1, ratio * 1.5);
  fillHorizontalLance(ctx, backX - 12, frontX + 18, coreCenterX, Math.max(1.6, 4.8 * thickFactor));

  // 4. Razor full-span ichimonji white-cyan spatial split across entire ~310px sweep
  ctx.strokeStyle = PALETTE.NEON_CYAN;
  ctx.globalAlpha = Math.min(1, ratio * 0.95);
  ctx.lineWidth = Math.max(1.5, 4.2 * ratio);
  ctx.beginPath();
  ctx.moveTo(backX - 38, 0);
  ctx.lineTo(frontX + 44, 0);
  ctx.stroke();

  ctx.strokeStyle = PALETTE.WHITE;
  ctx.globalAlpha = Math.min(1, ratio * 1.45);
  ctx.lineWidth = Math.max(1, 2.2 * ratio);
  ctx.beginPath();
  ctx.moveTo(backX - 42, 0);
  ctx.lineTo(frontX + 48, 0);
  ctx.stroke();

  // 5. Dual massive 4-point dimensional starbursts & crisscrossing spatial fractures
  if (ratio > 0.2) {
    const flash = (ratio - 0.2) / 0.8;
    ctx.fillStyle = PALETTE.NEON_CYAN;
    ctx.globalAlpha = flash * 0.58;
    fillStarCross(ctx, coreCenterX, 0, 68 * flash, 32 * flash, 5.4 * flash);
    ctx.fillStyle = PALETTE.WHITE;
    ctx.globalAlpha = Math.min(1, flash * 1.35);
    fillStarCross(ctx, coreCenterX, 0, 58 * flash, 26 * flash, 3.2 * flash);
    // Secondary origin draw starburst & leading ichimonji tip glint
    fillStarCross(ctx, 2, 0, 28 * flash, 16 * flash, 2.4 * flash);
    fillStarCross(ctx, frontX * 0.88, 0, 34 * flash, 12 * flash, 2.0 * flash);

    // Crisscrossing dimensional shear hairlines
    ctx.strokeStyle = PALETTE.WHITE;
    ctx.globalAlpha = flash * 0.82;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(18, -16 * flash);
    ctx.lineTo(74, 15 * flash);
    ctx.moveTo(96, -18 * flash);
    ctx.lineTo(142, 16 * flash);
    ctx.moveTo(42, 14 * flash);
    ctx.lineTo(92, -16 * flash);
    ctx.stroke();
  }

  // 6. Dense multi-lane supersonic cyan/white/magenta dimensional speed needles
  ctx.lineWidth = 1.1;
  for (let k = 0; k < CHARGE_IAI_NEEDLE_Y.length; k++) {
    const shift = progress * (48 + k * 8);
    ctx.strokeStyle =
      k % 3 === 0 ? PALETTE.WHITE : k % 3 === 1 ? PALETTE.NEON_CYAN : PALETTE.NEON_MAGENTA;
    ctx.globalAlpha = ratio * (k % 3 === 2 ? 0.58 : 0.92);
    ctx.beginPath();
    ctx.moveTo(CHARGE_IAI_NEEDLE_X[k] + shift, CHARGE_IAI_NEEDLE_Y[k]);
    ctx.lineTo(CHARGE_IAI_NEEDLE_X[k] + CHARGE_IAI_NEEDLE_LEN[k] + shift, CHARGE_IAI_NEEDLE_Y[k]);
    ctx.stroke();
  }
}

export function renderChargeRisingColumn(
  ctx: CanvasRenderingContext2D,
  _s: SlashArc,
  ratio: number,
  progress: number,
): void {
  // v3.0 Tall vertical twin-helix spiraling cyan-white rising dragon slash column!
  const rise = Math.min(1, 0.35 + progress * 3.4);
  const baseY = 16;
  const topY = baseY - 122 * rise;
  const colH = baseY - topY;
  const widthScale = Math.pow(ratio, 0.72);
  const phase = progress * 12.5;

  // 1. Soft vertical outer cyber-cyan dragon bloom column
  ctx.fillStyle = PALETTE.NEON_CYAN;
  ctx.globalAlpha = ratio * 0.28;
  ctx.beginPath();
  ctx.moveTo(-18 * widthScale, baseY);
  ctx.lineTo(-10 * widthScale, topY);
  ctx.lineTo(10 * widthScale, topY);
  ctx.lineTo(18 * widthScale, baseY);
  ctx.closePath();
  ctx.fill();

  // 2. Central blistering white-cyan dragon lance spire
  ctx.fillStyle = PALETTE.NEON_CYAN;
  ctx.globalAlpha = Math.min(1, ratio * 0.92);
  ctx.beginPath();
  ctx.moveTo(0, topY - 10);
  ctx.lineTo(7.5 * widthScale, baseY - colH * 0.38);
  ctx.lineTo(0, baseY + 4);
  ctx.lineTo(-7.5 * widthScale, baseY - colH * 0.38);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = PALETTE.WHITE;
  ctx.globalAlpha = Math.min(1, ratio * 1.35);
  ctx.beginPath();
  ctx.moveTo(0, topY - 14);
  ctx.lineTo(3.4 * widthScale, baseY - colH * 0.42);
  ctx.lineTo(0, baseY + 2);
  ctx.lineTo(-3.4 * widthScale, baseY - colH * 0.42);
  ctx.closePath();
  ctx.fill();

  // 3. Twin counter-phased sinusoidal helix plasma ribbons spiraling upward!
  const steps = 18;
  const helixAmp = 22 * (0.45 + 0.55 * widthScale);
  for (let strand = 0; strand < 2; strand++) {
    const strandPhase = phase + strand * Math.PI;
    // Outer cyan/magenta helix glow
    ctx.strokeStyle = strand === 0 ? PALETTE.NEON_CYAN : PALETTE.NEON_MAGENTA;
    ctx.globalAlpha = ratio * (strand === 0 ? 0.85 : 0.62);
    ctx.lineWidth = (strand === 0 ? 5.2 : 3.6) * widthScale;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const y = baseY - u * colH;
      const taper = Math.sin(u * Math.PI * 0.88 + 0.18);
      const x = Math.sin(u * Math.PI * 3.4 - strandPhase) * helixAmp * taper;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Blazing white inner plasma filament along each helix strand
    ctx.strokeStyle = PALETTE.WHITE;
    ctx.globalAlpha = Math.min(1, ratio * 1.25);
    ctx.lineWidth = Math.max(1, 1.8 * widthScale);
    ctx.stroke();
  }

  // 4. Ascending elliptical dragon vortex rings racing up the column
  for (let r = 0; r < 3; r++) {
    const u = (progress * 1.5 + r * 0.32) % 1;
    const ry = baseY - u * colH;
    const rx = (24 - u * 10) * widthScale;
    ctx.strokeStyle = r % 2 === 0 ? PALETTE.NEON_CYAN : PALETTE.WHITE;
    ctx.globalAlpha = ratio * (1 - u * 0.55) * 0.82;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, ry, Math.max(2, rx), Math.max(1.5, rx * 0.28), 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 5. Radiant rising-dragon summit starburst flare
  if (ratio > 0.25) {
    const flash = (ratio - 0.25) / 0.75;
    ctx.fillStyle = PALETTE.NEON_CYAN;
    ctx.globalAlpha = flash * 0.6;
    fillStarCross(ctx, 0, topY, 26 * flash, 32 * flash, 3.6 * flash);
    ctx.fillStyle = PALETTE.WHITE;
    ctx.globalAlpha = Math.min(1, flash * 1.25);
    fillStarCross(ctx, 0, topY, 20 * flash, 26 * flash, 2.0 * flash);
  }
}

/**
 * v8.0 Blade Hit 5 (`blade_combo_5` — 终式·超频断空绝闪):
 * Blinding overclocked piercing light needle with violet-cyan-amber dispersion & starburst!
 */
export function renderOverclockCombo5Beam(
  ctx: CanvasRenderingContext2D,
  s: SlashArc,
  ratio: number,
  progress: number,
): void {
  const rankTier = s.comboTier;
  const stretch = 0.88 + Math.min(1, progress * 5.2) * 0.22;
  const backX = -34 * stretch;
  const frontX = (128 + rankTier * 12) * stretch;
  const coreCenterX = 40;
  const thickFactor = Math.pow(ratio, 0.95);

  // 0. Twin violet & magenta chromatic overclock rails
  ctx.save();
  ctx.translate(-3, 2.4);
  ctx.fillStyle = ECHO_VIOLET;
  ctx.globalAlpha = ratio * (0.52 + rankTier * 0.08);
  fillHorizontalLance(ctx, backX - 6, frontX + 8, coreCenterX, Math.max(1.4, 7.2 * thickFactor));
  ctx.restore();

  ctx.save();
  ctx.translate(2, -2.0);
  ctx.fillStyle = PALETTE.NEON_MAGENTA;
  ctx.globalAlpha = ratio * 0.42;
  fillHorizontalLance(ctx, backX - 2, frontX + 4, coreCenterX, Math.max(1.1, 4.8 * thickFactor));
  ctx.restore();

  // 1. Wide luminous cyber-cyan outer beam aura
  ctx.fillStyle = PALETTE.NEON_CYAN;
  ctx.globalAlpha = ratio * 0.46;
  fillHorizontalLance(ctx, backX - 12, frontX + 14, coreCenterX, 17.5 * thickFactor);

  // 2. Saturated cyan mid-beam
  ctx.fillStyle = s.midColor;
  ctx.globalAlpha = Math.min(1, ratio * 1.12);
  fillHorizontalLance(ctx, backX - 4, frontX + 8, coreCenterX, 8.2 * thickFactor);

  // 3. Blinding pure-white piercing light needle extending across entire thrust!
  ctx.fillStyle = PALETTE.WHITE;
  ctx.globalAlpha = Math.min(1, ratio * 1.48);
  fillHorizontalLance(ctx, backX - 10, frontX + 20, coreCenterX, Math.max(1.4, 3.6 * thickFactor));

  ctx.strokeStyle = PALETTE.WHITE;
  ctx.globalAlpha = Math.min(1, ratio * 1.35);
  ctx.lineWidth = Math.max(1, 1.8 * ratio);
  ctx.beginPath();
  ctx.moveTo(backX - 24, 0);
  ctx.lineTo(frontX + 28, 0);
  ctx.stroke();

  // 4. Overclock golden crit shimmer + twin starburst flares
  if (ratio > 0.22) {
    const flash = (ratio - 0.22) / 0.78;
    ctx.fillStyle = PALETTE.NEON_AMBER;
    ctx.globalAlpha = flash * 0.85;
    fillHorizontalLance(ctx, backX + 8, frontX + 6, coreCenterX, 1.6);

    ctx.fillStyle = PALETTE.NEON_CYAN;
    ctx.globalAlpha = flash * 0.6;
    fillStarCross(ctx, coreCenterX, 0, 52 * flash, 26 * flash, 4.4 * flash);
    ctx.fillStyle = PALETTE.WHITE;
    ctx.globalAlpha = Math.min(1, flash * 1.3);
    fillStarCross(ctx, coreCenterX, 0, 42 * flash, 20 * flash, 2.6 * flash);
    fillStarCross(ctx, 4, 0, 22 * flash, 14 * flash, 2.0 * flash);
  }

  // 5. High-speed overclock needles
  ctx.lineWidth = 1;
  for (let k = 0; k < DASH_NEEDLE_Y.length; k++) {
    const shift = progress * (38 + k * 8);
    ctx.strokeStyle =
      k % 3 === 0 ? PALETTE.WHITE : k % 3 === 1 ? PALETTE.NEON_CYAN : ECHO_VIOLET;
    ctx.globalAlpha = ratio * 0.85;
    ctx.beginPath();
    ctx.moveTo(DASH_NEEDLE_X[k] + shift, DASH_NEEDLE_Y[k]);
    ctx.lineTo(DASH_NEEDLE_X[k] + DASH_NEEDLE_LEN[k] + shift, DASH_NEEDLE_Y[k]);
    ctx.stroke();
  }
}

/**
 * v8.0 8-Way Dash-Slash (`blade_dash_slash_8way`):
 * Strictly rotated in world space by `s.tangentAngle` (`dashSlashAngle`)!
 * Renders a piercing cyan-violet-white directional stream needle + slipstream darts along exact thrust vector.
 */
export function renderDashSlash8WayBeam(
  ctx: CanvasRenderingContext2D,
  s: SlashArc,
  ratio: number,
  progress: number,
): void {
  const elapsed = s.maxLife - s.life;
  const isDepleted = !s.parryReady;
  const inParryWindow = s.parryReady && elapsed <= DEFLECT_CAPACITOR_CONFIG.ACTIVE_PARRY_WINDOW_SEC;
  const rankTier = s.comboTier;
  const stretch = 0.9 + Math.min(1, progress * 5.2) * 0.18;
  const backX = -34 * stretch;
  const frontX = (118 + rankTier * 10) * stretch;
  const coreCenterX = 36;
  const thickFactor = Math.pow(ratio, 1.08);

  // 0. Twin violet & magenta chromatic slipstream rails
  if (!isDepleted) {
    ctx.save();
    ctx.translate(-3, 2.2);
    ctx.fillStyle = ECHO_VIOLET;
    ctx.globalAlpha = ratio * (0.48 + rankTier * 0.08);
    fillHorizontalLance(ctx, backX - 4, frontX + 6, coreCenterX, Math.max(1.2, 5.4 * thickFactor));
    ctx.restore();

    ctx.save();
    ctx.translate(2, -2.0);
    ctx.fillStyle = PALETTE.NEON_MAGENTA;
    ctx.globalAlpha = ratio * 0.34;
    fillHorizontalLance(ctx, backX, frontX + 4, coreCenterX, Math.max(1.0, 3.4 * thickFactor));
    ctx.restore();
  }

  // 1. Outer electric cyan bloom
  ctx.fillStyle = isDepleted ? SLATE_DEPLETED_OUTER : inParryWindow ? SILVER_CYAN : PALETTE.NEON_CYAN;
  ctx.globalAlpha = ratio * (isDepleted ? 0.24 : inParryWindow ? 0.52 : 0.4);
  fillHorizontalLance(ctx, backX - 10, frontX + 12, coreCenterX, (inParryWindow ? 17 : 15) * thickFactor);

  // 2. Saturated cyan piercing stream
  ctx.fillStyle = isDepleted ? SLATE_DEPLETED_MID : s.midColor;
  ctx.globalAlpha = Math.min(1, ratio * (isDepleted ? 0.85 : 1.08));
  fillHorizontalLance(ctx, backX - 4, frontX + 6, coreCenterX, 7.2 * thickFactor);

  // 3. Blazing pure-white directional laser needle
  ctx.fillStyle = isDepleted ? SLATE_DEPLETED_CORE : PALETTE.WHITE;
  ctx.globalAlpha = Math.min(1, ratio * (isDepleted ? 0.98 : 1.42));
  fillHorizontalLance(ctx, backX - 8, frontX + 16, coreCenterX, Math.max(1.2, 3.4 * thickFactor));

  ctx.strokeStyle = PALETTE.WHITE;
  ctx.globalAlpha = Math.min(1, ratio * 1.28);
  ctx.lineWidth = Math.max(1, 1.6 * ratio);
  ctx.beginPath();
  ctx.moveTo(backX - 14, 0);
  ctx.lineTo(frontX + 20, 0);
  ctx.stroke();

  // 4. Focal starburst & directional stream needles
  if (ratio > 0.25) {
    const flash = (ratio - 0.25) / 0.75;
    ctx.fillStyle = PALETTE.NEON_CYAN;
    ctx.globalAlpha = flash * 0.54;
    fillStarCross(ctx, coreCenterX, 0, 42 * flash, 20 * flash, 4.0 * flash);
    ctx.fillStyle = PALETTE.WHITE;
    ctx.globalAlpha = Math.min(1, flash * 1.25);
    fillStarCross(ctx, coreCenterX, 0, 34 * flash, 16 * flash, 2.4 * flash);
  }

  ctx.lineWidth = 1;
  for (let k = 0; k < DASH_NEEDLE_Y.length; k++) {
    const shift = progress * (34 + k * 7);
    ctx.strokeStyle = k % 3 === 0 ? PALETTE.WHITE : k % 3 === 1 ? PALETTE.NEON_CYAN : ECHO_VIOLET;
    ctx.globalAlpha = ratio * 0.84;
    ctx.beginPath();
    ctx.moveTo(DASH_NEEDLE_X[k] + shift, DASH_NEEDLE_Y[k]);
    ctx.lineTo(DASH_NEEDLE_X[k] + DASH_NEEDLE_LEN[k] + shift, DASH_NEEDLE_Y[k]);
    ctx.stroke();
  }
}
