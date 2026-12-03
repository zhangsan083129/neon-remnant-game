import { breakCrackedWallsInRect } from '../../combat/Physics';
import {
  BLADE_CHARGE_CONFIG,
  CHARGE_LEVEL_CONFIG,
  COMBAT,
  DASH_SLASH_CONFIG,
  DEFLECT_CAPACITOR_CONFIG,
  JUICE,
  PALETTE,
  TILE_SIZE,
  computeSoftCappedDamageMult,
} from '../../core/Config';
import type {
  AABB,
  ComputedBuildModifiers,
  RoomInstance,
  SlashStyle,
  Vec2,
} from '../../types/game';
import {
  type PlayerState,
  getPlayerCenter,
  getAttackPhaseProgress,
} from './PlayerState';
import {
  getHipTsubaWorldPos,
  resolveDashSlashPose,
  emitAfterimage,
} from './PlayerAnimAndJuice';
import { registerMeleeHit } from './PlayerComboAndResources';
import {
  spawnBladePhantomWave,
  spawnRisingCrescentWave,
  spawnChargeTremorPillars,
  spawnOrbitalLightningPillars,
  resolveSlashStyle,
  resolveSlashAngle,
  probeGroundY,
  computeAttackRect,
  spawnHammerShockwave,
} from './PlayerHitboxAndProjectiles';

export function emitHammerChargeFx(p: PlayerState): void {
  const center = getPlayerCenter(p);
  const progress = getAttackPhaseProgress(p);
  // Target hoisted hammer head behind the leaning-back shoulder
  const headX = center.x - p.facing * 12;
  const headY = p.y - 2;
  p.bus.emit('player:move_fx', {
    kind: 'hammer_charge',
    x: headX,
    y: headY,
    dir: p.facing,
    color: PALETTE.NEON_AMBER,
    intensity: 0.65 + 0.55 * progress,
  });
}

