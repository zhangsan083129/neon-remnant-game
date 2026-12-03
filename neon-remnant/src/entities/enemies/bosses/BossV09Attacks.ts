import { aabbOverlap, raycastSolid } from '../../../combat/Physics';
import {
  ENEMY_STATS,
  PALETTE,
  TELEGRAPH_FLOORS,
  TILE_SIZE,
  UNPARRYABLE_CONFIG,
  enforceTelegraphFloor,
} from '../../../core/Config';
import type {
  AABB,
  Direction,
  RoomInstance,
  Vec2,
} from '../../../types/game';
import type { Player } from '../../Player';
import {
  BOSS_V09_CHARGE_SPEED,
  BOSS_V09_CHARGE_DURATION_SEC,
  BOSS_V09_SLAM_SHOCKWAVE_RADIUS,
  getCenterOf,
  clamp,
  type EnemyRuntime,
  type EnemyContext,
} from '../EnemyRuntimeTypes';

export function chooseNextBossAttack(
  ctx: EnemyContext,
  boss: EnemyRuntime,
  room: RoomInstance,
  playerCenter: Vec2,
): void {
  const isP2 = boss.bossPhase === 2;
  const center = getCenterOf(boss);
  const absDx = Math.abs(playerCenter.x - center.x);

  const pool = isP2 ? [0, 1, 2, 3, 4] : [0, 1, 2];

  let chosen: number;
  if (absDx < 115 && boss.bossLastPattern !== 0) {
    chosen = 0;
  } else {
    const candidates = pool.filter((p) => p !== boss.bossLastPattern);
    chosen = candidates[boss.bossPatternIndex % candidates.length];
    boss.bossPatternIndex += 1;
  }
  boss.bossLastPattern = chosen;

  ctx.clearTelegraphMeta(boss);
  boss.facing = playerCenter.x >= center.x ? 1 : -1;

  switch (chosen) {
    case 0: {
      const dur = enforceTelegraphFloor(isP2 ? 0.34 : 0.38, TELEGRAPH_FLOORS.STANDARD_SEC);
      boss.state = 'slash_telegraph';
      boss.bossSubStep = 0;
      boss.stateTimer = dur;
      boss.telegraphTimer = dur;
      boss.telegraphDuration = dur;
      boss.telegraphType = 'exclaim';
      boss.telegraphKind = 'charge';
      boss.telegraphUnparryable = false;
      const slashDisp = ctx.computeDeceleratedDisplacement(
        isP2 ? 275 : 225,
        90,
        420,
        isP2 ? 0.16 : 0.19,
      );
      ctx.applyHorizontalLungeTelegraph(boss, room, boss.facing, slashDisp, 44);
      ctx.bus.emit('enemy:telegraph', {
        enemyId: boss.id,
        enemyType: boss.type,
        x: center.x,
        y: boss.y - 10,
        kind: 'exclaim',
      });
      break;
    }
    case 1: {
      const dur = enforceTelegraphFloor(isP2 ? 0.36 : 0.42, TELEGRAPH_FLOORS.STANDARD_SEC);
      const lockX = clamp(
        playerCenter.x,
        TILE_SIZE + boss.w * 0.5,
        room.width - TILE_SIZE - boss.w * 0.5,
      );
      const lockY = ctx.findFloorYBelow(room, lockX, playerCenter.y);
      const slamWidth = boss.w + 48;
      const slamHalfW = Math.round(slamWidth * 0.5);
      boss.state = 'leap_telegraph';
      boss.stateTimer = dur;
      boss.telegraphTimer = dur;
      boss.telegraphDuration = dur;
      boss.telegraphType = 'slam';
      boss.telegraphKind = 'slam';
      boss.telegraphDir = boss.facing;
      boss.telegraphTargetX = lockX;
      boss.telegraphTargetY = lockY;
      boss.telegraphWidth = slamWidth;
      boss.telegraphRadius = 48;
      boss.showShockwaveArrows = true;
      boss.shockwaveArrowSpan = Math.max(24, BOSS_V09_SLAM_SHOCKWAVE_RADIUS - slamHalfW);
      ctx.bus.emit('enemy:telegraph', {
        enemyId: boss.id,
        enemyType: boss.type,
        x: center.x,
        y: boss.y - 10,
        kind: 'slam',
      });
      break;
    }
    case 2: {
      const dur = enforceTelegraphFloor(isP2 ? 0.36 : 0.42, TELEGRAPH_FLOORS.STANDARD_SEC);
      // v8.0 Phase 2 fan barrage: 45% independent roll to mix in unparryable heavy core (max 2 consecutive)
      const hasHeavyCore = isP2
        ? ctx.rollUnparryableShot(boss, UNPARRYABLE_CONFIG.bossV09FanChance, false)
        : false;
      boss.nextShotUnparryable = hasHeavyCore;
      boss.state = 'fan_telegraph';
      boss.stateTimer = dur;
      boss.telegraphTimer = dur;
      boss.telegraphDuration = dur;
      boss.telegraphType = 'exclaim';
      boss.telegraphKind = 'exclaim';
      boss.telegraphDir = boss.facing;
      boss.telegraphTargetX = playerCenter.x;
      boss.telegraphTargetY = playerCenter.y;
      boss.telegraphAngle = Math.atan2(playerCenter.y - center.y, playerCenter.x - center.x);
      boss.telegraphUnparryable = hasHeavyCore;
      ctx.bus.emit('enemy:telegraph', {
        enemyId: boss.id,
        enemyType: boss.type,
        x: center.x,
        y: boss.y - 10,
        kind: 'exclaim',
      });
      if (hasHeavyCore) {
        ctx.emitUnparryableAlert(boss, center.x, center.y);
      }
      break;
    }
    case 3: {
      startBossLaserSweep(ctx, boss, room, playerCenter);
      break;
    }
    case 4: {
      const dur = enforceTelegraphFloor(0.44, TELEGRAPH_FLOORS.STANDARD_SEC);
      boss.state = 'charge_telegraph';
      boss.bossSubStep = 3;
      boss.stateTimer = dur;
      boss.telegraphTimer = dur;
      boss.telegraphDuration = dur;
      boss.telegraphType = 'charge';
      boss.telegraphKind = 'charge';
      boss.telegraphUnparryable = false;
      ctx.applyHorizontalLungeTelegraph(
        boss,
        room,
        boss.facing,
        BOSS_V09_CHARGE_SPEED * BOSS_V09_CHARGE_DURATION_SEC,
        0,
      );
      ctx.bus.emit('enemy:telegraph', {
        enemyId: boss.id,
        enemyType: boss.type,
        x: center.x,
        y: boss.y - 10,
        kind: 'charge',
      });
      break;
    }
  }
}

