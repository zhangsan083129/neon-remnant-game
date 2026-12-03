import {
  getTileAt,
  isSolidTile,
  worldToTile,
} from '../../combat/Physics';
import {
  BLADE_CHARGE_CONFIG,
  CHARGE_LEVEL_CONFIG,
  COMBAT,
  DASH_ARC_CONFIG,
  DASH_SLASH_CONFIG,
  HAMMER_AIR_SPIN_SLAM_CONFIG,
  JUICE,
  PALETTE,
  SLASH_TANGENT_ANGLES,
  TILE_SIZE,
  computeSoftCappedDamageMult,
} from '../../core/Config';
import {
  TileType,
  type AABB,
  type ComputedBuildModifiers,
  type Direction,
  type RoomInstance,
  type SlashStyle,
  type WeaponAttackStep,
  type WeaponId,
} from '../../types/game';
import {
  ECHO_HITBOX_ACTIVE_SEC,
  clamp,
} from './PlayerAttackDefs';
import {
  type PlayerState,
  getPlayerCenter,
} from './PlayerState';
import { getActionComboDamageMult } from './PlayerComboAndResources';

export function updatePendingChargeEchoes(p: PlayerState, dt: number): void {
  if (p.echoHitboxTimer > 0) {
    p.echoHitboxTimer = Math.max(0, p.echoHitboxTimer - dt);
    if (p.echoHitboxTimer === 0) {
      // Fallback delivery if player's primary activeHitbox occupied every frame of the echo window
      if (p.echoHitbox && !p.echoHitboxServed) {
        p.pendingProjectiles.push({
          id: `p_echo_fb_${++p.projectileSeq}`,
          owner: 'player',
          kind: 'phantom_wave',
          x: p.echoHitbox.rect.x,
          y: p.echoHitbox.rect.y,
          vx: 0,
          vy: 0,
          w: p.echoHitbox.rect.w,
          h: p.echoHitbox.rect.h,
          damage: p.echoHitbox.damage,
          color: PALETTE.CHARGE_ECHO_VIOLET,
          life: 0.05,
          maxLife: 0.05,
          piercing: true,
          breaksShield: false,
          breaksCrackedWall: false,
          canDeflect: false,
          facing: p.echoHitbox.facing,
          isChargeAttack: true,
          chargeLevel: p.echoHitbox.chargeLevel,
          poiseDamage: p.echoHitbox.poiseDamage,
          staggerPower: p.echoHitbox.staggerPower,
          isSecondaryProc: true,
          canTriggerProcs: false,
          hitIds: new Set<string>(),
        });
      }
      p.echoHitbox = null;
      p.echoHitboxServed = false;
    }
  }

  if (p.pendingChargeEchoes.length === 0) return;

  for (let i = p.pendingChargeEchoes.length - 1; i >= 0; i--) {
    const echo = p.pendingChargeEchoes[i];
    echo.timer -= dt;
    if (echo.timer > 0) continue;

    p.pendingChargeEchoes.splice(i, 1);

    const echoAngle =
      echo.facing === 1
        ? SLASH_TANGENT_ANGLES.blade_charge_cleave_echo
        : Math.PI - SLASH_TANGENT_ANGLES.blade_charge_cleave_echo;

    p.echoHitbox = {
      id: `p_echo_${++p.attackSeq}`,
      source: 'player',
      rect: { ...echo.rect },
      damage: echo.damage,
      knockback: { ...echo.knockback },
      hitstopMs: 42,
      shakeIntensity: 4.2,
      facing: echo.facing,
      weaponId: 'neon_blade',
      comboStep: 4,
      slashStyle: 'blade_charge_cleave_echo',
      slashAngle: echoAngle,
      isCrit: false,
      isFinisher: false,
      breaksShield: false,
      breaksCrackedWall: false,
      isHeavy: false,
      isDashSlash: false,
      isAirSlash: false,
      canDeflect: false,
      attackDir: echo.facing === 1 ? 'right' : 'left',
      isChargeAttack: true,
      isFullCharge: true,
      chargeLevel: echo.chargeLevel,
      isPhantomEcho: true,
      isSecondaryProc: true,
      staggerPower: echo.staggerPower,
      triggersDimensionalCut: false,
      poiseDamage: echo.poiseDamage,
      hitConfirmed: false,
      hitEntityIds: new Set<string>(),
    };
    p.echoHitboxTimer = ECHO_HITBOX_ACTIVE_SEC;
    p.echoHitboxServed = false;

    p.bus.emit('player:charge_echo', {
      x: echo.x,
      y: echo.y,
      facing: echo.facing,
      chargeLevel: echo.chargeLevel,
      slashStyle: 'blade_charge_cleave_echo',
      rangeMult: echo.rangeMult,
    });
    p.bus.emit('player:attack', {
      x: echo.x,
      y: echo.y,
      facing: echo.facing,
      weaponId: 'neon_blade',
      comboStep: 4,
      isCrit: echo.chargeLevel >= 3,
      slashStyle: 'blade_charge_cleave_echo',
      tangentAngle: echoAngle,
      attackDir: echo.facing === 1 ? 'right' : 'left',
      isChargeRelease: true,
      chargeRatio: 1,
      chargeLevel: echo.chargeLevel,
      isPhantomEcho: true,
    });
    p.bus.emit('player:move_fx', {
      kind: 'charge_echo_aura',
      x: echo.x + echo.facing * 26,
      y: echo.y - 4,
      dir: echo.facing,
      color:
        echo.chargeLevel >= 3 ? PALETTE.SPIRE_CRIMSON : PALETTE.CHARGE_ECHO_VIOLET,
      intensity: 1,
    });
    p.bus.emit('vfx:slash_cut', {
      x: echo.x + echo.facing * 42 * echo.rangeMult,
      y: echo.y - 8,
      angle: echoAngle,
      length: Math.round(145 * echo.rangeMult),
      color:
        echo.chargeLevel >= 3 ? PALETTE.SPIRE_CRIMSON : PALETTE.CHARGE_ECHO_VIOLET,
      durationMs: 185,
    });
    p.bus.emit('camera:shake', {
      intensity: 4.0,
      durationMs: 110,
      dirX: echo.facing,
    });
  }
}

