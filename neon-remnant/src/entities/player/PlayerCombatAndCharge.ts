import { breakCrackedWallsInRect } from '../../combat/Physics';
import {
  CHARGE_LEVEL_CONFIG,
  COMBAT,
  ENEMY_AI,
  KATANA_TIMING,
  PALETTE,
  PHYSICS,
} from '../../core/Config';
import type {
  AABB,
  AfterimageTint,
  ComputedBuildModifiers,
  InputState,
  PlayerPoseKey,
  RoomInstance,
  WeaponDef,
  WeaponId,
} from '../../types/game';
import {
  HAMMER_CHARGE_INTERVAL_SEC,
  DASH_SLASH_FORCED_AFTERIMAGES,
  CHARGE_CLEAVE_FORCED_AFTERIMAGES,
  CHARGE_RISING_FORCED_AFTERIMAGES,
  BLADE5_FORCED_AFTERIMAGES,
  BLADE3_SPIN_FORCED_AFTERIMAGES,
  HAMMER2_FORCED_AFTERIMAGES,
  MORPH_FORCED_AFTERIMAGES,
  CHIBURI_TRIGGER_PROGRESS,
} from './PlayerAttackDefs';
import {
  type PlayerState,
  getPlayerCenter,
  getAttackPhaseProgress,
  getWeaponAttackSpeedMult,
  isHammerRecoveryLocked,
} from './PlayerState';
import { resolveDashSlashPose, emitAfterimage } from './PlayerAnimAndJuice';
import {
  registerMeleeHit,
  updateHitboxParryWindowFlag,
  recordMeleeWhiff,
} from './PlayerComboAndResources';
import { triggerMeteorGroundImpact, syncActiveHitboxPosition } from './PlayerHitboxAndProjectiles';
import { emitHammerChargeFx, activateAttackFrames } from './PlayerAttackActivation';
import {
  triggerSecondaryMultiHit,
  beginMorphAttack,
  beginDashSlash,
  beginAttack,
  triggerDashSlashBounce,
} from './PlayerAttackExecution';
import {
  getChargeFillDuration,
  startChargeStance,
  releaseChargeAttack,
  enterHammerAirDive,
  triggerHammerAirLandingSlam,
} from './PlayerChargeAndUltimate';