export function startBossLaserSweep(
  ctx: EnemyContext,
  boss: EnemyRuntime,
  room: RoomInstance,
  playerCenter: Vec2,
): void {
  const center = getCenterOf(boss);
  boss.facing = playerCenter.x >= center.x ? 1 : -1;
  boss.state = 'laser_telegraph';
  boss.stateTimer = 0.65;
  boss.telegraphTimer = 0.65;
  boss.telegraphDuration = 0.65;
  boss.telegraphType = 'laser';
  boss.telegraphKind = 'laser';
  boss.telegraphDir = boss.facing;

  ctx.removeLaserBeam(boss.beamId);
  const beamY = boss.y + boss.h - 20;
  const startX = boss.facing > 0 ? boss.x + boss.w - 4 : boss.x + 4;
  const targetX = boss.facing > 0 ? room.width : 0;
  const hit = raycastSolid(room, startX, beamY, targetX, beamY);
  boss.telegraphTargetX = hit.x;
  boss.telegraphTargetY = hit.y;

  const beamId = `boss_laser_${++ctx.beamSeq}`;
  boss.beamId = beamId;
  ctx.laserBeams.push({
    id: beamId,
    x1: startX,
    y1: beamY,
    x2: hit.x,
    y2: hit.y,
    thickness: 3,
    phase: 'telegraph',
    progress: 0,
    damage: 0,
    color: PALETTE.NEON_MAGENTA,
  });

  ctx.bus.emit('enemy:telegraph', {
    enemyId: boss.id,
    enemyType: boss.type,
    x: center.x,
    y: boss.y - 10,
    kind: 'laser',
  });
  ctx.bus.emit('audio:laser_fire', {
    isBoss: true,
    x: center.x,
    y: beamY,
    phase: 'telegraph',
  });
}

