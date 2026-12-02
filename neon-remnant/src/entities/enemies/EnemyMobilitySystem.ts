import {
  aabbOverlap,
  getTileAt,
  isSolidTile,
  isWalkableSupportTile,
  resolveEntityMovement,
  worldToTile,
  type PhysicsMoveOptions,
  type PhysicsMoveResult,
} from '../../combat/Physics';
import {
  COMBAT,
  ENEMY_AI,
  JUICE,
  PALETTE,
  PHYSICS,
  TILE_SIZE,
} from '../../core/Config';
import {
  TileType,
  type AABB,
  type ComputedBuildModifiers,
  type Direction,
  type RoomInstance,
  type Vec2,
} from '../../types/game';
import type { Player } from '../Player';
import {
  ENEMY_TRAP_DAMAGE_COOLDOWN_SEC,
  TRAP_SCAN_EPS,
  TRAP_SPIKE_INSET_X,
  TRAP_SPIKE_INSET_TOP,
  isBossType,
  getBossPhase2Ratio,
  getCenterOf,
  moveToward,
  clamp,
  type EnemyRuntime,
  type EnemyContext,
} from './EnemyRuntimeTypes';

export function resolveEnemyPhysics(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  dt: number,
  room: RoomInstance,
  opts?: PhysicsMoveOptions,
): PhysicsMoveResult {
  const move = resolveEntityMovement(enemy, dt, room, opts);
  ctx.currentEnemyMoveResult = move;
  return move;
}

export function detectEnemyTerrainTrap(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  move: PhysicsMoveResult | null,
  room: RoomInstance,
): { kind: 'laser' | 'spike'; pushDir: Direction; trapX: number; trapY: number } | null {
  const center = getCenterOf(enemy);

  // 1. Direct physics collision / scan against LaserGate (same priority as Player.ts)
  if (move?.touchingLaser) {
    const pushDir = (
      move.hitWallRight ? -1 : move.hitWallLeft ? 1 : -enemy.facing
    ) as Direction;
    const trapX = move.hitWallRight
      ? enemy.x + enemy.w
      : move.hitWallLeft
        ? enemy.x
        : center.x;
    return { kind: 'laser', pushDir, trapX, trapY: center.y };
  }

  // 2. Fallback tile overlap scan (catches stationary / resting / knocked-in enemies in traps)
  const minCol = worldToTile(enemy.x + TRAP_SCAN_EPS);
  const maxCol = worldToTile(enemy.x + enemy.w - TRAP_SCAN_EPS);
  const minRow = worldToTile(enemy.y + TRAP_SCAN_EPS);
  const maxRow = worldToTile(enemy.y + enemy.h - TRAP_SCAN_EPS);

  let spikeHit: { col: number; row: number } | null = null;
  for (let row = minRow; row <= maxRow; row++) {
    for (let col = minCol; col <= maxCol; col++) {
      const tile = getTileAt(room, col, row);
      if (tile === TileType.LaserGate) {
        const tileCenterX = (col + 0.5) * TILE_SIZE;
        const pushDir: Direction = center.x >= tileCenterX ? 1 : -1;
        return {
          kind: 'laser',
          pushDir,
          trapX: tileCenterX,
          trapY: (row + 0.5) * TILE_SIZE,
        };
      }
      if (tile === TileType.HazardSpike && !spikeHit) {
        const spikeRect: AABB = {
          x: col * TILE_SIZE + TRAP_SPIKE_INSET_X,
          y: row * TILE_SIZE + TRAP_SPIKE_INSET_TOP,
          w: TILE_SIZE - TRAP_SPIKE_INSET_X * 2,
          h: TILE_SIZE - TRAP_SPIKE_INSET_TOP,
        };
        if (aabbOverlap(enemy, spikeRect)) {
          spikeHit = { col, row };
        }
      }
    }
  }

  if (spikeHit || move?.touchingSpike) {
    const trapX = spikeHit ? (spikeHit.col + 0.5) * TILE_SIZE : center.x;
    const trapY = spikeHit
      ? spikeHit.row * TILE_SIZE + TRAP_SPIKE_INSET_TOP + 6
      : enemy.y + enemy.h - 4;
    const pushDir: Direction =
      Math.abs(enemy.vx) > 25
        ? ((enemy.vx > 0 ? -1 : 1) as Direction)
        : ((-enemy.facing) as Direction);
    return { kind: 'spike', pushDir, trapX, trapY };
  }

  return null;
}

