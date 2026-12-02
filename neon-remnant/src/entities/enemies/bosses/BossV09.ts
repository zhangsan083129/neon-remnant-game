import { aabbOverlap, raycastSolid } from '../../../combat/Physics';
import {
  BOSS_CHIMERA_CANISTER_CONFIG,
  BOSS_V09_CANOPY_CONFIG,
  ENEMY_STATS,
  PALETTE,
  PHYSICS,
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
  moveToward,
  clamp,
  type EnemyRuntime,
  type EnemyContext,
} from '../EnemyRuntimeTypes';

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
        boss.facing > 0 ? 44 : 40,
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
          x: boss.facing > 0 ? boss.x + boss.w * 0.35 : boss.x - 40,
          y: boss.y + 2,
          w: 44 + boss.w * 0.65,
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
            boss.facing > 0 ? 44 : 40,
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
      ctx.applyHorizontalLungeTelegraph(
        boss,
        room,
        boss.facing,
        slashDisp,
        boss.facing > 0 ? 44 : 40,
      );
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
