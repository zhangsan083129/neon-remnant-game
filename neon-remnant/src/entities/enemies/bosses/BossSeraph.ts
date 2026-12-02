import { aabbOverlap, raycastSolid } from '../../../combat/Physics';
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
  RoomInstance,
  Vec2,
} from '../../../types/game';
import type { Player } from '../../Player';
import {
  getCenterOf,
  moveToward,
  clamp,
  type EnemyRuntime,
  type EnemyContext,
} from '../EnemyRuntimeTypes';

// ==========================================================================
// v5.0 ACT III FINAL BOSS — SERAPH-PRIME 零号炽天使
// ==========================================================================


export function updateBossSeraph(
  ctx: EnemyContext,
  boss: EnemyRuntime,
  dt: number,
  room: RoomInstance,
  player: Player,
  playerBounds: AABB,
  playerCenter: Vec2,
  getPlayerFacing: () => Direction,
  playerAlive: boolean,
): void {
  const stats = ENEMY_STATS.boss_seraph;
  const isP2 = boss.bossPhase === 2;
  const center = getCenterOf(boss);
  const dx = playerCenter.x - center.x;

  let airborneNoGravity = false;

  switch (boss.state) {
    case 'staggered': {
      boss.parryStance = false;
      boss.phaseAlpha = 1;
      clearSeraphPrisms(ctx, boss);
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
          boss.stateTimer = isP2 ? 0.32 : 0.5;
        }
      }
      break;
    }

    case 'stunned': {
      boss.parryStance = false;
      boss.phaseAlpha = 1;
      boss.vx = moveToward(boss.vx, 0, 500 * dt);
      boss.stateTimer -= dt;
      if (boss.stateTimer <= 0) {
        ctx.triggerPoiseWakeup(boss, room, playerCenter, playerAlive);
        boss.state = 'idle';
        boss.stateTimer = isP2 ? 0.3 : 0.48;
      }
      break;
    }

    case 'phase_transition': {
      boss.parryStance = false;
      boss.wingsActive = true;
      boss.phaseAlpha = 1;
      clearSeraphPrisms(ctx, boss);
      boss.vx = moveToward(boss.vx, 0, 500 * dt);
      boss.stateTimer -= dt;
      boss.telegraphTimer = Math.max(0, boss.stateTimer);
      if (boss.stateTimer <= 0) {
        ctx.clearTelegraphMeta(boss);
        // Phase 2 opens with Dimensional Judgment Cut + Starfall Meteors!
        startSeraphJudgment(ctx, boss, room, playerCenter);
      }
      break;
    }

    case 'idle': {
      boss.parryStance = false;
      boss.phaseAlpha = 1;
      if (!playerAlive) {
        boss.vx = moveToward(boss.vx, 0, 360 * dt);
        break;
      }
      boss.facing = dx >= 0 ? 1 : -1;
      const stalkSpeed = isP2 ? stats.speed * 1.15 : stats.speed * 0.9;
      if (Math.abs(dx) > 100) {
        boss.vx = moveToward(boss.vx, boss.facing * stalkSpeed, 480 * dt);
      } else {
        boss.vx = moveToward(boss.vx, 0, 480 * dt);
      }

      boss.stateTimer -= dt;
      if (boss.stateTimer <= 0) {
        chooseNextSeraphAttack(ctx, boss, room, playerBounds, playerCenter, getPlayerFacing);
      }
      break;
    }

    // Pattern 0: Blink 3-Hit Afterimage Slash (v7.0 locked blinkTargetX/Y beacon + >=0.36s/0.32s floor!)
    case 'blink_out': {
      airborneNoGravity = true;
      boss.vx = 0;
      boss.vy = 0;
      boss.phaseAlpha = 0.25;
      boss.stateTimer -= dt;
      boss.telegraphTimer = Math.max(0, boss.stateTimer);
      if (boss.stateTimer <= 0) {
        if (boss.blinkTargetX !== undefined && boss.blinkTargetY !== undefined) {
          const tx = boss.blinkTargetX - boss.w * 0.5;
          const ty = boss.blinkTargetY - boss.h * 0.5;
          if (ctx.isSafeTeleportRect(room, tx, ty, boss.w, boss.h)) {
            boss.x = tx;
            boss.y = ty;
          }
        } else if (playerAlive) {
          const preferBehind = boss.bossSubStep % 2 === 0;
          const dest = findSafeSeraphBlinkPos(
    ctx,
            room,
            boss,
            playerBounds,
            playerCenter,
            getPlayerFacing(),
            preferBehind,
          );
          boss.x = dest.x;
          boss.y = dest.y;
        }
        boss.blinkTargetX = undefined;
        boss.blinkTargetY = undefined;
        const nc = getCenterOf(boss);
        boss.facing = playerCenter.x >= nc.x ? 1 : -1;
        boss.phaseAlpha = 1;
        const ambushFloor = isP2
          ? TELEGRAPH_FLOORS.BOSS_P2_BLINK_AMBUSH_SEC
          : TELEGRAPH_FLOORS.BLINK_AMBUSH_SEC;
        const slashDur = enforceTelegraphFloor(ambushFloor, ambushFloor);
        boss.state = 'blink_telegraph';
        boss.stateTimer = slashDur;
        boss.telegraphTimer = slashDur;
        boss.telegraphDuration = slashDur;
        boss.telegraphType = 'exclaim';
        boss.telegraphKind = 'charge';
        boss.telegraphUnparryable = false;
        const blinkSlashDisp = ctx.computeDeceleratedDisplacement(
          isP2 ? 380 : 335,
          120,
          560,
          isP2 ? 0.16 : 0.19,
        );
        ctx.applyHorizontalLungeTelegraph(boss, room, boss.facing, blinkSlashDisp, 42);
        boss.squash.impulse(0.84, 1.2);
        ctx.bus.emit('enemy:attack_sfx', {
          enemyType: boss.type,
          kind: 'seraph_blink',
          x: nc.x,
          y: nc.y,
        });
        ctx.bus.emit('enemy:telegraph', {
          enemyId: boss.id,
          enemyType: boss.type,
          x: nc.x,
          y: boss.y - 10,
          kind: 'exclaim',
        });
      }
      break;
    }

    case 'blink_telegraph': {
      boss.vx = moveToward(boss.vx, 0, 620 * dt);
      boss.stateTimer -= dt;
      boss.telegraphTimer = Math.max(0, boss.stateTimer);
      const blinkSlashDisp = ctx.computeDeceleratedDisplacement(
        isP2 ? 380 : 335,
        120,
        560,
        isP2 ? 0.16 : 0.19,
      );
      ctx.applyHorizontalLungeTelegraph(boss, room, boss.facing, blinkSlashDisp, 42);
      if (boss.stateTimer <= 0) {
        ctx.clearTelegraphMeta(boss);
        boss.state = 'blink_slash';
        boss.stateTimer = isP2 ? 0.16 : 0.19;
        boss.bossSubHitPlayer = false;
        boss.vx = boss.facing * (isP2 ? 380 : 335);
        ctx.bus.emit('enemy:attack_sfx', {
          enemyType: boss.type,
          kind: 'ronin_slash',
          x: center.x,
          y: center.y,
        });
        ctx.bus.emit('camera:shake', {
          intensity: boss.bossSubStep === 2 ? 5 : 3.2,
          durationMs: 100,
          dirX: boss.facing,
        });
      }
      break;
    }

    case 'counter_windup': {
      // v7.0 Fair 0.28s counter-charge flash window before counter_slash!
      boss.parryStance = false;
      boss.vx = moveToward(boss.vx, 0, 620 * dt);
      boss.stateTimer -= dt;
      boss.counterWindupTimer = Math.max(0, boss.stateTimer);
      boss.telegraphTimer = Math.max(0, boss.stateTimer);
      const counterDisp = ctx.computeDeceleratedDisplacement(390, 120, 560, 0.24);
      ctx.applyHorizontalLungeTelegraph(boss, room, boss.facing, counterDisp, 42);
      if (boss.stateTimer <= 0) {
        boss.counterWindupTimer = 0;
        boss.counterWindupMax = 0;
        ctx.clearTelegraphMeta(boss);
        boss.state = 'counter_slash';
        boss.stateTimer = 0.24;
        boss.bossSubHitPlayer = false;
        boss.vx = boss.facing * 390;
        ctx.bus.emit('enemy:attack_sfx', {
          enemyType: boss.type,
          kind: 'ronin_slash',
          x: center.x,
          y: center.y,
        });
        boss.squash.impulse(1.26, 0.8);
      }
      break;
    }

    case 'blink_slash':
    case 'counter_slash': {
      boss.parryStance = false;
      boss.stateTimer -= dt;
      boss.vx = moveToward(boss.vx, boss.facing * 120, 560 * dt);

      if (playerAlive && !boss.bossSubHitPlayer) {
        const slashRect: AABB = {
          x: boss.facing > 0 ? boss.x + 4 : boss.x - 42,
          y: boss.y,
          w: boss.w + 38,
          h: boss.h,
        };
        if (aabbOverlap(slashRect, playerBounds)) {
          const dmg = ctx.scaledDamage(
            boss,
            boss.state === 'counter_slash' || boss.bossSubStep === 2
              ? stats.damage + 4
              : stats.damage,
          );
          if (player.takeDamage(dmg, boss.facing)) {
            boss.bossSubHitPlayer = true;
          }
        }
      }

      if (boss.stateTimer <= 0) {
        if (boss.state === 'blink_slash' && boss.bossSubStep + 1 < 3) {
          boss.bossSubStep += 1;
          const preferBehind = boss.bossSubStep % 2 === 0;
          const dest = playerAlive
            ? findSafeSeraphBlinkPos(
    ctx,
                room,
                boss,
                playerBounds,
                playerCenter,
                getPlayerFacing(),
                preferBehind,
              )
            : { x: boss.x, y: boss.y };
          boss.blinkTargetX = dest.x + boss.w * 0.5;
          boss.blinkTargetY = dest.y + boss.h * 0.5;
          boss.state = 'blink_out';
          boss.stateTimer = 0.22;
          boss.telegraphTimer = 0.22;
          boss.telegraphDuration = 0.22;
          boss.telegraphType = 'blink_ambush';
          boss.telegraphKind = 'blink_ambush';
          boss.telegraphTargetX = boss.blinkTargetX;
          boss.telegraphTargetY = boss.blinkTargetY;
          boss.phaseAlpha = 0.25;
          boss.vx = 0;
          ctx.bus.emit('enemy:attack_sfx', {
            enemyType: boss.type,
            kind: 'seraph_blink',
            x: center.x,
            y: center.y,
          });
        } else {
          boss.state = 'idle';
          boss.stateTimer = isP2 ? 0.36 : 0.56;
        }
      }
      break;
    }

    // Pattern 1: Aerial Crisscross Crescent Barrage (2 waves of crescents; P2 wave-2 center unparryable)
    case 'aerial_ascend': {
      airborneNoGravity = true;
      const targetY = clamp(room.height - TILE_SIZE * 5.2, TILE_SIZE + 16, room.height - 150);
      const targetX = clamp(room.width * 0.5 - boss.w * 0.5, TILE_SIZE + 24, room.width - TILE_SIZE - boss.w - 24);
      boss.vx = clamp((targetX - boss.x) * 4.2, -320, 320);
      boss.vy = clamp((targetY - boss.y) * 4.5, -340, 260);
      boss.facing = playerCenter.x >= center.x ? 1 : -1;
      boss.stateTimer -= dt;
      boss.telegraphTimer = Math.max(0, boss.stateTimer);
      if (boss.stateTimer <= 0) {
        ctx.clearTelegraphMeta(boss);
        boss.state = 'aerial_barrage';
        boss.stateTimer = 0.34;
        boss.bossSubStep = 0;
        boss.vx = 0;
        boss.vy = 0;
        fireSeraphCrescentWave(ctx, boss, playerCenter, 0);
        if (isP2) {
          // Phase 2 Wave 2 contains an unparryable central crescent core: expose warning + alert SFX
          boss.telegraphTimer = 0.34;
          boss.telegraphDuration = 0.34;
          boss.telegraphType = 'exclaim';
          boss.telegraphKind = 'exclaim';
          boss.telegraphDir = boss.facing;
          boss.telegraphUnparryable = true;
          ctx.emitUnparryableAlert(boss, center.x, center.y);
        }
      }
      break;
    }

    case 'aerial_barrage': {
      airborneNoGravity = true;
      boss.vx = 0;
      boss.vy = Math.sin(boss.animTime * 6) * 14;
      boss.facing = playerCenter.x >= center.x ? 1 : -1;
      boss.stateTimer -= dt;
      if (boss.telegraphTimer > 0) {
        boss.telegraphTimer = Math.max(0, boss.stateTimer);
        boss.telegraphDir = boss.facing;
      }
      if (boss.stateTimer <= 0) {
        boss.bossSubStep += 1;
        if (boss.bossSubStep < 2) {
          ctx.clearTelegraphMeta(boss);
          fireSeraphCrescentWave(ctx, boss, playerCenter, 1);
          boss.stateTimer = 0.42;
        } else {
          ctx.clearTelegraphMeta(boss);
          boss.state = 'idle';
          boss.stateTimer = isP2 ? 0.4 : 0.62;
        }
      }
      break;
    }

    // Pattern 2: Dual Laser Prism Array
    case 'prism_telegraph': {
      airborneNoGravity = true;
      boss.vx = moveToward(boss.vx, 0, 520 * dt);
      boss.vy = Math.sin(boss.animTime * 5) * 10;
      boss.stateTimer -= dt;
      boss.telegraphTimer = Math.max(0, boss.stateTimer);
      const progress =
        boss.telegraphDuration > 0
          ? clamp(1 - boss.telegraphTimer / boss.telegraphDuration, 0, 1)
          : 1;
      for (const bid of boss.prismBeamIds) {
        const beam = ctx.laserBeams.find((b) => b.id === bid);
        if (beam) {
          beam.progress = progress;
          beam.thickness = 2.5 + progress * 3.5;
        }
      }
      if (boss.stateTimer <= 0) {
        ctx.clearTelegraphMeta(boss);
        boss.state = 'prism_active';
        boss.stateTimer = 0.48;
        for (const bid of boss.prismBeamIds) {
          const beam = ctx.laserBeams.find((b) => b.id === bid);
          if (beam) {
            beam.phase = 'active';
            beam.progress = 0;
            beam.thickness = 18;
            beam.damage = ctx.scaledDamage(boss, 26);
          }
        }
        ctx.bus.emit('audio:laser_fire', {
          isBoss: true,
          x: center.x,
          y: center.y,
          phase: 'active',
        });
        ctx.bus.emit('camera:shake', { intensity: 6.5, durationMs: 400 });
      }
      break;
    }

    case 'prism_active': {
      airborneNoGravity = true;
      boss.vx = 0;
      boss.vy = 0;
      boss.stateTimer -= dt;
      const p = clamp(1 - boss.stateTimer / 0.48, 0, 1);
      for (const bid of boss.prismBeamIds) {
        const beam = ctx.laserBeams.find((b) => b.id === bid);
        if (beam) beam.progress = p;
      }
      if (boss.stateTimer <= 0) {
        boss.state = 'prism_fade';
        boss.stateTimer = 0.22;
        for (const bid of boss.prismBeamIds) {
          const beam = ctx.laserBeams.find((b) => b.id === bid);
          if (beam) {
            beam.phase = 'fade';
            beam.damage = 0;
            beam.progress = 0;
          }
        }
      }
      break;
    }

    case 'prism_fade': {
      boss.vx = 0;
      boss.stateTimer -= dt;
      const p = clamp(1 - boss.stateTimer / 0.22, 0, 1);
      for (const bid of boss.prismBeamIds) {
        const beam = ctx.laserBeams.find((b) => b.id === bid);
        if (beam) {
          beam.progress = p;
          beam.thickness = Math.max(2, 18 * (1 - p));
        }
      }
      if (boss.stateTimer <= 0) {
        clearSeraphPrisms(ctx, boss);
        boss.state = 'idle';
        boss.stateTimer = isP2 ? 0.38 : 0.55;
      }
      break;
    }

    // Pattern 3: Golden Parry Stance (1.25s — Hammer shatters for +65 Stagger!)
    case 'parry_stance': {
      boss.parryStance = true;
      boss.vx = moveToward(boss.vx, 0, 560 * dt);
      boss.stateTimer -= dt;
      boss.telegraphTimer = Math.max(0, boss.stateTimer);
      if (boss.stateTimer <= 0) {
        boss.parryStance = false;
        ctx.clearTelegraphMeta(boss);
        boss.state = 'idle';
        boss.stateTimer = isP2 ? 0.3 : 0.46;
      }
      break;
    }

    // Pattern 4 (Phase 2 Only): Dimensional Judgment Cut + 3 Unparryable Starfall Meteors
    case 'judgment_telegraph': {
      airborneNoGravity = true;
      boss.vx = moveToward(boss.vx, 0, 520 * dt);
      boss.vy = Math.sin(boss.animTime * 6) * 8;
      boss.stateTimer -= dt;
      boss.telegraphTimer = Math.max(0, boss.stateTimer);
      if (boss.stateTimer <= 0) {
        ctx.clearTelegraphMeta(boss);
        // Follow up with 3 falling unparryable starfall seraph_meteor strikes!
        const meteorXs = [
          clamp(playerCenter.x - 105, TILE_SIZE + 28, room.width - TILE_SIZE - 28),
          clamp(playerCenter.x, TILE_SIZE + 28, room.width - TILE_SIZE - 28),
          clamp(playerCenter.x + 105, TILE_SIZE + 28, room.width - TILE_SIZE - 28),
        ];
        for (let m = 0; m < meteorXs.length; m++) {
          ctx.projectiles.push({
            id: `seraph_meteor_${++ctx.projSeq}`,
            owner: 'enemy',
            kind: 'seraph_meteor',
            ownerId: boss.id,
            x: meteorXs[m] - 9,
            y: TILE_SIZE + 4,
            vx: (m - 1) * 32,
            vy: 385,
            w: 18,
            h: 28,
            damage: ctx.scaledDamage(boss, 24),
            color: PALETTE.SPIRE_GOLD,
            life: 2.2,
            maxLife: 2.2,
            unparryable: true,
            canDeflect: false,
            hitIds: new Set<string>(),
          });
        }
        ctx.bus.emit('camera:shake', { intensity: 6.5, durationMs: 220, dirY: 1 });
        boss.state = 'judgment_recover';
        boss.stateTimer = 0.55;
      }
      break;
    }

    case 'judgment_recover': {
      boss.vx = moveToward(boss.vx, 0, 480 * dt);
      boss.stateTimer -= dt;
      if (boss.stateTimer <= 0) {
        boss.state = 'idle';
        boss.stateTimer = 0.42;
      }
      break;
    }
  }

  if (!airborneNoGravity) {
    boss.vy = Math.min(PHYSICS.MAX_FALL_SPEED * 1.2, boss.vy + PHYSICS.GRAVITY * dt);
  }
  const move = ctx.resolveEnemyPhysics(boss, dt, room, { ignoreOneWay: airborneNoGravity });
  boss.grounded = move.grounded;
}