export function handleEnemyTerrainTraps(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  move: PhysicsMoveResult | null,
  room: RoomInstance,
  player: Player,
  modifiers: ComputedBuildModifiers,
): void {
  if (
    enemy.dead ||
    enemy.trapDamageCooldown > 0 ||
    enemy.state === 'volatile_countdown' ||
    enemy.launchedBomb ||
    enemy.state === 'launched' ||
    enemy.state === 'blink' ||
    enemy.state === 'blink_out' ||
    enemy.state === 'phase_transition'
  ) {
    return;
  }

  const trap = detectEnemyTerrainTrap(ctx, enemy, move, room);
  if (!trap) return;

  const isLaser = trap.kind === 'laser';
  const damage = isLaser ? COMBAT.LASER_GATE_DAMAGE : COMBAT.HAZARD_SPIKE_DAMAGE;
  const center = getCenterOf(enemy);
  const bossFlag = isBossType(enemy.type);
  const isHoverUnit =
    enemy.type === 'sniper_drone' ||
    enemy.type === 'aegis_pylon' ||
    enemy.type === 'gravity_weaver' ||
    enemy.type === 'necrotech_medibot';

  enemy.trapDamageCooldown = ENEMY_TRAP_DAMAGE_COOLDOWN_SEC;
  enemy.hp = Math.max(0, enemy.hp - damage);

  // Visual hurt feedback: white flash + outline + jitter + squash recoil
  enemy.hitFlashTimer = Math.max(enemy.hitFlashTimer, JUICE.ENEMY_HIT_FLASH_MS / 1000);
  enemy.hitOutlineTimer = Math.max(enemy.hitOutlineTimer, JUICE.ENEMY_HIT_OUTLINE_MS / 1000);
  enemy.hitJitterTimer = Math.max(enemy.hitJitterTimer, JUICE.ENEMY_HIT_JITTER_MS / 1000);
  enemy.hitJitterX = trap.pushDir * JUICE.ENEMY_HIT_JITTER_AMP;
  enemy.hitJitterY = -1.0;
  enemy.squash.impulse(isLaser ? 0.78 : 0.84, isLaser ? 1.24 : 1.2);

  // Responsive hop / recoil impulse (respects Boss attack states, bolted turrets, roller bounces & room bounds)
  if (enemy.hp > 0 && enemy.type !== 'rail_turret') {
    const canImpulseBoss =
      !bossFlag ||
      enemy.state === 'idle' ||
      enemy.state === 'staggered' ||
      enemy.state === 'stunned';
    if (canImpulseBoss) {
      const isHeavy = enemy.heavyArmor || enemy.eliteAffix === 'armored';
      if (isLaser) {
        const pushSpeed = bossFlag ? 65 : isHeavy ? 105 : 145;
        const hopVy = bossFlag ? -70 : isHoverUnit ? -75 : isHeavy ? -105 : -135;
        if (enemy.vx * trap.pushDir < pushSpeed) {
          enemy.vx = trap.pushDir * pushSpeed;
        }
        enemy.vy = Math.min(enemy.vy, hopVy);
        if (!isHoverUnit) {
          enemy.grounded = false;
          enemy.jumpWindupTimer = 0;
        }
      } else {
        // Spike contact: crisp pain-hop (stays inside 32px spike pit) + gentle lateral recoil
        const hopVy = bossFlag ? -110 : isHoverUnit ? -145 : isHeavy ? -145 : -190;
        const pushSpeed = bossFlag ? 40 : isHeavy ? 48 : 75;
        enemy.vy = Math.min(enemy.vy, hopVy);
        if (Math.abs(enemy.vx) < pushSpeed) {
          enemy.vx = trap.pushDir * pushSpeed;
        }
        if (!isHoverUnit) {
          enemy.grounded = false;
          enemy.jumpWindupTimer = 0;
        }
      }

      const isPassiveState =
        enemy.state === 'patrol' ||
        enemy.state === 'chase' ||
        enemy.state === 'march' ||
        enemy.state === 'hover' ||
        enemy.state === 'idle' ||
        enemy.state === 'recover';
      if (
        !bossFlag &&
        !isHeavy &&
        !enemy.parryStance &&
        enemy.poiseWakeupTimer <= 0 &&
        enemy.antiAirOverloadTimer <= 0 &&
        isPassiveState
      ) {
        enemy.hitStunTimer = Math.max(enemy.hitStunTimer, 0.12);
      }
    }
  }

  // Emit enemy:hit (floating damage number + sizzle SFX) and trap impact sparks/SFX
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
    facing: trap.pushDir,
    impactX: trap.trapX,
    impactY: trap.trapY,
    isDot: true,
  });

  ctx.bus.emit('combat:shockwave', {
    x: trap.trapX,
    y: trap.trapY,
    radius: isLaser ? 26 : 22,
    color: isLaser ? PALETTE.NEON_MAGENTA : PALETTE.ACID_GREEN,
  });

  // Preserve Boss Phase 2 transition if trap damage crosses phase2Ratio
  if (
    bossFlag &&
    enemy.bossPhase === 1 &&
    enemy.state !== 'staggered' &&
    enemy.hp > 0 &&
    enemy.hp <= enemy.maxHp * getBossPhase2Ratio(enemy.type)
  ) {
    ctx.triggerBossPhase2(enemy);
  }

  // Full normal enemy death pipeline (volatile countdown / enemy:kill / shard drops / room clear)
  if (enemy.hp <= 0) {
    ctx.handleLethalDamage(enemy, player, modifiers);
  }
}

