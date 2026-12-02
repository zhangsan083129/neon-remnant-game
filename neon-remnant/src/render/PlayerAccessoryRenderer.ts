import {
  JUICE,
  PALETTE,
} from '../core/Config';
import type {
  PlayerPoseKey,
  PlayerSnapshot,
  Vec2,
} from '../types/game';
import type {
  PlayerSpriteSet,
} from '../assets/PixelUtils';

export function resolvePlayerPose(
  playerPoses: Record<PlayerPoseKey, PlayerSpriteSet[]>,snap: PlayerSnapshot): PlayerPoseKey {
  if (snap.pose && playerPoses[snap.pose]) {
    return snap.pose;
  }

  const isHammer = snap.activeWeapon === 'rail_hammer';
  const isDrawn = !isHammer && snap.katanaStance === 'drawn';

  if (snap.isHammerAirSpinning) {
    return 'hammerAirSpin';
  }
  if (snap.isHammerAirDiving) {
    return 'hammerAirDive';
  }
  if (snap.isChiburiRecovering && !isHammer) {
    return 'blade5Chiburi';
  }
  if (snap.isSheathing && !isHammer) {
    return 'sheathe';
  }
  if (snap.isCharging) {
    if ((snap.chargeWeapon ?? snap.activeWeapon) === 'rail_hammer') {
      return 'hammerChargeHold';
    }
    if (!snap.grounded) {
      return 'bladeChargeAir';
    }
    return Math.abs(snap.vx) > 28 ? 'bladeChargeRun' : 'bladeChargeHold';
  }

  // Fallback when snap.pose is undefined — honors activeWeapon, 5-hit blade, 2-hit hammer & katanaStance cleanly
  switch (snap.animState) {
    case 'idle':
      return isHammer ? 'hammerIdle' : isDrawn ? 'idleDrawn' : 'idle';
    case 'run':
      return isHammer ? 'hammerRun' : isDrawn ? 'runDrawn' : 'run';
    case 'jump':
      if (isHammer) {
        return 'hammerJump';
      }
      return Math.abs(snap.vy) < JUICE.JUMP_APEX_VY_THRESHOLD
        ? isDrawn
          ? 'jumpApexDrawn'
          : 'jumpApex'
        : isDrawn
          ? 'jumpUpDrawn'
          : 'jumpUp';
    case 'fall':
      return isHammer ? 'hammerFall' : isDrawn ? 'fallDrawn' : 'fall';
    case 'wall_slide':
      return isHammer ? 'hammerWallSlide' : isDrawn ? 'wallSlideDrawn' : 'wallSlide';
    case 'dash':
      return isHammer ? 'hammerDash' : isDrawn ? 'dashDrawn' : 'dash';
    case 'hurt':
      return isHammer ? 'hammerHurt' : isDrawn ? 'hurtDrawn' : 'hurt';
    case 'dead':
      return 'dead';
    case 'attack_blade': {
      if (snap.attackDir === 'up') {
        return 'bladeUpSlash';
      }
      if (snap.attackDir === 'down') {
        return 'bladeDownSlash';
      }
      if (!snap.grounded) {
        return 'airSlash';
      }
      const phase =
        snap.attackPhase && snap.attackPhase !== 'none'
          ? snap.attackPhase
          : snap.animTime < 0.045
            ? 'windup'
            : snap.animTime < 0.16
              ? 'active'
              : 'recover';
      if (snap.comboStep >= 4) {
        return phase === 'windup'
          ? 'blade5Windup'
          : phase === 'active'
            ? 'blade5Active'
            : 'blade5Chiburi';
      }
      if (snap.comboStep === 3) {
        return phase === 'windup'
          ? 'blade4Windup'
          : phase === 'active'
            ? 'blade4Active'
            : 'blade4Recover';
      }
      if (snap.comboStep === 2) {
        return phase === 'windup'
          ? 'blade3Windup'
          : phase === 'active'
            ? 'blade3Active'
            : 'blade3Recover';
      }
      if (snap.comboStep === 1) {
        return phase === 'windup'
          ? 'blade2Windup'
          : phase === 'active'
            ? 'blade2Active'
            : 'blade2Recover';
      }
      return phase === 'windup'
        ? 'blade1Windup'
        : phase === 'active'
          ? 'blade1Active'
          : 'blade1Recover';
    }
    case 'attack_hammer': {
      const phase =
        snap.attackPhase && snap.attackPhase !== 'none'
          ? snap.attackPhase
          : snap.animTime < 0.165
            ? 'windup'
            : snap.animTime < 0.31
              ? 'active'
              : 'recover';
      if (snap.comboStep >= 1) {
        return phase === 'windup'
          ? 'hammer2Windup'
          : phase === 'active'
            ? 'hammer2Active'
            : 'hammer2Recover';
      }
      return phase === 'windup'
        ? 'hammerWindup'
        : phase === 'active'
          ? 'hammerActive'
          : 'hammerRecover';
    }
    default:
      return isHammer ? 'hammerIdle' : isDrawn ? 'idleDrawn' : 'idle';
  }
}

