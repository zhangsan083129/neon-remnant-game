import {
  COMBAT,
  HAMMER_AIR_SPIN_SLAM_CONFIG,
  JUICE,
  PHYSICS,
  PLAYER_POSE_FRAME_COUNTS,
} from '../../core/Config';
import type {
  AfterimageTint,
  AttackPhase,
  InputState,
  PlayerAnimState,
  PlayerPoseKey,
  Vec2,
  WeaponId,
} from '../../types/game';
import {
  AFTERIMAGE_INTERVAL_SEC,
  HAMMER_ACTIVE_TILT_RAD,
  BLADE3_ACTIVE_TILT_RAD,
  DOUBLE_JUMP_FLIP_DURATION_SEC,
  DASH_SLASH_FORCED_AFTERIMAGES,
  CHARGE_CLEAVE_FORCED_AFTERIMAGES,
  CHARGE_RISING_FORCED_AFTERIMAGES,
  BLADE5_FORCED_AFTERIMAGES,
  BLADE3_SPIN_FORCED_AFTERIMAGES,
  HAMMER2_FORCED_AFTERIMAGES,
  MORPH_FORCED_AFTERIMAGES,
  clamp,
} from './PlayerAttackDefs';
import {
  type PlayerState,
  cancelCharge,
  getAttackPhaseProgress,
} from './PlayerState';
import {
  clearVisorTrail,
  updateScarf,
} from './PlayerScarfAndVisor';

export function updateDeadPlayerState(p: PlayerState, dt: number): void {
  p.activeHitbox = null;
  p.echoHitbox = null;
  p.echoHitboxTimer = 0;
  p.pendingChargeEchoes = [];
  p.attackPhase = 'none';
  p.attackPhaseDuration = 0;
  p.postDashSlashWindow = 0;
  p.morphSwapWindow = 0;
  p.downHoldTimer = 0;
  p.jumpPadCooldown = 0;
  p.slowTimer = 0;
  p.chargeCooldownReadyFlash = 0;
  p.doubleJumpFlipTimer = 0;
  p.flaskVfxTimer = 0;
  p.flaskMistEmitTimer = 0;
  p.flaskFullFeedbackTimer = 0;
  p.hammerAirStage = 'none';
  p.hammerAirSpinTimer = 0;
  p.hammerAirDiveTimer = 0;
  p.isChiburiRecovering = false;
  p.chiburiEmitted = false;
  if (p.comboShatterTimer > 0) {
    p.comboShatterTimer = Math.max(0, p.comboShatterTimer - dt);
  }
  cancelCharge(p, false);
  cancelSheathe(p, true);
  clearVisorTrail(p);
  setAnimState(p, 'dead');
  p.pose = 'dead';
  p.poseFrame = 0;
  p.squash.update(dt);
  p.tiltRad += (0 - p.tiltRad) * (1 - Math.exp(-JUICE.TILT_LERP_SPEED * dt));
  updateScarf(p, dt, false);
}

export function cancelSheathe(p: PlayerState, resetToSheathed = false): void {
  p.isSheathing = false;
  p.sheatheTimer = 0;
  p.sheatheGlintEmitted = false;
  if (resetToSheathed) {
    p.katanaStance = 'sheathed';
    p.sheatheDelayRemaining = 0;
  } else if (p.katanaStance === 'drawn') {
    p.sheatheDelayRemaining = COMBAT.SHEATHE_IDLE_DELAY_SEC;
  } else {
    p.sheatheDelayRemaining = 0;
  }
}

export function getHipTsubaWorldPos(p: PlayerState, out: Vec2): Vec2 {
  const centerX = p.x + p.w * 0.5;
  const feetY = p.y + p.h;
  out.x = centerX - p.facing * 2;
  out.y = feetY - 13;
  return out;
}

