import { breakCrackedWallsInRect } from '../../combat/Physics';
import {
  BLADE_CHARGE_TIME,
  CHARGE_LEVEL_CONFIG,
  CHARGE_RESET_COOLDOWN,
  COMBAT,
  HAMMER_AIR_SPIN_SLAM_CONFIG,
  PALETTE,
  SLASH_TANGENT_ANGLES,
  TILE_SIZE,
} from '../../core/Config';
import type {
  AABB,
  AttackDirection,
  ComputedBuildModifiers,
  Direction,
  InputState,
  RoomInstance,
  SlashStyle,
  WeaponAttackStep,
  WeaponDef,
  WeaponId,
} from '../../types/game';
import {
  HAMMER_CHARGE_INTERVAL_SEC,
  BLADE_CHARGE_CLEAVE_STEP,
  BLADE_CHARGE_RISING_STEP,
  BLADE_CHARGE_METEOR_STEP,
  HAMMER_CHARGE_QUAKE_STEP,
  HAMMER_AIR_SPIN_STEP,
  HAMMER_AIR_DIVE_STEP,
  HAMMER_AIR_SLAM_STEP,
  HAMMER_AIR_DIVE_MAX_SEC,
  clamp,
  type ChargeAttackKind,
} from './PlayerAttackDefs';
import {
  type PlayerState,
  getPlayerCenter,
  getWeaponAttackSpeedMult,
  cancelAttack,
} from './PlayerState';
import { cancelSheathe, emitAfterimage } from './PlayerAnimAndJuice';
import { getActionComboDamageMult, registerMeleeHit } from './PlayerComboAndResources';
import {
  spawnOrbitalLightningPillars,
  probeGroundY,
  computeAttackRect,
} from './PlayerHitboxAndProjectiles';
import { emitHammerChargeFx, activateAttackFrames } from './PlayerAttackActivation';

export function getChargeFillDuration(
  p: PlayerState,
  weaponId: WeaponId,
  modifiers: ComputedBuildModifiers,
): number {
  // Note: modifiers.chargeSpeedMult ALREADY includes CHARGE_LEVEL_CONFIG[chargeLevel].chargeSpeedBonus!
  const baseTime =
    weaponId === 'neon_blade' ? BLADE_CHARGE_TIME : COMBAT.HAMMER_CHARGE_TIME;
  return Math.max(
    COMBAT.CHARGE_MIN_FILL_DURATION_SEC,
    baseTime / Math.max(0.5, modifiers.chargeSpeedMult),
  );
}

export function startChargeStance(p: PlayerState, modifiers: ComputedBuildModifiers): void {
  cancelAttack(p);
  cancelSheathe(p, false);
  p.attackBufferTimer = 0;
  p.morphSwapWindow = 0;
  p.downHoldTimer = 0;
  p.isCharging = true;
  p.chargeWeapon = p.activeWeapon;
  p.chargeProgress = 0;
  p.chargeFull = false;
  p.chargeFxTimer = 0;
  if (p.chargeWeapon === 'neon_blade') {
    p.katanaStance = 'drawn';
    p.sheatheDelayRemaining = COMBAT.SHEATHE_IDLE_DELAY_SEC;
  }

  const maxChargeSec = getChargeFillDuration(p, p.chargeWeapon, modifiers);
  const center = getPlayerCenter(p);
  p.bus.emit('player:charge_start', {
    x: center.x,
    y: center.y,
    facing: p.facing,
    weaponId: p.chargeWeapon,
    maxChargeSec,
    chargeLevel: p._chargeLevel,
  });
}

