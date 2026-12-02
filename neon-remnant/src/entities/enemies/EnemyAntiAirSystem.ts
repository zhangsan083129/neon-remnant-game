import { aabbOverlap, hasLineOfSight } from '../../combat/Physics';
import {
  BOSS_V09_CANOPY_CONFIG,
  ENEMY_AI,
  ENEMY_STATS,
  PALETTE,
  TELEGRAPH_FLOORS,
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
  isAgileAntiAirType,
  isAntiAirEnemyType,
  getCenterOf,
  moveToward,
  clamp,
  type EnemyRuntime,
  type EnemyContext,
} from './EnemyRuntimeTypes';

export function hasMeleeLineOfSight(
  ctx: EnemyContext,
  room: RoomInstance,
  playerBounds: AABB,
  playerCenter: Vec2,
  enemy: EnemyRuntime,
): boolean {
  const eCenter = getCenterOf(enemy);
  const eHeadY = enemy.y + Math.min(5, enemy.h * 0.25);
  const eFeetY = enemy.y + enemy.h - Math.min(5, enemy.h * 0.25);
  const pHeadY = playerBounds.y + Math.min(5, playerBounds.h * 0.25);

  return (
    hasLineOfSight(room, playerCenter.x, playerCenter.y, eCenter.x, eCenter.y) ||
    hasLineOfSight(room, playerCenter.x, playerCenter.y, eCenter.x, eHeadY) ||
    hasLineOfSight(room, playerCenter.x, playerCenter.y, eCenter.x, eFeetY) ||
    hasLineOfSight(room, playerCenter.x, pHeadY, eCenter.x, eHeadY)
  );
}

export function getAntiAirDangerRect(ctx: EnemyContext, enemy: EnemyRuntime): AABB {
  if (enemy.type === 'riot_enforcer') {
    return {
      x: enemy.x - 22,
      y: enemy.y - 42,
      w: enemy.w + 44,
      h: enemy.h + 32,
    };
  }
  if (enemy.type === 'flame_purifier') {
    return {
      x: enemy.x - 12 + enemy.facing * 8,
      y: enemy.y - 38,
      w: enemy.w + 24,
      h: enemy.h + 24,
    };
  }
  if (enemy.type === 'voltaic_roller') {
    return {
      x: enemy.x - 10,
      y: enemy.y - 14,
      w: enemy.w + 20,
      h: enemy.h + 18,
    };
  }
  // Agile melee (scrap_stalker, cyber_ronin, phase_assassin) leaping rising slash
  return {
    x: enemy.x - 14 + enemy.facing * 6,
    y: enemy.y - 34,
    w: enemy.w + 28,
    h: enemy.h + 26,
  };
}

