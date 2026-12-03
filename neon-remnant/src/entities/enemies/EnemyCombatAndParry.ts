import { aabbOverlap, hasLineOfSight } from '../../combat/Physics';
import {
  BOSS_CHIMERA_CANISTER_CONFIG,
  COMBAT,
  DEFLECT_CAPACITOR_CONFIG,
  ENEMY_STATS,
  PALETTE,
  PHASE_BARRIER_CONFIG,
  POISE_WAKEUP_DURATION,
  POISE_WAKEUP_LIGHT_DURATION,
  TELEGRAPH_FLOORS,
} from '../../core/Config';
import type {
  AABB,
  AttackHitbox,
  ComputedBuildModifiers,
  Direction,
  ProjectileEntity,
  RoomInstance,
  Vec2,
  WeaponModId,
} from '../../types/game';
import type { Player } from '../Player';
import {
  NON_DEFLECTABLE_PROJECTILES,
  isAntiAirEnemyType,
  isBossType,
  getCenterOf,
  clamp,
  type EnemyRuntime,
  type EnemyContext,
} from './EnemyRuntimeTypes';

export function scaledDamage(ctx: EnemyContext, enemy: EnemyRuntime, baseDamage: number): number {
  return Math.max(1, Math.round(baseDamage * enemy.damageMult));
}

/**
 * v7.0 Poise Break Wakeup Hyperarmor:
 * Refills poise, grants 1.15s hitstun immunity + 80% poise DR (while taking 100% normal HP damage),
 * emits 'enemy:poise_wakeup', and immediately triggers either a crisp backstep disengage or a
 * properly telegraphed counter-attack startup obeying global telegraph floors!
 */

