import {
  getTileAt,
  isSolidTile,
  triggerCrumbleTile,
  worldToTile,
  type PhysicsMoveResult,
} from '../../combat/Physics';
import {
  BLADE_CHARGE_CONFIG,
  CHARGE_MOVE_SPEED_BLADE,
  CHARGE_MOVE_SPEED_HAMMER,
  COMBAT,
  DASH_ARC_CONFIG,
  DASH_SLASH_CONFIG,
  HAMMER_AIR_SPIN_SLAM_CONFIG,
  JUICE,
  PALETTE,
  PHYSICS,
} from '../../core/Config';
import type {
  ComputedBuildModifiers,
  Direction,
  InputState,
  RoomInstance,
  WeaponDef,
  WeaponId,
} from '../../types/game';
import {
  WALL_COYOTE_SEC,
  DOUBLE_JUMP_AFTERIMAGE_WINDOW_SEC,
  WALL_SLIDE_SPARK_INTERVAL_SEC,
  STOP_DUST_COOLDOWN_SEC,
  DOUBLE_JUMP_FLIP_DURATION_SEC,
  RUN_BLADE_SPARK_INTERVAL_SEC,
  moveToward,
  clamp,
} from './PlayerAttackDefs';
import {
  type PlayerState,
  moveWithPhysics,
  getPlayerCenter,
  hasPlayerAbility,
  isHammerRecoveryLocked,
  cancelAttack,
  cancelCharge,
} from './PlayerState';
import { cancelSheathe } from './PlayerAnimAndJuice';
import { takeDamage } from './PlayerComboAndResources';
import { triggerDoubleJumpShockwave, spawnDashArc } from './PlayerHitboxAndProjectiles';

export function triggerOneWayDropThrough(p: PlayerState): void {
  p.dropThroughTimer = PHYSICS.DROP_THROUGH_MS / 1000;
  p.grounded = false;
  p.onOneWay = false;
  p.downHoldTimer = 0;
  p.coyoteTimer = 0;
  p.jumpBufferTimer = 0;
  cancelSheathe(p, false);
  p.y += 2;
  p.vy = Math.max(p.vy, 65);
}

export function startPhaseDash(p: PlayerState, input: InputState, modifiers: ComputedBuildModifiers): void {
  // v8.0 Global Charge Liberation: preserve accumulated charge progress if still holding attack!
  if (!(p.isCharging && input.attackHeld)) {
    cancelCharge(p, true);
  }
  cancelAttack(p);
  cancelSheathe(p, false);
  p.attackBufferTimer = 0;
  p.postDashSlashWindow = 0;
  p.morphSwapWindow = 0;
  p.downHoldTimer = 0;
  p.doubleJumpFlipTimer = 0;

  // v3.0 8-Way Phase Dash unit vector
  const rawDx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const rawDy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  if (rawDx === 0 && rawDy === 0) {
    p.dashDirX = p.facing;
    p.dashDirY = 0;
  } else {
    const len = Math.hypot(rawDx, rawDy) || 1;
    p.dashDirX = rawDx / len;
    p.dashDirY = rawDy / len;
    // Only update facing when horizontal input is present; pure up/down preserves facing
    if (rawDx !== 0) {
      p.facing = Math.sign(rawDx) as Direction;
    }
  }

  p.isDashing = true;
  p.dashJustStarted = true;
  p.dashSlidingFloorOrCeiling = false;
  p.dashTimer = PHYSICS.DASH_DURATION_MS / 1000;
  p.dashCooldown = p.dashCooldownMax;
  p.invulnTimer = Math.max(p.invulnTimer, PHYSICS.DASH_INVULN_MS / 1000);
  p.vx = p.dashDirX * PHYSICS.DASH_SPEED;
  p.vy = p.dashDirY * PHYSICS.DASH_SPEED;
  if (p.dashDirY !== 0) {
    p.grounded = false;
    p.onOneWay = false;
  }
  p.wallSliding = false;
  p.wallCoyoteTimer = 0;
  p.passedLaserThisDash = false;
  p.dashArcTimer = 0;
  p.dashArcsSpawnedThisDash = 0;
  p.phaseBarrierProccedThisDash = false;
  p.doubleJumpAfterimageTimer = 0;

  // Axis-aware phase dash stretch impulse
  if (p.dashDirX === 0 && p.dashDirY !== 0) {
    p.squash.impulse(JUICE.DASH_STRETCH_Y, JUICE.DASH_STRETCH_X);
  } else {
    p.squash.impulse(JUICE.DASH_STRETCH_X, JUICE.DASH_STRETCH_Y);
  }

  if (modifiers.postDashGuaranteedCrit && p.postDashCritCooldown <= 0) {
    p.postDashCritReady = true;
  }

  const center = getPlayerCenter(p);
  p.bus.emit('player:dash', {
    x: center.x,
    y: center.y,
    facing: p.facing,
    leavesArc: modifiers.dashLeavesArc > 0,
    dirX: p.dashDirX,
    dirY: p.dashDirY,
  });
  p.bus.emit('player:move_fx', {
    kind: 'dash_burst',
    x: center.x,
    y: center.y,
    dir: p.facing,
    color: PALETTE.NEON_CYAN,
    intensity: 1,
  });
}

