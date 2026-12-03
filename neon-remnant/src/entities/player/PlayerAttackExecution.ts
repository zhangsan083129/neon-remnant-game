import {
  COMBAT,
  DASH_SLASH_CONFIG,
  DEFLECT_CAPACITOR_CONFIG,
  PALETTE,
  SLASH_TANGENT_ANGLES,
} from '../../core/Config';
import type {
  AttackDirection,
  ComputedBuildModifiers,
  InputState,
  RoomInstance,
  SlashStyle,
  WeaponAttackStep,
  WeaponDef,
  WeaponId,
} from '../../types/game';
import {
  HAMMER_CHARGE_INTERVAL_SEC,
  DRAW_SLASH_STARTUP_MS,
  DASH_SLASH_STEP,
  UP_SLASH_STEP,
  UP_SLASH_ALT_STEP,
  DOWN_SLASH_STEP,
  DOWN_SLASH_ALT_STEP,
  BLADE_MORPH_SLASH_STEP,
  HAMMER_MORPH_SLAM_STEP,
} from './PlayerAttackDefs';
import {
  type PlayerState,
  getPlayerCenter,
  getWeaponAttackSpeedMult,
} from './PlayerState';
import {
  cancelSheathe,
  getHipTsubaWorldPos,
  emitAfterimage,
} from './PlayerAnimAndJuice';
import { getActionComboDamageMult, updateHitboxParryWindowFlag } from './PlayerComboAndResources';
import {
  resolveSlashStyle,
  probeGroundY,
  computeAttackRect,
} from './PlayerHitboxAndProjectiles';
import { emitHammerChargeFx, activateAttackFrames } from './PlayerAttackActivation';

export function triggerSecondaryMultiHit(p: PlayerState, room: RoomInstance, speedMult: number): void {
  const step = p.currentStep;
  const prevHitbox = p.activeHitbox;
  if (!step) {
    p.multiHitRemaining = 0;
    return;
  }

  if (
    prevHitbox &&
    (prevHitbox.hitConfirmed || (prevHitbox.deflectCount ?? 0) > 0)
  ) {
    p.swingHitConfirmedAny = true;
  }

  p.multiHitIndex += 1;
  p.multiHitRemaining = Math.max(0, p.multiHitRemaining - 1);
  if (p.multiHitRemaining > 0) {
    p.multiHitTimer =
      ((step.multiHitIntervalMs ?? 56) / 1000) / Math.sqrt(speedMult);
  }

  const secStyle: SlashStyle =
    step.secondarySlashStyle ??
    resolveSlashStyle(p, p.currentWeaponId, p.currentStepIndex, step);
  const secRightAngle =
    step.secondaryTangentAngle ?? SLASH_TANGENT_ANGLES[secStyle];
  const secAngle = p.facing === 1 ? secRightAngle : Math.PI - secRightAngle;
  const rect = computeAttackRect(p, step);

  // Subtle crisp second-slash step impulse
  if (step.lungeVx > 0) {
    p.vx = p.facing * Math.round(step.lungeVx * 0.65);
  }
  p.squash.impulse(1.12, 0.9);

  p.activeHitbox = {
    id: `p_atk_${++p.attackSeq}`,
    source: 'player',
    rect,
    damage: p.currentAttackDamage,
    knockback: {
      x: step.knockback.x * p.facing,
      y: step.knockback.y,
    },
    hitstopMs: step.hitstopMs,
    shakeIntensity: step.shakeIntensity,
    facing: p.facing,
    weaponId: p.currentWeaponId,
    comboStep: p.currentStepIndex,
    slashStyle: secStyle,
    slashAngle: secAngle,
    isCrit: Boolean(step.isCrit),
    isFinisher: Boolean(step.isFinisher),
    breaksShield: false,
    breaksCrackedWall: false,
    isHeavy: false,
    isDashSlash: false,
    isAirSlash: false,
    canDeflect: p.currentWeaponId === 'neon_blade',
    attackDir: p.attackDir,
    isDrawSlash: false,
    pogoTriggered: false,
    isAltSwing: true,
    isChargeAttack: false,
    isFullCharge: false,
    isMorphAttack: false,
    poiseDamage: step.poiseDamage ?? COMBAT.POISE_DMG_BLADE_LIGHT,
    swingId: prevHitbox?.swingId ?? `p_swing_${++p.swingSeq}`,
    activeElapsedSec: prevHitbox?.activeElapsedSec ?? 0,
    parryWindowSec:
      prevHitbox?.parryWindowSec ?? DEFLECT_CAPACITOR_CONFIG.ACTIVE_PARRY_WINDOW_SEC,
    inParryWindow: false,
    deflectCount: prevHitbox?.deflectCount ?? 0,
    capacitorConsumed: prevHitbox?.capacitorConsumed ?? false,
    hitConfirmed: p.swingHitConfirmedAny,
    comboGained: prevHitbox?.comboGained ?? false,
    deflectedBossStaggerAccum: prevHitbox?.deflectedBossStaggerAccum ?? 0,
    multiHitIndex: p.multiHitIndex,
    multiHitTotal: p.multiHitTotal,
    hitEntityIds: new Set<string>(),
  };
  updateHitboxParryWindowFlag(p, p.activeHitbox);

  const center = getPlayerCenter(p);
  const probedGroundY = probeGroundY(p, room, center.x + p.facing * 20);
  p.bus.emit('player:attack', {
    x: center.x,
    y: center.y,
    facing: p.facing,
    weaponId: p.currentWeaponId,
    comboStep: p.currentStepIndex,
    isCrit: Boolean(step.isCrit || p.postDashCritReady),
    slashStyle: secStyle,
    tangentAngle: secAngle,
    groundY: probedGroundY ?? undefined,
    grounded: p.grounded,
    attackDir: p.attackDir,
    isAltSwing: true,
    multiHitIndex: p.multiHitIndex,
  });
}