export function releaseChargeAttack(
  p: PlayerState,
  input: InputState,
  room: RoomInstance,
  modifiers: ComputedBuildModifiers,
  weaponDefs: Record<WeaponId, WeaponDef>,
  weaponId: WeaponId,
): void {
  const def = weaponDefs[weaponId];
  if (!def) return;

  const wasSheathed = weaponId === 'neon_blade' && p.katanaStance === 'sheathed';
  cancelSheathe(p, false);
  p.doubleJumpFlipTimer = 0;
  p.morphSwapWindow = 0;
  p.downHoldTimer = 0;

  // v8.0 Short 0.22s post-release charge recovery reset (replaces old 2.5s lock)
  p.chargeCooldownTimer = CHARGE_RESET_COOLDOWN;
  p.chargeCooldownReadyFlash = 0;

  if (input.left && !input.right) {
    p.facing = -1;
  } else if (input.right && !input.left) {
    p.facing = 1;
  }

  // v8.0 Rail Hammer Aerial Full-Charge Release -> 3-Stage Air Spin Slam!
  if (weaponId === 'rail_hammer' && !p.grounded) {
    beginHammerAirSpinSlam(p, room, modifiers, def);
    return;
  }

  const speedMult = getWeaponAttackSpeedMult(p, weaponId, modifiers);
  const tier = CHARGE_LEVEL_CONFIG[p._chargeLevel];

  let kind: ChargeAttackKind;
  let step: WeaponAttackStep;
  let attackDir: AttackDirection = p.facing === 1 ? 'right' : 'left';
  let extraMult = 1;

  if (weaponId === 'rail_hammer') {
    kind = 'hammer_quake';
    step = HAMMER_CHARGE_QUAKE_STEP;
    attackDir = p.facing === 1 ? 'right' : 'left';
  } else if (input.up && !input.down) {
    kind = 'blade_rising';
    step = BLADE_CHARGE_RISING_STEP;
    attackDir = 'up';
  } else if (!p.grounded && input.down && !input.up) {
    kind = 'blade_meteor';
    step = BLADE_CHARGE_METEOR_STEP;
    attackDir = 'down';
    extraMult = 1 + p.cachedPogoDamageBonus;
  } else {
    kind = 'blade_cleave';
    step = BLADE_CHARGE_CLEAVE_STEP;
    attackDir = p.facing === 1 ? 'right' : 'left';
    if (p.activeWeaponModsRef?.has('blade_crimson_iai')) {
      extraMult *= 1.35;
    }
  }

  p.currentWeaponId = weaponId;
  p.currentStep = step;
  p.currentStepIndex = weaponId === 'rail_hammer' ? 1 : 4;
  p.attackDir = attackDir;
  p.currentAttackIsDashSlash = false;
  p.currentAttackIsAirSlash = false;
  p.currentAttackIsUpSlash = kind === 'blade_rising';
  p.currentAttackIsDownSlash = kind === 'blade_meteor';
  p.currentAttackIsDrawSlash = wasSheathed;
  p.currentAttackIsAltSwing = false;
  p.currentAttackIsMorph = false;
  p.currentAttackIsCharge = true;
  p.currentAttackIsFullCharge = true;
  p.currentChargeRatio = 1.0;
  p.currentChargeKind = kind;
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
  p.chargeForcedEmitted = 0;
  p.morphForcedEmitted = 0;
  p.blade3ForcedEmitted = 0;
  p.blade5ForcedEmitted = 0;
  p.hammer2ForcedEmitted = 0;
  p.dashSlashForcedEmitted = 0;

  if (weaponId === 'neon_blade') {
    p.katanaStance = 'drawn';
    p.sheatheDelayRemaining = COMBAT.SHEATHE_IDLE_DELAY_SEC;
  }

  p.comboStep = p.currentStepIndex;
  p.nextComboStep = 0;
  p.comboResetTimer = def.comboResetMs / 1000;
  const comboMult = getActionComboDamageMult(p);
  p.currentAttackDamage = Math.max(
    1,
    Math.round(
      def.baseDamage *
        step.damageMult *
        modifiers.damageMult *
        (1 + modifiers.chargeDamageBonus) *
        extraMult *
        comboMult,
    ),
  );
  const twinCrossModBonus =
    kind === 'blade_rising' &&
    tier.risingWaveTwinCross &&
    p.activeWeaponModsRef?.has('blade_twin_crescent')
      ? 1.3
      : 1;
  p.currentRisingWaveDamage =
    kind === 'blade_rising'
      ? Math.max(
          1,
          Math.round(
            def.baseDamage *
              COMBAT.BLADE_CHARGE_RISING_WAVE_MULT *
              modifiers.damageMult *
              (1 + modifiers.chargeDamageBonus) *
              twinCrossModBonus *
              comboMult,
          ),
        )
      : 0;
  p.animTime = 0;

  const center = getPlayerCenter(p);
  const slashStyle: SlashStyle =
    kind === 'blade_cleave'
      ? tier.cleaveDualFullMoon
        ? 'blade_charge_cleave_lv3'
        : 'blade_charge_cleave'
      : step.slashStyle ?? 'blade_charge_cleave';
  p.bus.emit('player:charge_release', {
    x: center.x,
    y: center.y,
    facing: p.facing,
    weaponId,
    attackDir,
    chargeRatio: 1.0,
    isFullCharge: true,
    slashStyle,
    chargeLevel: p._chargeLevel,
    isAirSpinSlam: false,
  });

  if (kind === 'blade_cleave') {
    if (!p.grounded) {
      p.vy = p.vy > 0 ? p.vy * 0.15 : p.vy * 0.35;
    }
    activateAttackFrames(p, room, modifiers, speedMult);
  } else if (kind === 'blade_rising') {
    activateAttackFrames(p, room, modifiers, speedMult);
  } else if (kind === 'blade_meteor') {
    activateAttackFrames(p, room, modifiers, speedMult);
  } else {
    // Rail Hammer ground charge quake: brief crisp 55ms slam startup
    const windupSec = (step.startupMs / 1000) / Math.sqrt(speedMult);
    p.attackPhase = 'windup';
    p.attackPhaseDuration = windupSec;
    p.attackTimer = windupSec;
    p.activeHitbox = null;
    p.squash.impulse(0.88, 1.15);
    p.hammerChargeTimer = HAMMER_CHARGE_INTERVAL_SEC;
    emitHammerChargeFx(p);
    p.bus.emit('player:attack_windup', {
      x: center.x,
      y: center.y,
      facing: p.facing,
      weaponId,
      comboStep: 1,
      durationMs: Math.round(windupSec * 1000),
    });
  }
}