export function updateSheathe(p: PlayerState, input: InputState, dt: number): void {
  if (p.dead || p.activeWeapon !== 'neon_blade') {
    cancelSheathe(p, true);
    return;
  }

  if (p.katanaStance === 'sheathed') {
    p.isSheathing = false;
    p.sheatheTimer = 0;
    p.sheatheGlintEmitted = false;
    p.sheatheDelayRemaining = 0;
    return;
  }

  const canStandStill =
    p.grounded &&
    !p.isDashing &&
    !p.isCharging &&
    p.hurtLockTimer <= 0 &&
    p.attackPhase === 'none' &&
    !input.left &&
    !input.right &&
    !input.up &&
    !input.down &&
    !input.jumpPressed &&
    !input.jumpHeld &&
    !input.dashPressed &&
    !input.attackPressed &&
    !input.attackHeld &&
    Math.abs(p.vx) < 10;

  if (!canStandStill) {
    // Cancel any in-progress sheathe, stay drawn, and reset idle delay countdown
    cancelSheathe(p, false);
    return;
  }

  if (!p.isSheathing) {
    p.sheatheDelayRemaining = Math.max(0, p.sheatheDelayRemaining - dt);
    if (p.sheatheDelayRemaining <= 0) {
      p.isSheathing = true;
      p.sheatheTimer = 0;
      p.sheatheGlintEmitted = false;
      const tsuba = getHipTsubaWorldPos(p, p.tsubaBuf);
      p.bus.emit('player:sheathe_start', {
        x: tsuba.x,
        y: tsuba.y,
        facing: p.facing,
      });
    }
    return;
  }

  p.sheatheTimer += dt;
  const progress = clamp(p.sheatheTimer / COMBAT.SHEATHE_DURATION_SEC, 0, 1);

  if (!p.sheatheGlintEmitted && progress >= 0.68) {
    p.sheatheGlintEmitted = true;
    const tsuba = getHipTsubaWorldPos(p, p.tsubaBuf);
    p.bus.emit('player:sheathe_glint', {
      x: tsuba.x,
      y: tsuba.y,
      facing: p.facing,
    });
  }

  if (p.sheatheTimer >= COMBAT.SHEATHE_DURATION_SEC) {
    // Seamless transition directly to sheathed idle on the very next frame
    p.katanaStance = 'sheathed';
    p.isSheathing = false;
    p.sheatheTimer = 0;
    p.sheatheGlintEmitted = false;
    p.sheatheDelayRemaining = 0;
    p.animTime = 0;
  }
}