export function spawnBladePhantomWave(p: PlayerState, step: WeaponAttackStep): void {
  const center = getPlayerCenter(p);
  const baseDmg = p.currentAttackDamage / Math.max(0.5, step.damageMult);
  const waveDmg = Math.max(6, Math.round(baseDmg * 1.1));
  p.pendingProjectiles.push({
    id: `p_phantom_${++p.projectileSeq}`,
    owner: 'player',
    kind: 'phantom_wave',
    x: center.x + p.facing * 18 - 17,
    y: center.y - 12,
    vx: p.facing * 390,
    vy: 0,
    w: 34,
    h: 24,
    damage: waveDmg,
    color: PALETTE.NEON_CYAN,
    life: 0.55,
    maxLife: 0.55,
    piercing: true,
    breaksShield: false,
    breaksCrackedWall: false,
    canDeflect: false,
    facing: p.facing,
    poiseDamage: COMBAT.POISE_DMG_BLADE_LIGHT,
    hitIds: new Set<string>(),
  });
}

export function spawnRisingCrescentWave(p: PlayerState, modifiers: ComputedBuildModifiers): void {
  const center = getPlayerCenter(p);
  const tier = CHARGE_LEVEL_CONFIG[p._chargeLevel];
  const risingCfg = BLADE_CHARGE_CONFIG.rising;
  const baseVy = risingCfg.waveVy;
  const waveDmg =
    p.currentRisingWaveDamage > 0
      ? p.currentRisingWaveDamage
      : Math.max(
          10,
          Math.round(
            p.currentAttackDamage *
              (COMBAT.BLADE_CHARGE_RISING_WAVE_MULT / COMBAT.BLADE_CHARGE_RISING_MELEE_MULT),
          ),
        );
  const waveW = Math.round(
    risingCfg.waveBaseWidth *
      tier.risingWaveSizeMult *
      (1 + Math.max(0, modifiers.risingWaveWidthBonus ?? 0)),
  );
  const waveH = Math.round(risingCfg.waveBaseHeight * tier.risingWaveSizeMult);
  const waveLife = Math.max(risingCfg.waveLifeSec, 0.7);
  const hasTwinCrescentMod = Boolean(p.activeWeaponModsRef?.has('blade_twin_crescent'));

  if (tier.risingWaveTwinCross) {
    // Lv.3 三阶·次元满月奥义: twin crossed giant waves with crossAngleRad
    const slants = [-0.24, 0.24];
    for (let i = 0; i < slants.length; i++) {
      const slant = slants[i];
      const wVx = Math.sin(slant) * Math.abs(baseVy) * 0.46 + p.facing * 22;
      const wVy = Math.cos(slant) * baseVy;
      const xOffset = i === 0 ? -14 : 14;
      p.pendingProjectiles.push({
        id: `p_crescent_${++p.projectileSeq}`,
        owner: 'player',
        kind: 'crescent_wave',
        x: center.x + p.facing * 6 + xOffset - waveW * 0.5,
        y: center.y - 38,
        vx: wVx,
        vy: wVy,
        w: waveW,
        h: waveH,
        damage: waveDmg,
        color: i === 0 ? PALETTE.SPIRE_CRIMSON : PALETTE.NEON_CYAN,
        life: waveLife,
        maxLife: waveLife,
        piercing: true,
        breaksShield: false,
        breaksCrackedWall: false,
        canDeflect: true,
        triggersDimensionalCut: true,
        isChargeAttack: true,
        chargeLevel: p._chargeLevel,
        crossAngleRad: slant,
        bonusDamagePct: hasTwinCrescentMod ? 0.3 : undefined,
        bonusCritChance: 0.2,
        staggerPower: 48,
        poiseDamage: COMBAT.POISE_DMG_BLADE_CHARGE,
        rotRad: Math.atan2(wVy, wVx),
        facing: p.facing,
        hitIds: new Set<string>(),
      });
    }
  } else {
    const vx = p.facing * 30;
    const xOffsets = hasTwinCrescentMod ? [-18, 18] : [0];
    for (const xOffset of xOffsets) {
      p.pendingProjectiles.push({
        id: `p_crescent_${++p.projectileSeq}`,
        owner: 'player',
        kind: 'crescent_wave',
        x: center.x + p.facing * 6 + xOffset - waveW * 0.5,
        y: center.y - 38,
        vx,
        vy: baseVy,
        w: waveW,
        h: waveH,
        damage: waveDmg,
        color:
          p._chargeLevel >= 2 ? PALETTE.CHARGE_ECHO_VIOLET : PALETTE.NEON_CYAN,
        life: waveLife,
        maxLife: waveLife,
        piercing: true,
        breaksShield: false,
        breaksCrackedWall: false,
        canDeflect: true,
        triggersDimensionalCut: true,
        isChargeAttack: true,
        chargeLevel: p._chargeLevel,
        bonusCritChance: 0.2,
        staggerPower: 45,
        poiseDamage: COMBAT.POISE_DMG_BLADE_CHARGE,
        rotRad: Math.atan2(baseVy, vx),
        facing: p.facing,
        hitIds: new Set<string>(),
      });
    }
  }

  // Lv.2+ Charge Evolution OR Ion Crescent relic: spawn ionized burn trail along rising path
  if (tier.risingWaveIonTrail || modifiers.risingWaveIonTrail) {
    const trailW = Math.max(40, Math.round(waveW * 0.72));
    const trailH = 74;
    const trailBonusMult = computeSoftCappedDamageMult(
      (modifiers.damageMult - 1) + modifiers.chargeDamageBonus,
    );
    const trailDmg = Math.max(6, Math.round(waveDmg * trailBonusMult * 0.26));
    const trailColor =
      p._chargeLevel >= 3
        ? PALETTE.SPIRE_CRIMSON
        : p._chargeLevel >= 2
          ? PALETTE.CHARGE_ECHO_VIOLET
          : PALETTE.NEON_CYAN;
    const yOffsets = [center.y - 38 - trailH, center.y - 38 - trailH * 1.95];
    for (let i = 0; i < yOffsets.length; i++) {
      p.pendingProjectiles.push({
        id: `p_iontrail_${++p.projectileSeq}`,
        owner: 'player',
        kind: 'ion_trail',
        x: center.x + p.facing * 6 - trailW * 0.5,
        y: yOffsets[i],
        vx: 0,
        vy: 0,
        w: trailW,
        h: trailH,
        damage: trailDmg,
        color: trailColor,
        life: 1.65 + i * 0.15,
        maxLife: 1.65 + i * 0.15,
        piercing: true,
        breaksShield: false,
        breaksCrackedWall: false,
        facing: p.facing,
        isChargeAttack: true,
        chargeLevel: p._chargeLevel,
        poiseDamage: 12,
        noKnockback: true,
        isSecondaryProc: true,
        hitIds: new Set<string>(),
      });
    }
  }
}