export function beginHammerAirSpinSlam(
  p: PlayerState,
  _room: RoomInstance,
  modifiers: ComputedBuildModifiers,
  def: WeaponDef,
): void {
  const cfg = HAMMER_AIR_SPIN_SLAM_CONFIG;
  const comboMult = getActionComboDamageMult(p);
  const baseDmg =
    def.baseDamage *
    modifiers.damageMult *
    (1 + modifiers.chargeDamageBonus) *
    comboMult;

  p.currentWeaponId = 'rail_hammer';
  p.currentStep = HAMMER_AIR_SPIN_STEP;
  p.currentStepIndex = 1;
  p.attackDir = p.facing === 1 ? 'right' : 'left';
  p.currentAttackIsDashSlash = false;
  p.currentAttackIsAirSlash = false;
  p.currentAttackIsUpSlash = false;
  p.currentAttackIsDownSlash = false;
  p.currentAttackIsDrawSlash = false;
  p.currentAttackIsAltSwing = false;
  p.currentAttackIsMorph = false;
  p.currentAttackIsCharge = true;
  p.currentAttackIsFullCharge = true;
  p.currentChargeRatio = 1.0;
  p.currentChargeKind = 'hammer_air_spin_slam';
  p.meteorSlamTriggered = false;
  p.hammerAirStage = 'spin';
  p.hammerAirSpinTimer = cfg.spinDurationSec;
  p.hammerAirDiveTimer = 0;
  p.hammerAirBaseDamage = baseDmg;
  p.isChiburiRecovering = false;
  p.chiburiEmitted = false;
  p.multiHitRemaining = 0;
  p.multiHitTimer = 0;
  p.multiHitIndex = 0;
  p.multiHitTotal = 1;
  p.swingHitConfirmedAny = false;
  p.chargeForcedEmitted = 0;
  p.morphForcedEmitted = 0;
  p.blade3ForcedEmitted = 0;
  p.blade5ForcedEmitted = 0;
  p.hammer2ForcedEmitted = 0;
  p.dashSlashForcedEmitted = 0;

  p.comboStep = 1;
  p.nextComboStep = 0;
  p.comboResetTimer = def.comboResetMs / 1000;
  p.currentAttackDamage = Math.max(1, Math.round(baseDmg * cfg.spinDamageMult));
  p.currentRisingWaveDamage = 0;
  p.animTime = 0;

  // Stage 1: brief aerial hover lift & 360° windmill spin
  p.vy = cfg.spinVy;
  p.vx *= 0.35;
  p.grounded = false;
  p.onOneWay = false;
  p.wallSliding = false;
  p.attackPhase = 'active';
  p.attackPhaseDuration = cfg.spinDurationSec;
  p.attackTimer = cfg.spinDurationSec;
  p.squash.impulse(1.16, 0.86);

  const rect = computeAttackRect(p, HAMMER_AIR_SPIN_STEP);
  const swingId = `p_swing_${++p.swingSeq}`;
  p.activeHitbox = {
    id: `p_atk_${++p.attackSeq}`,
    source: 'player',
    rect,
    damage: p.currentAttackDamage,
    knockback: {
      x: HAMMER_AIR_SPIN_STEP.knockback.x * p.facing,
      y: HAMMER_AIR_SPIN_STEP.knockback.y,
    },
    hitstopMs: cfg.spinHitstopMs,
    shakeIntensity: cfg.spinShakeIntensity,
    facing: p.facing,
    weaponId: 'rail_hammer',
    comboStep: 1,
    slashStyle: cfg.spinSlashStyle,
    slashAngle: SLASH_TANGENT_ANGLES.hammer_air_spin,
    isCrit: false,
    isFinisher: false,
    breaksShield: true,
    breaksCrackedWall: true,
    isHeavy: true,
    isDashSlash: false,
    isAirSlash: false,
    canDeflect: false,
    attackDir: p.attackDir,
    isChargeAttack: true,
    isFullCharge: true,
    chargeLevel: p._chargeLevel,
    is360Spin: true,
    isHammerAirSpin: true,
    staggerPower: 35,
    poiseDamage: cfg.spinPoiseDamage,
    swingId,
    activeElapsedSec: 0,
    hitConfirmed: false,
    hitEntityIds: new Set<string>(),
  };

  const center = getPlayerCenter(p);
  p.bus.emit('player:charge_release', {
    x: center.x,
    y: center.y,
    facing: p.facing,
    weaponId: 'rail_hammer',
    attackDir: p.attackDir,
    chargeRatio: 1.0,
    isFullCharge: true,
    slashStyle: cfg.spinSlashStyle,
    chargeLevel: p._chargeLevel,
    isAirSpinSlam: true,
  });
  p.bus.emit('player:hammer_air_spin', {
    x: center.x,
    y: center.y,
    facing: p.facing,
    radius: cfg.spinRadius,
    durationSec: cfg.spinDurationSec,
  });
  p.bus.emit('player:attack', {
    x: center.x,
    y: center.y,
    facing: p.facing,
    weaponId: 'rail_hammer',
    comboStep: 1,
    isCrit: false,
    slashStyle: cfg.spinSlashStyle,
    tangentAngle: SLASH_TANGENT_ANGLES.hammer_air_spin,
    grounded: false,
    attackDir: p.attackDir,
    isChargeRelease: true,
    chargeRatio: 1.0,
    chargeLevel: p._chargeLevel,
    is360Spin: true,
  });
  emitAfterimage(p, 'amber', 'hammerAirSpin', 0);
}