export function updateDynamicTilt(p: PlayerState, dt: number): void {
  let targetTilt = 0;

  if (p.isDashing) {
    targetTilt = p.dashDirX !== 0 ? Math.sign(p.dashDirX) * JUICE.DASH_TILT_RAD : 0;
  } else if (p.currentAttackIsDashSlash && p.attackPhase === 'active') {
    targetTilt =
      Math.abs(p.dashSlashDirX) > 0.2
        ? Math.sign(p.dashSlashDirX) * JUICE.DASH_TILT_RAD
        : 0;
  } else if (
    p.currentChargeKind === 'blade_cleave' &&
    p.attackPhase === 'active'
  ) {
    targetTilt = p.facing * JUICE.DASH_TILT_RAD * 0.8;
  } else if (
    p.currentChargeKind === 'hammer_air_spin_slam' &&
    (p.hammerAirStage === 'spin' || p.hammerAirStage === 'dive')
  ) {
    targetTilt = 0;
  } else if (p.isCharging) {
    if (p.chargeWeapon === 'neon_blade' && p.grounded && Math.abs(p.vx) > 15) {
      const speedRatio = clamp(p.vx / PHYSICS.MOVE_SPEED, -1, 1);
      targetTilt = speedRatio * JUICE.RUN_TILT_RAD;
    } else {
      targetTilt = -p.facing * ((5 * Math.PI) / 180);
    }
  } else if (p.attackPhase === 'windup' && p.currentWeaponId === 'rail_hammer') {
    targetTilt = p.facing * JUICE.HAMMER_WINDUP_TILT_RAD;
  } else if (p.attackPhase === 'active' && p.currentWeaponId === 'rail_hammer') {
    targetTilt =
      p.currentStepIndex === 1
        ? -p.facing * HAMMER_ACTIVE_TILT_RAD * 0.75
        : p.facing * HAMMER_ACTIVE_TILT_RAD;
  } else if (p.attackPhase === 'recover' && p.currentWeaponId === 'rail_hammer') {
    targetTilt =
      getAttackPhaseProgress(p) < 0.55
        ? p.facing * HAMMER_ACTIVE_TILT_RAD * 0.65
        : 0;
  } else if (
    p.attackPhase === 'active' &&
    p.currentWeaponId === 'neon_blade' &&
    !p.currentAttackIsAirSlash &&
    !p.currentAttackIsUpSlash &&
    !p.currentAttackIsDownSlash &&
    !p.currentAttackIsCharge &&
    p.currentStepIndex === 4
  ) {
    targetTilt = p.facing * BLADE3_ACTIVE_TILT_RAD;
  } else if (p.wallSliding || p.hurtLockTimer > 0) {
    targetTilt = 0;
  } else if (p.grounded && Math.abs(p.vx) > 15) {
    const speedRatio = clamp(p.vx / PHYSICS.MOVE_SPEED, -1, 1);
    targetTilt = speedRatio * JUICE.RUN_TILT_RAD;
  } else if (!p.grounded && Math.abs(p.vx) > 25) {
    const speedRatio = clamp(p.vx / PHYSICS.MOVE_SPEED, -1, 1);
    targetTilt = speedRatio * JUICE.RUN_TILT_RAD * 0.6;
  }

  const alpha = 1 - Math.exp(-JUICE.TILT_LERP_SPEED * dt);
  p.tiltRad += (targetTilt - p.tiltRad) * alpha;
  if (Math.abs(p.tiltRad) < 0.0005 && targetTilt === 0) {
    p.tiltRad = 0;
  }
}

export function setAnimState(p: PlayerState, next: PlayerAnimState): void {
  if (p.animState !== next) {
    p.animState = next;
    p.animTime = 0;
  }
}

export function resolveDashSlashPose(p: PlayerState): PlayerPoseKey {
  const ax = Math.abs(p.dashSlashDirX);
  const ay = p.dashSlashDirY;
  if (ax < 0.35 && ay < -0.5) return 'dashSlashUp';
  if (ax < 0.35 && ay > 0.5) return 'dashSlashDown';
  if (ay < -0.35) return 'dashSlashDiagUp';
  if (ay > 0.35) return 'dashSlashDiagDown';
  return 'dashSlash';
}

