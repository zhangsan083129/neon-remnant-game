import {
  COMBAT,
  DASH_ARC_CONFIG,
  ENEMY_STATS,
  JUICE,
  PALETTE,
  PARRY_COUNTER_CONFIG,
  TELEGRAPH_FLOORS,
  TILE_SIZE,
  computeSoftCappedDamageMult,
} from '../../core/Config';
import type { ComputedBuildModifiers, Direction, Vec2, WeaponModId } from '../../types/game';
import type { Player } from '../Player';
import {
  CHAIN_LIGHTNING_RANGE,
  VOLATILE_COUNTDOWN_SEC,
  isBossType,
  isAntiAirEnemyType,
  getBossPhase2Ratio,
  getCenterOf,
  type DamageOptions,
  type EnemyRuntime,
  type EnemyContext,
} from './EnemyRuntimeTypes';

export function activatePogoOverloadCounter(ctx: EnemyContext, enemy: EnemyRuntime, player: Player): void {
  const center = getCenterOf(enemy);
  ctx.bus.emit('vfx:floating_text', {
    x: center.x,
    y: enemy.y - 14,
    text: '对空霸体!',
    color: PALETTE.NEON_MAGENTA,
    size: 'sm',
    lifeMs: 650,
    vy: -32,
  });
  ctx.bus.emit('combat:shockwave', {
    x: center.x,
    y: center.y,
    radius: 42,
    color: PALETTE.NEON_MAGENTA,
  });
  if (
    isAntiAirEnemyType(enemy.type) &&
    enemy.state !== 'stunned' &&
    enemy.poiseBrokenTimer <= 0 &&
    enemy.state !== 'anti_air_strike'
  ) {
    ctx.startAntiAirTelegraph(enemy, player.getCenter(), true);
  }
}

export function triggerSmallStormArcChain(
  ctx: EnemyContext,
  origin: EnemyRuntime,
  arcDamage: number,
  player: Player,
  modifiers: ComputedBuildModifiers,
): void {
  const fromPos = getCenterOf(origin);
  let best: EnemyRuntime | null = null;
  let bestDist = CHAIN_LIGHTNING_RANGE;

  for (const candidate of ctx.enemies) {
    if (
      candidate.dead ||
      candidate.id === origin.id ||
      candidate.state === 'volatile_countdown' ||
      candidate.launchedBomb
    ) {
      continue;
    }
    const cPos = getCenterOf(candidate);
    const d = Math.hypot(cPos.x - fromPos.x, cPos.y - fromPos.y);
    if (d < bestDist) {
      bestDist = d;
      best = candidate;
    }
  }

  if (!best) return;

  const toPos = getCenterOf(best);
  const boltDamage = Math.max(3, Math.round(arcDamage * 0.75));
  ctx.bus.emit('combat:chain_lightning', {
    from: fromPos,
    to: toPos,
    damage: boltDamage,
  });

  const dir: Direction = toPos.x >= fromPos.x ? 1 : -1;
  ctx.damageEnemy(
    best,
    {
      rawDamage: boltDamage,
      knockback: { x: 0, y: 0 },
      hitstopMs: 0,
      shakeIntensity: 0.6,
      facing: dir,
      sourceX: fromPos.x,
      guaranteedCrit: false,
      breaksShield: false,
      isHeavy: false,
      canTriggerProcs: false,
      noHitstun: true,
      noKnockback: true,
      isSecondaryProc: true,
      poiseDamage: DASH_ARC_CONFIG.POISE_DAMAGE,
    },
    player,
    modifiers,
  );
}

