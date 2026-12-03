import { getTileAt, worldToTile } from '../../combat/Physics';
import {
  COMBAT,
  ECONOMY,
  ELITE_AFFIX_DEFS,
  ENEMY_STATS,
  OVERCLOCK_HEAT_DEFS,
  PALETTE,
  POISE_WAKEUP_DURATION,
  TILE_SIZE,
  getActDepthScaling,
} from '../../core/Config';
import type {
  ActNumber,
  EliteAffix,
  EnemySnapshot,
  EnemySpawnPoint,
  RoomInstance,
} from '../../types/game';
import { SquashSpring2D } from '../MotionJuice';
import {
  VOLATILE_BLAST_RADIUS,
  SERAPH_STAGGER_THRESHOLD,
  ALL_ELITE_AFFIXES,
  ELITE_NAME_PREFIX,
  isBossType,
  randomInt,
  isSolidOrLockedTile,
  getCenterOf,
  clamp,
  type EnemyRuntime,
  type EnemyContext,
} from './EnemyRuntimeTypes';

export function startDynamicWaves(ctx: EnemyContext, spawns: EnemySpawnPoint[], room: RoomInstance): void {
  if (spawns.length === 0) return;

  ctx.currentRoom = room;
  ctx.currentRoomId = room.id;
  ctx.roomClearEmitted = false;

  const waveBuckets = new Map<number, EnemySpawnPoint[]>();
  let minWave = Number.POSITIVE_INFINITY;
  let maxWave = 1;

  for (const spawn of spawns) {
    const wave = Math.max(1, Math.floor(spawn.wave ?? 1));
    if (wave < minWave) minWave = wave;
    if (wave > maxWave) maxWave = wave;
    let list = waveBuckets.get(wave);
    if (!list) {
      list = [];
      waveBuckets.set(wave, list);
    }
    list.push(spawn);
  }

  const firstWave = Number.isFinite(minWave) ? minWave : 1;
  const freshAmbush =
    ctx.pendingWaveSpawns.size === 0 && ctx.activeWaveBeacons.length === 0;
  if (freshAmbush) {
    ctx.currentWave = firstWave;
    ctx.totalWaves = Math.max(1, maxWave);
  } else {
    ctx.totalWaves = Math.max(ctx.totalWaves, maxWave);
  }

  const firstSpawns = waveBuckets.get(firstWave) ?? [];
  for (const spawn of firstSpawns) {
    const st = ENEMY_STATS[spawn.type];
    const clampedX = Math.max(
      TILE_SIZE + st.w * 0.5,
      Math.min(room.width - TILE_SIZE - st.w * 0.5, spawn.x),
    );
    const clampedY = Math.max(
      TILE_SIZE + st.h,
      Math.min(room.height - TILE_SIZE, spawn.y),
    );
    ctx.activeWaveBeacons.push({
      spawn: { ...spawn, x: clampedX, y: clampedY },
      x: clampedX,
      y: clampedY,
      timer: COMBAT.WAVE_SPAWN_TELEGRAPH_SEC,
      duration: COMBAT.WAVE_SPAWN_TELEGRAPH_SEC,
      wave: firstWave,
    });
  }

  if (firstSpawns.length > 0) {
    ctx.bus.emit('world:wave_spawn', {
      roomId: ctx.currentRoomId,
      wave: firstWave,
      totalWaves: ctx.totalWaves,
      count: firstSpawns.length,
    });
  }

  for (const [wave, list] of waveBuckets.entries()) {
    if (wave > firstWave && list.length > 0) {
      const existing = ctx.pendingWaveSpawns.get(wave);
      if (existing) {
        existing.push(...list);
      } else {
        ctx.pendingWaveSpawns.set(wave, [...list]);
      }
    }
  }
}

