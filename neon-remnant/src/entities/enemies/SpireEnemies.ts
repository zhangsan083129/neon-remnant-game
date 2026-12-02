import { aabbOverlap } from '../../combat/Physics';
import {
  ENEMY_AI,
  ENEMY_STATS,
  GRAVITY_WELL_CONFIG,
  PALETTE,
  TELEGRAPH_FLOORS,
  TILE_SIZE,
  enforceTelegraphFloor,
} from '../../core/Config';
import type {
  AABB,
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
 * 4. Cyber Ronin (赛博浪人剑士, Act III):
 * Fast agile swordsman; alternates quick dash-slashes and iconic cyan Mikiri Parry Stance (1.15s).
 * Frontal light hits clang & provoke instant counter-cut; Rail Hammer / backstab shatters for 1.8s stun!
 */

export function updateCyberRonin(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  dt: number,
  room: RoomInstance,
  player: Player,
  playerBounds: AABB,
  playerCenter: Vec2,
  playerAlive: boolean,
): void {
  const stats = ENEMY_STATS.cyber_ronin;
  const speed = stats.speed * ctx.getEffectiveSpeedMult(enemy);
  const center = getCenterOf(enemy);
  const dx = playerCenter.x - center.x;
  const dy = playerCenter.y - center.y;
  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);

  if (enemy.state === 'stunned' || enemy.poiseBrokenTimer > 0) {
    enemy.parryStance = false;
    enemy.vx = moveToward(enemy.vx, 0, (enemy.grounded ? 500 : 210) * dt);
    enemy.stateTimer = Math.max(0, enemy.stateTimer - dt);
    if (enemy.stateTimer <= 0 && enemy.poiseBrokenTimer <= 0) {
      ctx.triggerPoiseWakeup(enemy, room, playerCenter, playerAlive);
    }
  } else if (enemy.state === 'hurt') {
    enemy.parryStance = false;
    enemy.vx = moveToward(enemy.vx, 0, 500 * dt);
  } else if (
    enemy.state === 'anti_air_telegraph' ||
    enemy.state === 'anti_air_strike'
  ) {
    enemy.parryStance = false;
    ctx.updateAntiAirStates(enemy, dt, player, playerBounds, playerCenter, playerAlive);
  } else if (
    enemy.postStunBreatherTimer > 0 &&
    enemy.state !== 'slash' &&
    enemy.state !== 'counter_windup' &&
    enemy.state !== 'counter_slash'
  ) {
    enemy.vx = moveToward(enemy.vx, 0, 480 * dt);
  } else if (
    enemy.hitStunTimer > 0 &&
    enemy.antiAirOverloadTimer <= 0 &&
    enemy.state !== 'parry' &&
    enemy.state !== 'counter_windup' &&
    enemy.state !== 'slash' &&
    enemy.state !== 'counter_slash' &&
    enemy.state !== 'telegraph'
  ) {
    enemy.vx = moveToward(enemy.vx, 0, 420 * dt);
  } else {
    switch (enemy.state) {
      case 'patrol': {
        enemy.parryStance = false;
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
        enemy.parryStance = false;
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
          absDx < 126 &&
          absDy < 56 &&
          enemy.attackCooldown <= 0
        ) {
          const doParry = enemy.bossSubStep % 2 === 0;
          enemy.bossSubStep += 1;
          ctx.clearTelegraphMeta(enemy);
          if (doParry) {
            enemy.state = 'parry';
            enemy.parryStance = true;
            enemy.stateTimer = stats.parryDurationSec;
            enemy.telegraphTimer = stats.parryDurationSec;
            enemy.telegraphDuration = stats.parryDurationSec;
            enemy.telegraphType = 'parry';
            enemy.telegraphKind = 'parry';
            enemy.telegraphDir = enemy.facing;
            enemy.vx = 0;
            ctx.bus.emit('enemy:telegraph', {
              enemyId: enemy.id,
              enemyType: enemy.type,
              x: center.x,
              y: enemy.y - 8,
              kind: 'parry',
            });
          } else {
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
            const slashDisp = ctx.computeDeceleratedDisplacement(
              315 * Math.min(1.25, enemy.speedMult),
              110,
              540,
              0.2,
            );
            ctx.applyHorizontalLungeTelegraph(enemy, room, enemy.facing, slashDisp, 28);
            enemy.vx = 0;
            ctx.bus.emit('enemy:telegraph', {
              enemyId: enemy.id,
              enemyType: enemy.type,
              x: center.x,
              y: enemy.y - 8,
              kind: 'exclaim',
            });
          }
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
      case 'parry': {
        enemy.parryStance = true;
        enemy.vx = moveToward(enemy.vx, 0, 560 * dt);
        enemy.stateTimer -= dt;
        enemy.telegraphTimer = Math.max(0, enemy.stateTimer);
        if (enemy.stateTimer <= 0) {
          enemy.parryStance = false;
          ctx.clearTelegraphMeta(enemy);
          enemy.state = 'recover';
          enemy.stateTimer = 0.25 * enemy.cooldownMult;
          enemy.attackCooldown = 0.65 * enemy.cooldownMult;
        }
        break;
      }
      case 'counter_windup': {
        // v7.0 Fair 0.28s counter-charge flash window before counter_slash!
        enemy.parryStance = false;
        enemy.vx = moveToward(enemy.vx, 0, 580 * dt);
        enemy.stateTimer -= dt;
        enemy.counterWindupTimer = Math.max(0, enemy.stateTimer);
        enemy.telegraphTimer = Math.max(0, enemy.stateTimer);
        const counterDisp = ctx.computeDeceleratedDisplacement(
          335 * Math.min(1.22, enemy.speedMult),
          110,
          540,
          0.22,
        );
        ctx.applyHorizontalLungeTelegraph(enemy, room, enemy.facing, counterDisp, 28);
        if (enemy.stateTimer <= 0) {
          enemy.counterWindupTimer = 0;
          enemy.counterWindupMax = 0;
          ctx.clearTelegraphMeta(enemy);
          enemy.state = 'counter_slash';
          enemy.stateTimer = 0.22;
          enemy.assassinSlashHit = false;
          enemy.vx = enemy.facing * 335 * Math.min(1.22, enemy.speedMult);
          ctx.bus.emit('enemy:attack_sfx', {
            enemyType: enemy.type,
            kind: 'ronin_slash',
            x: center.x,
            y: center.y,
          });
          enemy.squash.impulse(1.28, 0.78);
        }
        break;
      }
      case 'telegraph': {
        enemy.vx = moveToward(enemy.vx, 0, 560 * dt);
        enemy.stateTimer -= dt;
        enemy.telegraphTimer = Math.max(0, enemy.stateTimer);
        const slashDisp = ctx.computeDeceleratedDisplacement(
          315 * Math.min(1.25, enemy.speedMult),
          110,
          540,
          0.2,
        );
        ctx.applyHorizontalLungeTelegraph(enemy, room, enemy.facing, slashDisp, 28);
        if (enemy.stateTimer <= 0) {
          ctx.clearTelegraphMeta(enemy);
          enemy.state = 'slash';
          enemy.stateTimer = 0.2;
          enemy.assassinSlashHit = false;
          enemy.vx = enemy.facing * 315 * Math.min(1.25, enemy.speedMult);
          ctx.bus.emit('enemy:attack_sfx', {
            enemyType: enemy.type,
            kind: 'ronin_slash',
            x: center.x,
            y: center.y,
          });
          enemy.squash.impulse(1.26, 0.8);
        }
        break;
      }
      case 'slash':
      case 'counter_slash': {
        enemy.parryStance = false;
        enemy.stateTimer -= dt;
        enemy.vx = moveToward(enemy.vx, enemy.facing * 110, 540 * dt);

        if (playerAlive && !enemy.assassinSlashHit) {
          const slashRect: AABB = {
            x: enemy.facing > 0 ? enemy.x - 2 : enemy.x - 28,
            y: enemy.y - 2,
            w: enemy.w + 30,
            h: enemy.h + 4,
          };
          if (aabbOverlap(slashRect, playerBounds)) {
            const dmg = ctx.scaledDamage(
              enemy,
              enemy.state === 'counter_slash' ? stats.damage + 4 : stats.damage,
            );
            if (ctx.applyPlayerHit(enemy, player, dmg, enemy.facing)) {
              enemy.assassinSlashHit = true;
            }
          }
        }

        if (enemy.stateTimer <= 0) {
          enemy.state = 'recover';
          enemy.stateTimer = 0.4 * enemy.cooldownMult;
          enemy.attackCooldown = 1.15 * enemy.cooldownMult;
        }
        break;
      }
      case 'recover': {
        enemy.parryStance = false;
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

  const move = ctx.stepGroundedEnemyPhysics(enemy, dt, room, false);

  if ((move.hitWallLeft || move.hitWallRight) && enemy.state === 'patrol') {
    enemy.facing = move.hitWallRight ? -1 : 1;
  }
}

/**
 * 5. Gravity Weaver (重力织网机, Act III) — v7.0 Rework:
 * Alternates separate attacks (NEVER double-fires well + orb together!):
 * - Attack A ('cast_telegraph'): Locks (gravityTargetX, gravityTargetY) at telegraph start (0.85s),
 *   enforces max 1 well/weaver & max 2 wells/room, spawns 2.4s active gravity_well (0.65x slow +
 *   45 px/s gentle inward pull, NO contact knockback damage, ONE end-of-life collapse pulse).
 * - Attack B ('orb_telegraph'): Telegraphs >= 0.34s then fires 1 slow homing deflectable gravity_orb.
 */

export function updateGravityWeaver(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  dt: number,
  room: RoomInstance,
  playerCenter: Vec2,
  playerAlive: boolean,
): void {
  const stats = ENEMY_STATS.gravity_weaver;
  const speed = stats.speed * ctx.getEffectiveSpeedMult(enemy);
  const center = getCenterOf(enemy);
  const dx = playerCenter.x - center.x;
  const dy = playerCenter.y - center.y;
  const dist = Math.hypot(dx, dy);

  if (enemy.state === 'stunned' || enemy.state === 'hurt' || enemy.poiseBrokenTimer > 0) {
    enemy.gravityCastTimer = 0;
    enemy.gravityCastMax = 0;
    enemy.gravityTargetX = undefined;
    enemy.gravityTargetY = undefined;
    enemy.vx *= Math.pow(0.06, dt);
    enemy.vy *= Math.pow(0.06, dt);
  } else if (
    enemy.postStunBreatherTimer > 0 &&
    enemy.state !== 'cast_telegraph' &&
    enemy.state !== 'orb_telegraph'
  ) {
    enemy.vx *= Math.pow(0.12, dt);
    enemy.vy *= Math.pow(0.12, dt);
  } else if (
    enemy.hitStunTimer > 0 &&
    enemy.state !== 'cast_telegraph' &&
    enemy.state !== 'orb_telegraph'
  ) {
    enemy.vx *= Math.pow(0.1, dt);
    enemy.vy *= Math.pow(0.1, dt);
  } else {
    switch (enemy.state) {
      case 'hover': {
        if (playerAlive && dist < 380) {
          enemy.facing = dx >= 0 ? 1 : -1;
          const targetVx =
            Math.abs(dx) < 120
              ? -enemy.facing * speed * 0.9
              : Math.abs(dx) > 240
                ? enemy.facing * speed * 0.85
                : Math.cos(enemy.animTime * 1.4 + enemy.jitterSeed) * 20;
          const desiredY = clamp(
            playerCenter.y - 76 + Math.sin(enemy.animTime * 2.8 + enemy.jitterSeed) * 14,
            TILE_SIZE + 16,
            room.height - TILE_SIZE * 2.5,
          );
          const targetVy = clamp((desiredY - center.y) * 2.2, -speed, speed);
          enemy.vx = moveToward(enemy.vx, targetVx, 180 * dt);
          enemy.vy = moveToward(enemy.vy, targetVy, 180 * dt);

          if (dist < 330 && enemy.attackCooldown <= 0) {
            // Count active gravity_wells owned by OTHER weavers against global room cap (2)
            const otherRoomWells = ctx.projectiles.filter(
              (p) => p.kind === 'gravity_well' && p.life > 0 && p.ownerId !== enemy.id,
            ).length;
            const wantsWell =
              enemy.gravityAttackToggle % 2 === 0 &&
              otherRoomWells < GRAVITY_WELL_CONFIG.MAX_PER_ROOM;
            enemy.gravityAttackToggle += 1;

            if (wantsWell) {
              const wellR = GRAVITY_WELL_CONFIG.WELL_RADIUS_PX;
              const lockX = clamp(
                playerCenter.x,
                TILE_SIZE + wellR,
                room.width - TILE_SIZE - wellR,
              );
              const lockY = clamp(
                playerCenter.y,
                TILE_SIZE + wellR,
                room.height - TILE_SIZE - wellR,
              );
              const castDur = enforceTelegraphFloor(
                GRAVITY_WELL_CONFIG.CAST_TELEGRAPH_SEC,
                GRAVITY_WELL_CONFIG.CAST_TELEGRAPH_SEC,
              );
              enemy.state = 'cast_telegraph';
              enemy.stateTimer = castDur;
              enemy.gravityCastTimer = castDur;
              enemy.gravityCastMax = castDur;
              enemy.gravityTargetX = lockX;
              enemy.gravityTargetY = lockY;
              enemy.telegraphTimer = castDur;
              enemy.telegraphDuration = castDur;
              enemy.telegraphType = 'gravity';
              enemy.telegraphKind = 'gravity';
              enemy.telegraphTargetX = lockX;
              enemy.telegraphTargetY = lockY;
              enemy.telegraphRadius = wellR;
              enemy.aimTarget = { x: lockX, y: lockY };
              ctx.bus.emit('enemy:telegraph', {
                enemyId: enemy.id,
                enemyType: enemy.type,
                x: center.x,
                y: enemy.y - 6,
                kind: 'gravity',
              });
            } else {
              const orbDur = ctx.computeTelegraphDuration(
                enemy,
                stats.telegraphMs / 1000,
                TELEGRAPH_FLOORS.STANDARD_SEC,
                true,
              );
              enemy.state = 'orb_telegraph';
              enemy.stateTimer = orbDur;
              enemy.telegraphTimer = orbDur;
              enemy.telegraphDuration = orbDur;
              enemy.telegraphType = 'exclaim';
              enemy.telegraphKind = 'exclaim';
              enemy.telegraphTargetX = playerCenter.x;
              enemy.telegraphTargetY = playerCenter.y;
              enemy.telegraphAngle = Math.atan2(
                playerCenter.y - center.y,
                playerCenter.x - center.x,
              );
              enemy.telegraphUnparryable = false;
              enemy.aimTarget = { x: playerCenter.x, y: playerCenter.y };
              ctx.bus.emit('enemy:telegraph', {
                enemyId: enemy.id,
                enemyType: enemy.type,
                x: center.x,
                y: enemy.y - 6,
                kind: 'exclaim',
              });
            }
          }
        } else {
          enemy.vx = moveToward(enemy.vx, Math.cos(enemy.animTime * 1.1) * 22, 120 * dt);
          enemy.vy = moveToward(enemy.vy, Math.sin(enemy.animTime * 2.2) * 18, 120 * dt);
        }
        break;
      }
      case 'cast_telegraph': {
        // Target coordinates stay STRICTLY LOCKED from telegraph start — NEVER re-aim onto player!
        enemy.vx = moveToward(enemy.vx, 0, 220 * dt);
        enemy.vy = moveToward(enemy.vy, Math.sin(enemy.animTime * 4.2) * 8, 180 * dt);
        enemy.stateTimer -= dt;
        enemy.gravityCastTimer = Math.max(0, enemy.stateTimer);
        enemy.telegraphTimer = Math.max(0, enemy.stateTimer);
        if (enemy.stateTimer <= 0) {
          const wellR = GRAVITY_WELL_CONFIG.WELL_RADIUS_PX;
          const wellW = wellR * 2;
          const wellH = wellR * 2;
          const lockedX =
            enemy.gravityTargetX ??
            enemy.aimTarget?.x ??
            clamp(center.x, TILE_SIZE + wellR, room.width - TILE_SIZE - wellR);
          const lockedY =
            enemy.gravityTargetY ??
            enemy.aimTarget?.y ??
            clamp(center.y, TILE_SIZE + wellR, room.height - TILE_SIZE - wellR);

          enemy.gravityCastTimer = 0;
          enemy.gravityCastMax = 0;
          enemy.gravityTargetX = undefined;
          enemy.gravityTargetY = undefined;
          ctx.clearTelegraphMeta(enemy);

          // Enforce strict per-weaver cap (max 1): smoothly remove this weaver's previous well without collapse dmg
          for (let wi = ctx.projectiles.length - 1; wi >= 0; wi--) {
            const p = ctx.projectiles[wi];
            if (p.kind === 'gravity_well' && p.ownerId === enemy.id) {
              p.collapseTriggered = true;
              ctx.projectiles.splice(wi, 1);
            }
          }
          // Enforce strict global room cap (max 2): smoothly expire oldest if room is full
          const activeRoomWells = ctx.projectiles.filter((p) => p.kind === 'gravity_well');
          if (activeRoomWells.length >= GRAVITY_WELL_CONFIG.MAX_PER_ROOM) {
            const toRemove = activeRoomWells.length - GRAVITY_WELL_CONFIG.MAX_PER_ROOM + 1;
            for (let r = 0; r < toRemove; r++) {
              const oldest = activeRoomWells[r];
              oldest.collapseTriggered = true;
              const idx = ctx.projectiles.indexOf(oldest);
              if (idx !== -1) ctx.projectiles.splice(idx, 1);
            }
          }

          const well: ProjectileEntity = {
            id: `grav_well_${++ctx.projSeq}`,
            owner: 'enemy',
            kind: 'gravity_well',
            ownerId: enemy.id,
            x: clamp(lockedX - wellR, TILE_SIZE, room.width - TILE_SIZE - wellW),
            y: clamp(lockedY - wellR, TILE_SIZE, room.height - TILE_SIZE - wellH),
            vx: 0,
            vy: 0,
            w: wellW,
            h: wellH,
            ringRadius: wellR,
            damage: 0, // NO contact damage! Only end-of-life collapse pulse!
            color: PALETTE.REFINERY_PURPLE,
            life: GRAVITY_WELL_CONFIG.ACTIVE_DURATION_SEC,
            maxLife: GRAVITY_WELL_CONFIG.ACTIVE_DURATION_SEC,
            delayTimer: 0,
            piercing: true,
            noKnockback: true,
            slowFactor: GRAVITY_WELL_CONFIG.SLOW_MULT,
            pullSpeed: GRAVITY_WELL_CONFIG.INWARD_PULL_PX_PER_SEC,
            collapsePulseDamage: ctx.scaledDamage(
              enemy,
              GRAVITY_WELL_CONFIG.COLLAPSE_PULSE_DAMAGE,
            ),
            collapseTriggered: false,
            hitIds: new Set<string>(),
          };
          ctx.projectileSourceEnemy.set(well, enemy);
          ctx.projectiles.push(well);

          ctx.bus.emit('enemy:attack_sfx', {
            enemyType: enemy.type,
            kind: 'gravity_cast',
            x: lockedX,
            y: lockedY,
          });
          enemy.squash.impulse(1.18, 0.85);
          enemy.aimTarget = undefined;
          enemy.state = 'cast_recover';
          enemy.stateTimer = 0.45 * enemy.cooldownMult;
          enemy.attackCooldown =
            GRAVITY_WELL_CONFIG.CAST_COOLDOWN_SEC * Math.max(0.8, enemy.cooldownMult);
        }
        break;
      }
      case 'orb_telegraph': {
        enemy.vx = moveToward(enemy.vx, 0, 220 * dt);
        enemy.vy = moveToward(enemy.vy, Math.sin(enemy.animTime * 4.2) * 8, 180 * dt);
        enemy.stateTimer -= dt;
        enemy.telegraphTimer = Math.max(0, enemy.stateTimer);
        if (playerAlive && enemy.stateTimer > enemy.telegraphDuration * 0.35) {
          enemy.aimTarget = { x: playerCenter.x, y: playerCenter.y };
          enemy.telegraphTargetX = playerCenter.x;
          enemy.telegraphTargetY = playerCenter.y;
          enemy.telegraphAngle = Math.atan2(
            playerCenter.y - center.y,
            playerCenter.x - center.x,
          );
          enemy.facing = playerCenter.x >= center.x ? 1 : -1;
        }
        if (enemy.stateTimer <= 0) {
          ctx.clearTelegraphMeta(enemy);

          const orbTarget = enemy.aimTarget ?? playerCenter;
          const aimDx = orbTarget.x - center.x;
          const aimDy = orbTarget.y - center.y;
          const len = Math.hypot(aimDx, aimDy) || 1;
          const orb: ProjectileEntity = {
            id: `grav_orb_${++ctx.projSeq}`,
            owner: 'enemy',
            kind: 'gravity_orb',
            ownerId: enemy.id,
            x: center.x - 6,
            y: center.y - 6,
            vx: (aimDx / len) * stats.orbSpeed,
            vy: (aimDy / len) * stats.orbSpeed,
            w: 12,
            h: 12,
            damage: ctx.scaledDamage(enemy, stats.damage),
            color: PALETTE.REFINERY_PURPLE,
            life: 3.4,
            maxLife: 3.4,
            canDeflect: true,
            homingStrength: 2.2,
            hitIds: new Set<string>(),
          };
          ctx.projectileSourceEnemy.set(orb, enemy);
          ctx.projectiles.push(orb);

          ctx.bus.emit('enemy:attack_sfx', {
            enemyType: enemy.type,
            kind: 'gravity_cast',
            x: center.x,
            y: center.y,
          });
          enemy.squash.impulse(1.16, 0.86);
          enemy.aimTarget = undefined;
          enemy.state = 'cast_recover';
          enemy.stateTimer = 0.42 * enemy.cooldownMult;
          enemy.attackCooldown = 2.4 * Math.max(0.8, enemy.cooldownMult);
        }
        break;
      }
      case 'cast_recover': {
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
 * 6. Necrotech Medibot (纳米维修机, Act III):
 * Hovers safely behind allies; scans for lowest HP-ratio living ally within 250px,
 * beams green nano-repair tether (healTetherTarget), heals 22 HP/s & grants brief speed boost!
 */

export function updateNecrotechMedibot(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  dt: number,
  room: RoomInstance,
  playerCenter: Vec2,
  playerAlive: boolean,
): void {
  const stats = ENEMY_STATS.necrotech_medibot;
  const speed = stats.speed * ctx.getEffectiveSpeedMult(enemy);
  const center = getCenterOf(enemy);

  if (enemy.state === 'stunned' || enemy.state === 'hurt' || enemy.poiseBrokenTimer > 0) {
    enemy.healTetherTarget = undefined;
    enemy.vx *= Math.pow(0.06, dt);
    enemy.vy *= Math.pow(0.06, dt);
    ctx.resolveEnemyPhysics(enemy, dt, room, { ignoreOneWay: true });
    return;
  }

  // Scan lowest HP-ratio wounded ally within healRange
  let bestTarget: EnemyRuntime | null = null;
  let bestRatio = 1;
  let nearestLivingAlly: EnemyRuntime | null = null;
  let nearestAllyDist = Number.POSITIVE_INFINITY;

  for (const ally of ctx.enemies) {
    if (
      ally.dead ||
      ally.id === enemy.id ||
      ally.type === 'necrotech_medibot' ||
      ally.state === 'volatile_countdown' ||
      ally.launchedBomb
    ) {
      continue;
    }
    const ac = getCenterOf(ally);
    const d = Math.hypot(ac.x - center.x, ac.y - center.y);
    if (d < nearestAllyDist) {
      nearestAllyDist = d;
      nearestLivingAlly = ally;
    }
    if (d <= stats.healRange && ally.hp < ally.maxHp) {
      const ratio = ally.hp / Math.max(1, ally.maxHp);
      if (ratio < bestRatio) {
        bestRatio = ratio;
        bestTarget = ally;
      }
    }
  }

  if (bestTarget) {
    enemy.state = 'heal';
    const tc = getCenterOf(bestTarget);
    enemy.healTetherTarget = tc;
    enemy.facing = tc.x >= center.x ? 1 : -1;

    // Continuous nano-repair healing + brief speed boost
    const healDelta = stats.healPerSec * dt;
    bestTarget.hp = Math.min(bestTarget.maxHp, bestTarget.hp + healDelta);
    bestTarget.medibotSpeedBoostTimer = Math.max(bestTarget.medibotSpeedBoostTimer, 0.55);

    enemy.healSfxTimer -= dt;
    if (enemy.healSfxTimer <= 0) {
      enemy.healSfxTimer = 0.9;
      ctx.bus.emit('enemy:attack_sfx', {
        enemyType: enemy.type,
        kind: 'medibot_heal',
        x: center.x,
        y: center.y,
      });
      ctx.bus.emit('vfx:floating_text', {
        x: tc.x,
        y: bestTarget.y - 8,
        text: `+${Math.round(stats.healPerSec * 0.9)}`,
        color: '#00E896',
        size: 'sm',
        lifeMs: 550,
        vy: -28,
      });
    }

    // Hover safely behind the ally (away from player) & elevated
    const awaySign: Direction = playerCenter.x <= tc.x ? 1 : -1;
    const desiredX = clamp(tc.x + awaySign * 64, TILE_SIZE + 20, room.width - TILE_SIZE - 20);
    const desiredY = clamp(
      tc.y - 54 + Math.sin(enemy.animTime * 3.1 + enemy.jitterSeed) * 10,
      TILE_SIZE + 16,
      room.height - TILE_SIZE * 2,
    );
    enemy.vx = moveToward(enemy.vx, clamp((desiredX - center.x) * 2.1, -speed, speed), 200 * dt);
    enemy.vy = moveToward(enemy.vy, clamp((desiredY - center.y) * 2.1, -speed, speed), 200 * dt);
  } else {
    enemy.state = 'hover';
    enemy.healTetherTarget = undefined;
    enemy.healSfxTimer = 0.15;

    const dxP = playerCenter.x - center.x;
    const dyP = playerCenter.y - center.y;
    const distP = Math.hypot(dxP, dyP);

    let targetVx = Math.cos(enemy.animTime * 1.1 + enemy.jitterSeed) * 24;
    let targetVy = Math.sin(enemy.animTime * 2.4 + enemy.jitterSeed) * 16;

    if (playerAlive && distP < 135) {
      const inv = distP > 1 ? 1 / distP : 1;
      targetVx = -dxP * inv * speed * 1.1;
      targetVy = -dyP * inv * speed * 0.7 - 16;
      enemy.facing = dxP >= 0 ? 1 : -1;
    } else if (nearestLivingAlly) {
      const ac = getCenterOf(nearestLivingAlly);
      const awaySign: Direction = playerCenter.x <= ac.x ? 1 : -1;
      const desiredX = clamp(ac.x + awaySign * 68, TILE_SIZE + 20, room.width - TILE_SIZE - 20);
      const desiredY = clamp(ac.y - 58, TILE_SIZE + 16, room.height - TILE_SIZE * 2);
      targetVx = clamp((desiredX - center.x) * 1.8, -speed, speed);
      targetVy = clamp((desiredY - center.y) * 1.8, -speed, speed);
      enemy.facing = ac.x >= center.x ? 1 : -1;
    }

    enemy.vx = moveToward(enemy.vx, targetVx, 180 * dt);
    enemy.vy = moveToward(enemy.vy, targetVy, 180 * dt);
  }

  ctx.resolveEnemyPhysics(enemy, dt, room, { ignoreOneWay: true });
}