export function chooseNextSeraphAttack(
  ctx: EnemyContext,
  boss: EnemyRuntime,
  room: RoomInstance,
  playerBounds: AABB,
  playerCenter: Vec2,
  getPlayerFacing: () => Direction,
): void {
  const isP2 = boss.bossPhase === 2;
  const center = getCenterOf(boss);
  const pool = isP2 ? [0, 1, 2, 3, 4] : [0, 1, 2, 3];

  const candidates = pool.filter((p) => p !== boss.bossLastPattern);
  const chosen = candidates[boss.bossPatternIndex % candidates.length];
  boss.bossPatternIndex += 1;
  boss.bossLastPattern = chosen;
  ctx.clearTelegraphMeta(boss);
  boss.facing = playerCenter.x >= center.x ? 1 : -1;

  switch (chosen) {
    case 0: {
      // v7.0 Immediately lock & expose blinkTargetX/Y at blink_out disappearance!
      const dest = findSafeSeraphBlinkPos(
    ctx,
        room,
        boss,
        playerBounds,
        playerCenter,
        getPlayerFacing(),
        true,
      );
      boss.blinkTargetX = dest.x + boss.w * 0.5;
      boss.blinkTargetY = dest.y + boss.h * 0.5;
      boss.state = 'blink_out';
      boss.bossSubStep = 0;
      boss.stateTimer = 0.22;
      boss.telegraphTimer = 0.22;
      boss.telegraphDuration = 0.22;
      boss.telegraphType = 'blink_ambush';
      boss.telegraphKind = 'blink_ambush';
      boss.telegraphTargetX = boss.blinkTargetX;
      boss.telegraphTargetY = boss.blinkTargetY;
      boss.phaseAlpha = 0.25;
      boss.vx = 0;
      ctx.bus.emit('enemy:attack_sfx', {
        enemyType: boss.type,
        kind: 'seraph_blink',
        x: center.x,
        y: center.y,
      });
      break;
    }
    case 1: {
      boss.state = 'aerial_ascend';
      boss.stateTimer = 0.45;
      boss.telegraphTimer = 0.45;
      boss.telegraphDuration = 0.45;
      boss.telegraphType = 'exclaim';
      boss.telegraphKind = 'exclaim';
      ctx.bus.emit('enemy:telegraph', {
        enemyId: boss.id,
        enemyType: boss.type,
        x: center.x,
        y: boss.y - 10,
        kind: 'exclaim',
      });
      break;
    }
    case 2: {
      startSeraphPrismArray(ctx, boss, room, playerCenter);
      break;
    }
    case 3: {
      boss.state = 'parry_stance';
      boss.parryStance = true;
      boss.stateTimer = 1.25;
      boss.telegraphTimer = 1.25;
      boss.telegraphDuration = 1.25;
      boss.telegraphType = 'parry';
      boss.telegraphKind = 'parry';
      boss.telegraphDir = boss.facing;
      boss.vx = 0;
      ctx.bus.emit('enemy:telegraph', {
        enemyId: boss.id,
        enemyType: boss.type,
        x: center.x,
        y: boss.y - 10,
        kind: 'parry',
      });
      break;
    }
    case 4: {
      startSeraphJudgment(ctx, boss, room, playerCenter);
      break;
    }
  }
}

