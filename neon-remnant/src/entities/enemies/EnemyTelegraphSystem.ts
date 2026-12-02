import {
  getTileAt,
  raycastSolid,
  worldToTile,
} from '../../combat/Physics';
import {
  BOSS_CHIMERA_CANISTER_CONFIG,
  OVERCLOCK_HEAT_DEFS,
  TELEGRAPH_FLOORS,
  TILE_SIZE,
  UNPARRYABLE_CONFIG,
  enforceTelegraphFloor,
} from '../../core/Config';
import {
  TileType,
  type AABB,
  type Direction,
  type LaserBeamState,
  type RoomInstance,
  type Vec2,
  type VoltaicRollerBouncePreview,
} from '../../types/game';
import {
  VOLTAIC_ROLLER_ROLL_DURATION_SEC,
  isBossType,
  isHorizontalBlockingTile,
  getCenterOf,
  clamp,
  type EnemyRuntime,
  type EnemyContext,
} from './EnemyRuntimeTypes';

export function getEffectiveSpeedMult(ctx: EnemyContext, enemy: EnemyRuntime): number {
  return enemy.speedMult * (enemy.medibotSpeedBoostTimer > 0 ? 1.22 : 1);
}

/**
 * v7.0 Global telegraph duration calculator:
 * Scales by actScale.telegraphMult and Heat speed compression, then strictly enforces the
 * v7.0 global minimum telegraph floor (NEVER allows sub-floor or zero-frame startups!).
 */

export function computeTelegraphDuration(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  baseSec: number,
  floorSec: number = TELEGRAPH_FLOORS.STANDARD_SEC,
  useCooldownMult = false,
): number {
  const heatDef = OVERCLOCK_HEAT_DEFS[ctx.heatLevel] ?? OVERCLOCK_HEAT_DEFS[0];
  const heatTelegraphMult = 1 / Math.max(1, Math.sqrt(heatDef.enemySpeedMult));
  const scaled = useCooldownMult
    ? baseSec * Math.max(0.76, enemy.cooldownMult)
    : baseSec * enemy.telegraphMult * heatTelegraphMult;
  return enforceTelegraphFloor(scaled, floorSec);
}

/** Probes downward from (worldX, startY) to find the top surface Y of the nearest solid/one-way floor. */

export function findFloorYBelow(ctx: EnemyContext, room: RoomInstance, worldX: number, startY: number): number {
  const col = worldToTile(clamp(worldX, TILE_SIZE, room.width - TILE_SIZE - 1));
  const startRow = Math.max(1, worldToTile(startY));
  for (let r = startRow; r < room.rows; r++) {
    const tile = getTileAt(room, col, r);
    if (
      tile === TileType.Solid ||
      tile === TileType.CrackedWall ||
      tile === TileType.LockedDoor ||
      tile === TileType.OneWay ||
      tile === TileType.CrumbleFloor
    ) {
      return r * TILE_SIZE;
    }
  }
  return room.height - TILE_SIZE;
}

/**
 * v8.0 Emits the crisp one-shot danger alert SFX whenever ANY enemy enters
 * an unparryable telegraph/aim/charge windup.
 */

export function emitUnparryableAlert(ctx: EnemyContext, enemy: EnemyRuntime, x: number, y: number): void {
  ctx.bus.emit('enemy:attack_sfx', {
    enemyType: enemy.type,
    kind: 'unparryable_alert',
    x,
    y,
  });
}

/**
 * v8.0 Probabilistic unparryable shot roll with anti-streak protection:
 * - Regular mobs (`requireFirstNormal = true`): shot #1 after spawning is ALWAYS normal (parryable).
 * - Hard cap at `UNPARRYABLE_CONFIG.maxConsecutive` (2 consecutive max; 3rd is forced normal).
 */

export function rollUnparryableShot(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  chance: number,
  requireFirstNormal: boolean,
): boolean {
  if (requireFirstNormal && enemy.shotCounter === 0) {
    return false;
  }
  if (enemy.consecutiveUnparryable >= UNPARRYABLE_CONFIG.maxConsecutive) {
    return false;
  }
  return Math.random() < chance;
}