export function resolvePlayerFrameIndex(
  snap: PlayerSnapshot,
  pose: PlayerPoseKey,
  frameCount: number,
): number {
  if (frameCount <= 1) return 0;
  if (snap.poseFrame !== undefined) {
    return ((Math.floor(snap.poseFrame) % frameCount) + frameCount) % frameCount;
  }
  if (pose === 'idle' || pose === 'idleDrawn' || pose === 'hammerIdle') {
    return Math.floor(snap.animTime * 5) % frameCount;
  }
  if (pose === 'run' || pose === 'runDrawn' || pose === 'bladeChargeRun') {
    return Math.floor(snap.animTime * 12) % frameCount;
  }
  if (pose === 'hammerRun') {
    return Math.floor(snap.animTime * 10) % frameCount;
  }
  if (
    pose === 'doubleJumpFlip' ||
    pose === 'doubleJumpFlipDrawn' ||
    pose === 'hammerDoubleJumpFlip'
  ) {
    return Math.floor(snap.animTime * 15) % frameCount;
  }
  if (pose === 'hammerAirSpin') {
    return Math.floor(snap.animTime * 18) % frameCount;
  }
  if (pose === 'hammerAirDive') {
    return Math.floor(snap.animTime * 14) % frameCount;
  }
  if (
    pose === 'blade1Active' ||
    pose === 'blade2Active' ||
    pose === 'blade3Active' ||
    pose === 'blade4Active' ||
    pose === 'blade5Active' ||
    pose === 'blade5Chiburi' ||
    pose === 'bladeChargeCleave' ||
    pose === 'hammer2Active' ||
    pose === 'airSlash' ||
    pose === 'airSlashAlt' ||
    pose === 'bladeUpSlash' ||
    pose === 'bladeUpSlashAlt' ||
    pose === 'bladeDownSlash' ||
    pose === 'bladeDownSlashAlt' ||
    pose === 'bladeMorphSlash' ||
    pose === 'hammerMorphSlam' ||
    pose === 'bladeChargeRelease' ||
    pose === 'bladeChargeUpRelease' ||
    pose === 'bladeChargeDownRelease' ||
    pose === 'hammerChargeRelease'
  ) {
    const p = snap.attackPhaseProgress ?? Math.min(0.99, snap.animTime * 6.5);
    return Math.min(frameCount - 1, Math.max(0, Math.floor(p * frameCount)));
  }
  if (pose === 'bladeChargeHold' || pose === 'bladeChargeAir' || pose === 'hammerChargeHold') {
    return Math.floor(snap.animTime * (snap.chargeFull ? 14 : 8)) % frameCount;
  }
  if (
    pose === 'dashSlash' ||
    pose === 'dashSlashUp' ||
    pose === 'dashSlashDown' ||
    pose === 'dashSlashDiagUp' ||
    pose === 'dashSlashDiagDown'
  ) {
    const p = snap.attackPhaseProgress ?? Math.min(0.99, snap.animTime * 8);
    return Math.min(frameCount - 1, Math.max(0, Math.floor(p * frameCount)));
  }
  if (pose === 'hammerRecover' || pose === 'hammer2Recover') {
    const p = snap.attackPhaseProgress ?? Math.min(0.99, snap.animTime * 2.4);
    return p < 0.55 ? 0 : Math.min(frameCount - 1, 1);
  }
  if (pose === 'sheathe') {
    const p = snap.sheatheProgress ?? Math.min(0.99, snap.animTime / 0.42);
    return Math.min(frameCount - 1, Math.max(0, Math.floor(p * frameCount)));
  }
  return 0;
}

