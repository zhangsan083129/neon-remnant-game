import { DEFLECT_CAPACITOR_CONFIG, PALETTE } from '../core/Config';
import {
  renderChargeIaiBeam,
  renderChargeRisingColumn,
  renderDashSlash8WayBeam,
  renderDashSlashBeam,
  renderIaiBeamSlash,
  renderOverclockCombo5Beam,
} from './smears/SlashBeamSmears';
import {
  ECHO_VIOLET,
  HAMMER_GOLD,
  HAMMER_ORANGE,
  SILVER_CYAN,
  SLATE_DEPLETED_CORE,
  SLATE_DEPLETED_MID,
  SLATE_DEPLETED_OUTER,
  fillDiamondCut,
  fillStarCross,
  fillTaperedCrescent,
  type SlashArc,
  type SlashCut,
} from './smears/SlashSmearPrimitives';
import {
  renderChargeMeteorSlash,
  renderHalfMoonCleave,
  renderHammerAirSpinRing,
  renderSpin360RingSlash,
  renderXCrossSlash,
} from './smears/SlashSpecialSmears';

export { fillStarCross } from './smears/SlashSmearPrimitives';
export type { SlashArc, SlashCut } from './smears/SlashSmearPrimitives';

export function renderSlashes(
  ctx: CanvasRenderingContext2D,
  slashes: readonly SlashArc[],
  time: number,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
): void {
  for (let i = 0; i < slashes.length; i++) {
    const s = slashes[i];
    if (!s.active) continue;
    if (s.x < minX || s.x > maxX || s.y < minY || s.y > maxY) continue;

    const ratio = Math.max(0, s.life / s.maxLife);
    const progress = 1 - ratio;

    ctx.save();
    ctx.translate(Math.round(s.x), Math.round(s.y));

    // v8.0 8-Way Dash-Slash rotates strictly in world space by `s.tangentAngle` (never horizontally flipped!)
    if (s.style === 'blade_dash_slash_8way') {
      ctx.rotate(s.tangentAngle);
      renderDashSlash8WayBeam(ctx, s, ratio, progress);
      ctx.restore();
      continue;
    }

    ctx.scale(s.facing, 1);

    if (s.style === 'blade_charge_iai') {
      renderChargeIaiBeam(ctx, s, ratio, progress);
    } else if (
      s.style === 'blade_charge_cleave' ||
      s.style === 'blade_charge_cleave_echo' ||
      s.style === 'blade_charge_cleave_lv3'
    ) {
      renderHalfMoonCleave(ctx, s, ratio, progress);
    } else if (s.style === 'blade_charge_rising') {
      renderChargeRisingColumn(ctx, s, ratio, progress);
    } else if (s.style === 'blade_charge_meteor') {
      renderChargeMeteorSlash(ctx, s, ratio, progress, time);
    } else if (s.style === 'blade_dash_slash') {
      renderDashSlashBeam(ctx, s, ratio, progress);
    } else if (s.style === 'blade_iai_lunge') {
      renderIaiBeamSlash(ctx, s, ratio, progress);
    } else if (s.style === 'blade_combo_3') {
      renderSpin360RingSlash(ctx, s, ratio, progress);
    } else if (s.style === 'blade_combo_4_a' || s.style === 'blade_combo_4_b') {
      renderXCrossSlash(ctx, s, ratio, progress);
    } else if (s.style === 'blade_combo_5') {
      renderOverclockCombo5Beam(ctx, s, ratio, progress);
    } else if (s.style === 'hammer_air_spin') {
      renderHammerAirSpinRing(ctx, s, ratio, progress, time);
    } else {
      renderCrescentSmear(ctx, s, ratio, progress);
    }

    ctx.restore();
  }
}