export function updatePhaseDash(
  p: PlayerState,
  dt: number,
  room: RoomInstance,
  modifiers: ComputedBuildModifiers,
): void {
  if (p.dashSlidingFloorOrCeiling && p.dashDirX !== 0) {
    p.vx = Math.sign(p.dashDirX) * PHYSICS.DASH_SPEED * PHYSICS.DASH_DIAGONAL_SLIDE_MULT;
    p.vy = p.dashDirY * PHYSICS.DASH_SPEED;
  } else {
    p.vx = p.dashDirX * PHYSICS.DASH_SPEED;
    if (p.dashDirY < 0 && p.dashTimer <= dt) {
      // Converge upward dash exit smoothly on final tick (~91-94px total lift, strictly preserving 3-tile gates)
      p.vy = PHYSICS.DASH_UP_EXIT_VY;
    } else {
      p.vy = p.dashDirY * PHYSICS.DASH_SPEED;
    }
  }

  if (
    modifiers.dashLeavesArc > 0 &&
    p.dashArcsSpawnedThisDash < DASH_ARC_CONFIG.MAX_SEGMENTS
  ) {
    p.dashArcTimer -= dt;
    if (p.dashArcTimer <= 0) {
      p.dashArcTimer += DASH_ARC_CONFIG.INTERVAL_SEC;
      p.dashArcsSpawnedThisDash += 1;
      spawnDashArc(p, modifiers);
    }
  }

  const move = moveWithPhysics(p, dt, room, {
    isPhasing: true,
    dropThrough: p.dashDirY > 0,
    ignoreOneWay: true,
  });

  p.grounded = move.grounded;
  p.onOneWay = move.onOneWay;
  if (p.grounded) {
    p.airSlashHangUsed = false;
  }
  p.wallSliding = false;

  if (handleTerrainSpecials(p, move, room)) {
    return;
  }

  if (move.passedLaser && !p.passedLaserThisDash) {
    p.passedLaserThisDash = true;
    const center = getPlayerCenter(p);
    p.bus.emit('world:laser_pass', { x: center.x, y: center.y });
  }

  const hitSolidFloor = move.grounded && !move.onOneWay;

  // Pure down dash hitting solid floor -> crisp down-dash slam + shockwave ring
  if (p.dashDirX === 0 && p.dashDirY > 0 && hitSolidFloor) {
    p.isDashing = false;
    p.dashTimer = 0;
    p.dashSlidingFloorOrCeiling = false;
    p.postDashSlashWindow = DASH_SLASH_CONFIG.endDirectionBufferSec;
    p.vx = 0;
    p.vy = 0;
    p.downDashSlammedThisTick = true;
    p.squash.impulse(1.36, 0.68);
    const footX = p.x + p.w * 0.5;
    const footY = p.y + p.h;
    p.bus.emit('player:land', {
      x: footX,
      y: footY,
      impactSpeed: PHYSICS.DASH_SPEED,
      isDownDashSlam: true,
    });
    p.bus.emit('combat:shockwave', {
      x: footX,
      y: footY - 2,
      radius: 44,
      color: PALETTE.NEON_CYAN,
    });
    p.bus.emit('camera:shake', {
      intensity: 3.6,
      durationMs: 110,
      dirY: 1,
    });
    return;
  }

  // Pure up dash hitting ceiling -> clean ceiling end
  if (p.dashDirX === 0 && p.dashDirY < 0 && move.hitCeiling) {
    p.isDashing = false;
    p.dashTimer = 0;
    p.dashSlidingFloorOrCeiling = false;
    p.postDashSlashWindow = DASH_SLASH_CONFIG.endDirectionBufferSec;
    p.vx = 0;
    p.vy = 0;
    return;
  }

  // Diagonal dash skimming floor or ceiling -> tightened horizontal slide momentum
  const isDiagonal = p.dashDirX !== 0 && p.dashDirY !== 0;
  const hitSkimSurface =
    isDiagonal &&
    ((p.dashDirY > 0 && hitSolidFloor) || (p.dashDirY < 0 && move.hitCeiling));
  if (hitSkimSurface) {
    p.dashSlidingFloorOrCeiling = true;
    p.vx = Math.sign(p.dashDirX) * PHYSICS.DASH_SPEED * PHYSICS.DASH_DIAGONAL_SLIDE_MULT;
    p.vy = 0;
  } else if (isDiagonal && p.dashSlidingFloorOrCeiling) {
    // Cleared floor ledge / ceiling overhang; continue diagonal flight smoothly
    p.dashSlidingFloorOrCeiling = false;
  }

  const hitWall =
    (p.dashDirX < 0 && move.hitWallLeft) || (p.dashDirX > 0 && move.hitWallRight);
  const shouldStopOnWall =
    hitWall && (p.dashDirY === 0 || hitSolidFloor || move.hitCeiling);

  p.dashTimer -= dt;
  if (p.dashTimer <= 0 || shouldStopOnWall) {
    const wasSliding = p.dashSlidingFloorOrCeiling;
    p.isDashing = false;
    p.dashTimer = 0;
    p.dashSlidingFloorOrCeiling = false;
    p.postDashSlashWindow = DASH_SLASH_CONFIG.endDirectionBufferSec;

    if (hitWall) {
      p.vx = 0;
    } else if (p.dashDirX !== 0) {
      // v4.0 Crisp non-skating diagonal slide exit (~210px/s -> halts within ~7px on floor)
      p.vx = wasSliding
        ? Math.sign(p.dashDirX) * PHYSICS.DASH_SPEED * PHYSICS.DASH_DIAGONAL_SLIDE_MULT * 0.65
        : Math.sign(p.dashDirX) * PHYSICS.MOVE_SPEED * 0.9;
    } else {
      p.vx = 0;
    }

    if (p.dashDirY < 0) {
      // Tightly controlled upward dash exit (~90-96px total vertical lift, preserving 3-tile gates)
      p.vy = move.hitCeiling ? 0 : PHYSICS.DASH_UP_EXIT_VY;
    } else if (p.dashDirY > 0) {
      p.vy = hitSolidFloor ? 0 : Math.min(p.vy, PHYSICS.MOVE_SPEED * 1.15);
    } else {
      p.vy = 0;
    }
  }
}