export function spawnChargeTremorPillars(p: PlayerState, room: RoomInstance): void {
  const center = getPlayerCenter(p);
  const tier = CHARGE_LEVEL_CONFIG[p._chargeLevel];
  const rangeMult = tier.hammerShockwaveRangeMult;
  const pillarOffsets = [
    Math.round(54 * Math.sqrt(rangeMult)),
    Math.round(110 * Math.sqrt(rangeMult)),
    Math.round(166 * Math.sqrt(rangeMult)),
  ];
  const pillarDelays = [0.08, 0.22, 0.36];
  const pillarDmg = Math.max(
    12,
    Math.round(p.currentAttackDamage * 0.55 * tier.hammerShockwaveDamageMult),
  );
  const pillarW = Math.round(32 * Math.sqrt(rangeMult));
  const pillarH = 78;

  for (let i = 0; i < pillarOffsets.length; i++) {
    const px = clamp(
      center.x + p.facing * pillarOffsets[i],
      TILE_SIZE + 8,
      room.width - TILE_SIZE - 8,
    );
    const groundY = probeGroundY(p, room, px) ?? p.y + p.h;
    p.pendingProjectiles.push({
      id: `p_pillar_${++p.projectileSeq}`,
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
      life: 0.32,
      maxLife: 0.32,
      piercing: true,
      breaksShield: true,
      breaksCrackedWall: true,
      delayTimer: pillarDelays[i],
      pillarIndex: i,
      facing: p.facing,
      isChargeAttack: true,
      chargeLevel: p._chargeLevel,
      staggerPower: 30,
      poiseDamage: 75,
      hitIds: new Set<string>(),
    });
  }
}