export function beginMorphAttack(
  p: PlayerState,
  input: InputState,
  room: RoomInstance,
  modifiers: ComputedBuildModifiers,
  weaponDefs: Record<WeaponId, WeaponDef>,
): void {
  const weaponId = p.activeWeapon;
  const def = weaponDefs[weaponId];
  if (!def) return;

  const wasSheathed = weaponId === 'neon_blade' && p.katanaStance === 'sheathed';
  cancelSheathe(p, false);
  p.doubleJumpFlipTimer = 0;

  if (input.left && !input.right) {
    p.facing = -1;
  } else if (input.right && !input.left) {
    p.facing = 1;
  }

  const speedMult = getWeaponAttackSpeedMult(p, weaponId, modifiers);
  const isHammerMorph = weaponId === 'rail_hammer';
  const step = isHammerMorph ? HAMMER_MORPH_SLAM_STEP : BLADE_MORPH_SLASH_STEP;

  p.currentWeaponId = weaponId;
  p.currentStep = step;
  p.currentStepIndex = 0;
  p.attackDir = p.facing === 1 ? 'right' : 'left';
  p.currentAttackIsDashSlash = false;
  p.currentAttackIsAirSlash = false;
  p.currentAttackIsUpSlash = false;
  p.consecutiveUpSlashes = 0;
  p.currentAttackIsDownSlash = false;
  p.currentAttackIsDrawSlash = !isHammerMorph && (wasSheathed || true);
  p.currentAttackIsAltSwing = false;
  p.currentAttackIsMorph = true;
  p.currentAttackIsCharge = false;
  p.currentAttackIsFullCharge = false;
  p.currentChargeRatio = 0;
  p.currentChargeKind = 'none';
  p.currentRisingWaveDamage = 0;
  p.meteorSlamTriggered = false;
  p.morphForcedEmitted = 0;
  p.chargeForcedEmitted = 0;
  p.blade3ForcedEmitted = 0;
  p.dashSlashForcedEmitted = 0;

  if (!isHammerMorph) {
    p.katanaStance = 'drawn';
    p.sheatheDelayRemaining = COMBAT.SHEATHE_IDLE_DELAY_SEC;
    p.comboStep = 0;
    p.nextComboStep = 1;
  } else {
    p.comboStep = 0;
    p.nextComboStep = 0;
  }
  p.comboResetTimer = def.comboResetMs / 1000;
  // v1.1 Clean base damage contract: baseDamage * stepMult * actionCombo (unified bonusPool resolved once in damageEnemy)
  p.currentAttackDamage = Math.max(
    1,
    Math.round(def.baseDamage * step.damageMult * getActionComboDamageMult(p)),
  );
  p.animTime = 0;

  const center = getPlayerCenter(p);
  p.bus.emit('player:morph_attack', {
    x: center.x,
    y: center.y,
    facing: p.facing,
    fromWeapon: p.morphFromWeapon,
    toWeapon: weaponId,
    slashStyle: step.slashStyle ?? (isHammerMorph ? 'hammer_morph_slam' : 'blade_morph_slash'),
  });

  if (!isHammerMorph) {
    // Instant draw horizontal cleave canceling hammer end-lag
    const tsuba = getHipTsubaWorldPos(p, p.tsubaBuf);
    p.bus.emit('player:draw_slash', {
      x: tsuba.x,
      y: tsuba.y,
      facing: p.facing,
      attackDir: p.attackDir,
    });
    activateAttackFrames(p, room, modifiers, speedMult);
  } else {
    // v1.1 Balanced leaping slam (145ms startup + forward hop + writes standard hammer swing cooldown)
    p.hammerCooldownTimer = COMBAT.HAMMER_SWING_COOLDOWN_SEC;
    const windupSec = (step.startupMs / 1000) / Math.sqrt(speedMult);
    p.attackPhase = 'windup';
    p.attackPhaseDuration = windupSec;
    p.attackTimer = windupSec;
    p.activeHitbox = null;
    p.vx = p.facing * 200;
    if (p.grounded) {
      p.vy = -195;
      p.grounded = false;
      p.onOneWay = false;
    }
    p.squash.impulse(0.86, 1.16);
    p.hammerChargeTimer = HAMMER_CHARGE_INTERVAL_SEC;
    emitHammerChargeFx(p);
    emitAfterimage(p, 'amber', 'hammerMorphSlam', 0);
    p.morphForcedEmitted = 1;
    p.bus.emit('player:attack_windup', {
      x: center.x,
      y: center.y,
      facing: p.facing,
      weaponId,
      comboStep: 0,
      durationMs: Math.round(windupSec * 1000),
    });
  }
}