export function triggerChainLightning(
  ctx: EnemyContext,
  origin: EnemyRuntime,
  critDamage: number,
  player: Player,
  modifiers: ComputedBuildModifiers,
  maxTargetsOverride?: number,
): void {
  // v1.1 Derived 0.38x from final critDamage; marked isSecondaryProc so bonusPool/crit NEVER double-dip!
  const chainDamage = Math.max(4, Math.round(critDamage * 0.38));
  const maxTargets = Math.max(1, Math.floor(maxTargetsOverride ?? modifiers.critChainCount));
  const visited = new Set<string>([origin.id]);

  let fromPos = getCenterOf(origin);

  for (let i = 0; i < maxTargets; i++) {
    let best: EnemyRuntime | null = null;
    let bestDist = CHAIN_LIGHTNING_RANGE;

    for (const candidate of ctx.enemies) {
      if (candidate.dead || candidate.state === 'volatile_countdown' || visited.has(candidate.id)) {
        continue;
      }
      const cPos = getCenterOf(candidate);
      const d = Math.hypot(cPos.x - fromPos.x, cPos.y - fromPos.y);
      if (d < bestDist) {
        bestDist = d;
        best = candidate;
      }
    }

    if (!best) break;
    visited.add(best.id);

    const toPos = getCenterOf(best);
    ctx.bus.emit('combat:chain_lightning', {
      from: fromPos,
      to: toPos,
      damage: chainDamage,
    });

    const dir: Direction = toPos.x >= fromPos.x ? 1 : -1;
    ctx.damageEnemy(
      best,
      {
        rawDamage: chainDamage,
        knockback: { x: dir * 65, y: -35 },
        hitstopMs: 0,
        shakeIntensity: 1.5,
        facing: dir,
        sourceX: fromPos.x,
        guaranteedCrit: false,
        breaksShield: false,
        isHeavy: false,
        canTriggerProcs: false,
        isSecondaryProc: true,
        poiseDamage: 12,
      },
      player,
      modifiers,
    );

    fromPos = toPos;
  }
}

export function applyAcidTick(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  damage: number,
  player: Player,
  modifiers: ComputedBuildModifiers,
): void {
  if (enemy.dead || enemy.state === 'volatile_countdown') return;
  const center = getCenterOf(enemy);
  enemy.hp = Math.max(0, enemy.hp - damage);
  enemy.hitFlashTimer = Math.max(enemy.hitFlashTimer, 0.06);

  ctx.bus.emit('enemy:hit', {
    enemyId: enemy.id,
    enemyType: enemy.type,
    x: center.x,
    y: center.y,
    damage,
    isCrit: false,
    isBackstab: false,
    blocked: false,
    shieldBroken: false,
    hitstopMs: 0,
    shakeIntensity: 0,
    facing: enemy.facing,
    isDot: true,
  });

  if (
    isBossType(enemy.type) &&
    enemy.bossPhase === 1 &&
    enemy.state !== 'staggered' &&
    enemy.hp > 0 &&
    enemy.hp <= enemy.maxHp * getBossPhase2Ratio(enemy.type)
  ) {
    triggerBossPhase2(ctx, enemy);
  }

  if (enemy.hp <= 0) {
    handleLethalDamage(ctx, enemy, player, modifiers);
  }
}

export function triggerBossPhase2(ctx: EnemyContext, boss: EnemyRuntime): void {
  const center = getCenterOf(boss);
  boss.bossPhase = 2;
  ctx.clearEnemyTelegraph(boss);
  boss.state = 'phase_transition';
  boss.stateTimer = 0.85;
  boss.telegraphTimer = 0.85;
  boss.telegraphDuration = 0.85;
  boss.telegraphType = 'slam';
  boss.telegraphKind = 'slam';
  boss.vx = 0;
  boss.vy = 0;

  if (boss.type === 'boss_seraph') {
    boss.wingsActive = true;
  } else if (boss.type === 'boss_chimera') {
    ctx.bus.emit('enemy:attack_sfx', {
      enemyType: boss.type,
      kind: 'chimera_roar',
      x: center.x,
      y: center.y,
    });
  }

  const phaseColor =
    boss.type === 'boss_chimera'
      ? PALETTE.ACID_GREEN
      : boss.type === 'boss_seraph'
        ? PALETTE.SPIRE_GOLD
        : PALETTE.NEON_MAGENTA;

  ctx.bus.emit('boss:phase_change', {
    bossId: boss.id,
    bossType: boss.type,
    phase: 2,
    x: center.x,
    y: center.y,
  });
  ctx.bus.emit('combat:hitstop', { durationMs: 110 });
  ctx.bus.emit('combat:shockwave', {
    x: center.x,
    y: center.y,
    radius: 140,
    color: phaseColor,
  });
  ctx.bus.emit('camera:shake', {
    intensity: 9,
    durationMs: 420,
  });
}

