import { aabbOverlap, type PhysicsMoveResult } from '../../combat/Physics';
import { PALETTE, PHASE_BARRIER_CONFIG } from '../../core/Config';
import type { EventBus } from '../../core/EventBus';
import type {
  AABB,
  AttackHitbox,
  ComputedBuildModifiers,
  Direction,
  EnemySnapshot,
  EnemySpawnPoint,
  LaserBeamState,
  OverclockHeatLevel,
  ProjectileEntity,
  RoomInstance,
  WaveBeacon,
  WeaponModId,
} from '../../types/game';
import type { Player } from '../Player';
import {
  getEnemyActiveDangerRect,
  hasMeleeLineOfSight,
  startAntiAirTelegraph,
  tryTriggerAntiAir,
  updateAntiAirStates,
} from './EnemyAntiAirSystem';
import {
  applyPlayerAttack,
  applyPlayerHit,
  checkPlayerPhaseBarrierGraze,
  deflectEnemyProjectile,
  scaledDamage,
  triggerPoiseWakeup,
} from './EnemyCombatAndParry';
import { damageEnemy } from './EnemyDamageSystem';
import {
  handleEnemyTerrainTraps,
  isLedgeOrSpikeAhead,
  isSafeTeleportRect,
  resolveEnemyPhysics,
  stepGroundMobility,
  stepGroundedEnemyPhysics,
} from './EnemyMobilitySystem';
import {
  activatePogoOverloadCounter,
  applyAcidTick,
  handleEnemyKill,
  handleLethalDamage,
  triggerBossPhase2,
  triggerChainLightning,
  triggerSmallStormArcChain,
} from './EnemyOnHitAndDrops';
import { spawnAcidPool, updateProjectiles } from './EnemyProjectileSystem';
import {
  clamp,
  getCenterOf,
  isBossType,
  type ActiveWaveBeacon,
  type EnemyContext,
  type EnemyRuntime,
} from './EnemyRuntimeTypes';
import {
  checkWaveReinforcements,
  spawnEnemyFromPoint,
  startDynamicWaves,
  tickWaveBeacons,
  toSnapshot,
} from './EnemySpawnerAndSnapshot';
import { tickEnemyStatusAndAffixes } from './EnemyStatusSystem';
import {
  applyHorizontalLungeTelegraph,
  applyVoltaicRollerChargeTelegraph,
  armNextChimeraThrow,
  castAimLine,
  clearEnemyTelegraph,
  clearTelegraphMeta,
  commitUnparryableShotOutcome,
  computeDeceleratedDisplacement,
  computeTelegraphDuration,
  emitUnparryableAlert,
  findFloorYBelow,
  getEffectiveSpeedMult,
  getLaserBeamRect,
  removeLaserBeam,
  resetEnemyToIdleState,
  rollUnparryableShot,
} from './EnemyTelegraphSystem';
import {
  updateFlamePurifier,
  updateRailTurret,
  updateSporeKamikaze,
} from './RefineryEnemies';
import {
  updateCyberRonin,
  updateGravityWeaver,
  updateNecrotechMedibot,
} from './SpireEnemies';
import {
  flipRollerStunned,
  releasePylonShields,
  updateAcidBomber,
  updateAegisPylon,
  updatePhaseAssassin,
  updateRiotEnforcer,
  updateScrapStalker,
  updateSniperDrone,
  updateVoltaicRoller,
} from './WastelandEnemies';
import { updateBossChimera } from './bosses/BossChimera';
import { clearSeraphPrisms, updateBossSeraph } from './bosses/BossSeraph';
import { updateBossV09 } from './bosses/BossV09';