export function beginDashSlash(
  p: PlayerState,
  input: InputState,
  room: RoomInstance,
  modifiers: ComputedBuildModifiers,
  weaponDefs: Record<WeaponId, WeaponDef>,
): void {
  const def = weaponDefs.neon_blade;
  if (!def) return;

  const wasDashing = p.isDashing;

  // Smoothly cancel remaining phase dash while preserving brief lunge grace invulnerability
  p.isDashing = false;
  p.dashTimer = 0;
  p.dashSlidingFloorOrCeiling = false;
  p.postDashSlashWindow = 0;
  p.doubleJumpFlipTimer = 0;
  const wasSheathed = p.katanaStance === 'sheathed';
  cancelSheathe(p, false);
  p.invulnTimer = Math.max(p.invulnTimer, DASH_SLASH_CONFIG.graceInvulnSec);

  // v8.0 True 8-Way Dash-Slash unit vector (allows smooth direction adjustment within 100ms post-dash buffer!)
  let dirX = p.dashDirX;
  let dirY = p.dashDirY;
  const rawDx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const rawDy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  if (!wasDashing && (rawDx !== 0 || rawDy !== 0)) {
    const len = Math.hypot(rawDx, rawDy) || 1;
    dirX = rawDx / len;
    dirY = rawDy / len;
  }
  const dLen = Math.hypot(dirX, dirY);
  if (dLen < 0.01) {
    dirX = p.facing;
    dirY = 0;
  } else {
    dirX /= dLen;
    dirY /= dLen;
  }

  p.dashSlashDirX = dirX;
  p.dashSlashDirY = dirY;
  p.dashSlashAngle = Math.atan2(dirY, dirX);
  if (Math.abs(dirX) > 0.1) {
    p.facing = dirX > 0 ? 1 : -1;
  }

  const speedMult = getWeaponAttackSpeedMult(p, 'neon_blade', modifiers);
  p.currentWeaponId = 'neon_blade';
  p.currentStep = DASH_SLASH_STEP;
  p.currentStepIndex = 4;
  p.comboStep = 4;
  p.nextComboStep = 0;
  p.comboResetTimer = def.comboResetMs / 1000;
  p.currentAttackDamage = Math.max(
    1,
    Math.round(
      def.baseDamage * DASH_SLASH_STEP.damageMult * getActionComboDamageMult(p),
    ),
  );
  p.attackDir =
    dirY < -0.5 ? 'up' : dirY > 0.25 ? 'down' : p.facing === 1 ? 'right' : 'left';
  p.currentAttackIsDashSlash = true;
  p.currentAttackIsAirSlash = false;
  p.currentAttackIsUpSlash = false;
  p.consecutiveUpSlashes = 0;
  p.currentAttackIsDownSlash = false;
  p.currentAttackIsDrawSlash = wasSheathed;
  p.currentAttackIsAltSwing = false;
  p.currentAttackIsMorph = false;
  p.currentAttackIsCharge = false;
  p.currentAttackIsFullCharge = false;
  p.currentChargeRatio = 0;
  p.currentChargeKind = 'none';
  p.currentRisingWaveDamage = 0;
  p.meteorSlamTriggered = false;
  p.hammerAirStage = 'none';
  p.isChiburiRecovering = false;
  p.chiburiEmitted = false;
  p.multiHitRemaining = 0;
  p.multiHitTimer = 0;
  p.multiHitIndex = 0;
  p.multiHitTotal = 1;
  p.swingHitConfirmedAny = false;
  p.katanaStance = 'drawn';
  p.sheatheDelayRemaining = COMBAT.SHEATHE_IDLE_DELAY_SEC;
  p.blade3ForcedEmitted = 0;
  p.blade5ForcedEmitted = 0;
  p.hammer2ForcedEmitted = 0;
  p.dashSlashForcedEmitted = 0;
  p.chargeForcedEmitted = 0;
  p.morphForcedEmitted = 0;
  p.animTime = 0;

  if (wasSheathed) {
    const tsuba = getHipTsubaWorldPos(p, p.tsubaBuf);
    p.bus.emit('player:draw_slash', {
      x: tsuba.x,
      y: tsuba.y,
      facing: p.facing,
      attackDir: p.attackDir,
    });
  }

  // Crisp 8-way iai lunge velocity along (dirX, dirY)
  p.vx = dirX * DASH_SLASH_CONFIG.speed;
  p.vy = dirY * DASH_SLASH_CONFIG.speed;
  if (dirY < -0.1) {
    p.grounded = false;
    p.onOneWay = false;
  }

  // Activate immediately with zero startup lag for signature Katana ZERO 8-way dash-draw feel
  activateAttackFrames(p, room, modifiers, speedMult);
}

