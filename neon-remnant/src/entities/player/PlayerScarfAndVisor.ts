import { PALETTE, PHYSICS } from '../../core/Config';
import type {
  Direction,
  Vec2,
} from '../../types/game';
import {
  MAX_VISOR_TRAIL_POINTS,
  VISOR_TRAIL_TELEPORT_DIST_SQ,
  clamp,
} from './PlayerAttackDefs';
import type { PlayerState } from './PlayerState';

export function computeNeckAnchor(p: PlayerState, out: Vec2): Vec2 {
  const centerX = p.x + p.w * 0.5;
  const feetY = p.y + p.h;

  // v2.0 64x48 cyber-samurai high collar coordinates relative to bottom-center feet pivot (facing = +1)
  let localX = -2;
  let localY = -22;

  if (
    p.pose === 'run' ||
    p.pose === 'runDrawn' ||
    p.pose === 'hammerRun' ||
    p.pose === 'bladeChargeRun'
  ) {
    // Subtle forward sprint crouch & 1px stride bob
    localY = -21 + (p.poseFrame === 1 || p.poseFrame === 4 ? -1 : 0);
  } else if (
    p.pose === 'dash' ||
    p.pose === 'dashDrawn' ||
    p.pose === 'hammerDash' ||
    p.pose === 'dashSlash' ||
    p.pose === 'dashSlashDiagUp' ||
    p.pose === 'dashSlashDiagDown' ||
    p.pose === 'bladeMorphSlash' ||
    p.pose === 'bladeChargeRelease' ||
    p.pose === 'bladeChargeCleave' ||
    p.pose === 'blade3Windup' ||
    p.pose === 'blade3Active' ||
    p.pose === 'blade3Recover' ||
    p.pose === 'blade5Windup' ||
    p.pose === 'blade5Active'
  ) {
    localX = -3;
    localY = -17;
  } else if (
    p.pose === 'doubleJumpFlip' ||
    p.pose === 'doubleJumpFlipDrawn' ||
    p.pose === 'hammerDoubleJumpFlip' ||
    p.pose === 'hammerAirSpin' ||
    p.pose === 'bladeChargeAir'
  ) {
    localX = -1;
    localY = -18;
  } else if (
    p.pose === 'hammerWindup' ||
    p.pose === 'hammer2Windup' ||
    p.pose === 'hammerChargeHold' ||
    p.pose === 'bladeChargeHold'
  ) {
    localX = -3;
    localY = p.pose === 'bladeChargeHold' ? -20 : -23;
  } else if (
    p.pose === 'hammerActive' ||
    p.pose === 'hammerRecover' ||
    p.pose === 'hammer2Active' ||
    p.pose === 'hammer2Recover' ||
    p.pose === 'hammerMorphSlam' ||
    p.pose === 'hammerChargeRelease'
  ) {
    localX = -1;
    localY =
      (p.pose === 'hammerRecover' || p.pose === 'hammer2Recover') &&
      p.poseFrame === 1
        ? -20
        : -18;
  } else if (
    p.pose === 'bladeUpSlash' ||
    p.pose === 'bladeUpSlashAlt' ||
    p.pose === 'bladeChargeUpRelease' ||
    p.pose === 'dashSlashUp'
  ) {
    localX = -2;
    localY = -23;
  } else if (
    p.pose === 'bladeDownSlash' ||
    p.pose === 'bladeDownSlashAlt' ||
    p.pose === 'bladeChargeDownRelease' ||
    p.pose === 'dashSlashDown' ||
    p.pose === 'hammerAirDive'
  ) {
    localX = -2;
    localY = -19;
  } else if (p.pose === 'dead') {
    localX = 0;
    localY = -7;
  }

  const sx = localX * p.facing * p.squash.scaleX;
  const sy = localY * p.squash.scaleY;
  const cos = Math.cos(p.tiltRad);
  const sin = Math.sin(p.tiltRad);

  out.x = centerX + sx * cos - sy * sin;
  out.y = feetY + sx * sin + sy * cos;
  return out;
}

