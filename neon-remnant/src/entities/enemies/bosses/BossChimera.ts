import { aabbOverlap } from '../../../combat/Physics';
import {
  BOSS_CHIMERA_CANISTER_CONFIG,
  ENEMY_STATS,
  PALETTE,
  PHYSICS,
  TELEGRAPH_FLOORS,
  TILE_SIZE,
  enforceTelegraphFloor,
} from '../../../core/Config';
import type {
  AABB,
  Direction,
  ProjectileEntity,
  RoomInstance,
  Vec2,
} from '../../../types/game';
import type { Player } from '../../Player';
import {
  POISON_CANISTER_GRAVITY,
  BOSS_CHIMERA_SLAM_SHOCKWAVE_RADIUS,
  getCenterOf,
  moveToward,
  clamp,
  type EnemyRuntime,
  type EnemyContext,
} from '../EnemyRuntimeTypes';

// ==========================================================================
// v5.0 ACT II BOSS — CHIMERA-04 腐殖炼金母体
// ==========================================================================


export function updateBossChimera(
  ctx: EnemyContext,
  boss: EnemyRuntime,
  dt: number,
  room: RoomInstance,
  player: Player,
  playerBounds: AABB,
  playerCenter: Vec2,
  playerAlive: boolean,
): void {
  const stats = ENEMY_STATS.boss_chimera;
  const isP2 = boss.bossPhase === 2;
  const center = getCenterOf(boss);
  const dx = playerCenter.x - center.x;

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
        if (boss.bossPhase === 1 && boss.hp > 0 && boss.hp <= boss.maxHp * stats.phase2Ratio) {
          ctx.triggerBossPhase2(boss);
        } else {
          boss.state = 'idle';
          boss.stateTimer = isP2 ? 0.24 : 0.5;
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
        // Phase 2 opens immediately with Spore Swarm + Toxic Geysers!
        boss.state = 'swarm_telegraph';
        boss.stateTimer = 0.52;
        boss.telegraphTimer = 0.52;
        boss.telegraphDuration = 0.52;
        boss.telegraphType = 'explode';
        boss.telegraphKind = 'explode';
        boss.telegraphRadius = 96;
        ctx.bus.emit('enemy:attack_sfx', {
          enemyType: boss.type,
          kind: 'chimera_roar',
          x: center.x,
          y: center.y,
        });
      }
      break;
    }

    case 'idle': {
      if (!playerAlive) {
        boss.vx = moveToward(boss.vx, 0, 340 * dt);
        break;
      }
      boss.facing = dx >= 0 ? 1 : -1;
      // v7.0 Tighten Phase 2 mid-range pressure so player must push in for melee
      const stalkSpeed = isP2 ? stats.speed * 1.32 : stats.speed * 0.94;
      const closeThreshold = isP2 ? 72 : 95;
      if (Math.abs(dx) > closeThreshold) {
        boss.vx = moveToward(boss.vx, boss.facing * stalkSpeed, 480 * dt);
      } else {
        boss.vx = moveToward(boss.vx, 0, 420 * dt);
      }

      boss.stateTimer -= dt;
      if (boss.stateTimer <= 0) {
        chooseNextChimeraAttack(ctx, boss, room, playerCenter);
      }
      break;
    }

    // Pattern 0: Furious 3-Hit Claw Rush
    case 'claw_telegraph': {
      boss.vx = moveToward(boss.vx, 0, 520 * dt);
      boss.stateTimer -= dt;
      boss.telegraphTimer = Math.max(0, boss.stateTimer);
      const clawDisp = ctx.computeDeceleratedDisplacement(
        (isP2 ? 290 : 245) + boss.bossSubStep * 28,
        95,
        440,
        isP2 ? 0.17 : 0.2,
      );
      ctx.applyHorizontalLungeTelegraph(
        boss,
        room,
        boss.facing,
        clawDisp,
        boss.facing > 0 ? 44 : 42,
      );
      if (boss.stateTimer <= 0) {
        ctx.clearTelegraphMeta(boss);
        boss.state = 'claw_rush';
        boss.stateTimer = isP2 ? 0.17 : 0.2;
        boss.bossSubHitPlayer = false;
        boss.vx = boss.facing * ((isP2 ? 290 : 245) + boss.bossSubStep * 28);
        ctx.bus.emit('camera:shake', {
          intensity: boss.bossSubStep === 2 ? 5.2 : 3.0,
          durationMs: 100,
          dirX: boss.facing,
        });
      }
      break;
    }

    case 'claw_rush': {
      boss.stateTimer -= dt;
      boss.vx = moveToward(boss.vx, boss.facing * 95, 440 * dt);

      if (playerAlive && !boss.bossSubHitPlayer) {
        const clawRect: AABB = {
          x: boss.facing > 0 ? boss.x + boss.w * 0.3 : boss.x - 42,
          y: boss.y + 4,
          w: boss.w * 0.7 + 44,
          h: boss.h - 4,
        };
        if (aabbOverlap(clawRect, playerBounds)) {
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
          boss.state = 'claw_telegraph';
          boss.stateTimer = followDur;
          boss.telegraphTimer = followDur;
          boss.telegraphDuration = followDur;
          boss.telegraphType = 'exclaim';
          boss.telegraphKind = 'charge';
          boss.telegraphUnparryable = false;
          const followClawDisp = ctx.computeDeceleratedDisplacement(
            (isP2 ? 290 : 245) + boss.bossSubStep * 28,
            95,
            440,
            isP2 ? 0.17 : 0.2,
          );
          ctx.applyHorizontalLungeTelegraph(
            boss,
            room,
            boss.facing,
            followClawDisp,
            boss.facing > 0 ? 44 : 42,
          );
        } else {
          boss.state = 'idle';
          boss.stateTimer = isP2 ? 0.24 : 0.6;
        }
      }
      break;
    }

    // Pattern 1 (v8.0 Probabilistic Mixed Throw): each throw independently 35% dark-red unparryable bio-core
    // capped at max 2 per 3-throw volley AND max 2 consecutive, with 0.26s red-core pause telegraph!
    case 'canister_telegraph': {
      boss.vx = moveToward(boss.vx, 0, 520 * dt);
      boss.facing = dx >= 0 ? 1 : -1;
      boss.stateTimer -= dt;
      boss.telegraphTimer = Math.max(0, boss.stateTimer);
      if (boss.stateTimer <= 0) {
        ctx.clearTelegraphMeta(boss);
        boss.state = 'canister_throw';
        boss.chimeraThrowRemaining = BOSS_CHIMERA_CANISTER_CONFIG.TOTAL_COUNT;
        boss.chimeraThrowIndex = 0;
        boss.chimeraVolleyBioCores = 0;
        ctx.armNextChimeraThrow(boss, playerCenter, true);
      }
      break;
    }

    case 'canister_throw': {
      boss.vx = moveToward(boss.vx, 0, 520 * dt);
      boss.facing = dx >= 0 ? 1 : -1;
      boss.chimeraThrowTimer -= dt;
      if (boss.telegraphTimer > 0) {
        boss.telegraphTimer = Math.max(0, boss.chimeraThrowTimer);
        boss.telegraphDir = boss.facing;
        boss.telegraphTargetX = playerCenter.x;
        boss.telegraphTargetY = playerCenter.y;
      }

      if (boss.chimeraThrowRemaining > 0 && boss.chimeraThrowTimer <= 0) {
        const idx = boss.chimeraThrowIndex;
        const isBioCore = boss.chimeraNextIsBioCore;
        boss.chimeraNextIsBioCore = false;
        const launchX = center.x + boss.facing * 14;
        const launchY = boss.y + 10;
        const spreadOffsets = [-46, 0, 46];
        const offX = isBioCore ? 0 : spreadOffsets[idx % spreadOffsets.length];
        const targetX = clamp(
          playerCenter.x + offX,
          TILE_SIZE + 20,
          room.width - TILE_SIZE - 20,
        );
        const targetY = playerCenter.y + 12;
        const distX = targetX - launchX;
        const distY = targetY - launchY;
        const flightT = clamp(Math.abs(distX) / 215 + 0.28, 0.46, 0.88);
        const launchVx = clamp(distX / flightT, -295, 295);
        const launchVy = clamp(
          (distY - 0.5 * POISON_CANISTER_GRAVITY * flightT * flightT) / flightT,
          -450,
          -200,
        );

        if (isBioCore) {
          boss.chimeraVolleyBioCores += 1;
          ctx.commitUnparryableShotOutcome(boss, true);
          const bioCoreProj: ProjectileEntity = {
            id: `chimera_biocore_${++ctx.projSeq}`,
            owner: 'enemy',
            kind: 'poison_canister',
            ownerId: boss.id,
            x: launchX - 8,
            y: launchY - 8,
            vx: launchVx,
            vy: launchVy,
            w: 16,
            h: 16,
            damage: ctx.scaledDamage(boss, 24),
            color: BOSS_CHIMERA_CANISTER_CONFIG.BIOCORE_COLOR,
            gravity: POISON_CANISTER_GRAVITY,
            canDeflect: false,
            unparryable: true,
            bioCore: true,
            isToxicCanister: false,
            life: 2.8,
            maxLife: 2.8,
            hitIds: new Set<string>(),
          };
          ctx.projectileSourceEnemy.set(bioCoreProj, boss);
          ctx.projectiles.push(bioCoreProj);

          ctx.bus.emit('boss:biocore_throw', {
            bossId: boss.id,
            x: launchX,
            y: launchY,
            targetX,
            targetY,
            index: idx,
          });
          ctx.bus.emit('enemy:attack_sfx', {
            enemyType: boss.type,
            kind: 'biocore_throw',
            x: launchX,
            y: launchY,
          });
        } else {
          ctx.commitUnparryableShotOutcome(boss, false);
          const canisterProj: ProjectileEntity = {
            id: `chimera_canister_${++ctx.projSeq}`,
            owner: 'enemy',
            kind: 'poison_canister',
            ownerId: boss.id,
            x: launchX - 7,
            y: launchY - 7,
            vx: launchVx,
            vy: launchVy,
            w: 14,
            h: 14,
            damage: ctx.scaledDamage(boss, 20),
            color: PALETTE.ACID_GREEN,
            gravity: POISON_CANISTER_GRAVITY,
            canDeflect: true,
            unparryable: false,
            bioCore: false,
            isToxicCanister: true,
            staggerPower: BOSS_CHIMERA_CANISTER_CONFIG.REFLECTED_STAGGER_PER_CANISTER,
            life: 2.8,
            maxLife: 2.8,
            hitIds: new Set<string>(),
          };
          ctx.projectileSourceEnemy.set(canisterProj, boss);
          ctx.projectiles.push(canisterProj);

          ctx.bus.emit('enemy:attack_sfx', {
            enemyType: boss.type,
            kind: 'chimera_lob',
            x: launchX,
            y: launchY,
          });
        }

        boss.squash.impulse(0.86, 1.18);
        boss.chimeraThrowIndex += 1;
        boss.chimeraThrowRemaining -= 1;

        if (boss.chimeraThrowRemaining > 0) {
          ctx.armNextChimeraThrow(boss, playerCenter, false);
        } else {
          ctx.clearTelegraphMeta(boss);
          boss.state = 'canister_recover';
          boss.stateTimer = isP2 ? 0.24 : 0.52;
        }
      }
      break;
    }

    case 'canister_recover': {
      boss.vx = moveToward(boss.vx, 0, 500 * dt);
      boss.stateTimer -= dt;
      if (boss.stateTimer <= 0) {
        boss.state = 'idle';
        boss.stateTimer = isP2 ? 0.22 : 0.48;
      }
      break;
    }

    // Pattern 2: Acid Leap Slam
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
        boss.vy = isP2 ? -530 : -490;
        const jumpDx = (boss.telegraphTargetX ?? playerCenter.x) - center.x;
        boss.vx = clamp(jumpDx * 1.38, -295, 295);
        boss.grounded = false;
      }
      break;
    }

    case 'leap_air': {
      ignoreOneWay = true;
      boss.stateTimer -= dt;
      if (boss.vy > 0) {
        boss.vy = Math.min(PHYSICS.MAX_FALL_SPEED * 1.25, boss.vy + PHYSICS.GRAVITY * 0.65 * dt);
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
        boss.stateTimer = isP2 ? 0.22 : 0.56;
      }
      break;
    }

    // Pattern 3 (Phase 2 Only): Spore Swarm + 3 Telegraphed Toxic Geysers
    case 'swarm_telegraph': {
      boss.vx = moveToward(boss.vx, 0, 520 * dt);
      boss.stateTimer -= dt;
      boss.telegraphTimer = Math.max(0, boss.stateTimer);
      if (boss.stateTimer <= 0) {
        ctx.clearTelegraphMeta(boss);

        // Summon Spore Kamikaze adds capped strictly at 2 living adds at once
        const livingSpores = ctx.enemies.filter(
          (e) => !e.dead && e.type === 'spore_kamikaze' && e.state !== 'volatile_countdown',
        ).length;
        const toSpawn = Math.max(0, 2 - livingSpores);
        const floorY = boss.y + boss.h;
        for (let s = 0; s < toSpawn; s++) {
          const side = s === 0 ? -1 : 1;
          const sx = clamp(center.x + side * 84, TILE_SIZE + 28, room.width - TILE_SIZE - 28);
          ctx.spawnAmbientEnemy({ type: 'spore_kamikaze', x: sx, y: floorY }, room);
        }

        // Erupt 3 telegraphed poison_geyser floor columns!
        const geyserXs = [
          clamp(playerCenter.x - 95, TILE_SIZE + 24, room.width - TILE_SIZE - 24),
          clamp(playerCenter.x, TILE_SIZE + 24, room.width - TILE_SIZE - 24),
          clamp(playerCenter.x + 95, TILE_SIZE + 24, room.width - TILE_SIZE - 24),
        ];
        const geyserW = 28;
        const geyserH = 112;
        for (let g = 0; g < geyserXs.length; g++) {
          ctx.projectiles.push({
            id: `chimera_geyser_${++ctx.projSeq}`,
            owner: 'enemy',
            kind: 'poison_geyser',
            ownerId: boss.id,
            x: geyserXs[g] - geyserW * 0.5,
            y: Math.max(TILE_SIZE, floorY - geyserH),
            vx: 0,
            vy: 0,
            w: geyserW,
            h: geyserH,
            damage: ctx.scaledDamage(boss, 22),
            color: PALETTE.ACID_GREEN,
            delayTimer: 0.62,
            life: 0.45,
            maxLife: 0.45,
            piercing: true,
            hitIds: new Set<string>(),
          });
        }

        ctx.bus.emit('camera:shake', { intensity: 6.5, durationMs: 240, dirY: -1 });
        boss.state = 'swarm_recover';
        boss.stateTimer = 0.36;
      }
      break;
    }

    case 'swarm_recover': {
      boss.vx = moveToward(boss.vx, 0, 500 * dt);
      boss.stateTimer -= dt;
      if (boss.stateTimer <= 0) {
        boss.state = 'idle';
        boss.stateTimer = 0.24;
      }
      break;
    }
  }

  const wasGrounded = boss.grounded;
  boss.vy = Math.min(PHYSICS.MAX_FALL_SPEED * 1.25, boss.vy + PHYSICS.GRAVITY * dt);
  const move = ctx.resolveEnemyPhysics(boss, dt, room, { ignoreOneWay });
  boss.grounded = move.grounded;

  if (boss.state === 'leap_air' && ((!wasGrounded && move.grounded) || boss.stateTimer <= 0)) {
    triggerChimeraLeapSlam(ctx, boss, room, player, playerBounds, playerCenter, playerAlive);
  }
}