export function triggerBossLeapSlam(
  ctx: EnemyContext,
  boss: EnemyRuntime,
  room: RoomInstance,
  player: Player,
  playerBounds: AABB,
  playerCenter: Vec2,
  playerAlive: boolean,
): void {
  const isP2 = boss.bossPhase === 2;
  const center = getCenterOf(boss);
  const floorY = boss.y + boss.h;
  const waveColor = isP2 ? PALETTE.NEON_MAGENTA : PALETTE.NEON_AMBER;
  const waveSpeed = isP2 ? 295 : 240;

  ctx.clearTelegraphMeta(boss);
  boss.vx = 0;
  boss.state = 'leap_recover';
  boss.stateTimer = isP2 ? 0.32 : 0.46;

  ctx.bus.emit('combat:shockwave', {
    x: center.x,
    y: floorY - 2,
    radius: BOSS_V09_SLAM_SHOCKWAVE_RADIUS,
    color: waveColor,
  });
  ctx.bus.emit('vfx:ground_crack', {
    x: center.x,
    y: floorY,
    facing: boss.facing,
    width: 96,
    color: waveColor,
    durationMs: 750,
  });
  ctx.bus.emit('camera:shake', {
    intensity: 7,
    durationMs: 240,
    dirY: 1,
  });

  if (playerAlive) {
    const slamRect: AABB = {
      x: boss.x - 24,
      y: boss.y + 8,
      w: boss.w + 48,
      h: boss.h - 4,
    };
    if (aabbOverlap(slamRect, playerBounds)) {
      const kbDir: Direction = playerCenter.x >= center.x ? 1 : -1;
      player.takeDamage(ctx.scaledDamage(boss, ENEMY_STATS.boss_v09.damage + 2), kbDir);
    }
  }

  const dirs: Direction[] = [-1, 1];
  for (const dir of dirs) {
    ctx.projectiles.push({
      id: `b_wave_${++ctx.projSeq}`,
      owner: 'enemy',
      kind: 'boss_wave',
      ownerId: boss.id,
      x: center.x + dir * 20 - 11,
      y: floorY - 24,
      vx: dir * waveSpeed,
      vy: 0,
      w: 22,
      h: 24,
      damage: ctx.scaledDamage(boss, 20),
      color: waveColor,
      life: 2.3,
      maxLife: 2.3,
      piercing: true,
      hitIds: new Set<string>(),
    });
  }

  // v7.0 Boss V-09 Phase 2: spawn brief telegraphed vertical plasma pillars on both sides of the arena!
  if (isP2) {
    const pillarW = 24;
    const pillarH = 128;
    const leftX = clamp(
      Math.min(center.x - 135, room.width * 0.25),
      TILE_SIZE + 28,
      room.width - TILE_SIZE - 28,
    );
    const rightX = clamp(
      Math.max(center.x + 135, room.width * 0.75),
      TILE_SIZE + 28,
      room.width - TILE_SIZE - 28,
    );
    const pillarXs = [leftX, rightX];
    for (let p = 0; p < pillarXs.length; p++) {
      const px = pillarXs[p];
      const pFloorY = ctx.findFloorYBelow(room, px, floorY - 16);
      ctx.projectiles.push({
        id: `v09_pillar_${++ctx.projSeq}`,
        owner: 'enemy',
        kind: 'tremor_pillar',
        ownerId: boss.id,
        x: px - pillarW * 0.5,
        y: Math.max(TILE_SIZE, pFloorY - pillarH),
        vx: 0,
        vy: 0,
        w: pillarW,
        h: pillarH,
        damage: ctx.scaledDamage(boss, 20),
        color: PALETTE.NEON_CYAN,
        delayTimer: 0.62,
        pillarIndex: p,
        facing: p === 0 ? -1 : 1,
        life: 0.42,
        maxLife: 0.42,
        piercing: true,
        unparryable: true,
        hitIds: new Set<string>(),
      });
    }
  }
}