export function spawnEnemyFromPoint(
  ctx: EnemyContext,
  spawn: EnemySpawnPoint,
  room: RoomInstance,
  isAmbient = false,
): EnemyRuntime {
  const stats = ENEMY_STATS[spawn.type];
  const bossFlag = isBossType(spawn.type);
  const heatDef = OVERCLOCK_HEAT_DEFS[ctx.heatLevel] ?? OVERCLOCK_HEAT_DEFS[0];
  const act: ActNumber = room.act ?? 1;
  const depth = room.depth ?? 1;
  const actScale = getActDepthScaling(act, depth, bossFlag);

  let resolvedAffix: EliteAffix | undefined = spawn.eliteAffix;
  if (!bossFlag && !isAmbient && !resolvedAffix && heatDef.eliteChanceBonus > 0) {
    if (Math.random() < heatDef.eliteChanceBonus) {
      resolvedAffix = ALL_ELITE_AFFIXES[Math.floor(Math.random() * ALL_ELITE_AFFIXES.length)];
    }
  }

  const affixDef = resolvedAffix ? ELITE_AFFIX_DEFS[resolvedAffix] : undefined;

  const maxHp = Math.max(
    1,
    Math.round(stats.hp * (affixDef?.hpMult ?? 1) * actScale.hpMult * heatDef.enemyHpMult),
  );
  const maxPoise = Math.max(
    1,
    Math.round(stats.poise * (affixDef?.poiseMult ?? 1) * actScale.poiseMult),
  );
  const heavyArmor = stats.heavyArmor || resolvedAffix === 'armored';
  const speedMult = (affixDef?.speedMult ?? 1) * actScale.speedMult * heatDef.enemySpeedMult;
  const telegraphMult = actScale.telegraphMult;
  const cooldownMult =
    ((resolvedAffix === 'overclocked' ? 0.72 : 1) * actScale.telegraphMult) /
    Math.max(1, Math.sqrt(heatDef.enemySpeedMult));

  // v6.0 In-run Shard Economy Rework (Heat multiplier applies ONLY at run settlement!)
  let shardDrop = 0;
  if (bossFlag) {
    shardDrop =
      ECONOMY.BOSS_SHARDS[spawn.type as keyof typeof ECONOMY.BOSS_SHARDS] ??
      stats.shardDrop;
  } else if (resolvedAffix) {
    const baseShards = heavyArmor
      ? randomInt(ECONOMY.HEAVY_SHARD_MIN, ECONOMY.HEAVY_SHARD_MAX)
      : randomInt(ECONOMY.NORMAL_SHARD_MIN, ECONOMY.NORMAL_SHARD_MAX);
    const eliteBonus = randomInt(ECONOMY.ELITE_BONUS_MIN, ECONOMY.ELITE_BONUS_MAX);
    shardDrop = baseShards + eliteBonus;
  } else if (Math.random() < ECONOMY.NORMAL_DROP_CHANCE) {
    shardDrop = heavyArmor
      ? randomInt(ECONOMY.HEAVY_SHARD_MIN, ECONOMY.HEAVY_SHARD_MAX)
      : randomInt(ECONOMY.NORMAL_SHARD_MIN, ECONOMY.NORMAL_SHARD_MAX);
  } else {
    shardDrop = 0;
  }

  const displayName = resolvedAffix
    ? `${ELITE_NAME_PREFIX[resolvedAffix]} ${stats.name}`
    : stats.name;

  const spawnX = Math.max(
    TILE_SIZE,
    Math.min(room.width - TILE_SIZE - stats.w, spawn.x - stats.w * 0.5),
  );
  let spawnY = Math.max(
    TILE_SIZE,
    Math.min(room.height - TILE_SIZE - stats.h, spawn.y - stats.h),
  );

  const isHoverUnit =
    spawn.type === 'sniper_drone' ||
    spawn.type === 'aegis_pylon' ||
    spawn.type === 'gravity_weaver' ||
    spawn.type === 'necrotech_medibot';

  // Give hovering drones, pylons, weavers & medibots vertical breathing room if clear above
  if (isHoverUnit) {
    const lift = spawn.type === 'sniper_drone' ? 20 : 28;
    const probeCol = worldToTile(spawnX + stats.w * 0.5);
    const probeRow = worldToTile(spawnY - lift - 4);
    if (!isSolidOrLockedTile(getTileAt(room, probeCol, probeRow))) {
      spawnY = Math.max(TILE_SIZE, spawnY - lift);
    }
  }

  const initialState = isHoverUnit
    ? 'hover'
    : bossFlag || spawn.type === 'rail_turret'
      ? 'idle'
      : 'patrol';

  const staggerMax =
    spawn.type === 'boss_seraph'
      ? SERAPH_STAGGER_THRESHOLD
      : bossFlag
        ? COMBAT.BOSS_STAGGER_THRESHOLD
        : 0;

  const enemy: EnemyRuntime = {
    id: `enemy_${++ctx.entitySeq}_${spawn.type}`,
    type: spawn.type,
    name: displayName,
    x: spawnX,
    y: spawnY,
    w: stats.w,
    h: stats.h,
    vx: 0,
    vy: 0,
    facing: bossFlag ? -1 : ctx.entitySeq % 2 === 0 ? 1 : -1,
    hp: maxHp,
    maxHp,
    shieldActive: spawn.type === 'riot_enforcer',
    shieldBrokenTimer: 0,
    shieldBlockTimer: 0,
    state: initialState,
    stateTimer: bossFlag ? 0.65 : 0,
    attackCooldown: bossFlag
      ? 0.65
      : spawn.type === 'aegis_pylon'
        ? 0.85 * cooldownMult
        : (0.4 + (ctx.entitySeq % 3) * 0.25) * cooldownMult,
    turnDelayTimer: 0,
    animTime: 0,
    hitFlashTimer: 0,
    hitOutlineTimer: 0,
    hitJitterTimer: 0,
    hitJitterX: 0,
    hitJitterY: 0,
    jitterSeed: (ctx.entitySeq * 1.73) % (Math.PI * 2),
    squash: new SquashSpring2D(),
    hitStunTimer: 0,
    telegraphTimer: 0,
    telegraphDuration: 0,
    bossPhase: bossFlag ? 1 : undefined,
    bossPatternIndex: 0,
    bossLastPattern: -1,
    bossSubStep: 0,
    bossSubHitPlayer: false,
    acidTimer: 0,
    acidTickTimer: 0,
    acidStacks: 0,
    staggerGauge: 0,
    staggerMax,
    staggerTimer: 0,
    dimCutTimer: 0,
    dimCutDamage: 0,
    dimCutFacing: 1,
    grounded: false,
    dead: false,
    poise: maxPoise,
    maxPoise,
    poiseRegenDelay: 0,
    poiseBrokenTimer: 0,
    postStunBreatherTimer: 0,
    heavyArmor,
    eliteAffix: resolvedAffix,
    speedMult,
    cooldownMult,
    shardDrop,
    aegisShielded: false,
    aegisShieldTimer: 0,
    aegisTethers: [],
    pylonLinkedIds: new Set<string>(),
    phaseAlpha: 1,
    volatileTimer: 0,
    volatileDuration: 0,
    rollerBouncesLeft: 0,
    rollerExposed: false,
    assassinSlashHit: false,
    // v5.0 fields
    parryStance: false,
    launchedBomb: false,
    launchedAirTime: 0,
    healTetherTarget: undefined,
    healSfxTimer: 0,
    medibotSpeedBoostTimer: 0,
    frostPulseTimer: resolvedAffix === 'frost_matrix' ? 2.8 : 0,
    frostPulseProgress: 0,
    prismNodes: [],
    prismBeamIds: [],
    wingsActive: false,
    flameTickTimer: 0,
    sporeHopTimer: 0.35,
    jumpPadCooldown: 0,
    trapDamageCooldown: 0,
    // v6.0 fields
    damageMult: actScale.damageMult,
    telegraphMult,
    jumpCooldown: 0.35,
    jumpWindupTimer: 0,
    pendingJumpVx: 0,
    pendingJumpVy: 0,
    dropThroughDelayTimer: 0,
    dropThroughTimer: 0,
    onOneWay: false,
    consecutivePogoHits: 0,
    pogoResetTimer: 0,
    antiAirOverloadTimer: 0,
    antiAirCooldown: 0.4,
    antiAirHitPlayer: false,
    // v7.0 / v1.1 fields
    poiseWakeupTimer: 0,
    poiseWakeupMax: POISE_WAKEUP_DURATION,
    consecutiveHitstunHits: 0,
    hitstunChainResetTimer: 0,
    consecutiveAirUpSlashHits: 0,
    frostChargeTimer: 0,
    frostChargeMax: 0,
    gravityCastTimer: 0,
    gravityCastMax: 0,
    gravityTargetX: undefined,
    gravityTargetY: undefined,
    gravityAttackToggle: 0,
    blinkTargetX: undefined,
    blinkTargetY: undefined,
    counterWindupTimer: 0,
    counterWindupMax: 0,
    canopyChargeTimer: 0,
    canopyChargeMax: 0,
    canopyCooldown: 0,
    canopyHitPlayer: false,
    pogoCount: 0,
    overheadHoverTimer: 0,
    sporeLockTimer: 0,
    sporeLockMax: 0,
    shotCounter: 0,
    consecutiveUnparryable: 0,
    nextShotUnparryable: false,
    chimeraThrowRemaining: 0,
    chimeraThrowTimer: 0,
    chimeraThrowIndex: 0,
    chimeraVolleyBioCores: 0,
    chimeraNextIsBioCore: false,
    chimeraReflectedTimer: 0,
    chimeraReflectedCount: 0,
    telegraphKind: undefined,
    telegraphTargetX: undefined,
    telegraphTargetY: undefined,
    telegraphDir: undefined,
    telegraphAngle: undefined,
    telegraphRange: undefined,
    telegraphRadius: undefined,
    telegraphWidth: undefined,
    telegraphHeight: undefined,
    telegraphUnparryable: false,
    rollerBouncePreview: undefined,
    showShockwaveArrows: undefined,
    shockwaveArrowSpan: undefined,
  };

  ctx.enemies.push(enemy);
  return enemy;
}