export function chooseNextChimeraAttack(
  ctx: EnemyContext,
  boss: EnemyRuntime,
  room: RoomInstance,
  playerCenter: Vec2,
): void {
  const isP2 = boss.bossPhase === 2;
  const center = getCenterOf(boss);
  const absDx = Math.abs(playerCenter.x - center.x);
  const pool = isP2 ? [0, 1, 2, 3] : [0, 1, 2];

  let chosen: number;
  if (absDx < 120 && boss.bossLastPattern !== 0) {
    chosen = 0;
  } else if (isP2 && absDx >= 120 && absDx <= 280 && boss.bossLastPattern === 1) {
    // Tighten Phase 2 mid-range spacing: after throwing canisters, immediately close gap with leap slam!
    chosen = 2;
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
      boss.state = 'claw_telegraph';
      boss.bossSubStep = 0;
      boss.stateTimer = dur;
      boss.telegraphTimer = dur;
      boss.telegraphDuration = dur;
      boss.telegraphType = 'exclaim';
      boss.telegraphKind = 'charge';
      boss.telegraphUnparryable = false;
      const clawDisp = ctx.computeDeceleratedDisplacement(
        isP2 ? 290 : 245,
        95,
        440,
        isP2 ? 0.17 : 0.2,
      );
      ctx.applyHorizontalLungeTelegraph(
        boss,
        room,
        boss.facing,
        clawDisp,
        boss.facing > 0 ? 44 : 42,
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
      const dur = enforceTelegraphFloor(isP2 ? 0.38 : 0.46, TELEGRAPH_FLOORS.STANDARD_SEC);
      boss.state = 'canister_telegraph';
      boss.stateTimer = dur;
      boss.telegraphTimer = dur;
      boss.telegraphDuration = dur;
      boss.telegraphType = 'acid';
      boss.telegraphKind = 'acid';
      boss.telegraphDir = boss.facing;
      boss.telegraphUnparryable = false;
      boss.telegraphTargetX = playerCenter.x;
      boss.telegraphTargetY = playerCenter.y;
      ctx.bus.emit('enemy:telegraph', {
        enemyId: boss.id,
        enemyType: boss.type,
        x: center.x,
        y: boss.y - 10,
        kind: 'acid',
      });
      break;
    }
    case 2: {
      const dur = enforceTelegraphFloor(isP2 ? 0.36 : 0.42, TELEGRAPH_FLOORS.STANDARD_SEC);
      const lockX = clamp(
        playerCenter.x,
        TILE_SIZE + boss.w * 0.5,
        room.width - TILE_SIZE - boss.w * 0.5,
      );
      const lockY = ctx.findFloorYBelow(room, lockX, playerCenter.y);
      const slamWidth = boss.w + 56;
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
      boss.telegraphRadius = 52;
      boss.showShockwaveArrows = true;
      boss.shockwaveArrowSpan = Math.max(24, BOSS_CHIMERA_SLAM_SHOCKWAVE_RADIUS - slamHalfW);
      ctx.bus.emit('enemy:telegraph', {
        enemyId: boss.id,
        enemyType: boss.type,
        x: center.x,
        y: boss.y - 10,
        kind: 'slam',
      });
      break;
    }
    case 3: {
      boss.state = 'swarm_telegraph';
      boss.stateTimer = 0.55;
      boss.telegraphTimer = 0.55;
      boss.telegraphDuration = 0.55;
      boss.telegraphType = 'explode';
      boss.telegraphKind = 'explode';
      boss.telegraphRadius = 96;
      ctx.bus.emit('enemy:telegraph', {
        enemyId: boss.id,
        enemyType: boss.type,
        x: center.x,
        y: boss.y - 10,
        kind: 'explode',
      });
      ctx.bus.emit('enemy:attack_sfx', {
        enemyType: boss.type,
        kind: 'chimera_roar',
        x: center.x,
        y: center.y,
      });
      break;
    }
  }
}