export function handleLethalDamage(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  player: Player,
  modifiers: ComputedBuildModifiers,
): void {
  if (enemy.dead) return;

  if (enemy.eliteAffix === 'volatile' && enemy.state !== 'volatile_countdown') {
    ctx.clearEnemyTelegraph(enemy);
    if (enemy.type === 'aegis_pylon') {
      ctx.releasePylonShields(enemy);
    }
    enemy.state = 'volatile_countdown';
    enemy.volatileDuration = VOLATILE_COUNTDOWN_SEC;
    enemy.volatileTimer = VOLATILE_COUNTDOWN_SEC;
    enemy.phaseAlpha = 1;
    enemy.vx = 0;
    enemy.vy = 0;
    enemy.hitStunTimer = 0;
    enemy.poiseBrokenTimer = 0;
    return;
  }

  handleEnemyKill(ctx, enemy, player, modifiers);
}

export function handleEnemyKill(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  player: Player,
  modifiers: ComputedBuildModifiers,
): void {
  if (enemy.dead) return;
  enemy.dead = true;
  enemy.state = 'dead';
  ctx.clearEnemyTelegraph(enemy);

  if (enemy.type === 'aegis_pylon') {
    ctx.releasePylonShields(enemy);
  }

  player.addKill();
  if (modifiers.killShieldGain > 0) {
    player.addShield(modifiers.killShieldGain);
  }

  const shardDrop =
    enemy.shardDrop > 0
      ? Math.max(1, Math.round(enemy.shardDrop * modifiers.shardBonusMult))
      : 0;
  const center = getCenterOf(enemy);
  const isBoss = isBossType(enemy.type);

  ctx.bus.emit('enemy:kill', {
    enemyId: enemy.id,
    enemyType: enemy.type,
    x: center.x,
    y: center.y,
    shardDrop,
    isBoss,
    eliteAffix: enemy.eliteAffix,
  });

  if (isBoss) {
    ctx.bus.emit('combat:slowmo', {
      scale: JUICE.SLOWMO_SCALE,
      durationMs: JUICE.SLOWMO_DURATION_MS,
      recoverMs: JUICE.SLOWMO_RECOVER_MS,
    });
  }
}

export function tryHandleSporeLaunch(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  opts: DamageOptions,
  center: Vec2,
): boolean {
  // v5.0 Spore Kamikaze Live Bio-Bomb Launch Mechanic!
  if (
    enemy.type === 'spore_kamikaze' &&
    !enemy.launchedBomb &&
    opts.hitbox &&
    (enemy.state === 'swell' ||
      opts.isHeavy ||
      Boolean(opts.hitbox.isFinisher) ||
      enemy.hp - opts.rawDamage <= enemy.maxHp * 0.45)
  ) {
    enemy.launchedBomb = true;
    enemy.launchedAirTime = 0;
    enemy.sporeLockTimer = 0;
    enemy.sporeLockMax = 0;
    enemy.state = 'launched';
    enemy.telegraphType = 'explode';
    enemy.telegraphKind = 'explode';
    enemy.telegraphRadius = TELEGRAPH_FLOORS.SPORE_LOCKIN_RADIUS_PX;
    enemy.telegraphTimer = 1.4;
    enemy.telegraphDuration = 1.4;
    enemy.vx = opts.facing * 420;
    enemy.vy = -130;
    enemy.grounded = false;
    enemy.hitFlashTimer = JUICE.ENEMY_HIT_FLASH_MS / 1000;
    enemy.hitOutlineTimer = JUICE.ENEMY_HIT_OUTLINE_MS / 1000;
    enemy.squash.impulse(1.3, 0.72);
    enemy.hp = Math.max(1, enemy.hp);

    ctx.bus.emit('combat:spore_launch', {
      x: center.x,
      y: center.y,
      vx: enemy.vx,
      vy: enemy.vy,
    });
    ctx.bus.emit('combat:hitstop', { durationMs: 55 });
    ctx.bus.emit('camera:shake', {
      intensity: 4.5,
      durationMs: 110,
      dirX: opts.facing,
    });
    ctx.bus.emit('vfx:floating_text', {
      x: center.x,
      y: enemy.y - 10,
      text: '炸弹击飞!',
      color: PALETTE.ACID_GREEN,
      size: 'md',
      lifeMs: 700,
      vy: -38,
    });
    return true;
  }
  return false;
}