/**
 * Renders a sleek glowing cyber-cyan eye/visor light ribbon when moving or dashing.
 * Consumes world-space `snap.visorTrail` when present (auto-detecting head vs tail order),
 * and falls back to a velocity-driven optic streak when moving fast without a trail buffer.
 * Zero per-frame heap allocations.
 */
export function renderVisorRibbon(
  ctx: CanvasRenderingContext2D,
  snap: PlayerSnapshot,
  pose: PlayerPoseKey,
  centerX: number,
  feetY: number,
  time: number,
  baseAlpha: number,
): void {
  const isLow =
    pose === 'dash' ||
    pose === 'dashDrawn' ||
    pose === 'hammerDash' ||
    pose === 'dashSlash' ||
    pose === 'dashSlashDiagDown' ||
    pose === 'blade3Windup' ||
    pose === 'blade3Active' ||
    pose === 'blade4Windup' ||
    pose === 'blade4Active' ||
    pose === 'blade5Windup' ||
    pose === 'blade5Active' ||
    pose === 'bladeMorphSlash' ||
    pose === 'bladeChargeHold' ||
    pose === 'bladeChargeRelease' ||
    pose === 'hammerActive' ||
    pose === 'hammer2Windup' ||
    pose === 'hammerMorphSlam' ||
    pose === 'hammerChargeRelease' ||
    pose === 'hammerRecover';
  const isRun =
    pose === 'run' || pose === 'runDrawn' || pose === 'bladeChargeRun' || pose === 'hammerRun';
  const isHighDash =
    snap.isDashing ||
    pose === 'dash' ||
    pose === 'dashDrawn' ||
    pose === 'hammerDash' ||
    pose === 'dashSlash' ||
    pose === 'dashSlashUp' ||
    pose === 'dashSlashDown' ||
    pose === 'dashSlashDiagUp' ||
    pose === 'dashSlashDiagDown' ||
    pose === 'blade3Active' ||
    pose === 'blade4Active' ||
    pose === 'blade5Active' ||
    pose === 'bladeMorphSlash' ||
    pose === 'bladeChargeCleave' ||
    pose === 'bladeChargeRelease' ||
    pose === 'bladeChargeUpRelease' ||
    pose === 'bladeChargeDownRelease' ||
    pose === 'hammerAirSpin' ||
    pose === 'hammerAirDive';
  const isHurt = pose === 'hurt' || pose === 'hurtDrawn' || pose === 'hammerHurt';
  const visorColor = isHurt ? PALETTE.NEON_MAGENTA : PALETTE.NEON_CYAN;

  // Approximate current world-space visor slit coordinate for order detection & fallback
  const curVisorX = centerX + snap.facing * (isLow ? 8 : isRun ? 6 : 4);
  const curVisorY =
    feetY -
    (pose === 'bladeDownSlash' || pose === 'bladeDownSlashAlt' || pose === 'bladeChargeDownRelease'
      ? 28
      : isLow
        ? 20
        : isRun
          ? 25
          : 27);

  const trail = snap.visorTrail;
  if (trail && trail.length >= 2) {
    // Measure path span so idle stationary stacks never paint a muddy blob
    let totalSpan = 0;
    for (let i = 1; i < trail.length; i++) {
      totalSpan += Math.hypot(trail[i].x - trail[i - 1].x, trail[i].y - trail[i - 1].y);
    }
    if (totalSpan < 2.2 && !isHighDash) return;

    // Auto-detect whether index 0 or index last is the visor eye (head)
    const first = trail[0];
    const last = trail[trail.length - 1];
    const dFirst = (first.x - curVisorX) ** 2 + (first.y - curVisorY) ** 2;
    const dLast = (last.x - curVisorX) ** 2 + (last.y - curVisorY) ** 2;
    const headAtZero = dFirst <= dLast;
    const segCount = trail.length - 1;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Draw from tail -> head so bright visor head layers cleanly on top
    for (let s = 0; s < segCount; s++) {
      // t = 0 at fading tail, t = 1 at blazing visor head
      const t = (s + 1) / segCount;
      const idxA = headAtZero ? segCount - s : s;
      const idxB = headAtZero ? segCount - s - 1 : s + 1;
      const a = trail[idxA];
      const b = trail[idxB];
      // Skip discontinuous room-transition / teleport jumps
      const segDistSq = (b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y);
      if (segDistSq > 48 * 48) continue;

      // Soft cyber-cyan outer optic bloom
      ctx.strokeStyle = visorColor;
      ctx.globalAlpha = (isHighDash ? 0.34 : 0.22) * t * baseAlpha;
      ctx.lineWidth = (isHighDash ? 3.4 : 2.6) * (0.35 + 0.65 * t);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      // Crisp electric cyan core ribbon
      ctx.globalAlpha = (isHighDash ? 0.92 : 0.72) * Math.pow(t, 0.85) * baseAlpha;
      ctx.lineWidth = (isHighDash ? 1.8 : 1.35) * (0.3 + 0.7 * t);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      // Razor-thin hot white leading optic filament near visor eye
      if (t >= 0.45) {
        const coreT = (t - 0.45) / 0.55;
        ctx.strokeStyle = PALETTE.WHITE;
        ctx.globalAlpha = (isHighDash ? 0.96 : 0.78) * coreT * baseAlpha;
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }

    // Crisp specular glint pip right at leading visor head during dash/lunge
    if (isHighDash) {
      const head = headAtZero ? first : last;
      const pulse = 0.75 + 0.25 * Math.sin(time * 32);
      ctx.fillStyle = PALETTE.WHITE;
      ctx.globalAlpha = pulse * baseAlpha;
      ctx.fillRect(Math.round(head.x) - 1, Math.round(head.y), 3, 1);
    }

    ctx.restore();
    return;
  }

  // Subtle velocity-driven motion streak fallback when snap.visorTrail is absent
  const speed = Math.hypot(snap.vx, snap.vy);
  if (speed < 95 && !isHighDash) return;

  const dirX = speed > 1 ? snap.vx / speed : snap.facing;
  const dirY = speed > 1 ? snap.vy / speed : 0;
  const streakLen = isHighDash ? 16 : Math.min(13, (speed - 75) * 0.055);
  const tailX = curVisorX - dirX * streakLen;
  const tailY = curVisorY - dirY * streakLen;

  ctx.save();
  ctx.lineCap = 'round';

  ctx.strokeStyle = visorColor;
  ctx.globalAlpha = (isHighDash ? 0.34 : 0.22) * baseAlpha;
  ctx.lineWidth = isHighDash ? 3 : 2.2;
  ctx.beginPath();
  ctx.moveTo(tailX, tailY);
  ctx.lineTo(curVisorX, curVisorY);
  ctx.stroke();

  ctx.globalAlpha = (isHighDash ? 0.88 : 0.65) * baseAlpha;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(tailX + (curVisorX - tailX) * 0.2, tailY + (curVisorY - tailY) * 0.2);
  ctx.lineTo(curVisorX, curVisorY);
  ctx.stroke();

  ctx.strokeStyle = PALETTE.WHITE;
  ctx.globalAlpha = (isHighDash ? 0.92 : 0.68) * baseAlpha;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(tailX + (curVisorX - tailX) * 0.55, tailY + (curVisorY - tailY) * 0.55);
  ctx.lineTo(curVisorX, curVisorY);
  ctx.stroke();

  ctx.restore();
}

/**
 * Renders the 7-node world-space Verlet scarf behind the player as a crisp,
 * pixelated glowing cyber-cyan polyline with tapering thickness and clean tail fade.
 * Zero per-frame heap allocations.
 */
export function renderNeonScarf(
  ctx: CanvasRenderingContext2D,
  nodes: ReadonlyArray<Vec2>,
  time: number,
  baseAlpha: number,
  hitFlash: boolean,
  isDashing: boolean,
): void {
  const segCount = nodes.length - 1;
  if (segCount <= 0) return;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  const mainColor = hitFlash ? PALETTE.WHITE : PALETTE.NEON_CYAN;
  const dimColor = hitFlash ? PALETTE.WHITE : PALETTE.NEON_CYAN_DIM;

  // Pass 1: Subtle outer cyber-cyan pixel glow halo tapering toward the tail
  ctx.fillStyle = mainColor;
  for (let i = 0; i < segCount; i++) {
    const a = nodes[i];
    const b = nodes[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
    for (let s = 0; s <= steps; s++) {
      if (i > 0 && s === 0) continue;
      const frac = s / steps;
      const t = (i + frac) / segCount;
      const ix = Math.round(a.x + dx * frac);
      const iy = Math.round(a.y + dy * frac);
      const glowSize = t < 0.42 ? 5 : t < 0.78 ? 3 : 2;
      const half = Math.floor(glowSize * 0.5);
      ctx.globalAlpha = (isDashing ? 0.34 : 0.24) * (1 - t * 0.8) * baseAlpha;
      ctx.fillRect(ix - half, iy - half, glowSize, glowSize);
    }
  }

  // Pass 2: Crisp deep-cyan underside + bright tapering cyber-cyan pixel body
  for (let i = 0; i < segCount; i++) {
    const a = nodes[i];
    const b = nodes[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
    for (let s = 0; s <= steps; s++) {
      if (i > 0 && s === 0) continue;
      const frac = s / steps;
      const t = (i + frac) / segCount;
      const ix = Math.round(a.x + dx * frac);
      const iy = Math.round(a.y + dy * frac);
      const coreSize = t < 0.36 ? 3 : t < 0.74 ? 2 : 1;
      const half = Math.floor(coreSize * 0.5);

      if (!hitFlash && coreSize >= 2) {
        ctx.fillStyle = dimColor;
        ctx.globalAlpha = (0.78 - t * 0.55) * baseAlpha;
        ctx.fillRect(ix - half, iy - half + 1, coreSize, coreSize);
      }

      ctx.fillStyle = mainColor;
      ctx.globalAlpha = (0.98 - t * 0.62) * baseAlpha;
      ctx.fillRect(ix - half, iy - half, coreSize, coreSize);
    }
  }

  // Pass 3: Bright white-cyan pixelated specular ridge with subtle flowing energy pulse
  ctx.fillStyle = PALETTE.WHITE;
  for (let i = 0; i < segCount; i++) {
    const a = nodes[i];
    const b = nodes[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
    for (let s = 0; s <= steps; s++) {
      if (i > 0 && s === 0) continue;
      const frac = s / steps;
      const t = (i + frac) / segCount;
      if (t > 0.74) continue;
      const ix = Math.round(a.x + dx * frac);
      const iy = Math.round(a.y + dy * frac);
      const shimmer = 0.55 + 0.45 * Math.sin(time * 14 - t * 7);
      const ridgeAlpha = (isDashing ? 0.95 : 0.78) * (1 - t * 1.1) * shimmer * baseAlpha;
      if (ridgeAlpha <= 0.04) continue;
      ctx.globalAlpha = ridgeAlpha;
      ctx.fillRect(ix, iy - (t < 0.36 ? 1 : 0), 1, 1);
    }
  }

  ctx.restore();
}