export function activateAttackFrames(
  p: PlayerState,
  room: RoomInstance,
  modifiers: ComputedBuildModifiers,
  speedMult: number,
): void {
  const step = p.currentStep;
  if (!step) return;

  const isHeavy = p.currentWeaponId === 'rail_hammer';
  const isDashSlash = p.currentAttackIsDashSlash;
  const isUpSlash = p.currentAttackIsUpSlash;
  const isDownSlash = p.currentAttackIsDownSlash;
  const isAirSlash = p.currentAttackIsAirSlash;
  const isDrawSlash = p.currentAttackIsDrawSlash;
  const isAltSwing = p.currentAttackIsAltSwing;
  const isMorph = p.currentAttackIsMorph;
  const isCharge = p.currentAttackIsCharge;
  const isFullCharge = p.currentAttackIsFullCharge;
  const chargeKind = p.currentChargeKind;

  const isHorizontalBlade =
    p.currentWeaponId === 'neon_blade' &&
    !isDashSlash &&
    !isAirSlash &&
    !isUpSlash &&
    !isDownSlash &&
    !isMorph &&
    !isCharge;
  const tier = CHARGE_LEVEL_CONFIG[p._chargeLevel];
  const isFinisher =
    isDashSlash ||
    chargeKind === 'blade_cleave' ||
    (chargeKind === 'hammer_quake' && isFullCharge) ||
    Boolean(step.isFinisher && !isAirSlash && !isUpSlash && !isDownSlash);
  const slashStyle: SlashStyle =
    chargeKind === 'blade_cleave'
      ? tier.cleaveDualFullMoon
        ? 'blade_charge_cleave_lv3'
        : 'blade_charge_cleave'
      : isCharge || isMorph
        ? step.slashStyle ?? resolveSlashStyle(p, p.currentWeaponId, p.currentStepIndex, step)
        : isDashSlash
          ? 'blade_dash_slash_8way'
          : isUpSlash
            ? isAltSwing
              ? 'blade_up_slash_alt'
              : 'blade_up_slash'
            : isDownSlash
              ? isAltSwing
                ? 'blade_down_slash_alt'
                : 'blade_down_slash'
              : isAirSlash
                ? isAltSwing
                  ? 'blade_air_slash_alt'
                  : 'blade_air_slash'
                : resolveSlashStyle(p, p.currentWeaponId, p.currentStepIndex, step);
  const slashAngle = isDashSlash
    ? p.dashSlashAngle
    : resolveSlashAngle(p, slashStyle, step, p.facing);

  p.attackPhase = 'active';
  // Keep active window generous enough at high attack speeds (meteor dive holds full dive window)
  const activeSec =
    chargeKind === 'blade_meteor'
      ? step.activeMs / 1000
      : Math.max(0.055, (step.activeMs / 1000) / Math.sqrt(speedMult));
  p.attackPhaseDuration = activeSec;
  p.attackTimer = activeSec;
  p.blade3ForcedEmitted = 0;
  p.blade5ForcedEmitted = 0;
  p.hammer2ForcedEmitted = 0;
  p.dashSlashForcedEmitted = 0;
  p.chargeForcedEmitted = 0;

  // Setup automatic multi-hit cadence (e.g. Blade Hit 4 X-cross 2-hit)
  const hitCount = isHorizontalBlade ? Math.max(1, step.hitCount ?? 1) : 1;
  p.multiHitTotal = hitCount;
  p.multiHitIndex = 0;
  p.multiHitRemaining = hitCount > 1 ? hitCount - 1 : 0;
  p.multiHitTimer =
    p.multiHitRemaining > 0
      ? ((step.multiHitIntervalMs ?? 56) / 1000) / Math.sqrt(speedMult)
      : 0;
  p.swingHitConfirmedAny = false;

  if (isHeavy) {
    // v2.5 / v8.0 anti-spam swing cooldown starts when Rail Hammer swing activates (Hit 1 -> Hit 2 still chains cleanly)
    p.hammerCooldownTimer = COMBAT.HAMMER_SWING_COOLDOWN_SEC;
  } else if (p.currentWeaponId === 'neon_blade') {
    p.sheatheDelayRemaining = COMBAT.SHEATHE_IDLE_DELAY_SEC;
  }

  // Apply directional lunge velocity (8-way dash-slash keeps exact 8-way vector; blade_cleave uses crisp half-step!)
  if (isDashSlash) {
    p.vx = p.dashSlashDirX * DASH_SLASH_CONFIG.speed;
    p.vy = p.dashSlashDirY * DASH_SLASH_CONFIG.speed;
  } else if (step.lungeVx > 0) {
    p.vx = p.facing * step.lungeVx;
  }

  if (chargeKind === 'blade_rising') {
    // v4.0 Stay planted on ground (NO upward jump displacement!); stabilize briefly if airborne
    if (p.grounded) {
      p.vx *= 0.25;
    } else if (p.vy > 40) {
      p.vy = 40;
    }
  } else if (chargeKind === 'blade_meteor') {
    p.vy = BLADE_CHARGE_CONFIG.meteor.diveVy;
    p.vx *= 0.25;
    p.grounded = false;
    p.onOneWay = false;
  } else if (isMorph && isHeavy && !p.grounded && p.vy < 180) {
    p.vy = 180;
  } else if (
    (isAirSlash || isUpSlash) &&
    !p.grounded &&
    !p.airSlashHangUsed &&
    p.vy > 80
  ) {
    // v4.0 Brief aerial hang ONLY on the first normal aerial slash per airtime (prevents infinite hover)
    p.vy = 80;
    p.airSlashHangUsed = true;
  }

  // Squash & stretch weapon recoil / lunge impulses
  if (chargeKind === 'blade_cleave') {
    p.squash.impulse(1.32, 0.74);
  } else if (chargeKind === 'blade_rising') {
    p.squash.impulse(0.84, 1.24);
  } else if (chargeKind === 'blade_meteor') {
    p.squash.impulse(0.78, 1.28);
  } else if (chargeKind === 'hammer_quake') {
    p.squash.impulse(1.36, 0.68);
  } else if (isDashSlash) {
    if (Math.abs(p.dashSlashDirY) > Math.abs(p.dashSlashDirX)) {
      p.squash.impulse(0.76, 1.28);
    } else {
      p.squash.impulse(1.32, 0.74);
    }
  } else if (isMorph && !isHeavy) {
    p.squash.impulse(1.32, 0.74);
  } else if (isHeavy) {
    p.squash.impulse(JUICE.RECOIL_SQUASH_X, JUICE.RECOIL_SQUASH_Y);
  } else if (isFinisher) {
    p.squash.impulse(JUICE.RECOIL_SQUASH_X, JUICE.RECOIL_SQUASH_Y);
  } else if (isUpSlash) {
    p.squash.impulse(0.88, 1.16);
  } else if (isDownSlash) {
    p.squash.impulse(1.12, 0.88);
  } else {
    p.squash.impulse(1.1, 0.92);
  }

  const rect = computeAttackRect(p, step);
  // v1.1 Remove hardcoded guaranteed crit from charge skills (grant +20% bonus crit chance instead); preserve Blade Hit 5 & Dash Slash crit identity
  const isGuaranteedCrit = Boolean(step.isCrit);
  const bonusCritChance = isCharge ? 0.2 : 0;
  // v4.0 STRICT WEAPON IDENTITY: ONLY Rail Hammer breaks frontal shields & cracked walls!
  const breaksShield = isHeavy && Boolean(step.breaksShield);
  const breaksCrackedWall = isHeavy && Boolean(step.breaksCrackedWall);
  const poiseDamage =
    step.poiseDamage ??
    (isHeavy
      ? isCharge
        ? COMBAT.POISE_DMG_HAMMER_CHARGE
        : isMorph
          ? COMBAT.POISE_DMG_HAMMER_MORPH
          : COMBAT.POISE_DMG_HAMMER_LIGHT
      : isCharge
        ? COMBAT.POISE_DMG_BLADE_CHARGE
        : isFinisher || isMorph || isDashSlash
          ? COMBAT.POISE_DMG_BLADE_FINISHER
          : COMBAT.POISE_DMG_BLADE_LIGHT);
  const staggerPower =
    chargeKind === 'hammer_quake'
      ? 85
      : chargeKind === 'blade_cleave' || chargeKind === 'blade_meteor'
        ? 65
        : chargeKind === 'blade_rising'
          ? 60
          : isMorph
            ? isHeavy
              ? 40
              : 25
            : isDashSlash
              ? 22
              : isHeavy
                ? p.currentStepIndex === 1
                  ? 34
                  : 24
                : isFinisher
                  ? 18
                  : 0;
  const hitstopMs = isCharge
    ? step.hitstopMs
    : isHeavy
      ? step.hitstopMs
      : isGuaranteedCrit
        ? step.hitstopMs
        : step.hitstopMs || COMBAT.LIGHT_HITSTOP_MS;

  const swingId = `p_swing_${++p.swingSeq}`;
  const canDeflect = p.currentWeaponId === 'neon_blade';
  const parryWindowSec =
    chargeKind === 'blade_cleave'
      ? BLADE_CHARGE_CONFIG.cleave.parryWindowSec
      : DEFLECT_CAPACITOR_CONFIG.ACTIVE_PARRY_WINDOW_SEC;
  const inParryWindow =
    canDeflect &&
    p.deflectCapacitor >= DEFLECT_CAPACITOR_CONFIG.MIN_CELLS_TO_DEFLECT;

  const knockbackVec: Vec2 = isDashSlash
    ? {
        x:
          Math.abs(p.dashSlashDirX) > 0.1
            ? Math.round(p.dashSlashDirX * DASH_SLASH_CONFIG.knockbackSpeed)
            : p.facing * 45,
        y: Math.round(p.dashSlashDirY * DASH_SLASH_CONFIG.knockbackSpeed - 55),
      }
    : {
        x: step.knockback.x * p.facing,
        y: step.knockback.y,
      };

  const hasCrimsonMod = Boolean(p.activeWeaponModsRef?.has('blade_crimson_iai'));
  const triggersDimCut =
    (chargeKind === 'blade_cleave' && (tier.cleaveTriggersDimCut || hasCrimsonMod)) ||
    (isDashSlash && hasCrimsonMod);

  p.activeHitbox = {
    id: `p_atk_${++p.attackSeq}`,
    source: 'player',
    rect,
    damage: p.currentAttackDamage,
    knockback: knockbackVec,
    hitstopMs,
    shakeIntensity: step.shakeIntensity,
    facing: p.facing,
    weaponId: p.currentWeaponId,
    comboStep: p.currentStepIndex,
    slashStyle,
    slashAngle,
    isCrit: isGuaranteedCrit,
    bonusCritChance: bonusCritChance > 0 ? bonusCritChance : undefined,
    isFinisher,
    breaksShield,
    breaksCrackedWall,
    isHeavy,
    isDashSlash,
    isAirSlash,
    canDeflect,
    attackDir: p.attackDir,
    isDrawSlash,
    pogoTriggered: false,
    isAltSwing,
    isChargeAttack: isCharge,
    isFullCharge,
    isMorphAttack: isMorph,
    staggerPower: staggerPower > 0 ? staggerPower : undefined,
    triggersDimensionalCut: triggersDimCut,
    poiseDamage,
    swingId,
    activeElapsedSec: 0,
    parryWindowSec,
    inParryWindow,
    deflectCount: 0,
    capacitorConsumed: false,
    hitConfirmed: false,
    comboGained: false,
    deflectedBossStaggerAccum: 0,
    chargeLevel: isCharge ? p._chargeLevel : undefined,
    isPhantomEcho: false,
    dashDirX: isDashSlash ? p.dashSlashDirX : undefined,
    dashDirY: isDashSlash ? p.dashSlashDirY : undefined,
    dashBounceTriggered: isDashSlash ? false : undefined,
    is360Spin: Boolean(step.is360Spin),
    multiHitIndex: hitCount > 1 ? 0 : undefined,
    multiHitTotal: hitCount > 1 ? hitCount : undefined,
    hitEntityIds: new Set<string>(),
  };

  const center = getPlayerCenter(p);
  const probedGroundY = probeGroundY(p, room, center.x + p.facing * 20);
  const tsuba = getHipTsubaWorldPos(p, p.tsubaBuf);

  p.bus.emit('player:attack', {
    x: center.x,
    y: center.y,
    facing: p.facing,
    weaponId: p.currentWeaponId,
    comboStep: p.currentStepIndex,
    isCrit: Boolean(isGuaranteedCrit || p.postDashCritReady),
    slashStyle,
    tangentAngle: slashAngle,
    groundY: probedGroundY ?? undefined,
    grounded: p.grounded,
    attackDir: p.attackDir,
    isDrawSlash,
    scabbardX: isDrawSlash ? tsuba.x : undefined,
    scabbardY: isDrawSlash ? tsuba.y : undefined,
    isAltSwing,
    isChargeRelease: isCharge,
    chargeRatio: isCharge ? p.currentChargeRatio : undefined,
    isMorphAttack: isMorph,
    chargeLevel: isCharge ? p._chargeLevel : undefined,
    isPhantomEcho: false,
    dashDirX: isDashSlash ? p.dashSlashDirX : undefined,
    dashDirY: isDashSlash ? p.dashSlashDirY : undefined,
    is360Spin: Boolean(step.is360Spin),
    multiHitIndex: hitCount > 1 ? 0 : undefined,
    spawnsResidualDimLines: Boolean(isHorizontalBlade && step.spawnsResidualDimLines),
  });

  // Exclusive Charge Ultimates, 8-Way Dash-Slash, Combo Finishers & Morph VFX / Projectiles
  if (chargeKind === 'blade_cleave') {
    // v8.0 Horizontal 180° Half-Moon Cleave (pure melee, NO projectile, scales by Charge Evolution!)
    const rangeMult = tier.cleaveRangeMult;
    const cutColor = tier.cleaveDualFullMoon
      ? PALETTE.SPIRE_CRIMSON
      : p._chargeLevel >= 2
        ? PALETTE.CHARGE_ECHO_VIOLET
        : PALETTE.NEON_CYAN;
    p.bus.emit('vfx:slash_cut', {
      x: center.x + p.facing * Math.round(44 * rangeMult),
      y: center.y - 8,
      angle: slashAngle,
      length: Math.round(165 * rangeMult),
      color: cutColor,
      durationMs: 225,
    });
    p.bus.emit('vfx:chromatic', {
      durationMs: tier.cleaveDualFullMoon ? 145 : 120,
      intensityPx: JUICE.CHROMATIC_HEAVY_PX,
    });
    p.bus.emit('camera:shake', {
      intensity: tier.cleaveDualFullMoon ? 8.8 : 7.5,
      durationMs: 170,
      dirX: p.facing,
    });
    emitAfterimage(p, tier.cleaveDualFullMoon ? 'magenta' : 'cyan', 'bladeChargeCleave', 0);
    p.chargeForcedEmitted = 1;

    // Lv.2 / Lv.3 残月重奏: schedule 0.14s delayed phantom echo (pre-scaled once, isSecondaryProc prevents double-dip!)
    if (tier.cleaveHasEcho && tier.cleaveEchoDelaySec > 0) {
      const echoBonusPool =
        (modifiers.damageMult - 1) +
        modifiers.chargeDamageBonus +
        (hasCrimsonMod ? 0.25 : 0);
      const echoDmg = Math.max(
        1,
        Math.round(
          p.currentAttackDamage *
            computeSoftCappedDamageMult(echoBonusPool) *
            tier.cleaveEchoDamageRatio,
        ),
      );
      p.pendingChargeEchoes.push({
        timer: tier.cleaveEchoDelaySec,
        x: center.x,
        y: center.y,
        facing: p.facing,
        rect: { ...rect },
        damage: echoDmg,
        knockback: {
          x: Math.round(step.knockback.x * 0.55 * p.facing),
          y: Math.round(step.knockback.y * 0.55),
        },
        chargeLevel: p._chargeLevel,
        rangeMult,
        poiseDamage: Math.round(poiseDamage * 0.48),
        staggerPower: 25,
      });
    }
  } else if (chargeKind === 'blade_rising') {
    // v4.0 / v8.0 Upward Katana Charge: overhead arc + enlarged rising crescent wave (Lv.2 ion trail / Lv.3 twin cross!)
    p.bus.emit('vfx:slash_cut', {
      x: center.x + p.facing * 10,
      y: center.y - 26,
      angle: slashAngle,
      length: Math.round(128 * tier.risingWaveSizeMult),
      color: tier.risingWaveTwinCross ? PALETTE.SPIRE_CRIMSON : PALETTE.NEON_CYAN,
      durationMs: 205,
    });
    p.bus.emit('camera:shake', {
      intensity: tier.risingWaveTwinCross ? 7.4 : 6.2,
      durationMs: 150,
      dirY: -1,
    });
    p.bus.emit('vfx:chromatic', {
      durationMs: JUICE.CHROMATIC_DURATION_MS,
      intensityPx: JUICE.CHROMATIC_CRIT_PX,
    });
    emitAfterimage(p, 'cyan', 'bladeChargeUpRelease', 0);
    p.chargeForcedEmitted = 1;
    spawnRisingCrescentWave(p, modifiers);
  } else if (chargeKind === 'blade_meteor') {
    p.bus.emit('vfx:slash_cut', {
      x: center.x + p.facing * 4,
      y: center.y + 18,
      angle: slashAngle,
      length: 96,
      color: PALETTE.NEON_CYAN,
      durationMs: 180,
    });
    p.bus.emit('camera:shake', {
      intensity: 4.2,
      durationMs: 120,
      dirY: 1,
    });
    emitAfterimage(p, 'cyan', 'bladeChargeDownRelease', 0);
    p.chargeForcedEmitted = 1;
  } else if (isMorph && !isHeavy) {
    p.bus.emit('vfx:slash_cut', {
      x: center.x + p.facing * 36,
      y: center.y - 6,
      angle: slashAngle,
      length: 108,
      color: PALETTE.NEON_AMBER,
      durationMs: 170,
    });
    p.bus.emit('camera:shake', {
      intensity: 4.4,
      durationMs: 115,
      dirX: p.facing,
    });
    emitAfterimage(p, 'amber', 'bladeMorphSlash', 0);
    p.morphForcedEmitted = 1;
  } else if (isDashSlash) {
    // v8.0 True 8-Way Iai Dash-Slash: directional slash-cut flash, matching pose afterimages & directional shake
    const dashPose = resolveDashSlashPose(p);
    p.bus.emit('vfx:slash_cut', {
      x: center.x + p.dashSlashDirX * 36,
      y: center.y + p.dashSlashDirY * 36,
      angle: p.dashSlashAngle,
      length: 118,
      color: PALETTE.NEON_CYAN,
      durationMs: 180,
    });
    p.bus.emit('camera:shake', {
      intensity: DASH_SLASH_CONFIG.shakeIntensity,
      durationMs: 120,
      dirX: p.dashSlashDirX,
      dirY: p.dashSlashDirY,
    });
    emitAfterimage(p, 'cyan', dashPose, 0);
    p.dashSlashForcedEmitted = 1;
  } else if (isHorizontalBlade && p.currentStepIndex === 4) {
    // v8.0 Blade Hit 5 piercing thrust finisher flash
    p.bus.emit('vfx:slash_cut', {
      x: center.x + p.facing * 46,
      y: center.y - 6,
      angle: slashAngle,
      length: 152,
      color: PALETTE.NEON_MAGENTA,
      durationMs: 190,
    });
    p.bus.emit('camera:shake', {
      intensity: step.shakeIntensity,
      durationMs: 140,
      dirX: p.facing,
    });
    emitAfterimage(p, 'cyan', 'blade5Active', 0);
    p.blade5ForcedEmitted = 1;
  } else if (isHorizontalBlade && p.currentStepIndex === 2) {
    // v8.0 Blade Hit 3 360° spin initial afterimage
    emitAfterimage(p, 'cyan', 'blade3Active', 0);
    p.blade3ForcedEmitted = 1;
  }

  // Rail hammer slam (Hit 1 slam, Hit 2 rising cleave, morph slam, & ground charge quake)
  if (isHeavy) {
    const isChargeQuake = chargeKind === 'hammer_quake';
    const isHammerHit2 = !isCharge && !isMorph && p.currentStepIndex === 1;
    if (isHammerHit2) {
      p.bus.emit('vfx:slash_cut', {
        x: center.x + p.facing * 30,
        y: center.y - 12,
        angle: slashAngle,
        length: 116,
        color: PALETTE.NEON_AMBER,
        durationMs: 175,
      });
      emitAfterimage(p, 'amber', 'hammer2Active', 0);
      p.hammer2ForcedEmitted = 1;
    }
    if (
      probedGroundY !== null &&
      (p.grounded || probedGroundY - (p.y + p.h) <= TILE_SIZE)
    ) {
      p.bus.emit('vfx:ground_crack', {
        x: center.x + p.facing * 26,
        y: probedGroundY,
        facing: p.facing,
        width: isChargeQuake
          ? Math.round(104 * tier.hammerShockwaveRangeMult)
          : isMorph || isHammerHit2
            ? 76
            : 64,
        color: PALETTE.NEON_AMBER,
        durationMs: isChargeQuake ? 900 : 680,
      });
    }
    p.bus.emit('vfx:chromatic', {
      durationMs: isChargeQuake ? 140 : JUICE.CHROMATIC_DURATION_MS,
      intensityPx: isChargeQuake ? 5 : JUICE.CHROMATIC_HEAVY_PX,
    });
    p.bus.emit('camera:shake', {
      intensity: isChargeQuake ? 10.5 : isHammerHit2 ? 9.6 : isMorph ? 9.0 : 8.8,
      durationMs: isChargeQuake ? 250 : isMorph || isHammerHit2 ? 200 : 185,
      dirX: p.facing * 0.35,
      dirY: isHammerHit2 ? -0.6 : 1,
    });
    if (isChargeQuake && isFullCharge) {
      spawnChargeTremorPillars(p, room);
      if (tier.hammerSpawnsTwinLightningPillars) {
        spawnOrbitalLightningPillars(
          p,
          room,
          center.x,
          p.currentAttackDamage,
          [p.facing * 76, -p.facing * 64],
          modifiers,
        );
      }
    }
  }

  if (breaksCrackedWall) {
    const expanded: AABB = {
      x: rect.x - 4,
      y: rect.y - 4,
      w: rect.w + 8,
      h: rect.h + 8,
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

  if (
    isHorizontalBlade &&
    Boolean(step.isFinisher) &&
    p.activeWeaponModsRef?.has('blade_phantom_wave')
  ) {
    spawnBladePhantomWave(p, step);
  }

  if (step.spawnsShockwave) {
    spawnHammerShockwave(p, modifiers, room);
  }
}