export function fireSeraphCrescentWave(
  ctx: EnemyContext,
  boss: EnemyRuntime,
  playerCenter: Vec2,
  waveIndex: number,
): void {
  const center = getCenterOf(boss);
  const isP2 = boss.bossPhase === 2;
  const baseAngle = Math.atan2(playerCenter.y - center.y, playerCenter.x - center.x);
  const offsets =
    waveIndex === 0
      ? isP2
        ? [-0.52, -0.26, 0, 0.26, 0.52]
        : [-0.38, -0.12, 0.12, 0.38]
      : isP2
        ? [-0.62, -0.31, 0, 0.31, 0.62]
        : [-0.46, 0, 0.46];
  const speed = isP2 ? 285 : 245;

  for (const off of offsets) {
    const ang = baseAngle + off;
    const isHeavyCore = isP2 && waveIndex === 1 && off === 0;
    ctx.projectiles.push({
      id: `seraph_cresc_${++ctx.projSeq}`,
      owner: 'enemy',
      kind: 'seraph_crescent',
      ownerId: boss.id,
      x: center.x + Math.cos(ang) * 18 - (isHeavyCore ? 11 : 9),
      y: center.y + Math.sin(ang) * 18 - (isHeavyCore ? 6 : 5),
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      w: isHeavyCore ? 22 : 18,
      h: isHeavyCore ? 12 : 10,
      damage: ctx.scaledDamage(boss, isHeavyCore ? 24 : 20),
      color: isHeavyCore
        ? BOSS_CHIMERA_CANISTER_CONFIG.BIOCORE_COLOR
        : isP2
          ? PALETTE.SPIRE_CRIMSON
          : PALETTE.SPIRE_GOLD,
      life: 2.6,
      maxLife: 2.6,
      canDeflect: !isHeavyCore,
      unparryable: isHeavyCore || undefined,
      rotRad: ang,
      hitIds: new Set<string>(),
    });
  }
  ctx.bus.emit('enemy:attack_sfx', {
    enemyType: boss.type,
    kind: 'ronin_slash',
    x: center.x,
    y: center.y,
  });
}