export function beginAttack(
  p: PlayerState,
  input: InputState,
  modifiers: ComputedBuildModifiers,
  weaponDefs: Record<WeaponId, WeaponDef>,
): void {
  const def = weaponDefs[p.activeWeapon];
  if (!def || def.steps.length === 0) return;

  const weaveStep = p.comboResetTimer > 0 ? p.nextComboStep % def.steps.length : 0;
  const isHammerCombo2Chain =
    def.id === 'rail_hammer' && weaveStep === 1 && p.comboResetTimer > 0;
  if (def.id === 'rail_hammer' && !isHammerCombo2Chain && p.hammerCooldownTimer > 0) {
    return;
  }

  const wasSheathed = def.id === 'neon_blade' && p.katanaStance === 'sheathed';
  cancelSheathe(p, false);
  p.doubleJumpFlipTimer = 0;

  // Allow direction change at the exact start of each swing
  if (input.left && !input.right) {
    p.facing = -1;
  } else if (input.right && !input.left) {
    p.facing = 1;
  }

  const speedMult = getWeaponAttackSpeedMult(p, def.id, modifiers);
  let stepIndex = weaveStep;
  let step: WeaponAttackStep = def.steps[stepIndex];
  let isUpSlash = false;
  let isDownSlash = false;
  let isAirSlash = false;
  let isAltSwing = false;
  let attackDir: AttackDirection = p.facing === 1 ? 'right' : 'left';

  if (def.id === 'neon_blade') {
    isUpSlash = input.up && !input.down;
    isDownSlash = !p.grounded && input.down && !input.up;
    isAirSlash = !p.grounded && !isUpSlash && !isDownSlash;

    if (isUpSlash) {
      attackDir = 'up';
      isAltSwing = p.upSlashAltToggle;
      p.upSlashAltToggle = !p.upSlashAltToggle;
      step = isAltSwing ? UP_SLASH_ALT_STEP : UP_SLASH_STEP;
    } else if (isDownSlash) {
      attackDir = 'down';
      isAltSwing = p.downSlashAltToggle;
      p.downSlashAltToggle = !p.downSlashAltToggle;
      step = isAltSwing ? DOWN_SLASH_ALT_STEP : DOWN_SLASH_STEP;
    } else if (isAirSlash) {
      isAltSwing = p.airSlashAltToggle;
      p.airSlashAltToggle = !p.airSlashAltToggle;
      const airStyle: SlashStyle = isAltSwing ? 'blade_air_slash_alt' : 'blade_air_slash';
      step = {
        ...step,
        hitCount: 1,
        multiHitIntervalMs: undefined,
        secondarySlashStyle: undefined,
        secondaryTangentAngle: undefined,
        is360Spin: false,
        spawnsResidualDimLines: false,
        hasChiburiRecover: false,
        isFinisher: false,
        hitboxOffset: { x: 20, y: -6 },
        hitboxSize: { x: 60, y: 46 },
        breaksShield: false,
        breaksCrackedWall: false,
        slashStyle: airStyle,
        tangentAngle: SLASH_TANGENT_ANGLES[airStyle],
      };
    }

    p.katanaStance = 'drawn';
    p.sheatheDelayRemaining = COMBAT.SHEATHE_IDLE_DELAY_SEC;
  } else {
    // v8.0 Rail Hammer 2-Hit Combo (Step 0: front slam -> Step 1: sweeping rising oblique cleave)
    stepIndex = weaveStep % def.steps.length;
    step = def.steps[stepIndex];
    attackDir = p.facing === 1 ? 'right' : 'left';
  }

  p.currentWeaponId = def.id;
  p.currentStep = step;
  p.currentStepIndex = stepIndex;
  p.attackDir = attackDir;
  p.currentAttackIsDashSlash = false;
  p.currentAttackIsAirSlash = isAirSlash;
  p.currentAttackIsUpSlash = isUpSlash;
  if (isUpSlash) {
    p.consecutiveUpSlashes += 1;
  } else {
    p.consecutiveUpSlashes = 0;
  }
  p.currentAttackIsDownSlash = isDownSlash;
  p.currentAttackIsDrawSlash = wasSheathed;
  p.currentAttackIsAltSwing = isAltSwing;
  p.currentAttackIsMorph = false;
  p.currentAttackIsCharge = false;
  p.currentAttackIsFullCharge = false;
  p.currentChargeRatio = 0;
  p.currentChargeKind = 'none';
  p.currentRisingWaveDamage = 0;
  p.meteorSlamTriggered = false;
  p.hammerAirStage = 'none';
  p.isChiburiRecovering = false;
  p.chiburiEmitted = false;
  p.multiHitRemaining = 0;
  p.multiHitTimer = 0;
  p.multiHitIndex = 0;
  p.multiHitTotal = 1;
  p.swingHitConfirmedAny = false;

  // v3.0 / v8.0 Cross-Direction Combo Weaving across all 5 blade steps & 2 hammer steps
  p.comboStep = stepIndex;
  p.nextComboStep = (stepIndex + 1) % def.steps.length;
  p.comboResetTimer = def.comboResetMs / 1000;

  p.currentAttackDamage = Math.max(
    1,
    Math.round(def.baseDamage * step.damageMult * getActionComboDamageMult(p)),
  );

  if (wasSheathed) {
    const tsuba = getHipTsubaWorldPos(p, p.tsubaBuf);
    p.bus.emit('player:draw_slash', {
      x: tsuba.x,
      y: tsuba.y,
      facing: p.facing,
      attackDir: p.attackDir,
    });
  }

  // Rail hammer uses step.startupMs (185ms Hit 1, 160ms Hit 2); katana draw-slash from sheathed gets crisp 25ms startup
  const windupMs =
    def.id === 'rail_hammer'
      ? step.startupMs
      : wasSheathed
        ? Math.min(step.startupMs, DRAW_SLASH_STARTUP_MS)
        : step.startupMs;
  const windupSec = (windupMs / 1000) / speedMult;

  p.attackPhase = 'windup';
  p.attackPhaseDuration = windupSec;
  p.attackTimer = windupSec;
  p.activeHitbox = null;
  p.lastDepletedSwingId = null;
  p.blade3ForcedEmitted = 0;
  p.blade5ForcedEmitted = 0;
  p.hammer2ForcedEmitted = 0;
  p.dashSlashForcedEmitted = 0;
  p.animTime = 0;

  const center = getPlayerCenter(p);
  p.bus.emit('player:attack_windup', {
    x: center.x,
    y: center.y,
    facing: p.facing,
    weaponId: p.currentWeaponId,
    comboStep: stepIndex,
    durationMs: Math.round(windupSec * 1000),
  });

  if (def.id === 'rail_hammer') {
    // Coiled anticipation squash + immediate first amber charge pulse at hammer head
    p.squash.impulse(stepIndex === 1 ? 1.08 : 0.92, stepIndex === 1 ? 0.92 : 1.09);
    p.hammerChargeTimer = HAMMER_CHARGE_INTERVAL_SEC;
    emitHammerChargeFx(p);
  } else if (isUpSlash) {
    p.squash.impulse(1.08, 0.92);
  } else if (isDownSlash) {
    p.squash.impulse(0.9, 1.12);
  } else if (!isAirSlash && (stepIndex === 4 || step.isFinisher)) {
    // Low iai crouch anticipation before Hit 5 piercing thrust finisher
    p.squash.impulse(1.14, 0.86);
  }
}

export function triggerDashSlashBounce(p: PlayerState, source: 'enemy' | 'bullet'): void {
  if (p.dead) return;
  if (p.activeHitbox && p.activeHitbox.isDashSlash) {
    p.activeHitbox.dashBounceTriggered = true;
    p.activeHitbox.pogoTriggered = true;
  }

  p.vy = DASH_SLASH_CONFIG.downBounceVy;
  p.grounded = false;
  p.onOneWay = false;
  p.airSlashHangUsed = false;
  p.wallSliding = false;
  p.wallDir = 0;
  p.wallCoyoteTimer = 0;
  p.coyoteTimer = 0;
  p.doubleJumpFlipTimer = 0;
  p.squash.impulse(0.84, 1.2);

  const center = getPlayerCenter(p);
  p.bus.emit('player:dash_slash_bounce', {
    x: center.x,
    y: p.y + p.h,
    facing: p.facing,
    source,
    dirX: p.dashSlashDirX,
    dirY: p.dashSlashDirY,
  });

  if (p.cachedPogoResetsDash && p.pogoDashResetCooldown <= 0) {
    p.dashCooldown = 0;
    p.pogoDashResetCooldown = COMBAT.POGO_DASH_RESET_ICD_SEC;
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