export function updateAnimationState(p: PlayerState, dt: number): void {
  // 1. Legacy PlayerAnimState (preserved 100% for HUD & backward compatibility)
  if (p.dead) {
    setAnimState(p, 'dead');
  } else if (p.isDashing) {
    setAnimState(p, 'dash');
  } else if (p.hurtLockTimer > 0) {
    setAnimState(p, 'hurt');
  } else if (p.attackPhase === 'windup' || p.attackPhase === 'active') {
    setAnimState(
    p,
      p.currentWeaponId === 'neon_blade' ? 'attack_blade' : 'attack_hammer',
    );
  } else if (p.wallSliding) {
    setAnimState(p, 'wall_slide');
  } else if (!p.grounded) {
    setAnimState(p, p.vy < 0 ? 'jump' : 'fall');
  } else if (Math.abs(p.vx) > 12) {
    setAnimState(p, 'run');
  } else {
    setAnimState(p, 'idle');
  }

  // 2. Full v8.0 PlayerPoseKey (5-hit blade, 2-hit hammer, free-charge run/air, 8-way dash-slash, hammer air spin)
  const isHammer = p.activeWeapon === 'rail_hammer';
  const isDrawn = !isHammer && p.katanaStance === 'drawn';

  let nextPose: PlayerPoseKey;
  if (p.dead) {
    nextPose = 'dead';
  } else if (p.isDashing) {
    nextPose = isHammer ? 'hammerDash' : isDrawn ? 'dashDrawn' : 'dash';
  } else if (p.hurtLockTimer > 0) {
    nextPose = isHammer ? 'hammerHurt' : isDrawn ? 'hurtDrawn' : 'hurt';
  } else if (p.attackPhase !== 'none') {
    nextPose = resolveAttackPose(
    p,
      p.currentWeaponId,
      p.currentStepIndex,
      p.attackPhase,
    );
  } else if (p.isCharging) {
    if (p.chargeWeapon === 'rail_hammer') {
      nextPose = 'hammerChargeHold';
    } else if (!p.grounded) {
      nextPose = 'bladeChargeAir';
    } else if (Math.abs(p.vx) > 12) {
      nextPose = 'bladeChargeRun';
    } else {
      nextPose = 'bladeChargeHold';
    }
  } else if (p.wallSliding) {
    nextPose = isHammer ? 'hammerWallSlide' : isDrawn ? 'wallSlideDrawn' : 'wallSlide';
  } else if (!p.grounded) {
    if (p.doubleJumpFlipTimer > 0) {
      nextPose = isHammer
        ? 'hammerDoubleJumpFlip'
        : isDrawn
          ? 'doubleJumpFlipDrawn'
          : 'doubleJumpFlip';
    } else if (isHammer) {
      nextPose = p.vy < 0 ? 'hammerJump' : 'hammerFall';
    } else if (Math.abs(p.vy) <= JUICE.JUMP_APEX_VY_THRESHOLD) {
      nextPose = isDrawn ? 'jumpApexDrawn' : 'jumpApex';
    } else {
      nextPose =
        p.vy < 0
          ? isDrawn
            ? 'jumpUpDrawn'
            : 'jumpUp'
          : isDrawn
            ? 'fallDrawn'
            : 'fall';
    }
  } else if (Math.abs(p.vx) > 12) {
    nextPose = isHammer ? 'hammerRun' : isDrawn ? 'runDrawn' : 'run';
  } else if (p.isSheathing && !isHammer) {
    nextPose = 'sheathe';
  } else {
    nextPose = isHammer ? 'hammerIdle' : isDrawn ? 'idleDrawn' : 'idle';
  }

  p.pose = nextPose;

  if (
    nextPose === 'run' ||
    nextPose === 'runDrawn' ||
    nextPose === 'hammerRun' ||
    nextPose === 'bladeChargeRun'
  ) {
    const speedRatio = clamp(Math.abs(p.vx) / PHYSICS.MOVE_SPEED, 0.2, 1.5);
    const prevStep = Math.floor(p.runCyclePhase / 3.0);
    p.runCyclePhase += dt * (4.5 + speedRatio * 9.5);
    const currStep = Math.floor(p.runCyclePhase / 3.0);
    if (currStep > prevStep && p.grounded && Math.abs(p.vx) > 28) {
      p.bus.emit('player:footstep', {
        x: p.x + p.w * 0.5,
        y: p.y + p.h,
        weaponId: p.activeWeapon,
        speedRatio,
      });
    }
    p.poseFrame = Math.floor(p.runCyclePhase) % PLAYER_POSE_FRAME_COUNTS[nextPose];
  } else {
    p.runCyclePhase = 0;
    if (nextPose === 'idle' || nextPose === 'idleDrawn' || nextPose === 'hammerIdle') {
      p.poseFrame = Math.floor(p.animTime * 4.2) % PLAYER_POSE_FRAME_COUNTS[nextPose];
    } else if (
      nextPose === 'bladeChargeHold' ||
      nextPose === 'bladeChargeAir' ||
      nextPose === 'hammerChargeHold'
    ) {
      const rate = p.chargeFull ? 14 : 7.5;
      p.poseFrame = Math.floor(p.animTime * rate) % PLAYER_POSE_FRAME_COUNTS[nextPose];
    } else if (nextPose === 'hammerAirSpin') {
      const spinProg = clamp(
        1 - p.hammerAirSpinTimer / Math.max(0.01, HAMMER_AIR_SPIN_SLAM_CONFIG.spinDurationSec),
        0,
        0.999,
      );
      p.poseFrame = Math.floor(spinProg * PLAYER_POSE_FRAME_COUNTS.hammerAirSpin);
    } else if (nextPose === 'hammerAirDive') {
      p.poseFrame = Math.floor(p.animTime * 14) % PLAYER_POSE_FRAME_COUNTS.hammerAirDive;
    } else if (nextPose === 'bladeChargeCleave') {
      if (p.attackPhase === 'active') {
        p.poseFrame = Math.min(
          PLAYER_POSE_FRAME_COUNTS.bladeChargeCleave - 1,
          Math.floor(getAttackPhaseProgress(p) * PLAYER_POSE_FRAME_COUNTS.bladeChargeCleave),
        );
      } else {
        p.poseFrame = PLAYER_POSE_FRAME_COUNTS.bladeChargeCleave - 1;
      }
    } else if (nextPose === 'blade5Chiburi') {
      p.poseFrame = Math.min(
        PLAYER_POSE_FRAME_COUNTS.blade5Chiburi - 1,
        Math.floor(getAttackPhaseProgress(p) * PLAYER_POSE_FRAME_COUNTS.blade5Chiburi),
      );
    } else if (
      nextPose === 'blade1Active' ||
      nextPose === 'blade2Active' ||
      nextPose === 'blade3Active' ||
      nextPose === 'blade5Active'
    ) {
      p.poseFrame = getAttackPhaseProgress(p) < 0.42 ? 0 : 1;
    } else if (nextPose === 'blade4Active') {
      p.poseFrame =
        p.multiHitIndex >= 1 || getAttackPhaseProgress(p) >= 0.46 ? 1 : 0;
    } else if (nextPose === 'hammer2Active') {
      p.poseFrame = getAttackPhaseProgress(p) < 0.45 ? 0 : 1;
    } else if (
      nextPose === 'doubleJumpFlip' ||
      nextPose === 'doubleJumpFlipDrawn' ||
      nextPose === 'hammerDoubleJumpFlip'
    ) {
      const flipProgress = clamp(
        1 - p.doubleJumpFlipTimer / DOUBLE_JUMP_FLIP_DURATION_SEC,
        0,
        0.999,
      );
      p.poseFrame = Math.floor(flipProgress * PLAYER_POSE_FRAME_COUNTS[nextPose]);
    } else if (
      nextPose === 'dashSlash' ||
      nextPose === 'dashSlashUp' ||
      nextPose === 'dashSlashDown' ||
      nextPose === 'dashSlashDiagUp' ||
      nextPose === 'dashSlashDiagDown' ||
      nextPose === 'airSlash' ||
      nextPose === 'airSlashAlt' ||
      nextPose === 'bladeUpSlash' ||
      nextPose === 'bladeUpSlashAlt' ||
      nextPose === 'bladeDownSlash' ||
      nextPose === 'bladeDownSlashAlt' ||
      nextPose === 'bladeMorphSlash' ||
      nextPose === 'bladeChargeRelease' ||
      nextPose === 'bladeChargeUpRelease' ||
      nextPose === 'bladeChargeDownRelease' ||
      nextPose === 'hammerMorphSlam' ||
      nextPose === 'hammerChargeRelease'
    ) {
      if (p.attackPhase === 'windup') {
        p.poseFrame = 0;
      } else if (p.attackPhase === 'active') {
        const split =
          nextPose === 'bladeUpSlash' ||
          nextPose === 'bladeUpSlashAlt' ||
          nextPose === 'bladeDownSlash' ||
          nextPose === 'bladeDownSlashAlt' ||
          nextPose === 'bladeChargeUpRelease' ||
          nextPose === 'bladeChargeDownRelease'
            ? 0.35
            : 0.45;
        p.poseFrame = getAttackPhaseProgress(p) < split ? 0 : 1;
      } else {
        p.poseFrame = 1;
      }
    } else if (nextPose === 'hammerRecover' || nextPose === 'hammer2Recover') {
      p.poseFrame = getAttackPhaseProgress(p) < 0.55 ? 0 : 1;
    } else if (nextPose === 'sheathe') {
      const sheatheProg = clamp(p.sheatheTimer / COMBAT.SHEATHE_DURATION_SEC, 0, 0.999);
      p.poseFrame = Math.floor(sheatheProg * PLAYER_POSE_FRAME_COUNTS.sheathe);
    } else {
      p.poseFrame = 0;
    }
  }
}