/** Commits the fired shot outcome to `shotCounter` and `consecutiveUnparryable` streak. */

export function commitUnparryableShotOutcome(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  wasUnparryable: boolean,
): void {
  enemy.shotCounter += 1;
  enemy.consecutiveUnparryable = wasUnparryable
    ? enemy.consecutiveUnparryable + 1
    : 0;
  enemy.nextShotUnparryable = false;
}

/**
 * v8.0 Exact closed-form integral of horizontal displacement when velocity starts at `v0`
 * and decelerates toward `vTarget` at rate `decel` (`moveToward(vx, vTarget, decel * dt)`) over `duration`.
 */

export function computeDeceleratedDisplacement(
  ctx: EnemyContext,
  v0: number,
  vTarget: number,
  decel: number,
  duration: number,
): number {
  const dur = Math.max(0, duration);
  const startSpeed = Math.max(0, v0);
  const endSpeed = Math.max(0, vTarget);
  if (dur <= 0 || startSpeed <= 0) return 0;
  if (decel <= 0 || startSpeed <= endSpeed) {
    return startSpeed * dur;
  }
  const tDecel = (startSpeed - endSpeed) / decel;
  if (dur <= tDecel) {
    return startSpeed * dur - 0.5 * decel * dur * dur;
  }
  return 0.5 * (startSpeed + endSpeed) * tDecel + endSpeed * (dur - tDecel);
}

/**
 * v8.0 Real horizontal AABB-sweep solid-wall raycast across an entity's full vertical body span
 * `[minRow..maxRow]`, matching `Physics.ts` `resolveEntityMovement` blocking tiles
 * (`Solid`, `CrackedWall`, `LockedDoor`, `LaserGate`, and room boundaries).
 */

export function raycastHorizontalBodyWall(
  ctx: EnemyContext,
  room: RoomInstance,
  bodyX: number,
  bodyY: number,
  bodyW: number,
  bodyH: number,
  dir: Direction,
  maxTravelDist: number,
): { hitWall: boolean; travelDist: number; wallFaceX: number } {
  const EPS = 0.001;
  const maxDist = Math.max(0, maxTravelDist);
  const minRow = worldToTile(bodyY + EPS);
  const maxRow = worldToTile(bodyY + bodyH - EPS);

  if (dir > 0) {
    const leadX = bodyX + bodyW;
    const maxLeadX = Math.min(room.width, leadX + maxDist);
    if (maxDist <= 0) {
      const colNow = worldToTile(leadX);
      for (let r = minRow; r <= maxRow; r++) {
        if (isHorizontalBlockingTile(getTileAt(room, colNow, r))) {
          return { hitWall: true, travelDist: 0, wallFaceX: colNow * TILE_SIZE };
        }
      }
      return { hitWall: false, travelDist: 0, wallFaceX: leadX };
    }

    const startCol = worldToTile(leadX);
    const endCol = worldToTile(maxLeadX - EPS);
    for (let col = startCol; col <= endCol; col++) {
      for (let row = minRow; row <= maxRow; row++) {
        if (isHorizontalBlockingTile(getTileAt(room, col, row))) {
          const wallFaceX = col * TILE_SIZE;
          return {
            hitWall: true,
            travelDist: Math.max(0, wallFaceX - leadX),
            wallFaceX,
          };
        }
      }
    }
    if (leadX + maxDist >= room.width) {
      return {
        hitWall: true,
        travelDist: Math.max(0, room.width - leadX),
        wallFaceX: room.width,
      };
    }
    return { hitWall: false, travelDist: maxDist, wallFaceX: maxLeadX };
  } else {
    const leadX = bodyX;
    const minLeadX = Math.max(0, leadX - maxDist);
    if (maxDist <= 0) {
      const colNow = worldToTile(leadX - EPS);
      for (let r = minRow; r <= maxRow; r++) {
        if (isHorizontalBlockingTile(getTileAt(room, colNow, r))) {
          return { hitWall: true, travelDist: 0, wallFaceX: (colNow + 1) * TILE_SIZE };
        }
      }
      return { hitWall: false, travelDist: 0, wallFaceX: leadX };
    }

    const startCol = worldToTile(leadX - EPS);
    const endCol = worldToTile(minLeadX + EPS);
    for (let col = startCol; col >= endCol; col--) {
      for (let row = minRow; row <= maxRow; row++) {
        if (isHorizontalBlockingTile(getTileAt(room, col, row))) {
          const wallFaceX = (col + 1) * TILE_SIZE;
          return {
            hitWall: true,
            travelDist: Math.max(0, leadX - wallFaceX),
            wallFaceX,
          };
        }
      }
    }
    if (leadX - maxDist <= 0) {
      return {
        hitWall: true,
        travelDist: Math.max(0, leadX),
        wallFaceX: 0,
      };
    }
    return { hitWall: false, travelDist: maxDist, wallFaceX: minLeadX };
  }
}

