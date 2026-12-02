import {
  PALETTE,
} from '../core/Config';
import type {
  PlayerPoseKey,
  PlayerSnapshot,
} from '../types/game';

export function renderPlayerWeaponExtensions(
  ctx: CanvasRenderingContext2D,
  snap: PlayerSnapshot,
  pose: PlayerPoseKey,
  frameIdx: number,
  time: number,
  baseAlpha: number,
  isDead: boolean,
  chargeFull: boolean,
  chargeLevel: number,
): void {
  // 3. Crisp weapon energy extensions & pulses calibrated to 64x48 cyber-samurai coordinates
  // v7.0 Active 48ms Parry Window silver-cyan leading flash vs depleted capacitor metallic/slate edge
  const inParryWindow =
    Boolean(snap.inParryWindow) && !isDead && snap.activeWeapon === 'neon_blade';
  const capacitorDepleted =
    snap.activeWeapon === 'neon_blade' &&
    snap.deflectCapacitor !== undefined &&
    snap.deflectCapacitor < 1;

  if (snap.hitFlashTimer <= 0) {
    const isCritStep = snap.comboStep >= 4 || snap.postDashCritReady;
    const bladeColor = (normalColor: string): string =>
      inParryWindow ? '#D6FCFF' : capacitorDepleted ? '#70849E' : normalColor;
    const bladeCore = (): string =>
      inParryWindow ? PALETTE.WHITE : capacitorDepleted ? '#B8C7DB' : PALETTE.WHITE;
    const bladeAlphaScale = capacitorDepleted && !inParryWindow ? 0.74 : 1;

    if (pose === 'blade1Active') {
      const c = bladeColor(isCritStep ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN);
      ctx.fillStyle = c;
      ctx.globalAlpha = 0.8 * bladeAlphaScale * baseAlpha;
      if (frameIdx === 0) {
        ctx.fillRect(19, -22, 12, 3);
        ctx.fillRect(24, -18, 9, 3);
        ctx.fillStyle = bladeCore();
        ctx.fillRect(21, -21, 9, 1);
      } else {
        ctx.fillRect(19, -11, 10, 3);
        ctx.fillRect(24, -7, 8, 3);
        ctx.fillStyle = bladeCore();
        ctx.fillRect(21, -10, 7, 1);
      }
    } else if (pose === 'blade2Active') {
      const c = bladeColor(isCritStep ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN);
      ctx.fillStyle = c;
      ctx.globalAlpha = 0.8 * bladeAlphaScale * baseAlpha;
      if (frameIdx === 0) {
        ctx.fillRect(18, -32, 11, 3);
        ctx.fillStyle = bladeCore();
        ctx.fillRect(20, -31, 8, 1);
      } else {
        ctx.fillRect(19, -39, 10, 3);
        ctx.fillRect(24, -44, 8, 3);
        ctx.fillStyle = bladeCore();
        ctx.fillRect(21, -39, 7, 1);
      }
    } else if (pose === 'blade3Active') {
      // 360° dual cyan-violet horizontal ring gleam
      ctx.fillStyle = bladeColor(PALETTE.NEON_CYAN);
      ctx.globalAlpha = 0.84 * bladeAlphaScale * baseAlpha;
      ctx.fillRect(-30, -18, 60, 3);
      ctx.fillStyle = PALETTE.CHARGE_ECHO_VIOLET;
      ctx.globalAlpha = 0.65 * bladeAlphaScale * baseAlpha;
      ctx.fillRect(-26, -15, 52, 2);
      ctx.fillStyle = bladeCore();
      ctx.fillRect(-24, -17, 48, 1);
    } else if (pose === 'blade4Active') {
      // X-cross twin flash slash gleam (frame 0 cyan '\', frame 1 magenta '/')
      ctx.fillStyle = frameIdx === 0 ? bladeColor(PALETTE.NEON_CYAN) : PALETTE.NEON_MAGENTA;
      ctx.globalAlpha = 0.88 * bladeAlphaScale * baseAlpha;
      if (frameIdx === 0) {
        ctx.fillRect(18, -11, 13, 3);
        ctx.fillStyle = bladeCore();
        ctx.fillRect(20, -10, 9, 1);
      } else {
        ctx.fillRect(18, -42, 13, 3);
        ctx.fillStyle = bladeCore();
        ctx.fillRect(20, -41, 9, 1);
      }
    } else if (pose === 'blade5Active') {
      // Overclocked piercing lance glow extension
      ctx.fillStyle = bladeColor(PALETTE.NEON_CYAN);
      ctx.globalAlpha = (frameIdx === 0 ? 0.94 : 0.72) * bladeAlphaScale * baseAlpha;
      ctx.fillRect(16, -21, frameIdx === 0 ? 28 : 20, 4);
      ctx.fillStyle = PALETTE.NEON_AMBER;
      ctx.globalAlpha = 0.7 * bladeAlphaScale * baseAlpha;
      ctx.fillRect(22, -22, frameIdx === 0 ? 22 : 14, 1);
      ctx.fillStyle = bladeCore();
      ctx.fillRect(18, -20, frameIdx === 0 ? 24 : 16, 2);
    } else if (pose === 'blade5Chiburi' && frameIdx === 1) {
      // Crisp Chiburi blade-flick sparkle glint
      ctx.fillStyle = PALETTE.NEON_CYAN;
      ctx.globalAlpha = 0.85 * baseAlpha;
      ctx.fillRect(22, -11, 8, 2);
      ctx.fillStyle = PALETTE.WHITE;
      ctx.fillRect(25, -13, 2, 6);
    } else if (pose === 'dashSlash') {
      const c = bladeColor(isCritStep ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN);
      ctx.fillStyle = c;
      ctx.globalAlpha = (frameIdx === 0 ? 0.9 : 0.45) * bladeAlphaScale * baseAlpha;
      ctx.fillRect(frameIdx === 0 ? 14 : 20, -22, frameIdx === 0 ? 24 : 14, 3);
      ctx.fillStyle = bladeCore();
      ctx.fillRect(frameIdx === 0 ? 18 : 22, -21, frameIdx === 0 ? 20 : 10, 1);
    } else if (pose === 'dashSlashUp') {
      ctx.fillStyle = bladeColor(PALETTE.NEON_CYAN);
      ctx.globalAlpha = (frameIdx === 0 ? 0.9 : 0.5) * bladeAlphaScale * baseAlpha;
      ctx.fillRect(0, -52, 4, frameIdx === 0 ? 16 : 10);
      ctx.fillStyle = bladeCore();
      ctx.fillRect(1, -51, 2, frameIdx === 0 ? 14 : 8);
    } else if (pose === 'dashSlashDown') {
      ctx.fillStyle = bladeColor(PALETTE.NEON_CYAN);
      ctx.globalAlpha = (frameIdx === 0 ? 0.9 : 0.5) * bladeAlphaScale * baseAlpha;
      ctx.fillRect(0, -4, 4, frameIdx === 0 ? 14 : 9);
      ctx.fillStyle = bladeCore();
      ctx.fillRect(1, -3, 2, frameIdx === 0 ? 12 : 7);
    } else if (pose === 'dashSlashDiagUp') {
      ctx.fillStyle = bladeColor(PALETTE.NEON_CYAN);
      ctx.globalAlpha = (frameIdx === 0 ? 0.9 : 0.5) * bladeAlphaScale * baseAlpha;
      ctx.fillRect(22, -48, 10, 4);
      ctx.fillStyle = bladeCore();
      ctx.fillRect(24, -47, 7, 2);
    } else if (pose === 'dashSlashDiagDown') {
      ctx.fillStyle = bladeColor(PALETTE.NEON_CYAN);
      ctx.globalAlpha = (frameIdx === 0 ? 0.9 : 0.5) * bladeAlphaScale * baseAlpha;
      ctx.fillRect(22, -5, 10, 4);
      ctx.fillStyle = bladeCore();
      ctx.fillRect(24, -4, 7, 2);
    } else if (pose === 'airSlash') {
      const c = bladeColor(isCritStep ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN);
      ctx.fillStyle = c;
      ctx.globalAlpha = 0.65 * bladeAlphaScale * baseAlpha;
      if (frameIdx === 0) {
        ctx.fillRect(16, -34, 12, 2);
        ctx.fillStyle = bladeCore();
        ctx.fillRect(18, -33, 9, 1);
      } else {
        ctx.fillRect(15, -9, 11, 2);
        ctx.fillStyle = bladeCore();
        ctx.fillRect(17, -8, 8, 1);
      }
    } else if (pose === 'airSlashAlt') {
      const c = bladeColor(isCritStep ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN);
      ctx.fillStyle = c;
      ctx.globalAlpha = 0.72 * bladeAlphaScale * baseAlpha;
      if (frameIdx === 0) {
        ctx.fillRect(16, -12, 12, 2);
        ctx.fillStyle = bladeCore();
        ctx.fillRect(18, -11, 8, 1);
      } else {
        ctx.fillRect(18, -44, 13, 3);
        ctx.fillStyle = bladeCore();
        ctx.fillRect(20, -43, 9, 1);
      }
    } else if (pose === 'bladeUpSlash') {
      const c = bladeColor(isCritStep ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN);
      ctx.fillStyle = c;
      ctx.globalAlpha = 0.8 * bladeAlphaScale * baseAlpha;
      if (frameIdx === 0) {
        ctx.fillRect(12, -47, 11, 3);
        ctx.fillStyle = bladeCore();
        ctx.fillRect(14, -46, 8, 1);
      } else {
        ctx.fillRect(-10, -47, 20, 3);
        ctx.fillStyle = bladeCore();
        ctx.fillRect(-6, -46, 12, 1);
      }
    } else if (pose === 'bladeUpSlashAlt') {
      const c = bladeColor(isCritStep ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN);
      ctx.fillStyle = c;
      ctx.globalAlpha = 0.82 * bladeAlphaScale * baseAlpha;
      if (frameIdx === 0) {
        ctx.fillRect(-22, -46, 12, 3);
        ctx.fillStyle = bladeCore();
        ctx.fillRect(-19, -45, 8, 1);
      } else {
        ctx.fillRect(-4, -47, 24, 3);
        ctx.fillStyle = bladeCore();
        ctx.fillRect(2, -46, 14, 1);
      }
    } else if (pose === 'bladeDownSlash') {
      const c = bladeColor(isCritStep ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN);
      ctx.fillStyle = c;
      ctx.globalAlpha = 0.8 * bladeAlphaScale * baseAlpha;
      if (frameIdx === 0) {
        ctx.fillRect(10, -5, 9, 3);
        ctx.fillStyle = bladeCore();
        ctx.fillRect(12, -4, 6, 1);
      } else {
        ctx.fillRect(-10, -3, 20, 3);
        ctx.fillStyle = bladeCore();
        ctx.fillRect(-6, -2, 12, 1);
      }
    } else if (pose === 'bladeDownSlashAlt') {
      const c = bladeColor(isCritStep ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN);
      ctx.fillStyle = c;
      ctx.globalAlpha = 0.82 * bladeAlphaScale * baseAlpha;
      if (frameIdx === 0) {
        ctx.fillRect(-19, -5, 10, 3);
        ctx.fillStyle = bladeCore();
        ctx.fillRect(-16, -4, 6, 1);
      } else {
        ctx.fillRect(-11, -4, 24, 3);
        ctx.fillStyle = bladeCore();
        ctx.fillRect(-6, -3, 14, 1);
      }
    } else if (pose === 'bladeMorphSlash') {
      ctx.fillStyle = bladeColor(PALETTE.NEON_CYAN);
      ctx.globalAlpha = 0.88 * bladeAlphaScale * baseAlpha;
      ctx.fillRect(14, -24, 22, 4);
      ctx.fillStyle = capacitorDepleted && !inParryWindow ? '#8E9DB3' : PALETTE.NEON_AMBER;
      ctx.fillRect(16, -20, 20, 2);
      ctx.fillStyle = bladeCore();
      ctx.fillRect(18, -23, 17, 1);
    } else if (pose === 'bladeChargeHold' || pose === 'bladeChargeRun' || pose === 'bladeChargeAir') {
      const pulse = 0.5 + 0.5 * Math.sin(time * (chargeFull ? 28 : 16));
      const glintY = pose === 'bladeChargeAir' ? -18 : -14;
      ctx.fillStyle = chargeFull
        ? chargeLevel >= 3
          ? PALETTE.SPIRE_CRIMSON
          : PALETTE.NEON_AMBER
        : bladeColor(chargeLevel === 2 ? PALETTE.CHARGE_ECHO_VIOLET : PALETTE.NEON_CYAN);
      ctx.globalAlpha = (0.45 + 0.5 * pulse) * baseAlpha;
      ctx.fillRect(-3, glintY, 9, 3);
      ctx.fillStyle = PALETTE.WHITE;
      ctx.fillRect(-1, glintY + 1, 6, 1);
    } else if (pose === 'bladeChargeCleave') {
      const cleaveCol =
        chargeLevel >= 3
          ? PALETTE.SPIRE_CRIMSON
          : chargeLevel === 2
            ? PALETTE.CHARGE_ECHO_VIOLET
            : bladeColor(PALETTE.NEON_CYAN);
      ctx.fillStyle = cleaveCol;
      ctx.globalAlpha = (frameIdx === 1 ? 0.92 : 0.7) * bladeAlphaScale * baseAlpha;
      ctx.fillRect(14, -26, frameIdx === 1 ? 26 : 18, 5);
      ctx.fillStyle = bladeCore();
      ctx.fillRect(16, -25, frameIdx === 1 ? 22 : 14, 2);
    } else if (pose === 'bladeChargeRelease') {
      ctx.fillStyle = bladeColor(PALETTE.NEON_CYAN);
      ctx.globalAlpha = (frameIdx === 0 ? 0.94 : 0.65) * bladeAlphaScale * baseAlpha;
      ctx.fillRect(12, -24, frameIdx === 0 ? 32 : 20, 5);
      ctx.fillStyle = bladeCore();
      ctx.fillRect(14, -23, frameIdx === 0 ? 28 : 16, 2);
    } else if (pose === 'bladeChargeUpRelease') {
      ctx.fillStyle = bladeColor(PALETTE.NEON_CYAN);
      ctx.globalAlpha = 0.86 * bladeAlphaScale * baseAlpha;
      ctx.fillRect(2, -54, 12, 14);
      ctx.fillStyle = bladeCore();
      ctx.fillRect(6, -53, 4, 12);
    } else if (pose === 'bladeChargeDownRelease') {
      ctx.fillStyle = bladeColor(PALETTE.NEON_CYAN);
      ctx.globalAlpha = 0.88 * bladeAlphaScale * baseAlpha;
      ctx.fillRect(-8, -4, 16, 7);
      ctx.fillStyle = bladeCore();
      ctx.fillRect(-4, -3, 8, 4);
    } else if (pose === 'sheathe' && frameIdx === 3) {
      const shimmer = 0.65 + 0.35 * Math.sin(time * 26);
      ctx.fillStyle = capacitorDepleted ? '#8295B0' : PALETTE.NEON_CYAN;
      ctx.globalAlpha = shimmer * baseAlpha;
      ctx.fillRect(-9, -13, 15, 1);
      ctx.fillRect(-2, -18, 1, 11);
      ctx.fillStyle = PALETTE.WHITE;
      ctx.fillRect(-6, -13, 9, 1);
      ctx.fillRect(-2, -16, 1, 7);
    } else if (pose === 'hammerWindup' || pose === 'hammer2Windup') {
      const chargePulse = 0.5 + 0.5 * Math.sin(time * 28);
      ctx.fillStyle = PALETTE.NEON_AMBER;
      ctx.globalAlpha = (0.3 + 0.42 * chargePulse) * baseAlpha;
      if (pose === 'hammer2Windup') {
        ctx.fillRect(10, -14, 16, 12);
        ctx.fillStyle = PALETTE.WHITE;
        ctx.fillRect(16, -10, 4, 4);
      } else {
        ctx.fillRect(-25, -44, 18, 15);
        ctx.fillStyle = PALETTE.WHITE;
        ctx.fillRect(-18, -39, 4, 5);
      }
    } else if (pose === 'hammer2Active') {
      ctx.fillStyle = '#FF6B00';
      ctx.globalAlpha = 0.85 * baseAlpha;
      if (frameIdx === 0) {
        ctx.fillRect(16, -30, 15, 14);
        ctx.fillStyle = PALETTE.WHITE;
        ctx.fillRect(20, -26, 7, 6);
      } else {
        ctx.fillRect(15, -44, 15, 14);
        ctx.fillStyle = PALETTE.WHITE;
        ctx.fillRect(19, -40, 7, 6);
      }
    } else if (pose === 'hammer2Recover') {
      const steamShift = Math.floor((time * 18) % 6);
      ctx.fillStyle = '#D4E6F8';
      ctx.globalAlpha = (frameIdx === 0 ? 0.65 : 0.4) * baseAlpha;
      ctx.fillRect(-14, -24 - steamShift, 3, 2);
      ctx.fillRect(14, -40 - steamShift, 3, 2);
    } else if (pose === 'hammerChargeHold') {
      const pulse = 0.5 + 0.5 * Math.sin(time * (chargeFull ? 30 : 18));
      ctx.fillStyle = chargeFull ? PALETTE.WHITE : PALETTE.NEON_AMBER;
      ctx.globalAlpha = (0.35 + 0.45 * pulse) * baseAlpha;
      ctx.fillRect(-24, -45, 18, 15);
      ctx.fillStyle = chargeLevel >= 3 ? PALETTE.SPIRE_CRIMSON : PALETTE.NEON_CYAN;
      ctx.globalAlpha = (0.45 + 0.35 * pulse) * baseAlpha;
      ctx.fillRect(-22, -46, 14, 2);
      ctx.fillStyle = PALETTE.WHITE;
      ctx.fillRect(-17, -40, 4, 5);
    } else if (pose === 'hammerMorphSlam') {
      ctx.fillStyle = PALETTE.NEON_AMBER;
      ctx.globalAlpha = 0.82 * baseAlpha;
      ctx.fillRect(14, -22, 16, 16);
      ctx.fillStyle = PALETTE.NEON_CYAN;
      ctx.globalAlpha = 0.72 * baseAlpha;
      ctx.fillRect(26, -20, 5, 12);
      ctx.fillStyle = PALETTE.WHITE;
      ctx.fillRect(18, -18, 8, 8);
    } else if (pose === 'hammerChargeRelease') {
      ctx.fillStyle = chargeLevel >= 3 ? PALETTE.SPIRE_CRIMSON : PALETTE.NEON_MAGENTA;
      ctx.globalAlpha = 0.72 * baseAlpha;
      ctx.fillRect(12, -26, 24, 26);
      ctx.fillStyle = PALETTE.NEON_AMBER;
      ctx.globalAlpha = 0.88 * baseAlpha;
      ctx.fillRect(15, -22, 18, 22);
      ctx.fillStyle = PALETTE.WHITE;
      ctx.fillRect(19, -18, 10, 14);
    } else if (pose === 'hammerActive') {
      ctx.fillStyle = PALETTE.NEON_AMBER;
      ctx.globalAlpha = 0.82 * baseAlpha;
      ctx.fillRect(14, -20, 16, 18);
      ctx.fillStyle = PALETTE.WHITE;
      ctx.fillRect(19, -17, 9, 12);
    } else if (pose === 'hammerRecover') {
      const coolPulse = 0.45 + 0.35 * Math.sin(time * 18);
      const rise1 = Math.floor((time * 20) % 7);
      const rise2 = Math.floor((time * 15 + 3) % 6);
      if (frameIdx === 0) {
        ctx.fillStyle = PALETTE.NEON_AMBER;
        ctx.globalAlpha = 0.32 * coolPulse * baseAlpha;
        ctx.fillRect(15, -13, 10, 9);
        ctx.globalAlpha = 0.72 * baseAlpha;
        ctx.fillRect(17, -17 - rise1, 1, 2);
        ctx.fillRect(22, -16 - rise2, 1, 2);
        ctx.fillStyle = PALETTE.WHITE;
        ctx.globalAlpha = 0.65 * coolPulse * baseAlpha;
        ctx.fillRect(20, -18 - rise2, 1, 1);
      } else {
        ctx.fillStyle = PALETTE.NEON_AMBER;
        ctx.globalAlpha = 0.22 * coolPulse * baseAlpha;
        ctx.fillRect(14, -19, 8, 7);
        ctx.globalAlpha = 0.5 * baseAlpha;
        ctx.fillRect(18, -22 - rise1, 1, 2);
        ctx.fillRect(21, -21 - rise2, 1, 1);
      }
    }

    // v7.0 Katana Active 48ms Parry Window: brilliant silver-cyan high-luminance deflect flash along leading edge!
    if (inParryWindow) {
      renderActiveParryFlash(ctx, pose, snap.attackDir, time, baseAlpha);
    }
  }
}

