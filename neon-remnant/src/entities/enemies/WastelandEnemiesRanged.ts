import { hasLineOfSight } from '../../combat/Physics';
import {
  BOSS_CHIMERA_CANISTER_CONFIG,
  ENEMY_AI,
  ENEMY_STATS,
  PALETTE,
  TELEGRAPH_FLOORS,
  UNPARRYABLE_CONFIG,
} from '../../core/Config';
import type {
  Direction,
  ProjectileEntity,
  RoomInstance,
  Vec2,
} from '../../types/game';
import {
  ACID_FLASK_GRAVITY,
  ACID_POOL_WIDTH,
  getCenterOf,
  moveToward,
  clamp,
  type EnemyRuntime,
  type EnemyContext,
} from './EnemyRuntimeTypes';

export function updateSniperDrone(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  dt: number,
  room: RoomInstance,
  playerCenter: Vec2,
  playerAlive: boolean,
): void {
  const stats = ENEMY_STATS.sniper_drone;
  const speed = stats.speed * ctx.getEffectiveSpeedMult(enemy);
  const center = getCenterOf(enemy);
  const dx = playerCenter.x - center.x;
  const dy = playerCenter.y - center.y;
  const dist = Math.hypot(dx, dy);

  if (enemy.state === 'stunned' || enemy.state === 'hurt' || enemy.poiseBrokenTimer > 0) {
    enemy.vx *= Math.pow(0.06, dt);
    enemy.vy *= Math.pow(0.06, dt);
    if (enemy.beamId) {
      ctx.removeLaserBeam(enemy.beamId);
      enemy.beamId = undefined;
      ctx.clearTelegraphMeta(enemy);
      enemy.nextShotUnparryable = false;
      enemy.aimTarget = undefined;
    }
  } else if (enemy.postStunBreatherTimer > 0 && enemy.state !== 'aim') {
    enemy.vx *= Math.pow(0.12, dt);
    enemy.vy *= Math.pow(0.12, dt);
  } else if (enemy.hitStunTimer > 0 && enemy.state !== 'aim') {
    enemy.vx *= Math.pow(0.1, dt);
    enemy.vy *= Math.pow(0.1, dt);
  } else {
    switch (enemy.state) {
      case 'hover': {
        if (playerAlive && dist < 360) {
          enemy.facing = dx >= 0 ? 1 : -1;

          const desiredDist = 175;
          const targetVx =
            Math.abs(dx) < 110
              ? -enemy.facing * speed * 0.95
              : Math.abs(dx) > 225
                ? enemy.facing * speed * 0.85
                : Math.abs(dx) < desiredDist - 20
                  ? -enemy.facing * speed * 0.35
                  : 0;

          const desiredY = playerCenter.y - 46 + Math.sin(enemy.animTime * 3.2) * 14;
          const dyToTarget = desiredY - center.y;
          const targetVy = Math.max(-speed, Math.min(speed, dyToTarget * 2.2));

          enemy.vx = moveToward(enemy.vx, targetVx, 240 * dt);
          enemy.vy = moveToward(enemy.vy, targetVy, 240 * dt);

          if (
            dist < 320 &&
            enemy.attackCooldown <= 0 &&
            hasLineOfSight(room, center.x, center.y, playerCenter.x, playerCenter.y)
          ) {
            // v8.0 Probabilistic unparryable roll (32%, first shot guaranteed normal, max 2 consecutive)
            const isChargedHeavy = ctx.rollUnparryableShot(
              enemy,
              UNPARRYABLE_CONFIG.sniperDroneChance,
              true,
            );
            enemy.nextShotUnparryable = isChargedHeavy;
            const baseAimSec = isChargedHeavy ? 0.78 : stats.aimLockMs / 1000;
            const dur = ctx.computeTelegraphDuration(
              enemy,
              baseAimSec,
              TELEGRAPH_FLOORS.STANDARD_SEC,
              true,
            );
            enemy.state = 'aim';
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
            enemy.telegraphUnparryable = isChargedHeavy;

            const beamId = `sniper_beam_${++ctx.beamSeq}`;
            enemy.beamId = beamId;
            const endPt = ctx.castAimLine(room, center, enemy.aimTarget);
            ctx.laserBeams.push({
              id: beamId,
              x1: center.x,
              y1: center.y,
              x2: endPt.x,
              y2: endPt.y,
              thickness: isChargedHeavy ? 3 : 2,
              phase: 'telegraph',
              progress: 0,
              damage: 0,
              color: isChargedHeavy
                ? BOSS_CHIMERA_CANISTER_CONFIG.BIOCORE_ACCENT
                : PALETTE.NEON_MAGENTA,
            });

            ctx.bus.emit('enemy:telegraph', {
              enemyId: enemy.id,
              enemyType: enemy.type,
              x: center.x,
              y: center.y,
              kind: 'aim_line',
            });
            if (isChargedHeavy) {
              ctx.emitUnparryableAlert(enemy, center.x, center.y);
            }
            ctx.bus.emit('audio:laser_fire', {
              isBoss: false,
              x: center.x,
              y: center.y,
              phase: 'telegraph',
            });
          }
        } else {
          enemy.vx = moveToward(enemy.vx, Math.cos(enemy.animTime * 1.1) * 28, 120 * dt);
          enemy.vy = moveToward(enemy.vy, Math.sin(enemy.animTime * 2.2) * 20, 120 * dt);
        }
        break;
      }
      case 'aim': {
        enemy.vx = moveToward(enemy.vx, 0, 260 * dt);
        enemy.vy = moveToward(enemy.vy, Math.sin(enemy.animTime * 4) * 8, 200 * dt);
        enemy.stateTimer -= dt;
        enemy.telegraphTimer = Math.max(0, enemy.stateTimer);

        const progress =
          enemy.telegraphDuration > 0
            ? 1 - enemy.telegraphTimer / enemy.telegraphDuration
            : 1;

        if (playerAlive && progress < 0.65) {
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
            beam.progress = Math.max(0, Math.min(1, progress));
            beam.thickness = enemy.nextShotUnparryable
              ? progress > 0.7
                ? 3.8
                : 2.4
              : progress > 0.7
                ? 2.5
                : 1.5;
          }
        }

        if (enemy.stateTimer <= 0) {
          const isChargedHeavy = enemy.nextShotUnparryable;
          ctx.removeLaserBeam(enemy.beamId);
          enemy.beamId = undefined;
          ctx.clearTelegraphMeta(enemy);
          ctx.commitUnparryableShotOutcome(enemy, isChargedHeavy);

          const target = enemy.aimTarget ?? playerCenter;
          const aimDx = target.x - center.x;
          const aimDy = target.y - center.y;
          const aimLen = Math.hypot(aimDx, aimDy) || 1;
          const dirX = aimDx / aimLen;
          const dirY = aimDy / aimLen;
          const boltSpeed = isChargedHeavy ? stats.boltSpeed * 1.15 : stats.boltSpeed;

          const bolt: ProjectileEntity = {
            id: `e_bolt_${++ctx.projSeq}`,
            owner: 'enemy',
            kind: 'sniper_bolt',
            ownerId: enemy.id,
            x: center.x + dirX * 2 - (isChargedHeavy ? 8 : 6),
            y: center.y + dirY * 2 - (isChargedHeavy ? 3 : 2),
            vx: dirX * boltSpeed,
            vy: dirY * boltSpeed,
            w: isChargedHeavy ? 16 : 12,
            h: isChargedHeavy ? 6 : 4,
            damage: ctx.scaledDamage(enemy, isChargedHeavy ? stats.damage + 4 : stats.damage),
            color: isChargedHeavy
              ? BOSS_CHIMERA_CANISTER_CONFIG.BIOCORE_COLOR
              : PALETTE.NEON_MAGENTA,
            life: 1.8,
            maxLife: 1.8,
            unparryable: isChargedHeavy || undefined,
            canDeflect: !isChargedHeavy,
            hitIds: new Set<string>(),
          };
          ctx.projectileSourceEnemy.set(bolt, enemy);
          ctx.projectiles.push(bolt);

          ctx.bus.emit('audio:laser_fire', {
            isBoss: false,
            x: center.x,
            y: center.y,
            phase: 'active',
          });

          enemy.vx = -dirX * 75;
          enemy.vy = -dirY * 45;
          enemy.aimTarget = undefined;
          enemy.state = 'recover';
          enemy.stateTimer = 0.52 * enemy.cooldownMult;
          enemy.attackCooldown = 1.45 * enemy.cooldownMult;
        }
        break;
      }
      case 'recover': {
        enemy.vx = moveToward(enemy.vx, 0, 180 * dt);
        enemy.vy = moveToward(enemy.vy, Math.sin(enemy.animTime * 2.5) * 14, 150 * dt);
        enemy.stateTimer -= dt;
        if (enemy.stateTimer <= 0) {
          enemy.state = 'hover';
        }
        break;
      }
    }
  }

  ctx.resolveEnemyPhysics(enemy, dt, room, { ignoreOneWay: true });
}