export class EnemyManager {
  private enemies: EnemyRuntime[] = [];
  private projectiles: ProjectileEntity[] = [];
  private laserBeams: LaserBeamState[] = [];
  private arcTickTimers = new WeakMap<ProjectileEntity, number>();
  private poolTickTimers = new WeakMap<ProjectileEntity, number>();
  private wakeTickTimers = new WeakMap<ProjectileEntity, number>();
  private ionTrailTickTimers = new WeakMap<ProjectileEntity, number>();
  private projectileSourceEnemy = new WeakMap<ProjectileEntity, EnemyRuntime>();
  private eruptedPillars = new WeakSet<ProjectileEntity>();
  private eruptedHazards = new WeakSet<ProjectileEntity>();
  private groundWaveOverhang = new WeakMap<ProjectileEntity, number>();
  // v7.0 Per-swing Boss stagger accumulator (prevents shotgun multi-deflect instant boss stagger!)
  private swingBossStaggerAccum = new Map<string, number>();
  // v8.0 Per-projectile rejected swing guard (avoid spamming red-gold warning on every frame of one swing!)
  private unparryableRejectedSwings = new WeakMap<ProjectileEntity, Set<string>>();
  // v5.0 Storm Overload: global per-enemy cooldown for dash_arc ticks + hit counter for small arc chain
  private enemyDashArcCooldown = new Map<string, number>();
  private stormOverloadArcHitCounter = 0;
  private hammerThunderCooldown = 0;

  private pendingWaveSpawns = new Map<number, EnemySpawnPoint[]>();
  private activeWaveBeacons: ActiveWaveBeacon[] = [];
  private currentWave = 1;
  private totalWaves = 1;

  private heatLevel: OverclockHeatLevel = 0;
  private lastActiveWeaponMods?: ReadonlySet<WeaponModId>;

  private currentRoom: RoomInstance | null = null;
  private currentRoomId = '';
  private currentEnemyMoveResult: PhysicsMoveResult | null = null;
  private roomClearEmitted = false;
  private entitySeq = 0;
  private projSeq = 0;
  private beamSeq = 0;

  private readonly ctx: EnemyContext;

  constructor(private readonly bus: EventBus) {
    this.ctx = this.createContext();
  }