export function startSeraphPrismArray(
  ctx: EnemyContext,
  boss: EnemyRuntime,
  room: RoomInstance,
  playerCenter: Vec2,
): void {
  clearSeraphPrisms(ctx, boss);
  const center = getCenterOf(boss);
  const leftX = clamp(TILE_SIZE + 44, TILE_SIZE + 28, room.width * 0.35);
  const rightX = clamp(room.width - TILE_SIZE - 44, room.width * 0.65, room.width - TILE_SIZE - 28);
  const highY = clamp(playerCenter.y - 54, TILE_SIZE + 36, room.height - TILE_SIZE * 3.5);
  const lowY = clamp(room.height - TILE_SIZE - 24, TILE_SIZE + 64, room.height - TILE_SIZE - 18);

  const nodeL: Vec2 = { x: leftX, y: highY };
  const nodeR: Vec2 = { x: rightX, y: lowY };
  boss.prismNodes = [nodeL, nodeR];

  const beamSpecs: Array<{ from: Vec2; toX: number; toY: number }> = [
    { from: nodeL, toX: room.width - TILE_SIZE, toY: nodeL.y },
    { from: nodeR, toX: TILE_SIZE, toY: nodeR.y },
  ];

  for (const spec of beamSpecs) {
    const hit = raycastSolid(room, spec.from.x, spec.from.y, spec.toX, spec.toY);
    const bid = `seraph_prism_${++ctx.beamSeq}`;
    boss.prismBeamIds.push(bid);
    ctx.laserBeams.push({
      id: bid,
      x1: spec.from.x,
      y1: spec.from.y,
      x2: hit.x,
      y2: hit.y,
      thickness: 3,
      phase: 'telegraph',
      progress: 0,
      damage: 0,
      color: PALETTE.SPIRE_GOLD,
    });
  }

  boss.state = 'prism_telegraph';
  boss.stateTimer = 0.68;
  boss.telegraphTimer = 0.68;
  boss.telegraphDuration = 0.68;
  boss.telegraphType = 'laser';
  boss.telegraphKind = 'laser';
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
    y: center.y,
    phase: 'telegraph',
  });
}