export function enterHammerAirDive(p: PlayerState): void {
  const cfg = HAMMER_AIR_SPIN_SLAM_CONFIG;
  if (p.activeHitbox?.hitConfirmed) {
    p.swingHitConfirmedAny = true;
  }
  p.hammerAirStage = 'dive';
  p.hammerAirDiveTimer = HAMMER_AIR_DIVE_MAX_SEC;
  p.currentStep = HAMMER_AIR_DIVE_STEP;
  p.vy = cfg.diveVy;
  p.vx *= 0.2;
  p.grounded = false;
  p.onOneWay = false;
  p.attackPhase = 'active';
  p.attackPhaseDuration = HAMMER_AIR_DIVE_MAX_SEC;
  p.attackTimer = HAMMER_AIR_DIVE_MAX_SEC;
  p.squash.impulse(0.76, 1.3);

  const diveDmg = Math.max(1, Math.round(p.hammerAirBaseDamage * cfg.diveDamageMult));
  p.currentAttackDamage = diveDmg;
  const rect = computeAttackRect(p, HAMMER_AIR_DIVE_STEP);
  p.activeHitbox = {
    id: `p_atk_${++p.attackSeq}`,
    source: 'player',
    rect,
    damage: diveDmg,
    knockback: {
      x: HAMMER_AIR_DIVE_STEP.knockback.x * p.facing,
      y: HAMMER_AIR_DIVE_STEP.knockback.y,
    },
    hitstopMs: HAMMER_AIR_DIVE_STEP.hitstopMs,
    shakeIntensity: HAMMER_AIR_DIVE_STEP.shakeIntensity,
    facing: p.facing,
    weaponId: 'rail_hammer',
    comboStep: 1,
    slashStyle: cfg.spinSlashStyle,
    slashAngle: SLASH_TANGENT_ANGLES.hammer_air_spin,
    isCrit: false,
    isFinisher: false,
    breaksShield: true,
    breaksCrackedWall: true,
    isHeavy: true,
    isDashSlash: false,
    isAirSlash: false,
    canDeflect: false,
    attackDir: p.attackDir,
    isChargeAttack: true,
    isFullCharge: true,
    chargeLevel: p._chargeLevel,
    staggerPower: 45,
    poiseDamage: HAMMER_AIR_DIVE_STEP.poiseDamage,
    swingId: `p_swing_${++p.swingSeq}`,
    activeElapsedSec: 0,
    hitConfirmed: p.swingHitConfirmedAny,
    hitEntityIds: new Set<string>(),
  };

  const center = getPlayerCenter(p);
  p.bus.emit('camera:shake', {
    intensity: 4.5,
    durationMs: 110,
    dirY: 1,
  });
  p.bus.emit('player:move_fx', {
    kind: 'hammer_overcharge',
    x: center.x,
    y: center.y,
    dir: p.facing,
    color: PALETTE.NEON_AMBER,
    intensity: 1.25,
  });
  emitAfterimage(p, 'amber', 'hammerAirDive', 0);
}