export function triggerPoiseWakeup(
  ctx: EnemyContext,
  enemy: EnemyRuntime,
  room: RoomInstance,
  playerCenter: Vec2,
  playerAlive: boolean,
): void {
  const usesHeavyWakeup =
    enemy.heavyArmor || Boolean(enemy.eliteAffix) || isBossType(enemy.type);
  const wakeupDur = usesHeavyWakeup
    ? POISE_WAKEUP_DURATION
    : POISE_WAKEUP_LIGHT_DURATION;

  enemy.poise = enemy.maxPoise;
  enemy.poiseWakeupTimer = wakeupDur;
  enemy.poiseWakeupMax = wakeupDur;
  enemy.hitStunTimer = 0;
  enemy.postStunBreatherTimer = 0;
  enemy.consecutiveHitstunHits = 0;
  enemy.hitstunChainResetTimer = 0;
  enemy.consecutiveAirUpSlashHits = 0;
  enemy.rollerExposed = false;

  const c = getCenterOf(enemy);
  ctx.bus.emit('enemy:poise_wakeup', {
    enemyId: enemy.id,
    enemyType: enemy.type,
    x: c.x,
    y: c.y,
    durationSec: wakeupDur,
  });

  if (isBossType(enemy.type)) {
    return;
  }

  if (!playerAlive) {
    ctx.resetEnemyToIdleState(enemy);
    return;
  }

  const dx = playerCenter.x - c.x;
  const dy = playerCenter.y - c.y;
  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);
  const dirToPlayer: Direction = dx >= 0 ? 1 : -1;
  enemy.facing = dirToPlayer;
  enemy.attackCooldown = Math.min(enemy.attackCooldown, 0.25);

  // v1.1 Smart Overhead/Overlap Anti-Air Wakeup: if player hovers above, counter upward instead of whiffing horizontally!
  if (absDx < 48 && dy < -20 && isAntiAirEnemyType(enemy.type)) {
    ctx.startAntiAirTelegraph(enemy, playerCenter, true);
    return;
  }

  const isHoverUnit =
    enemy.type === 'sniper_drone' ||
    enemy.type === 'aegis_pylon' ||
    enemy.type === 'gravity_weaver' ||
    enemy.type === 'necrotech_medibot';

  if (isHoverUnit || enemy.type === 'acid_bomber') {
    // Crisp disengage backstep away from player
    enemy.vx = -dirToPlayer * 185;
    enemy.vy = isHoverUnit ? -75 : -115;
    enemy.grounded = false;
    ctx.resetEnemyToIdleState(enemy);
    return;
  }

  if (enemy.type === 'rail_turret') {
    enemy.state = 'idle';
    enemy.attackCooldown = 0.25;
    return;
  }

  if (enemy.type === 'phase_assassin') {
    // Crisp ninja backstep disengage to set up next blink
    enemy.vx = -dirToPlayer * 230;
    enemy.vy = -125;
    enemy.grounded = false;
    enemy.state = 'chase';
    enemy.attackCooldown = 0.22;
    return;
  }

  // Close-range heavy / melee enemies wake up into a properly telegraphed counter startup!
  if (absDx < 135 && absDy < 64) {
    if (enemy.type === 'riot_enforcer') {
      const dur = ctx.computeTelegraphDuration(
        enemy,
        ENEMY_STATS.riot_enforcer.telegraphMs / 1000,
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
        x: c.x,
        y: enemy.y - 8,
        kind: 'exclaim',
      });
      return;
    }

    if (enemy.type === 'flame_purifier') {
      const dur = ctx.computeTelegraphDuration(
        enemy,
        ENEMY_STATS.flame_purifier.telegraphMs / 1000,
        TELEGRAPH_FLOORS.STANDARD_SEC,
        true,
      );
      enemy.state = 'telegraph';
      enemy.stateTimer = dur;
      enemy.telegraphTimer = dur;
      enemy.telegraphDuration = dur;
      enemy.telegraphType = 'flame';
      enemy.telegraphKind = 'flame';
      enemy.telegraphHeight = 24;
      enemy.telegraphUnparryable = true;
      ctx.applyHorizontalLungeTelegraph(
        enemy,
        room,
        enemy.facing,
        0,
        ENEMY_STATS.flame_purifier.flameRange,
      );
      enemy.telegraphTargetY = c.y;
      enemy.vx = 0;
      ctx.bus.emit('enemy:telegraph', {
        enemyId: enemy.id,
        enemyType: enemy.type,
        x: c.x,
        y: enemy.y - 8,
        kind: 'flame',
      });
      ctx.emitUnparryableAlert(enemy, c.x, c.y);
      return;
    }

    if (enemy.type === 'cyber_ronin') {
      const dur = ctx.computeTelegraphDuration(
        enemy,
        ENEMY_STATS.cyber_ronin.telegraphMs / 1000,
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
        x: c.x,
        y: enemy.y - 8,
        kind: 'exclaim',
      });
      return;
    }

    if (enemy.type === 'voltaic_roller') {
      const dur = ctx.computeTelegraphDuration(
        enemy,
        ENEMY_STATS.voltaic_roller.telegraphMs / 1000,
        TELEGRAPH_FLOORS.STANDARD_SEC,
        true,
      );
      const effMult = ctx.getEffectiveSpeedMult(enemy);
      const rollSpeed = ENEMY_STATS.voltaic_roller.rollSpeed * Math.min(1.28, effMult);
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
        x: c.x,
        y: enemy.y - 8,
        kind: 'roll',
      });
      ctx.bus.emit('enemy:attack_sfx', {
        enemyType: enemy.type,
        kind: 'roller_charge',
        x: c.x,
        y: c.y,
      });
      return;
    }

    if (enemy.type === 'scrap_stalker') {
      const dur = ctx.computeTelegraphDuration(
        enemy,
        ENEMY_STATS.scrap_stalker.telegraphMs / 1000,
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
        ENEMY_STATS.scrap_stalker.lungeSpeed * lungeMult,
        ENEMY_STATS.scrap_stalker.lungeSpeed * 0.65 * lungeMult,
        220,
        0.28,
      );
      ctx.applyHorizontalLungeTelegraph(enemy, room, enemy.facing, lungeDisp, 8);
      enemy.vx = 0;
      ctx.bus.emit('enemy:telegraph', {
        enemyId: enemy.id,
        enemyType: enemy.type,
        x: c.x,
        y: enemy.y - 6,
        kind: 'exclaim',
      });
      return;
    }
  }

  // Default wakeup: crisp backstep disengage if space permits, then chase/march
  if (!ctx.isLedgeOrSpikeAhead(room, enemy, (-dirToPlayer) as Direction)) {
    enemy.vx = -dirToPlayer * 160;
    enemy.vy = -85;
    enemy.grounded = false;
  }
  ctx.resetEnemyToIdleState(enemy);
}