export function spawnOrbitalLightningPillars(
  p: PlayerState,
  room: RoomInstance,
  originX: number,
  baseDamage: number,
  offsets: readonly number[],
  modifiers?: ComputedBuildModifiers,
): void {
  const tier = CHARGE_LEVEL_CONFIG[p._chargeLevel];
  if (!tier.hammerSpawnsTwinLightningPillars) return;

  const pillarW = 30;
  const pillarH = 220;
  const preScaleMult = modifiers
    ? computeSoftCappedDamageMult(
        (modifiers.damageMult - 1) + modifiers.chargeDamageBonus,
      )
    : 1;
  const pillarDmg = Math.max(
    14,
    Math.round(baseDamage * preScaleMult * tier.hammerLightningPillarDamageMult),
  );
  const total = offsets.length;
  for (let i = 0; i < total; i++) {
    const px = clamp(
      originX + offsets[i],
      TILE_SIZE + 14,
      room.width - TILE_SIZE - 14,
    );
    const groundY = probeGroundY(p, room, px) ?? p.y + p.h;
    const color = i % 2 === 0 ? PALETTE.SPIRE_CRIMSON : PALETTE.NEON_CYAN;
    p.pendingProjectiles.push({
      id: `p_orbital_${++p.projectileSeq}`,
      owner: 'player',
      kind: 'orbital_pillar',
      x: px - pillarW * 0.5,
      y: groundY - pillarH,
      vx: 0,
      vy: 0,
      w: pillarW,
      h: pillarH,
      damage: pillarDmg,
      color,
      life: 0.46,
      maxLife: 0.46,
      piercing: true,
      breaksShield: true,
      breaksCrackedWall: true,
      pillarIndex: i,
      facing: p.facing,
      isChargeAttack: true,
      chargeLevel: 3,
      staggerPower: 38,
      poiseDamage: 85,
      isSecondaryProc: true,
      canTriggerProcs: false,
      hitIds: new Set<string>(),
    });
    p.bus.emit('combat:orbital_pillar', {
      x: px,
      y: groundY,
      damage: pillarDmg,
      index: i,
      total,
      color,
    });
  }
}