export function updateCombat(
  p: PlayerState,
  input: InputState,
  dt: number,
  room: RoomInstance,
  modifiers: ComputedBuildModifiers,
  weaponDefs: Record<WeaponId, WeaponDef>,
): void {
  if (p.hurtLockTimer > 0) {
    p.activeHitbox = null;
    return;
  }

  // Track continuous attack hold duration (v8.0: short 0.22s post-release reset; holding smoothly enters charge even after normal swings)
  if (p.chargeCooldownTimer > 0) {
    p.attackHoldTimer = 0;
  } else if (input.attackPressed) {
    p.attackHoldTimer = dt;
  } else if (input.attackHeld) {
    p.attackHoldTimer += dt;
  } else if (!p.isCharging) {
    p.attackHoldTimer = 0;
  }

  // Active mobile free-charge stance handling (preserved seamlessly across Phase Dash!)
  if (p.isCharging) {
    if (input.attackReleased || !input.attackHeld) {
      const isFull = p.chargeFull || p.chargeProgress >= 1;
      const weaponId = p.chargeWeapon;
      p.isCharging = false;
      p.chargeProgress = 0;
      p.chargeFull = false;
      p.attackHoldTimer = 0;
      p.chargeFxTimer = 0;

      if (isFull) {
        if (p.isDashing) {
          p.isDashing = false;
          p.dashTimer = 0;
          p.dashSlidingFloorOrCeiling = false;
        }
        releaseChargeAttack(p, input, room, modifiers, weaponDefs, weaponId);
        return;
      } else {
        // Released before 100% full charge -> cancel charge cleanly & execute normal Combo Step 1 (if not dashing)
        const center = getPlayerCenter(p);
        p.bus.emit('player:charge_cancel', {
          x: center.x,
          y: center.y,
          weaponId,
        });
        if (!p.isDashing) {
          p.comboStep = 0;
          p.nextComboStep = 0;
          p.comboResetTimer = 0;
          p.attackBufferTimer = 0;
          p.activeHitbox = null;
          beginAttack(p, input, modifiers, weaponDefs);
        }
        return;
      }
    }

    const fillDuration = getChargeFillDuration(p, p.chargeWeapon, modifiers);
    const wasFull = p.chargeFull;
    p.chargeProgress = Math.min(1, p.chargeProgress + dt / fillDuration);
    if (!wasFull && p.chargeProgress >= 1) {
      p.chargeFull = true;
      const center = getPlayerCenter(p);
      p.squash.impulse(1.16, 0.86);
      p.bus.emit('player:charge_full', {
        x: center.x,
        y: center.y,
        facing: p.facing,
        weaponId: p.chargeWeapon,
        chargeLevel: p._chargeLevel,
      });
      p.bus.emit('camera:shake', {
        intensity: 2.2,
        durationMs: 90,
      });
    }

    p.chargeFxTimer -= dt;
    if (p.chargeFxTimer <= 0) {
      p.chargeFxTimer = p.chargeFull ? 0.055 : 0.085;
      const center = getPlayerCenter(p);
      const isHammerCharge = p.chargeWeapon === 'rail_hammer';
      const tierColor = CHARGE_LEVEL_CONFIG[p._chargeLevel].accentColor;
      p.bus.emit('player:move_fx', {
        kind: isHammerCharge ? 'hammer_overcharge' : 'blade_charge',
        x: center.x + (isHammerCharge ? -p.facing * 8 : p.facing * 4),
        y: center.y - 2,
        dir: p.facing,
        color: isHammerCharge
          ? p._chargeLevel >= 3
            ? tierColor
            : PALETTE.NEON_AMBER
          : p._chargeLevel >= 2
            ? tierColor
            : PALETTE.NEON_CYAN,
        intensity: 0.55 + p.chargeProgress * 0.85,
      });
    }

    p.activeHitbox = null;
    return;
  }

  // Enter mobile free-charge stance once attack has been held >= 0.20s AND short 0.22s reset is ready
  if (
    input.attackHeld &&
    p.chargeCooldownTimer <= 0 &&
    p.attackHoldTimer >= COMBAT.CHARGE_HOLD_THRESHOLD_SEC &&
    !p.isDashing &&
    !isHammerRecoveryLocked(p) &&
    (p.attackPhase === 'none' || p.attackPhase === 'recover')
  ) {
    startChargeStance(p, modifiers);
    return;
  }

  // Can begin a new attack:
  // - Rail Hammer: Hit 1 -> Hit 2 chains after 52% of Hit 1 recover (or within comboResetTimer); fresh Hit 1 respects hammerCooldownTimer
  // - Neon Blade: when idle or during late recover for snappy 5-hit combo flow
  const canChainHammer2 =
    p.activeWeapon === 'rail_hammer' &&
    p.nextComboStep === 1 &&
    p.comboResetTimer > 0 &&
    ((p.attackPhase === 'recover' &&
      p.currentWeaponId === 'rail_hammer' &&
      p.currentStepIndex === 0 &&
      !p.currentAttackIsCharge &&
      !p.currentAttackIsMorph &&
      getAttackPhaseProgress(p) >= COMBAT.HAMMER_COMBO2_CHAIN_LOCK_RATIO) ||
      p.attackPhase === 'none');
  const canStartAttack =
    p.activeWeapon === 'rail_hammer'
      ? canChainHammer2 || (p.attackPhase === 'none' && p.hammerCooldownTimer <= 0)
      : p.attackPhase === 'none' ||
        (p.attackPhase === 'recover' &&
          !isHammerRecoveryLocked(p) &&
          p.attackTimer <= 0.04);

  // v8.0 8-Way Phase Dash-Slash: Attack during Phase Dash OR within endDirectionBufferSec (0.10s) post-dash window
  if (p.attackBufferTimer > 0 && p.activeWeapon === 'neon_blade') {
    if (p.isDashing || (p.postDashSlashWindow > 0 && canStartAttack)) {
      beginDashSlash(p, input, room, modifiers, weaponDefs);
      p.attackBufferTimer = 0;
      return;
    }
  }

  if (p.isDashing) {
    p.activeHitbox = null;
    return;
  }

  // v3.0 Quick-Swap Morph Attack: press attack within 0.24s of weapon swap
  const canStartMorph =
    p.attackPhase === 'none' ||
    (p.attackPhase === 'recover' && !isHammerRecoveryLocked(p));
  if (p.attackBufferTimer > 0 && p.morphSwapWindow > 0 && canStartMorph) {
    beginMorphAttack(p, input, room, modifiers, weaponDefs);
    p.morphSwapWindow = 0;
    p.attackBufferTimer = 0;
    return;
  }

  if (p.attackBufferTimer > 0 && canStartAttack) {
    beginAttack(p, input, modifiers, weaponDefs);
    p.attackBufferTimer = 0;
  }

  if (p.attackPhase === 'none' || !p.currentStep) {
    p.activeHitbox = null;
    return;
  }

  p.attackTimer -= dt;
  const speedMult = getWeaponAttackSpeedMult(p, p.currentWeaponId, modifiers);

  // Emit periodic amber centripetal charge arcs toward hammer head during windup
  if (p.attackPhase === 'windup' && p.currentWeaponId === 'rail_hammer') {
    p.hammerChargeTimer -= dt;
    if (p.hammerChargeTimer <= 0) {
      p.hammerChargeTimer += HAMMER_CHARGE_INTERVAL_SEC;
      emitHammerChargeFx(p);
    }
  }

  let activatedThisTick = false;
  if (p.attackPhase === 'windup' && p.attackTimer <= 0) {
    activateAttackFrames(p, room, modifiers, speedMult);
    activatedThisTick = true;
  }

  if (p.attackPhase === 'active') {
    if (p.activeHitbox) {
      if (!activatedThisTick) {
        p.activeHitbox.activeElapsedSec =
          (p.activeHitbox.activeElapsedSec ?? 0) + dt;
      }
      updateHitboxParryWindowFlag(p, p.activeHitbox);
    }

    // v8.0 Blade Hit 4 automatic X-cross second slash ('blade_combo_4_b') with fresh hit-ID
    if (p.multiHitRemaining > 0) {
      p.multiHitTimer -= dt;
      if (p.multiHitTimer <= 0) {
        triggerSecondaryMultiHit(p, room, speedMult);
      }
    }

    syncActiveHitboxPosition(p);

    // v8.0 Rail Hammer 3-Stage Aerial Spin Slam state machine (spin -> dive -> slam)
    if (p.currentChargeKind === 'hammer_air_spin_slam') {
      if (p.hammerAirStage === 'spin') {
        p.hammerAirSpinTimer -= dt;
        p.attackTimer = Math.max(0.01, p.hammerAirSpinTimer);
        if (p.hammerAirSpinTimer <= 0) {
          if (p.grounded) {
            triggerHammerAirLandingSlam(p, room, modifiers, speedMult);
          } else {
            enterHammerAirDive(p);
          }
        }
      } else if (p.hammerAirStage === 'dive') {
        p.hammerAirDiveTimer -= dt;
        p.attackTimer = Math.max(0.05, p.hammerAirDiveTimer);
        if (p.grounded || p.hammerAirDiveTimer <= 0) {
          triggerHammerAirLandingSlam(p, room, modifiers, speedMult);
        }
      }
    }

    // v3.0 Aerial Meteor Dive: landing on solid ground triggers shockwave + ground crack + twin surge waves
    if (
      p.currentChargeKind === 'blade_meteor' &&
      !p.meteorSlamTriggered &&
      !(p.activeHitbox?.pogoTriggered) &&
      p.grounded
    ) {
      triggerMeteorGroundImpact(p);
      p.attackTimer = Math.min(p.attackTimer, 0.045);
    }

    // Continuously check cracked wall breaks throughout active frames (Rail Hammer ONLY!)
    if (
      p.currentWeaponId === 'rail_hammer' &&
      p.currentStep.breaksCrackedWall &&
      p.activeHitbox
    ) {
      const expanded: AABB = {
        x: p.activeHitbox.rect.x - 4,
        y: p.activeHitbox.rect.y - 4,
        w: p.activeHitbox.rect.w + 8,
        h: p.activeHitbox.rect.h + 8,
      };
      const broken = breakCrackedWallsInRect(room, expanded, p.bus);
      if (broken > 0) {
        registerMeleeHit(p, { isDestructible: true });
        p.bus.emit('camera:shake', {
          intensity: 5.5,
          durationMs: 160,
          dirX: p.facing,
        });
      }
    }

    if (p.attackTimer <= 0) {
      // Clamp upward 8-way dash-slash exit velocity cleanly so recovery stays crisp & ceiling-safe
      if (
        p.currentAttackIsDashSlash &&
        p.dashSlashDirY < -0.7 &&
        p.vy < PHYSICS.DASH_UP_EXIT_VY
      ) {
        p.vy = PHYSICS.DASH_UP_EXIT_VY;
      }

      // Ensure all forced afterimages have been emitted before leaving burst lunges/cleaves
      if (
        p.currentChargeKind === 'blade_cleave' &&
        p.chargeForcedEmitted < CHARGE_CLEAVE_FORCED_AFTERIMAGES
      ) {
        while (p.chargeForcedEmitted < CHARGE_CLEAVE_FORCED_AFTERIMAGES) {
          const tint: AfterimageTint =
            p._chargeLevel >= 3
              ? p.chargeForcedEmitted % 2 === 0
                ? 'magenta'
                : 'cyan'
              : p.chargeForcedEmitted % 2 === 0
                ? 'cyan'
                : 'magenta';
          emitAfterimage(
    p,
            tint,
            'bladeChargeCleave',
            Math.min(2, p.chargeForcedEmitted),
          );
          p.chargeForcedEmitted += 1;
        }
      } else if (
        p.currentChargeKind === 'blade_rising' &&
        p.chargeForcedEmitted < CHARGE_RISING_FORCED_AFTERIMAGES
      ) {
        while (p.chargeForcedEmitted < CHARGE_RISING_FORCED_AFTERIMAGES) {
          const tint: AfterimageTint = p.chargeForcedEmitted % 2 === 0 ? 'cyan' : 'magenta';
          emitAfterimage(p, tint, 'bladeChargeUpRelease', p.chargeForcedEmitted === 0 ? 0 : 1);
          p.chargeForcedEmitted += 1;
        }
      } else if (
        p.currentAttackIsMorph &&
        p.morphForcedEmitted < MORPH_FORCED_AFTERIMAGES
      ) {
        const morphPose: PlayerPoseKey =
          p.currentWeaponId === 'rail_hammer' ? 'hammerMorphSlam' : 'bladeMorphSlash';
        while (p.morphForcedEmitted < MORPH_FORCED_AFTERIMAGES) {
          emitAfterimage(
    p,
            p.currentWeaponId === 'rail_hammer' ? 'amber' : 'cyan',
            morphPose,
            p.morphForcedEmitted === 0 ? 0 : 1,
          );
          p.morphForcedEmitted += 1;
        }
      } else if (
        p.currentAttackIsDashSlash &&
        p.dashSlashForcedEmitted < DASH_SLASH_FORCED_AFTERIMAGES
      ) {
        const dashPose = resolveDashSlashPose(p);
        while (p.dashSlashForcedEmitted < DASH_SLASH_FORCED_AFTERIMAGES) {
          const tint: AfterimageTint = p.dashSlashForcedEmitted % 2 === 0 ? 'cyan' : 'magenta';
          emitAfterimage(p, tint, dashPose, p.dashSlashForcedEmitted === 0 ? 0 : 1);
          p.dashSlashForcedEmitted += 1;
        }
      } else if (
        p.currentWeaponId === 'neon_blade' &&
        !p.currentAttackIsAirSlash &&
        !p.currentAttackIsUpSlash &&
        !p.currentAttackIsDownSlash &&
        !p.currentAttackIsCharge &&
        !p.currentAttackIsMorph
      ) {
        if (
          p.currentStepIndex === 2 &&
          p.blade3ForcedEmitted < BLADE3_SPIN_FORCED_AFTERIMAGES
        ) {
          while (p.blade3ForcedEmitted < BLADE3_SPIN_FORCED_AFTERIMAGES) {
            const tint: AfterimageTint = p.blade3ForcedEmitted % 2 === 0 ? 'cyan' : 'magenta';
            emitAfterimage(p, tint, 'blade3Active', p.blade3ForcedEmitted === 0 ? 0 : 1);
            p.blade3ForcedEmitted += 1;
          }
        } else if (
          p.currentStepIndex === 4 &&
          p.blade5ForcedEmitted < BLADE5_FORCED_AFTERIMAGES
        ) {
          while (p.blade5ForcedEmitted < BLADE5_FORCED_AFTERIMAGES) {
            const tint: AfterimageTint = p.blade5ForcedEmitted % 2 === 0 ? 'cyan' : 'magenta';
            emitAfterimage(p, tint, 'blade5Active', p.blade5ForcedEmitted === 0 ? 0 : 1);
            p.blade5ForcedEmitted += 1;
          }
        }
      } else if (
        p.currentWeaponId === 'rail_hammer' &&
        !p.currentAttackIsCharge &&
        !p.currentAttackIsMorph &&
        p.currentStepIndex === 1 &&
        p.hammer2ForcedEmitted < HAMMER2_FORCED_AFTERIMAGES
      ) {
        while (p.hammer2ForcedEmitted < HAMMER2_FORCED_AFTERIMAGES) {
          emitAfterimage(p, 'amber', 'hammer2Active', p.hammer2ForcedEmitted === 0 ? 0 : 1);
          p.hammer2ForcedEmitted += 1;
        }
      }

      // v7.0 Hit-Confirm vs Whiff check (applied once at active -> recover transition; respects multi-hit confirm)
      const finishedHitbox = p.activeHitbox;
      const hitConfirmedOrDeflected =
        p.swingHitConfirmedAny ||
        Boolean(
          finishedHitbox &&
            (finishedHitbox.hitConfirmed || (finishedHitbox.deflectCount ?? 0) > 0),
        );
      const isWhiff = finishedHitbox !== null && !hitConfirmedOrDeflected;
      if (isWhiff) {
        recordMeleeWhiff(p);
      }

      let recoverSec =
        p.currentWeaponId === 'rail_hammer'
          ? Math.max(0.24, (p.currentStep.recoveryMs / 1000) / Math.sqrt(speedMult))
          : (p.currentStep.recoveryMs / 1000) / speedMult;
      if (p.currentWeaponId === 'neon_blade' && isWhiff) {
        recoverSec += KATANA_TIMING.WHIFF_RECOVERY_PENALTY_SEC;
      }
      if (
        p.currentWeaponId === 'neon_blade' &&
        p.currentAttackIsUpSlash &&
        p.consecutiveUpSlashes >= 3
      ) {
        recoverSec += 0.14;
      }

      p.isChiburiRecovering = Boolean(
        p.currentWeaponId === 'neon_blade' &&
          !p.currentAttackIsDashSlash &&
          !p.currentAttackIsAirSlash &&
          !p.currentAttackIsUpSlash &&
          !p.currentAttackIsDownSlash &&
          !p.currentAttackIsCharge &&
          !p.currentAttackIsMorph &&
          p.currentStep.hasChiburiRecover,
      );
      p.chiburiEmitted = false;
      p.multiHitRemaining = 0;
      p.multiHitTimer = 0;
      p.swingHitConfirmedAny = false;

      p.attackPhase = 'recover';
      p.attackPhaseDuration = recoverSec;
      p.attackTimer = recoverSec;
      p.activeHitbox = null;
    }
  } else if (p.attackPhase === 'recover') {
    // v8.0 Blade Hit 5 Chiburi flick spark & event during 3-frame recovery
    if (
      p.isChiburiRecovering &&
      !p.chiburiEmitted &&
      getAttackPhaseProgress(p) >= CHIBURI_TRIGGER_PROGRESS
    ) {
      p.chiburiEmitted = true;
      const center = getPlayerCenter(p);
      p.bus.emit('player:chiburi', {
        x: center.x + p.facing * 12,
        y: center.y - 4,
        facing: p.facing,
      });
      p.bus.emit('player:move_fx', {
        kind: 'chiburi_spark',
        x: center.x + p.facing * 16,
        y: center.y - 6,
        dir: p.facing,
        color: PALETTE.NEON_CYAN,
        intensity: 1,
      });
    }

    if (p.attackTimer <= 0) {
      const finishedWeapon = p.currentWeaponId;
      p.attackPhase = 'none';
      p.attackPhaseDuration = 0;
      p.currentStep = null;
      p.currentAttackIsDashSlash = false;
      p.currentAttackIsAirSlash = false;
      p.currentAttackIsUpSlash = false;
      p.currentAttackIsDownSlash = false;
      p.currentAttackIsDrawSlash = false;
      p.currentAttackIsAltSwing = false;
      p.currentAttackIsMorph = false;
      p.currentAttackIsCharge = false;
      p.currentAttackIsFullCharge = false;
      p.currentChargeRatio = 0;
      p.currentChargeKind = 'none';
      p.currentRisingWaveDamage = 0;
      p.meteorSlamTriggered = false;
      p.hammerAirStage = 'none';
      p.hammerAirSpinTimer = 0;
      p.hammerAirDiveTimer = 0;
      p.isChiburiRecovering = false;
      p.chiburiEmitted = false;
      p.multiHitRemaining = 0;
      p.multiHitTimer = 0;
      p.multiHitIndex = 0;
      p.multiHitTotal = 1;
      p.swingHitConfirmedAny = false;
      p.activeHitbox = null;
      if (finishedWeapon === 'neon_blade' && p.katanaStance === 'drawn') {
        p.sheatheDelayRemaining = COMBAT.SHEATHE_IDLE_DELAY_SEC;
      }
    }
  }
}