export function triggerHammerAirLandingSlam(
  p: PlayerState,
  room: RoomInstance,
  modifiers: ComputedBuildModifiers,
  speedMult: number,
): void {
  const cfg = HAMMER_AIR_SPIN_SLAM_CONFIG;
  const tier = CHARGE_LEVEL_CONFIG[p._chargeLevel];
  if (p.activeHitbox?.hitConfirmed) {
    p.swingHitConfirmedAny = true;
  }

  p.hammerAirStage = 'slam';
  p.hammerAirSpinTimer = 0;
  p.hammerAirDiveTimer = 0;
  p.currentStep = HAMMER_AIR_SLAM_STEP;
  p.vx = 0;
  p.vy = 0;
  p.hammerCooldownTimer = COMBAT.HAMMER_SWING_COOLDOWN_SEC;

  const slamActiveSec = Math.max(0.065, (HAMMER_AIR_SLAM_STEP.activeMs / 1000) / Math.sqrt(speedMult));
  p.attackPhase = 'active';
  p.attackPhaseDuration = slamActiveSec;
  p.attackTimer = slamActiveSec;

  const slamDmg = Math.max(
    1,
    Math.round(p.hammerAirBaseDamage * cfg.slamDamageMult * tier.hammerShockwaveDamageMult),
  );
  p.currentAttackDamage = slamDmg;

  const rect = computeAttackRect(p, HAMMER_AIR_SLAM_STEP);
  p.activeHitbox = {
    id: `p_atk_${++p.attackSeq}`,
    source: 'player',
    rect,
    damage: slamDmg,
    knockback: {
      x: HAMMER_AIR_SLAM_STEP.knockback.x * p.facing,
      y: HAMMER_AIR_SLAM_STEP.knockback.y,
    },
    hitstopMs: cfg.slamHitstopMs,
    shakeIntensity: cfg.slamShakeIntensity,
    facing: p.facing,
    weaponId: 'rail_hammer',
    comboStep: 1,
    slashStyle: cfg.slamSlashStyle,
    slashAngle: SLASH_TANGENT_ANGLES.hammer_air_slam,
    isCrit: true,
    isFinisher: true,
    breaksShield: true,
    breaksCrackedWall: true,
    isHeavy: true,
    isDashSlash: false,
    isAirSlash: false,
    canDeflect: false,
    attackDir: p.attackDir,
    isChargeAttack: true,
    isFullCharge: true,
    chargeLevel: p._chargeLevel,
    isHammerAirSlam: true,
    staggerPower: 95,
    poiseDamage: cfg.slamPoiseDamage,
    swingId: `p_swing_${++p.swingSeq}`,
    activeElapsedSec: 0,
    hitConfirmed: p.swingHitConfirmedAny,
    hitEntityIds: new Set<string>(),
  };

  const footX = p.x + p.w * 0.5;
  const footY = p.y + p.h;
  const center = getPlayerCenter(p);

  p.squash.impulse(1.42, 0.62);
  p.bus.emit('combat:hitstop', { durationMs: cfg.slamHitstopMs });
  p.bus.emit('combat:shockwave', {
    x: footX,
    y: footY - 2,
    radius: Math.round(96 * tier.hammerShockwaveRangeMult),
    color: tier.hammerSpawnsTwinLightningPillars ? PALETTE.SPIRE_CRIMSON : PALETTE.NEON_AMBER,
  });
  p.bus.emit('vfx:ground_crack', {
    x: footX,
    y: footY,
    facing: p.facing,
    width: Math.round(120 * tier.hammerShockwaveRangeMult),
    color: PALETTE.NEON_AMBER,
    durationMs: 960,
  });
  p.bus.emit('vfx:chromatic', {
    durationMs: 150,
    intensityPx: 5,
  });
  p.bus.emit('camera:shake', {
    intensity: cfg.slamShakeIntensity,
    durationMs: 260,
    dirY: 1,
  });
  p.bus.emit('player:attack', {
    x: center.x,
    y: center.y,
    facing: p.facing,
    weaponId: 'rail_hammer',
    comboStep: 1,
    isCrit: true,
    slashStyle: cfg.slamSlashStyle,
    tangentAngle: SLASH_TANGENT_ANGLES.hammer_air_slam,
    groundY: footY,
    grounded: true,
    attackDir: p.attackDir,
    isChargeRelease: true,
    chargeRatio: 1.0,
    chargeLevel: p._chargeLevel,
  });
  p.bus.emit('player:hammer_air_slam', {
    x: footX,
    y: footY,
    facing: p.facing,
    chargeLevel: p._chargeLevel,
    spawnsOrbitalPillars: tier.hammerSpawnsTwinLightningPillars,
  });
  emitAfterimage(p, 'amber', 'hammerChargeRelease', 0);

  // Immediate cracked wall demolition around landing blast
  const expanded: AABB = {
    x: rect.x - 6,
    y: rect.y - 6,
    w: rect.w + 12,
    h: rect.h + 12,
  };
  const broken = breakCrackedWallsInRect(room, expanded, p.bus);
  if (broken > 0) {
    registerMeleeHit(p, { isDestructible: true });
  }

  // Bidirectional shield-break & wall-break shockwaves scaled by Charge Evolution
  const aftershockStacks = Math.max(0, modifiers.heavyAftershock);
  const waveDmg = Math.max(
    8,
    Math.round(
      p.hammerAirBaseDamage *
        (cfg.slamShockwaveMult + 0.12 * aftershockStacks) *
        tier.hammerShockwaveDamageMult,
    ),
  );
  const waveLife = COMBAT.HAMMER_SHOCKWAVE_LIFE_SEC * 1.15 * tier.hammerShockwaveRangeMult;
  const waveW = Math.round(28 * tier.hammerShockwaveRangeMult);
  const waveH = 22;
  const dirs: Direction[] = [-1, 1];
  for (const dir of dirs) {
    p.pendingProjectiles.push({
      id: `p_airslam_wave_${++p.projectileSeq}`,
      owner: 'player',
      kind: 'shockwave',
      x: footX + dir * 14 - waveW * 0.5,
      y: footY - waveH,
      vx: dir * Math.round(285 * Math.sqrt(tier.hammerShockwaveRangeMult)),
      vy: 0,
      w: waveW,
      h: waveH,
      damage: waveDmg,
      color: PALETTE.NEON_AMBER,
      life: waveLife,
      maxLife: waveLife,
      piercing: true,
      breaksShield: true,
      breaksCrackedWall: true,
      isChargeAttack: true,
      chargeLevel: p._chargeLevel,
      poiseDamage: 68,
      staggerPower: 26,
      isGroundWave: true,
      facing: dir,
      hitIds: new Set<string>(),
    });
  }

  // Twin symmetrical magnetic tremor pillars
  const pillarOffsets = [-cfg.slamPillarOffsetX, cfg.slamPillarOffsetX];
  const pillarDmg = Math.max(
    12,
    Math.round(
      p.hammerAirBaseDamage * cfg.slamPillarDamageMult * tier.hammerShockwaveDamageMult,
    ),
  );
  const pillarW = Math.round(34 * Math.sqrt(tier.hammerShockwaveRangeMult));
  const pillarH = 82;
  for (let i = 0; i < pillarOffsets.length; i++) {
    const px = clamp(
      footX + pillarOffsets[i],
      TILE_SIZE + 8,
      room.width - TILE_SIZE - 8,
    );
    const groundY = probeGroundY(p, room, px) ?? footY;
    p.pendingProjectiles.push({
      id: `p_airslam_pillar_${++p.projectileSeq}`,
      owner: 'player',
      kind: 'tremor_pillar',
      x: px - pillarW * 0.5,
      y: groundY - pillarH,
      vx: 0,
      vy: 0,
      w: pillarW,
      h: pillarH,
      damage: pillarDmg,
      color: PALETTE.NEON_AMBER,
      life: 0.34,
      maxLife: 0.34,
      piercing: true,
      breaksShield: true,
      breaksCrackedWall: true,
      delayTimer: 0.08,
      pillarIndex: i,
      facing: i === 0 ? -1 : 1,
      isChargeAttack: true,
      chargeLevel: p._chargeLevel,
      staggerPower: 32,
      poiseDamage: 78,
      hitIds: new Set<string>(),
    });
  }

  if (p.activeWeaponModsRef?.has('hammer_plasma_wake')) {
    for (const dir of dirs) {
      const wakeW = 64;
      const wakeH = 14;
      const wakeCenterX = clamp(
        footX + dir * 48,
        TILE_SIZE + wakeW * 0.5,
        room.width - TILE_SIZE - wakeW * 0.5,
      );
      const groundY = probeGroundY(p, room, wakeCenterX) ?? footY;
      p.pendingProjectiles.push({
        id: `p_airslam_wake_${++p.projectileSeq}`,
        owner: 'player',
        kind: 'plasma_wake',
        x: wakeCenterX - wakeW * 0.5,
        y: groundY - wakeH,
        vx: 0,
        vy: 0,
        w: wakeW,
        h: wakeH,
        damage: Math.max(6, Math.round(slamDmg * 0.26)),
        color: PALETTE.NEON_AMBER,
        life: 2.6,
        maxLife: 2.6,
        piercing: true,
        breaksShield: false,
        breaksCrackedWall: false,
        facing: dir,
        poiseDamage: 12,
        hitIds: new Set<string>(),
      });
    }
  }

  // Lv.3 Charge Evolution: twin symmetrical high-voltage orbital lightning pillars!
  if (tier.hammerSpawnsTwinLightningPillars) {
    spawnOrbitalLightningPillars(p, room, footX, slamDmg, [-86, 86]);
  }
}