export function applyPlayerHit(
  ctx: EnemyContext,
  enemy: EnemyRuntime | undefined,
  player: Player,
  amount: number,
  kbDir: Direction,
  noKnockback = false,
): boolean {
  const dealt = player.takeDamage(amount, kbDir, false, noKnockback);
  if (
    dealt &&
    enemy &&
    !enemy.dead &&
    enemy.state !== 'volatile_countdown' &&
    enemy.eliteAffix === 'vampiric'
  ) {
    const healAmt = Math.max(4, Math.round(enemy.maxHp * 0.16));
    const prevHp = enemy.hp;
    enemy.hp = Math.min(enemy.maxHp, enemy.hp + healAmt);
    const actual = enemy.hp - prevHp;
    const c = getCenterOf(enemy);
    ctx.bus.emit('vfx:floating_text', {
      x: c.x,
      y: enemy.y - 8,
      text: `+${actual > 0 ? actual : healAmt} HP`,
      color: '#FF2255',
      size: 'sm',
      lifeMs: 650,
      vy: -32,
    });
  }
  return dealt;
}

export function deflectEnemyProjectile(
  ctx: EnemyContext,
  proj: ProjectileEntity,
  deflectInputFacing: Direction,
  player: Player,
  modifiers: ComputedBuildModifiers,
  hitbox?: AttackHitbox,
): void {
  const swingId = hitbox?.swingId ?? hitbox?.id ?? `wave_deflect_${++ctx.projSeq}`;
  const deflectedCountInSwing = hitbox?.deflectCount ?? 1;
  const grantsDeflectCrit = Boolean(COMBAT.DEFLECT_DEFAULT_CRIT);

  proj.owner = 'player';
  proj.deflected = true;
  proj.deflectedCrit = grantsDeflectCrit;
  proj.deflectedSwingId = swingId;
  proj.swingStaggerCap = DEFLECT_CAPACITOR_CONFIG.SWING_BOSS_STAGGER_CAP;
  proj.color =
    proj.kind === 'acid_flask' || proj.kind === 'poison_canister'
      ? PALETTE.ACID_GREEN
      : PALETTE.NEON_CYAN;
  proj.hitIds.clear();
  proj.life = Math.max(proj.life, 1.85);
  proj.maxLife = proj.life;
  proj.breaksShield = true;
  proj.poiseDamage = Math.max(proj.poiseDamage ?? 0, 28);
  proj.homingStrength = undefined;

  const isToxicCanister = proj.kind === 'poison_canister' || Boolean(proj.isToxicCanister);
  if (isToxicCanister) {
    proj.isToxicCanister = true;
    proj.staggerPower = BOSS_CHIMERA_CANISTER_CONFIG.REFLECTED_STAGGER_PER_CANISTER;
  } else {
    proj.staggerPower = Math.max(proj.staggerPower ?? 0, 16);
  }

  const speed = Math.hypot(proj.vx, proj.vy);
  if (proj.kind === 'acid_flask' || proj.kind === 'poison_canister') {
    proj.gravity = 520;
    proj.vx = Math.abs(proj.vx) > 20 ? -proj.vx * 1.48 : deflectInputFacing * 330;
    proj.vy = clamp(-Math.abs(proj.vy) * 0.9 - 140, -350, -115);
  } else if (speed < 10) {
    proj.vx = deflectInputFacing * 680;
    proj.vy = 0;
  } else {
    proj.vx = -proj.vx * COMBAT.DEFLECT_SPEED_MULT;
    proj.vy = -proj.vy * COMBAT.DEFLECT_SPEED_MULT;
  }

  const baseDeflectMult = isToxicCanister
    ? BOSS_CHIMERA_CANISTER_CONFIG.REFLECTED_DAMAGE_MULT
    : COMBAT.DEFLECT_DAMAGE_MULT;
  const deflectMult = baseDeflectMult * (1 + modifiers.deflectDamageBonus);
  proj.damage = Math.max(6, Math.round(proj.damage * deflectMult));

  const projCenterX = proj.x + proj.w * 0.5;
  const projCenterY = proj.y + proj.h * 0.5;
  const deflectFacing: Direction =
    proj.vx !== 0 ? (Math.sign(proj.vx) as Direction) : deflectInputFacing;

  // v5.0 / v7.0 Deflect Split Relic: spawn 2 angled homing split bolts sharing the swing stagger cap
  if (modifiers.deflectSplitCount > 0) {
    const baseAngle = Math.atan2(proj.vy, proj.vx);
    const baseSpeed = Math.max(320, Math.hypot(proj.vx, proj.vy) * 0.85);
    const splitDamage = Math.max(6, Math.round(proj.damage * 0.65));
    const splitOffsets = [-0.26, 0.26];
    for (const offset of splitOffsets) {
      const ang = baseAngle + offset;
      ctx.projectiles.push({
        id: `p_deflect_split_${++ctx.projSeq}`,
        owner: 'player',
        kind: 'turret_plasma',
        x: projCenterX - 5,
        y: projCenterY - 3,
        vx: Math.cos(ang) * baseSpeed,
        vy: Math.sin(ang) * baseSpeed,
        w: 10,
        h: 6,
        damage: splitDamage,
        color: PALETTE.NEON_CYAN,
        life: 1.5,
        maxLife: 1.5,
        deflected: true,
        deflectedCrit: grantsDeflectCrit,
        deflectedSwingId: swingId,
        swingStaggerCap: DEFLECT_CAPACITOR_CONFIG.SWING_BOSS_STAGGER_CAP,
        breaksShield: true,
        poiseDamage: 18,
        staggerPower: 10,
        homingStrength: 5.5,
        hitIds: new Set<string>(),
      });
    }
  }

  ctx.bus.emit('combat:bullet_deflected', {
    x: projCenterX,
    y: projCenterY,
    vx: proj.vx,
    vy: proj.vy,
    projectileId: proj.id,
    facing: deflectFacing,
    damage: proj.damage,
    swingId,
    deflectedCountInSwing,
  });
  if (hitbox) {
    if (deflectedCountInSwing <= 1) {
      ctx.bus.emit('combat:hitstop', { durationMs: COMBAT.DEFLECT_HITSTOP_MS });
      ctx.bus.emit('camera:shake', {
        intensity: 5.5,
        durationMs: 140,
        dirX: deflectFacing,
      });
      ctx.bus.emit('vfx:chromatic', {
        durationMs: 90,
        intensityPx: 3,
      });
    }
    // v2.5 Aerial Down-Slash Pogo Bounce off deflected enemy projectiles
    if (hitbox.attackDir === 'down' && !hitbox.pogoTriggered) {
      hitbox.pogoTriggered = true;
      player.triggerPogoBounce(projCenterX, projCenterY, 'bullet');
    }
  } else {
    ctx.bus.emit('camera:shake', {
      intensity: 3.5,
      durationMs: 95,
      dirX: deflectFacing,
    });
  }
}