export function triggerChimeraLeapSlam(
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
  const waveColor = isP2 ? PALETTE.NEON_MAGENTA : PALETTE.ACID_GREEN;
  const waveSpeed = isP2 ? 300 : 250;

  ctx.clearTelegraphMeta(boss);
  boss.vx = 0;
  boss.state = 'leap_recover';
  boss.stateTimer = isP2 ? 0.26 : 0.46;

  ctx.bus.emit('combat:shockwave', {
    x: center.x,
    y: floorY - 2,
    radius: BOSS_CHIMERA_SLAM_SHOCKWAVE_RADIUS,
    color: waveColor,
  });
  ctx.bus.emit('vfx:ground_crack', {
    x: center.x,
    y: floorY,
    facing: boss.facing,
    width: 104,
    color: waveColor,
    durationMs: 750,
  });
  ctx.bus.emit('camera:shake', { intensity: 7.5, durationMs: 240, dirY: 1 });
  ctx.spawnAcidPool(room, center.x, floorY, 'enemy', boss);

  if (playerAlive) {
    const slamRect: AABB = {
      x: boss.x - 28,
      y: boss.y + 8,
      w: boss.w + 56,
      h: boss.h - 4,
    };
    if (aabbOverlap(slamRect, playerBounds)) {
      const kbDir: Direction = playerCenter.x >= center.x ? 1 : -1;
      player.takeDamage(ctx.scaledDamage(boss, ENEMY_STATS.boss_chimera.damage + 2), kbDir);
    }
  }

  const dirs: Direction[] = [-1, 1];
  for (const dir of dirs) {
    ctx.projectiles.push({
      id: `chimera_wave_${++ctx.projSeq}`,
      owner: 'enemy',
      kind: 'boss_wave',
      x: center.x + dir * 22 - 11,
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
}