export function handleEnemyJumpPad(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  move: PhysicsMoveResult,
): void {
  if (
    enemy.jumpPadCooldown <= 0 &&
    'hitJumpPad' in move &&
    Boolean((move as { hitJumpPad?: boolean }).hitJumpPad)
  ) {
    enemy.vy = PHYSICS.JUMP_PAD_VY * 0.85;
    enemy.grounded = false;
    enemy.jumpPadCooldown = PHYSICS.JUMP_PAD_COOLDOWN_SEC;
    ctx.bus.emit('world:jump_pad', {
      x: enemy.x + enemy.w * 0.5,
      y: enemy.y + enemy.h,
      entity: 'enemy',
    });
  }
}

export function stepGroundedEnemyPhysics(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  dt: number,
  room: RoomInstance,
  isHeavy: boolean,
): PhysicsMoveResult {
  const wasGrounded = enemy.grounded;
  const prevVy = enemy.vy;
  const risingGravityScale =
    enemy.vy < 0 &&
    enemy.state !== 'hurt' &&
    enemy.state !== 'stunned' &&
    enemy.poiseBrokenTimer <= 0
      ? 0.76
      : 1.0;

  enemy.vy = Math.min(
    PHYSICS.MAX_FALL_SPEED,
    enemy.vy + PHYSICS.GRAVITY * risingGravityScale * dt,
  );
  const move = resolveEnemyPhysics(ctx, enemy, dt, room, {
    dropThrough: enemy.dropThroughTimer > 0,
  });
  enemy.grounded = move.grounded;
  enemy.onOneWay = move.onOneWay;
  handleEnemyJumpPad(ctx, enemy, move);

  if (!wasGrounded && move.grounded && prevVy > 180) {
    enemy.squash.impulse(isHeavy ? 1.28 : 1.18, isHeavy ? 0.74 : 0.84);
    if (isHeavy) {
      ctx.bus.emit('combat:shockwave', {
        x: enemy.x + enemy.w * 0.5,
        y: enemy.y + enemy.h - 2,
        radius: 26,
        color: PALETTE.TEXT_DIM,
      });
      ctx.bus.emit('camera:shake', {
        intensity: 2.2,
        durationMs: 80,
        dirY: 1,
      });
    }
  }

  return move;
}

