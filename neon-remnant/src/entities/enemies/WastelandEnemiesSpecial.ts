import { aabbOverlap } from '../../combat/Physics';
import {
  ENEMY_AI,
  ENEMY_STATS,
  PALETTE,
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
  AEGIS_SHIELD_DURATION_SEC,
  AEGIS_MAX_TARGETS,
  getCenterOf,
  moveToward,
  clamp,
  type EnemyRuntime,
  type EnemyContext,
} from './EnemyRuntimeTypes';

/**
 * Phase Assassin (幽影刺客):
 * Fast cyber-ninja; within 235px telegraphs teleport, glitches (`phaseAlpha = 0.25`),
 * blinks to a safe non-solid spot ~38px BEHIND player's facing, reappears with a 0.36s
 * interruptible crimson backhand telegraph, then executes a fast wide reverse-grip slash!
 */

export function updatePhaseAssassin(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  dt: number,
  room: RoomInstance,
  player: Player,
  playerBounds: AABB,
  playerCenter: Vec2,
  getPlayerFacing: () => Direction,
  playerAlive: boolean,
): void {
  const stats = ENEMY_STATS.phase_assassin;
  const speed = stats.speed * ctx.getEffectiveSpeedMult(enemy);
  const center = getCenterOf(enemy);
  const dx = playerCenter.x - center.x;
  const dy = playerCenter.y - center.y;
  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);

  if (enemy.state === 'stunned' || enemy.state === 'hurt' || enemy.poiseBrokenTimer > 0) {
    enemy.phaseAlpha = 1;
    enemy.vx = moveToward(enemy.vx, 0, (enemy.grounded ? 540 : 220) * dt);
  } else if (
    enemy.state === 'anti_air_telegraph' ||
    enemy.state === 'anti_air_strike'
  ) {
    enemy.phaseAlpha = 1;
    ctx.updateAntiAirStates(enemy, dt, player, playerBounds, playerCenter, playerAlive);
  } else if (enemy.postStunBreatherTimer > 0 && enemy.state !== 'slash') {
    enemy.phaseAlpha = 1;
    enemy.vx = moveToward(enemy.vx, 0, 500 * dt);
  } else if (
    enemy.hitStunTimer > 0 &&
    enemy.antiAirOverloadTimer <= 0 &&
    enemy.state !== 'slash' &&
    enemy.state !== 'telegraph' &&
    enemy.state !== 'blink_telegraph' &&
    enemy.state !== 'blink'
  ) {
    enemy.phaseAlpha = 1;
    enemy.vx = moveToward(enemy.vx, 0, 420 * dt);
  } else {
    switch (enemy.state) {
      case 'patrol': {
        enemy.phaseAlpha = 1;
        enemy.vx = enemy.facing * speed * 0.65;
        if (enemy.grounded && ctx.isLedgeOrSpikeAhead(room, enemy, enemy.facing)) {
          enemy.facing = (-enemy.facing) as Direction;
          enemy.vx = enemy.facing * speed * 0.65;
        }
        if (playerAlive && absDx < 290 && absDy < ENEMY_AI.VERTICAL_AGGRO_RANGE) {
          enemy.state = 'chase';
        }
        break;
      }
      case 'chase': {
        enemy.phaseAlpha = 1;
        if (!playerAlive || absDx > 380 || absDy > ENEMY_AI.VERTICAL_AGGRO_RANGE + 60) {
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
          absDx <= stats.blinkRange &&
          absDy < ENEMY_AI.VERTICAL_AGGRO_RANGE &&
          enemy.attackCooldown <= 0
        ) {
          const blinkPrepDur = Math.max(0.22, 0.24 * enemy.telegraphMult);
          enemy.state = 'blink_telegraph';
          enemy.stateTimer = blinkPrepDur;
          enemy.telegraphTimer = blinkPrepDur;
          enemy.telegraphDuration = blinkPrepDur;
          enemy.telegraphType = 'teleport';
          enemy.telegraphKind = 'teleport';
          enemy.phaseAlpha = 0.65;
          enemy.vx = 0;
          ctx.bus.emit('enemy:telegraph', {
            enemyId: enemy.id,
            enemyType: enemy.type,
            x: center.x,
            y: enemy.y - 8,
            kind: 'teleport',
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
      case 'blink_telegraph': {
        enemy.vx = 0;
        enemy.stateTimer -= dt;
        enemy.telegraphTimer = Math.max(0, enemy.stateTimer);
        const p = enemy.telegraphDuration > 0 ? 1 - enemy.telegraphTimer / enemy.telegraphDuration : 1;
        enemy.phaseAlpha = clamp(0.75 - p * 0.5, 0.25, 1);
        if (enemy.stateTimer <= 0) {
          // v7.0 Lock & expose blinkTargetX/Y immediately at disappearance for ghost beacon + rift line!
          const dest = playerAlive
            ? findSafeAssassinBlinkPos(
    ctx,
                room,
                enemy,
                playerBounds,
                playerCenter,
                getPlayerFacing(),
              )
            : { x: enemy.x, y: enemy.y };
          enemy.blinkTargetX = dest.x + enemy.w * 0.5;
          enemy.blinkTargetY = dest.y + enemy.h * 0.5;
          enemy.state = 'blink';
          enemy.stateTimer = 0.22;
          enemy.telegraphTimer = 0.22;
          enemy.telegraphDuration = 0.22;
          enemy.telegraphType = 'blink_ambush';
          enemy.telegraphKind = 'blink_ambush';
          enemy.telegraphTargetX = enemy.blinkTargetX;
          enemy.telegraphTargetY = enemy.blinkTargetY;
          enemy.phaseAlpha = 0.25;
          enemy.vx = 0;
          enemy.vy = 0;
          ctx.bus.emit('enemy:attack_sfx', {
            enemyType: enemy.type,
            kind: 'assassin_blink',
            x: center.x,
            y: center.y,
          });
        }
        break;
      }
      case 'blink': {
        enemy.vx = 0;
        enemy.vy = 0;
        enemy.phaseAlpha = 0.25;
        enemy.stateTimer -= dt;
        enemy.telegraphTimer = Math.max(0, enemy.stateTimer);
        if (enemy.stateTimer <= 0) {
          if (enemy.blinkTargetX !== undefined && enemy.blinkTargetY !== undefined) {
            const tx = enemy.blinkTargetX - enemy.w * 0.5;
            const ty = enemy.blinkTargetY - enemy.h * 0.5;
            if (ctx.isSafeTeleportRect(room, tx, ty, enemy.w, enemy.h)) {
              enemy.x = tx;
              enemy.y = ty;
            }
          } else if (playerAlive) {
            const dest = findSafeAssassinBlinkPos(
    ctx,
              room,
              enemy,
              playerBounds,
              playerCenter,
              getPlayerFacing(),
            );
            enemy.x = dest.x;
            enemy.y = dest.y;
          }
          enemy.blinkTargetX = undefined;
          enemy.blinkTargetY = undefined;
          const newCenter = getCenterOf(enemy);
          enemy.facing = playerCenter.x >= newCenter.x ? 1 : -1;
          enemy.phaseAlpha = 1;
          enemy.vx = 0;
          enemy.vy = 0;
          // v7.0 Enforce blink ambush slash telegraph floor (>= 0.36s)!
          const slashDur = ctx.computeTelegraphDuration(
            enemy,
            stats.telegraphMs / 1000,
            TELEGRAPH_FLOORS.BLINK_AMBUSH_SEC,
            true,
          );
          enemy.state = 'telegraph';
          enemy.stateTimer = slashDur;
          enemy.telegraphTimer = slashDur;
          enemy.telegraphDuration = slashDur;
          enemy.telegraphType = 'exclaim';
          enemy.telegraphKind = 'charge';
          enemy.telegraphUnparryable = false;
          const slashDisp = ctx.computeDeceleratedDisplacement(
            265 * Math.min(1.2, enemy.speedMult),
            95,
            520,
            0.18,
          );
          ctx.applyHorizontalLungeTelegraph(enemy, room, enemy.facing, slashDisp, 24);
          enemy.squash.impulse(0.82, 1.24);
          ctx.bus.emit('enemy:attack_sfx', {
            enemyType: enemy.type,
            kind: 'assassin_blink',
            x: newCenter.x,
            y: newCenter.y,
          });
          ctx.bus.emit('enemy:telegraph', {
            enemyId: enemy.id,
            enemyType: enemy.type,
            x: newCenter.x,
            y: enemy.y - 8,
            kind: 'exclaim',
          });
        }
        break;
      }
      case 'telegraph': {
        enemy.phaseAlpha = 1;
        enemy.vx = moveToward(enemy.vx, 0, 560 * dt);
        enemy.stateTimer -= dt;
        enemy.telegraphTimer = Math.max(0, enemy.stateTimer);
        const slashDisp = ctx.computeDeceleratedDisplacement(
          265 * Math.min(1.2, enemy.speedMult),
          95,
          520,
          0.18,
        );
        ctx.applyHorizontalLungeTelegraph(enemy, room, enemy.facing, slashDisp, 24);
        if (enemy.stateTimer <= 0) {
          ctx.clearTelegraphMeta(enemy);
          enemy.state = 'slash';
          enemy.stateTimer = 0.18;
          enemy.assassinSlashHit = false;
          enemy.vx = enemy.facing * 265 * Math.min(1.2, enemy.speedMult);
          ctx.bus.emit('enemy:attack_sfx', {
            enemyType: enemy.type,
            kind: 'assassin_slash',
            x: center.x,
            y: center.y,
          });
          enemy.squash.impulse(1.26, 0.8);
        }
        break;
      }
      case 'slash': {
        enemy.phaseAlpha = 1;
        enemy.stateTimer -= dt;
        enemy.vx = moveToward(enemy.vx, enemy.facing * 95, 520 * dt);

        // ONLY active reverse-grip slash hitbox damages player!
        if (playerAlive && !enemy.assassinSlashHit) {
          const slashRect: AABB = {
            x: enemy.facing > 0 ? enemy.x - 4 : enemy.x - 24,
            y: enemy.y - 2,
            w: enemy.w + 28,
            h: enemy.h + 4,
          };
          if (aabbOverlap(slashRect, playerBounds)) {
            if (
              ctx.applyPlayerHit(
                enemy,
                player,
                ctx.scaledDamage(enemy, stats.damage),
                enemy.facing,
              )
            ) {
              enemy.assassinSlashHit = true;
            }
          }
        }

        if (enemy.stateTimer <= 0) {
          enemy.state = 'recover';
          enemy.stateTimer = 0.42 * enemy.cooldownMult;
          enemy.attackCooldown = 1.85 * enemy.cooldownMult;
        }
        break;
      }
      case 'recover': {
        enemy.phaseAlpha = 1;
        enemy.vx = moveToward(enemy.vx, 0, 520 * dt);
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

  if (enemy.state !== 'blink') {
    const move = ctx.stepGroundedEnemyPhysics(enemy, dt, room, false);

    if ((move.hitWallLeft || move.hitWallRight) && enemy.state === 'patrol') {
      enemy.facing = move.hitWallRight ? -1 : 1;
    }
  }
}

export function findSafeAssassinBlinkPos(
  ctx: EnemyContext,
  room: RoomInstance,
  enemy: EnemyRuntime,
  playerBounds: AABB,
  playerCenter: Vec2,
  playerFacing: Direction,
): Vec2 {
  const feetY = playerBounds.y + playerBounds.h;
  const candidateOffsets = [
    -playerFacing * 38,
    -playerFacing * 28,
    -playerFacing * 48,
    playerFacing * 38,
    playerFacing * 28,
  ];

  for (const ox of candidateOffsets) {
    const tx = playerCenter.x + ox - enemy.w * 0.5;
    const ty = feetY - enemy.h;
    if (ctx.isSafeTeleportRect(room, tx, ty, enemy.w, enemy.h)) {
      return { x: tx, y: ty };
    }
    // Also try slightly higher in case of sloped step or ceiling lip
    if (ctx.isSafeTeleportRect(room, tx, ty - 8, enemy.w, enemy.h)) {
      return { x: tx, y: ty - 8 };
    }
  }

  return { x: enemy.x, y: enemy.y };
}

/**
 * Aegis Pylon (磁盾矩阵塔):
 * Hovers gracefully in midair (immune to gravity, drifts away if crowded).
 * Every 3.2s pulses to grant Aegis Shield (72% non-breaker reduction) to up to 3 allies
 * within 215px, maintaining live tether coordinates. Destroying it strips shields immediately!
 */

export function updateAegisPylon(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  dt: number,
  room: RoomInstance,
  playerCenter: Vec2,
  playerAlive: boolean,
): void {
  const stats = ENEMY_STATS.aegis_pylon;
  const speed = stats.speed * enemy.speedMult;
  const center = getCenterOf(enemy);
  const dx = playerCenter.x - center.x;
  const dy = playerCenter.y - center.y;
  const dist = Math.hypot(dx, dy);

  // Refresh live tether lines to currently linked living allies
  const liveTethers: Vec2[] = [];
  for (const allyId of Array.from(enemy.pylonLinkedIds)) {
    const ally = ctx.enemies.find((e) => e.id === allyId);
    if (!ally || ally.dead || ally.state === 'volatile_countdown' || !ally.aegisShielded) {
      enemy.pylonLinkedIds.delete(allyId);
      continue;
    }
    liveTethers.push(getCenterOf(ally));
  }
  enemy.aegisTethers = liveTethers;

  if (enemy.state === 'stunned' || enemy.state === 'hurt' || enemy.poiseBrokenTimer > 0) {
    enemy.vx *= Math.pow(0.06, dt);
    enemy.vy *= Math.pow(0.06, dt);
  } else if (enemy.postStunBreatherTimer > 0) {
    enemy.vx *= Math.pow(0.12, dt);
    enemy.vy *= Math.pow(0.12, dt);
  } else if (enemy.hitStunTimer > 0 && enemy.state !== 'pulse_telegraph') {
    enemy.vx *= Math.pow(0.1, dt);
    enemy.vy *= Math.pow(0.1, dt);
  } else {
    switch (enemy.state) {
      case 'hover': {
        let targetVx = Math.cos(enemy.animTime * 0.9 + enemy.jitterSeed) * 18;
        let targetVy = Math.sin(enemy.animTime * 2.1 + enemy.jitterSeed) * 16;

        if (playerAlive && dist < 115) {
          // Drift gently away if crowded by player
          const invDist = dist > 1 ? 1 / dist : 1;
          targetVx = -dx * invDist * speed * 1.15;
          targetVy = -dy * invDist * speed * 0.75 - 14;
          enemy.facing = dx >= 0 ? 1 : -1;
        } else {
          // Gently drift near allies if room has living non-pylon allies
          const nearestAlly = findNearestNonPylonAlly(ctx, enemy);
          if (nearestAlly) {
            const ac = getCenterOf(nearestAlly);
            const adx = ac.x - center.x;
            const ady = ac.y - 52 - center.y;
            const aDist = Math.hypot(adx, ady);
            if (aDist > stats.shieldRadius * 0.85) {
              targetVx = (adx / aDist) * speed;
              targetVy = (ady / aDist) * speed;
            }
          }
        }

        enemy.vx = moveToward(enemy.vx, targetVx, 140 * dt);
        enemy.vy = moveToward(enemy.vy, targetVy, 140 * dt);

        if (enemy.attackCooldown <= 0) {
          const candidates = findPylonShieldTargets(ctx, enemy, stats.shieldRadius);
          if (candidates.length > 0) {
            const dur = ctx.computeTelegraphDuration(
              enemy,
              0.42,
              TELEGRAPH_FLOORS.STANDARD_SEC,
              false,
            );
            enemy.state = 'pulse_telegraph';
            enemy.stateTimer = dur;
            enemy.telegraphTimer = dur;
            enemy.telegraphDuration = dur;
            enemy.telegraphType = 'pulse';
            enemy.telegraphKind = 'pulse';
            enemy.telegraphRadius = stats.shieldRadius;
            enemy.telegraphTargetX = center.x;
            enemy.telegraphTargetY = center.y;
            ctx.bus.emit('enemy:telegraph', {
              enemyId: enemy.id,
              enemyType: enemy.type,
              x: center.x,
              y: enemy.y - 6,
              kind: 'pulse',
            });
          } else {
            enemy.attackCooldown = 0.65;
          }
        }
        break;
      }
      case 'pulse_telegraph': {
        enemy.vx = moveToward(enemy.vx, 0, 180 * dt);
        enemy.vy = moveToward(enemy.vy, Math.sin(enemy.animTime * 4) * 8, 180 * dt);
        enemy.stateTimer -= dt;
        enemy.telegraphTimer = Math.max(0, enemy.stateTimer);
        if (enemy.stateTimer <= 0) {
          ctx.clearTelegraphMeta(enemy);
          enemy.state = 'pulse';
          enemy.stateTimer = 0.4;

          const targets = findPylonShieldTargets(ctx, enemy, stats.shieldRadius);
          enemy.pylonLinkedIds.clear();
          const newTethers: Vec2[] = [];
          for (const ally of targets) {
            ally.aegisShielded = true;
            ally.aegisShieldTimer = AEGIS_SHIELD_DURATION_SEC;
            enemy.pylonLinkedIds.add(ally.id);
            newTethers.push(getCenterOf(ally));
          }
          enemy.aegisTethers = newTethers;
          enemy.squash.impulse(1.22, 0.82);

          ctx.bus.emit('enemy:attack_sfx', {
            enemyType: enemy.type,
            kind: 'pylon_shield',
            x: center.x,
            y: center.y,
          });
          ctx.bus.emit('combat:shockwave', {
            x: center.x,
            y: center.y,
            radius: 56,
            color: PALETTE.NEON_CYAN,
          });

          enemy.attackCooldown = stats.pulseCooldownSec * enemy.cooldownMult;
        }
        break;
      }
      case 'pulse': {
        enemy.vx = moveToward(enemy.vx, 0, 160 * dt);
        enemy.vy = moveToward(enemy.vy, Math.sin(enemy.animTime * 3) * 10, 160 * dt);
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

export function findNearestNonPylonAlly(ctx: EnemyContext, pylon: EnemyRuntime): EnemyRuntime | null {
  const pc = getCenterOf(pylon);
  let best: EnemyRuntime | null = null;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const e of ctx.enemies) {
    if (e.dead || e.id === pylon.id || e.type === 'aegis_pylon' || e.state === 'volatile_countdown') {
      continue;
    }
    const ec = getCenterOf(e);
    const d = Math.hypot(ec.x - pc.x, ec.y - pc.y);
    if (d < bestDist) {
      bestDist = d;
      best = e;
    }
  }
  return best;
}

export function findPylonShieldTargets(ctx: EnemyContext, pylon: EnemyRuntime, radius: number): EnemyRuntime[] {
  const pc = getCenterOf(pylon);
  const list: Array<{ enemy: EnemyRuntime; dist: number }> = [];
  for (const e of ctx.enemies) {
    if (e.dead || e.id === pylon.id || e.type === 'aegis_pylon' || e.state === 'volatile_countdown') {
      continue;
    }
    const ec = getCenterOf(e);
    const d = Math.hypot(ec.x - pc.x, ec.y - pc.y);
    if (d <= radius) {
      list.push({ enemy: e, dist: d });
    }
  }
  list.sort((a, b) => a.dist - b.dist);
  return list.slice(0, AEGIS_MAX_TARGETS).map((item) => item.enemy);
}

export function releasePylonShields(ctx: EnemyContext, pylon: EnemyRuntime): void {
  pylon.aegisTethers = [];
  const linked = Array.from(pylon.pylonLinkedIds);
  pylon.pylonLinkedIds.clear();

  const otherLivingPylons = ctx.enemies.filter(
    (e) =>
      !e.dead &&
      e.id !== pylon.id &&
      e.type === 'aegis_pylon' &&
      e.state !== 'volatile_countdown',
  );

  if (otherLivingPylons.length === 0) {
    // No living Aegis Pylons left -> immediately strip all ally shields!
    for (const e of ctx.enemies) {
      e.aegisShielded = false;
      e.aegisShieldTimer = 0;
    }
    return;
  }

  for (const allyId of linked) {
    const coveredByOther = otherLivingPylons.some((p) => p.pylonLinkedIds.has(allyId));
    if (!coveredByOther) {
      const ally = ctx.enemies.find((e) => e.id === allyId);
      if (ally) {
        ally.aegisShielded = false;
        ally.aegisShieldTimer = 0;
      }
    }
  }
}