/**
 * v8.0 Calibrates horizontal lunge/charge floor telegraph so `SpriteBaker`'s floor lane
 * (originating at `cx + dir * Math.round(w * 0.25)`) terminates pixel-for-pixel at
 * `real physical lunge displacement + attack hitbox forward overhang`, auto-truncated by solid walls!
 */

export function applyHorizontalLungeTelegraph(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  room: RoomInstance,
  dir: Direction,
  bodyDisplacement: number,
  hitboxForwardOverhang: number,
): void {
  const totalReachFromFront =
    Math.max(0, bodyDisplacement) + Math.max(0, hitboxForwardOverhang);
  const hit = raycastHorizontalBodyWall(
    ctx,
    room,
    enemy.x,
    enemy.y,
    enemy.w,
    enemy.h,
    dir,
    totalReachFromFront,
  );
  const cx = enemy.x + enemy.w * 0.5;
  const originX = cx + dir * Math.round(enemy.w * 0.25);
  const finalHitX = hit.wallFaceX;
  const range = Math.max(0, Math.round((finalHitX - originX) * dir));

  enemy.telegraphDir = dir;
  enemy.telegraphRange = range;
  enemy.telegraphTargetX = finalHitX;
  enemy.telegraphTargetY = enemy.y + enemy.h;
}

/**
 * v8.0 Computes Voltaic Roller's exact raycast roll trajectory & wall-bounce rebound preview.
 */

export function buildVoltaicRollerBouncePreview(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  room: RoomInstance,
  rollSpeed: number,
): VoltaicRollerBouncePreview {
  const primaryDir: Direction = enemy.facing;
  const totalDist = rollSpeed * VOLTAIC_ROLLER_ROLL_DURATION_SEC;
  const floorY = enemy.grounded
    ? enemy.y + enemy.h
    : findFloorYBelow(ctx, room, enemy.x + enemy.w * 0.5, enemy.y + enemy.h - 2);
  const startX = primaryDir > 0 ? enemy.x + enemy.w : enemy.x;

  const primaryHit = raycastHorizontalBodyWall(
    ctx,
    room,
    enemy.x,
    enemy.y,
    enemy.w,
    enemy.h,
    primaryDir,
    totalDist,
  );
  const distToWall = primaryHit.travelDist;
  const primaryDistance = Math.min(totalDist, distToWall);
  const remainingDist = Math.max(0, totalDist - distToWall);
  const canBounce =
    primaryHit.hitWall && remainingDist >= 4 && enemy.rollerBouncesLeft >= 1;

  if (canBounce) {
    const impactX = primaryHit.wallFaceX;
    const bounceDir = (-primaryDir) as Direction;
    const bounceBodyX = primaryDir > 0 ? impactX - enemy.w : impactX;
    const bounceHit = raycastHorizontalBodyWall(
    ctx,
      room,
      bounceBodyX,
      enemy.y,
      enemy.w,
      enemy.h,
      bounceDir,
      remainingDist,
    );
    const bounceLeadX =
      bounceDir > 0
        ? bounceBodyX + enemy.w + bounceHit.travelDist
        : bounceBodyX - bounceHit.travelDist;
    const bounceDistance = Math.max(0, Math.abs(bounceLeadX - impactX));

    return {
      startX,
      floorY,
      primaryDir,
      primaryDistance,
      hasWallBounce: true,
      wallBouncePoint: { x: impactX, y: floorY },
      bounceDir,
      bounceDistance,
    };
  }

  return {
    startX,
    floorY,
    primaryDir,
    primaryDistance,
    hasWallBounce: false,
  };
}