export function isLandingSpaceClear(
  ctx: EnemyContext,
  room: RoomInstance,
  col: number,
  surfaceRow: number,
  enemyHeight: number,
): boolean {
  const above1 = getTileAt(room, col, surfaceRow - 1);
  if (
    isSolidTile(above1) ||
    above1 === TileType.LaserGate ||
    above1 === TileType.HazardSpike
  ) {
    return false;
  }
  if (enemyHeight > 28) {
    const above2 = getTileAt(room, col, surfaceRow - 2);
    if (isSolidTile(above2) || above2 === TileType.LaserGate) {
      return false;
    }
  }
  return true;
}

export function findJumpUpTarget(
  ctx: EnemyContext,
  room: RoomInstance,
  enemy: EnemyRuntime,
  dirToPlayer: Direction,
  playerCenter: Vec2,
): { col: number; row: number } | null {
  const footRow = worldToTile(enemy.y + enemy.h + 2);
  const centerCol = worldToTile(enemy.x + enemy.w * 0.5);
  const colOffsets = [
    0,
    dirToPlayer,
    dirToPlayer * 2,
    dirToPlayer * 3,
    -dirToPlayer,
    dirToPlayer * 4,
  ];

  let best: { col: number; row: number; score: number } | null = null;

  for (let up = 1; up <= ENEMY_AI.JUMP_UP_MAX_TILES; up++) {
    const candRow = footRow - up;
    if (candRow <= 1 || candRow >= room.rows - 1) continue;

    // Ensure vertical takeoff clearance in enemy's current column up to candRow - 1
    let takeoffBlocked = false;
    for (let r = footRow - 1; r >= candRow - 1; r--) {
      const t = getTileAt(room, centerCol, r);
      if (isSolidTile(t) || t === TileType.LaserGate) {
        takeoffBlocked = true;
        break;
      }
    }
    if (takeoffBlocked) break;

    for (const offset of colOffsets) {
      const candCol = centerCol + offset;
      if (candCol <= 0 || candCol >= room.cols - 1) continue;

      const tile = getTileAt(room, candCol, candRow);
      if (!isWalkableSupportTile(room, candCol, candRow)) continue;

      // Straight-up jump (offset === 0) can only pass through OneWay / intact CrumbleFloor
      if (offset === 0 && isSolidTile(tile)) continue;

      if (!isLandingSpaceClear(ctx, room, candCol, candRow, enemy.h)) continue;

      // Verify horizontal approach at candRow - 1 isn't obstructed by a solid wall
      if (offset !== 0) {
        const step = Math.sign(offset);
        let pathBlocked = false;
        for (let c = centerCol + step; c !== candCol; c += step) {
          const passTile = getTileAt(room, c, candRow - 1);
          if (isSolidTile(passTile) || passTile === TileType.LaserGate) {
            pathBlocked = true;
            break;
          }
        }
        if (pathBlocked) continue;
      }

      const candCenterX = (candCol + 0.5) * TILE_SIZE;
      const candSurfaceY = candRow * TILE_SIZE;
      const score =
        Math.abs(candCenterX - playerCenter.x) +
        Math.abs(candSurfaceY - (playerCenter.y + 14)) * 1.35 +
        Math.abs(offset) * 12;

      if (!best || score < best.score) {
        best = { col: candCol, row: candRow, score };
      }
    }
  }

  return best ? { col: best.col, row: best.row } : null;
}