export function updateNormalMovement(
  p: PlayerState,
  input: InputState,
  dt: number,
  room: RoomInstance,
  modifiers: ComputedBuildModifiers,
  _weaponDefs: Record<WeaponId, WeaponDef>,
): void {
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const isAttacking =
    p.attackPhase === 'windup' || p.attackPhase === 'active';
  const inHammerRecover =
    p.attackPhase === 'recover' && p.currentWeaponId === 'rail_hammer';
  const hammerRecoveryLocked = isHammerRecoveryLocked(p);
  const isHeavyGrounded =
    isAttacking &&
    p.currentWeaponId === 'rail_hammer' &&
    !p.currentAttackIsMorph &&
    p.currentChargeKind !== 'hammer_air_spin_slam' &&
    p.grounded;
  const inMeteorDive =
    p.currentChargeKind === 'blade_meteor' &&
    p.attackPhase === 'active' &&
    !p.meteorSlamTriggered &&
    !(p.activeHitbox?.pogoTriggered);
  const inHammerAirSpin =
    p.currentChargeKind === 'hammer_air_spin_slam' &&
    p.hammerAirStage === 'spin' &&
    p.attackPhase === 'active';
  const inHammerAirDive =
    p.currentChargeKind === 'hammer_air_spin_slam' &&
    p.hammerAirStage === 'dive' &&
    p.attackPhase === 'active';
  const inDashSlashActive =
    p.currentAttackIsDashSlash &&
    p.attackPhase === 'active' &&
    !(p.activeHitbox?.dashBounceTriggered);
  const prevVx = p.vx;

  // Update facing when free to turn (allowed while mobile charging; forbidden during Rail Hammer active & 75% lock)
  if (
    moveDir !== 0 &&
    !isAttacking &&
    !hammerRecoveryLocked &&
    p.wallJumpLockTimer <= 0 &&
    p.hurtLockTimer <= 0
  ) {
    p.facing = moveDir as Direction;
  }

  // Horizontal acceleration / deceleration
  const slowMult = p.slowTimer > 0 ? COMBAT.GRAVITY_SLOW_MULT : 1;
  let brakingNow = false;
  if (p.wallJumpLockTimer <= 0 && p.hurtLockTimer <= 0) {
    if (inMeteorDive || inHammerAirDive) {
      p.vx = moveToward(
        p.vx,
        moveDir * PHYSICS.MOVE_SPEED * (inHammerAirDive ? 0.2 : 0.3) * slowMult,
        PHYSICS.AIR_DECEL * 1.6 * dt,
      );
    } else if (inHammerAirSpin) {
      p.vx = moveToward(
        p.vx,
        moveDir * PHYSICS.MOVE_SPEED * 0.35 * slowMult,
        PHYSICS.AIR_ACCEL * 0.8 * dt,
      );
    } else if (inDashSlashActive) {
      const targetDashVx = p.dashSlashDirX * DASH_SLASH_CONFIG.speed * 0.58;
      p.vx = moveToward(p.vx, targetDashVx, PHYSICS.AIR_DECEL * 0.9 * dt);
    } else if (isHeavyGrounded || (inHammerRecover && hammerRecoveryLocked && p.grounded)) {
      // Heavy grounded hammer smash & first 75% of recovery root player firmly on ground
      const brakeMult = inHammerRecover ? 1.25 : 1;
      p.vx = moveToward(p.vx, 0, PHYSICS.GROUND_DECEL * brakeMult * dt);
    } else if (inHammerRecover && hammerRecoveryLocked && !p.grounded) {
      // First 75% of hammer recovery in air: lock horizontal movement firmly
      p.vx = moveToward(p.vx, 0, PHYSICS.AIR_DECEL * dt);
    } else if (inHammerRecover && !hammerRecoveryLocked) {
      // Final 25% of hammer recovery: slow heavy creep (~30% speed) while prying hammer up
      const targetVx = moveDir * PHYSICS.MOVE_SPEED * 0.3 * slowMult;
      if (p.grounded) {
        if (moveDir !== 0) {
          p.vx = moveToward(p.vx, targetVx, PHYSICS.GROUND_ACCEL * 0.5 * dt);
        } else {
          p.vx = moveToward(p.vx, 0, PHYSICS.GROUND_DECEL * dt);
        }
      } else {
        if (moveDir !== 0) {
          p.vx = moveToward(p.vx, targetVx, PHYSICS.AIR_ACCEL * 0.5 * dt);
        } else {
          p.vx = moveToward(p.vx, 0, PHYSICS.AIR_DECEL * dt);
        }
      }
    } else if (
      isAttacking &&
      ((p.attackPhase === 'active' && p.currentStep?.lungeVx) ||
        (p.currentAttackIsMorph && p.currentWeaponId === 'rail_hammer'))
    ) {
      // v4.0 Tightened ground attack lunge drag (0.72x) prevents floaty ice-skating during combos
      p.vx = moveToward(
        p.vx,
        moveDir * PHYSICS.MOVE_SPEED * 0.5 * slowMult,
        PHYSICS.GROUND_DECEL * PHYSICS.ATTACK_GROUND_DECEL_MULT * dt,
      );
    } else {
      const speedScale = p.isCharging
        ? p.chargeWeapon === 'rail_hammer'
          ? CHARGE_MOVE_SPEED_HAMMER
          : CHARGE_MOVE_SPEED_BLADE
        : isAttacking
          ? 0.6
          : 1;
      const targetVx = moveDir * PHYSICS.MOVE_SPEED * speedScale * slowMult;
      if (p.grounded) {
        if (moveDir !== 0) {
          const turning = p.vx !== 0 && Math.sign(p.vx) !== moveDir;
          const accel = turning
            ? PHYSICS.GROUND_ACCEL + PHYSICS.GROUND_DECEL * 0.6
            : PHYSICS.GROUND_ACCEL;
          p.vx = moveToward(p.vx, targetVx, accel * dt);

          // Sharp ground direction reversal dust burst
          if (
            turning &&
            Math.abs(prevVx) >= JUICE.STOP_DUST_SPEED_THRESHOLD &&
            p.stopDustCooldown <= 0
          ) {
            emitStopDust(p, prevVx);
          }
        } else {
          p.vx = moveToward(p.vx, 0, PHYSICS.GROUND_DECEL * dt);
          if (Math.abs(prevVx) >= JUICE.STOP_DUST_SPEED_THRESHOLD) {
            brakingNow = true;
            if (!p.wasBraking && p.stopDustCooldown <= 0) {
              emitStopDust(p, prevVx);
            }
          }
        }
      } else {
        if (moveDir !== 0) {
          p.vx = moveToward(p.vx, targetVx, PHYSICS.AIR_ACCEL * dt);
        } else {
          p.vx = moveToward(p.vx, 0, PHYSICS.AIR_DECEL * dt);
        }
      }
    }
  } else if (p.hurtLockTimer > 0 && p.grounded) {
    p.vx = moveToward(p.vx, 0, PHYSICS.GROUND_DECEL * 0.5 * dt);
  }
  p.wasBraking = brakingNow;

  // Coyote time & air jump refresh
  if (p.grounded) {
    p.coyoteTimer = PHYSICS.COYOTE_TIME_MS / 1000;
    p.airJumpsLeft = hasPlayerAbility(p, 'thruster_jump') ? 1 : 0;
    p.airSlashHangUsed = false;
  } else {
    p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
  }

  if (p.wallCoyoteTimer > 0) {
    p.wallCoyoteTimer = Math.max(0, p.wallCoyoteTimer - dt);
    if (p.wallCoyoteTimer === 0 && !p.wallSliding) {
      p.wallDir = 0;
    }
  }

  // Jump execution (Ground/Coyote -> Wall Jump -> Thruster Double Jump)
  // Blocked during Rail Hammer active & first 75% recovery lock (jumpBufferTimer still buffers near end of lock)
  if (
    p.jumpBufferTimer > 0 &&
    p.hurtLockTimer <= 0 &&
    !isHammerRecoveryLocked(p)
  ) {
    const center = getPlayerCenter(p);

    if (p.grounded || p.coyoteTimer > 0) {
      p.vy = PHYSICS.JUMP_VELOCITY;
      p.grounded = false;
      p.onOneWay = false;
      p.coyoteTimer = 0;
      p.jumpBufferTimer = 0;
      p.wallSliding = false;
      p.wallDir = 0;
      p.wallCoyoteTimer = 0;
      p.doubleJumpFlipTimer = 0;
      cancelSheathe(p, false);
      p.squash.impulse(JUICE.JUMP_SQUASH_X, JUICE.JUMP_SQUASH_Y);
      p.bus.emit('player:jump', {
        x: center.x,
        y: p.y + p.h,
        isDoubleJump: false,
        isWallJump: false,
      });
    } else if ((p.wallSliding || p.wallCoyoteTimer > 0) && p.wallDir !== 0) {
      const awayDir = -p.wallDir as Direction;
      p.vx = awayDir * PHYSICS.WALL_JUMP_VX;
      p.vy = PHYSICS.WALL_JUMP_VY;
      p.facing = awayDir;
      p.wallJumpLockTimer = PHYSICS.WALL_JUMP_LOCK_MS / 1000;
      p.wallSliding = false;
      p.wallDir = 0;
      p.wallCoyoteTimer = 0;
      p.jumpBufferTimer = 0;
      p.doubleJumpFlipTimer = 0;
      if (hasPlayerAbility(p, 'thruster_jump')) {
        const refreshed = p.airJumpsLeft < 1;
        p.airJumpsLeft = Math.max(p.airJumpsLeft, 1);
        if (refreshed) {
          emitThrusterRefreshFx(p, center.x, p.y + p.h - 4, awayDir);
        }
      }
      cancelSheathe(p, false);
      p.squash.impulse(JUICE.JUMP_SQUASH_X, JUICE.JUMP_SQUASH_Y);
      p.bus.emit('player:jump', {
        x: center.x,
        y: center.y,
        isDoubleJump: false,
        isWallJump: true,
      });
    } else if (hasPlayerAbility(p, 'thruster_jump') && p.airJumpsLeft > 0) {
      p.vy = PHYSICS.DOUBLE_JUMP_VELOCITY;
      p.airJumpsLeft -= 1;
      p.jumpBufferTimer = 0;
      p.wallSliding = false;
      p.doubleJumpAfterimageTimer = DOUBLE_JUMP_AFTERIMAGE_WINDOW_SEC;
      p.doubleJumpFlipTimer = DOUBLE_JUMP_FLIP_DURATION_SEC;
      p.doubleJumpJustStarted = true;
      cancelSheathe(p, false);
      p.squash.impulse(JUICE.DOUBLE_JUMP_SQUASH_X, JUICE.DOUBLE_JUMP_SQUASH_Y);
      p.bus.emit('player:jump', {
        x: center.x,
        y: p.y + p.h,
        isDoubleJump: true,
        isWallJump: false,
      });

      if (modifiers.doubleJumpShockwave > 0) {
        triggerDoubleJumpShockwave(p, modifiers);
      }
    }
  }

  // Variable jump height cut when jump button released while ascending
  if (input.jumpReleased && p.vy < 0 && !inDashSlashActive && !inHammerAirSpin) {
    p.vy *= PHYSICS.JUMP_CUT_MULTIPLIER;
  }

  // v4.0 / v8.0 Asymmetric jump gravity + 8-way dash-slash, cleave & hammer air spin-slam physics
  if (inHammerAirDive) {
    p.vy = HAMMER_AIR_SPIN_SLAM_CONFIG.diveVy;
  } else if (inMeteorDive) {
    p.vy = BLADE_CHARGE_CONFIG.meteor.diveVy;
  } else if (inHammerAirSpin) {
    p.vy = Math.min(45, p.vy + PHYSICS.GRAVITY * 0.22 * dt);
  } else if (inDashSlashActive) {
    if (p.dashSlashDirY < -0.7) {
      // Upward thrust: crisp controlled climb, damped smoothly so ceiling exit never clips
      p.vy = Math.min(
        PHYSICS.DASH_UP_EXIT_VY * 0.5,
        p.vy + PHYSICS.GRAVITY * 0.42 * dt,
      );
    } else if (p.dashSlashDirY > 0.25) {
      // Downward / diag-down thrust: sustain plunge momentum
      const targetDownVy = p.dashSlashDirY * DASH_SLASH_CONFIG.speed;
      p.vy = p.grounded
        ? 0
        : moveToward(p.vy, targetDownVy, PHYSICS.GRAVITY * 0.85 * dt);
    } else {
      p.vy = Math.min(75, p.vy + PHYSICS.GRAVITY * 0.2 * dt);
    }
  } else {
    const inMidAirCleave =
      !p.grounded &&
      p.attackPhase === 'active' &&
      p.currentChargeKind === 'blade_cleave';
    const inMidAirRisingCharge =
      !p.grounded &&
      p.attackPhase === 'active' &&
      p.currentChargeKind === 'blade_rising';
    const baseGravity =
      Math.abs(p.vy) < PHYSICS.APEX_VY_THRESHOLD
        ? PHYSICS.GRAVITY * PHYSICS.APEX_GRAVITY_MULT
        : p.vy < 0
          ? PHYSICS.GRAVITY
          : PHYSICS.GRAVITY * PHYSICS.FALL_GRAVITY_MULT;
    const grav = inMidAirCleave
      ? PHYSICS.GRAVITY * 0.25
      : inMidAirRisingCharge
        ? baseGravity * 0.45
        : baseGravity;
    const maxFall = inMidAirCleave ? 90 : PHYSICS.MAX_FALL_SPEED;
    p.vy = Math.min(maxFall, p.vy + grav * dt);
  }

  // Wall slide speed cap before movement resolution
  if (p.wallSliding && p.vy > PHYSICS.WALL_SLIDE_SPEED) {
    p.vy = PHYSICS.WALL_SLIDE_SPEED;
  }

  // Resolve tile movement
  const move = moveWithPhysics(p, dt, room, {
    isPhasing: false,
    dropThrough: p.dropThroughTimer > 0,
  });

  if (inDashSlashActive && p.dashSlashDirY < -0.7 && move.hitCeiling) {
    p.vy = 0;
  }

  p.grounded = move.grounded;
  p.onOneWay = move.onOneWay;

  handleTerrainSpecials(p, move, room);

  if (p.grounded) {
    p.coyoteTimer = PHYSICS.COYOTE_TIME_MS / 1000;
    p.airJumpsLeft = hasPlayerAbility(p, 'thruster_jump') ? 1 : 0;
    p.airSlashHangUsed = false;
    p.wallSliding = false;
    p.wallDir = 0;
    p.wallCoyoteTimer = 0;
    p.wallSlideSparkTimer = 0;
    p.doubleJumpFlipTimer = 0;

    // Trailing katana tip sparks while sprinting on ground (ONLY when katana is drawn!)
    if (
      p.attackPhase === 'none' &&
      p.activeWeapon === 'neon_blade' &&
      p.katanaStance === 'drawn' &&
      Math.abs(p.vx) > PHYSICS.MOVE_SPEED * 0.55
    ) {
      p.runBladeSparkTimer -= dt;
      if (p.runBladeSparkTimer <= 0) {
        p.runBladeSparkTimer =
          RUN_BLADE_SPARK_INTERVAL_SEC * (0.85 + Math.random() * 0.3);
        p.bus.emit('player:move_fx', {
          kind: 'run_blade_spark',
          x: p.x + p.w * 0.5 - p.facing * 18,
          y: p.y + p.h - 2,
          dir: (-p.facing) as Direction,
          color: PALETTE.NEON_CYAN,
          intensity: clamp(Math.abs(p.vx) / PHYSICS.MOVE_SPEED, 0.6, 1.25),
        });
      }
    } else {
      p.runBladeSparkTimer = 0;
    }
  } else {
    p.runBladeSparkTimer = 0;
    // Detect solid wall contact for wall-sliding
    const touchingSolidLeft =
      (move.hitWallLeft || isAdjacentToSolidWall(p, room, -1)) && input.left;
    const touchingSolidRight =
      (move.hitWallRight || isAdjacentToSolidWall(p, room, 1)) && input.right;

    if (
      p.vy > 0 &&
      p.wallJumpLockTimer <= 0 &&
      (touchingSolidLeft || touchingSolidRight)
    ) {
      const newlySliding = !p.wallSliding;
      p.wallSliding = true;
      p.airSlashHangUsed = false;
      p.wallDir = touchingSolidLeft ? -1 : 1;
      p.wallCoyoteTimer = WALL_COYOTE_SEC;
      p.doubleJumpFlipTimer = 0;
      p.vy = Math.min(p.vy, PHYSICS.WALL_SLIDE_SPEED);

      // v7.0 Wall Slide refreshes Double Jump immediately (micro-particle burst ONLY when actually refreshed)
      if (hasPlayerAbility(p, 'thruster_jump') && p.airJumpsLeft < 1) {
        p.airJumpsLeft = Math.max(p.airJumpsLeft, 1);
        emitThrusterRefreshFx(
    p,
          p.wallDir < 0 ? p.x + 2 : p.x + p.w - 2,
          p.y + p.h - 4,
          (-p.wallDir) as Direction,
        );
      }

      // Throttled wall-slide friction sparks kicking away from wall
      if (newlySliding) {
        p.wallSlideSparkTimer = 0;
      } else {
        p.wallSlideSparkTimer -= dt;
      }
      if (p.wallSlideSparkTimer <= 0) {
        p.wallSlideSparkTimer = WALL_SLIDE_SPARK_INTERVAL_SEC;
        const wallX = p.wallDir < 0 ? p.x : p.x + p.w;
        const sparkY = p.y + 7 + Math.random() * (p.h - 12);
        p.bus.emit('player:move_fx', {
          kind: 'wall_slide_spark',
          x: wallX,
          y: sparkY,
          dir: (-p.wallDir) as Direction,
          color: PALETTE.NEON_AMBER,
          intensity: 1,
        });
        p.bus.emit('player:wall_slide', {
          x: wallX,
          y: sparkY,
          wallDir: (p.wallDir < 0 ? -1 : 1) as Direction,
        });
      }
    } else {
      p.wallSliding = false;
      p.wallSlideSparkTimer = 0;
    }
  }

  // Tile hazards (laser gate & acid spikes)
  if (move.touchingLaser) {
    const kbDir = (move.hitWallRight ? -1 : move.hitWallLeft ? 1 : -p.facing) as Direction;
    takeDamage(p, COMBAT.LASER_GATE_DAMAGE, kbDir);
  } else if (move.touchingSpike) {
    takeDamage(p, COMBAT.HAZARD_SPIKE_DAMAGE, (-p.facing) as Direction);
  }
}