export function applyVoltaicRollerChargeTelegraph(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  room: RoomInstance,
  rollSpeed: number,
): void {
  const preview = buildVoltaicRollerBouncePreview(ctx, enemy, room, rollSpeed);
  enemy.rollerBouncePreview = preview;
  enemy.telegraphDir = preview.primaryDir;
  enemy.telegraphRange = Math.round(preview.primaryDistance);
  enemy.telegraphTargetX = preview.startX + preview.primaryDir * preview.primaryDistance;
  enemy.telegraphTargetY = preview.floorY;
}

/** v8.0 CHIMERA-04 probabilistic bio-core roll (35%, max 2 per volley, max 2 consecutive). */

export function rollChimeraThrowIsBioCore(ctx: EnemyContext, boss: EnemyRuntime): boolean {
  if (boss.chimeraVolleyBioCores >= UNPARRYABLE_CONFIG.bossChimeraMaxCoresPerVolley) {
    return false;
  }
  if (boss.consecutiveUnparryable >= UNPARRYABLE_CONFIG.maxConsecutive) {
    return false;
  }
  return Math.random() < UNPARRYABLE_CONFIG.bossChimeraCoreChance;
}

/**
 * v8.0 Arms the next throw in CHIMERA-04's 3-throw canister volley.
 * Before ANY dark-red unparryable bio-core, enforces a 0.26s red-core charging pause
 * telegraph (`telegraphUnparryable = true`) and emits `unparryable_alert` once.
 */

export function armNextChimeraThrow(
  ctx: EnemyContext,
  boss: EnemyRuntime,
  playerCenter: Vec2,
  isFirstThrow: boolean,
): void {
  const nextIsBioCore = rollChimeraThrowIsBioCore(ctx, boss);
  boss.chimeraNextIsBioCore = nextIsBioCore;

  if (nextIsBioCore) {
    const pauseDur = UNPARRYABLE_CONFIG.chimeraCoreTelegraphDuration;
    boss.chimeraThrowTimer = pauseDur;
    boss.telegraphTimer = pauseDur;
    boss.telegraphDuration = pauseDur;
    boss.telegraphType = 'bio_core';
    boss.telegraphKind = 'bio_core';
    boss.telegraphDir = boss.facing;
    boss.telegraphUnparryable = true;
    boss.telegraphTargetX = playerCenter.x;
    boss.telegraphTargetY = playerCenter.y;
    const c = getCenterOf(boss);
    ctx.bus.emit('enemy:telegraph', {
      enemyId: boss.id,
      enemyType: boss.type,
      x: c.x,
      y: boss.y - 10,
      kind: 'bio_core',
    });
    emitUnparryableAlert(ctx, boss, c.x, c.y);
  } else if (isFirstThrow) {
    boss.chimeraThrowTimer = 0;
    clearTelegraphMeta(ctx, boss);
  } else {
    const interval = BOSS_CHIMERA_CANISTER_CONFIG.STAGGER_INTERVAL_SEC;
    boss.chimeraThrowTimer = interval;
    boss.telegraphTimer = interval;
    boss.telegraphDuration = interval;
    boss.telegraphType = 'acid';
    boss.telegraphKind = 'acid';
    boss.telegraphDir = boss.facing;
    boss.telegraphUnparryable = false;
    boss.telegraphTargetX = playerCenter.x;
    boss.telegraphTargetY = playerCenter.y;
  }
}

/** Clears telegraph geometry/kind metadata cleanly when a telegraph ends without cancelling independent affix timers. */

