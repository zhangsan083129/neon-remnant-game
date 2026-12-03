import { aabbOverlap, hasLineOfSight } from '../../combat/Physics';
import {
  BOSS_CHIMERA_CANISTER_CONFIG,
  COMBAT,
  ENEMY_AI,
  ENEMY_STATS,
  PALETTE,
  PHYSICS,
  TELEGRAPH_FLOORS,
  UNPARRYABLE_CONFIG,
  enforceTelegraphFloor,
} from '../../core/Config';
import type {
  AABB,
  ComputedBuildModifiers,
  Direction,
  ProjectileEntity,
  RoomInstance,
  Vec2,
} from '../../types/game';
import type { Player } from '../Player';
import {
  getCenterOf,
  moveToward,
  clamp,
  type EnemyRuntime,
  type EnemyContext,
} from './EnemyRuntimeTypes';

/**
 * 1. Spore Kamikaze (自爆酸蚀虫, Act II):
 * Sprints & hops toward player; within 58px enters 'swell' (0.45s warning) then explodes & leaves acid_pool.
 * SPECIAL: hit by melee during 'swell' (or heavy/finisher low-HP) -> launches as live bio-bomb!
 */

export function updateSporeKamikaze(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  dt: number,
  room: RoomInstance,
  player: Player,
  playerBounds: AABB,
  playerCenter: Vec2,
  playerAlive: boolean,
  modifiers: ComputedBuildModifiers,
): void {
  const stats = ENEMY_STATS.spore_kamikaze;
  const speed = stats.speed * ctx.getEffectiveSpeedMult(enemy);
  const center = getCenterOf(enemy);

  // Special Launched Bio-Bomb Flight State!
  if (enemy.launchedBomb || enemy.state === 'launched') {
    enemy.launchedAirTime += dt;
    enemy.vy = Math.min(PHYSICS.MAX_FALL_SPEED, enemy.vy + PHYSICS.GRAVITY * 0.65 * dt);
    const move = ctx.resolveEnemyPhysics(enemy, dt, room);
    enemy.grounded = move.grounded;

    // Check direct impact with ANY other living enemy or Boss!
    let hitAlly = false;
    for (const other of ctx.enemies) {
      if (other.id === enemy.id || other.dead || other.state === 'volatile_countdown') continue;
      if (aabbOverlap(enemy, other)) {
        hitAlly = true;
        break;
      }
    }

    const hitTerrain =
      enemy.launchedAirTime >= 0.08 &&
      (move.hitWallLeft || move.hitWallRight || move.grounded || move.hitCeiling);

    if (hitAlly || hitTerrain || enemy.launchedAirTime >= 1.4) {
      detonateSpore(ctx, enemy, room, player, playerBounds, playerCenter, modifiers, true);
    }
    return;
  }

  const dx = playerCenter.x - center.x;
  const dy = playerCenter.y - center.y;
  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);
  const dist = Math.hypot(dx, dy);

  if (enemy.state === 'stunned' || enemy.state === 'hurt' || enemy.poiseBrokenTimer > 0) {
    enemy.vx = moveToward(enemy.vx, 0, (enemy.grounded ? 520 : 200) * dt);
  } else if (enemy.postStunBreatherTimer > 0 && enemy.state !== 'swell') {
    enemy.vx = moveToward(enemy.vx, 0, 480 * dt);
  } else if (enemy.hitStunTimer > 0 && enemy.state !== 'swell') {
    enemy.vx = moveToward(enemy.vx, 0, 420 * dt);
  } else {
    switch (enemy.state) {
      case 'patrol': {
        enemy.vx = enemy.facing * speed * 0.65;
        if (enemy.grounded && ctx.isLedgeOrSpikeAhead(room, enemy, enemy.facing)) {
          enemy.facing = (-enemy.facing) as Direction;
        }
        if (playerAlive && absDx < 280 && absDy < ENEMY_AI.VERTICAL_AGGRO_RANGE) {
          enemy.state = 'chase';
        }
        break;
      }
      case 'chase': {
        if (!playerAlive || absDx > 360 || absDy > ENEMY_AI.VERTICAL_AGGRO_RANGE + 60) {
          enemy.jumpWindupTimer = 0;
          enemy.dropThroughDelayTimer = 0;
          enemy.state = 'patrol';
          break;
        }
        const dirToPlayer: Direction = dx >= 0 ? 1 : -1;
        enemy.facing = dirToPlayer;

        if (dist <= 54 || aabbOverlap(enemy, playerBounds)) {
          const lockDur = enforceTelegraphFloor(
            TELEGRAPH_FLOORS.SPORE_LOCKIN_WINDUP_SEC,
            TELEGRAPH_FLOORS.SPORE_LOCKIN_WINDUP_SEC,
          );
          enemy.state = 'swell';
          enemy.stateTimer = lockDur;
          enemy.sporeLockTimer = lockDur;
          enemy.sporeLockMax = lockDur;
          enemy.telegraphTimer = lockDur;
          enemy.telegraphDuration = lockDur;
          enemy.telegraphType = 'spore_lock';
          enemy.telegraphKind = 'spore_lock';
          enemy.telegraphRadius = TELEGRAPH_FLOORS.SPORE_LOCKIN_RADIUS_PX;
          enemy.telegraphTargetX = center.x;
          enemy.telegraphTargetY = center.y;
          enemy.vx = 0;
          enemy.squash.impulse(1.25, 0.8);
          ctx.bus.emit('enemy:telegraph', {
            enemyId: enemy.id,
            enemyType: enemy.type,
            x: center.x,
            y: enemy.y - 8,
            kind: 'spore_lock',
          });
          ctx.bus.emit('enemy:attack_sfx', {
            enemyType: enemy.type,
            kind: 'spore_lock',
            x: center.x,
            y: center.y,
          });
        } else if (
          !ctx.stepGroundMobility(
            enemy,
            dt,
            room,
            dirToPlayer,
            dx,
            dy,
            speed,
            false,
            playerCenter,
          )
        ) {
          enemy.vx = dirToPlayer * speed;
          enemy.sporeHopTimer -= dt;
          if (enemy.grounded && enemy.sporeHopTimer <= 0 && absDx < 200) {
            enemy.vy = -215;
            enemy.grounded = false;
            enemy.sporeHopTimer = 0.55 + Math.random() * 0.25;
            enemy.squash.impulse(0.84, 1.2);
          }
        }
        break;
      }
      case 'swell': {
        // v7.0 Strictly locked in place during 0.35s high-frequency flash/swell countdown
        enemy.vx = 0;
        enemy.stateTimer -= dt;
        enemy.sporeLockTimer = Math.max(0, enemy.stateTimer);
        enemy.telegraphTimer = Math.max(0, enemy.stateTimer);
        enemy.telegraphTargetX = center.x;
        enemy.telegraphTargetY = center.y;
        if (enemy.stateTimer <= 0) {
          enemy.sporeLockTimer = 0;
          enemy.sporeLockMax = 0;
          detonateSpore(ctx, enemy, room, player, playerBounds, playerCenter, modifiers, false);
          return;
        }
        break;
      }
    }
  }

  const move = ctx.stepGroundedEnemyPhysics(enemy, dt, room, false);

  if ((move.hitWallLeft || move.hitWallRight) && enemy.state === 'patrol') {
    enemy.facing = move.hitWallRight ? -1 : 1;
  }
}