export function getEnemyActiveDangerRect(ctx: EnemyContext, enemy: EnemyRuntime): AABB | null {
  if (enemy.state === 'anti_air_strike') {
    return getAntiAirDangerRect(ctx, enemy);
  }

  switch (enemy.type) {
    case 'scrap_stalker':
      if (enemy.state === 'lunge') {
        return {
          x: enemy.x + (enemy.facing > 0 ? 4 : -8),
          y: enemy.y + 2,
          w: enemy.w + 4,
          h: enemy.h - 4,
        };
      }
      return null;
    case 'riot_enforcer':
      if (enemy.state === 'bash') {
        return {
          x: enemy.facing > 0 ? enemy.x + 8 : enemy.x - 14,
          y: enemy.y + 2,
          w: enemy.w + 6,
          h: enemy.h - 4,
        };
      }
      return null;
    case 'voltaic_roller':
      if (enemy.state === 'roll') {
        return { x: enemy.x, y: enemy.y, w: enemy.w, h: enemy.h };
      }
      return null;
    case 'phase_assassin':
      if (enemy.state === 'slash') {
        return {
          x: enemy.facing > 0 ? enemy.x - 4 : enemy.x - 24,
          y: enemy.y - 2,
          w: enemy.w + 28,
          h: enemy.h + 4,
        };
      }
      return null;
    case 'cyber_ronin':
      if (enemy.state === 'slash' || enemy.state === 'counter_slash') {
        return {
          x: enemy.facing > 0 ? enemy.x - 2 : enemy.x - 28,
          y: enemy.y - 2,
          w: enemy.w + 30,
          h: enemy.h + 4,
        };
      }
      return null;
    case 'spore_kamikaze':
      if (enemy.state === 'swell') {
        const r = TELEGRAPH_FLOORS.SPORE_LOCKIN_RADIUS_PX;
        const c = getCenterOf(enemy);
        return { x: c.x - r, y: c.y - r, w: r * 2, h: r * 2 };
      }
      return null;
    case 'boss_v09':
      if (enemy.state === 'slash_swing') {
        return {
          x: enemy.facing > 0 ? enemy.x + enemy.w * 0.35 : enemy.x - 40,
          y: enemy.y + 2,
          w: 44 + enemy.w * 0.65,
          h: enemy.h - 2,
        };
      }
      if (enemy.state === 'canopy_discharge') {
        const rx = BOSS_V09_CANOPY_CONFIG.RADIUS_X_PX;
        const ch = BOSS_V09_CANOPY_CONFIG.HEIGHT_PX;
        const cx = enemy.x + enemy.w * 0.5;
        return { x: cx - rx, y: enemy.y - ch, w: rx * 2, h: ch + 16 };
      }
      if ((enemy.state === 'leap_air' && enemy.vy > 0) || enemy.state === 'charge_dash') {
        return { x: enemy.x, y: enemy.y, w: enemy.w, h: enemy.h };
      }
      return null;
    case 'boss_chimera':
      if (enemy.state === 'claw_rush') {
        return {
          x: enemy.facing > 0 ? enemy.x + enemy.w * 0.3 : enemy.x - 42,
          y: enemy.y + 4,
          w: enemy.w * 0.7 + 44,
          h: enemy.h - 4,
        };
      }
      if (enemy.state === 'leap_air' && enemy.vy > 0) {
        return { x: enemy.x, y: enemy.y, w: enemy.w, h: enemy.h };
      }
      return null;
    case 'boss_seraph':
      if (enemy.state === 'blink_slash' || enemy.state === 'counter_slash') {
        return {
          x: enemy.facing > 0 ? enemy.x + 4 : enemy.x - 42,
          y: enemy.y,
          w: enemy.w + 38,
          h: enemy.h,
        };
      }
      return null;
    default:
      return null;
  }
}

export function tryTriggerAntiAir(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  playerCenter: Vec2,
  playerAlive: boolean,
): boolean {
  if (!playerAlive || !isAntiAirEnemyType(enemy.type)) return false;
  if (!enemy.grounded || enemy.antiAirCooldown > 0 || enemy.jumpWindupTimer > 0) return false;

  const center = getCenterOf(enemy);
  const absDx = Math.abs(playerCenter.x - center.x);
  const aboveHeadPx = enemy.y - playerCenter.y;

  if (
    absDx < ENEMY_AI.ANTIAIR_DX_MAX &&
    aboveHeadPx >= ENEMY_AI.ANTIAIR_DY_MIN &&
    aboveHeadPx <= ENEMY_AI.ANTIAIR_DY_MAX
  ) {
    startAntiAirTelegraph(ctx, enemy, playerCenter, false);
    return true;
  }
  return false;
}