export function emitThrusterRefreshFx(p: PlayerState, x: number, y: number, dir: Direction): void {
  p.bus.emit('player:move_fx', {
    kind: 'dash_burst',
    x,
    y,
    dir,
    color: PALETTE.NEON_CYAN,
    intensity: 0.42,
  });
}

export function emitStopDust(p: PlayerState, prevVx: number): void {
  const slideDir: Direction = prevVx >= 0 ? 1 : -1;
  p.stopDustCooldown = STOP_DUST_COOLDOWN_SEC;
  p.bus.emit('player:move_fx', {
    kind: 'stop_dust',
    x: p.x + p.w * 0.5 + slideDir * 4,
    y: p.y + p.h,
    dir: slideDir,
    color: PALETTE.TEXT_DIM,
    intensity: clamp(Math.abs(prevVx) / PHYSICS.MOVE_SPEED, 0.5, 1.3),
  });
}

export function isAdjacentToSolidWall(p: PlayerState, room: RoomInstance, side: -1 | 1): boolean {
  const checkX = side < 0 ? p.x - 1.5 : p.x + p.w + 1.5;
  const col = worldToTile(checkX);
  const upperRow = worldToTile(p.y + 4);
  const lowerRow = worldToTile(p.y + p.h - 5);
  return (
    isSolidTile(getTileAt(room, col, upperRow)) &&
    isSolidTile(getTileAt(room, col, lowerRow))
  );
}