  private createContext(): EnemyContext {
    const self = this;
    const ctx: EnemyContext = {
      bus: this.bus,
      get enemies() {
        return self.enemies;
      },
      set enemies(v) {
        self.enemies = v;
      },
      get projectiles() {
        return self.projectiles;
      },
      set projectiles(v) {
        self.projectiles = v;
      },
      get laserBeams() {
        return self.laserBeams;
      },
      set laserBeams(v) {
        self.laserBeams = v;
      },
      arcTickTimers: this.arcTickTimers,
      poolTickTimers: this.poolTickTimers,
      wakeTickTimers: this.wakeTickTimers,
      ionTrailTickTimers: this.ionTrailTickTimers,
      projectileSourceEnemy: this.projectileSourceEnemy,
      eruptedPillars: this.eruptedPillars,
      eruptedHazards: this.eruptedHazards,
      groundWaveOverhang: this.groundWaveOverhang,
      swingBossStaggerAccum: this.swingBossStaggerAccum,
      unparryableRejectedSwings: this.unparryableRejectedSwings,
      enemyDashArcCooldown: this.enemyDashArcCooldown,
      get stormOverloadArcHitCounter() {
        return self.stormOverloadArcHitCounter;
      },
      set stormOverloadArcHitCounter(v) {
        self.stormOverloadArcHitCounter = v;
      },
      get hammerThunderCooldown() {
        return self.hammerThunderCooldown;
      },
      set hammerThunderCooldown(v) {
        self.hammerThunderCooldown = v;
      },
      pendingWaveSpawns: this.pendingWaveSpawns,
      get activeWaveBeacons() {
        return self.activeWaveBeacons;
      },
      set activeWaveBeacons(v) {
        self.activeWaveBeacons = v;
      },
      get currentWave() {
        return self.currentWave;
      },
      set currentWave(v) {
        self.currentWave = v;
      },
      get totalWaves() {
        return self.totalWaves;
      },
      set totalWaves(v) {
        self.totalWaves = v;
      },
      get heatLevel() {
        return self.heatLevel;
      },
      set heatLevel(v) {
        self.heatLevel = v;
      },
      get lastActiveWeaponMods() {
        return self.lastActiveWeaponMods;
      },
      set lastActiveWeaponMods(v) {
        self.lastActiveWeaponMods = v;
      },
      get currentRoom() {
        return self.currentRoom;
      },
      set currentRoom(v) {
        self.currentRoom = v;
      },
      get currentRoomId() {
        return self.currentRoomId;
      },
      set currentRoomId(v) {
        self.currentRoomId = v;
      },
      get currentEnemyMoveResult() {
        return self.currentEnemyMoveResult;
      },
      set currentEnemyMoveResult(v) {
        self.currentEnemyMoveResult = v;
      },
      get roomClearEmitted() {
        return self.roomClearEmitted;
      },
      set roomClearEmitted(v) {
        self.roomClearEmitted = v;
      },
      get entitySeq() {
        return self.entitySeq;
      },
      set entitySeq(v) {
        self.entitySeq = v;
      },
      get projSeq() {
        return self.projSeq;
      },
      set projSeq(v) {
        self.projSeq = v;
      },
      get beamSeq() {
        return self.beamSeq;
      },
      set beamSeq(v) {
        self.beamSeq = v;
      },

      activatePogoOverloadCounter: (enemy, player) =>
        activatePogoOverloadCounter(ctx, enemy, player),
      applyAcidTick: (enemy, damage, player, modifiers) =>
        applyAcidTick(ctx, enemy, damage, player, modifiers),
      applyHorizontalLungeTelegraph: (
        enemy,
        room,
        dir,
        bodyDisplacement,
        hitboxForwardOverhang,
      ) =>
        applyHorizontalLungeTelegraph(
          ctx,
          enemy,
          room,
          dir,
          bodyDisplacement,
          hitboxForwardOverhang,
        ),
      applyPlayerHit: (enemy, player, amount, kbDir, noKnockback) =>
        applyPlayerHit(ctx, enemy, player, amount, kbDir, noKnockback),
      applyVoltaicRollerChargeTelegraph: (enemy, room, rollSpeed) =>
        applyVoltaicRollerChargeTelegraph(ctx, enemy, room, rollSpeed),
      armNextChimeraThrow: (boss, playerCenter, isFirstThrow) =>
        armNextChimeraThrow(ctx, boss, playerCenter, isFirstThrow),
      castAimLine: (room, from, toward) => castAimLine(ctx, room, from, toward),
      clearEnemyTelegraph: (enemy) => clearEnemyTelegraph(ctx, enemy),
      clearSeraphPrisms: (boss) => clearSeraphPrisms(ctx, boss),
      clearTelegraphMeta: (enemy) => clearTelegraphMeta(ctx, enemy),
      commitUnparryableShotOutcome: (enemy, wasUnparryable) =>
        commitUnparryableShotOutcome(ctx, enemy, wasUnparryable),
      computeDeceleratedDisplacement: (v0, vTarget, decel, duration) =>
        computeDeceleratedDisplacement(ctx, v0, vTarget, decel, duration),
      computeTelegraphDuration: (enemy, baseSec, floorSec, useCooldownMult) =>
        computeTelegraphDuration(ctx, enemy, baseSec, floorSec, useCooldownMult),
      damageEnemy: (enemy, opts, player, modifiers) =>
        damageEnemy(ctx, enemy, opts, player, modifiers),
      deflectEnemyProjectile: (proj, deflectInputFacing, player, modifiers, hitbox) =>
        deflectEnemyProjectile(ctx, proj, deflectInputFacing, player, modifiers, hitbox),
      emitUnparryableAlert: (enemy, x, y) => emitUnparryableAlert(ctx, enemy, x, y),
      findFloorYBelow: (room, worldX, startY) =>
        findFloorYBelow(ctx, room, worldX, startY),
      flipRollerStunned: (enemy, recoilVx, recoilVy) =>
        flipRollerStunned(ctx, enemy, recoilVx, recoilVy),
      getEffectiveSpeedMult: (enemy) => getEffectiveSpeedMult(ctx, enemy),
      getEnemyActiveDangerRect: (enemy) => getEnemyActiveDangerRect(ctx, enemy),
      getLaserBeamRect: (beam) => getLaserBeamRect(ctx, beam),
      handleEnemyKill: (enemy, player, modifiers) =>
        handleEnemyKill(ctx, enemy, player, modifiers),
      handleLethalDamage: (enemy, player, modifiers) =>
        handleLethalDamage(ctx, enemy, player, modifiers),
      hasMeleeLineOfSight: (room, playerBounds, playerCenter, enemy) =>
        hasMeleeLineOfSight(ctx, room, playerBounds, playerCenter, enemy),
      isLedgeOrSpikeAhead: (room, enemy, dir) =>
        isLedgeOrSpikeAhead(ctx, room, enemy, dir),
      isSafeTeleportRect: (room, x, y, w, h) =>
        isSafeTeleportRect(ctx, room, x, y, w, h),
      releasePylonShields: (pylon) => releasePylonShields(ctx, pylon),
      removeLaserBeam: (beamId) => removeLaserBeam(ctx, beamId),
      resetEnemyToIdleState: (enemy) => resetEnemyToIdleState(ctx, enemy),
      resolveEnemyPhysics: (enemy, dt, room, opts) =>
        resolveEnemyPhysics(ctx, enemy, dt, room, opts),
      rollUnparryableShot: (enemy, chance, requireFirstNormal) =>
        rollUnparryableShot(ctx, enemy, chance, requireFirstNormal),
      scaledDamage: (enemy, baseDamage) => scaledDamage(ctx, enemy, baseDamage),
      spawnAcidPool: (room, impactX, impactY, owner, sourceEnemy) =>
        spawnAcidPool(ctx, room, impactX, impactY, owner, sourceEnemy),
      spawnAmbientEnemy: (spawn, room) => self.spawnAmbientEnemy(spawn, room),
      startAntiAirTelegraph: (enemy, playerCenter, fast) =>
        startAntiAirTelegraph(ctx, enemy, playerCenter, fast),
      stepGroundMobility: (
        enemy,
        dt,
        room,
        dirToPlayer,
        dx,
        dy,
        speed,
        isHeavy,
        playerCenter,
      ) =>
        stepGroundMobility(
          ctx,
          enemy,
          dt,
          room,
          dirToPlayer,
          dx,
          dy,
          speed,
          isHeavy,
          playerCenter,
        ),
      stepGroundedEnemyPhysics: (enemy, dt, room, isHeavy) =>
        stepGroundedEnemyPhysics(ctx, enemy, dt, room, isHeavy),
      triggerBossPhase2: (boss) => triggerBossPhase2(ctx, boss),
      triggerChainLightning: (origin, critDamage, player, modifiers, maxTargetsOverride) =>
        triggerChainLightning(ctx, origin, critDamage, player, modifiers, maxTargetsOverride),
      triggerPoiseWakeup: (enemy, room, playerCenter, playerAlive) =>
        triggerPoiseWakeup(ctx, enemy, room, playerCenter, playerAlive),
      triggerSmallStormArcChain: (origin, arcDamage, player, modifiers) =>
        triggerSmallStormArcChain(ctx, origin, arcDamage, player, modifiers),
      tryTriggerAntiAir: (enemy, playerCenter, playerAlive) =>
        tryTriggerAntiAir(ctx, enemy, playerCenter, playerAlive),
      updateAntiAirStates: (enemy, dt, player, playerBounds, playerCenter, playerAlive) =>
        updateAntiAirStates(ctx, enemy, dt, player, playerBounds, playerCenter, playerAlive),
    };
    return ctx;
  }