/**
 * Acid Bomber (酸液投弹兵):
 * Keeps medium distance (~100-250px), retreats if crowded, telegraphs 0.42s,
 * lobs parabolic deflectable `acid_flask` that splashes into bubbling `acid_pool`!
 */

export function updateAcidBomber(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  dt: number,
  room: RoomInstance,
  playerCenter: Vec2,
  playerAlive: boolean,
): void {
  const stats = ENEMY_STATS.acid_bomber;
  const speed = stats.speed * ctx.getEffectiveSpeedMult(enemy);
  const center = getCenterOf(enemy);
  const dx = playerCenter.x - center.x;
  const dy = playerCenter.y - center.y;
  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);

  if (enemy.state === 'stunned' || enemy.state === 'hurt' || enemy.poiseBrokenTimer > 0) {
    enemy.vx = moveToward(enemy.vx, 0, (enemy.grounded ? 520 : 210) * dt);
  } else if (enemy.postStunBreatherTimer > 0) {
    enemy.vx = moveToward(enemy.vx, 0, 480 * dt);
  } else if (enemy.hitStunTimer > 0 && enemy.state !== 'telegraph') {
    enemy.vx = moveToward(enemy.vx, 0, 400 * dt);
  } else {
    switch (enemy.state) {
      case 'patrol': {
        enemy.vx = enemy.facing * speed * 0.65;
        if (enemy.grounded && ctx.isLedgeOrSpikeAhead(room, enemy, enemy.facing)) {
          enemy.facing = (-enemy.facing) as Direction;
          enemy.vx = enemy.facing * speed * 0.65;
        }
        if (playerAlive && absDx < 300 && absDy < ENEMY_AI.VERTICAL_AGGRO_RANGE) {
          enemy.state = 'chase';
        }
        break;
      }
      case 'chase': {
        if (!playerAlive || absDx > 380 || absDy > ENEMY_AI.VERTICAL_AGGRO_RANGE + 60) {
          enemy.jumpWindupTimer = 0;
          enemy.dropThroughDelayTimer = 0;
          enemy.state = 'patrol';
          break;
        }

        const dirToPlayer: Direction = dx >= 0 ? 1 : -1;
        enemy.facing = dirToPlayer;

        if (
          enemy.jumpWindupTimer <= 0 &&
          absDx <= stats.throwRange &&
          absDy < ENEMY_AI.VERTICAL_AGGRO_RANGE &&
          enemy.attackCooldown <= 0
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
          enemy.telegraphType = 'acid';
          enemy.telegraphKind = 'acid';
          enemy.telegraphDir = enemy.facing;
          enemy.telegraphTargetX = playerCenter.x;
          enemy.telegraphTargetY = ctx.findFloorYBelow(room, playerCenter.x, playerCenter.y);
          enemy.telegraphRadius = ACID_POOL_WIDTH * 0.5;
          enemy.telegraphUnparryable = false;
          enemy.vx = 0;
          ctx.bus.emit('enemy:telegraph', {
            enemyId: enemy.id,
            enemyType: enemy.type,
            x: center.x,
            y: enemy.y - 8,
            kind: 'acid',
          });
        } else if (absDx < 100 && absDy < 56 && enemy.jumpWindupTimer <= 0) {
          // Retreat if player crowds too close on same elevation
          const retreatDir = (-dirToPlayer) as Direction;
          if (enemy.grounded && ctx.isLedgeOrSpikeAhead(room, enemy, retreatDir)) {
            enemy.vx = moveToward(enemy.vx, 0, 420 * dt);
          } else {
            enemy.vx = retreatDir * speed * 0.95;
          }
        } else if (absDx > 220 || absDy > 40) {
          if (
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
          }
        } else {
          enemy.vx = moveToward(enemy.vx, 0, 420 * dt);
        }
        break;
      }
      case 'telegraph': {
        enemy.vx = moveToward(enemy.vx, 0, 480 * dt);
        if (playerAlive) {
          enemy.facing = dx >= 0 ? 1 : -1;
        }
        enemy.stateTimer -= dt;
        enemy.telegraphTimer = Math.max(0, enemy.stateTimer);
        if (enemy.stateTimer <= 0) {
          ctx.clearTelegraphMeta(enemy);
          enemy.state = 'throw';
          enemy.stateTimer = 0.24;

          // Compute parabolic launch velocity targeting player's feet/center (low-arc slam at point-blank)
          const isPointBlank = absDx < 36;
          const launchX = isPointBlank
            ? center.x + enemy.facing * 2
            : center.x + enemy.facing * 6;
          const launchY = enemy.y + 6;
          const targetX = playerCenter.x;
          const targetY = playerCenter.y + 8;
          const distX = targetX - launchX;
          const distY = targetY - launchY;
          const flightT = isPointBlank
            ? clamp(0.18 + (absDx / 36) * 0.06, 0.18, 0.24)
            : clamp(Math.abs(distX) / 215, 0.36, 0.85);
          const launchVx = clamp(distX / flightT, -265, 265);
          const launchVy = isPointBlank
            ? clamp(
                (distY - 0.5 * ACID_FLASK_GRAVITY * flightT * flightT) / flightT,
                -130,
                95,
              )
            : clamp(
                (distY - 0.5 * ACID_FLASK_GRAVITY * flightT * flightT) / flightT,
                -460,
                -170,
              );

          const flask: ProjectileEntity = {
            id: `acid_flask_${++ctx.projSeq}`,
            owner: 'enemy',
            kind: 'acid_flask',
            x: launchX - 5,
            y: launchY - 5,
            vx: launchVx,
            vy: launchVy,
            w: 10,
            h: 10,
            damage: ctx.scaledDamage(enemy, stats.damage),
            color: PALETTE.ACID_GREEN,
            gravity: ACID_FLASK_GRAVITY,
            life: 2.4,
            maxLife: 2.4,
            hitIds: new Set<string>(),
          };
          ctx.projectileSourceEnemy.set(flask, enemy);
          ctx.projectiles.push(flask);

          ctx.bus.emit('enemy:attack_sfx', {
            enemyType: enemy.type,
            kind: 'acid_throw',
            x: launchX,
            y: launchY,
          });
          enemy.squash.impulse(0.86, 1.18);
          enemy.attackCooldown = 1.65 * enemy.cooldownMult;
        }
        break;
      }
      case 'throw': {
        enemy.vx = moveToward(enemy.vx, 0, 480 * dt);
        enemy.stateTimer -= dt;
        if (enemy.stateTimer <= 0) {
          enemy.state = 'recover';
          enemy.stateTimer = 0.36 * enemy.cooldownMult;
        }
        break;
      }
      case 'recover': {
        enemy.vx = moveToward(enemy.vx, 0, 480 * dt);
        enemy.stateTimer -= dt;
        if (enemy.stateTimer <= 0) {
          enemy.state =
            playerAlive && absDx < 340 && absDy <= ENEMY_AI.VERTICAL_AGGRO_RANGE + 40
              ? 'chase'
              : 'patrol';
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