export function startAntiAirTelegraph(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  playerCenter: Vec2,
  fast = false,
): void {
  const center = getCenterOf(enemy);
  // v7.0 Global anti-air telegraph floor (>= 0.38s even on fast pogo overload counters!)
  const baseDur = fast
    ? TELEGRAPH_FLOORS.ANTI_AIR_SEC
    : ENEMY_AI.ANTIAIR_TELEGRAPH_SEC;
  const dur = ctx.computeTelegraphDuration(
    enemy,
    baseDur,
    TELEGRAPH_FLOORS.ANTI_AIR_SEC,
    false,
  );
  enemy.facing = playerCenter.x >= center.x ? 1 : -1;
  enemy.parryStance = false;
  enemy.phaseAlpha = 1;
  enemy.jumpWindupTimer = 0;
  enemy.dropThroughDelayTimer = 0;
  enemy.state = 'anti_air_telegraph';
  enemy.stateTimer = dur;
  enemy.telegraphTimer = dur;
  enemy.telegraphDuration = dur;
  enemy.telegraphType = 'anti_air';
  enemy.telegraphKind = 'anti_air';
  enemy.telegraphDir = enemy.facing;
  enemy.telegraphRadius = 44;
  enemy.telegraphWidth = enemy.w + 36;
  enemy.telegraphHeight = 42;
  enemy.telegraphTargetX = center.x;
  enemy.telegraphTargetY = enemy.y - 16;
  enemy.telegraphUnparryable = false;
  enemy.vx = 0;
  enemy.squash.impulse(1.24, 0.76);

  ctx.bus.emit('enemy:telegraph', {
    enemyId: enemy.id,
    enemyType: enemy.type,
    x: center.x,
    y: enemy.y - 10,
    kind: 'anti_air',
  });
  ctx.bus.emit('enemy:attack_sfx', {
    enemyType: enemy.type,
    kind: 'anti_air_telegraph',
    x: center.x,
    y: enemy.y,
  });
}

/**
 * Executes shared 'anti_air_telegraph' and 'anti_air_strike' states for agile melee
 * (scrap_stalker, cyber_ronin, phase_assassin) and heavy enemies (riot_enforcer,
 * flame_purifier, voltaic_roller). Returns true if enemy was in an anti-air state.
 */

