import {
  aabbOverlap,
  breakCrackedWallsInRect,
  getTileAt,
  hasGroundSupportBelow,
  isSolidTile,
  worldToTile,
} from '../../combat/Physics';
import {
  COMBAT,
  DASH_ARC_CONFIG,
  ENEMY_AI,
  FROST_MATRIX_CONFIG,
  GRAVITY_WELL_CONFIG,
  PALETTE,
  TILE_SIZE,
} from '../../core/Config';
import {
  TileType,
  type AABB,
  type ComputedBuildModifiers,
  type Direction,
  type ProjectileEntity,
  type RoomInstance,
  type Vec2,
  type WeaponModId,
} from '../../types/game';
import type { Player } from '../Player';
import {
  DASH_ARC_TICK_SEC,
  PLASMA_WAKE_TICK_SEC,
  ION_TRAIL_TICK_SEC,
  ACID_POOL_WIDTH,
  ACID_POOL_HEIGHT,
  NON_DEFLECTABLE_PROJECTILES,
  STATIONARY_OR_PASSTHROUGH_PROJECTILES,
  getCenterOf,
  clamp,
  type EnemyRuntime,
  type EnemyContext,
} from './EnemyRuntimeTypes';

export function spawnAcidPool(
  ctx: EnemyContext,
  room: RoomInstance,
  impactX: number,
  impactY: number,
  owner: 'player' | 'enemy',
  sourceEnemy?: EnemyRuntime,
): void {
  const col = worldToTile(impactX);
  let snappedBottomY = impactY;

  // Probe downward up to 2 tiles to rest the bubbling acid puddle cleanly on floor/platform surface
  const startRow = worldToTile(impactY - 2);
  for (let r = startRow; r <= startRow + 2; r++) {
    const tile = getTileAt(room, col, r);
    if (
      tile === TileType.Solid ||
      tile === TileType.CrackedWall ||
      tile === TileType.LockedDoor ||
      tile === TileType.OneWay
    ) {
      snappedBottomY = r * TILE_SIZE;
      break;
    }
  }

  const poolX = clamp(
    impactX - ACID_POOL_WIDTH * 0.5,
    TILE_SIZE,
    Math.max(TILE_SIZE, room.width - TILE_SIZE - ACID_POOL_WIDTH),
  );
  const poolY = clamp(
    snappedBottomY - ACID_POOL_HEIGHT,
    TILE_SIZE,
    Math.max(TILE_SIZE, room.height - TILE_SIZE - ACID_POOL_HEIGHT),
  );

  const pool: ProjectileEntity = {
    id: `acid_pool_${++ctx.projSeq}`,
    owner,
    kind: 'acid_pool',
    x: poolX,
    y: poolY,
    vx: 0,
    vy: 0,
    w: ACID_POOL_WIDTH,
    h: ACID_POOL_HEIGHT,
    damage:
      owner === 'player'
        ? COMBAT.ACID_POOL_DAMAGE * 2
        : sourceEnemy
          ? ctx.scaledDamage(sourceEnemy, COMBAT.ACID_POOL_DAMAGE)
          : COMBAT.ACID_POOL_DAMAGE,
    color: PALETTE.ACID_GREEN,
    life: COMBAT.ACID_POOL_DURATION_SEC,
    maxLife: COMBAT.ACID_POOL_DURATION_SEC,
    piercing: true,
    hitIds: new Set<string>(),
  };

  ctx.poolTickTimers.set(pool, COMBAT.ACID_POOL_TICK_SEC);
  ctx.projectiles.push(pool);

  ctx.bus.emit('enemy:attack_sfx', {
    enemyType: 'acid_bomber',
    kind: 'acid_splash',
    x: poolX + ACID_POOL_WIDTH * 0.5,
    y: poolY + ACID_POOL_HEIGHT * 0.5,
  });
}

