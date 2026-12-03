import { aabbOverlap } from '../../combat/Physics';
import {
  ENEMY_AI,
  ENEMY_STATS,
  TELEGRAPH_FLOORS,
} from '../../core/Config';
import type {
  AABB,
  Direction,
  RoomInstance,
  Vec2,
} from '../../types/game';
import type { Player } from '../Player';
import {
  VOLTAIC_ROLLER_ROLL_DURATION_SEC,
  getCenterOf,
  moveToward,
  type EnemyRuntime,
  type EnemyContext,
} from './EnemyRuntimeTypes';

// ==========================================================================
// Enemy AI Implementations (NO Passive Contact Damage for Normal Enemies!)
// ==========================================================================


export function updateScrapStalker(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  dt: number,
  room: RoomInstance,
  player: Player,
  playerBounds: AABB,
  playerCenter: Vec2,
  playerAlive: boolean,
): void {
  const stats = ENEMY_STATS.scrap_stalker;
  const speed = stats.speed * ctx.getEffectiveSpeedMult(enemy);
  const center = getCenterOf(enemy);
  const dx = playerCenter.x - center.x;
  const dy = playerCenter.y - center.y;
  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);

  if (enemy.state === 'stunned' || enemy.state === 'hurt' || enemy.poiseBrokenTimer > 0) {
    enemy.vx = moveToward(enemy.vx, 0, (enemy.grounded ? 520 : 210) * dt);
  } else if (
    enemy.state === 'anti_air_telegraph' ||
    enemy.state === 'anti_air_strike'
  ) {
    ctx.updateAntiAirStates(enemy, dt, player, playerBounds, playerCenter, playerAlive);
  } else if (enemy.postStunBreatherTimer > 0 && enemy.state !== 'lunge') {
    enemy.vx = moveToward(enemy.vx, 0, 480 * dt);
  } else if (
    enemy.hitStunTimer > 0 &&
    enemy.antiAirOverloadTimer <= 0 &&
    enemy.state !== 'lunge' &&
    enemy.state !== 'telegraph'
  ) {
    enemy.vx = moveToward(enemy.vx, 0, 400 * dt);
  } else {
    switch (enemy.state) {
      case 'patrol': {
        enemy.vx = enemy.facing * speed * 0.7;
        if (enemy.grounded && ctx.isLedgeOrSpikeAhead(room, enemy, enemy.facing)) {
          enemy.facing = (-enemy.facing) as Direction;
          enemy.vx = enemy.facing * speed * 0.7;
        }
        if (playerAlive && absDx < 260 && absDy < ENEMY_AI.VERTICAL_AGGRO_RANGE) {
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

        if (ctx.tryTriggerAntiAir(enemy, playerCenter, playerAlive)) {
          break;
        }

        if (
          enemy.jumpWindupTimer <= 0 &&
          absDx < 96 &&
          absDy < 44 &&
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
          enemy.telegraphType = 'exclaim';
          enemy.telegraphKind = 'charge';
          enemy.telegraphUnparryable = false;
          const lungeMult = Math.min(1.25, enemy.speedMult);
          const lungeDisp = ctx.computeDeceleratedDisplacement(
            stats.lungeSpeed * lungeMult,
            stats.lungeSpeed * 0.65 * lungeMult,
            220,
            0.28,
          );
          ctx.applyHorizontalLungeTelegraph(enemy, room, enemy.facing, lungeDisp, 8);
          enemy.vx = 0;
          ctx.bus.emit('enemy:telegraph', {
            enemyId: enemy.id,
            enemyType: enemy.type,
            x: center.x,
            y: enemy.y - 6,
            kind: 'exclaim',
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
        }
        break;
      }
      case 'telegraph': {
        enemy.vx = 0;
        enemy.stateTimer -= dt;
        enemy.telegraphTimer = Math.max(0, enemy.stateTimer);
        const lungeMult = Math.min(1.25, enemy.speedMult);
        const lungeDisp = ctx.computeDeceleratedDisplacement(
          stats.lungeSpeed * lungeMult,
          stats.lungeSpeed * 0.65 * lungeMult,
          220,
          0.28,
        );
        ctx.applyHorizontalLungeTelegraph(enemy, room, enemy.facing, lungeDisp, 8);
        if (enemy.stateTimer <= 0) {
          enemy.state = 'lunge';
          enemy.stateTimer = 0.28;
          ctx.clearTelegraphMeta(enemy);
          const isOverlapLunge = absDx < 20 && absDy < 44;
          const lungeMult = Math.min(1.25, enemy.speedMult);
          enemy.vx =
            enemy.facing *
            stats.lungeSpeed *
            lungeMult *
            (isOverlapLunge ? 0.38 : 1);
          if (enemy.grounded) {
            enemy.vy = isOverlapLunge ? -32 : -95;
          }
          ctx.bus.emit('enemy:attack_sfx', {
            enemyType: enemy.type,
            kind: 'stalker_lunge',
            x: center.x,
            y: center.y,
          });
        }
        break;
      }
      case 'lunge': {
        enemy.stateTimer -= dt;
        enemy.vx = moveToward(
          enemy.vx,
          enemy.facing * stats.lungeSpeed * 0.65 * Math.min(1.25, enemy.speedMult),
          220 * dt,
        );

        // ONLY active lunge hitbox damages the player (rear edge covers full enemy torso + 4px)
        if (playerAlive) {
          const attackRect: AABB = {
            x: enemy.facing > 0 ? enemy.x - 4 : enemy.x - 10,
            y: enemy.y + 2,
            w: enemy.w + 14,
            h: enemy.h - 4,
          };
          if (aabbOverlap(attackRect, playerBounds)) {
            ctx.applyPlayerHit(
              enemy,
              player,
              ctx.scaledDamage(enemy, stats.damage),
              enemy.facing,
            );
          }
        }

        if (enemy.stateTimer <= 0) {
          enemy.state = 'recover';
          enemy.stateTimer = 0.45 * enemy.cooldownMult;
          enemy.attackCooldown = 0.72 * enemy.cooldownMult;
        }
        break;
      }
      case 'recover': {
        enemy.vx = moveToward(enemy.vx, 0, 500 * dt);
        enemy.stateTimer -= dt;
        if (enemy.stateTimer <= 0) {
          enemy.state =
            playerAlive && absDx < 320 && absDy <= ENEMY_AI.VERTICAL_AGGRO_RANGE + 40
              ? 'chase'
              : 'patrol';
        }
        break;
      }
    }
  }

  const move = ctx.stepGroundedEnemyPhysics(enemy, dt, room, false);

  if (move.hitWallLeft || move.hitWallRight) {
    if (enemy.state === 'patrol') {
      enemy.facing = move.hitWallRight ? -1 : 1;
    } else if (enemy.state === 'lunge') {
      enemy.state = 'recover';
      enemy.stateTimer = 0.4 * enemy.cooldownMult;
      enemy.attackCooldown = 0.7 * enemy.cooldownMult;
    }
  }
}

export function updateRiotEnforcer(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  dt: number,
  room: RoomInstance,
  player: Player,
  playerBounds: AABB,
  playerCenter: Vec2,
  playerAlive: boolean,
): void {
  const stats = ENEMY_STATS.riot_enforcer;
  const speed = stats.speed * ctx.getEffectiveSpeedMult(enemy);
  const center = getCenterOf(enemy);
  const dx = playerCenter.x - center.x;
  const dy = playerCenter.y - center.y;
  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);

  if (enemy.shieldBrokenTimer > 0) {
    enemy.shieldBrokenTimer = Math.max(0, enemy.shieldBrokenTimer - dt);
  }

  if (enemy.state === 'stunned' || enemy.poiseBrokenTimer > 0) {
    enemy.vx = moveToward(enemy.vx, 0, (enemy.grounded ? 480 : 220) * dt);
    enemy.stateTimer = Math.max(0, enemy.stateTimer - dt);
    if (enemy.stateTimer <= 0 && enemy.shieldBrokenTimer <= 0 && enemy.poiseBrokenTimer <= 0) {
      ctx.triggerPoiseWakeup(enemy, room, playerCenter, playerAlive);
    }
  } else if (enemy.state === 'hurt') {
    enemy.vx = moveToward(enemy.vx, 0, (enemy.grounded ? 500 : 220) * dt);
  } else if (
    enemy.state === 'anti_air_telegraph' ||
    enemy.state === 'anti_air_strike'
  ) {
    ctx.updateAntiAirStates(enemy, dt, player, playerBounds, playerCenter, playerAlive);
  } else if (enemy.postStunBreatherTimer > 0 && enemy.state !== 'bash') {
    enemy.vx = moveToward(enemy.vx, 0, 460 * dt);
  } else if (
    enemy.hitStunTimer > 0 &&
    enemy.antiAirOverloadTimer <= 0 &&
    enemy.state !== 'bash' &&
    enemy.state !== 'telegraph_bash'
  ) {
    enemy.vx = moveToward(enemy.vx, 0, 380 * dt);
  } else {
    switch (enemy.state) {
      case 'patrol': {
        enemy.vx = enemy.facing * speed * 0.65;
        if (enemy.grounded && ctx.isLedgeOrSpikeAhead(room, enemy, enemy.facing)) {
          enemy.facing = (-enemy.facing) as Direction;
        }
        if (playerAlive && absDx < 260 && absDy < ENEMY_AI.VERTICAL_AGGRO_RANGE) {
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
          enemy.turnDelayTimer = 0.28;
        }

        if (
          enemy.jumpWindupTimer <= 0 &&
          enemy.attackCooldown <= 0 &&
          (overlapOrPointBlank ||
            (absDx < 56 && absDy < 40 && desiredFacing === enemy.facing))
        ) {
          const dur = ctx.computeTelegraphDuration(
            enemy,
            stats.telegraphMs / 1000,
            TELEGRAPH_FLOORS.STANDARD_SEC,
            true,
          );
          enemy.state = 'telegraph_bash';
          enemy.stateTimer = dur;
          enemy.telegraphTimer = dur;
          enemy.telegraphDuration = dur;
          enemy.telegraphType = 'exclaim';
          enemy.telegraphKind = 'charge';
          enemy.telegraphUnparryable = false;
          const bashDisp = ctx.computeDeceleratedDisplacement(
            185 * Math.min(1.22, enemy.speedMult),
            120,
            200,
            0.24,
          );
          ctx.applyHorizontalLungeTelegraph(enemy, room, enemy.facing, bashDisp, 14);
          enemy.vx = 0;
          ctx.bus.emit('enemy:telegraph', {
            enemyId: enemy.id,
            enemyType: enemy.type,
            x: center.x,
            y: enemy.y - 8,
            kind: 'exclaim',
          });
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
      case 'telegraph_bash': {
        enemy.vx = 0;
        enemy.stateTimer -= dt;
        enemy.telegraphTimer = Math.max(0, enemy.stateTimer);
        const bashDisp = ctx.computeDeceleratedDisplacement(
          185 * Math.min(1.22, enemy.speedMult),
          120,
          200,
          0.24,
        );
        ctx.applyHorizontalLungeTelegraph(enemy, room, enemy.facing, bashDisp, 14);
        if (enemy.stateTimer <= 0) {
          enemy.state = 'bash';
          enemy.stateTimer = 0.24;
          ctx.clearTelegraphMeta(enemy);
          enemy.vx = enemy.facing * 185 * Math.min(1.22, enemy.speedMult);
          ctx.bus.emit('enemy:attack_sfx', {
            enemyType: enemy.type,
            kind: 'riot_bash',
            x: center.x,
            y: center.y,
          });
        }
        break;
      }
      case 'bash': {
        enemy.stateTimer -= dt;
        enemy.vx = moveToward(enemy.vx, enemy.facing * 120, 200 * dt);

        // ONLY active bash hitbox damages player (rear edge covers full enemy torso + 4px)
        if (playerAlive) {
          const bashRect: AABB = {
            x: enemy.facing > 0 ? enemy.x - 4 : enemy.x - 14,
            y: enemy.y + 2,
            w: enemy.w + 18,
            h: enemy.h - 4,
          };
          if (aabbOverlap(bashRect, playerBounds)) {
            ctx.applyPlayerHit(
              enemy,
              player,
              ctx.scaledDamage(enemy, stats.damage),
              enemy.facing,
            );
          }
        }

        if (enemy.stateTimer <= 0) {
          enemy.state = 'recover';
          enemy.stateTimer = 0.55 * enemy.cooldownMult;
          enemy.attackCooldown = 1.25 * enemy.cooldownMult;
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

  if (move.hitWallLeft || move.hitWallRight) {
    if (enemy.state === 'patrol') {
      enemy.facing = move.hitWallRight ? -1 : 1;
    } else if (enemy.state === 'bash') {
      enemy.state = 'recover';
      enemy.stateTimer = 0.45 * enemy.cooldownMult;
    }
  }
}

/**
 * Voltaic Roller (电弧滚球机):
 * Patrols ground -> curls & charges 0.48s -> blasts forward at 295 px/s ->
 * bounces ONCE off a wall -> on 2nd wall impact or duration end flips into
 * exposed-core `'stunned'` state for 1.6s (takes 1.5x crit!).
 */

export function updateVoltaicRoller(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  dt: number,
  room: RoomInstance,
  player: Player,
  playerBounds: AABB,
  playerCenter: Vec2,
  playerAlive: boolean,
): void {
  const stats = ENEMY_STATS.voltaic_roller;
  const effMult = ctx.getEffectiveSpeedMult(enemy);
  const speed = stats.speed * effMult;
  const rollSpeed = stats.rollSpeed * Math.min(1.28, effMult);
  const center = getCenterOf(enemy);
  const dx = playerCenter.x - center.x;
  const dy = playerCenter.y - center.y;
  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);

  if (enemy.state === 'stunned' || enemy.poiseBrokenTimer > 0) {
    enemy.vx = moveToward(enemy.vx, 0, (enemy.grounded ? 440 : 180) * dt);
    enemy.stateTimer = Math.max(0, enemy.stateTimer - dt);
    if (enemy.stateTimer <= 0 && enemy.poiseBrokenTimer <= 0) {
      enemy.rollerExposed = false;
      ctx.triggerPoiseWakeup(enemy, room, playerCenter, playerAlive);
    }
  } else if (enemy.state === 'hurt') {
    enemy.vx = moveToward(enemy.vx, 0, (enemy.grounded ? 500 : 210) * dt);
  } else if (
    enemy.state === 'anti_air_telegraph' ||
    enemy.state === 'anti_air_strike'
  ) {
    ctx.updateAntiAirStates(enemy, dt, player, playerBounds, playerCenter, playerAlive);
  } else if (enemy.postStunBreatherTimer > 0 && enemy.state !== 'roll') {
    enemy.vx = moveToward(enemy.vx, 0, 480 * dt);
  } else if (
    enemy.hitStunTimer > 0 &&
    enemy.antiAirOverloadTimer <= 0 &&
    enemy.state !== 'charge' &&
    enemy.state !== 'roll'
  ) {
    enemy.vx = moveToward(enemy.vx, 0, 380 * dt);
  } else {
    switch (enemy.state) {
      case 'patrol': {
        enemy.vx = enemy.facing * speed;
        if (enemy.grounded && ctx.isLedgeOrSpikeAhead(room, enemy, enemy.facing)) {
          enemy.facing = (-enemy.facing) as Direction;
          enemy.vx = enemy.facing * speed;
        }
        if (playerAlive && absDx < 270 && absDy < ENEMY_AI.VERTICAL_AGGRO_RANGE) {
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

        if (ctx.tryTriggerAntiAir(enemy, playerCenter, playerAlive)) {
          break;
        }

        if (
          enemy.jumpWindupTimer <= 0 &&
          absDx < 245 &&
          absDy < 56 &&
          enemy.attackCooldown <= 0
        ) {
          const dur = ctx.computeTelegraphDuration(
            enemy,
            stats.telegraphMs / 1000,
            TELEGRAPH_FLOORS.STANDARD_SEC,
            true,
          );
          enemy.state = 'charge';
          enemy.stateTimer = dur;
          enemy.rollerBouncesLeft = 1;
          enemy.telegraphTimer = dur;
          enemy.telegraphDuration = dur;
          enemy.telegraphType = 'roll';
          enemy.telegraphKind = 'roll';
          enemy.telegraphUnparryable = false;
          ctx.applyVoltaicRollerChargeTelegraph(enemy, room, rollSpeed);
          enemy.vx = 0;
          ctx.bus.emit('enemy:telegraph', {
            enemyId: enemy.id,
            enemyType: enemy.type,
            x: center.x,
            y: enemy.y - 8,
            kind: 'roll',
          });
          ctx.bus.emit('enemy:attack_sfx', {
            enemyType: enemy.type,
            kind: 'roller_charge',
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
            true,
            playerCenter,
          )
        ) {
          enemy.vx = dirToPlayer * speed;
        }
        break;
      }
      case 'charge': {
        enemy.vx = moveToward(enemy.vx, 0, 560 * dt);
        enemy.stateTimer -= dt;
        enemy.telegraphTimer = Math.max(0, enemy.stateTimer);
        ctx.applyVoltaicRollerChargeTelegraph(enemy, room, rollSpeed);
        if (enemy.stateTimer <= 0) {
          ctx.clearTelegraphMeta(enemy);
          enemy.state = 'roll';
          enemy.stateTimer = VOLTAIC_ROLLER_ROLL_DURATION_SEC;
          enemy.rollerBouncesLeft = 1;
          enemy.rollerExposed = false;
          enemy.vx = enemy.facing * rollSpeed;
          enemy.squash.impulse(1.24, 0.78);
        }
        break;
      }
      case 'roll': {
        enemy.stateTimer -= dt;
        enemy.vx = enemy.facing * rollSpeed;

        // ONLY active roll damages the player!
        if (playerAlive && aabbOverlap(enemy, playerBounds)) {
          ctx.applyPlayerHit(
            enemy,
            player,
            ctx.scaledDamage(enemy, stats.damage),
            enemy.facing,
          );
        }

        if (enemy.stateTimer <= 0) {
          flipRollerStunned(ctx, enemy, -enemy.facing * 55, -90);
        }
        break;
      }
      case 'recover': {
        enemy.vx = moveToward(enemy.vx, 0, 480 * dt);
        enemy.stateTimer -= dt;
        if (enemy.stateTimer <= 0) {
          enemy.state =
            playerAlive && absDx < 320 && absDy <= ENEMY_AI.VERTICAL_AGGRO_RANGE + 40
              ? 'chase'
              : 'patrol';
        }
        break;
      }
    }
  }

  const move = ctx.stepGroundedEnemyPhysics(enemy, dt, room, true);

  if (move.hitWallLeft || move.hitWallRight) {
    if (enemy.state === 'patrol') {
      enemy.facing = move.hitWallRight ? -1 : 1;
    } else if (enemy.state === 'roll') {
      const bounceDir: Direction = move.hitWallRight ? -1 : 1;
      ctx.bus.emit('enemy:attack_sfx', {
        enemyType: enemy.type,
        kind: 'roller_bounce',
        x: enemy.x + enemy.w * 0.5,
        y: enemy.y + enemy.h * 0.5,
      });
      if (enemy.rollerBouncesLeft > 0) {
        enemy.rollerBouncesLeft -= 1;
        enemy.facing = bounceDir;
        enemy.vx = enemy.facing * rollSpeed;
        enemy.squash.impulse(0.74, 1.3);
        ctx.bus.emit('camera:shake', {
          intensity: 3.5,
          durationMs: 110,
          dirX: -bounceDir,
        });
      } else {
        // Second wall impact flips open exposing the bright amber core!
        flipRollerStunned(ctx, enemy, bounceDir * 95, -145);
        ctx.bus.emit('camera:shake', {
          intensity: 4.5,
          durationMs: 140,
          dirX: -bounceDir,
        });
      }
    }
  }
}

export function flipRollerStunned(ctx: EnemyContext, enemy: EnemyRuntime, recoilVx: number, recoilVy: number): void {
  const stunSec = ENEMY_STATS.voltaic_roller.stunExposedSec;
  enemy.state = 'stunned';
  enemy.rollerExposed = true;
  enemy.stateTimer = stunSec;
  enemy.poiseBrokenTimer = Math.max(enemy.poiseBrokenTimer, stunSec);
  ctx.clearEnemyTelegraph(enemy);
  enemy.vx = recoilVx;
  enemy.vy = recoilVy;
  enemy.squash.impulse(1.26, 0.72);
}