export function toSnapshot(ctx: EnemyContext, e: EnemyRuntime): EnemySnapshot {
  const bossFlag = isBossType(e.type);
  const telegraphProgress =
    e.telegraphTimer > 0 && e.telegraphDuration > 0
      ? clamp(1 - e.telegraphTimer / e.telegraphDuration, 0, 1)
      : 0;
  const showPoiseBar = e.heavyArmor || Boolean(e.eliteAffix) || bossFlag;
  const volatileProgress =
    e.state === 'volatile_countdown' && e.volatileDuration > 0
      ? clamp(1 - e.volatileTimer / e.volatileDuration, 0, 1)
      : undefined;

  return {
    id: e.id,
    type: e.type,
    name: e.name,
    x: e.x,
    y: e.y,
    w: e.w,
    h: e.h,
    vx: e.vx,
    vy: e.vy,
    facing: e.facing,
    hp: e.hp > 0 ? Math.min(e.maxHp, Math.ceil(e.hp)) : 0,
    maxHp: e.maxHp,
    shieldActive: e.shieldActive,
    shieldBrokenTimer: e.shieldBrokenTimer,
    state: e.state,
    animTime: e.animTime,
    hitFlashTimer: e.hitFlashTimer,
    telegraphTimer: e.telegraphTimer,
    telegraphType: e.telegraphType,
    aimTarget: e.aimTarget ? { ...e.aimTarget } : undefined,
    bossPhase: e.bossPhase,
    acidTimer: e.acidTimer,
    dead: e.dead,
    hitJitterTimer: e.hitJitterTimer,
    hitJitterX: e.hitJitterX,
    hitJitterY: e.hitJitterY,
    hitOutlineTimer: e.hitOutlineTimer,
    scaleX: e.squash.scaleX,
    scaleY: e.squash.scaleY,
    telegraphProgress,
    shieldBlockTimer: e.shieldBlockTimer,
    staggerTimer: bossFlag ? e.staggerTimer : undefined,
    staggerGauge: bossFlag ? e.staggerGauge : undefined,
    staggerMax: bossFlag ? e.staggerMax : undefined,
    poise: e.poise,
    maxPoise: e.maxPoise,
    showPoiseBar,
    poiseBrokenTimer: e.poiseBrokenTimer,
    eliteAffix: e.eliteAffix,
    aegisShielded: e.aegisShielded,
    aegisTethers:
      e.type === 'aegis_pylon' && e.aegisTethers.length > 0
        ? e.aegisTethers.map((t) => ({ ...t }))
        : undefined,
    phaseAlpha: e.phaseAlpha,
    volatileProgress,
    // v5.0 Extended Snapshot Fields
    parryStance: e.parryStance || undefined,
    launchedBomb: e.launchedBomb || undefined,
    healTetherTarget: e.healTetherTarget ? { ...e.healTetherTarget } : undefined,
    frostPulseProgress: e.frostPulseProgress > 0 ? e.frostPulseProgress : undefined,
    prismNodes: e.prismNodes.length > 0 ? e.prismNodes.map((p) => ({ ...p })) : undefined,
    wingsActive: e.wingsActive || undefined,
    // v6.0 Anti-Air Overload Super-Armor visual aura timer
    antiAirOverloadTimer: e.antiAirOverloadTimer > 0 ? e.antiAirOverloadTimer : undefined,
    // v7.0 World-Space Telegraph Metadata & Rework State Fields
    telegraphKind: e.telegraphKind ?? e.telegraphType,
    telegraphTargetX: e.telegraphTargetX,
    telegraphTargetY: e.telegraphTargetY,
    telegraphDir: e.telegraphDir,
    telegraphAngle: e.telegraphAngle,
    telegraphRange: e.telegraphRange,
    telegraphRadius:
      e.telegraphRadius ??
      (e.state === 'volatile_countdown' ? VOLATILE_BLAST_RADIUS : undefined),
    telegraphWidth: e.telegraphWidth,
    telegraphHeight: e.telegraphHeight,
    telegraphUnparryable: e.telegraphTimer > 0 && Boolean(e.telegraphUnparryable),
    rollerBouncePreview:
      e.telegraphTimer > 0 && e.rollerBouncePreview
        ? {
            ...e.rollerBouncePreview,
            wallBouncePoint: e.rollerBouncePreview.wallBouncePoint
              ? { ...e.rollerBouncePreview.wallBouncePoint }
              : undefined,
          }
        : undefined,
    showShockwaveArrows: e.showShockwaveArrows || undefined,
    shockwaveArrowSpan: e.showShockwaveArrows ? e.shockwaveArrowSpan : undefined,
    poiseWakeupTimer: e.poiseWakeupTimer > 0 ? e.poiseWakeupTimer : undefined,
    poiseWakeupMax: e.poiseWakeupTimer > 0 ? e.poiseWakeupMax : undefined,
    frostChargeTimer: e.frostChargeTimer > 0 ? e.frostChargeTimer : undefined,
    frostChargeMax: e.frostChargeTimer > 0 ? e.frostChargeMax : undefined,
    gravityCastTimer: e.gravityCastTimer > 0 ? e.gravityCastTimer : undefined,
    gravityCastMax: e.gravityCastTimer > 0 ? e.gravityCastMax : undefined,
    gravityTargetX: e.gravityTargetX,
    gravityTargetY: e.gravityTargetY,
    blinkTargetX: e.blinkTargetX,
    blinkTargetY: e.blinkTargetY,
    counterWindupTimer: e.counterWindupTimer > 0 ? e.counterWindupTimer : undefined,
    counterWindupMax: e.counterWindupTimer > 0 ? e.counterWindupMax : undefined,
    canopyChargeTimer: e.canopyChargeTimer > 0 ? e.canopyChargeTimer : undefined,
    canopyChargeMax: e.canopyChargeTimer > 0 ? e.canopyChargeMax : undefined,
    pogoCount: e.type === 'boss_v09' && e.pogoCount > 0 ? e.pogoCount : undefined,
    overheadHoverTimer:
      e.type === 'boss_v09' && e.overheadHoverTimer > 0 ? e.overheadHoverTimer : undefined,
    sporeLockTimer: e.sporeLockTimer > 0 ? e.sporeLockTimer : undefined,
    sporeLockMax: e.sporeLockTimer > 0 ? e.sporeLockMax : undefined,
  };
}