export function tryHandleParryStanceHit(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  opts: DamageOptions,
  player: Player,
  center: Vec2,
  isFromFront: boolean,
  shieldSurfaceX: number,
  impactY: number,
  resolvedSlashAngle: number,
): { outcome: 'parried' } | { outcome: 'shattered'; nextOpts: DamageOptions } | null {
  // v5.0 / v7.0 Cyber Ronin & Boss Seraph-Prime Mikiri / Golden Parry Stance Check
  if (!enemy.parryStance || (opts.noHitstun && !opts.hitbox)) {
    return null;
  }
  const breaksParry = opts.breaksShield || opts.isHeavy || !isFromFront;
  if (!breaksParry) {
    // v7.0 FRONTAL LIGHT STRIKE PARRIED -> 0 DAMAGE + LIGHT SLIDE + 0.28s COUNTER_WINDUP FLASH WINDOW!
    const windupSec = PARRY_COUNTER_CONFIG.COUNTER_WINDUP_SEC;
    enemy.parryStance = false;
    enemy.hitFlashTimer = JUICE.ENEMY_HIT_FLASH_MS / 1000;
    enemy.shieldBlockTimer = JUICE.RIOT_SHIELD_BLOCK_MS / 1000;
    enemy.squash.impulse(0.88, 1.14);

    // Light horizontal pushback slide ONLY (no upward launch or damage!)
    if (opts.hitbox && opts.hitbox.attackDir !== 'down') {
      player.applyKnockback(-opts.facing * 125);
    }

    ctx.bus.emit('combat:parry_clang', {
      x: shieldSurfaceX,
      y: impactY,
      facing: enemy.facing,
      broken: false,
    });
    ctx.bus.emit('enemy:attack_sfx', {
      enemyType: enemy.type,
      kind: 'ronin_parry',
      x: center.x,
      y: center.y,
    });
    ctx.bus.emit('vfx:floating_text', {
      x: center.x,
      y: enemy.y - 12,
      text: '见切弹开!',
      color: enemy.type === 'boss_seraph' ? PALETTE.SPIRE_GOLD : PALETTE.NEON_CYAN,
      size: 'md',
      lifeMs: 720,
      vy: -36,
    });
    ctx.bus.emit('enemy:hit', {
      enemyId: enemy.id,
      enemyType: enemy.type,
      x: center.x,
      y: center.y,
      damage: 0,
      isCrit: false,
      isBackstab: false,
      blocked: true,
      shieldBroken: false,
      hitstopMs: 55,
      shakeIntensity: 4.0,
      facing: opts.facing,
      slashAngle: resolvedSlashAngle,
      weaponId: opts.hitbox?.weaponId,
      comboStep: opts.hitbox?.comboStep,
      isHeavy: opts.isHeavy,
      isFinisher: Boolean(opts.hitbox?.isFinisher),
      impactX: shieldSurfaceX,
      impactY,
    });
    ctx.bus.emit('combat:hitstop', { durationMs: 55 });
    ctx.bus.emit('camera:shake', {
      intensity: 4.0,
      durationMs: 105,
      dirX: -opts.facing,
    });

    // Enter fair 280ms counter_windup flash window BEFORE lunging into counter_slash!
    ctx.clearTelegraphMeta(enemy);
    enemy.state = 'counter_windup';
    enemy.stateTimer = windupSec;
    enemy.counterWindupTimer = windupSec;
    enemy.counterWindupMax = windupSec;
    enemy.telegraphTimer = windupSec;
    enemy.telegraphDuration = windupSec;
    enemy.telegraphType = 'counter_windup';
    enemy.telegraphKind = 'counter_windup';
    enemy.telegraphDir = enemy.facing;
    enemy.telegraphUnparryable = false;
    if (ctx.currentRoom) {
      if (enemy.type === 'boss_seraph') {
        const counterDisp = ctx.computeDeceleratedDisplacement(390, 120, 560, 0.24);
        ctx.applyHorizontalLungeTelegraph(enemy, ctx.currentRoom, enemy.facing, counterDisp, 42);
      } else {
        const counterDisp = ctx.computeDeceleratedDisplacement(
          335 * Math.min(1.22, enemy.speedMult),
          110,
          540,
          0.22,
        );
        ctx.applyHorizontalLungeTelegraph(enemy, ctx.currentRoom, enemy.facing, counterDisp, 28);
      }
    } else {
      enemy.telegraphRange = enemy.type === 'boss_seraph' ? 115 : 88;
    }
    enemy.assassinSlashHit = false;
    enemy.bossSubHitPlayer = false;
    enemy.vx = 0;
    ctx.bus.emit('enemy:counter_windup', {
      enemyId: enemy.id,
      enemyType: enemy.type,
      x: center.x,
      y: center.y,
      facing: enemy.facing,
      durationSec: windupSec,
    });
    ctx.bus.emit('enemy:attack_sfx', {
      enemyType: enemy.type,
      kind: 'counter_windup',
      x: center.x,
      y: center.y,
    });
    return { outcome: 'parried' };
  }

  // PARRY SHATTERED BY RAIL HAMMER OR BACKSTAB!
  enemy.parryStance = false;
  ctx.clearEnemyTelegraph(enemy);
  ctx.bus.emit('combat:parry_clang', {
    x: center.x,
    y: center.y,
    facing: opts.facing,
    broken: true,
  });
  ctx.bus.emit('vfx:floating_text', {
    x: center.x,
    y: enemy.y - 12,
    text: '架刀击碎!',
    color: PALETTE.NEON_AMBER,
    size: 'lg',
    lifeMs: 850,
    vy: -40,
  });
  let nextOpts = opts;
  if (enemy.type === 'cyber_ronin') {
    enemy.poise = 0;
    enemy.state = 'stunned';
    enemy.stateTimer = 1.8;
    enemy.poiseBrokenTimer = 1.8;
    enemy.squash.impulse(1.26, 0.74);
  } else if (enemy.type === 'boss_seraph') {
    nextOpts = {
      ...opts,
      staggerPower: Math.max(opts.staggerPower ?? 0, 65),
    };
    enemy.state = 'stunned';
    enemy.stateTimer = 1.15;
    enemy.squash.impulse(1.26, 0.76);
  }
  return { outcome: 'shattered', nextOpts };
}