  public setHeatLevel(level: OverclockHeatLevel): void {
    this.heatLevel = level;
  }

  public startDynamicWaves(spawns: EnemySpawnPoint[], room: RoomInstance): void {
    startDynamicWaves(this.ctx, spawns, room);
  }

  public spawnAmbientEnemy(spawn: EnemySpawnPoint, room: RoomInstance): void {
    this.currentRoom = room;
    const spawned = spawnEnemyFromPoint(this.ctx, spawn, room, true);
    const sc = getCenterOf(spawned);
    this.bus.emit('combat:shockwave', {
      x: sc.x,
      y: sc.y,
      radius: 34,
      color: PALETTE.ACID_GREEN,
    });
  }

  public loadRoom(room: RoomInstance): void {
    this.clearAll();
    this.currentRoom = room;
    this.currentRoomId = room.id;
    this.roomClearEmitted = room.cleared;

    if (room.cleared || room.enemySpawns.length === 0) {
      return;
    }

    const waveBuckets = new Map<number, EnemySpawnPoint[]>();
    let minWave = Number.POSITIVE_INFINITY;
    let maxWave = 1;

    for (const spawn of room.enemySpawns) {
      const wave = Math.max(1, Math.floor(spawn.wave ?? 1));
      if (wave < minWave) minWave = wave;
      if (wave > maxWave) maxWave = wave;
      let list = waveBuckets.get(wave);
      if (!list) {
        list = [];
        waveBuckets.set(wave, list);
      }
      list.push(spawn);
    }

    const firstWave = Number.isFinite(minWave) ? minWave : 1;
    this.currentWave = firstWave;
    this.totalWaves = Math.max(1, room.totalWaves ?? maxWave, maxWave);

    const immediateSpawns = waveBuckets.get(firstWave) ?? [];
    for (const spawn of immediateSpawns) {
      spawnEnemyFromPoint(this.ctx, spawn, room);
    }

    for (const [wave, list] of waveBuckets.entries()) {
      if (wave > firstWave && list.length > 0) {
        this.pendingWaveSpawns.set(wave, list);
      }
    }
  }