export function triggerPogoBounce(
  p: PlayerState,
  impactX: number,
  impactY: number,
  source: 'enemy' | 'bullet',
  targetEnemyId?: string,
): void {
  if (p.dead) return;

  // v8.0 Intercept downward/diag-down 8-way dash-slash into dedicated dash-slash bounce (vy = -285, zero duplicate)
  if (p.currentAttackIsDashSlash && p.dashSlashDirY > 0.25) {
    if (p.activeHitbox && !p.activeHitbox.dashBounceTriggered) {
      triggerDashSlashBounce(p, source);
    }
    return;
  }

  const isMeteorBounce =
    p.currentChargeKind === 'blade_meteor' && p.attackPhase === 'active';

  // v6.0 Consecutive same-target pogo decay (starting from 3rd consecutive hit before landing)
  let pogoDecayMult = 1;
  if (source === 'enemy' && targetEnemyId) {
    if (targetEnemyId === p.lastPogoTargetId) {
      p.consecutiveSameTargetPogos += 1;
    } else {
      p.lastPogoTargetId = targetEnemyId;
      p.consecutiveSameTargetPogos = 1;
    }
    if (p.consecutiveSameTargetPogos >= ENEMY_AI.PLAYER_POGO_DECAY_START_HIT) {
      const decayPower =
        p.consecutiveSameTargetPogos - (ENEMY_AI.PLAYER_POGO_DECAY_START_HIT - 1);
      pogoDecayMult = Math.max(
        0.45,
        Math.pow(ENEMY_AI.PLAYER_POGO_DECAY_MULT, decayPower),
      );
    }
  } else if (source === 'bullet') {
    p.lastPogoTargetId = null;
    p.consecutiveSameTargetPogos = 0;
  }

  const baseBounceVy = isMeteorBounce ? -445 : COMBAT.POGO_BOUNCE_VY;
  p.vy = baseBounceVy * pogoDecayMult;
  p.grounded = false;
  p.onOneWay = false;
  p.airSlashHangUsed = false;
  p.wallSliding = false;
  p.wallDir = 0;
  p.wallCoyoteTimer = 0;
  p.coyoteTimer = 0;
  p.doubleJumpFlipTimer = 0;
  p.squash.impulse(isMeteorBounce ? 0.78 : 0.84, isMeteorBounce ? 1.26 : 1.18);
  p.bus.emit('player:pogo_bounce', {
    x: impactX,
    y: impactY,
    facing: p.facing,
    source,
  });

  if (isMeteorBounce) {
    p.attackTimer = Math.min(p.attackTimer, 0.06);
    p.bus.emit('combat:shockwave', {
      x: impactX,
      y: impactY,
      radius: 76,
      color: PALETTE.NEON_CYAN,
    });
    p.bus.emit('camera:shake', {
      intensity: 5.5,
      durationMs: 140,
      dirY: -1,
    });
  }

  if (p.cachedPogoResetsDash && p.pogoDashResetCooldown <= 0) {
    p.dashCooldown = 0;
    p.pogoDashResetCooldown = COMBAT.POGO_DASH_RESET_ICD_SEC;
    const center = getPlayerCenter(p);
    p.bus.emit('vfx:floating_text', {
      x: center.x,
      y: p.y - 10,
      text: '冲刺刷新!',
      color: PALETTE.ACID_GREEN,
      size: 'md',
      lifeMs: 750,
      vy: -36,
    });
  }
}

export * from './PlayerAttackActivation';
export * from './PlayerAttackExecution';
export * from './PlayerChargeAndUltimate';
export * from './PlayerHitboxAndProjectiles';