export function applyPlayerAttack(
  ctx: EnemyContext,
  hitbox: AttackHitbox,
  player: Player,
  modifiers: ComputedBuildModifiers,
  activeWeaponMods?: ReadonlySet<WeaponModId>,
  room?: RoomInstance,
): void {
  const resolvedWeaponMods = activeWeaponMods ?? ctx.lastActiveWeaponMods;
  const activeRoom = room ?? ctx.currentRoom;
  const playerBounds = player.getBounds();
  const playerCenter = player.getCenter();
  const swingKey = hitbox.swingId ?? hitbox.id;

  // v7.0 Multi-Bullet Whole-Volley Katana Deflection (NEVER capped to 1 per swing!)
  // Handles unparryable heavy projectiles & CHIMERA-04 bio-core premature shatter!
  // Strictly honors `hitbox.canDeflect` so non-deflecting echo/DoT/dim-cut hitboxes never trigger reject/shatter!
  if (hitbox.canDeflect) {
    const deflectRect: AABB = {
      x: hitbox.rect.x - 6,
      y: hitbox.rect.y - 6,
      w: hitbox.rect.w + 12,
      h: hitbox.rect.h + 12,
    };

    const snapshotCount = ctx.projectiles.length;
    let anyShattered = false;
    for (let i = 0; i < snapshotCount; i++) {
      const proj = ctx.projectiles[i];
      if (!proj || proj.owner !== 'enemy' || proj.life <= 0) continue;
      if (NON_DEFLECTABLE_PROJECTILES.has(proj.kind)) continue;
      if (!aabbOverlap(deflectRect, proj)) continue;
      if (
        activeRoom &&
        !hasLineOfSight(
          activeRoom,
          playerCenter.x,
          playerCenter.y,
          proj.x + proj.w * 0.5,
          proj.y + proj.h * 0.5,
        )
      ) {
        continue;
      }

      // v7.0 Unparryable heavy projectiles: reject slash with crimson sparks/clang;
      // special CHIMERA-04 bioCore shatters prematurely into a toxic pool at player's feet!
      if (proj.unparryable) {
        let rejectedSet = ctx.unparryableRejectedSwings.get(proj);
        if (!rejectedSet) {
          rejectedSet = new Set<string>();
          ctx.unparryableRejectedSwings.set(proj, rejectedSet);
        }
        if (!rejectedSet.has(swingKey)) {
          rejectedSet.add(swingKey);
          const projCx = proj.x + proj.w * 0.5;
          const projCy = proj.y + proj.h * 0.5;
          ctx.bus.emit('combat:shockwave', {
            x: projCx,
            y: projCy,
            radius: 26,
            color: BOSS_CHIMERA_CANISTER_CONFIG.BIOCORE_ACCENT,
          });
          ctx.bus.emit('camera:shake', {
            intensity: 3.6,
            durationMs: 100,
            dirX: -hitbox.facing,
          });
          ctx.bus.emit('vfx:floating_text', {
            x: projCx,
            y: projCy - 12,
            text: proj.bioCore ? '生化核碎裂!' : '不可弹反!',
            color: BOSS_CHIMERA_CANISTER_CONFIG.BIOCORE_ACCENT,
            size: proj.bioCore ? 'md' : 'sm',
            lifeMs: proj.bioCore ? 720 : 560,
            vy: -34,
          });

          if (proj.bioCore) {
            if (activeRoom) {
              ctx.spawnAcidPool(
                activeRoom,
                playerCenter.x,
                playerBounds.y + playerBounds.h,
                'enemy',
                ctx.projectileSourceEnemy.get(proj),
              );
            }
            ctx.bus.emit('combat:shockwave', {
              x: playerCenter.x,
              y: playerBounds.y + playerBounds.h - 4,
              radius: 52,
              color: BOSS_CHIMERA_CANISTER_CONFIG.BIOCORE_ACCENT,
            });
            proj.life = 0;
            proj.hitIds.add('player');
            anyShattered = true;
          }
        }
        continue;
      }

      // Parryable projectile: gate by front-48ms Active Parry Window + 3-Cell Deflect Capacitor
      const deflectRes = player.tryDeflectWithActiveSwing(hitbox);
      if (deflectRes === 'deflected') {
        deflectEnemyProjectile(ctx, proj, hitbox.facing, player, modifiers, hitbox);
      }
    }

    if (anyShattered) {
      for (let i = ctx.projectiles.length - 1; i >= 0; i--) {
        if (ctx.projectiles[i].life <= 0) {
          ctx.projectiles.splice(i, 1);
        }
      }
    }
  }

  const isHeavyHit = Boolean(
    hitbox.isHeavy ||
      hitbox.isFinisher ||
      hitbox.isChargeAttack ||
      hitbox.isMorphAttack ||
      hitbox.weaponId === 'rail_hammer' ||
      hitbox.slashStyle === 'hammer_slam' ||
      hitbox.slashStyle === 'hammer_morph_slam' ||
      hitbox.slashStyle === 'hammer_charge_quake',
  );

  for (const enemy of ctx.enemies) {
    if (enemy.dead || enemy.state === 'volatile_countdown' || enemy.launchedBomb) continue;
    if (hitbox.hitEntityIds.has(enemy.id)) continue;

    if (aabbOverlap(hitbox.rect, enemy)) {
      // v6.0 Anti-cheese melee Line-of-Sight check (solid walls / locked doors / cracked walls block melee hits!)
      if (
        activeRoom &&
        !ctx.hasMeleeLineOfSight(activeRoom, playerBounds, playerCenter, enemy)
      ) {
        continue;
      }

      hitbox.hitEntityIds.add(enemy.id);
      const isSecondary = Boolean(hitbox.isSecondaryProc || hitbox.isPhantomEcho);
      const hitResult = ctx.damageEnemy(
        enemy,
        {
          rawDamage: hitbox.damage,
          knockback: hitbox.knockback,
          hitstopMs: hitbox.hitstopMs,
          shakeIntensity: hitbox.shakeIntensity,
          facing: hitbox.facing,
          sourceX: playerCenter.x,
          guaranteedCrit: !isSecondary && Boolean(hitbox.isCrit),
          breaksShield: Boolean(hitbox.breaksShield),
          isHeavy: Boolean(hitbox.isHeavy),
          canTriggerProcs: !isSecondary,
          hitbox,
          isChargeAttack: Boolean(hitbox.isChargeAttack),
          isMorphAttack: Boolean(hitbox.isMorphAttack),
          attackDir: hitbox.attackDir,
          staggerPower: hitbox.staggerPower,
          triggersDimensionalCut: Boolean(hitbox.triggersDimensionalCut),
          poiseDamage: hitbox.poiseDamage,
          bonusCritChance: hitbox.bonusCritChance,
          isSecondaryProc: isSecondary,
          activeWeaponMods: resolvedWeaponMods,
        },
        player,
        modifiers,
      );

      // v7.0 Action Combo & Deflect Capacitor melee hit-confirm contract
      if (hitResult === 'hit') {
        player.registerMeleeHit({ isHeavy: isHeavyHit });
      } else if (hitResult === 'parried') {
        hitbox.hitConfirmed = true;
      }

      // v2.5 / v6.0 Aerial Down-Slash Pogo Bounce (passes enemy.id for consecutive same-target decay!)
      if (hitbox.attackDir === 'down' && !hitbox.pogoTriggered) {
        hitbox.pogoTriggered = true;
        player.triggerPogoBounce(enemy.x + enemy.w * 0.5, enemy.y, 'enemy', enemy.id);
      }
    }
  }
}