export function triggerMeteorGroundImpact(p: PlayerState): void {
  p.meteorSlamTriggered = true;
  const footX = p.x + p.w * 0.5;
  const footY = p.y + p.h;
  const tier = CHARGE_LEVEL_CONFIG[p._chargeLevel];

  p.squash.impulse(1.34, 0.68);
  p.bus.emit('combat:shockwave', {
    x: footX,
    y: footY - 2,
    radius: Math.round(96 * tier.cleaveRangeMult),
    color: p._chargeLevel >= 3 ? PALETTE.SPIRE_CRIMSON : PALETTE.NEON_CYAN,
  });
  p.bus.emit('vfx:ground_crack', {
    x: footX,
    y: footY,
    facing: p.facing,
    width: Math.round(86 * tier.cleaveRangeMult),
    color: PALETTE.NEON_CYAN,
    durationMs: 700,
  });
  p.bus.emit('vfx:chromatic', {
    durationMs: JUICE.CHROMATIC_DURATION_MS,
    intensityPx: JUICE.CHROMATIC_HEAVY_PX,
  });
  p.bus.emit('camera:shake', {
    intensity: 8.5,
    durationMs: 200,
    dirY: 1,
  });

  const surgeDmg = Math.max(8, Math.round(p.currentAttackDamage * 0.65));
  const waveLife = 0.56;
  const dirs: Direction[] = [-1, 1];
  for (const dir of dirs) {
    p.pendingProjectiles.push({
      id: `p_surge_${++p.projectileSeq}`,
      owner: 'player',
      kind: 'surge_wave',
      x: footX + dir * 10 - 12,
      y: footY - 20,
      vx: dir * 340,
      vy: 0,
      w: 24,
      h: 20,
      damage: surgeDmg,
      color: p._chargeLevel >= 3 ? PALETTE.SPIRE_CRIMSON : PALETTE.NEON_CYAN,
      life: waveLife,
      maxLife: waveLife,
      piercing: true,
      breaksShield: false,
      breaksCrackedWall: false,
      isChargeAttack: true,
      chargeLevel: p._chargeLevel,
      staggerPower: 28,
      poiseDamage: 30,
      isGroundWave: true,
      facing: dir,
      hitIds: new Set<string>(),
    });
  }
}

export function resolveSlashStyle(
  p: PlayerState,
  weaponId: WeaponId,
  stepIndex: number,
  step: WeaponAttackStep,
): SlashStyle {
  if (step.slashStyle) return step.slashStyle;
  if (weaponId === 'rail_hammer') {
    return stepIndex === 1 ? 'hammer_rising_cleave' : 'hammer_slam';
  }
  if (stepIndex === 0) return 'blade_combo_1';
  if (stepIndex === 1) return 'blade_combo_2';
  if (stepIndex === 2) return 'blade_combo_3';
  if (stepIndex === 3) return 'blade_combo_4_a';
  return 'blade_combo_5';
}