export function updateProjectiles(
  ctx: EnemyContext,
  dt: number,
  room: RoomInstance,
  player: Player,
  playerBounds: AABB,
  modifiers: ComputedBuildModifiers,
  activeWeaponMods?: ReadonlySet<WeaponModId>,
): void {
  const playerAlive = !player.isDead();
  const playerCenter = player.getCenter();
  const hasStormOverload = (modifiers.activeSynergies ?? []).includes('storm_overload');

  for (let i = ctx.projectiles.length - 1; i >= 0; i--) {
    const proj = ctx.projectiles[i];

    // Delayed eruption projectiles (tremor_pillar, gravity_well, poison_geyser, seraph_judgment)
    if (
      proj.kind === 'tremor_pillar' ||
      proj.kind === 'gravity_well' ||
      proj.kind === 'poison_geyser' ||
      proj.kind === 'seraph_judgment'
    ) {
      if ((proj.delayTimer ?? 0) > 0) {
        proj.delayTimer = Math.max(0, (proj.delayTimer ?? 0) - dt);
        if ((proj.delayTimer ?? 0) > 0) {
          continue;
        }
      }
      if (proj.kind === 'tremor_pillar' && !ctx.eruptedPillars.has(proj)) {
        ctx.eruptedPillars.add(proj);
        const pillarCenterX = proj.x + proj.w * 0.5;
        const pillarBaseY = proj.y + proj.h;
        const pillarFacing = proj.facing ?? 1;
        ctx.bus.emit('combat:tremor_pillar', {
          x: pillarCenterX,
          y: pillarBaseY,
          index: proj.pillarIndex ?? 0,
          total: 3,
          facing: pillarFacing,
        });
        ctx.bus.emit('vfx:ground_crack', {
          x: pillarCenterX,
          y: pillarBaseY,
          facing: pillarFacing,
          width: 48,
          color: PALETTE.NEON_AMBER,
          durationMs: 650,
        });
        ctx.bus.emit('camera:shake', {
          intensity: 5.5 + (proj.pillarIndex ?? 0) * 0.8,
          durationMs: 150,
          dirY: -1,
        });
        if (proj.breaksCrackedWall) {
          breakCrackedWallsInRect(room, proj, ctx.bus);
        }
      } else if (proj.kind === 'poison_geyser' && !ctx.eruptedHazards.has(proj)) {
        ctx.eruptedHazards.add(proj);
        ctx.bus.emit('enemy:attack_sfx', {
          enemyType: 'boss_chimera',
          kind: 'acid_splash',
          x: proj.x + proj.w * 0.5,
          y: proj.y + proj.h,
        });
        ctx.bus.emit('camera:shake', { intensity: 4.5, durationMs: 140, dirY: -1 });
      } else if (proj.kind === 'seraph_judgment' && !ctx.eruptedHazards.has(proj)) {
        ctx.eruptedHazards.add(proj);
        ctx.bus.emit('camera:shake', { intensity: 6.5, durationMs: 180 });
        ctx.bus.emit('vfx:chromatic', { durationMs: 110, intensityPx: 3.5 });
      }
    }

    proj.life -= dt;
    if (proj.life <= 0) {
      // v7.0 Gravity Well end-of-life collapse pulse: ONE clean pulse at the end of its 2.4s life!
      if (proj.kind === 'gravity_well' && !proj.collapseTriggered) {
        proj.collapseTriggered = true;
        const wx = proj.x + proj.w * 0.5;
        const wy = proj.y + proj.h * 0.5;
        const wellR = proj.ringRadius ?? GRAVITY_WELL_CONFIG.WELL_RADIUS_PX;
        const collapseDmg =
          proj.collapsePulseDamage ?? GRAVITY_WELL_CONFIG.COLLAPSE_PULSE_DAMAGE;
        ctx.bus.emit('enemy:gravity_well_collapse', {
          wellId: proj.id,
          ownerId: proj.ownerId,
          x: wx,
          y: wy,
          radius: wellR,
          damage: collapseDmg,
        });
        ctx.bus.emit('enemy:attack_sfx', {
          enemyType: 'gravity_weaver',
          kind: 'gravity_collapse',
          x: wx,
          y: wy,
        });
        ctx.bus.emit('combat:shockwave', {
          x: wx,
          y: wy,
          radius: wellR + 8,
          color: PALETTE.REFINERY_PURPLE,
        });
        if (playerAlive && !player.isPhasing()) {
          const closestX = clamp(wx, playerBounds.x, playerBounds.x + playerBounds.w);
          const closestY = clamp(wy, playerBounds.y, playerBounds.y + playerBounds.h);
          if (Math.hypot(closestX - wx, closestY - wy) <= wellR) {
            const kbDir: Direction = playerCenter.x >= wx ? 1 : -1;
            ctx.applyPlayerHit(
              ctx.projectileSourceEnemy.get(proj),
              player,
              collapseDmg,
              kbDir,
            );
          }
        }
      }
      ctx.projectiles.splice(i, 1);
      continue;
    }

    // v7.0 Frost Ring smooth radial expansion (14px -> 56px matching circular ring-band collision!)
    if (proj.kind === 'frost_ring') {
      const progress =
        proj.maxLife > 0 ? clamp(1 - proj.life / proj.maxLife, 0, 1) : 1;
      proj.ringRadius =
        FROST_MATRIX_CONFIG.CHARGE_RADIUS_END_PX +
        (FROST_MATRIX_CONFIG.RING_MAX_RADIUS_PX - FROST_MATRIX_CONFIG.CHARGE_RADIUS_END_PX) *
          progress;
    }

    // v5.0 Homing guidance for enemy gravity_orb & player deflected split bolts!
    if (proj.homingStrength && proj.homingStrength > 0) {
      let targetPos: Vec2 | null = null;
      if (proj.owner === 'enemy' && playerAlive) {
        targetPos = playerCenter;
      } else if (proj.owner === 'player') {
        let bestDist = 360;
        const pcx = proj.x + proj.w * 0.5;
        const pcy = proj.y + proj.h * 0.5;
        for (const e of ctx.enemies) {
          if (e.dead || e.state === 'volatile_countdown' || proj.hitIds.has(e.id)) continue;
          const ec = getCenterOf(e);
          const d = Math.hypot(ec.x - pcx, ec.y - pcy);
          if (d < bestDist) {
            bestDist = d;
            targetPos = ec;
          }
        }
      }
      if (targetPos) {
        const pcx = proj.x + proj.w * 0.5;
        const pcy = proj.y + proj.h * 0.5;
        const curSpeed = Math.hypot(proj.vx, proj.vy) || 160;
        const desiredAngle = Math.atan2(targetPos.y - pcy, targetPos.x - pcx);
        const curAngle = Math.atan2(proj.vy, proj.vx);
        let diff = desiredAngle - curAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const maxTurn = proj.homingStrength * dt;
        const nextAngle = curAngle + clamp(diff, -maxTurn, maxTurn);
        proj.vx = Math.cos(nextAngle) * curSpeed;
        proj.vy = Math.sin(nextAngle) * curSpeed;
      }
    }

    const speed = Math.hypot(proj.vx, proj.vy);
    const substeps = proj.deflected && speed > 500 ? 2 : 1;
    const subDt = dt / substeps;
    let removed = false;

    for (let step = 0; step < substeps && !removed; step++) {
      // Parabolic gravity support (acid_flask & poison_canister)
      if (proj.gravity) {
        proj.vy = Math.min(640, proj.vy + proj.gravity * subDt);
      }

      const prevBottom = proj.y + proj.h;
      proj.x += proj.vx * subDt;
      proj.y += proj.vy * subDt;

      // Out-of-bounds cleanup
      if (
        proj.x + proj.w < -16 ||
        proj.x > room.width + 16 ||
        proj.y + proj.h < -16 ||
        proj.y > room.height + 16
      ) {
        ctx.projectiles.splice(i, 1);
        removed = true;
        break;
      }

      // v6.0 Player Ground Shockwave Support Constraint (Solid wall dissipation + Cliff/Spike overhang <= 12px)
      const isPlayerGroundWave =
        proj.owner === 'player' &&
        (proj.isGroundWave === true ||
          (proj.isGroundWave !== false &&
            (proj.kind === 'shockwave' || proj.kind === 'surge_wave') &&
            !proj.id.startsWith('p_djwave_')));

      if (isPlayerGroundWave) {
        const leadX = proj.vx >= 0 ? proj.x + proj.w - 2 : proj.x + 2;
        const centerX = proj.x + proj.w * 0.5;
        const midY = proj.y + proj.h * 0.5;
        const lowY = proj.y + proj.h - 4;
        const hitWall =
          isSolidTile(getTileAt(room, worldToTile(leadX), worldToTile(midY))) ||
          isSolidTile(getTileAt(room, worldToTile(leadX), worldToTile(lowY))) ||
          isSolidTile(getTileAt(room, worldToTile(centerX), worldToTile(midY)));
        if (hitWall) {
          ctx.projectiles.splice(i, 1);
          removed = true;
          break;
        }

        if (hasGroundSupportBelow(room, proj.x, proj.y, proj.w, proj.h)) {
          ctx.groundWaveOverhang.set(proj, 0);
        } else {
          const prevOverhang = ctx.groundWaveOverhang.get(proj) ?? 0;
          const nextOverhang = prevOverhang + Math.abs(proj.vx * subDt);
          ctx.groundWaveOverhang.set(proj, nextOverhang);
          if (nextOverhang > ENEMY_AI.GROUND_WAVE_MAX_OVERHANG_PX) {
            ctx.projectiles.splice(i, 1);
            removed = true;
            break;
          }
        }
      }

      // Cracked wall breaking for heavy player shockwaves / tremor pillars
      if (proj.owner === 'player' && proj.breaksCrackedWall && !isPlayerGroundWave) {
        const broken = breakCrackedWallsInRect(room, proj, ctx.bus);
        if (broken > 0) {
          ctx.bus.emit('camera:shake', { intensity: 4, durationMs: 120 });
        }
      }

      // Solid terrain collision (skip for stationary / pass-through ground & screen hazards)
      if (!STATIONARY_OR_PASSTHROUGH_PROJECTILES.has(proj.kind)) {
        const probeCol = worldToTile(proj.x + proj.w * 0.5);
        const probeRow = worldToTile(proj.y + proj.h * 0.5);
        const hitTile = getTileAt(room, probeCol, probeRow);

        let hitFloorOneWay = false;
        if (
          (proj.kind === 'acid_flask' || proj.kind === 'poison_canister') &&
          proj.vy > 0
        ) {
          const footRow = worldToTile(proj.y + proj.h);
          const footTile = getTileAt(room, probeCol, footRow);
          if (footTile === TileType.OneWay && prevBottom <= footRow * TILE_SIZE + 4) {
            hitFloorOneWay = true;
          }
        }

        if (
          hitFloorOneWay ||
          hitTile === TileType.Solid ||
          hitTile === TileType.LockedDoor ||
          (hitTile === TileType.CrackedWall && !proj.breaksCrackedWall)
        ) {
          if (proj.kind === 'acid_flask' || proj.kind === 'poison_canister') {
            spawnAcidPool(
    ctx,
              room,
              proj.x + proj.w * 0.5,
              proj.y + proj.h,
              proj.owner,
              ctx.projectileSourceEnemy.get(proj),
            );
          } else if (proj.kind === 'seraph_meteor') {
            ctx.bus.emit('combat:shockwave', {
              x: proj.x + proj.w * 0.5,
              y: proj.y + proj.h,
              radius: 54,
              color: PALETTE.SPIRE_GOLD,
            });
            ctx.bus.emit('camera:shake', { intensity: 4.2, durationMs: 120, dirY: 1 });
          }
          ctx.projectiles.splice(i, 1);
          removed = true;
          break;
        }
      }

      // Periodic tick refresh for dash_arc burn fields
      if (step === 0 && proj.kind === 'dash_arc') {
        const tick = (ctx.arcTickTimers.get(proj) ?? DASH_ARC_TICK_SEC) - dt;
        if (tick <= 0) {
          proj.hitIds.clear();
          ctx.arcTickTimers.set(proj, DASH_ARC_TICK_SEC);
        } else {
          ctx.arcTickTimers.set(proj, tick);
        }
      }

      // Periodic tick refresh for Rail Hammer plasma_wake burn zones
      if (step === 0 && proj.kind === 'plasma_wake') {
        const tick = (ctx.wakeTickTimers.get(proj) ?? PLASMA_WAKE_TICK_SEC) - dt;
        if (tick <= 0) {
          proj.hitIds.clear();
          ctx.wakeTickTimers.set(proj, PLASMA_WAKE_TICK_SEC);
        } else {
          ctx.wakeTickTimers.set(proj, tick);
        }
      }

      // Periodic tick refresh for v8.0 Lv.2/Lv.3 rising wave ion_trail burn zones
      if (step === 0 && proj.kind === 'ion_trail') {
        const tick = (ctx.ionTrailTickTimers.get(proj) ?? ION_TRAIL_TICK_SEC) - dt;
        if (tick <= 0) {
          proj.hitIds.clear();
          ctx.ionTrailTickTimers.set(proj, ION_TRAIL_TICK_SEC);
        } else {
          ctx.ionTrailTickTimers.set(proj, tick);
        }
      }

      // Periodic tick refresh for acid_pool ground hazards
      if (step === 0 && proj.kind === 'acid_pool') {
        const tick = (ctx.poolTickTimers.get(proj) ?? COMBAT.ACID_POOL_TICK_SEC) - dt;
        if (tick <= 0) {
          proj.hitIds.clear();
          ctx.poolTickTimers.set(proj, COMBAT.ACID_POOL_TICK_SEC);
        } else {
          ctx.poolTickTimers.set(proj, tick);
        }
      }

      // Crescent Wave / Phantom Wave deflects parryable enemy projectiles along its flight path (NEVER unparryable!)
      if (proj.owner === 'player' && proj.canDeflect) {
        const deflectRect: AABB = {
          x: proj.x - 4,
          y: proj.y - 4,
          w: proj.w + 8,
          h: proj.h + 8,
        };
        const waveFacing: Direction = proj.facing ?? (proj.vx >= 0 ? 1 : -1);
        const countNow = ctx.projectiles.length;
        for (let j = 0; j < countNow; j++) {
          const other = ctx.projectiles[j];
          if (
            !other ||
            other === proj ||
            other.owner !== 'enemy' ||
            other.unparryable ||
            NON_DEFLECTABLE_PROJECTILES.has(other.kind)
          ) {
            continue;
          }
          if (!aabbOverlap(deflectRect, other)) continue;
          ctx.deflectEnemyProjectile(other, waveFacing, player, modifiers);
        }
      }

      if (proj.owner === 'player') {
        let destroyed = false;
        for (const enemy of ctx.enemies) {
          if (
            enemy.dead ||
            enemy.state === 'volatile_countdown' ||
            enemy.launchedBomb ||
            proj.hitIds.has(enemy.id)
          ) {
            continue;
          }
          if (aabbOverlap(proj, enemy)) {
            const isDashArc = proj.kind === 'dash_arc';
            if (isDashArc && (ctx.enemyDashArcCooldown.get(enemy.id) ?? 0) > 0) {
              continue;
            }

            proj.hitIds.add(enemy.id);
            if (isDashArc) {
              ctx.enemyDashArcCooldown.set(
                enemy.id,
                DASH_ARC_CONFIG.ENEMY_HIT_COOLDOWN_SEC,
              );
            }

            const dir: Direction =
              proj.vx !== 0
                ? (Math.sign(proj.vx) as Direction)
                : proj.facing ??
                  (enemy.x + enemy.w * 0.5 >= proj.x + proj.w * 0.5 ? 1 : -1);
            const isDeflected = Boolean(proj.deflected);
            const isCrescent = proj.kind === 'crescent_wave';
            const isPhantomWave = proj.kind === 'phantom_wave';
            const isPlasmaWake = proj.kind === 'plasma_wake';
            const isIonTrail = proj.kind === 'ion_trail';
            const isThunderBolt = proj.kind === 'thunder_bolt';
            const isPillar = proj.kind === 'tremor_pillar';
            const isSurge = proj.kind === 'surge_wave';
            const isAcidPool = proj.kind === 'acid_pool';
            const noHitstun = Boolean(proj.noHitstun || isDashArc || isIonTrail);
            const noKnockback = Boolean(proj.noKnockback || isDashArc || isIonTrail);
            const canTriggerProcs =
              proj.canTriggerProcs !== undefined
                ? proj.canTriggerProcs
                : proj.kind !== 'chain_bolt' &&
                  proj.kind !== 'thunder_bolt' &&
                  !isDashArc &&
                  !isIonTrail;

            const knockback: Vec2 = noKnockback
              ? { x: 0, y: 0 }
              : isAcidPool || isPlasmaWake
                ? { x: dir * 25, y: 0 }
                : isDeflected
                  ? { x: dir * 240, y: -115 }
                  : isPillar
                    ? { x: dir * 95, y: -270 }
                    : isCrescent || isPhantomWave
                      ? { x: dir * 185, y: -75 }
                      : isThunderBolt
                        ? { x: dir * 85, y: -110 }
                        : isSurge
                          ? { x: dir * 185, y: -135 }
                          : {
                              x: dir * (proj.kind === 'shockwave' ? 165 : 70),
                              y: proj.kind === 'shockwave' ? -110 : -35,
                            };
            const hitstopMs =
              noHitstun || isAcidPool || isPlasmaWake || isIonTrail
                ? 0
                : isDeflected
                  ? 45
                  : isCrescent || isThunderBolt
                    ? 42
                    : isPillar
                      ? 40
                      : isSurge || isPhantomWave
                        ? 30
                        : proj.kind === 'shockwave'
                          ? 28
                          : 0;
            const shakeIntensity =
              isDashArc
                ? 0
                : isIonTrail
                  ? 0.7
                  : isAcidPool || isPlasmaWake
                    ? 0.8
                    : isDeflected
                      ? 5.2
                      : isPillar || isThunderBolt
                        ? 4.8
                        : isCrescent
                          ? 4.2
                          : isSurge || isPhantomWave
                            ? 3.2
                            : proj.kind === 'shockwave'
                              ? 2.5
                              : 1.2;

            if (isAcidPool) {
              ctx.applyAcidTick(enemy, proj.damage, player, modifiers);
            } else {
              const isSecondary = Boolean(
                proj.isSecondaryProc ||
                  isThunderBolt ||
                  proj.kind === 'orbital_pillar' ||
                  isDashArc ||
                  isIonTrail,
              );
              ctx.damageEnemy(
                enemy,
                {
                  rawDamage: proj.damage,
                  knockback,
                  hitstopMs,
                  shakeIntensity,
                  facing: dir,
                  sourceX: proj.x + proj.w * 0.5,
                  guaranteedCrit: Boolean(
                    !isSecondary && proj.deflectedCrit,
                  ),
                  breaksShield: Boolean(proj.breaksShield),
                  isHeavy:
                    isPillar ||
                    (proj.kind === 'shockwave' && Boolean(proj.breaksShield)),
                  canTriggerProcs: !isSecondary && canTriggerProcs,
                  noHitstun,
                  noKnockback,
                  isDeflected,
                  deflectedSwingId: proj.deflectedSwingId,
                  swingStaggerCap: proj.swingStaggerCap,
                  isToxicCanister: proj.isToxicCanister,
                  isChargeAttack: Boolean(proj.isChargeAttack),
                  staggerPower: proj.staggerPower,
                  triggersDimensionalCut: Boolean(proj.triggersDimensionalCut),
                  poiseDamage: isDashArc
                    ? proj.poiseDamage ?? DASH_ARC_CONFIG.POISE_DAMAGE
                    : proj.poiseDamage,
                  bonusChainJumps: 0,
                  bonusDamagePct: proj.bonusDamagePct,
                  bonusCritChance: proj.bonusCritChance,
                  isSecondaryProc: isSecondary,
                  activeWeaponMods,
                },
                player,
                modifiers,
              );

              // v6.0 storm_overload synergy: every 3rd dash_arc hit fires 1 small capped chain lightning bolt
              if (isDashArc && hasStormOverload) {
                ctx.stormOverloadArcHitCounter += 1;
                if (
                  ctx.stormOverloadArcHitCounter >=
                  DASH_ARC_CONFIG.STORM_OVERLOAD_CHAIN_EVERY_N
                ) {
                  ctx.stormOverloadArcHitCounter = 0;
                  ctx.triggerSmallStormArcChain(enemy, proj.damage, player, modifiers);
                }
              }
            }

            // Deflected acid flask or toxic canister splashes into player-owned corrosive acid pool!
            if (proj.kind === 'acid_flask' || proj.kind === 'poison_canister') {
              spawnAcidPool(ctx, room, proj.x + proj.w * 0.5, enemy.y + enemy.h, 'player');
              if (proj.kind === 'poison_canister' || proj.isToxicCanister) {
                ctx.bus.emit('combat:shockwave', {
                  x: proj.x + proj.w * 0.5,
                  y: proj.y + proj.h * 0.5,
                  radius: 68,
                  color: PALETTE.ACID_GREEN,
                });
              }
              destroyed = true;
              break;
            }

            if (!proj.piercing) {
              destroyed = true;
              break;
            }
          }
        }
        if (destroyed) {
          ctx.projectiles.splice(i, 1);
          removed = true;
          break;
        }
      } else if (playerAlive) {
        // v7.0 Reworked Gravity Well (0.65x slow + 45 px/s gentle inward pull, NO contact damage/knockback!)
        if (proj.kind === 'gravity_well') {
          const wx = proj.x + proj.w * 0.5;
          const wy = proj.y + proj.h * 0.5;
          const wellR = proj.ringRadius ?? GRAVITY_WELL_CONFIG.WELL_RADIUS_PX;
          const closestX = clamp(wx, playerBounds.x, playerBounds.x + playerBounds.w);
          const closestY = clamp(wy, playerBounds.y, playerBounds.y + playerBounds.h);
          const edgeDist = Math.hypot(closestX - wx, closestY - wy);
          if (edgeDist <= wellR) {
            player.applySlow(0.35);
            if (!player.isPhasing()) {
              const dx = wx - playerCenter.x;
              const dy = wy - playerCenter.y;
              const centerDist = Math.hypot(dx, dy);
              if (centerDist > 4) {
                const pullSpd =
                  proj.pullSpeed ?? GRAVITY_WELL_CONFIG.INWARD_PULL_PX_PER_SEC;
                const nx = dx / centerDist;
                const ny = dy / centerDist;
                player.applyExternalPull(
                  nx * pullSpd,
                  ny * pullSpd * 0.45,
                  subDt,
                  room,
                );
              }
            }
          }
        } else if (proj.kind === 'frost_ring') {
          // v7.0 Expanding circular ring-band collision ONLY (NEVER frame-1 112x112 AABB box!)
          const rcx = proj.x + proj.w * 0.5;
          const rcy = proj.y + proj.h * 0.5;
          const curR = proj.ringRadius ?? FROST_MATRIX_CONFIG.RING_MAX_RADIUS_PX;
          const bandHalf =
            proj.ringBandHalfWidth ?? FROST_MATRIX_CONFIG.RING_BAND_HALF_WIDTH_PX;
          const dist = Math.hypot(playerCenter.x - rcx, playerCenter.y - rcy);
          if (!player.isPhasing() && Math.abs(dist - curR) <= bandHalf) {
            player.applySlow(FROST_MATRIX_CONFIG.SLOW_DURATION_SEC);
            if (!proj.hitIds.has('player') && proj.damage > 0) {
              const kbDir: Direction = playerCenter.x >= rcx ? 1 : -1;
              const srcEnemy = ctx.projectileSourceEnemy.get(proj);
              // Light shield/HP chip with NO forced knockback/launch hitstun!
              if (ctx.applyPlayerHit(srcEnemy, player, proj.damage, kbDir, true)) {
                proj.hitIds.add('player');
              }
            }
          }
        } else if (!proj.hitIds.has('player') && aabbOverlap(proj, playerBounds)) {
          const kbDir: Direction =
            proj.vx !== 0
              ? (Math.sign(proj.vx) as Direction)
              : playerBounds.x >= proj.x
                ? 1
                : -1;
          const srcEnemy = ctx.projectileSourceEnemy.get(proj);
          const dealt = ctx.applyPlayerHit(srcEnemy, player, proj.damage, kbDir);
          if (dealt) {
            proj.hitIds.add('player');
            if (proj.kind === 'acid_flask' || proj.kind === 'poison_canister') {
              spawnAcidPool(
    ctx,
                room,
                proj.x + proj.w * 0.5,
                playerBounds.y + playerBounds.h,
                'enemy',
                srcEnemy,
              );
              ctx.projectiles.splice(i, 1);
              removed = true;
              break;
            }
            if (proj.kind === 'seraph_meteor') {
              ctx.bus.emit('combat:shockwave', {
                x: proj.x + proj.w * 0.5,
                y: proj.y + proj.h * 0.5,
                radius: 52,
                color: PALETTE.SPIRE_GOLD,
              });
            }
            if (!proj.piercing) {
              ctx.projectiles.splice(i, 1);
              removed = true;
              break;
            }
          }
        }
      }
    }
  }
}