export function updateAntiAirStates(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  dt: number,
  player: Player,
  playerBounds: AABB,
  playerCenter: Vec2,
  playerAlive: boolean,
): boolean {
  if (enemy.state !== 'anti_air_telegraph' && enemy.state !== 'anti_air_strike') {
    return false;
  }

  const center = getCenterOf(enemy);
  const baseDmg = ENEMY_STATS[enemy.type].damage;

  if (enemy.state === 'anti_air_telegraph') {
    enemy.vx = moveToward(enemy.vx, 0, 560 * dt);
    if (playerAlive) {
      enemy.facing = playerCenter.x >= center.x ? 1 : -1;
    }
    enemy.stateTimer -= dt;
    enemy.telegraphTimer = Math.max(0, enemy.stateTimer);

    if (enemy.stateTimer <= 0) {
      ctx.clearTelegraphMeta(enemy);
      enemy.state = 'anti_air_strike';
      enemy.antiAirHitPlayer = false;

      ctx.bus.emit('enemy:attack_sfx', {
        enemyType: enemy.type,
        kind: 'anti_air_strike',
        x: center.x,
        y: enemy.y,
      });

      if (isAgileAntiAirType(enemy.type)) {
        // Agile rising anti-air slash leap!
        enemy.vy = enemy.type === 'phase_assassin' ? -370 : enemy.type === 'cyber_ronin' ? -360 : -340;
        enemy.vx = enemy.facing * 125;
        enemy.grounded = false;
        enemy.stateTimer = 0.24;
        enemy.squash.impulse(0.76, 1.3);
        ctx.bus.emit('vfx:slash_cut', {
          x: center.x + enemy.facing * 6,
          y: enemy.y - 10,
          angle: -Math.PI * 0.5 + enemy.facing * 0.28,
          length: 62,
          color: PALETTE.NEON_MAGENTA,
          durationMs: 140,
        });
      } else if (enemy.type === 'riot_enforcer') {
        // Shield-overload anti-air electric arc discharge!
        enemy.vx = 0;
        enemy.vy = -55;
        enemy.stateTimer = 0.28;
        enemy.squash.impulse(1.22, 0.8);
        ctx.bus.emit('combat:shockwave', {
          x: center.x,
          y: enemy.y - 4,
          radius: 56,
          color: PALETTE.NEON_AMBER,
        });
        ctx.bus.emit('camera:shake', { intensity: 3.5, durationMs: 110, dirY: -1 });
      } else if (enemy.type === 'flame_purifier') {
        // Angled upward flame jet anti-air burst!
        enemy.vx = 0;
        enemy.stateTimer = 0.42;
        enemy.flameTickTimer = 0;
        enemy.squash.impulse(1.18, 0.86);
      } else if (enemy.type === 'voltaic_roller') {
        // Charged leap anti-air shock-slam!
        enemy.vy = -420;
        enemy.vx = clamp((playerCenter.x - center.x) * 1.9, -155, 155);
        enemy.grounded = false;
        enemy.stateTimer = 0.52;
        enemy.squash.impulse(0.76, 1.28);
        ctx.bus.emit('combat:shockwave', {
          x: center.x,
          y: center.y,
          radius: 44,
          color: PALETTE.NEON_CYAN,
        });
      }
    }
    return true;
  }

  // Active 'anti_air_strike' phase
  enemy.stateTimer -= dt;

  if (enemy.type === 'flame_purifier') {
    enemy.vx = moveToward(enemy.vx, 0, 520 * dt);
    enemy.flameTickTimer -= dt;
    if (enemy.flameTickTimer <= 0) {
      enemy.flameTickTimer = 0.095;
      const nozzleX = center.x + enemy.facing * 10;
      const nozzleY = enemy.y + 4;
      const aimAngle = enemy.facing > 0 ? -1.12 : -Math.PI + 1.12; // ~64° upward
      const jitter = (Math.random() - 0.5) * 0.22;
      const ang = aimAngle + jitter;
      const jetSpeed = 275 + Math.random() * 35;
      const jet: ProjectileEntity = {
        id: `flame_aa_${++ctx.projSeq}`,
        owner: 'enemy',
        kind: 'flame_jet',
        x: nozzleX - 8,
        y: nozzleY - 8,
        vx: Math.cos(ang) * jetSpeed,
        vy: Math.sin(ang) * jetSpeed,
        w: 16,
        h: 14,
        damage: ctx.scaledDamage(enemy, baseDmg),
        color: '#FF7B00',
        life: 0.38,
        maxLife: 0.38,
        piercing: true,
        facing: enemy.facing,
        hitIds: new Set<string>(),
      };
      ctx.projectileSourceEnemy.set(jet, enemy);
      ctx.projectiles.push(jet);
    }
  } else if (isAgileAntiAirType(enemy.type)) {
    enemy.vx = moveToward(enemy.vx, enemy.facing * 75, 260 * dt);
  } else if (enemy.type === 'riot_enforcer') {
    enemy.vx = moveToward(enemy.vx, 0, 520 * dt);
  }

  if (playerAlive && !enemy.antiAirHitPlayer) {
    const dangerRect = getAntiAirDangerRect(ctx, enemy);
    if (aabbOverlap(dangerRect, playerBounds)) {
      const kbDir: Direction = playerCenter.x >= center.x ? 1 : -1;
      if (ctx.applyPlayerHit(enemy, player, ctx.scaledDamage(enemy, baseDmg), kbDir)) {
        enemy.antiAirHitPlayer = true;
      }
    }
  }

  const rollerLanded =
    enemy.type === 'voltaic_roller' && enemy.grounded && enemy.stateTimer < 0.38;
  if (enemy.stateTimer <= 0 || rollerLanded) {
    if (enemy.type === 'voltaic_roller') {
      ctx.bus.emit('combat:shockwave', {
        x: center.x,
        y: enemy.y + enemy.h - 2,
        radius: 56,
        color: PALETTE.NEON_CYAN,
      });
      ctx.bus.emit('camera:shake', { intensity: 3.8, durationMs: 120, dirY: 1 });
    }
    enemy.state = 'recover';
    enemy.stateTimer = 0.36 * enemy.cooldownMult;
    enemy.attackCooldown = 0.85 * enemy.cooldownMult;
    enemy.antiAirCooldown = 1.55 * enemy.cooldownMult;
  }

  return true;
}