export function resolveSlashAngle(
  p: PlayerState,
  slashStyle: SlashStyle,
  step: WeaponAttackStep,
  facing: Direction,
): number {
  const rightAngle = step.tangentAngle ?? SLASH_TANGENT_ANGLES[slashStyle];
  return facing === 1 ? rightAngle : Math.PI - rightAngle;
}

export function probeGroundY(p: PlayerState, room: RoomInstance, probeX: number): number | null {
  const feetY = p.y + p.h;
  if (p.grounded) return feetY;

  const col = worldToTile(probeX);
  const startRow = worldToTile(feetY);
  const maxRow = Math.min(room.rows - 1, startRow + 3);
  for (let row = startRow; row <= maxRow; row++) {
    const tile = getTileAt(room, col, row);
    if (isSolidTile(tile) || tile === TileType.OneWay) {
      const surfaceY = row * TILE_SIZE;
      return surfaceY >= feetY - 2 ? surfaceY : null;
    }
  }
  return null;
}

export function computeAttackRect(p: PlayerState, step: WeaponAttackStep): AABB {
  const center = getPlayerCenter(p);

  // v8.0 8-Way Dash-Slash oriented bounding coverage aligned along (dashSlashDirX, dashSlashDirY)
  if (p.currentAttackIsDashSlash) {
    const dirX = p.dashSlashDirX;
    const dirY = p.dashSlashDirY;
    const cx = center.x + dirX * DASH_SLASH_CONFIG.hitboxForwardOffset;
    const cy = center.y + dirY * DASH_SLASH_CONFIG.hitboxForwardOffset;
    const w = Math.round(
      Math.abs(dirX) * DASH_SLASH_CONFIG.hitboxLength +
        Math.abs(dirY) * DASH_SLASH_CONFIG.hitboxWidth,
    );
    const h = Math.round(
      Math.abs(dirY) * DASH_SLASH_CONFIG.hitboxLength +
        Math.abs(dirX) * DASH_SLASH_CONFIG.hitboxWidth,
    );
    return {
      x: cx - w * 0.5,
      y: cy - h * 0.5,
      w,
      h,
    };
  }

  // v8.0 Blade 180° Half-Moon Cleave scaled by Charge Evolution level
  if (p.currentChargeKind === 'blade_cleave') {
    const rangeMult = CHARGE_LEVEL_CONFIG[p._chargeLevel].cleaveRangeMult;
    const w = Math.round(step.hitboxSize.x * rangeMult);
    const h = Math.round(step.hitboxSize.y * rangeMult);
    const ox = Math.round(step.hitboxOffset.x * rangeMult);
    const oy = Math.round(step.hitboxOffset.y * rangeMult);
    return {
      x: center.x + ox * p.facing - w * 0.5,
      y: center.y + oy - h * 0.5,
      w,
      h,
    };
  }

  // v8.0 Rail Hammer 3-Stage Air Spin Slam
  if (p.currentChargeKind === 'hammer_air_spin_slam') {
    if (p.hammerAirStage === 'spin') {
      const d = HAMMER_AIR_SPIN_SLAM_CONFIG.spinRadius * 2;
      return {
        x: center.x - d * 0.5,
        y: center.y - d * 0.5,
        w: d,
        h: d,
      };
    }
    if (p.hammerAirStage === 'dive') {
      const w = HAMMER_AIR_SPIN_SLAM_CONFIG.diveHitboxSize.x;
      const h = HAMMER_AIR_SPIN_SLAM_CONFIG.diveHitboxSize.y;
      return {
        x: center.x - w * 0.5,
        y: center.y + 10 - h * 0.5,
        w,
        h,
      };
    }
    const rangeMult = CHARGE_LEVEL_CONFIG[p._chargeLevel].hammerShockwaveRangeMult;
    const w = Math.round(HAMMER_AIR_SPIN_SLAM_CONFIG.slamHitboxSize.x * rangeMult);
    const h = HAMMER_AIR_SPIN_SLAM_CONFIG.slamHitboxSize.y;
    const footY = p.y + p.h;
    return {
      x: center.x - w * 0.5,
      y: footY - h,
      w,
      h,
    };
  }

  return {
    x: center.x + step.hitboxOffset.x * p.facing - step.hitboxSize.x * 0.5,
    y: center.y + step.hitboxOffset.y - step.hitboxSize.y * 0.5,
    w: step.hitboxSize.x,
    h: step.hitboxSize.y,
  };
}

