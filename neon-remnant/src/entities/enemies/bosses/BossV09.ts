import { aabbOverlap, raycastSolid } from '../../../combat/Physics';
import {
  BOSS_CHIMERA_CANISTER_CONFIG,
  BOSS_V09_CANOPY_CONFIG,
  ENEMY_STATS,
  PALETTE,
  PHYSICS,
  TELEGRAPH_FLOORS,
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
  getCenterOf,
  moveToward,
  clamp,
  type EnemyRuntime,
  type EnemyContext,
} from '../EnemyRuntimeTypes';
import {
  chooseNextBossAttack,
  startBossLaserSweep,
  triggerBossLeapSlam,
} from './BossV09Attacks';

export { chooseNextBossAttack, startBossLaserSweep, triggerBossLeapSlam };

export function updateBossV09(
  ctx: EnemyContext,
  boss: EnemyRuntime,
  dt: number,
  room: RoomInstance,
  player: Player,
  playerBounds: AABB,
  playerCenter: Vec2,
  playerAlive: boolean,
): void {
  const stats = ENEMY_STATS.boss_v09;
  const isP2 = boss.bossPhase === 2;
  const center = getCenterOf(boss);
  const dx = playerCenter.x - center.x;

  // v7.0 Boss V-09 anti-pogo / anti-overhead-hover tracking & Canopy Discharge trigger
  if (boss.canopyCooldown > 0) {
    boss.canopyCooldown = Math.max(0, boss.canopyCooldown - dt);
  }
  const isPlayerOverhead =
    playerAlive &&
    Math.abs(dx) <= BOSS_V09_CANOPY_CONFIG.RADIUS_X_PX &&
    playerBounds.y + playerBounds.h <= boss.y + 18 &&
    boss.y - playerCenter.y <= BOSS_V09_CANOPY_CONFIG.HEIGHT_PX + 28;
  if (isPlayerOverhead) {
    boss.overheadHoverTimer += dt;
  } else {
    boss.overheadHoverTimer = Math.max(0, boss.overheadHoverTimer - dt * 1.6);
  }

  const canTriggerCanopy =
    playerAlive &&
    boss.grounded &&
    boss.canopyCooldown <= 0 &&
    boss.state !== 'staggered' &&
    boss.state !== 'phase_transition' &&
    boss.state !== 'canopy_telegraph' &&
    boss.state !== 'canopy_discharge' &&
    boss.state !== 'leap_air' &&
    boss.state !== 'laser_active' &&
    boss.state !== 'charge_dash';

  if (
    canTriggerCanopy &&
    (boss.pogoCount >= BOSS_V09_CANOPY_CONFIG.TRIGGER_POGO_COUNT ||
      boss.overheadHoverTimer >= BOSS_V09_CANOPY_CONFIG.OVERHEAD_HOVER_TRIGGER_SEC)
  ) {
    boss.pogoCount = 0;
    boss.overheadHoverTimer = 0;
    ctx.clearEnemyTelegraph(boss);
    const canopyDur = enforceTelegraphFloor(
      BOSS_V09_CANOPY_CONFIG.TELEGRAPH_SEC,
      TELEGRAPH_FLOORS.STANDARD_SEC,
    );
    boss.state = 'canopy_telegraph';
    boss.stateTimer = canopyDur;
    boss.canopyChargeTimer = canopyDur;
    boss.canopyChargeMax = canopyDur;
    boss.telegraphTimer = canopyDur;
    boss.telegraphDuration = canopyDur;
    boss.telegraphType = 'canopy_discharge';
    boss.telegraphKind = 'canopy_discharge';
    boss.telegraphRadius = BOSS_V09_CANOPY_CONFIG.RADIUS_X_PX;
    boss.telegraphWidth = BOSS_V09_CANOPY_CONFIG.RADIUS_X_PX * 2;
    boss.telegraphHeight = BOSS_V09_CANOPY_CONFIG.HEIGHT_PX;
    boss.telegraphTargetX = center.x;
    boss.telegraphTargetY = boss.y;
    boss.vx = 0;
    boss.squash.impulse(1.22, 0.78);
    ctx.bus.emit('boss:canopy_discharge', {
      bossId: boss.id,
      phase: 'telegraph',
      x: center.x,
      y: boss.y,
      radiusX: BOSS_V09_CANOPY_CONFIG.RADIUS_X_PX,
      height: BOSS_V09_CANOPY_CONFIG.HEIGHT_PX,
      durationSec: canopyDur,
    });
    ctx.bus.emit('enemy:telegraph', {
      enemyId: boss.id,
      enemyType: boss.type,
      x: center.x,
      y: boss.y - 12,
      kind: 'canopy_discharge',
    });
  }

  let ignoreOneWay = false;

  switch (boss.state) {
    case 'staggered': {
      boss.vx = moveToward(boss.vx, 0, 520 * dt);
      boss.staggerTimer = Math.max(0, boss.staggerTimer - dt);
      boss.stateTimer = boss.staggerTimer;
      if (boss.staggerTimer <= 0) {
        boss.staggerTimer = 0;
        boss.poiseBrokenTimer = 0;
        ctx.triggerPoiseWakeup(boss, room, playerCenter, playerAlive);
        if (
          boss.bossPhase === 1 &&
          boss.hp > 0 &&
          boss.hp <= boss.maxHp * ENEMY_STATS.boss_v09.phase2Ratio
        ) {
          ctx.triggerBossPhase2(boss);
        } else {
          boss.state = 'idle';
          boss.stateTimer = isP2 ? 0.35 : 0.55;
        }
      }
      break;
    }

    case 'phase_transition': {
      boss.vx = moveToward(boss.vx, 0, 500 * dt);
      boss.stateTimer -= dt;
      boss.telegraphTimer = Math.max(0, boss.stateTimer);
      if (boss.stateTimer <= 0) {
        ctx.clearTelegraphMeta(boss);
        startBossLaserSweep(ctx, boss, room, playerCenter);
      }
      break;
    }

    case 'idle': {
      if (!playerAlive) {
        boss.vx = moveToward(boss.vx, 0, 320 * dt);
        break;
      }
      boss.facing = dx >= 0 ? 1 : -1;
      const stalkSpeed = isP2 ? stats.speed * 1.15 : stats.speed * 0.85;
      if (Math.abs(dx) > 90) {
        boss.vx = moveToward(boss.vx, boss.facing * stalkSpeed, 420 * dt);
      } else {
        boss.vx = moveToward(boss.vx, 0, 420 * dt);
      }

      boss.stateTimer -= dt;
      if (boss.stateTimer <= 0) {
        chooseNextBossAttack(ctx, boss, room, playerCenter);
      }
      break;
    }

    // v7.0 Overhead Canopy Discharge (anti-pogo / anti-overhead-hover -> chains into horizontal dash slash)
    case 'canopy_telegraph': {
      boss.vx = moveToward(boss.vx, 0, 580 * dt);
      boss.stateTimer -= dt;
      boss.canopyChargeTimer = Math.max(0, boss.stateTimer);
      boss.telegraphTimer = Math.max(0, boss.stateTimer);
      boss.telegraphTargetX = center.x;
      boss.telegraphTargetY = boss.y;
      if (boss.stateTimer <= 0) {
        boss.canopyChargeTimer = 0;
        boss.canopyChargeMax = 0;
        boss.telegraphType = undefined;
        boss.telegraphKind = 'canopy_discharge';
        boss.telegraphRadius = BOSS_V09_CANOPY_CONFIG.RADIUS_X_PX;
        boss.telegraphHeight = BOSS_V09_CANOPY_CONFIG.HEIGHT_PX;
        boss.telegraphTimer = 0;
        boss.state = 'canopy_discharge';
        boss.stateTimer = 0.24;
        boss.canopyHitPlayer = false;
        boss.canopyCooldown = BOSS_V09_CANOPY_CONFIG.COOLDOWN_SEC;
        boss.squash.impulse(0.84, 1.24);
        ctx.bus.emit('boss:canopy_discharge', {
          bossId: boss.id,
          phase: 'active',
          x: center.x,
          y: boss.y,
          radiusX: BOSS_V09_CANOPY_CONFIG.RADIUS_X_PX,
          height: BOSS_V09_CANOPY_CONFIG.HEIGHT_PX,
        });
        ctx.bus.emit('combat:shockwave', {
          x: center.x,
          y: boss.y - 14,
          radius: BOSS_V09_CANOPY_CONFIG.RADIUS_X_PX,
          color: PALETTE.NEON_CYAN,
        });
        ctx.bus.emit('camera:shake', { intensity: 6.2, durationMs: 180, dirY: -1 });
      }
      break;
    }

    case 'canopy_discharge': {
      boss.vx = moveToward(boss.vx, 0, 560 * dt);
      boss.stateTimer -= dt;
      if (playerAlive && !boss.canopyHitPlayer) {
        const rx = BOSS_V09_CANOPY_CONFIG.RADIUS_X_PX;
        const ch = BOSS_V09_CANOPY_CONFIG.HEIGHT_PX;
        const canopyRect: AABB = {
          x: center.x - rx,
          y: boss.y - ch,
          w: rx * 2,
          h: ch + 18,
        };
        if (aabbOverlap(canopyRect, playerBounds)) {
          const normX = (playerCenter.x - center.x) / rx;
          const normY = Math.min(0, playerCenter.y - (boss.y + 8)) / ch;
          if (normX * normX + normY * normY <= 1.2) {
            const kbDir: Direction = playerCenter.x >= center.x ? 1 : -1;
            if (
              ctx.applyPlayerHit(
                boss,
                player,
                ctx.scaledDamage(boss, BOSS_V09_CANOPY_CONFIG.DAMAGE),
                kbDir,
              )
            ) {
              boss.canopyHitPlayer = true;
              // Knock overhead player outward & downward to break air-hover loops
              player.applyKnockback(kbDir * 240, 185);
            }
          }
        }
      }
      if (boss.stateTimer <= 0) {
        // Smoothly chain into a single horizontal dash slash!
        ctx.clearTelegraphMeta(boss);
        boss.facing = playerCenter.x >= center.x ? 1 : -1;
        boss.bossSubStep = 2;
        const chainDur = enforceTelegraphFloor(
          isP2 ? 0.34 : 0.38,
          TELEGRAPH_FLOORS.STANDARD_SEC,
        );
        boss.state = 'slash_telegraph';
        boss.stateTimer = chainDur;
        boss.telegraphTimer = chainDur;
        boss.telegraphDuration = chainDur;
        boss.telegraphType = 'charge';
        boss.telegraphKind = 'charge';
        boss.telegraphUnparryable = false;
        const chainSlashDisp = ctx.computeDeceleratedDisplacement(
          (isP2 ? 275 : 225) + boss.bossSubStep * 25,
          90,
          420,
          isP2 ? 0.16 : 0.19,
        );
        ctx.applyHorizontalLungeTelegraph(
          boss,
          room,
          boss.facing,
          chainSlashDisp,
          boss.facing > 0 ? 44 : 40,
        );
        ctx.bus.emit('enemy:telegraph', {
          enemyId: boss.id,
          enemyType: boss.type,
          x: center.x,
          y: boss.y - 10,
          kind: 'charge',
        });
      }
      break;
    }

    // Pattern 0: 3-Hit Advancing Neon Slash Combo
    case 'slash_telegraph': {
      boss.vx = moveToward(boss.vx, 0, 520 * dt);
      boss.stateTimer -= dt;
      boss.telegraphTimer = Math.max(0, boss.stateTimer);
      const curSlashDisp = ctx.computeDeceleratedDisplacement(
        (isP2 ? 275 : 225) + boss.bossSubStep * 25,
        90,
        420,
        isP2 ? 0.16 : 0.19,
      );
      ctx.applyHorizontalLungeTelegraph(
        boss,
        room,
        boss.facing,
        curSlashDisp,
        44,
      );
      if (boss.stateTimer <= 0) {
        ctx.clearTelegraphMeta(boss);
        boss.state = 'slash_swing';
        boss.stateTimer = isP2 ? 0.16 : 0.19;
        boss.bossSubHitPlayer = false;
        const lungeSpeed = (isP2 ? 275 : 225) + boss.bossSubStep * 25;
        boss.vx = boss.facing * lungeSpeed;
        ctx.bus.emit('camera:shake', {
          intensity: boss.bossSubStep === 2 ? 4.5 : 2.5,
          durationMs: 90,
          dirX: boss.facing,
        });
      }
      break;
    }

    case 'slash_swing': {
      boss.stateTimer -= dt;
      boss.vx = moveToward(boss.vx, boss.facing * 90, 420 * dt);

      if (playerAlive && !boss.bossSubHitPlayer) {
        const slashRect: AABB = {
          x: boss.facing > 0 ? boss.x - 4 : boss.x - 44,
          y: boss.y + 2,
          w: boss.w + 48,
          h: boss.h - 2,
        };
        if (aabbOverlap(slashRect, playerBounds)) {
          const hitDmg = ctx.scaledDamage(
            boss,
            boss.bossSubStep === 2 ? stats.damage + 4 : stats.damage,
          );
          if (player.takeDamage(hitDmg, boss.facing)) {
            boss.bossSubHitPlayer = true;
          }
        }
      }

      if (boss.stateTimer <= 0) {
        boss.bossSubStep += 1;
        if (boss.bossSubStep < 3) {
          boss.facing = playerCenter.x >= center.x ? 1 : -1;
          const followDur = enforceTelegraphFloor(
            isP2 ? 0.34 : 0.36,
            TELEGRAPH_FLOORS.STANDARD_SEC,
          );
          boss.state = 'slash_telegraph';
          boss.stateTimer = followDur;
          boss.telegraphTimer = followDur;
          boss.telegraphDuration = followDur;
          boss.telegraphType = 'exclaim';
          boss.telegraphKind = 'charge';
          boss.telegraphUnparryable = false;
          const followSlashDisp = ctx.computeDeceleratedDisplacement(
            (isP2 ? 275 : 225) + boss.bossSubStep * 25,
            90,
            420,
            isP2 ? 0.16 : 0.19,
          );
          ctx.applyHorizontalLungeTelegraph(
            boss,
            room,
            boss.facing,
            followSlashDisp,
            44,
          );
        } else {
          boss.state = 'idle';
          boss.stateTimer = isP2 ? 0.42 : 0.68;
        }
      }
      break;
    }

    // Pattern 1: Leap Slam + Bidirectional Ground Boss Waves (+ P2 Vertical Plasma Pillars)
    case 'leap_telegraph': {
      boss.vx = moveToward(boss.vx, 0, 500 * dt);
      boss.facing = dx >= 0 ? 1 : -1;
      boss.stateTimer -= dt;
      boss.telegraphTimer = Math.max(0, boss.stateTimer);
      if (boss.stateTimer <= 0) {
        boss.telegraphType = undefined;
        boss.telegraphKind = undefined;
        boss.telegraphTimer = 0;
        boss.state = 'leap_air';
        boss.stateTimer = 1.4;
        boss.vy = isP2 ? -510 : -475;
        const jumpDx = (boss.telegraphTargetX ?? playerCenter.x) - center.x;
        const clampedVx = Math.max(-280, Math.min(280, jumpDx * 1.35));
        boss.vx = clampedVx;
        boss.grounded = false;
      }
      break;
    }

    case 'leap_air': {
      ignoreOneWay = true;
      boss.stateTimer -= dt;
      if (boss.vy > 0) {
        boss.vy = Math.min(PHYSICS.MAX_FALL_SPEED * 1.25, boss.vy + PHYSICS.GRAVITY * 0.65 * dt);
        // Active downward dive slam hit
        if (playerAlive && aabbOverlap(boss, playerBounds)) {
          const kbDir: Direction = playerCenter.x >= center.x ? 1 : -1;
          player.takeDamage(ctx.scaledDamage(boss, stats.damage), kbDir);
        }
      }
      break;
    }

    case 'leap_recover': {
      boss.vx = moveToward(boss.vx, 0, 520 * dt);
      boss.stateTimer -= dt;
      if (boss.stateTimer <= 0) {
        boss.state = 'idle';
        boss.stateTimer = isP2 ? 0.4 : 0.65;
      }
      break;
    }

    // Pattern 2: 3-Way (or 5-Way in P2 w/ 45% probabilistic center unparryable heavy core, max 2 consecutive) Plasma Orb Fan
    case 'fan_telegraph': {
      boss.vx = moveToward(boss.vx, 0, 500 * dt);
      boss.facing = dx >= 0 ? 1 : -1;
      boss.stateTimer -= dt;
      boss.telegraphTimer = Math.max(0, boss.stateTimer);
      if (boss.stateTimer <= 0) {
        const hasHeavyCore = boss.nextShotUnparryable;
        ctx.clearTelegraphMeta(boss);
        if (isP2) {
          ctx.commitUnparryableShotOutcome(boss, hasHeavyCore);
        } else {
          boss.nextShotUnparryable = false;
        }

        const baseAngle = Math.atan2(playerCenter.y - center.y, playerCenter.x - center.x);
        const offsets = isP2
          ? [-0.42, -0.21, 0, 0.21, 0.42]
          : [-0.28, 0, 0.28];
        const orbSpeed = isP2 ? 275 : 230;
        const orbColor = isP2 ? PALETTE.NEON_MAGENTA : PALETTE.NEON_CYAN;

        for (const angOffset of offsets) {
          const ang = baseAngle + angOffset;
          const isHeavyCore = hasHeavyCore && angOffset === 0;
          const size = isHeavyCore ? 16 : 12;
          ctx.projectiles.push({
            id: `b_orb_${++ctx.projSeq}`,
            owner: 'enemy',
            kind: 'plasma_orb',
            ownerId: boss.id,
            x: center.x + Math.cos(ang) * 20 - size * 0.5,
            y: center.y + Math.sin(ang) * 20 - size * 0.5,
            vx: Math.cos(ang) * orbSpeed,
            vy: Math.sin(ang) * orbSpeed,
            w: size,
            h: size,
            damage: ctx.scaledDamage(boss, isHeavyCore ? 22 : 18),
            color: isHeavyCore ? BOSS_CHIMERA_CANISTER_CONFIG.BIOCORE_COLOR : orbColor,
            life: 2.8,
            maxLife: 2.8,
            unparryable: isHeavyCore || undefined,
            canDeflect: !isHeavyCore,
            hitIds: new Set<string>(),
          });
        }

        ctx.bus.emit('camera:shake', { intensity: 3, durationMs: 100 });
        boss.state = 'idle';
        boss.stateTimer = isP2 ? 0.45 : 0.72;
      }
      break;
    }

    // Phase 2 Pattern 3: Telegraphed Horizontal Laser Sweep
    case 'laser_telegraph': {
      boss.vx = moveToward(boss.vx, 0, 600 * dt);
      boss.stateTimer -= dt;
      boss.telegraphTimer = Math.max(0, boss.stateTimer);

      const progress =
        boss.telegraphDuration > 0
          ? 1 - boss.telegraphTimer / boss.telegraphDuration
          : 1;
      const beam = ctx.laserBeams.find((b) => b.id === boss.beamId);
      if (beam) {
        beam.progress = Math.max(0, Math.min(1, progress));
        beam.thickness = 3 + progress * 4;
      }

      if (boss.stateTimer <= 0) {
        ctx.clearTelegraphMeta(boss);
        boss.state = 'laser_active';
        boss.stateTimer = 0.45;
        if (beam) {
          beam.phase = 'active';
          beam.progress = 0;
          beam.thickness = 22;
          beam.damage = ctx.scaledDamage(boss, 28);
        }
        ctx.bus.emit('audio:laser_fire', {
          isBoss: true,
          x: center.x,
          y: beam ? beam.y1 : center.y,
          phase: 'active',
        });
        ctx.bus.emit('camera:shake', {
          intensity: 6.5,
          durationMs: 420,
          dirY: 1,
        });
      }
      break;
    }

    case 'laser_active': {
      boss.vx = 0;
      boss.stateTimer -= dt;
      const beam = ctx.laserBeams.find((b) => b.id === boss.beamId);
      if (beam) {
        beam.progress = Math.max(0, Math.min(1, 1 - boss.stateTimer / 0.45));
      }
      if (boss.stateTimer <= 0) {
        boss.state = 'laser_fade';
        boss.stateTimer = 0.22;
        if (beam) {
          beam.phase = 'fade';
          beam.damage = 0;
          beam.progress = 0;
        }
      }
      break;
    }

    case 'laser_fade': {
      boss.vx = 0;
      boss.stateTimer -= dt;
      const beam = ctx.laserBeams.find((b) => b.id === boss.beamId);
      if (beam) {
        const p = Math.max(0, Math.min(1, 1 - boss.stateTimer / 0.22));
        beam.progress = p;
        beam.thickness = Math.max(2, 22 * (1 - p));
      }
      if (boss.stateTimer <= 0) {
        ctx.removeLaserBeam(boss.beamId);
        boss.beamId = undefined;
        boss.state = 'idle';
        boss.stateTimer = 0.42;
      }
      break;
    }

    // Phase 2 Pattern 4: Full-Screen High-Speed Back-and-Forth Charge
    case 'charge_telegraph': {
      boss.vx = moveToward(boss.vx, 0, 620 * dt);
      boss.stateTimer -= dt;
      boss.telegraphTimer = Math.max(0, boss.stateTimer);
      ctx.applyHorizontalLungeTelegraph(
        boss,
        room,
        boss.facing,
        BOSS_V09_CHARGE_SPEED * BOSS_V09_CHARGE_DURATION_SEC,
        0,
      );
      if (boss.stateTimer <= 0) {
        ctx.clearTelegraphMeta(boss);
        boss.state = 'charge_dash';
        boss.stateTimer = BOSS_V09_CHARGE_DURATION_SEC;
        boss.vx = boss.facing * BOSS_V09_CHARGE_SPEED;
        ctx.bus.emit('camera:shake', {
          intensity: 4,
          durationMs: 120,
          dirX: boss.facing,
        });
      }
      break;
    }

    case 'charge_dash': {
      ignoreOneWay = true;
      boss.vx = boss.facing * BOSS_V09_CHARGE_SPEED;
      boss.stateTimer -= dt;

      if (playerAlive && aabbOverlap(boss, playerBounds)) {
        player.takeDamage(ctx.scaledDamage(boss, stats.damage + 2), boss.facing);
      }
      break;
    }
  }

  const wasGrounded = boss.grounded;
  boss.vy = Math.min(PHYSICS.MAX_FALL_SPEED * 1.25, boss.vy + PHYSICS.GRAVITY * dt);
  const move = ctx.resolveEnemyPhysics(boss, dt, room, { ignoreOneWay });
  boss.grounded = move.grounded;

  if (boss.state === 'leap_air' && ((!wasGrounded && move.grounded) || boss.stateTimer <= 0)) {
    triggerBossLeapSlam(ctx, boss, room, player, playerBounds, playerCenter, playerAlive);
  }

  if (
    boss.state === 'charge_dash' &&
    (move.hitWallLeft || move.hitWallRight || boss.stateTimer <= 0)
  ) {
    ctx.bus.emit('camera:shake', {
      intensity: 5.5,
      durationMs: 150,
      dirX: boss.facing,
    });
    boss.bossSubStep -= 1;
    boss.facing = (-boss.facing) as Direction;
    if (boss.bossSubStep > 0) {
      const reboundDur = enforceTelegraphFloor(0.34, TELEGRAPH_FLOORS.STANDARD_SEC);
      boss.state = 'charge_telegraph';
      boss.stateTimer = reboundDur;
      boss.telegraphTimer = reboundDur;
      boss.telegraphDuration = reboundDur;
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
        x: boss.x + boss.w * 0.5,
        y: boss.y - 10,
        kind: 'charge',
      });
    } else {
      boss.vx = 0;
      boss.state = 'idle';
      boss.stateTimer = 0.55;
    }
  }
}