function renderCrescentSmear(
  ctx: CanvasRenderingContext2D,
  s: SlashArc,
  ratio: number,
  progress: number,
): void {
  const isHammer =
    s.style === 'hammer_slam' ||
    s.style === 'hammer_rising_cleave' ||
    s.style === 'hammer_morph_slam' ||
    s.style === 'hammer_charge_quake' ||
    s.style === 'hammer_air_slam';
  const isHammerRising = s.style === 'hammer_rising_cleave';
  const isHammerMorph = s.style === 'hammer_morph_slam';
  const isHammerQuake = s.style === 'hammer_charge_quake' || s.style === 'hammer_air_slam';
  const isHammerAirSlam = s.style === 'hammer_air_slam';
  const isBladeMorph = s.style === 'blade_morph_slash';
  const isBladeCombo2 = s.style === 'blade_combo_2';
  const isDownSlashAlt = s.style === 'blade_down_slash_alt';
  const isAirSlash = s.style === 'blade_air_slash' || s.style === 'blade_air_slash_alt';
  const isVerticalSlash =
    s.style === 'blade_up_slash' ||
    s.style === 'blade_up_slash_alt' ||
    s.style === 'blade_down_slash' ||
    s.style === 'blade_down_slash_alt';

  // Snappy Katana ZERO onset & rapid crisp tail taper:
  // leading edge snaps to full arc on frames 1-2 while tail whips away sharply.
  const leadU = isHammer
    ? Math.min(1, (isHammerMorph || isHammerRising ? 0.64 : 0.55) + progress * (isHammerMorph || isHammerRising ? 2.15 : 1.65))
    : Math.min(
        1,
        (isAirSlash ? 0.62 : isVerticalSlash ? 0.68 : 0.72) +
          progress * (isAirSlash ? 2.6 : isVerticalSlash ? 2.55 : 2.35),
      );
  const tailU = isHammer
    ? progress * progress * (isHammerQuake ? 0.68 : 0.76)
    : Math.pow(progress, 1.55) * 0.9;
  if (leadU <= tailU + 0.02) return;

  const span = s.endAngle - s.startAngle;
  const curStart = s.startAngle + span * tailU;
  const curEnd = s.startAngle + span * leadU;
  const anticlockwise = curEnd < curStart;
  const baseThick = isHammer
    ? s.thickness * (0.45 + 0.55 * ratio)
    : s.thickness * (0.28 + 0.72 * Math.pow(ratio, 0.78));

  if (!isHammer) {
    // --- KATANA ZERO HIGH-CONTRAST MULTI-LAYER CHROMATIC CRESCENT ---
    // v7.0 Deflect Capacitor & 48ms Active Parry Flash visuals + v8.0 Combo Rank (B/A/S) scaling!
    const elapsed = s.maxLife - s.life;
    const isDepleted = !s.parryReady && !isBladeMorph;
    const inParryWindow = s.parryReady && elapsed <= DEFLECT_CAPACITOR_CONFIG.ACTIVE_PARRY_WINDOW_SEC;
    const parryBoost = inParryWindow
      ? Math.max(0, 1 - elapsed / DEFLECT_CAPACITOR_CONFIG.ACTIVE_PARRY_WINDOW_SEC)
      : 0;
    const rankTier = s.comboTier; // 0 = D/C, 1 = B, 2 = A, 3 = S

    // v8.0 Combo Rank B/A/S: extra wide violet-cyan chromatic edge dispersion halo!
    if (rankTier > 0 && !isDepleted) {
      const dispSignR = span >= 0 ? -1 : 1;
      const violetOffset = dispSignR * (0.09 + rankTier * 0.035);
      ctx.fillStyle = rankTier >= 3 ? PALETTE.NEON_MAGENTA : ECHO_VIOLET;
      ctx.globalAlpha = ratio * (0.34 + rankTier * 0.12);
      fillTaperedCrescent(
        ctx,
        s.radius + 5.0 + rankTier * 2.2,
        Math.max(3, baseThick * (0.68 + rankTier * 0.14)),
        curStart + violetOffset,
        curEnd + violetOffset * 0.4,
        0.68,
      );
      if (rankTier >= 2) {
        ctx.fillStyle = ECHO_VIOLET;
        ctx.globalAlpha = ratio * (0.28 + rankTier * 0.08);
        fillTaperedCrescent(
          ctx,
          s.radius - 3.2,
          Math.max(2.2, baseThick * 0.52),
          curStart - violetOffset * 0.5,
          curEnd,
          0.74,
        );
      }
    }

    // Layer 0: Subtle magenta (#FF2A85) (or molten amber on morph / violet on Combo 2 afterglow) chromatic edge dispersion
    const dispSign = span >= 0 ? -1 : 1;
    const dispShift = dispSign * (0.075 + rankTier * 0.02);
    ctx.fillStyle = isBladeMorph
      ? PALETTE.NEON_AMBER
      : isDepleted
        ? SLATE_DEPLETED_OUTER
        : isBladeCombo2
          ? ECHO_VIOLET
          : PALETTE.NEON_MAGENTA;
    ctx.globalAlpha = ratio * (isBladeMorph ? 0.68 : isDepleted ? 0.24 : isBladeCombo2 ? 0.58 : s.isCrit ? 0.52 : 0.42 + rankTier * 0.06);
    fillTaperedCrescent(
      ctx,
      s.radius + (isBladeMorph ? 5.2 : isDepleted ? 2.6 : 4.0 + rankTier * 1.2),
      Math.max(2.2, baseThick * (isBladeMorph ? 0.78 : isDepleted ? 0.48 : 0.64 + rankTier * 0.08)),
      curStart + dispShift,
      curEnd + dispShift * 0.45,
      0.72,
    );

    // v8.0 Blade Hit 2 reverse crescent afterglow inner band
    if (isBladeCombo2 && !isDepleted) {
      ctx.fillStyle = PALETTE.NEON_CYAN;
      ctx.globalAlpha = ratio * 0.45;
      fillTaperedCrescent(
        ctx,
        s.radius - 4.5,
        Math.max(2.4, baseThick * 0.52),
        curStart,
        curEnd,
        0.64,
      );
    }

    // Layer 1: Vibrant cyber-cyan (#00F0FF) generous outer bloom (duller slate when capacitor depleted)
    ctx.fillStyle = isDepleted
      ? SLATE_DEPLETED_OUTER
      : inParryWindow
        ? SILVER_CYAN
        : PALETTE.NEON_CYAN;
    ctx.globalAlpha = ratio * (isDepleted ? 0.24 : inParryWindow ? 0.52 : 0.38 + rankTier * 0.05);
    fillTaperedCrescent(
      ctx,
      s.radius + (isDepleted ? 2.0 : inParryWindow ? 4.4 : 3.4 + rankTier * 0.8),
      baseThick + (isDepleted ? 5.5 : inParryWindow ? 12 : 9.5 + rankTier * 1.8),
      curStart,
      curEnd,
      0.66,
    );

    // Layer 2: High-contrast saturated cyan mid-blade smear (metallic slate when depleted)
    ctx.fillStyle = isDepleted ? SLATE_DEPLETED_MID : s.midColor;
    ctx.globalAlpha = Math.min(1, ratio * (isDepleted ? 0.84 : 1.08));
    fillTaperedCrescent(
      ctx,
      s.radius + 0.8,
      baseThick,
      curStart,
      curEnd,
      0.74,
    );

    // v3.0 Blade Morph Slash: interwoven gold-amber twin ribbon slicing through cyan arc!
    if (isBladeMorph) {
      ctx.fillStyle = PALETTE.NEON_AMBER;
      ctx.globalAlpha = Math.min(1, ratio * 0.96);
      fillTaperedCrescent(
        ctx,
        s.radius - 3.6,
        Math.max(2.4, baseThick * 0.56),
        curStart + (curEnd - curStart) * 0.08,
        curEnd,
        0.64,
      );
      ctx.fillStyle = HAMMER_GOLD;
      ctx.globalAlpha = Math.min(1, ratio * 0.92);
      fillTaperedCrescent(
        ctx,
        s.radius + 2.0,
        Math.max(1.8, baseThick * 0.28),
        curStart + (curEnd - curStart) * 0.24,
        curEnd,
        0.8,
      );
    }

    // v3.0 Blade Down Slash Alt: twin-cross inverted secondary crescent beneath boots!
    if (isDownSlashAlt) {
      ctx.fillStyle = isDepleted ? SLATE_DEPLETED_MID : PALETTE.NEON_CYAN;
      ctx.globalAlpha = ratio * (isDepleted ? 0.52 : 0.68);
      fillTaperedCrescent(
        ctx,
        s.radius - 5.5,
        Math.max(2.2, baseThick * 0.52),
        curEnd,
        curStart + (curEnd - curStart) * 0.14,
        0.7,
      );
      ctx.fillStyle = isDepleted ? SLATE_DEPLETED_CORE : PALETTE.WHITE;
      ctx.globalAlpha = ratio * (isDepleted ? 0.68 : 0.85);
      fillTaperedCrescent(
        ctx,
        s.radius - 4.5,
        Math.max(1.2, baseThick * 0.22),
        curEnd,
        curStart + (curEnd - curStart) * 0.26,
        0.76,
      );
    }

    // Optional hot amber-gold crest flash on critical swings
    if (s.isCrit && !isBladeMorph && ratio > 0.25) {
      ctx.fillStyle = PALETTE.NEON_AMBER;
      ctx.globalAlpha = (ratio - 0.25) * 0.88;
      fillTaperedCrescent(
        ctx,
        s.radius + 1.8,
        Math.max(1.8, baseThick * 0.34),
        curStart + (curEnd - curStart) * 0.2,
        curEnd,
        0.78,
      );
    }

    // Layer 3: Blazing pure-white (#FFFFFF) razor edge core along outer cutting rim
    // (metallic cool-silver when deflect capacitor is depleted)
    ctx.fillStyle = isDepleted ? SLATE_DEPLETED_CORE : PALETTE.WHITE;
    ctx.globalAlpha = Math.min(1, ratio * (isDepleted ? 0.96 : 1.45));
    fillTaperedCrescent(
      ctx,
      s.radius + 2.6,
      Math.max(1.8, baseThick * (isDepleted ? 0.28 : 0.36)),
      curStart + (curEnd - curStart) * 0.08,
      curEnd,
      0.82,
    );

    // v7.0 Front-48ms Active Parry Flash: brilliant silver-cyan high-luminance deflect flash along leading edge!
    if (inParryWindow) {
      ctx.fillStyle = SILVER_CYAN;
      ctx.globalAlpha = Math.min(1, 0.78 + parryBoost * 0.22);
      fillTaperedCrescent(
        ctx,
        s.radius + 4.2,
        Math.max(2.6, baseThick * 0.42),
        curStart + (curEnd - curStart) * 0.32,
        curEnd,
        0.88,
      );

      ctx.strokeStyle = PALETTE.WHITE;
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.arc(
        0,
        0,
        s.radius + 5.0,
        curStart + (curEnd - curStart) * 0.4,
        curEnd,
        anticlockwise,
      );
      ctx.stroke();
    }

    // Layer 4: Razor-sharp leading outer filament + trailing motion speed streaks
    ctx.strokeStyle = isDepleted ? SLATE_DEPLETED_CORE : PALETTE.WHITE;
    ctx.globalAlpha = Math.min(1, ratio * (isDepleted ? 0.78 : 1.2));
    ctx.lineWidth = Math.max(1, (isDepleted ? 1.15 : 1.5) * ratio);
    ctx.beginPath();
    ctx.arc(
      0,
      0,
      s.radius + 3.6,
      curStart + (curEnd - curStart) * 0.16,
      curEnd,
      anticlockwise,
    );
    ctx.stroke();

    ctx.strokeStyle = isBladeMorph
      ? PALETTE.NEON_AMBER
      : isDepleted
        ? SLATE_DEPLETED_MID
        : PALETTE.NEON_CYAN;
    ctx.globalAlpha = ratio * (isDepleted ? 0.56 : 0.82);
    ctx.lineWidth = isBladeMorph ? 1.4 : 1;
    ctx.beginPath();
    ctx.arc(
      0,
      0,
      Math.max(4, s.radius - baseThick * 0.62),
      curStart,
      curEnd - (curEnd - curStart) * 0.1,
      anticlockwise,
    );
    ctx.stroke();

    if (!isDepleted) {
      ctx.strokeStyle = isBladeMorph ? PALETTE.NEON_CYAN : PALETTE.NEON_MAGENTA;
      ctx.globalAlpha = ratio * 0.54;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(
        0,
        0,
        Math.max(3, s.radius - baseThick * 0.88),
        curStart + dispShift * 0.6,
        curEnd - (curEnd - curStart) * 0.22,
        anticlockwise,
      );
      ctx.stroke();
    }

    // Layer 5: Instantaneous razor tip flash cross on fresh onset frames (silver-cyan boosted during 48ms parry window)
    if (ratio > 0.52) {
      const flash = (ratio - 0.52) / 0.48;
      const tipR = s.radius + 2.5;
      const tx = Math.cos(curEnd) * tipR;
      const ty = Math.sin(curEnd) * tipR;
      const arm =
        (isBladeMorph ? 12.5 : isAirSlash ? 10 : isDepleted ? 6.5 : 8.5) *
        flash *
        (inParryWindow ? 1.28 : 1);
      if (isBladeMorph) {
        ctx.fillStyle = PALETTE.NEON_AMBER;
        ctx.globalAlpha = Math.min(1, flash * 0.85);
        fillStarCross(ctx, tx, ty, arm * 1.15, arm * 0.9, 2.2 * flash);
      } else if (inParryWindow) {
        ctx.fillStyle = SILVER_CYAN;
        ctx.globalAlpha = Math.min(1, flash * 0.95);
        fillStarCross(ctx, tx, ty, arm * 1.24, arm * 0.96, 2.3 * flash);
      }
      ctx.fillStyle = isDepleted ? SLATE_DEPLETED_CORE : PALETTE.WHITE;
      ctx.globalAlpha = Math.min(1, flash * (isDepleted ? 0.78 : 1.15));
      fillStarCross(ctx, tx, ty, arm, arm * 0.75, 1.6 * flash);
    }
    return;
  }

  // --- RAIL HAMMER HEAVY / MORPH / OVERCHARGED QUAKE SLAM FAN ---
  // Optional magenta magnetic overdrive bloom for hammer_charge_quake
  if (isHammerQuake) {
    ctx.fillStyle = PALETTE.NEON_MAGENTA;
    ctx.globalAlpha = ratio * 0.46;
    fillTaperedCrescent(
      ctx,
      s.radius + 7.5,
      baseThick + 16,
      curStart - 0.08,
      curEnd + 0.05,
      0.64,
    );
  }

  // Layer 1: Wide translucent outer orange-amber bloom crescent
  ctx.fillStyle = isHammerQuake ? HAMMER_ORANGE : s.color;
  ctx.globalAlpha = ratio * (isHammerQuake ? 0.48 : 0.34);
  fillTaperedCrescent(
    ctx,
    s.radius + 3.5,
    baseThick + (isHammerQuake ? 13 : 10),
    curStart,
    curEnd,
    0.68,
  );

  // Layer 2: Saturated mid-body smear crescent
  ctx.fillStyle = s.midColor;
  ctx.globalAlpha = Math.min(1, ratio * (isHammerQuake ? 1.05 : 0.94));
  fillTaperedCrescent(ctx, s.radius, baseThick, curStart, curEnd, 0.72);

  // Extra hot-gold mid edge for Rail Hammer heavy fan
  ctx.fillStyle = HAMMER_GOLD;
  ctx.globalAlpha = ratio * (isHammerQuake ? 0.96 : 0.85);
  fillTaperedCrescent(
    ctx,
    s.radius + 1.5,
    Math.max(2.5, baseThick * (isHammerQuake ? 0.58 : 0.48)),
    curStart + (curEnd - curStart) * 0.14,
    curEnd,
    0.78,
  );

  // v3.0 Hammer Morph Slam / v8.0 Air Slam / Rising Cleave extra chromatic ribbons
  if (isHammerMorph || isHammerAirSlam) {
    ctx.fillStyle = PALETTE.NEON_CYAN;
    ctx.globalAlpha = ratio * (isHammerAirSlam ? 0.92 : 0.82);
    fillTaperedCrescent(
      ctx,
      s.radius + (isHammerAirSlam ? 6.0 : 4.4),
      Math.max(2.4, baseThick * (isHammerAirSlam ? 0.36 : 0.3)),
      curStart + (curEnd - curStart) * 0.1,
      curEnd,
      0.74,
    );
  } else if (isHammerRising) {
    ctx.fillStyle = HAMMER_ORANGE;
    ctx.globalAlpha = ratio * 0.78;
    fillTaperedCrescent(
      ctx,
      s.radius - 4.2,
      Math.max(2.4, baseThick * 0.48),
      curStart,
      curEnd,
      0.66,
    );
  }

  // Layer 3: Pure-white razor inner/leading core along outer cutting edge
  ctx.fillStyle = s.coreColor;
  ctx.globalAlpha = Math.min(1, ratio * (isHammerQuake ? 1.45 : 1.25));
  fillTaperedCrescent(
    ctx,
    s.radius + 2.5,
    Math.max(1.8, baseThick * (isHammerQuake ? 0.42 : 0.28)),
    curStart + (curEnd - curStart) * 0.1,
    curEnd,
    0.8,
  );

  // Layer 4: Trailing motion speed-streak arcs
  ctx.strokeStyle = isHammerMorph ? PALETTE.NEON_CYAN : isHammerQuake ? PALETTE.NEON_MAGENTA : s.color;
  ctx.globalAlpha = ratio * 0.78;
  ctx.lineWidth = isHammerQuake ? 1.6 : 1;
  ctx.beginPath();
  ctx.arc(0, 0, s.radius - baseThick * 0.65, curStart, curEnd - (curEnd - curStart) * 0.12, anticlockwise);
  ctx.stroke();

  ctx.strokeStyle = PALETTE.WHITE;
  ctx.globalAlpha = ratio * (isHammerQuake ? 0.85 : 0.65);
  ctx.beginPath();
  ctx.arc(
    0,
    0,
    s.radius + 5,
    curStart + (curEnd - curStart) * 0.22,
    curEnd,
    anticlockwise,
  );
  ctx.stroke();

  // Heavy radial impact shock lines for hammer slam / overcharged quake
  if (ratio > 0.3) {
    const spokeCount = isHammerQuake ? 7 : 4;
    ctx.strokeStyle = isHammerQuake ? PALETTE.WHITE : isHammerMorph ? PALETTE.NEON_CYAN : HAMMER_GOLD;
    ctx.globalAlpha = Math.min(1, (ratio - 0.3) * 1.25);
    ctx.lineWidth = isHammerQuake ? 1.6 : 1.2;
    ctx.beginPath();
    for (let k = 0; k < spokeCount; k++) {
      const a = curStart + (curEnd - curStart) * (0.18 + (k / spokeCount) * 0.74);
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      ctx.moveTo(ca * (s.radius - (isHammerQuake ? 14 : 10)), sa * (s.radius - (isHammerQuake ? 14 : 10)));
      ctx.lineTo(ca * (s.radius + (isHammerQuake ? 12 : 7)), sa * (s.radius + (isHammerQuake ? 12 : 7)));
    }
    ctx.stroke();
  }
}