export function syncActiveHitboxPosition(p: PlayerState): void {
  if (!p.activeHitbox || !p.currentStep) return;
  p.activeHitbox.rect = computeAttackRect(p, p.currentStep);
}

export function spawnHammerShockwave(
  p: PlayerState,
  modifiers: ComputedBuildModifiers,
  room: RoomInstance,
): void {
  const center = getPlayerCenter(p);
  const isChargeQuake = p.currentChargeKind === 'hammer_quake';
  const tier = CHARGE_LEVEL_CONFIG[p._chargeLevel];
  const rangeMult = isChargeQuake ? tier.hammerShockwaveRangeMult : 1;
  const dmgMult = isChargeQuake ? tier.hammerShockwaveDamageMult : 1;
  const waveH = Math.round(18 * Math.sqrt(rangeMult));
  const waveW = Math.round(24 * rangeMult);
  const waveY = p.y + p.h - waveH;
  const aftershockStacks = Math.max(0, modifiers.heavyAftershock);
  const waveDamage = Math.max(
    4,
    Math.round(
      p.currentAttackDamage *
        (COMBAT.HAMMER_SHOCKWAVE_MULT + 0.12 * aftershockStacks) *
        dmgMult,
    ),
  );
  const waveLife = COMBAT.HAMMER_SHOCKWAVE_LIFE_SEC * rangeMult;

  p.bus.emit('combat:shockwave', {
    x: center.x + p.facing * 20,
    y: p.y + p.h - 4,
    radius: Math.round((56 + aftershockStacks * 12) * rangeMult),
    color: PALETTE.NEON_AMBER,
  });

  const dirs: Direction[] =
    aftershockStacks > 0 || isChargeQuake
      ? [p.facing, (-p.facing) as Direction]
      : [p.facing];

  for (const dir of dirs) {
    p.pendingProjectiles.push({
      id: `p_wave_${++p.projectileSeq}`,
      owner: 'player',
      kind: 'shockwave',
      x: center.x + dir * 14 - waveW * 0.5,
      y: waveY,
      vx: dir * Math.round(265 * Math.sqrt(rangeMult)),
      vy: 0,
      w: waveW,
      h: waveH,
      damage: waveDamage,
      color: PALETTE.NEON_AMBER,
      life: waveLife,
      maxLife: waveLife,
      piercing: true,
      breaksShield: true,
      breaksCrackedWall: true,
      isChargeAttack: isChargeQuake,
      chargeLevel: isChargeQuake ? p._chargeLevel : undefined,
      poiseDamage: isChargeQuake ? 68 : 55,
      isGroundWave: true,
      hitIds: new Set<string>(),
    });
  }

  if (p.activeWeaponModsRef?.has('hammer_plasma_wake')) {
    const wakeW = 72;
    const wakeH = 14;
    const wakeCenterX = clamp(
      center.x + p.facing * 48,
      TILE_SIZE + wakeW * 0.5,
      room.width - TILE_SIZE - wakeW * 0.5,
    );
    const groundY = probeGroundY(p, room, wakeCenterX) ?? p.y + p.h;
    const wakeDmg = Math.max(6, Math.round(p.currentAttackDamage * 0.28));
    p.pendingProjectiles.push({
      id: `p_wake_${++p.projectileSeq}`,
      owner: 'player',
      kind: 'plasma_wake',
      x: wakeCenterX - wakeW * 0.5,
      y: groundY - wakeH,
      vx: 0,
      vy: 0,
      w: wakeW,
      h: wakeH,
      damage: wakeDmg,
      color: PALETTE.NEON_AMBER,
      life: 2.6,
      maxLife: 2.6,
      piercing: true,
      breaksShield: false,
      breaksCrackedWall: false,
      facing: p.facing,
      poiseDamage: 12,
      hitIds: new Set<string>(),
    });
  }
}