/**
 * v6.0 Phase Barrier graze detection:
 * Returns 'enemy' if overlapping a living enemy body, 'hitbox' if overlapping an expanded
 * active enemy attack/laser danger box, or 'projectile' if overlapping an expanded enemy projectile.
 */

export function checkPlayerPhaseBarrierGraze(
  ctx: EnemyContext,
  playerBounds: AABB,
  expandPx = PHASE_BARRIER_CONFIG.GRAZE_EXPAND_PX,
): 'enemy' | 'hitbox' | 'projectile' | null {
  // 1. Direct body overlap with any living enemy
  for (const enemy of ctx.enemies) {
    if (enemy.dead || enemy.state === 'volatile_countdown' || enemy.launchedBomb) continue;
    if (aabbOverlap(playerBounds, enemy)) {
      return 'enemy';
    }
  }

  // 2. Expanded active enemy melee / lunge / anti-air / boss attack danger boxes & active beams
  for (const enemy of ctx.enemies) {
    if (enemy.dead || enemy.state === 'volatile_countdown' || enemy.launchedBomb) continue;
    const dangerRect = ctx.getEnemyActiveDangerRect(enemy);
    if (!dangerRect) continue;
    const expanded: AABB = {
      x: dangerRect.x - expandPx,
      y: dangerRect.y - expandPx,
      w: dangerRect.w + expandPx * 2,
      h: dangerRect.h + expandPx * 2,
    };
    if (aabbOverlap(playerBounds, expanded)) {
      return 'hitbox';
    }
  }

  for (const beam of ctx.laserBeams) {
    if (beam.phase !== 'active' || beam.damage <= 0) continue;
    const beamRect = ctx.getLaserBeamRect(beam);
    const expanded: AABB = {
      x: beamRect.x - expandPx,
      y: beamRect.y - expandPx,
      w: beamRect.w + expandPx * 2,
      h: beamRect.h + expandPx * 2,
    };
    if (aabbOverlap(playerBounds, expanded)) {
      return 'hitbox';
    }
  }

  // 3. Expanded hostile enemy projectiles
  for (const proj of ctx.projectiles) {
    if (proj.owner !== 'enemy') continue;
    if ((proj.delayTimer ?? 0) > 0.15) continue;
    const expanded: AABB = {
      x: proj.x - expandPx,
      y: proj.y - expandPx,
      w: proj.w + expandPx * 2,
      h: proj.h + expandPx * 2,
    };
    if (aabbOverlap(playerBounds, expanded)) {
      return 'projectile';
    }
  }

  return null;
}