  public update(
    dt: number,
    room: RoomInstance,
    player: Player,
    modifiers: ComputedBuildModifiers,
    activeWeaponMods?: ReadonlySet<WeaponModId>,
  ): void {
    if (dt <= 0) return;
    this.currentRoom = room;
    this.lastActiveWeaponMods = activeWeaponMods;

    // Tick global per-enemy dash_arc hit cooldowns
    if (this.enemyDashArcCooldown.size > 0) {
      for (const [eid, remaining] of this.enemyDashArcCooldown.entries()) {
        const next = remaining - dt;
        if (next <= 0) {
          this.enemyDashArcCooldown.delete(eid);
        } else {
          this.enemyDashArcCooldown.set(eid, next);
        }
      }
    }
    if (this.hammerThunderCooldown > 0) {
      this.hammerThunderCooldown = Math.max(0, this.hammerThunderCooldown - dt);
    }

    const playerBounds = player.getBounds();
    const playerCenter = player.getCenter();
    const playerAlive = !player.isDead();
    let cachedPlayerFacing: Direction | null = null;
    const getPlayerFacing = (): Direction => {
      if (cachedPlayerFacing === null) {
        cachedPlayerFacing = player.getSnapshot().facing;
      }
      return cachedPlayerFacing;
    };

    // Tick active multi-wave teleport beacons & instantiate enemies on completion
    tickWaveBeacons(this.ctx, dt, room);

    // Update enemies
    for (const enemy of this.enemies) {
      if (enemy.dead) continue;

      if (
        tickEnemyStatusAndAffixes(
          this.ctx,
          enemy,
          dt,
          room,
          player,
          playerBounds,
          playerCenter,
          playerAlive,
          modifiers,
          activeWeaponMods,
        )
      ) {
        continue;
      }

      this.currentEnemyMoveResult = null;

      switch (enemy.type) {
        case 'scrap_stalker':
          updateScrapStalker(this.ctx, enemy, dt, room, player, playerBounds, playerCenter, playerAlive);
          break;
        case 'sniper_drone':
          updateSniperDrone(this.ctx, enemy, dt, room, playerCenter, playerAlive);
          break;
        case 'riot_enforcer':
          updateRiotEnforcer(this.ctx, enemy, dt, room, player, playerBounds, playerCenter, playerAlive);
          break;
        case 'acid_bomber':
          updateAcidBomber(this.ctx, enemy, dt, room, playerCenter, playerAlive);
          break;
        case 'voltaic_roller':
          updateVoltaicRoller(this.ctx, enemy, dt, room, player, playerBounds, playerCenter, playerAlive);
          break;
        case 'phase_assassin':
          updatePhaseAssassin(
            this.ctx,
            enemy,
            dt,
            room,
            player,
            playerBounds,
            playerCenter,
            getPlayerFacing,
            playerAlive,
          );
          break;
        case 'aegis_pylon':
          updateAegisPylon(this.ctx, enemy, dt, room, playerCenter, playerAlive);
          break;
        // v5.0 Six New Biome Enemies
        case 'spore_kamikaze':
          updateSporeKamikaze(
            this.ctx,
            enemy,
            dt,
            room,
            player,
            playerBounds,
            playerCenter,
            playerAlive,
            modifiers,
          );
          break;
        case 'flame_purifier':
          updateFlamePurifier(
            this.ctx,
            enemy,
            dt,
            room,
            player,
            playerBounds,
            playerCenter,
            playerAlive,
          );
          break;
        case 'rail_turret':
          updateRailTurret(this.ctx, enemy, dt, room, playerCenter, playerAlive);
          break;
        case 'cyber_ronin':
          updateCyberRonin(this.ctx, enemy, dt, room, player, playerBounds, playerCenter, playerAlive);
          break;
        case 'gravity_weaver':
          updateGravityWeaver(this.ctx, enemy, dt, room, playerCenter, playerAlive);
          break;
        case 'necrotech_medibot':
          updateNecrotechMedibot(this.ctx, enemy, dt, room, playerCenter, playerAlive);
          break;
        // Three Act Bosses
        case 'boss_v09':
          updateBossV09(this.ctx, enemy, dt, room, player, playerBounds, playerCenter, playerAlive);
          break;
        case 'boss_chimera':
          updateBossChimera(this.ctx, enemy, dt, room, player, playerBounds, playerCenter, playerAlive);
          break;
        case 'boss_seraph':
          updateBossSeraph(
            this.ctx,
            enemy,
            dt,
            room,
            player,
            playerBounds,
            playerCenter,
            getPlayerFacing,
            playerAlive,
          );
          break;
      }

      // Terrain hazard traps (HazardSpike & LaserGate) damage monsters just like the player
      handleEnemyTerrainTraps(
        this.ctx,
        enemy,
        this.currentEnemyMoveResult,
        room,
        player,
        modifiers,
      );
      this.currentEnemyMoveResult = null;
    }

    // Update projectiles (both player and enemy, including v5.0 hazards, canisters & homing orbs)
    updateProjectiles(this.ctx, dt, room, player, playerBounds, modifiers, activeWeaponMods);

    // Check active damaging laser beams against player
    if (playerAlive) {
      for (const beam of this.laserBeams) {
        if (beam.phase !== 'active' || beam.damage <= 0) continue;
        const beamRect = getLaserBeamRect(this.ctx, beam);
        if (aabbOverlap(beamRect, playerBounds)) {
          const kbDir: Direction =
            playerCenter.x >= (beam.x1 + beam.x2) * 0.5 ? 1 : -1;
          player.takeDamage(beam.damage, kbDir);
        }
      }
    }

    // Multi-wave reinforcement trigger
    checkWaveReinforcements(this.ctx, room);

    // Emit room clear ONLY when all waves, beacons, and enemies are cleared
    if (!this.roomClearEmitted && this.enemies.length > 0 && this.isRoomCleared()) {
      this.roomClearEmitted = true;
      this.bus.emit('world:room_clear', { roomId: this.currentRoomId });
    }
  }