export function tickWaveBeacons(
  ctx: EnemyContext,
  dt: number,
  room: RoomInstance,
): void {
  // Tick active multi-wave teleport beacons & instantiate enemies on completion
  if (ctx.activeWaveBeacons.length > 0) {
    for (let i = ctx.activeWaveBeacons.length - 1; i >= 0; i--) {
      const beacon = ctx.activeWaveBeacons[i];
      beacon.timer -= dt;
      if (beacon.timer <= 0) {
        const spawned = spawnEnemyFromPoint(ctx, beacon.spawn, room);
        const sc = getCenterOf(spawned);
        ctx.bus.emit('combat:shockwave', {
          x: sc.x,
          y: sc.y,
          radius: 38,
          color: spawned.eliteAffix
            ? ELITE_AFFIX_DEFS[spawned.eliteAffix].color
            : PALETTE.NEON_CYAN,
        });
        ctx.activeWaveBeacons.splice(i, 1);
      }
    }
  }
}

export function checkWaveReinforcements(
  ctx: EnemyContext,
  room: RoomInstance,
): void {
  // Multi-wave reinforcement trigger
  if (ctx.pendingWaveSpawns.size > 0 && ctx.activeWaveBeacons.length === 0) {
    const aliveEnemies = ctx.enemies.filter((e) => !e.dead);
    const triggerNextWave =
      aliveEnemies.length === 0 ||
      (aliveEnemies.length === 1 &&
        aliveEnemies[0].hp / Math.max(1, aliveEnemies[0].maxHp) < 0.35);

    if (triggerNextWave) {
      const nextWave = Math.min(...Array.from(ctx.pendingWaveSpawns.keys()));
      const nextSpawns = ctx.pendingWaveSpawns.get(nextWave) ?? [];
      ctx.pendingWaveSpawns.delete(nextWave);
      ctx.currentWave = nextWave;

      for (const spawn of nextSpawns) {
        const st = ENEMY_STATS[spawn.type];
        const clampedX = Math.max(
          TILE_SIZE + st.w * 0.5,
          Math.min(room.width - TILE_SIZE - st.w * 0.5, spawn.x),
        );
        const clampedY = Math.max(
          TILE_SIZE + st.h,
          Math.min(room.height - TILE_SIZE, spawn.y),
        );
        ctx.activeWaveBeacons.push({
          spawn: { ...spawn, x: clampedX, y: clampedY },
          x: clampedX,
          y: clampedY,
          timer: COMBAT.WAVE_SPAWN_TELEGRAPH_SEC,
          duration: COMBAT.WAVE_SPAWN_TELEGRAPH_SEC,
          wave: nextWave,
        });
      }

      if (nextSpawns.length > 0) {
        ctx.bus.emit('world:wave_spawn', {
          roomId: ctx.currentRoomId,
          wave: nextWave,
          totalWaves: ctx.totalWaves,
          count: nextSpawns.length,
        });
      }
    }
  }
}