export function detonateSpore(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  room: RoomInstance,
  player: Player,
  playerBounds: AABB,
  playerCenter: Vec2,
  modifiers: ComputedBuildModifiers,
  friendlyFire: boolean,
): void {
  if (enemy.dead) return;
  const stats = ENEMY_STATS.spore_kamikaze;
  const c = getCenterOf(enemy);
  const radius = friendlyFire ? 72 : TELEGRAPH_FLOORS.SPORE_LOCKIN_RADIUS_PX;

  ctx.bus.emit('combat:spore_explode', {
    x: c.x,
    y: c.y,
    radius,
    friendlyFire,
  });
  ctx.bus.emit('enemy:attack_sfx', {
    enemyType: enemy.type,
    kind: 'spore_boom',
    x: c.x,
    y: c.y,
  });
  ctx.bus.emit('combat:shockwave', {
    x: c.x,
    y: c.y,
    radius,
    color: friendlyFire ? PALETTE.ACID_GREEN : '#FF3366',
  });
  ctx.bus.emit('camera:shake', {
    intensity: friendlyFire ? 8.5 : 6.2,
    durationMs: friendlyFire ? 230 : 170,
  });

  ctx.spawnAcidPool(room, c.x, enemy.y + enemy.h, friendlyFire ? 'player' : 'enemy', enemy);

  if (friendlyFire) {
    ctx.bus.emit('combat:hitstop', { durationMs: 75 });
    for (const other of ctx.enemies) {
      if (other.id === enemy.id || other.dead || other.state === 'volatile_countdown') continue;
      const oc = getCenterOf(other);
      const dist = Math.hypot(oc.x - c.x, oc.y - c.y);
      if (dist <= radius + Math.max(other.w, other.h) * 0.4) {
        const kbDir: Direction = oc.x >= c.x ? 1 : -1;
        ctx.damageEnemy(
          other,
          {
            rawDamage: COMBAT.SPORE_BOMB_FRIENDLY_DAMAGE,
            knockback: { x: kbDir * 240, y: -155 },
            hitstopMs: 55,
            shakeIntensity: 6,
            facing: kbDir,
            sourceX: c.x,
            guaranteedCrit: true,
            breaksShield: true,
            isHeavy: true,
            canTriggerProcs: false,
            staggerPower: COMBAT.SPORE_BOMB_BOSS_STAGGER,
            poiseDamage: 95,
            activeWeaponMods: ctx.lastActiveWeaponMods,
          },
          player,
          modifiers,
        );
      }
    }
  } else if (!player.isDead()) {
    const closestX = clamp(c.x, playerBounds.x, playerBounds.x + playerBounds.w);
    const closestY = clamp(c.y, playerBounds.y, playerBounds.y + playerBounds.h);
    if (Math.hypot(closestX - c.x, closestY - c.y) <= radius) {
      const kbDir: Direction = playerCenter.x >= c.x ? 1 : -1;
      ctx.applyPlayerHit(enemy, player, ctx.scaledDamage(enemy, stats.damage), kbDir);
    }
  }

  // Spore kamikaze detonated directly -> clean kill without double volatile blast
  ctx.handleEnemyKill(enemy, player, modifiers);
}