export function renderSlashCuts(
  ctx: CanvasRenderingContext2D,
  slashCuts: readonly SlashCut[],
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
): void {
  for (let i = 0; i < slashCuts.length; i++) {
    const c = slashCuts[i];
    if (!c.active) continue;
    if (c.x < minX || c.x > maxX || c.y < minY || c.y > maxY) continue;

    const ratio = Math.max(0, c.life / c.maxLife);
    const t = 1 - ratio;
    // Instantaneous piercing flash extension then razor-sharp contraction
    const ext = t < 0.2 ? 0.72 + (t / 0.2) * 0.4 : 1.12 - (t - 0.2) * 0.18;
    const halfLen = c.length * 0.5 * ext;
    const thickDecay = Math.pow(ratio, 1.45);
    const alpha = Math.min(1, ratio * 1.45);

    ctx.save();
    ctx.translate(Math.round(c.x), Math.round(c.y));
    ctx.rotate(c.angle);

    // 1. Outer cyan / magenta glow diamond
    ctx.fillStyle = c.color;
    ctx.globalAlpha = alpha * 0.42;
    fillDiamondCut(ctx, halfLen * 1.06, Math.max(0.8, 6.2 * thickDecay));

    // 2. Crisp mid neon highlight
    ctx.fillStyle = c.color;
    ctx.globalAlpha = alpha * 0.92;
    fillDiamondCut(ctx, halfLen, Math.max(0.6, 3.0 * thickDecay));

    // 3. Blazing pure-white core cut line
    ctx.fillStyle = PALETTE.WHITE;
    ctx.globalAlpha = Math.min(1, alpha * 1.2);
    fillDiamondCut(ctx, halfLen * 1.08, Math.max(0.5, 1.5 * thickDecay));

    // 4. Central impact star flare (perpendicular sparkle)
    if (ratio > 0.35) {
      const star = (ratio - 0.35) / 0.65;
      const flareLen = 11 * star;
      const flareW = 2.0 * star;
      ctx.fillStyle = PALETTE.WHITE;
      ctx.globalAlpha = star * 0.95;
      ctx.beginPath();
      ctx.moveTo(0, -flareLen);
      ctx.lineTo(flareW, 0);
      ctx.lineTo(0, flareLen);
      ctx.lineTo(-flareW, 0);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }
}