export function tryHandleRiotShieldHit(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  opts: DamageOptions,
  player: Player,
  modifiers: ComputedBuildModifiers,
  center: Vec2,
  isFromFront: boolean,
  shieldSurfaceX: number,
  impactY: number,
  resolvedSlashAngle: number,
  triggeredPogoOverload: boolean,
): 'blocked_hit' | 'broken' | null {
  // Riot Enforcer front shield check
  if (enemy.type !== 'riot_enforcer' || !enemy.shieldActive || !isFromFront) {
    return null;
  }
  if (opts.breaksShield) {
    enemy.shieldActive = false;
    enemy.shieldBrokenTimer = ENEMY_STATS.riot_enforcer.shieldStunMs / 1000;
    enemy.shieldBlockTimer = 0;
    enemy.state = 'stunned';
    enemy.stateTimer = enemy.shieldBrokenTimer;
    ctx.clearEnemyTelegraph(enemy);
    enemy.poise = 0;
    enemy.poiseBrokenTimer = Math.max(enemy.poiseBrokenTimer, COMBAT.ENEMY_POISE_STUN_SEC);
    return 'broken';
  }
  const reducedDmg = Math.max(
    1,
    Math.round(opts.rawDamage * (1 - COMBAT.SHIELD_FRONT_REDUCTION)),
  );
  enemy.hp = Math.max(0, enemy.hp - reducedDmg);
  enemy.hitFlashTimer = JUICE.ENEMY_HIT_FLASH_MS / 1000;
  enemy.shieldBlockTimer = JUICE.RIOT_SHIELD_BLOCK_MS / 1000;
  if (!opts.noHitstun) {
    enemy.hitJitterTimer = 0.06;
    enemy.hitJitterX = opts.facing * (JUICE.ENEMY_HIT_JITTER_AMP * 0.7);
    enemy.hitJitterY = -0.4;
    enemy.squash.impulse(0.9, 1.1);
  }
  if (!opts.noKnockback) {
    enemy.vx = opts.facing * 40;
  }

  // Slight recoil pushback on player ONLY for frontal melee hits (skip projectiles & aerial pogo down-slash)
  if (opts.hitbox && opts.hitbox.attackDir !== 'down') {
    player.applyKnockback(-opts.facing * 135, -55);
  }

  const suppressImpactFeel = Boolean(opts.noHitstun && opts.hitstopMs === 0);
  const blockHitstopMs = suppressImpactFeel ? 0 : COMBAT.LIGHT_HITSTOP_MS;
  const blockShake = suppressImpactFeel ? 0 : 2.5;

  ctx.bus.emit('enemy:hit', {
    enemyId: enemy.id,
    enemyType: enemy.type,
    x: center.x,
    y: center.y,
    damage: reducedDmg,
    isCrit: false,
    isBackstab: false,
    blocked: true,
    shieldBroken: false,
    hitstopMs: blockHitstopMs,
    shakeIntensity: blockShake,
    facing: opts.facing,
    slashAngle: resolvedSlashAngle,
    weaponId: opts.hitbox?.weaponId,
    comboStep: opts.hitbox?.comboStep,
    isHeavy: opts.isHeavy,
    isFinisher: Boolean(opts.hitbox?.isFinisher),
    impactX: shieldSurfaceX,
    impactY,
    isChargeAttack: opts.isChargeAttack,
    isMorphAttack: opts.isMorphAttack,
    attackDir: opts.attackDir,
  });
  if (blockHitstopMs > 0) {
    ctx.bus.emit('combat:hitstop', { durationMs: blockHitstopMs });
  }
  if (blockShake > 0) {
    ctx.bus.emit('camera:shake', {
      intensity: blockShake,
      durationMs: 85,
      dirX: -opts.facing,
    });
  }

  if (enemy.hp <= 0) {
    handleLethalDamage(ctx, enemy, player, modifiers);
  } else if (triggeredPogoOverload) {
    activatePogoOverloadCounter(ctx, enemy, player);
  }
  return 'blocked_hit';
}