export function handleTerrainSpecials(
  p: PlayerState,
  move: PhysicsMoveResult,
  room: RoomInstance,
): boolean {
  if (move.steppedCrumbleTiles.length > 0) {
    for (const cell of move.steppedCrumbleTiles) {
      triggerCrumbleTile(room, cell.col, cell.row);
    }
  }

  if (move.hitJumpPad && p.jumpPadCooldown <= 0) {
    if (p.isDashing) {
      p.isDashing = false;
      p.dashTimer = 0;
      p.dashSlidingFloorOrCeiling = false;
    }
    if (
      p.currentChargeKind === 'hammer_air_spin_slam' ||
      p.currentChargeKind === 'blade_meteor'
    ) {
      cancelAttack(p);
    }
    p.vy = PHYSICS.JUMP_PAD_VY;
    p.grounded = false;
    p.onOneWay = false;
    p.coyoteTimer = 0;
    p.jumpPadCooldown = PHYSICS.JUMP_PAD_COOLDOWN_SEC;
    p.airJumpsLeft = p.unlockedAbilities.has('thruster_jump') ? 1 : 0;
    p.dashCooldown = 0;
    p.airSlashHangUsed = false;
    p.wallSliding = false;
    p.wallDir = 0;
    p.wallCoyoteTimer = 0;
    cancelSheathe(p, false);
    p.squash.impulse(0.72, 1.32);
    const center = getPlayerCenter(p);
    p.bus.emit('world:jump_pad', {
      x: center.x,
      y: center.y,
      entity: 'player',
    });
    return true;
  }

  return false;
}