export function computeVisorEyePos(p: PlayerState, out: Vec2): Vec2 {
  const centerX = p.x + p.w * 0.5;
  const feetY = p.y + p.h;

  let localX = 4;
  let localY = -27;

  if (
    p.pose === 'run' ||
    p.pose === 'runDrawn' ||
    p.pose === 'hammerRun' ||
    p.pose === 'bladeChargeRun'
  ) {
    localX = 6;
    localY = -25 + (p.poseFrame === 1 || p.poseFrame === 4 ? -1 : 0);
  } else if (
    p.pose === 'dash' ||
    p.pose === 'dashDrawn' ||
    p.pose === 'hammerDash' ||
    p.pose === 'dashSlash' ||
    p.pose === 'dashSlashDiagUp' ||
    p.pose === 'dashSlashDiagDown' ||
    p.pose === 'bladeMorphSlash' ||
    p.pose === 'bladeChargeRelease' ||
    p.pose === 'bladeChargeCleave' ||
    p.pose === 'blade3Windup' ||
    p.pose === 'blade3Active' ||
    p.pose === 'blade3Recover' ||
    p.pose === 'blade5Windup' ||
    p.pose === 'blade5Active' ||
    p.pose === 'hammerActive' ||
    p.pose === 'hammerRecover' ||
    p.pose === 'hammer2Active' ||
    p.pose === 'hammer2Recover' ||
    p.pose === 'hammerMorphSlam' ||
    p.pose === 'hammerChargeRelease'
  ) {
    localX = 8;
    localY =
      (p.pose === 'hammerRecover' || p.pose === 'hammer2Recover') &&
      p.poseFrame === 1
        ? -23
        : -20;
  } else if (
    p.pose === 'bladeChargeHold' ||
    p.pose === 'bladeChargeAir' ||
    p.pose === 'hammerChargeHold'
  ) {
    localX = 3;
    localY = -24;
  } else if (
    p.pose === 'doubleJumpFlip' ||
    p.pose === 'doubleJumpFlipDrawn' ||
    p.pose === 'hammerDoubleJumpFlip' ||
    p.pose === 'hammerAirSpin'
  ) {
    localX = 2;
    localY = -20;
  } else if (
    p.pose === 'wallSlide' ||
    p.pose === 'wallSlideDrawn' ||
    p.pose === 'hammerWallSlide'
  ) {
    localX = 2;
    localY = -26;
  } else if (
    p.pose === 'bladeUpSlash' ||
    p.pose === 'bladeUpSlashAlt' ||
    p.pose === 'bladeChargeUpRelease' ||
    p.pose === 'dashSlashUp'
  ) {
    localX = 4;
    localY = -28;
  } else if (
    p.pose === 'bladeDownSlash' ||
    p.pose === 'bladeDownSlashAlt' ||
    p.pose === 'bladeChargeDownRelease' ||
    p.pose === 'dashSlashDown' ||
    p.pose === 'hammerAirDive'
  ) {
    localX = 4;
    localY = -22;
  } else if (p.pose === 'dead') {
    localX = 2;
    localY = -8;
  }

  const sx = localX * p.facing * p.squash.scaleX;
  const sy = localY * p.squash.scaleY;
  const cos = Math.cos(p.tiltRad);
  const sin = Math.sin(p.tiltRad);

  out.x = centerX + sx * cos - sy * sin;
  out.y = feetY + sx * sin + sy * cos;
  return out;
}

export function clearVisorTrail(p: PlayerState): void {
  p.visorTrailLen = 0;
  p.visorTrailView.length = 0;
  p.visorTrailSampleTimer = 0;
  p.visorTrailShrinkTimer = 0;
}