export function resolveAttackPose(
  p: PlayerState,
  weaponId: WeaponId,
  stepIndex: number,
  phase: AttackPhase,
): PlayerPoseKey {
  if (p.currentAttackIsCharge) {
    if (p.currentChargeKind === 'hammer_air_spin_slam') {
      if (p.hammerAirStage === 'spin') return 'hammerAirSpin';
      if (p.hammerAirStage === 'dive') return 'hammerAirDive';
      return 'hammerChargeRelease';
    }
    if (p.currentChargeKind === 'hammer_quake') {
      return phase === 'windup' ? 'hammerChargeHold' : 'hammerChargeRelease';
    }
    if (p.currentChargeKind === 'blade_rising') return 'bladeChargeUpRelease';
    if (p.currentChargeKind === 'blade_meteor') return 'bladeChargeDownRelease';
    return 'bladeChargeCleave';
  }

  if (p.currentAttackIsMorph) {
    return weaponId === 'rail_hammer' ? 'hammerMorphSlam' : 'bladeMorphSlash';
  }

  if (weaponId === 'rail_hammer') {
    if (stepIndex === 1) {
      if (phase === 'windup') return 'hammer2Windup';
      if (phase === 'active') return 'hammer2Active';
      return 'hammer2Recover';
    }
    if (phase === 'windup') return 'hammerWindup';
    if (phase === 'active') return 'hammerActive';
    return 'hammerRecover';
  }

  if (p.currentAttackIsDashSlash) {
    return resolveDashSlashPose(p);
  }
  if (p.currentAttackIsUpSlash) {
    return p.currentAttackIsAltSwing ? 'bladeUpSlashAlt' : 'bladeUpSlash';
  }
  if (p.currentAttackIsDownSlash) {
    return p.currentAttackIsAltSwing ? 'bladeDownSlashAlt' : 'bladeDownSlash';
  }
  if (p.currentAttackIsAirSlash) {
    return p.currentAttackIsAltSwing ? 'airSlashAlt' : 'airSlash';
  }

  if (stepIndex === 0) {
    if (phase === 'windup') return 'blade1Windup';
    if (phase === 'active') return 'blade1Active';
    return 'blade1Recover';
  }
  if (stepIndex === 1) {
    if (phase === 'windup') return 'blade2Windup';
    if (phase === 'active') return 'blade2Active';
    return 'blade2Recover';
  }
  if (stepIndex === 2) {
    if (phase === 'windup') return 'blade3Windup';
    if (phase === 'active') return 'blade3Active';
    return 'blade3Recover';
  }
  if (stepIndex === 3) {
    if (phase === 'windup') return 'blade4Windup';
    if (phase === 'active') return 'blade4Active';
    return 'blade4Recover';
  }
  if (phase === 'windup') return 'blade5Windup';
  if (phase === 'active') return 'blade5Active';
  return 'blade5Chiburi';
}