  public applyPlayerAttack(
    hitbox: AttackHitbox,
    player: Player,
    modifiers: ComputedBuildModifiers,
    activeWeaponMods?: ReadonlySet<WeaponModId>,
    room?: RoomInstance,
  ): void {
    applyPlayerAttack(this.ctx, hitbox, player, modifiers, activeWeaponMods, room);
  }

  public checkPlayerPhaseBarrierGraze(
    playerBounds: AABB,
    expandPx = PHASE_BARRIER_CONFIG.GRAZE_EXPAND_PX,
  ): 'enemy' | 'hitbox' | 'projectile' | null {
    return checkPlayerPhaseBarrierGraze(this.ctx, playerBounds, expandPx);
  }

  public addProjectile(proj: ProjectileEntity): void {
    this.projectiles.push(proj);
  }

  public getEnemies(): EnemySnapshot[] {
    return this.enemies
      .filter((e) => !e.dead)
      .map((e) => toSnapshot(this.ctx, e));
  }

  public getBoss(): EnemySnapshot | null {
    const boss = this.enemies.find((e) => isBossType(e.type));
    return boss ? toSnapshot(this.ctx, boss) : null;
  }

  public getBossSnapshot(): EnemySnapshot | null {
    return this.getBoss();
  }

  public getProjectiles(): ProjectileEntity[] {
    return this.projectiles;
  }