export function triggerDoubleJumpShockwave(p: PlayerState, modifiers: ComputedBuildModifiers): void {
  const center = getPlayerCenter(p);
  const stacks = Math.max(1, modifiers.doubleJumpShockwave);
  const radius = 64 + (stacks - 1) * 14;
  // v1.1 Clean base damage contract (bonusPool applied once in damageEnemy)
  const damage = Math.max(
    6,
    Math.round((14 + (stacks - 1) * 8) * getActionComboDamageMult(p)),
  );

  p.bus.emit('combat:shockwave', {
    x: center.x,
    y: p.y + p.h,
    radius,
    color: PALETTE.NEON_CYAN,
  });
  p.bus.emit('camera:shake', {
    intensity: 3.2,
    durationMs: 110,
    dirY: 1,
  });

  const dirs: Direction[] = [-1, 1];
  for (const dir of dirs) {
    p.pendingProjectiles.push({
      id: `p_djwave_${++p.projectileSeq}`,
      owner: 'player',
      kind: 'shockwave',
      x: center.x - 11,
      y: p.y + p.h - 22,
      vx: dir * 275,
      vy: 0,
      w: 22,
      h: 24,
      damage,
      color: PALETTE.NEON_CYAN,
      life: 0.24 + (stacks - 1) * 0.04,
      maxLife: 0.24 + (stacks - 1) * 0.04,
      piercing: true,
      breaksShield: false,
      breaksCrackedWall: false,
      poiseDamage: 18,
      isGroundWave: false,
      hitIds: new Set<string>(),
    });
  }
}

export function spawnDashArc(p: PlayerState, modifiers: ComputedBuildModifiers): void {
  const center = getPlayerCenter(p);
  const stacks = Math.max(1, modifiers.dashLeavesArc);
  const baseArcDmg =
    DASH_ARC_CONFIG.BASE_DAMAGE + (stacks - 1) * DASH_ARC_CONFIG.STACK_DAMAGE;
  const hasStormOverload = modifiers.activeSynergies.includes('storm_overload');
  const stormMult = hasStormOverload ? DASH_ARC_CONFIG.STORM_OVERLOAD_DAMAGE_MULT : 1;
  // Softened damageMult scaling so dash_arc remains light chip damage and never eclipses weapons
  const softBuildMult = 1 + Math.max(0, modifiers.damageMult - 1) * 0.5;
  const damage = Math.max(
    1,
    Math.round(baseArcDmg * stormMult * softBuildMult * getActionComboDamageMult(p)),
  );

  p.pendingProjectiles.push({
    id: `p_arc_${++p.projectileSeq}`,
    owner: 'player',
    kind: 'dash_arc',
    x: center.x - 10,
    y: p.y + 4,
    vx: 0,
    vy: 0,
    w: 20,
    h: 22,
    damage,
    color: PALETTE.NEON_CYAN,
    life: DASH_ARC_CONFIG.LIFE_SEC,
    maxLife: DASH_ARC_CONFIG.LIFE_SEC,
    piercing: true,
    breaksShield: false,
    breaksCrackedWall: false,
    poiseDamage: DASH_ARC_CONFIG.POISE_DAMAGE,
    canTriggerProcs: false,
    noHitstun: true,
    noKnockback: true,
    isSecondaryProc: true,
    hitIds: new Set<string>(),
  });
}