export function clearTelegraphMeta(ctx: EnemyContext, enemy: EnemyRuntime): void {
  enemy.telegraphTimer = 0;
  enemy.telegraphDuration = 0;
  enemy.telegraphType = undefined;
  enemy.telegraphKind = undefined;
  enemy.telegraphTargetX = undefined;
  enemy.telegraphTargetY = undefined;
  enemy.telegraphDir = undefined;
  enemy.telegraphAngle = undefined;
  enemy.telegraphRange = undefined;
  enemy.telegraphRadius = undefined;
  enemy.telegraphWidth = undefined;
  enemy.telegraphHeight = undefined;
  enemy.telegraphUnparryable = false;
  enemy.rollerBouncePreview = undefined;
  enemy.showShockwaveArrows = undefined;
  enemy.shockwaveArrowSpan = undefined;
}

export function clearEnemyTelegraph(ctx: EnemyContext, enemy: EnemyRuntime): void {
  removeLaserBeam(ctx, enemy.beamId);
  enemy.beamId = undefined;
  ctx.clearSeraphPrisms(enemy);
  clearTelegraphMeta(ctx, enemy);
  enemy.aimTarget = undefined;
  enemy.parryStance = false;
  enemy.healTetherTarget = undefined;
  enemy.jumpWindupTimer = 0;
  enemy.dropThroughDelayTimer = 0;
  enemy.nextShotUnparryable = false;
  enemy.chimeraNextIsBioCore = false;
  enemy.chimeraThrowRemaining = 0;
  enemy.chimeraVolleyBioCores = 0;
  // v7.0 Rework timers & locked targets
  enemy.frostChargeTimer = 0;
  enemy.frostChargeMax = 0;
  enemy.gravityCastTimer = 0;
  enemy.gravityCastMax = 0;
  enemy.gravityTargetX = undefined;
  enemy.gravityTargetY = undefined;
  enemy.blinkTargetX = undefined;
  enemy.blinkTargetY = undefined;
  enemy.counterWindupTimer = 0;
  enemy.counterWindupMax = 0;
  enemy.canopyChargeTimer = 0;
  enemy.canopyChargeMax = 0;
  enemy.sporeLockTimer = 0;
  enemy.sporeLockMax = 0;
}

export function resetEnemyToIdleState(ctx: EnemyContext, enemy: EnemyRuntime): void {
  enemy.phaseAlpha = 1;
  enemy.parryStance = false;
  if (
    enemy.type === 'sniper_drone' ||
    enemy.type === 'aegis_pylon' ||
    enemy.type === 'gravity_weaver' ||
    enemy.type === 'necrotech_medibot'
  ) {
    enemy.state = 'hover';
  } else if (enemy.type === 'riot_enforcer' || enemy.type === 'flame_purifier') {
    enemy.state = 'march';
  } else if (isBossType(enemy.type) || enemy.type === 'rail_turret') {
    enemy.state = 'idle';
  } else if (enemy.type === 'voltaic_roller') {
    enemy.state = 'patrol';
  } else {
    enemy.state = 'chase';
  }
}

export function castAimLine(ctx: EnemyContext, room: RoomInstance, from: Vec2, toward: Vec2): Vec2 {
  const dx = toward.x - from.x;
  const dy = toward.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const farX = from.x + (dx / len) * 520;
  const farY = from.y + (dy / len) * 520;
  return raycastSolid(room, from.x, from.y, farX, farY);
}

export function getLaserBeamRect(ctx: EnemyContext, beam: LaserBeamState): AABB {
  const minX = Math.min(beam.x1, beam.x2);
  const maxX = Math.max(beam.x1, beam.x2);
  const minY = Math.min(beam.y1, beam.y2);
  const maxY = Math.max(beam.y1, beam.y2);
  const half = beam.thickness * 0.5;
  return {
    x: minX,
    y: minY - half,
    w: Math.max(beam.thickness, maxX - minX),
    h: Math.max(beam.thickness, maxY - minY + beam.thickness),
  };
}

export function removeLaserBeam(ctx: EnemyContext, beamId?: string): void {
  if (!beamId) return;
  const idx = ctx.laserBeams.findIndex((b) => b.id === beamId);
  if (idx !== -1) {
    ctx.laserBeams.splice(idx, 1);
  }
}