export function findGapOrSpikeLeapTarget(
  ctx: EnemyContext,
  room: RoomInstance,
  enemy: EnemyRuntime,
  dirToPlayer: Direction,
): { col: number; row: number; span: number } | null {
  const leadX = dirToPlayer > 0 ? enemy.x + enemy.w + 4 : enemy.x - 4;
  const startCol = worldToTile(leadX);
  const bodyRow = worldToTile(enemy.y + enemy.h - 4);
  const footRow = worldToTile(enemy.y + enemy.h + 4);
  const centerCol = worldToTile(enemy.x + enemy.w * 0.5);

  const aheadBody = getTileAt(room, startCol, bodyRow);
  if (isSolidTile(aheadBody) || aheadBody === TileType.LaserGate) {
    return null;
  }

  // Need headroom above enemy to leap cleanly
  if (isSolidTile(getTileAt(room, centerCol, bodyRow - 1))) {
    return null;
  }

  for (let span = 1; span <= ENEMY_AI.GAP_LEAP_MAX_TILES; span++) {
    const landCol = startCol + span * dirToPlayer;
    if (landCol <= 0 || landCol >= room.cols - 1) break;

    // Check intermediate jump arc clearance
    const arcRow = Math.max(1, bodyRow - 1);
    const midTile = getTileAt(room, landCol - dirToPlayer, arcRow);
    if (isSolidTile(midTile) || midTile === TileType.LaserGate) {
      break;
    }

    for (const rowDelta of [0, -1, 1]) {
      const landRow = footRow + rowDelta;
      if (landRow <= 1 || landRow >= room.rows) continue;
      if (!isWalkableSupportTile(room, landCol, landRow)) continue;
      if (!isLandingSpaceClear(ctx, room, landCol, landRow, enemy.h)) continue;
      return { col: landCol, row: landRow, span };
    }
  }

  return null;
}

export function findStepUpWallTarget(
  ctx: EnemyContext,
  room: RoomInstance,
  enemy: EnemyRuntime,
  dirToPlayer: Direction,
): { col: number; row: number } | null {
  const leadX = dirToPlayer > 0 ? enemy.x + enemy.w + 4 : enemy.x - 4;
  const aheadCol = worldToTile(leadX);
  const bodyRow = worldToTile(enemy.y + enemy.h - 4);
  const centerCol = worldToTile(enemy.x + enemy.w * 0.5);

  if (aheadCol <= 0 || aheadCol >= room.cols - 1) return null;
  if (!isSolidTile(getTileAt(room, aheadCol, bodyRow))) return null;

  for (let up = 1; up <= ENEMY_AI.JUMP_UP_MAX_TILES; up++) {
    const topRow = bodyRow - up + 1;
    if (topRow <= 1) break;

    // Vertical clearance above enemy's takeoff tile
    const checkTakeoff = getTileAt(room, centerCol, topRow - 1);
    if (isSolidTile(checkTakeoff) || checkTakeoff === TileType.LaserGate) {
      break;
    }

    if (
      isWalkableSupportTile(room, aheadCol, topRow) &&
      isLandingSpaceClear(ctx, room, aheadCol, topRow, enemy.h)
    ) {
      return { col: aheadCol, row: topRow };
    }
  }

  return null;
}

export function canSafelyDropThrough(ctx: EnemyContext, room: RoomInstance, enemy: EnemyRuntime): boolean {
  const leftCol = worldToTile(enemy.x + 2);
  const rightCol = worldToTile(enemy.x + enemy.w - 2);
  const footRow = worldToTile(enemy.y + enemy.h + 2);

  let foundFloor = false;
  for (let col = leftCol; col <= rightCol; col++) {
    let colHasFloor = false;
    for (let r = footRow + 1; r <= Math.min(room.rows - 1, footRow + 8); r++) {
      const tile = getTileAt(room, col, r);
      if (tile === TileType.HazardSpike || tile === TileType.LaserGate) {
        return false;
      }
      if (isWalkableSupportTile(room, col, r)) {
        colHasFloor = true;
        break;
      }
    }
    if (colHasFloor) {
      foundFloor = true;
    }
  }
  return foundFloor;
}

/**
 * Shared v6.0 3D platform mobility controller for grounded enemies in chase/march states.
 * Handles crouch-jump windup, airborne platform steering, OneWay drop-through pursuit,
 * jump-up navigation to overhead/side platforms, and gap/spike leaps.
 * Returns true if mobility controlled enemy velocity this frame.
 */