export function updateAfterimages(p: PlayerState, dt: number): void {
  // 1a. Charge Ultimates & Morph Strikes forced afterimages
  if (p.currentChargeKind === 'blade_cleave' && p.attackPhase === 'active') {
    const progress = getAttackPhaseProgress(p);
    while (
      p.chargeForcedEmitted < CHARGE_CLEAVE_FORCED_AFTERIMAGES &&
      progress >= p.chargeForcedEmitted / CHARGE_CLEAVE_FORCED_AFTERIMAGES
    ) {
      const tint: AfterimageTint =
        p._chargeLevel >= 3
          ? p.chargeForcedEmitted % 2 === 0
            ? 'magenta'
            : 'cyan'
          : p.chargeForcedEmitted % 2 === 0
            ? 'cyan'
            : 'magenta';
      emitAfterimage(p, tint, 'bladeChargeCleave', Math.min(2, p.chargeForcedEmitted));
      p.chargeForcedEmitted += 1;
    }
  } else if (p.currentChargeKind === 'blade_rising' && p.attackPhase === 'active') {
    const progress = getAttackPhaseProgress(p);
    while (
      p.chargeForcedEmitted < CHARGE_RISING_FORCED_AFTERIMAGES &&
      progress >= p.chargeForcedEmitted / CHARGE_RISING_FORCED_AFTERIMAGES
    ) {
      const tint: AfterimageTint = p.chargeForcedEmitted % 2 === 0 ? 'cyan' : 'magenta';
      emitAfterimage(p, tint, 'bladeChargeUpRelease', p.chargeForcedEmitted === 0 ? 0 : 1);
      p.chargeForcedEmitted += 1;
    }
  } else if (p.currentAttackIsMorph && p.attackPhase === 'active') {
    const progress = getAttackPhaseProgress(p);
    const morphPose: PlayerPoseKey =
      p.currentWeaponId === 'rail_hammer' ? 'hammerMorphSlam' : 'bladeMorphSlash';
    while (
      p.morphForcedEmitted < MORPH_FORCED_AFTERIMAGES &&
      progress >= p.morphForcedEmitted / MORPH_FORCED_AFTERIMAGES
    ) {
      const tint: AfterimageTint =
        p.currentWeaponId === 'rail_hammer'
          ? 'amber'
          : p.morphForcedEmitted === 0
            ? 'amber'
            : 'cyan';
      emitAfterimage(p, tint, morphPose, p.morphForcedEmitted === 0 ? 0 : 1);
      p.morphForcedEmitted += 1;
    }
  }

  // 1b. 8-Way Iai Dash-Slash: guarantee 3 rapid cyan/magenta afterimages in matching 8-way pose
  if (p.currentAttackIsDashSlash && p.attackPhase === 'active') {
    const progress = getAttackPhaseProgress(p);
    const dashPose = resolveDashSlashPose(p);
    while (
      p.dashSlashForcedEmitted < DASH_SLASH_FORCED_AFTERIMAGES &&
      progress >= p.dashSlashForcedEmitted / DASH_SLASH_FORCED_AFTERIMAGES
    ) {
      const tint: AfterimageTint = p.dashSlashForcedEmitted % 2 === 0 ? 'cyan' : 'magenta';
      emitAfterimage(p, tint, dashPose, p.dashSlashForcedEmitted === 0 ? 0 : 1);
      p.dashSlashForcedEmitted += 1;
    }
  }

  // 1c. Blade Hit 3 (360° spin) & Blade Hit 5 (piercing thrust finisher) & Hammer Hit 2 afterimages
  const inNormalHorizontalBlade =
    p.attackPhase === 'active' &&
    p.currentWeaponId === 'neon_blade' &&
    !p.currentAttackIsDashSlash &&
    !p.currentAttackIsAirSlash &&
    !p.currentAttackIsUpSlash &&
    !p.currentAttackIsDownSlash &&
    !p.currentAttackIsCharge &&
    !p.currentAttackIsMorph;

  if (inNormalHorizontalBlade && p.currentStepIndex === 2) {
    const progress = getAttackPhaseProgress(p);
    while (
      p.blade3ForcedEmitted < BLADE3_SPIN_FORCED_AFTERIMAGES &&
      progress >= p.blade3ForcedEmitted / BLADE3_SPIN_FORCED_AFTERIMAGES
    ) {
      const tint: AfterimageTint = p.blade3ForcedEmitted % 2 === 0 ? 'cyan' : 'magenta';
      emitAfterimage(p, tint, 'blade3Active', p.blade3ForcedEmitted === 0 ? 0 : 1);
      p.blade3ForcedEmitted += 1;
    }
  } else if (inNormalHorizontalBlade && p.currentStepIndex === 4) {
    const progress = getAttackPhaseProgress(p);
    while (
      p.blade5ForcedEmitted < BLADE5_FORCED_AFTERIMAGES &&
      progress >= p.blade5ForcedEmitted / BLADE5_FORCED_AFTERIMAGES
    ) {
      const tint: AfterimageTint = p.blade5ForcedEmitted % 2 === 0 ? 'cyan' : 'magenta';
      emitAfterimage(p, tint, 'blade5Active', p.blade5ForcedEmitted === 0 ? 0 : 1);
      p.blade5ForcedEmitted += 1;
    }
  } else if (
    p.attackPhase === 'active' &&
    p.currentWeaponId === 'rail_hammer' &&
    !p.currentAttackIsCharge &&
    !p.currentAttackIsMorph &&
    p.currentStepIndex === 1
  ) {
    const progress = getAttackPhaseProgress(p);
    while (
      p.hammer2ForcedEmitted < HAMMER2_FORCED_AFTERIMAGES &&
      progress >= p.hammer2ForcedEmitted / HAMMER2_FORCED_AFTERIMAGES
    ) {
      emitAfterimage(p, 'amber', 'hammer2Active', p.hammer2ForcedEmitted === 0 ? 0 : 1);
      p.hammer2ForcedEmitted += 1;
    }
  }

  // 2. Phase dash, meteor dive, hammer air spin/dive & double jump launch burst: sample every 25ms
  if (p.dashJustStarted) {
    emitAfterimage(p, p.postDashCritReady ? 'magenta' : 'cyan');
    p.afterimageTimer = AFTERIMAGE_INTERVAL_SEC;
    return;
  }

  if (p.doubleJumpJustStarted) {
    emitAfterimage(p, 'cyan');
    p.afterimageTimer = AFTERIMAGE_INTERVAL_SEC;
    return;
  }

  const inMeteorActive =
    p.currentChargeKind === 'blade_meteor' &&
    p.attackPhase === 'active' &&
    !p.meteorSlamTriggered;
  const inHammerAirActive =
    p.currentChargeKind === 'hammer_air_spin_slam' &&
    p.attackPhase === 'active' &&
    (p.hammerAirStage === 'spin' || p.hammerAirStage === 'dive');
  const activeBurst =
    p.isDashing ||
    p.doubleJumpAfterimageTimer > 0 ||
    inMeteorActive ||
    inHammerAirActive;
  if (!activeBurst) {
    p.afterimageTimer = 0;
    return;
  }

  p.afterimageTimer -= dt;
  if (p.afterimageTimer <= 0) {
    p.afterimageTimer += AFTERIMAGE_INTERVAL_SEC;
    const tint: AfterimageTint = inHammerAirActive
      ? 'amber'
      : p.isDashing && p.postDashCritReady
        ? 'magenta'
        : 'cyan';
    emitAfterimage(p, tint);
  }
}

export function emitAfterimage(
  p: PlayerState,
  tint: AfterimageTint,
  poseOverride?: PlayerPoseKey,
  frameOverride?: number,
): void {
  p.bus.emit('player:afterimage', {
    x: p.x + p.w * 0.5,
    y: p.y + p.h,
    facing: p.facing,
    pose: poseOverride ?? p.pose,
    frameIndex: frameOverride ?? p.poseFrame,
    tint,
    lifeMs: JUICE.AFTERIMAGE_LIFE_MS,
    scaleX: p.squash.scaleX,
    scaleY: p.squash.scaleY,
    tiltRad: p.tiltRad,
    alpha: tint === 'magenta' ? 0.78 : 0.72,
  });
}

export {
  clearVisorTrail,
  computeNeckAnchor,
  computeVisorEyePos,
  resetScarfAtCurrentPose,
  updateScarf,
  updateVisorTrail,
} from './PlayerScarfAndVisor';
