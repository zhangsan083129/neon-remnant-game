import {
  COMBAT,
  FROST_MATRIX_CONFIG,
  JUICE,
  PALETTE,
  computeSoftCappedDamageMult,
} from '../../core/Config';
import type {
  AABB,
  ComputedBuildModifiers,
  Direction,
  ProjectileEntity,
  RoomInstance,
  Vec2,
  WeaponModId,
} from '../../types/game';
import type { Player } from '../Player';
import {
  VOLATILE_BLAST_RADIUS,
  VOLATILE_BLAST_DAMAGE,
  FROST_PULSE_EXPAND_SEC,
  isBossType,
  getCenterOf,
  clamp,
  type EnemyRuntime,
  type EnemyContext,
} from './EnemyRuntimeTypes';

export function tickEnemyStatusAndAffixes(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  dt: number,
  room: RoomInstance,
  player: Player,
  playerBounds: AABB,
  playerCenter: Vec2,
  playerAlive: boolean,
  modifiers: ComputedBuildModifiers,
  activeWeaponMods?: ReadonlySet<WeaponModId>,
): boolean {
  enemy.animTime += dt;
  enemy.squash.update(dt);
  if (enemy.jumpPadCooldown > 0) {
    enemy.jumpPadCooldown = Math.max(0, enemy.jumpPadCooldown - dt);
  }
  if (enemy.trapDamageCooldown > 0) {
    enemy.trapDamageCooldown = Math.max(0, enemy.trapDamageCooldown - dt);
  }
  if (enemy.jumpCooldown > 0) {
    enemy.jumpCooldown = Math.max(0, enemy.jumpCooldown - dt);
  }
  if (enemy.dropThroughTimer > 0) {
    enemy.dropThroughTimer = Math.max(0, enemy.dropThroughTimer - dt);
  }
  if (enemy.pogoResetTimer > 0) {
    enemy.pogoResetTimer = Math.max(0, enemy.pogoResetTimer - dt);
    if (enemy.pogoResetTimer === 0) {
      enemy.consecutivePogoHits = 0;
      enemy.pogoCount = 0;
    }
  }
  if (enemy.poiseWakeupTimer > 0) {
    enemy.poiseWakeupTimer = Math.max(0, enemy.poiseWakeupTimer - dt);
  }
  if (enemy.grounded && enemy.consecutiveAirUpSlashHits > 0) {
    enemy.consecutiveAirUpSlashHits = 0;
  }
  if (enemy.hitstunChainResetTimer > 0) {
    enemy.hitstunChainResetTimer = Math.max(0, enemy.hitstunChainResetTimer - dt);
    if (enemy.hitstunChainResetTimer === 0) {
      enemy.consecutiveHitstunHits = 0;
      enemy.consecutiveAirUpSlashHits = 0;
    }
  }
  if (enemy.chimeraReflectedTimer > 0) {
    enemy.chimeraReflectedTimer = Math.max(0, enemy.chimeraReflectedTimer - dt);
    if (enemy.chimeraReflectedTimer === 0) {
      enemy.chimeraReflectedCount = 0;
    }
  }
  if (enemy.antiAirOverloadTimer > 0) {
    enemy.antiAirOverloadTimer = Math.max(0, enemy.antiAirOverloadTimer - dt);
  }
  if (enemy.antiAirCooldown > 0) {
    enemy.antiAirCooldown = Math.max(0, enemy.antiAirCooldown - dt);
  }
  if (enemy.medibotSpeedBoostTimer > 0) {
    enemy.medibotSpeedBoostTimer = Math.max(0, enemy.medibotSpeedBoostTimer - dt);
  }
  if (enemy.hitFlashTimer > 0) {
    enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - dt);
  }
  if (enemy.hitOutlineTimer > 0) {
    enemy.hitOutlineTimer = Math.max(0, enemy.hitOutlineTimer - dt);
  }
  if (enemy.shieldBlockTimer > 0) {
    enemy.shieldBlockTimer = Math.max(0, enemy.shieldBlockTimer - dt);
  }
  if (enemy.hitJitterTimer > 0) {
    enemy.hitJitterTimer = Math.max(0, enemy.hitJitterTimer - dt);
    if (enemy.hitJitterTimer > 0) {
      const jitterDur = JUICE.ENEMY_HIT_JITTER_MS / 1000;
      const decay = Math.min(1, enemy.hitJitterTimer / jitterDur);
      const amp = JUICE.ENEMY_HIT_JITTER_AMP * (0.45 + 0.55 * decay);
      const phase = enemy.animTime * 115 + enemy.jitterSeed;
      enemy.hitJitterX = Math.cos(phase) * amp;
      enemy.hitJitterY = Math.sin(phase * 1.37) * amp * 0.55;
    } else {
      enemy.hitJitterX = 0;
      enemy.hitJitterY = 0;
    }
  }

  // Volatile elite death detonation countdown (immobile, pulsing magenta)
  if (enemy.state === 'volatile_countdown') {
    enemy.vx = 0;
    enemy.vy = 0;
    enemy.volatileTimer = Math.max(0, enemy.volatileTimer - dt);
    if (enemy.volatileTimer <= 0) {
      const c = getCenterOf(enemy);
      if (playerAlive) {
        const closestX = clamp(c.x, playerBounds.x, playerBounds.x + playerBounds.w);
        const closestY = clamp(c.y, playerBounds.y, playerBounds.y + playerBounds.h);
        if (Math.hypot(closestX - c.x, closestY - c.y) <= VOLATILE_BLAST_RADIUS) {
          const kbDir: Direction = playerCenter.x >= c.x ? 1 : -1;
          player.takeDamage(ctx.scaledDamage(enemy, VOLATILE_BLAST_DAMAGE), kbDir);
        }
      }
      ctx.bus.emit('enemy:attack_sfx', {
        enemyType: enemy.type,
        kind: 'volatile_explode',
        x: c.x,
        y: c.y,
      });
      ctx.bus.emit('camera:shake', { intensity: 7.5, durationMs: 220 });
      ctx.bus.emit('combat:shockwave', {
        x: c.x,
        y: c.y,
        radius: VOLATILE_BLAST_RADIUS,
        color: PALETTE.NEON_MAGENTA,
      });
      ctx.handleEnemyKill(enemy, player, modifiers);
    }
    return true;
  }

  // v7.0 Frost Matrix Elite Affix: paused while poise-broken/staggered, 5.2s interval,
  // mandatory 0.75s charge-up telegraph (54 -> 14px) BEFORE spawning expanding ring-band frost_ring!
  if (enemy.eliteAffix === 'frost_matrix') {
    if (enemy.frostPulseProgress > 0) {
      enemy.frostPulseProgress += dt / FROST_PULSE_EXPAND_SEC;
      if (enemy.frostPulseProgress >= 1) {
        enemy.frostPulseProgress = 0;
      }
    }
    const isStunnedOrLaunched =
      enemy.state === 'stunned' ||
      enemy.state === 'staggered' ||
      enemy.state === 'launched' ||
      enemy.poiseBrokenTimer > 0;
    if (isStunnedOrLaunched) {
      // Pause frost timer & cancel any active frost charge while staggered/poise-broken
      if (enemy.frostChargeTimer > 0) {
        enemy.frostChargeTimer = 0;
        enemy.frostChargeMax = 0;
        enemy.frostPulseTimer = Math.max(enemy.frostPulseTimer, 1.4);
      }
    } else if (playerAlive) {
      if (enemy.frostChargeTimer > 0) {
        enemy.frostChargeTimer = Math.max(0, enemy.frostChargeTimer - dt);
        if (enemy.frostChargeTimer === 0) {
          enemy.frostChargeMax = 0;
          enemy.frostPulseTimer = FROST_MATRIX_CONFIG.INTERVAL_SEC;
          const c = getCenterOf(enemy);
          const maxR = FROST_MATRIX_CONFIG.RING_MAX_RADIUS_PX;
          ctx.bus.emit('enemy:attack_sfx', {
            enemyType: enemy.type,
            kind: 'frost_pulse',
            x: c.x,
            y: c.y,
          });
          const ring: ProjectileEntity = {
            id: `frost_ring_${++ctx.projSeq}`,
            owner: 'enemy',
            kind: 'frost_ring',
            ownerId: enemy.id,
            x: c.x - maxR,
            y: c.y - maxR,
            vx: 0,
            vy: 0,
            w: maxR * 2,
            h: maxR * 2,
            ringRadius: FROST_MATRIX_CONFIG.CHARGE_RADIUS_END_PX,
            ringBandHalfWidth: FROST_MATRIX_CONFIG.RING_BAND_HALF_WIDTH_PX,
            damage: ctx.scaledDamage(enemy, 6),
            color: PALETTE.FROST_BLUE,
            life: FROST_MATRIX_CONFIG.EXPAND_DURATION_SEC,
            maxLife: FROST_MATRIX_CONFIG.EXPAND_DURATION_SEC,
            piercing: true,
            noKnockback: true,
            noHitstun: true,
            slowFactor: FROST_MATRIX_CONFIG.SLOW_MULT,
            hitIds: new Set<string>(),
          };
          ctx.projectileSourceEnemy.set(ring, enemy);
          ctx.projectiles.push(ring);
        }
      } else {
        enemy.frostPulseTimer -= dt;
        if (enemy.frostPulseTimer <= 0) {
          const chargeSec = FROST_MATRIX_CONFIG.CHARGE_TELEGRAPH_SEC;
          enemy.frostChargeTimer = chargeSec;
          enemy.frostChargeMax = chargeSec;
          const c = getCenterOf(enemy);
          ctx.bus.emit('enemy:frost_charge', {
            enemyId: enemy.id,
            enemyType: enemy.type,
            x: c.x,
            y: c.y,
            durationSec: chargeSec,
            startRadius: FROST_MATRIX_CONFIG.CHARGE_RADIUS_START_PX,
            endRadius: FROST_MATRIX_CONFIG.CHARGE_RADIUS_END_PX,
          });
          ctx.bus.emit('enemy:attack_sfx', {
            enemyType: enemy.type,
            kind: 'frost_charge',
            x: c.x,
            y: c.y,
          });
        }
      }
    }
  }

  // Aegis shield expiry countdown
  if (enemy.aegisShieldTimer > 0) {
    enemy.aegisShieldTimer = Math.max(0, enemy.aegisShieldTimer - dt);
    if (enemy.aegisShieldTimer === 0) {
      enemy.aegisShielded = false;
    }
  }

  // Poise break, v7.0 Wakeup Hyperarmor & regeneration timers
  if (enemy.poiseRegenDelay > 0) {
    enemy.poiseRegenDelay = Math.max(0, enemy.poiseRegenDelay - dt);
  }
  if (enemy.poiseBrokenTimer > 0) {
    enemy.poiseBrokenTimer = Math.max(0, enemy.poiseBrokenTimer - dt);
    if (enemy.poiseBrokenTimer === 0 && !isBossType(enemy.type)) {
      enemy.poise = enemy.maxPoise;
      if (
        enemy.shieldBrokenTimer <= 0 &&
        !(enemy.type === 'voltaic_roller' && enemy.rollerExposed && enemy.stateTimer > 0)
      ) {
        ctx.triggerPoiseWakeup(enemy, room, playerCenter, playerAlive);
      }
    }
  } else if (
    enemy.poise < enemy.maxPoise &&
    enemy.poiseRegenDelay <= 0 &&
    enemy.state !== 'stunned' &&
    enemy.state !== 'staggered'
  ) {
    enemy.poise = Math.min(
      enemy.maxPoise,
      enemy.poise + COMBAT.ENEMY_POISE_REGEN_RATE * dt,
    );
  }

  // Hitstun & smooth post-stun breather
  if (enemy.hitStunTimer > 0) {
    enemy.hitStunTimer = Math.max(0, enemy.hitStunTimer - dt);
    if (enemy.hitStunTimer === 0) {
      enemy.postStunBreatherTimer = Math.max(
        enemy.postStunBreatherTimer,
        COMBAT.ENEMY_POST_STUN_BREATHER_SEC,
      );
      if (enemy.state === 'hurt') {
        ctx.resetEnemyToIdleState(enemy);
      }
    }
  } else if (enemy.postStunBreatherTimer > 0) {
    enemy.postStunBreatherTimer = Math.max(0, enemy.postStunBreatherTimer - dt);
  }

  if (enemy.attackCooldown > 0) {
    enemy.attackCooldown = Math.max(0, enemy.attackCooldown - dt);
  }
  if (enemy.turnDelayTimer > 0 && enemy.state !== 'march') {
    enemy.turnDelayTimer = Math.max(0, enemy.turnDelayTimer - dt);
  }

  // Acid DoT ticking
  if (enemy.acidTimer > 0) {
    enemy.acidTimer = Math.max(0, enemy.acidTimer - dt);
    enemy.acidTickTimer -= dt;
    if (enemy.acidTickTimer <= 0) {
      enemy.acidTickTimer += COMBAT.ACID_DOT_TICK;
      const tickDmg = Math.max(
        2,
        Math.round(
          (4 + 3 * Math.max(0, enemy.acidStacks - 1)) *
            computeSoftCappedDamageMult(modifiers.damageMult - 1),
        ),
      );
      ctx.applyAcidTick(enemy, tickDmg, player, modifiers);
      if (enemy.dead || enemy.state === 'volatile_countdown') return true;
    }
    if (enemy.acidTimer === 0) {
      enemy.acidStacks = 0;
    }
  }

  // v3.0 / v4.0 Delayed Dimensional Cut follow-up slice (nerfed to 0.25x in v4.0)
  if (enemy.dimCutTimer > 0) {
    enemy.dimCutTimer -= dt;
    if (enemy.dimCutTimer <= 0) {
      enemy.dimCutTimer = 0;
      const dimCenter = getCenterOf(enemy);
      ctx.bus.emit('vfx:dimensional_cut', {
        x: dimCenter.x,
        y: dimCenter.y,
        facing: enemy.dimCutFacing,
        color: PALETTE.NEON_CYAN,
        count: 3,
      });
      ctx.damageEnemy(
        enemy,
        {
          rawDamage: enemy.dimCutDamage,
          knockback: { x: enemy.dimCutFacing * 95, y: -60 },
          hitstopMs: 45,
          shakeIntensity: 3.8,
          facing: enemy.dimCutFacing,
          sourceX: dimCenter.x - enemy.dimCutFacing * 20,
          guaranteedCrit: false,
          breaksShield: false,
          isHeavy: false,
          canTriggerProcs: false,
          isChargeAttack: true,
          isSecondaryProc: true,
          staggerPower: 18,
          poiseDamage: 20,
          activeWeaponMods,
        },
        player,
        modifiers,
      );
      if (enemy.dead || enemy.state === 'volatile_countdown') return true;
    }
  }
  return false;
}