  public getLaserBeams(): LaserBeamState[] {
    return this.laserBeams;
  }

  public getWaveBeacons(): WaveBeacon[] {
    return this.activeWaveBeacons.map((b) => ({
      x: b.x,
      y: b.y,
      enemyType: b.spawn.type,
      eliteAffix: b.spawn.eliteAffix,
      progress: b.duration > 0 ? clamp(1 - b.timer / b.duration, 0, 1) : 1,
    }));
  }

  public getWaveStatus(): { current: number; total: number } {
    return {
      current: this.currentWave,
      total: this.totalWaves,
    };
  }

  public hasRemainingEnemies(): boolean {
    return (
      this.enemies.some((e) => !e.dead) ||
      this.pendingWaveSpawns.size > 0 ||
      this.activeWaveBeacons.length > 0
    );
  }

  public isRoomCleared(): boolean {
    return (
      this.enemies.every((e) => e.dead) &&
      this.pendingWaveSpawns.size === 0 &&
      this.activeWaveBeacons.length === 0
    );
  }

  public configureBossForShowcase(opts: {
    maxHpMult?: number;
    hpRatio?: number;
    forcePhase2?: boolean;
    staggerRatio?: number;
    poiseRatio?: number;
    forcePattern?: number;
    stateTimer?: number;
  }): boolean {
    const boss = this.enemies.find((e) => !e.dead && isBossType(e.type));
    if (!boss) return false;
    if (opts.maxHpMult !== undefined && opts.maxHpMult > 0.2) {
      boss.maxHp = Math.max(100, Math.round(boss.maxHp * opts.maxHpMult));
      boss.hp = boss.maxHp;
    }
    if (opts.hpRatio !== undefined) {
      boss.hp = Math.max(1, Math.round(boss.maxHp * Math.max(0.05, Math.min(1, opts.hpRatio))));
    }
    if (opts.forcePhase2 && boss.bossPhase !== 2) {
      boss.bossPhase = 2;
      if (boss.type === 'boss_seraph') boss.wingsActive = true;
      const c = getCenterOf(boss);
      this.bus.emit('boss:phase_change', {
        bossId: boss.id,
        bossType: boss.type,
        phase: 2,
        x: c.x,
        y: c.y,
      });
    }
    if (opts.staggerRatio !== undefined && boss.staggerMax > 0) {
      boss.staggerGauge = Math.round(boss.staggerMax * Math.max(0, Math.min(0.98, opts.staggerRatio)));
    }
    if (opts.poiseRatio !== undefined && boss.maxPoise > 0) {
      boss.poise = Math.max(1, Math.round(boss.maxPoise * Math.max(0.02, Math.min(1, opts.poiseRatio))));
    }
    if (opts.forcePattern !== undefined) {
      boss.bossPatternIndex = opts.forcePattern;
      boss.bossLastPattern = -1;
    }
    if (opts.stateTimer !== undefined) {
      boss.state = 'idle';
      boss.stateTimer = Math.max(0.05, opts.stateTimer);
    }
    return true;
  }

  public clearAll(): void {
    this.enemies = [];
    this.projectiles = [];
    this.laserBeams = [];
    this.enemyDashArcCooldown.clear();
    this.swingBossStaggerAccum.clear();
    this.stormOverloadArcHitCounter = 0;
    this.hammerThunderCooldown = 0;
    this.pendingWaveSpawns.clear();
    this.activeWaveBeacons = [];
    this.currentWave = 1;
    this.totalWaves = 1;
    this.currentRoom = null;
    this.currentEnemyMoveResult = null;
    this.roomClearEmitted = false;
  }
}