export function clearSeraphPrisms(ctx: EnemyContext, boss: EnemyRuntime): void {
  if (boss.prismBeamIds.length > 0) {
    for (const bid of boss.prismBeamIds) {
      ctx.removeLaserBeam(bid);
    }
    boss.prismBeamIds = [];
  }
  if (boss.prismNodes.length > 0) {
    boss.prismNodes = [];
  }
}

export function startSeraphJudgment(
  ctx: EnemyContext,
  boss: EnemyRuntime,
  room: RoomInstance,
  playerCenter: Vec2,
): void {
  const center = getCenterOf(boss);
  boss.wingsActive = true;
  boss.state = 'judgment_telegraph';
  boss.stateTimer = 0.95;
  boss.telegraphTimer = 0.65;
  boss.telegraphDuration = 0.65;
  boss.telegraphType = 'judgment';
  boss.telegraphKind = 'judgment';
  boss.telegraphDir = boss.facing;
  boss.telegraphUnparryable = true;
  ctx.emitUnparryableAlert(boss, center.x, center.y);

  // Project 4 telegraphed Dimensional Judgment Cut bands (2 vertical + 2 horizontal) across the arena!
  const arenaW = Math.max(TILE_SIZE * 4, room.width - TILE_SIZE * 2);
  const arenaH = Math.max(TILE_SIZE * 4, room.height - TILE_SIZE * 2);
  const cutBand = 16;

  const cutRects: AABB[] = [
    // Vertical cut through player X
    {
      x: clamp(playerCenter.x - cutBand * 0.5, TILE_SIZE, room.width - TILE_SIZE - cutBand),
      y: TILE_SIZE,
      w: cutBand,
      h: arenaH,
    },
    // Vertical flanking cut
    {
      x: clamp(
        playerCenter.x + (playerCenter.x < room.width * 0.5 ? 120 : -120) - cutBand * 0.5,
        TILE_SIZE,
        room.width - TILE_SIZE - cutBand,
      ),
      y: TILE_SIZE,
      w: cutBand,
      h: arenaH,
    },
    // Horizontal cut near player Y
    {
      x: TILE_SIZE,
      y: clamp(playerCenter.y - cutBand * 0.5, TILE_SIZE, room.height - TILE_SIZE - cutBand),
      w: arenaW,
      h: cutBand,
    },
    // Upper horizontal sweep cut
    {
      x: TILE_SIZE,
      y: clamp(room.height - TILE_SIZE * 4.5, TILE_SIZE + 24, room.height - TILE_SIZE * 2),
      w: arenaW,
      h: cutBand,
    },
  ];

  for (const r of cutRects) {
    ctx.projectiles.push({
      id: `seraph_judg_${++ctx.projSeq}`,
      owner: 'enemy',
      kind: 'seraph_judgment',
      x: r.x,
      y: r.y,
      vx: 0,
      vy: 0,
      w: r.w,
      h: r.h,
      damage: ctx.scaledDamage(boss, 28),
      color: PALETTE.SPIRE_CRIMSON,
      delayTimer: 0.65,
      life: 0.28,
      maxLife: 0.28,
      piercing: true,
      hitIds: new Set<string>(),
    });
  }

  ctx.bus.emit('enemy:telegraph', {
    enemyId: boss.id,
    enemyType: boss.type,
    x: center.x,
    y: boss.y - 10,
    kind: 'judgment',
  });
  ctx.bus.emit('enemy:attack_sfx', {
    enemyType: boss.type,
    kind: 'seraph_judgment',
    x: center.x,
    y: center.y,
  });
}

export function findSafeSeraphBlinkPos(
  ctx: EnemyContext,
  room: RoomInstance,
  boss: EnemyRuntime,
  playerBounds: AABB,
  playerCenter: Vec2,
  playerFacing: Direction,
  preferBehind: boolean,
): Vec2 {
  const feetY = playerBounds.y + playerBounds.h;
  const primarySign = preferBehind ? -playerFacing : playerFacing;
  const offsets = [
    primarySign * 64,
    primarySign * 48,
    -primarySign * 64,
    -primarySign * 48,
  ];
  for (const ox of offsets) {
    const tx = playerCenter.x + ox - boss.w * 0.5;
    const ty = feetY - boss.h;
    if (ctx.isSafeTeleportRect(room, tx, ty, boss.w, boss.h)) {
      return { x: tx, y: ty };
    }
    if (ctx.isSafeTeleportRect(room, tx, ty - 14, boss.w, boss.h)) {
      return { x: tx, y: ty - 14 };
    }
  }
  return { x: boss.x, y: boss.y };
}