/**
 * 2. Flame Purifier (烈焰净除者, Act II):
 * Heavy armor with poise bar; marches steadily, telegraphs 0.44s ('flame'), then channels
 * continuous forward 'flame_jet' stream for 1.05s with LOCKED facing so player can Phase Dash behind!
 */

export function updateFlamePurifier(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  dt: number,
  room: RoomInstance,
  player: Player,
  playerBounds: AABB,
  playerCenter: Vec2,
  playerAlive: boolean,
): void {
  const stats = ENEMY_STATS.flame_purifier;
  const speed = stats.speed * ctx.getEffectiveSpeedMult(enemy);
  const center = getCenterOf(enemy);
  const dx = playerCenter.x - center.x;
  const dy = playerCenter.y - center.y;
  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);

  if (enemy.state === 'stunned' || enemy.poiseBrokenTimer > 0) {
    enemy.vx = moveToward(enemy.vx, 0, (enemy.grounded ? 480 : 210) * dt);
    enemy.stateTimer = Math.max(0, enemy.stateTimer - dt);
    if (enemy.stateTimer <= 0 && enemy.poiseBrokenTimer <= 0) {
      ctx.triggerPoiseWakeup(enemy, room, playerCenter, playerAlive);
    }
  } else if (enemy.state === 'hurt') {
    enemy.vx = moveToward(enemy.vx, 0, 500 * dt);
  } else if (
    enemy.state === 'anti_air_telegraph' ||
    enemy.state === 'anti_air_strike'
  ) {
    ctx.updateAntiAirStates(enemy, dt, player, playerBounds, playerCenter, playerAlive);
  } else if (enemy.postStunBreatherTimer > 0 && enemy.state !== 'flame') {
    enemy.vx = moveToward(enemy.vx, 0, 460 * dt);
  } else if (
    enemy.hitStunTimer > 0 &&
    enemy.antiAirOverloadTimer <= 0 &&
    enemy.state !== 'flame' &&
    enemy.state !== 'telegraph'
  ) {
    enemy.vx = moveToward(enemy.vx, 0, 380 * dt);
  } else {
    switch (enemy.state) {
      case 'patrol': {
        enemy.vx = enemy.facing * speed * 0.65;
        if (enemy.grounded && ctx.isLedgeOrSpikeAhead(room, enemy, enemy.facing)) {
          enemy.facing = (-enemy.facing) as Direction;
        }
        if (playerAlive && absDx < 270 && absDy < ENEMY_AI.VERTICAL_AGGRO_RANGE) {
          enemy.state = 'march';
        }
        break;
      }
      case 'march': {
        if (!playerAlive || absDx > 360 || absDy > ENEMY_AI.VERTICAL_AGGRO_RANGE + 60) {
          enemy.jumpWindupTimer = 0;
          enemy.dropThroughDelayTimer = 0;
          enemy.state = 'patrol';
          break;
        }

        if (ctx.tryTriggerAntiAir(enemy, playerCenter, playerAlive)) {
          break;
        }

        const overlapOrPointBlank =
          aabbOverlap(enemy, playerBounds) || (absDx < 18 && absDy < 38);
        const desiredFacing: Direction =
          absDx < 10 ? enemy.facing : dx >= 0 ? 1 : -1;

        if (
          overlapOrPointBlank &&
          enemy.attackCooldown <= 0 &&
          enemy.jumpWindupTimer <= 0
        ) {
          if (absDx >= 2) {
            enemy.facing = dx >= 0 ? 1 : -1;
          }
          enemy.turnDelayTimer = 0;
        } else if (enemy.turnDelayTimer > 0) {
          enemy.turnDelayTimer = Math.max(0, enemy.turnDelayTimer - dt);
          if (enemy.turnDelayTimer <= 0) {
            if (absDx >= 10) {
              enemy.facing = dx >= 0 ? 1 : -1;
            } else if (absDx >= 2 && (dx >= 0 ? 1 : -1) !== enemy.facing) {
              enemy.facing = dx >= 0 ? 1 : -1;
            }
          }
        } else if (desiredFacing !== enemy.facing) {
          enemy.turnDelayTimer = 0.25;
        }

        if (
          enemy.jumpWindupTimer <= 0 &&
          enemy.attackCooldown <= 0 &&
          (overlapOrPointBlank ||
            (absDx <= stats.flameRange && absDy < 56 && desiredFacing === enemy.facing))
        ) {
          const dur = ctx.computeTelegraphDuration(
            enemy,
            stats.telegraphMs / 1000,
            TELEGRAPH_FLOORS.STANDARD_SEC,
            true,
          );
          enemy.state = 'telegraph';
          enemy.stateTimer = dur;
          enemy.telegraphTimer = dur;
          enemy.telegraphDuration = dur;
          enemy.telegraphType = 'flame';
          enemy.telegraphKind = 'flame';
          enemy.telegraphHeight = 24;
          enemy.telegraphUnparryable = true;
          ctx.applyHorizontalLungeTelegraph(enemy, room, enemy.facing, 0, stats.flameRange);
          enemy.telegraphTargetY = center.y;
          enemy.vx = 0;
          ctx.bus.emit('enemy:telegraph', {
            enemyId: enemy.id,
            enemyType: enemy.type,
            x: center.x,
            y: enemy.y - 8,
            kind: 'flame',
          });
          ctx.emitUnparryableAlert(enemy, center.x, center.y);
        } else if (enemy.turnDelayTimer > 0 && absDx < 48 && absDy < 44) {
          enemy.vx = moveToward(enemy.vx, 0, 420 * dt);
        } else if (
          !ctx.stepGroundMobility(
            enemy,
            dt,
            room,
            desiredFacing,
            dx,
            dy,
            speed,
            true,
            playerCenter,
          )
        ) {
          enemy.vx = enemy.facing * speed;
        }
        break;
      }
      case 'telegraph': {
        enemy.vx = moveToward(enemy.vx, 0, 520 * dt);
        enemy.stateTimer -= dt;
        enemy.telegraphTimer = Math.max(0, enemy.stateTimer);
        if (enemy.stateTimer <= 0) {
          ctx.clearTelegraphMeta(enemy);
          enemy.state = 'flame';
          enemy.stateTimer = 1.05;
          enemy.flameTickTimer = 0;
          ctx.bus.emit('enemy:attack_sfx', {
            enemyType: enemy.type,
            kind: 'flame_jet',
            x: center.x + enemy.facing * 16,
            y: center.y,
          });
        }
        break;
      }
      case 'flame': {
        // Locked facing while channeling roaring flamethrower!
        enemy.vx =
          enemy.grounded && ctx.isLedgeOrSpikeAhead(room, enemy, enemy.facing)
            ? 0
            : enemy.facing * speed * 0.24;
        const prevTimer = enemy.stateTimer;
        enemy.stateTimer -= dt;
        if (prevTimer > 0.52 && enemy.stateTimer <= 0.52) {
          ctx.bus.emit('enemy:attack_sfx', {
            enemyType: enemy.type,
            kind: 'flame_jet',
            x: center.x + enemy.facing * 16,
            y: center.y,
          });
        }

        enemy.flameTickTimer -= dt;
        if (enemy.flameTickTimer <= 0) {
          enemy.flameTickTimer = 0.11;
          const nozzleX = center.x + enemy.facing * 2;
          const nozzleY = enemy.y + 13;
          const jet: ProjectileEntity = {
            id: `flame_jet_${++ctx.projSeq}`,
            owner: 'enemy',
            kind: 'flame_jet',
            x: nozzleX - 10,
            y: nozzleY - 7,
            vx: enemy.facing * (255 + Math.random() * 35),
            vy: (Math.random() - 0.5) * 38,
            w: 20,
            h: 14,
            damage: ctx.scaledDamage(enemy, stats.damage),
            color: '#FF7B00',
            life: 0.45,
            maxLife: 0.45,
            piercing: true,
            facing: enemy.facing,
            hitIds: new Set<string>(),
          };
          ctx.projectileSourceEnemy.set(jet, enemy);
          ctx.projectiles.push(jet);
        }

        if (enemy.stateTimer <= 0) {
          enemy.state = 'recover';
          enemy.stateTimer = 0.55 * enemy.cooldownMult;
          enemy.attackCooldown = 1.45 * enemy.cooldownMult;
        }
        break;
      }
      case 'recover': {
        enemy.vx = moveToward(enemy.vx, 0, 480 * dt);
        enemy.stateTimer -= dt;
        if (enemy.stateTimer <= 0) {
          enemy.state =
            playerAlive && absDx < 320 && absDy <= ENEMY_AI.VERTICAL_AGGRO_RANGE + 40
              ? 'march'
              : 'patrol';
        }
        break;
      }
    }
  }

  const move = ctx.stepGroundedEnemyPhysics(enemy, dt, room, true);

  if ((move.hitWallLeft || move.hitWallRight) && enemy.state === 'patrol') {
    enemy.facing = move.hitWallRight ? -1 : 1;
  }
}