export function updateVisorTrail(p: PlayerState, dt: number): void {
  if (p.dead) {
    clearVisorTrail(p);
    return;
  }

  const eye = computeVisorEyePos(p, p.visorEyeBuf);
  if (p.visorTrailLen > 0) {
    const dx = eye.x - p.visorTrailPool[0].x;
    const dy = eye.y - p.visorTrailPool[0].y;
    if (dx * dx + dy * dy > VISOR_TRAIL_TELEPORT_DIST_SQ) {
      clearVisorTrail(p);
    }
  }

  const speed = Math.hypot(p.vx, p.vy);
  const inFastBladeBurst =
    p.isDashing ||
    p.currentAttackIsDashSlash ||
    (p.attackPhase === 'active' &&
      (p.currentChargeKind === 'blade_cleave' ||
        p.currentChargeKind === 'blade_rising' ||
        p.currentChargeKind === 'blade_meteor' ||
        p.currentChargeKind === 'hammer_air_spin_slam' ||
        (p.currentWeaponId === 'neon_blade' && p.currentStepIndex === 4) ||
        p.currentAttackIsMorph));
  const isMoving = inFastBladeBurst || speed > 55;

  if (isMoving) {
    const sampleInterval = inFastBladeBurst ? 0.014 : 0.022;
    if (p.visorTrailLen === 0) {
      p.visorTrailPool[0].x = eye.x;
      p.visorTrailPool[0].y = eye.y;
      p.visorTrailLen = 1;
      p.visorTrailSampleTimer = sampleInterval;
    } else {
      p.visorTrailSampleTimer -= dt;
      if (p.visorTrailSampleTimer <= 0) {
        p.visorTrailSampleTimer = sampleInterval;
        const nextLen = Math.min(MAX_VISOR_TRAIL_POINTS, p.visorTrailLen + 1);
        for (let i = nextLen - 1; i >= 1; i--) {
          p.visorTrailPool[i].x = p.visorTrailPool[i - 1].x;
          p.visorTrailPool[i].y = p.visorTrailPool[i - 1].y;
        }
        p.visorTrailLen = nextLen;
      }
      p.visorTrailPool[0].x = eye.x;
      p.visorTrailPool[0].y = eye.y;
    }
    p.visorTrailShrinkTimer = 0.028;
  } else if (p.visorTrailLen > 0) {
    p.visorTrailPool[0].x = eye.x;
    p.visorTrailPool[0].y = eye.y;
    p.visorTrailShrinkTimer -= dt;
    if (p.visorTrailShrinkTimer <= 0) {
      p.visorTrailShrinkTimer = 0.028;
      p.visorTrailLen = Math.max(0, p.visorTrailLen - 1);
    }
  }

  p.visorTrailView.length = p.visorTrailLen;
  for (let i = 0; i < p.visorTrailLen; i++) {
    p.visorTrailView[i] = p.visorTrailPool[i];
  }
}

export function resetScarfAtCurrentPose(p: PlayerState): void {
  const anchor = computeNeckAnchor(p, p.neckAnchorBuf);
  p.scarf.reset(anchor.x, anchor.y, p.facing);
}

export function updateScarf(p: PlayerState, dt: number, emitDust: boolean): void {
  const anchor = computeNeckAnchor(p, p.neckAnchorBuf);
  p.scarf.update(
    dt,
    anchor.x,
    anchor.y,
    p.facing,
    p.dead ? 0 : p.vx,
    p.dead ? 0 : p.vy,
  );

  if (emitDust) {
    const speed = Math.hypot(p.vx, p.vy);
    const tail = p.scarf.stepDustEmission(dt, speed);
    if (tail) {
      p.bus.emit('player:move_fx', {
        kind: 'scarf_dust',
        x: tail.x,
        y: tail.y,
        dir: (-p.facing) as Direction,
        color: PALETTE.NEON_CYAN,
        intensity: clamp(0.45 + speed / (PHYSICS.MOVE_SPEED * 1.4), 0.45, 1.4),
      });
    }
  }
}
