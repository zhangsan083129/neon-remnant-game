import {
  BOSS_CHIMERA_CANISTER_CONFIG,
  COMBAT,
  DEFLECT_CAPACITOR_CONFIG,
  ENEMY_AI,
  ENEMY_STATS,
  JUICE,
  PALETTE,
  POISE_WAKEUP_POISE_DR,
  TILE_SIZE,
} from '../../core/Config';
import type { ComputedBuildModifiers, Direction } from '../../types/game';
import type { Player } from '../Player';
import {
  tryHandleParryStanceHit,
  tryHandleRiotShieldHit,
  tryHandleSporeLaunch,
} from './EnemyOnHitAndDrops';
import {
  isBossType,
  getBossPhase2Ratio,
  getCenterOf,
  clamp,
  type EnemyRuntime,
  type DamageOptions,
  type EnemyContext,
} from './EnemyRuntimeTypes';

// ==========================================================================
// Damage, Poise & Interrupt Overhaul, Roguelike Procs & Projectiles
// ==========================================================================


export function damageEnemy(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  opts: DamageOptions,
  player: Player,
  modifiers: ComputedBuildModifiers,
): 'hit' | 'parried' | 'ignored' {
  if (enemy.dead || enemy.state === 'volatile_countdown') return 'ignored';

  const bossFlag = isBossType(enemy.type);
  const center = getCenterOf(enemy);
  const playerSnap = player.getSnapshot();
  const isPlayerAirborne = !playerSnap.grounded;
  const relX = opts.sourceX - center.x;
  const isFromFront = relX * enemy.facing > 0;
  const isBackstab =
    relX * enemy.facing < 0 ||
    (Math.abs(relX) <= 2 && opts.facing === enemy.facing);

  // v6.0 Consecutive Aerial Pogo Counter -> Anti-Air Overload Super-Armor after 2 hits
  // v7.0 Boss V-09 also tracks consecutive aerial pogos to trigger Overhead Canopy Discharge!
  const isAerialPogoHit = Boolean(
    opts.hitbox &&
      opts.hitbox.attackDir === 'down' &&
      (opts.hitbox.isAirSlash ||
        isPlayerAirborne ||
        opts.hitbox.slashStyle === 'blade_down_slash' ||
        opts.hitbox.slashStyle === 'blade_down_slash_alt' ||
        opts.hitbox.slashStyle === 'blade_charge_meteor'),
  );
  let triggeredPogoOverload = false;
  if (isAerialPogoHit && !bossFlag) {
    enemy.consecutivePogoHits += 1;
    enemy.pogoResetTimer = ENEMY_AI.POGO_RESET_SEC;
    if (enemy.consecutivePogoHits >= ENEMY_AI.POGO_IMMUNITY_HITS) {
      enemy.consecutivePogoHits = 0;
      enemy.antiAirOverloadTimer = ENEMY_AI.POGO_OVERLOAD_SEC;
      triggeredPogoOverload = true;
    }
  } else if (isAerialPogoHit && enemy.type === 'boss_v09') {
    enemy.pogoCount += 1;
    enemy.pogoResetTimer = 2.6;
  }

  let blocked = false;
  let shieldBroken = false;
  let poiseBroken = false;
  let parryShattered = false;

  const resolvedSlashAngle =
    opts.hitbox?.slashAngle ?? (opts.facing === 1 ? 0 : Math.PI);
  const impactY = opts.hitbox
    ? clamp(
        opts.hitbox.rect.y + opts.hitbox.rect.h * 0.5,
        enemy.y + 4,
        enemy.y + enemy.h - 4,
      )
    : center.y;
  const shieldSurfaceX =
    enemy.facing > 0 ? enemy.x + enemy.w + 3 : enemy.x - 3;

  // v5.0 Spore Kamikaze Live Bio-Bomb Launch Mechanic!
  if (tryHandleSporeLaunch(ctx, enemy, opts, center)) {
    return 'hit';
  }

  // v5.0 / v7.0 Cyber Ronin & Boss Seraph-Prime Mikiri / Golden Parry Stance Check
  const parryResult = tryHandleParryStanceHit(
    ctx,
    enemy,
    opts,
    player,
    center,
    isFromFront,
    shieldSurfaceX,
    impactY,
    resolvedSlashAngle,
  );
  if (parryResult) {
    if (parryResult.outcome === 'parried') {
      return 'parried';
    }
    shieldBroken = true;
    poiseBroken = true;
    parryShattered = true;
    opts = parryResult.nextOpts;
  }

  // Riot Enforcer front shield check
  const riotShieldResult = tryHandleRiotShieldHit(
    ctx,
    enemy,
    opts,
    player,
    modifiers,
    center,
    isFromFront,
    shieldSurfaceX,
    impactY,
    resolvedSlashAngle,
    triggeredPogoOverload,
  );
  if (riotShieldResult === 'blocked_hit') {
    return 'hit';
  }
  if (riotShieldResult === 'broken') {
    shieldBroken = true;
  }

  // Aegis Pylon barrier check (72% reduction on non-shield-breakers; shattered immediately by Rail Hammer)
  let aegisReduced = false;
  if (enemy.aegisShielded) {
    if (opts.breaksShield) {
      enemy.aegisShielded = false;
      enemy.aegisShieldTimer = 0;
      shieldBroken = true;
      for (const p of ctx.enemies) {
        if (p.type === 'aegis_pylon') {
          p.pylonLinkedIds.delete(enemy.id);
        }
      }
    } else {
      aegisReduced = true;
    }
  }

  // Snapshot player state for v5.0 synergies & conditional build modifiers
  const synergies = modifiers.activeSynergies ?? [];
  const hasSkyPhantom = synergies.includes('sky_phantom');
  const hasAegisJuggernaut = synergies.includes('aegis_juggernaut');
  const hasRailCataclysm = synergies.includes('rail_cataclysm');
  const isHammerHit = opts.hitbox?.weaponId === 'rail_hammer' || opts.isHeavy;

  // Crit determination (guaranteed weapon crit -> parry shatter -> roller exposed -> sky_phantom air -> postDash -> critChance)
  const isRollerExposed =
    enemy.type === 'voltaic_roller' && enemy.state === 'stunned' && enemy.rollerExposed;
  let isCrit =
    opts.guaranteedCrit ||
    isRollerExposed ||
    parryShattered ||
    (opts.canTriggerProcs && isPlayerAirborne && hasSkyPhantom);
  if (!isCrit && opts.canTriggerProcs) {
    if (player.consumePostDashCrit()) {
      isCrit = true;
      if (opts.hitbox) {
        opts.hitbox.isCrit = true;
      }
    } else if (Math.random() < modifiers.critChance) {
      isCrit = true;
    }
  }

  // Damage multipliers: Aegis reduction, air combo, shard greed, aegis_juggernaut, backstab, crit, Boss stagger & poise vuln
  let dmg = opts.rawDamage;
  if (aegisReduced) {
    dmg *= 1 - COMBAT.AEGIS_SHIELD_LIGHT_REDUCTION;
  }
  if (isPlayerAirborne && modifiers.airComboDamageBonus > 0) {
    dmg *= 1 + modifiers.airComboDamageBonus;
  }
  if (modifiers.shardGreedBonusPer50 > 0 && playerSnap.shards >= 50) {
    const greedBonus = Math.min(
      0.8,
      Math.floor(playerSnap.shards / 50) * modifiers.shardGreedBonusPer50,
    );
    dmg *= 1 + greedBonus;
  }
  if (hasAegisJuggernaut && playerSnap.shield > 0) {
    dmg *= 1.25;
  }
  if (parryShattered) {
    dmg *= 1.25;
  }
  const appliedBackstab = isBackstab && modifiers.backstabBonus > 0;
  if (appliedBackstab) {
    dmg *= 1 + modifiers.backstabBonus;
  }
  if (isCrit) {
    const effectiveCritMult =
      modifiers.critDamageMult + (isPlayerAirborne && hasSkyPhantom ? 0.25 : 0);
    dmg *= effectiveCritMult;
  }
  if (bossFlag && enemy.state === 'staggered') {
    dmg *= COMBAT.BOSS_STAGGER_DAMAGE_MULT;
  } else if (enemy.poiseBrokenTimer > 0 && !isRollerExposed) {
    dmg *= COMBAT.ENEMY_POISE_BREAK_VULN_MULT;
  }

  // v7.0 CHIMERA-04 Anti-Parry-Cheese: cap reflected canister damage (42) + diminishing returns per volley!
  if (enemy.type === 'boss_chimera' && opts.isDeflected) {
    enemy.chimeraReflectedTimer = 1.6;
    const hitIdx = enemy.chimeraReflectedCount;
    enemy.chimeraReflectedCount += 1;
    const dimMult = hitIdx === 0 ? 1.0 : hitIdx === 1 ? 0.65 : 0.4;
    const hitCap = Math.round(BOSS_CHIMERA_CANISTER_CONFIG.REFLECTED_DAMAGE_CAP * dimMult);
    dmg = Math.min(dmg * dimMult, hitCap);
  }

  // v7.0 Poise Wakeup Hyperarmor: HP damage stays 100% normal (NEVER locked or reduced)!
  const wakeupHyperarmor = enemy.poiseWakeupTimer > 0;

  const finalDamage = Math.max(1, Math.round(dmg));
  const isFinisher = Boolean(opts.hitbox?.isFinisher);

  enemy.hp = Math.max(0, enemy.hp - finalDamage);

  // Resolve poise damage with v5.0 poiseDamageMult, hammerPoiseMult & aegis_juggernaut synergy!
  let poiseDmg =
    opts.poiseDamage ??
    opts.hitbox?.poiseDamage ??
    (opts.isHeavy
      ? COMBAT.POISE_DMG_HAMMER_LIGHT
      : opts.isChargeAttack
        ? COMBAT.POISE_DMG_BLADE_CHARGE
        : isFinisher
          ? COMBAT.POISE_DMG_BLADE_FINISHER
          : COMBAT.POISE_DMG_BLADE_LIGHT);
  poiseDmg *= modifiers.poiseDamageMult;
  if (isHammerHit) {
    poiseDmg *= modifiers.hammerPoiseMult;
  }
  if (hasAegisJuggernaut && playerSnap.shield > 0) {
    poiseDmg *= 1.35;
  }
  // v7.0 Poise Wakeup Hyperarmor: incoming poise damage reduced by 80%
  if (wakeupHyperarmor) {
    poiseDmg *= 1 - POISE_WAKEUP_POISE_DR;
  }

  // v3.0 / v5.0 / v7.0 Boss Overload Stagger & Poise Break (ALL 3 Act Bosses + 24/swing deflect cap!)
  let isStaggerBreak = false;
  let staggerBreakSource: 'charge' | 'deflect' | 'heavy' = 'heavy';
  if (
    bossFlag &&
    enemy.hp > 0 &&
    enemy.staggerMax > 0 &&
    enemy.state !== 'staggered' &&
    enemy.state !== 'phase_transition'
  ) {
    let staggerGain = 0;
    if (opts.isDeflected) {
      let baseStagger = opts.staggerPower ?? 16;
      if (wakeupHyperarmor) {
        baseStagger *= 1 - POISE_WAKEUP_POISE_DR;
      }
      const cap =
        opts.swingStaggerCap ??
        (enemy.type === 'boss_chimera'
          ? BOSS_CHIMERA_CANISTER_CONFIG.SWING_STAGGER_CAP
          : DEFLECT_CAPACITOR_CONFIG.SWING_BOSS_STAGGER_CAP);
      const swingKey = opts.deflectedSwingId;
      if (swingKey) {
        const used = ctx.swingBossStaggerAccum.get(swingKey) ?? 0;
        const remaining = Math.max(0, cap - used);
        staggerGain = Math.min(baseStagger, remaining);
        const nextUsed = used + staggerGain;
        ctx.swingBossStaggerAccum.set(swingKey, nextUsed);
        if (opts.hitbox) {
          opts.hitbox.deflectedBossStaggerAccum = nextUsed;
        }
        if (ctx.swingBossStaggerAccum.size > 64) {
          const oldestKey = ctx.swingBossStaggerAccum.keys().next().value;
          if (oldestKey !== undefined) {
            ctx.swingBossStaggerAccum.delete(oldestKey);
          }
        }
      } else {
        staggerGain = Math.min(baseStagger, cap);
      }
      staggerBreakSource = 'deflect';
    } else if (opts.staggerPower && opts.staggerPower > 0) {
      staggerGain = opts.staggerPower;
      staggerBreakSource = opts.isChargeAttack ? 'charge' : 'heavy';
    } else if (opts.isHeavy) {
      staggerGain = 24;
      staggerBreakSource = 'heavy';
    } else if (opts.hitbox?.isFinisher || opts.hitbox?.isDashSlash) {
      staggerGain = 14;
      staggerBreakSource = 'heavy';
    } else if (isCrit) {
      staggerGain = 8;
      staggerBreakSource = 'heavy';
    }

    if (!opts.isDeflected && wakeupHyperarmor) {
      staggerGain *= 1 - POISE_WAKEUP_POISE_DR;
    }

    if (staggerGain > 0) {
      enemy.staggerGauge = Math.min(enemy.staggerMax, enemy.staggerGauge + staggerGain);
    }

    // Sync Boss poise gauge too (clamp deflected poise damage by staggerGain so volley cannot bypass 24 cap!)
    const bossPoiseDmg = opts.isDeflected ? Math.min(poiseDmg, staggerGain) : poiseDmg;
    enemy.poise = Math.max(0, enemy.poise - bossPoiseDmg);
    enemy.poiseRegenDelay = COMBAT.ENEMY_POISE_REGEN_DELAY_SEC;

    if (enemy.staggerGauge >= enemy.staggerMax || enemy.poise <= 0) {
      isStaggerBreak = true;
      poiseBroken = true;
      ctx.clearEnemyTelegraph(enemy);
      enemy.state = 'staggered';
      enemy.staggerTimer = COMBAT.BOSS_STAGGER_DURATION_SEC;
      enemy.stateTimer = COMBAT.BOSS_STAGGER_DURATION_SEC;
      enemy.poise = 0;
      enemy.poiseBrokenTimer = COMBAT.ENEMY_POISE_STUN_SEC;
      enemy.staggerGauge = 0;
      enemy.vx = opts.facing * 90;
      enemy.squash.impulse(1.26, 0.78);
    }
  }

  // v4.0 / v5.0 / v6.0 / v7.0 Hitstun, Poise, Wakeup Hyperarmor, Anti-Air Overload & No-Hitstun Respect
  const usesHeavyPoise = enemy.heavyArmor || Boolean(enemy.eliteAffix);
  const isStrongHit =
    opts.isHeavy ||
    isFinisher ||
    Boolean(opts.isChargeAttack) ||
    Boolean(opts.isMorphAttack) ||
    Boolean(opts.isDeflected);
  const overloadArmorActive =
    enemy.antiAirOverloadTimer > 0 &&
    !opts.isHeavy &&
    !opts.isChargeAttack &&
    !opts.isMorphAttack &&
    !shieldBroken;
  const hitstunImmune = overloadArmorActive || wakeupHyperarmor;

  if (!bossFlag && enemy.hp > 0 && !parryShattered) {
    if (opts.noHitstun) {
      // Light chip sources (e.g. dash_arc): deal only poise damage with ZERO hitstun or interrupt!
      if (enemy.poiseBrokenTimer <= 0 && !shieldBroken && poiseDmg > 0) {
        enemy.poise = Math.max(0, enemy.poise - poiseDmg);
        enemy.poiseRegenDelay = COMBAT.ENEMY_POISE_REGEN_DELAY_SEC;
      }
    } else if (
      // Voltaic Roller Rail Hammer counter during charge or roll -> instant poise shatter & flip!
      enemy.type === 'voltaic_roller' &&
      (enemy.state === 'charge' || enemy.state === 'roll') &&
      (opts.isHeavy || opts.breaksShield) &&
      !wakeupHyperarmor
    ) {
      enemy.poise = 0;
      enemy.poiseRegenDelay = COMBAT.ENEMY_POISE_REGEN_DELAY_SEC;
      ctx.flipRollerStunned(enemy, opts.facing * 120, -165);
      poiseBroken = true;
    } else if (!usesHeavyPoise) {
      enemy.poise = Math.max(0, enemy.poise - poiseDmg);
      enemy.poiseRegenDelay = COMBAT.ENEMY_POISE_REGEN_DELAY_SEC;

      if (!hitstunImmune) {
        // Light/Medium Enemies: immediately cancel any active telegraph, full combo hitstun!
        const wasTelegraphing =
          enemy.telegraphTimer > 0 ||
          enemy.telegraphType !== undefined ||
          enemy.state === 'telegraph' ||
          enemy.state === 'aim' ||
          enemy.state === 'blink_telegraph' ||
          enemy.state === 'blink' ||
          enemy.state === 'pulse_telegraph' ||
          enemy.state === 'cast_telegraph' ||
          enemy.state === 'anti_air_telegraph';

        if (wasTelegraphing) {
          ctx.clearEnemyTelegraph(enemy);
          enemy.attackCooldown = Math.max(
            enemy.attackCooldown,
            COMBAT.ENEMY_INTERRUPT_COOLDOWN_SEC,
          );
        }

        enemy.phaseAlpha = 1;
        enemy.state = 'hurt';
        const stunSec = isStrongHit
          ? COMBAT.ENEMY_HEAVY_HITSTUN_SEC
          : COMBAT.ENEMY_LIGHT_HITSTUN_SEC;
        enemy.hitStunTimer = Math.max(enemy.hitStunTimer, stunSec);
      }
    } else {
      // Heavy / Armored / Elite Enemies: poise gauge + backstab bonus on Riot Enforcer
      if (enemy.type === 'riot_enforcer' && isBackstab && !shieldBroken && !hitstunImmune) {
        enemy.hitStunTimer = Math.max(
          enemy.hitStunTimer,
          COMBAT.ENEMY_BACKSTAB_HITSTUN_SEC,
        );
        if (enemy.state === 'telegraph_bash' || enemy.telegraphTimer > 0) {
          ctx.clearEnemyTelegraph(enemy);
          enemy.state = 'hurt';
          enemy.attackCooldown = Math.max(
            enemy.attackCooldown,
            COMBAT.ENEMY_INTERRUPT_COOLDOWN_SEC,
          );
        }
      }

      if (enemy.poiseBrokenTimer <= 0 && !shieldBroken) {
        enemy.poise = Math.max(0, enemy.poise - poiseDmg);
        enemy.poiseRegenDelay = COMBAT.ENEMY_POISE_REGEN_DELAY_SEC;

        if (enemy.poise <= 0) {
          poiseBroken = true;
          ctx.clearEnemyTelegraph(enemy);
          enemy.phaseAlpha = 1;
          const stunSec =
            enemy.type === 'voltaic_roller'
              ? ENEMY_STATS.voltaic_roller.stunExposedSec
              : COMBAT.ENEMY_POISE_STUN_SEC;
          if (enemy.type === 'voltaic_roller') {
            enemy.rollerExposed = true;
          }
          enemy.state = 'stunned';
          enemy.poiseBrokenTimer = Math.max(enemy.poiseBrokenTimer, stunSec);
          enemy.stateTimer = Math.max(enemy.stateTimer, stunSec);
          enemy.attackCooldown = Math.max(
            enemy.attackCooldown,
            COMBAT.ENEMY_INTERRUPT_COOLDOWN_SEC,
          );
          enemy.squash.impulse(1.22, 0.78);
        } else if (!hitstunImmune && !(enemy.type === 'riot_enforcer' && isBackstab)) {
          enemy.hitStunTimer = Math.max(
            enemy.hitStunTimer,
            COMBAT.ENEMY_HEAVY_LIGHT_STUN_SEC,
          );
        }
      }
    }
  }

  // Trigger immediate Anti-Air Overload super-armor visual & fast anti-air counterattack on 2nd pogo hit!
  if (triggeredPogoOverload && enemy.hp > 0 && !poiseBroken && !shieldBroken) {
    ctx.activatePogoOverloadCounter(enemy, player);
  }

  // Crisp 2-stage hurt feedback: flash + white outline + high-freq jitter + squash
  enemy.hitFlashTimer = JUICE.ENEMY_HIT_FLASH_MS / 1000;
  enemy.hitOutlineTimer = opts.noHitstun ? 0.04 : JUICE.ENEMY_HIT_OUTLINE_MS / 1000;
  if (!opts.noHitstun) {
    enemy.hitJitterTimer = JUICE.ENEMY_HIT_JITTER_MS / 1000;
    enemy.hitJitterX = opts.facing * JUICE.ENEMY_HIT_JITTER_AMP;
    enemy.hitJitterY = -0.8;
    enemy.squash.impulse(JUICE.ENEMY_SQUASH_X, JUICE.ENEMY_SQUASH_Y);
  }

  // Smooth knockback scaled by enemy weight/poise (Rail Turret stays bolted; noKnockback skips!)
  if (opts.noKnockback) {
    // No knockback velocity impulse
  } else if (enemy.type === 'rail_turret') {
    enemy.vx = 0;
  } else if (bossFlag) {
    if (enemy.state === 'idle' || enemy.state === 'staggered' || enemy.state === 'stunned') {
      enemy.vx += opts.knockback.x * (enemy.state === 'staggered' ? 0.25 : 0.15);
    }
  } else if (hitstunImmune) {
    // Super-armor / poise wakeup hyperarmor resists knockback & cannot be launched
    enemy.vx += opts.knockback.x * 0.15;
  } else if (usesHeavyPoise) {
    const kbMult = shieldBroken || poiseBroken ? 0.92 : isBackstab ? 0.65 : 0.35;
    enemy.vx = opts.knockback.x * kbMult;
    if (opts.knockback.y < 0 && (shieldBroken || poiseBroken)) {
      enemy.vy = Math.min(enemy.vy, opts.knockback.y * 0.55);
    }
  } else {
    enemy.vx = opts.knockback.x;
    if (opts.knockback.y !== 0) {
      const yScale =
        enemy.type === 'sniper_drone' ||
        enemy.type === 'aegis_pylon' ||
        enemy.type === 'gravity_weaver' ||
        enemy.type === 'necrotech_medibot'
          ? 0.65
          : 0.85;
      enemy.vy = opts.knockback.y * yScale;
    }
  }

  // Heavy stun on deflected bullet impact (skipped while poise wakeup hyperarmor is active!)
  if (opts.isDeflected && !bossFlag && enemy.hp > 0 && !wakeupHyperarmor) {
    enemy.hitStunTimer = Math.max(enemy.hitStunTimer, COMBAT.ENEMY_HEAVY_HITSTUN_SEC);
  }

  // Hitstop cadence
  let finalHitstop: number;
  if (opts.noHitstun && opts.hitstopMs === 0) {
    finalHitstop = 0;
  } else if (isStaggerBreak || poiseBroken) {
    finalHitstop = Math.max(85, opts.hitstopMs);
  } else if (opts.hitbox && opts.isChargeAttack) {
    finalHitstop = Math.max(opts.hitstopMs, COMBAT.HEAVY_HITSTOP_MS);
  } else if (opts.isDeflected && !shieldBroken) {
    finalHitstop = opts.hitstopMs;
  } else if (shieldBroken || opts.isHeavy) {
    finalHitstop = Math.max(opts.hitstopMs, COMBAT.HEAVY_HITSTOP_MS);
  } else if (isCrit || isFinisher) {
    finalHitstop = opts.hitbox ? COMBAT.CRIT_HITSTOP_MS : opts.hitstopMs;
  } else if (opts.hitbox) {
    finalHitstop = COMBAT.LIGHT_HITSTOP_MS;
  } else {
    finalHitstop = opts.hitstopMs;
  }

  const finalShake = isStaggerBreak
    ? Math.max(opts.shakeIntensity, 8.5)
    : shieldBroken || poiseBroken
      ? Math.max(opts.shakeIntensity, 6.5)
      : isCrit || isFinisher
        ? Math.max(opts.shakeIntensity, 4.8)
        : opts.shakeIntensity;

  const impactX = shieldBroken
    ? shieldSurfaceX
    : center.x - opts.facing * Math.min(8, enemy.w * 0.25);

  ctx.bus.emit('enemy:hit', {
    enemyId: enemy.id,
    enemyType: enemy.type,
    x: center.x,
    y: center.y,
    damage: finalDamage,
    isCrit,
    isBackstab: appliedBackstab,
    blocked,
    shieldBroken,
    hitstopMs: finalHitstop,
    shakeIntensity: finalShake,
    facing: opts.facing,
    slashAngle: resolvedSlashAngle,
    weaponId: opts.hitbox?.weaponId,
    comboStep: opts.hitbox?.comboStep,
    isHeavy: opts.isHeavy,
    isFinisher,
    impactX,
    impactY,
    isChargeAttack: opts.isChargeAttack,
    isMorphAttack: opts.isMorphAttack,
    attackDir: opts.attackDir,
    isStaggerBreak,
    poiseBroken,
  });

  if (poiseBroken) {
    const breakDur =
      enemy.type === 'voltaic_roller'
        ? ENEMY_STATS.voltaic_roller.stunExposedSec
        : parryShattered && enemy.type === 'cyber_ronin'
          ? 1.8
          : COMBAT.ENEMY_POISE_STUN_SEC;
    ctx.bus.emit('enemy:poise_break', {
      enemyId: enemy.id,
      enemyType: enemy.type,
      x: center.x,
      y: center.y,
      durationSec: breakDur,
    });
    ctx.bus.emit('input:rumble', {
      weak: 0.5,
      strong: 0.85,
      durationMs: 160,
    });

    // v5.0 Poise Break Electromagnetic Nova AOE!
    if (modifiers.poiseBreakNova > 0 && opts.canTriggerProcs) {
      const novaDamage = Math.max(8, Math.round(24 * modifiers.poiseBreakNova * modifiers.damageMult));
      const novaRadius = 90;
      ctx.bus.emit('combat:poise_nova', {
        x: center.x,
        y: center.y,
        radius: novaRadius,
        damage: novaDamage,
      });
      for (const other of ctx.enemies) {
        if (other.id === enemy.id || other.dead || other.state === 'volatile_countdown') continue;
        const oc = getCenterOf(other);
        if (Math.hypot(oc.x - center.x, oc.y - center.y) <= novaRadius) {
          const kbDir: Direction = oc.x >= center.x ? 1 : -1;
          damageEnemy(
    ctx,
            other,
            {
              rawDamage: novaDamage,
              knockback: { x: kbDir * 145, y: -95 },
              hitstopMs: 0,
              shakeIntensity: 3.5,
              facing: kbDir,
              sourceX: center.x,
              guaranteedCrit: false,
              breaksShield: false,
              isHeavy: false,
              canTriggerProcs: false,
              poiseDamage: 24,
            },
            player,
            modifiers,
          );
        }
      }
    }
  }

  // v5.0 Finisher / Poise-Break Heal Relic!
  if (
    modifiers.finisherHealAmount > 0 &&
    opts.canTriggerProcs &&
    (poiseBroken || (enemy.hp <= 0 && (isFinisher || isCrit)))
  ) {
    const healAmt = Math.max(
      1,
      Math.round(modifiers.finisherHealAmount * (modifiers.healEfficiencyMult || 1)),
    );
    player.heal(healAmt);
  }

  // v5.0 Rail Hammer Sky Lightning Strike (Relic / Weapon Mod / rail_cataclysm Synergy!)
  if (isHammerHit && opts.canTriggerProcs) {
    const activeMods = opts.activeWeaponMods ?? ctx.lastActiveWeaponMods;
    const lightningStacks =
      modifiers.hammerLightningStacks +
      (activeMods?.has('hammer_orbital_strike') ? 1 : 0) +
      (hasRailCataclysm ? 1 : 0);
    if (lightningStacks > 0) {
      const strikeDmg = Math.max(
        14,
        Math.round((26 + (lightningStacks - 1) * 14) * modifiers.damageMult),
      );
      ctx.bus.emit('combat:thunder_strike', {
        x: center.x,
        y: center.y,
        damage: strikeDmg,
      });
      ctx.projectiles.push({
        id: `p_thunder_${++ctx.projSeq}`,
        owner: 'player',
        kind: 'thunder_bolt',
        x: center.x - 16,
        y: Math.max(TILE_SIZE, enemy.y - 96),
        vx: 0,
        vy: 0,
        w: 32,
        h: enemy.h + 104,
        damage: strikeDmg,
        color: PALETTE.NEON_CYAN,
        life: 0.24,
        maxLife: 0.24,
        piercing: true,
        breaksShield: true,
        poiseDamage: 28,
        staggerPower: 18,
        hitIds: new Set<string>([enemy.id]),
      });
      // Immediate direct bolt impact on struck target too if still alive
      if (enemy.hp > 0) {
        damageEnemy(
    ctx,
          enemy,
          {
            rawDamage: strikeDmg,
            knockback: { x: opts.facing * 60, y: -40 },
            hitstopMs: 0,
            shakeIntensity: 3.5,
            facing: opts.facing,
            sourceX: center.x,
            guaranteedCrit: true,
            breaksShield: true,
            isHeavy: false,
            canTriggerProcs: false,
            poiseDamage: 20,
            staggerPower: 14,
          },
          player,
          modifiers,
        );
      }
    }
  }

  if (finalHitstop > 0) {
    ctx.bus.emit('combat:hitstop', { durationMs: finalHitstop });
  }
  if (finalShake > 0) {
    ctx.bus.emit('camera:shake', {
      intensity: finalShake,
      durationMs:
        isStaggerBreak
          ? 260
          : opts.isHeavy || shieldBroken || poiseBroken
            ? 175
            : 110,
      dirX: opts.facing,
    });
  }

  if (!blocked && (isCrit || isFinisher)) {
    ctx.bus.emit('vfx:slash_cut', {
      x: impactX,
      y: impactY,
      angle: resolvedSlashAngle,
      length: isFinisher ? 92 : 76,
      color: isFinisher ? PALETTE.NEON_MAGENTA : PALETTE.NEON_CYAN,
      durationMs: 150,
    });
    ctx.bus.emit('vfx:chromatic', {
      durationMs: JUICE.CHROMATIC_DURATION_MS,
      intensityPx: opts.isHeavy ? JUICE.CHROMATIC_HEAVY_PX : JUICE.CHROMATIC_CRIT_PX,
    });
  }

  if (isStaggerBreak) {
    ctx.bus.emit('boss:stagger', {
      bossId: enemy.id,
      bossType: enemy.type,
      x: center.x,
      y: center.y,
      durationMs: Math.round(COMBAT.BOSS_STAGGER_DURATION_SEC * 1000),
      source: staggerBreakSource,
    });
    ctx.bus.emit('combat:slowmo', {
      scale: JUICE.SLOWMO_SCALE,
      durationMs: JUICE.SLOWMO_DURATION_MS,
      recoverMs: JUICE.SLOWMO_RECOVER_MS,
    });
    ctx.bus.emit('vfx:chromatic', {
      durationMs: 140,
      intensityPx: JUICE.CHROMATIC_HEAVY_PX,
    });
    ctx.bus.emit('combat:shockwave', {
      x: center.x,
      y: center.y,
      radius: 112,
      color: PALETTE.NEON_AMBER,
    });
  } else if (shieldBroken) {
    ctx.bus.emit('combat:slowmo', {
      scale: JUICE.SLOWMO_SCALE,
      durationMs: JUICE.SLOWMO_DURATION_MS,
      recoverMs: JUICE.SLOWMO_RECOVER_MS,
    });
  }

  // Schedule delayed dimensional cut follow-up slice (v4.0 nerfed to COMBAT.BLADE_CHARGE_DIMCUT_MULT = 0.25)
  if (opts.triggersDimensionalCut && enemy.hp > 0) {
    enemy.dimCutTimer = 0.18;
    enemy.dimCutDamage = Math.max(4, Math.round(finalDamage * COMBAT.BLADE_CHARGE_DIMCUT_MULT));
    enemy.dimCutFacing = opts.facing;
  }

  // Acid DoT proc
  if (opts.canTriggerProcs && modifiers.acidDotStacks > 0 && enemy.hp > 0) {
    enemy.acidTimer = COMBAT.ACID_DOT_DURATION;
    enemy.acidStacks = Math.max(enemy.acidStacks, modifiers.acidDotStacks);
    if (enemy.acidTickTimer <= 0) {
      enemy.acidTickTimer = COMBAT.ACID_DOT_TICK;
    }
  }

  // Chain lightning proc on crit (supports storm_overload +1 jump bonus!)
  const totalChainJumps =
    (modifiers.critChainCount > 0 ? Math.floor(modifiers.critChainCount) : 0) +
    (opts.bonusChainJumps ?? 0);
  if (opts.canTriggerProcs && isCrit && totalChainJumps > 0) {
    ctx.triggerChainLightning(enemy, finalDamage, player, modifiers, totalChainJumps);
  }

  // Check Boss Phase 2 transition (deferred while staggered so punish window isn't cut short)
  if (
    bossFlag &&
    enemy.bossPhase === 1 &&
    enemy.state !== 'staggered' &&
    enemy.hp > 0 &&
    enemy.hp <= enemy.maxHp * getBossPhase2Ratio(enemy.type)
  ) {
    ctx.triggerBossPhase2(enemy);
  }

  // Handle lethal damage (supports Volatile elite 0.75s detonation countdown)
  if (enemy.hp <= 0) {
    ctx.handleLethalDamage(enemy, player, modifiers);
  }

  return 'hit';
}