export function stepGroundMobility(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  dt: number,
  room: RoomInstance,
  dirToPlayer: Direction,
  dx: number,
  dy: number,
  speed: number,
  isHeavy: boolean,
  playerCenter: Vec2,
): boolean {
  // 1. Active jump crouch windup
  if (enemy.jumpWindupTimer > 0) {
    enemy.vx = moveToward(enemy.vx, 0, 580 * dt);
    enemy.jumpWindupTimer = Math.max(0, enemy.jumpWindupTimer - dt);
    if (enemy.jumpWindupTimer <= 0) {
      enemy.vx = enemy.pendingJumpVx;
      enemy.vy = enemy.pendingJumpVy;
      enemy.grounded = false;
      enemy.onOneWay = false;
      enemy.jumpCooldown = ENEMY_AI.JUMP_COOLDOWN_SEC;
      enemy.squash.impulse(0.76, 1.28);
      ctx.bus.emit('enemy:attack_sfx', {
        enemyType: enemy.type,
        kind: 'enemy_jump',
        x: enemy.x + enemy.w * 0.5,
        y: enemy.y + enemy.h,
      });
    }
    return true;
  }

  // 2. Airborne steering onto target platforms/ledges
  if (!enemy.grounded) {
    enemy.dropThroughDelayTimer = 0;
    const targetAirVx =
      enemy.jumpCooldown > ENEMY_AI.JUMP_COOLDOWN_SEC - 0.55 &&
      Math.abs(enemy.pendingJumpVx) > 20
        ? enemy.pendingJumpVx
        : dirToPlayer * Math.max(speed * 1.05, 95);
    enemy.vx = moveToward(enemy.vx, targetAirVx, 340 * dt);
    return true;
  }

  // 3. Drop-Through Pursuit when standing on OneWay and player is directly below
  if (
    enemy.onOneWay &&
    dy > ENEMY_AI.DROP_THROUGH_DY_THRESHOLD &&
    Math.abs(dx) < 220 &&
    canSafelyDropThrough(ctx, room, enemy)
  ) {
    enemy.dropThroughDelayTimer += dt;
    enemy.vx = moveToward(enemy.vx, dirToPlayer * speed * 0.45, 360 * dt);
    if (enemy.dropThroughDelayTimer >= ENEMY_AI.DROP_THROUGH_DELAY_SEC) {
      enemy.dropThroughDelayTimer = 0;
      enemy.dropThroughTimer = 0.24;
      enemy.grounded = false;
      enemy.onOneWay = false;
      enemy.y += 2;
      enemy.vy = Math.max(enemy.vy, 75);
    }
    return true;
  }
  enemy.dropThroughDelayTimer = 0;

  // 4. Jump-Up Navigation when player is above enemy
  if (
    enemy.jumpCooldown <= 0 &&
    dy < ENEMY_AI.JUMP_UP_DY_THRESHOLD &&
    Math.abs(dx) < 280
  ) {
    const target = findJumpUpTarget(ctx, room, enemy, dirToPlayer, playerCenter);
    if (target) {
      const targetCenterX = (target.col + 0.5) * TILE_SIZE;
      const deltaX = targetCenterX - (enemy.x + enemy.w * 0.5);
      const maxJumpVx = Math.max(155, speed * 1.45);
      enemy.pendingJumpVx =
        Math.abs(deltaX) < 10
          ? dirToPlayer * Math.min(90, speed * 0.85)
          : clamp(deltaX * 2.15, -maxJumpVx, maxJumpVx);
      enemy.pendingJumpVy = isHeavy ? ENEMY_AI.JUMP_VY_HEAVY : ENEMY_AI.JUMP_VY_AGILE;
      enemy.jumpWindupTimer = 0.12;
      enemy.vx = 0;
      enemy.squash.impulse(1.22, 0.78);
      return true;
    }
  }

  // 5. Hazard & Gap Leap (instead of stalling forever at isLedgeOrSpikeAhead)
  if (isLedgeOrSpikeAhead(ctx, room, enemy, dirToPlayer)) {
    if (enemy.jumpCooldown <= 0) {
      const leap = findGapOrSpikeLeapTarget(ctx, room, enemy, dirToPlayer);
      if (leap) {
        const targetX = (leap.col + 0.5) * TILE_SIZE;
        const distPx = Math.abs(targetX - (enemy.x + enemy.w * 0.5));
        const footRow = worldToTile(enemy.y + enemy.h + 4);
        const climbingUp = leap.row < footRow;
        enemy.pendingJumpVy = climbingUp
          ? isHeavy
            ? ENEMY_AI.JUMP_VY_HEAVY
            : ENEMY_AI.JUMP_VY_AGILE
          : isHeavy
            ? -355
            : -375;
        const approxFlightSec = climbingUp ? 0.72 : 0.64;
        enemy.pendingJumpVx =
          dirToPlayer * clamp(distPx / approxFlightSec, Math.max(95, speed * 1.1), 245);
        enemy.jumpWindupTimer = 0.08;
        enemy.vx = 0;
        enemy.squash.impulse(1.2, 0.8);
        return true;
      }
    }
    enemy.vx = 0;
    return true;
  }

  // 6. Low solid step vaulting (<= 3 tiles high) when blocked while pursuing
  if (enemy.jumpCooldown <= 0) {
    const stepTarget = findStepUpWallTarget(ctx, room, enemy, dirToPlayer);
    if (stepTarget) {
      enemy.pendingJumpVy = isHeavy ? ENEMY_AI.JUMP_VY_HEAVY : ENEMY_AI.JUMP_VY_AGILE;
      enemy.pendingJumpVx = dirToPlayer * Math.max(135, speed * 1.25);
      enemy.jumpWindupTimer = 0.1;
      enemy.vx = 0;
      enemy.squash.impulse(1.2, 0.8);
      return true;
    }
  }

  return false;
}