/**
 * 3. Rail Turret (智控电磁炮塔, Act II/III):
 * Stationary heavy turret (vx = 0); acquires LOS, telegraphs 0.52s ('aim_line'),
 * fires a 3-bolt fan (-14°, 0°, +14°) of deflectable 'turret_plasma' bolts!
 */

export function updateRailTurret(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  dt: number,
  room: RoomInstance,
  playerCenter: Vec2,
  playerAlive: boolean,
): void {
  const stats = ENEMY_STATS.rail_turret;
  const center = getCenterOf(enemy);
  const dx = playerCenter.x - center.x;
  const dy = playerCenter.y - center.y;
  const dist = Math.hypot(dx, dy);

  enemy.vx = 0;

  if (enemy.state === 'stunned' || enemy.state === 'hurt' || enemy.poiseBrokenTimer > 0) {
    if (enemy.beamId) {
      ctx.removeLaserBeam(enemy.beamId);
      enemy.beamId = undefined;
      ctx.clearTelegraphMeta(enemy);
      enemy.nextShotUnparryable = false;
      enemy.aimTarget = undefined;
    }
    enemy.stateTimer = Math.max(0, enemy.stateTimer - dt);
    if (enemy.stateTimer <= 0 && enemy.poiseBrokenTimer <= 0 && enemy.hitStunTimer <= 0) {
      enemy.state = 'idle';
    }
  } else {
    switch (enemy.state) {
      case 'idle': {
        if (playerAlive && dist < 365) {
          enemy.facing = dx >= 0 ? 1 : -1;
          if (
            enemy.attackCooldown <= 0 &&
            hasLineOfSight(room, center.x, center.y, playerCenter.x, playerCenter.y)
          ) {
            // v8.0 Probabilistic overloaded heavy rail shot (28%, first shot guaranteed normal, max 2 consecutive)
            const isOverloadShot = ctx.rollUnparryableShot(
              enemy,
              UNPARRYABLE_CONFIG.railTurretChance,
              true,
            );
            enemy.nextShotUnparryable = isOverloadShot;
            const baseDur = isOverloadShot ? 0.68 : stats.telegraphMs / 1000;
            const dur = ctx.computeTelegraphDuration(
              enemy,
              baseDur,
              TELEGRAPH_FLOORS.STANDARD_SEC,
              true,
            );
            enemy.state = 'charge';
            enemy.stateTimer = dur;
            enemy.telegraphTimer = dur;
            enemy.telegraphDuration = dur;
            enemy.telegraphType = 'aim_line';
            enemy.telegraphKind = 'aim_line';
            enemy.aimTarget = { x: playerCenter.x, y: playerCenter.y };
            enemy.telegraphTargetX = playerCenter.x;
            enemy.telegraphTargetY = playerCenter.y;
            enemy.telegraphAngle = Math.atan2(
              playerCenter.y - center.y,
              playerCenter.x - center.x,
            );
            enemy.telegraphUnparryable = isOverloadShot;

            const beamId = `turret_aim_${++ctx.beamSeq}`;
            enemy.beamId = beamId;
            const endPt = ctx.castAimLine(room, center, enemy.aimTarget);
            ctx.laserBeams.push({
              id: beamId,
              x1: center.x,
              y1: center.y,
              x2: endPt.x,
              y2: endPt.y,
              thickness: isOverloadShot ? 3.2 : 2,
              phase: 'telegraph',
              progress: 0,
              damage: 0,
              color: isOverloadShot
                ? BOSS_CHIMERA_CANISTER_CONFIG.BIOCORE_ACCENT
                : PALETTE.NEON_CYAN,
            });

            ctx.bus.emit('enemy:telegraph', {
              enemyId: enemy.id,
              enemyType: enemy.type,
              x: center.x,
              y: enemy.y - 6,
              kind: 'aim_line',
            });
            if (isOverloadShot) {
              ctx.emitUnparryableAlert(enemy, center.x, center.y);
            }
          }
        }
        break;
      }
      case 'charge': {
        enemy.stateTimer -= dt;
        enemy.telegraphTimer = Math.max(0, enemy.stateTimer);
        const progress =
          enemy.telegraphDuration > 0
            ? 1 - enemy.telegraphTimer / enemy.telegraphDuration
            : 1;

        if (playerAlive && progress < 0.6) {
          enemy.aimTarget = { x: playerCenter.x, y: playerCenter.y };
          enemy.telegraphTargetX = playerCenter.x;
          enemy.telegraphTargetY = playerCenter.y;
          enemy.telegraphAngle = Math.atan2(
            playerCenter.y - center.y,
            playerCenter.x - center.x,
          );
          enemy.facing = playerCenter.x >= center.x ? 1 : -1;
        }

        if (enemy.aimTarget && enemy.beamId) {
          const beam = ctx.laserBeams.find((b) => b.id === enemy.beamId);
          if (beam) {
            const endPt = ctx.castAimLine(room, center, enemy.aimTarget);
            beam.x1 = center.x;
            beam.y1 = center.y;
            beam.x2 = endPt.x;
            beam.y2 = endPt.y;
            beam.progress = clamp(progress, 0, 1);
          }
        }

        if (enemy.stateTimer <= 0) {
          const isOverloadShot = enemy.nextShotUnparryable;
          ctx.removeLaserBeam(enemy.beamId);
          enemy.beamId = undefined;
          ctx.clearTelegraphMeta(enemy);
          ctx.commitUnparryableShotOutcome(enemy, isOverloadShot);

          const target = enemy.aimTarget ?? playerCenter;
          const baseAngle = Math.atan2(target.y - center.y, target.x - center.x);

          if (isOverloadShot) {
            // 3rd overload shot: single thick crimson unparryable heavy rail bolt!
            const heavySpeed = stats.boltSpeed * 1.28;
            const heavyBolt: ProjectileEntity = {
              id: `turret_overload_${++ctx.projSeq}`,
              owner: 'enemy',
              kind: 'turret_plasma',
              ownerId: enemy.id,
              x: center.x + Math.cos(baseAngle) * 2 - 9,
              y: center.y + Math.sin(baseAngle) * 2 - 4,
              vx: Math.cos(baseAngle) * heavySpeed,
              vy: Math.sin(baseAngle) * heavySpeed,
              w: 18,
              h: 8,
              damage: ctx.scaledDamage(enemy, stats.damage + 6),
              color: BOSS_CHIMERA_CANISTER_CONFIG.BIOCORE_COLOR,
              life: 2.2,
              maxLife: 2.2,
              canDeflect: false,
              unparryable: true,
              hitIds: new Set<string>(),
            };
            ctx.projectileSourceEnemy.set(heavyBolt, enemy);
            ctx.projectiles.push(heavyBolt);
          } else {
            const fanRad = (14 * Math.PI) / 180;
            const offsets = [-fanRad, 0, fanRad];

            for (const off of offsets) {
              const ang = baseAngle + off;
              const bolt: ProjectileEntity = {
                id: `turret_bolt_${++ctx.projSeq}`,
                owner: 'enemy',
                kind: 'turret_plasma',
                ownerId: enemy.id,
                x: center.x + Math.cos(ang) * 2 - 5,
                y: center.y + Math.sin(ang) * 2 - 3,
                vx: Math.cos(ang) * stats.boltSpeed,
                vy: Math.sin(ang) * stats.boltSpeed,
                w: 10,
                h: 6,
                damage: ctx.scaledDamage(enemy, stats.damage),
                color: PALETTE.NEON_CYAN,
                life: 2.1,
                maxLife: 2.1,
                canDeflect: true,
                hitIds: new Set<string>(),
              };
              ctx.projectileSourceEnemy.set(bolt, enemy);
              ctx.projectiles.push(bolt);
            }
          }

          ctx.bus.emit('enemy:attack_sfx', {
            enemyType: enemy.type,
            kind: 'turret_fire',
            x: center.x,
            y: center.y,
          });
          enemy.squash.impulse(0.84, 1.18);
          enemy.aimTarget = undefined;
          enemy.state = 'fire';
          enemy.stateTimer = 0.22;
          enemy.attackCooldown = 1.55 * enemy.cooldownMult;
        }
        break;
      }
      case 'fire': {
        enemy.stateTimer -= dt;
        if (enemy.stateTimer <= 0) {
          enemy.state = 'recover';
          enemy.stateTimer = 0.35 * enemy.cooldownMult;
        }
        break;
      }
      case 'recover': {
        enemy.stateTimer -= dt;
        if (enemy.stateTimer <= 0) {
          enemy.state = 'idle';
        }
        break;
      }
    }
  }

  enemy.vy = Math.min(PHYSICS.MAX_FALL_SPEED, enemy.vy + PHYSICS.GRAVITY * dt);
  const move = ctx.resolveEnemyPhysics(enemy, dt, room);
  enemy.grounded = move.grounded;
}