/** v1.1 Poise Break Electromagnetic Nova AOE (base 18, secondary proc — zero double-dip) */
export function triggerPoiseBreakNova(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  center: Vec2,
  player: Player,
  modifiers: ComputedBuildModifiers,
): void {
  const novaStacks = Math.min(2, modifiers.poiseBreakNova);
  const novaDamage = Math.max(
    8,
    Math.round(
      18 *
        (novaStacks <= 1 ? 1 : 1.55) *
        computeSoftCappedDamageMult(modifiers.damageMult - 1),
    ),
  );
  const novaRadius = 90;
  ctx.bus.emit('combat:poise_nova', {
    x: center.x,
    y: center.y,
    radius: novaRadius,
    damage: novaDamage,
  });
  for (const other of ctx.enemies) {
    if (other.id === enemy.id || other.dead || other.state === 'volatile_countdown') continue;
    const oc = getCenterOf(other);
    if (Math.hypot(oc.x - center.x, oc.y - center.y) <= novaRadius) {
      const kbDir: Direction = oc.x >= center.x ? 1 : -1;
      ctx.damageEnemy(
        other,
        {
          rawDamage: novaDamage,
          knockback: { x: kbDir * 145, y: -95 },
          hitstopMs: 0,
          shakeIntensity: 3.5,
          facing: kbDir,
          sourceX: center.x,
          guaranteedCrit: false,
          breaksShield: false,
          isHeavy: false,
          canTriggerProcs: false,
          isSecondaryProc: true,
          poiseDamage: 24,
        },
        player,
        modifiers,
      );
    }
  }
}