// ==========================================================================
// Helpers
// ==========================================================================


export function isLedgeOrSpikeAhead(
  ctx: EnemyContext,
  room: RoomInstance,
  enemy: EnemyRuntime,
  dir: Direction,
): boolean {
  const leadX = dir > 0 ? enemy.x + enemy.w + 4 : enemy.x - 4;
  const col = worldToTile(leadX);
  const bodyRow = worldToTile(enemy.y + enemy.h - 4);
  const footRow = worldToTile(enemy.y + enemy.h + 4);

  const aheadTile = getTileAt(room, col, bodyRow);
  if (
    aheadTile === TileType.HazardSpike ||
    aheadTile === TileType.LaserGate ||
    aheadTile === TileType.LockedDoor
  ) {
    return true;
  }

  const floorTile = getTileAt(room, col, footRow);
  return (
    floorTile === TileType.Empty ||
    floorTile === TileType.HazardSpike ||
    floorTile === TileType.LaserGate
  );
}

export function isSafeTeleportRect(
  ctx: EnemyContext,
  room: RoomInstance,
  x: number,
  y: number,
  w: number,
  h: number,
): boolean {
  if (
    x < TILE_SIZE + 2 ||
    x + w > room.width - TILE_SIZE - 2 ||
    y < TILE_SIZE + 2 ||
    y + h > room.height - TILE_SIZE - 2
  ) {
    return false;
  }

  const minCol = worldToTile(x + 2);
  const maxCol = worldToTile(x + w - 2);
  const minRow = worldToTile(y + 2);
  const maxRow = worldToTile(y + h - 2);

  for (let row = minRow; row <= maxRow; row++) {
    for (let col = minCol; col <= maxCol; col++) {
      const tile = getTileAt(room, col, row);
      if (
        tile === TileType.Solid ||
        tile === TileType.CrackedWall ||
        tile === TileType.LockedDoor ||
        tile === TileType.LaserGate ||
        tile === TileType.HazardSpike
      ) {
        return false;
      }
    }
  }
  return true;
}