/**
 * v7.0 / v8.0 Renders a brilliant silver-cyan high-luminance deflect flash along the leading edge
 * of the katana arc during the front 48ms active parry window (`snap.inParryWindow === true`).
 * Executed inside the player's local facing-scaled coordinate transform (origin at feet (0, 0)).
 */
export function renderActiveParryFlash(
  ctx: CanvasRenderingContext2D,
  pose: PlayerPoseKey,
  attackDir: PlayerSnapshot['attackDir'],
  time: number,
  baseAlpha: number,
): void {
  const isUp =
    attackDir === 'up' ||
    pose === 'bladeUpSlash' ||
    pose === 'bladeUpSlashAlt' ||
    pose === 'bladeChargeUpRelease' ||
    pose === 'dashSlashUp';
  const isDown =
    attackDir === 'down' ||
    pose === 'bladeDownSlash' ||
    pose === 'bladeDownSlashAlt' ||
    pose === 'bladeChargeDownRelease' ||
    pose === 'dashSlashDown';
  const isLunge =
    pose === 'blade5Active' ||
    pose === 'dashSlash' ||
    pose === 'dashSlashDiagUp' ||
    pose === 'dashSlashDiagDown' ||
    pose === 'bladeChargeRelease';

  const pulse = 0.72 + 0.28 * Math.sin(time * 90);
  ctx.save();
  ctx.lineCap = 'round';

  if (isLunge) {
    // Forward silver-cyan deflect edge lance gleam
    ctx.fillStyle = '#8CFBFF';
    ctx.globalAlpha = 0.42 * baseAlpha;
    ctx.fillRect(10, -24, 28, 7);
    ctx.fillStyle = '#E8FFFF';
    ctx.globalAlpha = 0.94 * baseAlpha;
    ctx.fillRect(12, -22, 26, 3);
    ctx.fillStyle = PALETTE.WHITE;
    ctx.globalAlpha = baseAlpha;
    ctx.fillRect(14, -21, 24, 1);

    // Leading-edge specular cross glint ✦
    const gx = 34;
    const gy = -21;
    ctx.fillStyle = '#A8FCFF';
    ctx.globalAlpha = 0.85 * pulse * baseAlpha;
    ctx.fillRect(gx - 8, gy - 1, 16, 2);
    ctx.fillRect(gx - 1, gy - 7, 2, 14);
    ctx.fillStyle = PALETTE.WHITE;
    ctx.fillRect(gx - 5, gy, 10, 1);
    ctx.fillRect(gx, gy - 5, 1, 10);
    ctx.restore();
    return;
  }

  const arcCx = isUp ? 3 : isDown ? 3 : 8;
  const arcCy = isUp ? -26 : isDown ? -3 : -19;
  const arcR = pose === 'bladeChargeCleave' ? 28 : isUp ? 25 : isDown ? 23 : 24;
  const startA = isUp ? -2.72 : isDown ? 0.34 : pose === 'bladeChargeCleave' ? -1.52 : -1.24;
  const endA = isUp ? -0.42 : isDown ? 2.8 : pose === 'bladeChargeCleave' ? 1.52 : 1.2;

  // 1. Wide luminous silver-cyan deflect outer bloom
  ctx.strokeStyle = '#7AF8FF';
  ctx.globalAlpha = 0.45 * pulse * baseAlpha;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(arcCx, arcCy, arcR, startA, endA);
  ctx.stroke();

  // 2. High-luminance silver-cyan active deflect arc
  ctx.strokeStyle = '#E6FFFF';
  ctx.globalAlpha = 0.95 * baseAlpha;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(arcCx, arcCy, arcR + 0.8, startA + 0.08, endA - 0.08);
  ctx.stroke();

  // 3. Razor pure-white specular leading deflect rim
  ctx.strokeStyle = PALETTE.WHITE;
  ctx.globalAlpha = baseAlpha;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(arcCx, arcCy, arcR + 1.8, startA + 0.16, endA - 0.16);
  ctx.stroke();

  // 4. Crisp 4-point silver-white deflect star glint right at arc apex
  const midA = (startA + endA) * 0.5;
  const gx = Math.round(arcCx + Math.cos(midA) * (arcR + 1.5));
  const gy = Math.round(arcCy + Math.sin(midA) * (arcR + 1.5));
  ctx.fillStyle = '#9BFBFF';
  ctx.globalAlpha = 0.88 * pulse * baseAlpha;
  ctx.fillRect(gx - 6, gy - 1, 12, 2);
  ctx.fillRect(gx - 1, gy - 6, 2, 12);
  ctx.fillStyle = PALETTE.WHITE;
  ctx.fillRect(gx - 4, gy, 8, 1);
  ctx.fillRect(gx, gy - 4, 1, 8);

  ctx.restore();
}