/** v1.1 Rail Hammer Sky Lightning Strike (0.45s ICD, single secondary-proc bolt + rail_cataclysm poise pulse) */
export function triggerHammerSkyLightning(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  center: Vec2,
  player: Player,
  modifiers: ComputedBuildModifiers,
  hasRailCataclysm: boolean,
  activeMods?: ReadonlySet<WeaponModId>,
): void {
  if (ctx.hammerThunderCooldown > 0) return;
  const lightningStacks =
    modifiers.hammerLightningStacks +
    (activeMods?.has('hammer_orbital_strike') ? 1 : 0);
  if (lightningStacks <= 0) return;

  ctx.hammerThunderCooldown = COMBAT.HAMMER_THUNDER_ICD_SEC;
  const baseThunder =
    (20 + Math.max(0, lightningStacks - 1) * 10) * (hasRailCataclysm ? 1.35 : 1);
  const strikeDmg = Math.max(
    12,
    Math.round(baseThunder * computeSoftCappedDamageMult(modifiers.damageMult - 1)),
  );
  ctx.bus.emit('combat:thunder_strike', {
    x: center.x,
    y: center.y,
    damage: strikeDmg,
  });
  ctx.projectiles.push({
    id: `p_thunder_${++ctx.projSeq}`,
    owner: 'player',
    kind: 'thunder_bolt',
    x: center.x - 16,
    y: Math.max(TILE_SIZE, enemy.y - 96),
    vx: 0,
    vy: 0,
    w: 32,
    h: enemy.h + 104,
    damage: strikeDmg,
    color: PALETTE.NEON_CYAN,
    life: 0.24,
    maxLife: 0.24,
    piercing: true,
    breaksShield: true,
    canTriggerProcs: false,
    isSecondaryProc: true,
    poiseDamage: hasRailCataclysm ? 34 : 24,
    staggerPower: 16,
    hitIds: new Set<string>(),
  });

  if (hasRailCataclysm) {
    const waveRadius = 68;
    ctx.bus.emit('combat:shockwave', {
      x: center.x,
      y: center.y,
      radius: waveRadius,
      color: PALETTE.NEON_AMBER,
    });
    const pulseDmg = Math.max(
      8,
      Math.round(10 * computeSoftCappedDamageMult(modifiers.damageMult - 1)),
    );
    for (const other of ctx.enemies) {
      if (other.id === enemy.id || other.dead || other.state === 'volatile_countdown') continue;
      const oc = getCenterOf(other);
      if (Math.hypot(oc.x - center.x, oc.y - center.y) <= waveRadius) {
        const kbDir: Direction = oc.x >= center.x ? 1 : -1;
        ctx.damageEnemy(
          other,
          {
            rawDamage: pulseDmg,
            knockback: { x: kbDir * 95, y: -55 },
            hitstopMs: 0,
            shakeIntensity: 2.2,
            facing: kbDir,
            sourceX: center.x,
            guaranteedCrit: false,
            breaksShield: false,
            isHeavy: false,
            canTriggerProcs: false,
            isSecondaryProc: true,
            poiseDamage: 22,
          },
          player,
          modifiers,
        );
      }
    }
  }
}
