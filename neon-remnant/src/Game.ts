import type { TrailerGameAccess, TrailerHook } from './demo/TrailerTypes';
import { SpriteBaker } from './assets/SpriteBaker';
import { SynthAudio } from './audio/SynthAudio';
import {
  aabbOverlap,
  breakCrackedWallsInRect,
  getTileAt,
  isSolidTile,
  updateRoomCrumbleTiles,
  worldToTile,
} from './combat/Physics';
import {
  ACT_TO_BIOME,
  BIOME_DEFS,
  CHARGE_LEVEL_CONFIG,
  CHEST_TIER_DEFS,
  COMBAT,
  ECONOMY,
  ELITE_AFFIX_DEFS,
  ENEMY_STATS,
  FIXED_DT,
  FLASK_CONFIG,
  HEAT_RANDOM_ELITE_SHARD_MULT,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  MAX_FRAME_DT,
  OVERCLOCK_HEAT_DEFS,
  PALETTE,
  ROOM_CHEST_CONFIG,
  SHOP_MAX_REROLLS,
  TILE_SIZE,
  WEAPON_BALANCE,
  computeSoftCappedDamageMult,
  getRoomChestTierWeights,
} from './core/Config';
import { EventBus } from './core/EventBus';
import { Input } from './core/Input';
import { TouchControls } from './core/TouchControls';
import { ViewportMapper } from './core/ViewportMapper';
import { EnemyManager } from './entities/Enemies';
import { Player } from './entities/Player';
import {
  BuildSystem,
  RELIC_POOL,
  RELIC_SYNERGIES,
  type AddRelicResult,
} from './roguelike/BuildSystem';
import { MetaSave, V7_ECONOMY_WIPE_NOTICE } from './roguelike/MetaSave';
import {
  TileType,
  type AABB,
  type AbilityId,
  type ActNumber,
  type AttackHitbox,
  type BiomeId,
  type ChargeEvolutionLevel,
  type ChestTier,
  type CodexViewContext,
  type ComputedBuildModifiers,
  type Direction,
  type DoorConnection,
  type EliteAffix,
  type EnemySpawnPoint,
  type EnemyType,
  type GamePhase,
  type InteractableEntity,
  type OverclockHeatLevel,
  type ProjectileEntity,
  type RoomInstance,
  type RunSummary,
  type ShopGenerateContext,
  type ShopItemOffer,
  type Vec2,
  type WeaponId,
  type WeaponModDef,
  type WeaponModId,
  type WorldGraph,
} from './types/game';
import { HighDpiOverlay } from './ui/HighDpiOverlay';
import { Overlays } from './ui/Overlays';
import { ParticleSystem } from './vfx/ParticleSystem';
import { ChromaticAberrationFX } from './vfx/PostFX';
import { TimeScaleController } from './vfx/TimeScaleController';
import { Camera } from './world/Camera';
import {
  MapGenerator,
  applyRoomLockdown,
  createDropChestInteractable,
  findSafeRoomCenterFloor,
} from './world/MapGenerator';
import { Minimap } from './world/Minimap';

interface HitstopInputCarry {
  downPressed: boolean;
  jumpPressed: boolean;
  jumpReleased: boolean;
  attackPressed: boolean;
  attackReleased: boolean;
  dashPressed: boolean;
  swapWeaponPressed: boolean;
  useFlaskPressed: boolean;
  interactPressed: boolean;
  pausePressed: boolean;
}

interface PendingLv3DimCut {
  enemyId: string;
  timer: number;
  damage: number;
  facing: Direction;
  x: number;
  y: number;
}

export class Game {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly viewportMapper: ViewportMapper | null;
  private readonly bus: EventBus;
  private readonly input: Input;
  private readonly touchControls: TouchControls | null;
  private readonly sprites: SpriteBaker;
  private readonly particles: ParticleSystem;
  private readonly timeScale: TimeScaleController;
  private readonly chromatic: ChromaticAberrationFX;
  private readonly audio: SynthAudio;
  private readonly metaSave: MetaSave;
  private readonly build: BuildSystem;
  private readonly mapGen: MapGenerator;
  private readonly camera: Camera;
  private readonly minimap: Minimap;
  private readonly player: Player;
  private readonly enemies: EnemyManager;
  private readonly hiDpiOverlay: HighDpiOverlay;
  private readonly overlays: Overlays;

  private world!: WorldGraph;
  private currentRoom!: RoomInstance;
  private shopOffersByRoom = new Map<string, ShopItemOffer[]>();
  private shopRerollsByRoom = new Map<string, number>();
  private forgeModsByRoom = new Map<string, WeaponModDef[]>();

  private phase: GamePhase = 'title';
  private rafId = 0;
  private lastTimestamp = 0;
  private accumulator = 0;
  private elapsedTime = 0;
  private uiTime = 0;
  private doorCooldown = 0;
  private roomFadeAlpha = 0;

  private readonly hitstopInputCarry: HitstopInputCarry = {
    downPressed: false,
    jumpPressed: false,
    jumpReleased: false,
    attackPressed: false,
    attackReleased: false,
    dashPressed: false,
    swapWeaponPressed: false,
    useFlaskPressed: false,
    interactPressed: false,
    pausePressed: false,
  };

  // v8.0 Nano-Flask per-Act boss refill guard, Charge Evolution tracker & special combat VFX/projectiles
  private bossFlaskRefilledForAct = new Set<ActNumber>();
  private lastSyncedChargeLevel: ChargeEvolutionLevel = 1;
  private v8SpecialProjectiles: ProjectileEntity[] = [];
  private eruptedOrbitalPillars = new WeakSet<ProjectileEntity>();
  private pendingLv3DimCuts: PendingLv3DimCut[] = [];
  private syntheticHitboxSeq = 0;

  private debugEnabled = false;
  private fps = 60;
  private fpsFrameCount = 0;
  private fpsAccum = 0;

  // Run & 3-Act Campaign tracking
  private currentAct: ActNumber = 1;
  private heatLevel: OverclockHeatLevel = 0;
  private inDungeonRun = false;
  private runElapsedSec = 0;
  private runShardsEarned = 0;
  private runEnemiesKilled = 0;
  private runRelicsCollected = 0;
  private runBossDefeated = false;
  private runBossesDefeated = 0;
  private runRoomsExploredTotal = 0;
  private runSynergiesTriggered = 0;
  private runMaxDepth = 0;
  private runResultFinalized = false;
  private endDelayTimer = 0;
  private pendingVictory = false;
  private pendingDeath = false;

  // v1.0.0 Built-in Cheat Mode ("菜就多练") state & Android double-back guard
  private cheatModeEnabled = false;
  private runTaintedByCheat = false;
  private lastAndroidBackToastMs = 0;

  // v6.0 Room combat flawless tracking & single-roll room-clear chest guard
  private roomDamaged = false;
  private flawlessRoomsCleared = 0;
  private roomRewardRolled = new Set<string>();

  // v5.0 Trial Obelisk & Cursed Chest Ambush state
  private trialActive = false;
  private trialTimeLeft = 0;
  private trialRoomId = '';
  private trialObeliskItem: InteractableEntity | null = null;
  private pendingCursedRewardRoomId: string | null = null;
  private pendingCursedRewardPos: Vec2 | null = null;
  private lastHubTerminalItem: InteractableEntity | null = null;

  private nearestInteractable: InteractableEntity | null = null;
  private dynamicInteractableSeq = 0;
  private unsubscribers: Array<() => void> = [];
  private trailerHook: TrailerHook | null = null;
  private lastFrameDt = FIXED_DT;

  constructor(
    canvas: HTMLCanvasElement,
    overlayContainer: HTMLElement,
    hiDpiCanvas?: HTMLCanvasElement | null,
  ) {
    this.canvas = canvas;
    this.canvas.width = LOGICAL_WIDTH;
    this.canvas.height = LOGICAL_HEIGHT;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D rendering context');
    }
    ctx.imageSmoothingEnabled = false;
    this.ctx = ctx;

    this.viewportMapper = hiDpiCanvas ? new ViewportMapper(canvas, hiDpiCanvas) : null;

    this.bus = new EventBus();
    this.sprites = new SpriteBaker();
    this.particles = new ParticleSystem(this.bus);
    this.particles.setSpriteProvider(this.sprites);
    this.timeScale = new TimeScaleController(this.bus);
    this.chromatic = new ChromaticAberrationFX(this.bus);
    this.audio = new SynthAudio(this.bus);
    this.metaSave = new MetaSave();
    this.build = new BuildSystem();
    this.mapGen = new MapGenerator();
    this.camera = new Camera(this.bus);
    this.minimap = new Minimap();
    this.player = new Player(this.bus);
    this.enemies = new EnemyManager(this.bus);
    this.hiDpiOverlay = new HighDpiOverlay(this.bus);
    this.overlays = new Overlays(overlayContainer, this.bus);
    this.input = new Input({
      canvasEl: this.canvas,
      onFirstGesture: () => {
        this.audio.unlock();
        this.audio.resume();
      },
      bus: this.bus,
    });
    const touchContainer =
      typeof document !== 'undefined' ? document.getElementById('touch-controls') : null;
    this.touchControls = touchContainer
      ? new TouchControls(
          touchContainer,
          (touchState) => this.input.setVirtualTouchState(touchState),
          () => {
            this.audio.unlock();
            this.audio.resume();
          },
        )
      : null;

    this.bindEvents();
    this.bindLifecycleHandlers();
    this.syncOverlayTouchMode();
    this.prepareHubSession(false);
    this.showTitleScreen();
  }

  public start(): void {
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public attachTrailerHook(hook: TrailerHook | null): TrailerGameAccess {
    this.trailerHook = hook;
    return {
      canvas: this.canvas, viewportMapper: this.viewportMapper, bus: this.bus,
      audio: this.audio, build: this.build, mapGen: this.mapGen, player: this.player,
      enemies: this.enemies, camera: this.camera, particles: this.particles,
      timeScale: this.timeScale, overlays: this.overlays, input: this.input,
      getWorld: () => this.world, getRoom: () => this.currentRoom,
      syncPlayerBuildStats: () => this.syncPlayerBuildStats(),
      clearHudToasts: () => this.hiDpiOverlay.clearToastsAndBanners(),
      setPlayingPhase: () => { this.overlays.hide(); this.phase = 'playing'; },
      loadTrailerScene: (opts) => {
        this.currentAct = opts.act; this.build.setCurrentAct(opts.act); this.world = opts.world; this.inDungeonRun = true;
        this.pendingVictory = false; this.pendingDeath = false; this.endDelayTimer = 0;
        this.runResultFinalized = false; this.timeScale.reset(false);
        this.enterRoom(opts.room, opts.spawnX, opts.spawnY, opts.emitBanner ?? true);
      },
    };
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers = [];
    this.touchControls?.destroy();
    this.input.destroy();
    this.audio.destroy();
    this.particles.destroy();
    this.timeScale.destroy();
    this.chromatic.destroy();
    this.camera.destroy();
    this.hiDpiOverlay.dispose();
    this.viewportMapper?.destroy();
    this.overlays.hide();
  }

  // ==========================================================================
  // EVENT WIRING
  // ==========================================================================

  private bindEvents(): void {
    this.unsubscribers.push(
      this.bus.on('input:device_change', () => {
        this.syncOverlayTouchMode();
      }),
      this.bus.on('input:gamepad_status', () => {
        this.syncOverlayTouchMode();
      }),
      this.bus.on('enemy:kill', (e) => {
        this.runEnemiesKilled += 1;
        if (!this.isCheatTainted()) {
          this.metaSave.recordEnemyKill(e.enemyType);
        }

        // v7.0 High-Heat Random Elite Shard Convergence:
        // Dedicated elite challenge rooms retain ECONOMY.ELITE_ROOM_SHARD_MULT (2.2x);
        // random affix elites promoted by high Heat in standard rooms converge to HEAT_RANDOM_ELITE_SHARD_MULT (1.55x).
        let finalShardDrop = e.shardDrop;
        if (e.shardDrop > 0 && e.eliteAffix && !e.isBoss) {
          const isDedicatedEliteRoom =
            this.currentRoom.type === 'elite' || Boolean(this.currentRoom.isEliteRoom);
          const isSpecialEncounter =
            this.trialActive || this.pendingCursedRewardRoomId === this.currentRoom.id;
          if (!isDedicatedEliteRoom && !isSpecialEncounter) {
            const convergenceRatio =
              HEAT_RANDOM_ELITE_SHARD_MULT / ECONOMY.ELITE_ROOM_SHARD_MULT;
            finalShardDrop = Math.max(1, Math.round(e.shardDrop * convergenceRatio));
          }
        }

        // In-run shard drop (already scaled by build.shardBonusMult in Enemies.ts, NO Heat settlement mult)
        if (finalShardDrop > 0) {
          this.runShardsEarned += finalShardDrop;
          this.player.addShards(finalShardDrop);
          this.bus.emit('pickup:shards', {
            amount: finalShardDrop,
            x: e.x,
            y: e.y,
          });
        }

        // Elite Enemy Kill Reward: higher shards + ~28% minor nano-heal orb (NO chest drop!)
        if (e.eliteAffix && !e.isBoss) {
          const affixDef = ELITE_AFFIX_DEFS[e.eliteAffix];
          const enemyName = ENEMY_STATS[e.enemyType]?.name ?? '精英单位';
          let healedOrb = false;
          if (Math.random() < 0.28) {
            healedOrb = true;
            this.player.heal(10);
            this.bus.emit('vfx:floating_text', {
              x: e.x,
              y: e.y - 16,
              text: '+10 HP 纳米修复球',
              color: PALETTE.ACID_GREEN,
              accentColor: PALETTE.ACID_GREEN,
              size: 'sm',
              lifeMs: 950,
              vy: -36,
            });
          }
          const shardPart = finalShardDrop > 0 ? `加密碎片 ◆+${finalShardDrop}` : '精英已清除';
          this.bus.emit('ui:toast', {
            text: healedOrb
              ? `击破精英【${affixDef.label}·${enemyName}】！${shardPart} · 回收微光修复球 +10 HP`
              : `击破精英【${affixDef.label}·${enemyName}】！${shardPart}`,
            color:
              e.eliteAffix === 'volatile' ? PALETTE.NEON_MAGENTA : PALETTE.NEON_AMBER,
            durationMs: 2800,
          });
        }

        if (e.isBoss) {
          this.runBossesDefeated += 1;
          this.runBossDefeated = true;
          this.currentRoom.cleared = true;
          this.roomRewardRolled.add(this.currentRoom.id);
          this.timeScale.triggerHitstop(60);
          applyRoomLockdown(this.currentRoom, false);
          this.bus.emit('world:lockdown_clear', { roomId: this.currentRoom.id });
          this.audio.setAmbientMode('combat');

          const flawlessBoss = !this.roomDamaged;
          if (flawlessBoss) {
            this.flawlessRoomsCleared += 1;
            const pCenter = this.player.getCenter();
            this.bus.emit('world:room_flawless', {
              roomId: this.currentRoom.id,
              x: pCenter.x,
              y: pCenter.y,
            });
          }

          const biome = this.currentRoom.biome ?? ACT_TO_BIOME[this.currentAct];
          const biomeDef = BIOME_DEFS[biome];

          // v8.0 Nano-Flask Boss Clear Refill (+2 once per Act)
          let bossFlaskNote = '';
          if (!this.bossFlaskRefilledForAct.has(this.currentAct)) {
            this.bossFlaskRefilledForAct.add(this.currentAct);
            const addedFlask = this.player.refillFlask(FLASK_CONFIG.bossClearRefill, 'boss');
            if (addedFlask > 0) {
              bossFlaskNote = ` · 纳米血瓶 +${addedFlask}`;
            }
          }

          if (this.currentAct < 3) {
            const nextAct = (this.currentAct + 1) as ActNumber;
            this.spawnPostBossRewards(this.currentRoom, nextAct, flawlessBoss);
            const nextBiomeDef = BIOME_DEFS[ACT_TO_BIOME[nextAct]];
            this.bus.emit('ui:toast', {
              text: `首领「${biomeDef.bossName}」已击溃${bossFlaskNote}！战后补给舱、Ⅳ 级超频史诗核心箱与 ${nextBiomeDef.name} 深层跃迁门已开启！`,
              color: PALETTE.ACID_GREEN,
              durationMs: 4200,
            });
          } else {
            // Act III Boss kill also drops a celebratory Tier IV Epic Core Chest onto the arena floor
            const epicPos = findSafeRoomCenterFloor(this.currentRoom);
            const epicChest = createDropChestInteractable(this.currentRoom, 'epic', epicPos);
            this.currentRoom.interactables.push(epicChest);
            this.currentRoom.hasTreasure = true;
            this.bus.emit('world:chest_spawn', {
              x: epicPos.x + epicChest.w * 0.5,
              y: epicPos.y + epicChest.h * 0.5,
              tier: 'epic',
              flawless: flawlessBoss,
            });

            this.pendingVictory = true;
            this.endDelayTimer = 1.65;
            this.bus.emit('ui:toast', {
              text: `终极首领「${biomeDef.bossName}」已彻底摧毁${bossFlaskNote}！天穹主脑封锁解除，三章远征完胜！`,
              color: PALETTE.SPIRE_GOLD,
              durationMs: 4200,
            });
          }
        }
      }),

      this.bus.on('boss:stagger', (e) => {
        const biome = this.currentRoom.biome ?? ACT_TO_BIOME[this.currentAct];
        const bossName =
          (e.bossType ? ENEMY_STATS[e.bossType]?.name : undefined) ??
          BIOME_DEFS[biome].bossName;
        this.bus.emit('input:rumble', { weak: 0.8, strong: 1.0, durationMs: 260 });
        this.bus.emit('ui:toast', {
          text: `${bossName} 过载破招！机甲护盾瘫痪（易伤 +35%）`,
          color: PALETTE.NEON_AMBER,
          durationMs: 2200,
        });
      }),

      this.bus.on('world:room_clear', (payload) => {
        // Ignore enriched re-emissions originating from Game.ts itself
        if (payload.flawless !== undefined || payload.chestTier !== undefined) return;
        const { roomId } = payload;
        const room = this.world.rooms.get(roomId);
        if (!room || room.cleared) return;
        room.cleared = true;
        this.timeScale.triggerHitstop(60);
        applyRoomLockdown(room, false);
        this.bus.emit('world:lockdown_clear', { roomId });

        let handledSpecial = false;

        // 1. Trial Obelisk victory check
        if (this.trialActive && roomId === this.trialRoomId) {
          handledSpecial = true;
          this.roomRewardRolled.add(roomId);
          this.trialActive = false;
          this.trialTimeLeft = 0;
          const obelisk = this.trialObeliskItem;
          if (obelisk) {
            obelisk.trialActive = false;
            obelisk.trialCompleted = true;
            obelisk.used = true;
          }
          this.trialObeliskItem = null;
          this.trialRoomId = '';
          this.bus.emit('world:trial_complete', { roomId, success: true });

          const activeWeapon = this.player.getSnapshot().activeWeapon;
          const otherWeapon: WeaponId =
            activeWeapon === 'neon_blade' ? 'rail_hammer' : 'neon_blade';
          const upgradeTarget: WeaponId | null = this.build.canUpgradeWeapon(activeWeapon)
            ? activeWeapon
            : this.build.canUpgradeWeapon(otherWeapon)
              ? otherWeapon
              : null;
          let trialUpgradeNote = '';
          if (upgradeTarget) {
            const nextLv = this.build.upgradeWeapon(upgradeTarget);
            this.syncPlayerBuildStats();
            const weaponName = this.build.getWeaponDef(upgradeTarget).name;
            trialUpgradeNote = `【${weaponName}】免费强化至 Lv.${nextLv}`;
          } else {
            const mods = this.build.getComputedModifiers(
              this.player.getHpRatio(),
              this.player.getSnapshot().shards,
            );
            const fallbackShards = Math.max(1, Math.round(40 * mods.shardBonusMult));
            this.player.addShards(fallbackShards);
            this.runShardsEarned += fallbackShards;
            trialUpgradeNote = `双武器均已满阶，折算加密碎片 ◆+${fallbackShards}`;
          }

          const trialFlawless = !this.roomDamaged;
          const trialTier: ChestTier = trialFlawless ? 'epic' : 'golden';
          const dropPos = findSafeRoomCenterFloor(room);
          const trialChest = createDropChestInteractable(room, trialTier, dropPos);
          room.interactables.push(trialChest);
          room.hasTreasure = true;
          this.bus.emit('world:chest_spawn', {
            x: dropPos.x + trialChest.w * 0.5,
            y: dropPos.y + trialChest.h * 0.5,
            tier: trialTier,
            flawless: trialFlawless,
          });

          this.bus.emit('ui:toast', {
            text: `★ 血战试炼完胜！${trialUpgradeNote} · 【${CHEST_TIER_DEFS[trialTier].name}】已降临！`,
            color: CHEST_TIER_DEFS[trialTier].accentColor,
            durationMs: 4000,
          });
        }

        // 2. Cursed Chest Ambush victory check
        if (this.pendingCursedRewardRoomId === roomId) {
          handledSpecial = true;
          this.roomRewardRolled.add(roomId);
          const pos = this.pendingCursedRewardPos ?? this.player.getCenter();
          this.pendingCursedRewardRoomId = null;
          this.pendingCursedRewardPos = null;

          const mods = this.build.getComputedModifiers(
            this.player.getHpRatio(),
            this.player.getSnapshot().shards,
          );
          const bonusShards = Math.round(45 * mods.shardBonusMult);
          this.player.addShards(bonusShards);
          this.runShardsEarned += bonusShards;
          this.bus.emit('pickup:shards', {
            amount: bonusShards,
            x: pos.x,
            y: pos.y - 8,
          });

          const dropPos = findSafeRoomCenterFloor(room);
          const cursedEpicChest = createDropChestInteractable(room, 'epic', dropPos);
          room.interactables.push(cursedEpicChest);
          room.hasTreasure = true;
          this.bus.emit('world:chest_spawn', {
            x: dropPos.x + cursedEpicChest.w * 0.5,
            y: dropPos.y + cursedEpicChest.h * 0.5,
            tier: 'epic',
            flawless: !this.roomDamaged,
          });

          this.bus.emit('ui:toast', {
            text: `诅咒伏击歼灭！赏金 ◆+${bonusShards} · Ⅳ 级【${CHEST_TIER_DEFS.epic.name}】已解封！`,
            color: PALETTE.NEON_MAGENTA,
            durationMs: 3600,
          });
        }

        // 3. v6.0 Neon Abyss 4-Tier Probabilistic Single-Room Clear Chest System (combat & elite rooms)
        if (
          !handledSpecial &&
          !room.isBossRoom &&
          !room.isHub &&
          (room.type === 'combat' || room.type === 'elite')
        ) {
          if (this.roomRewardRolled.has(room.id)) {
            return;
          }
          this.roomRewardRolled.add(room.id);

          const flawless = !this.roomDamaged;
          const pCenter = this.player.getCenter();
          if (flawless) {
            this.flawlessRoomsCleared += 1;
            this.bus.emit('world:room_flawless', {
              roomId: room.id,
              x: pCenter.x,
              y: pCenter.y,
            });
          }

          const isElite = room.type === 'elite' || Boolean(room.isEliteRoom);
          const totalWaves = Math.max(room.totalWaves ?? 1, this.enemies.getWaveStatus().total);
          const baseChance = isElite
            ? ROOM_CHEST_CONFIG.ELITE_CHANCE
            : totalWaves >= 2
              ? ROOM_CHEST_CONFIG.WAVE2_CHANCE
              : ROOM_CHEST_CONFIG.WAVE1_CHANCE;
          const finalChance = Math.min(
            1,
            baseChance + (flawless ? ROOM_CHEST_CONFIG.FLAWLESS_CHANCE_BONUS : 0),
          );

          const mods = this.build.getComputedModifiers(
            this.player.getHpRatio(),
            this.player.getSnapshot().shards,
          );

          if (Math.random() < finalChance) {
            const weights = getRoomChestTierWeights({
              isElite,
              totalWaves,
              act: this.currentAct,
              depth: room.depth,
              flawless,
              rareDropBias: mods.rareDropBias,
            });
            const tier = this.pickWeightedChestTier(weights);
            const pos = findSafeRoomCenterFloor(room);
            const chest = createDropChestInteractable(room, tier, pos);
            room.interactables.push(chest);
            room.hasTreasure = true;

            const chestCx = pos.x + chest.w * 0.5;
            const chestCy = pos.y + chest.h * 0.5;

            this.bus.emit('world:chest_spawn', {
              x: chestCx,
              y: chestCy,
              tier,
              flawless,
            });
            this.bus.emit('world:room_clear', {
              roomId: room.id,
              flawless,
              chestTier: tier,
              chestX: chestCx,
              chestY: chestCy,
            });

            const tierDef = CHEST_TIER_DEFS[tier];
            const flawlessPrefix = flawless ? '★ 无伤肃清 · ' : '';
            this.bus.emit('ui:toast', {
              text: `${flawlessPrefix}区域肃清！空投补给舱已降临：【${tierDef.name}】`,
              color: tierDef.accentColor,
              durationMs: 3000,
            });
          } else {
            // Fallback micro-loot when room-clear chest does not drop
            const baseFallbackShards =
              ROOM_CHEST_CONFIG.NO_CHEST_FALLBACK_SHARDS_MIN +
              Math.floor(
                Math.random() *
                  (ROOM_CHEST_CONFIG.NO_CHEST_FALLBACK_SHARDS_MAX -
                    ROOM_CHEST_CONFIG.NO_CHEST_FALLBACK_SHARDS_MIN +
                    1),
              );
            const fallbackShards = Math.max(
              1,
              Math.round(baseFallbackShards * mods.shardBonusMult),
            );
            this.player.addShards(fallbackShards);
            this.runShardsEarned += fallbackShards;
            this.bus.emit('pickup:shards', {
              amount: fallbackShards,
              x: pCenter.x,
              y: pCenter.y - 8,
            });

            const snap = this.player.getSnapshot();
            let vitalText = '';
            if (snap.hp < snap.maxHp) {
              this.player.heal(ROOM_CHEST_CONFIG.NO_CHEST_MICRO_HEAL_HP);
              vitalText = `+${ROOM_CHEST_CONFIG.NO_CHEST_MICRO_HEAL_HP} HP`;
            } else {
              this.player.addShield(ROOM_CHEST_CONFIG.NO_CHEST_MICRO_SHIELD);
              vitalText = `+${ROOM_CHEST_CONFIG.NO_CHEST_MICRO_SHIELD} 护盾`;
            }

            this.bus.emit('vfx:floating_text', {
              x: pCenter.x,
              y: pCenter.y - 22,
              text: `清场补给 ◆+${fallbackShards} · ${vitalText}`,
              color: PALETTE.NEON_CYAN,
              accentColor: PALETTE.ACID_GREEN,
              size: 'sm',
              lifeMs: 1100,
              vy: -34,
            });

            this.bus.emit('world:room_clear', {
              roomId: room.id,
              flawless,
              chestTier: null,
            });

            this.bus.emit('ui:toast', {
              text: `${flawless ? '★ 无伤肃清 · ' : ''}区域肃清 — 回收微光补给 ◆+${fallbackShards} / ${vitalText}`,
              color: PALETTE.NEON_CYAN,
              durationMs: 2400,
            });
          }
          return;
        }

        if (!handledSpecial && !room.isBossRoom && !room.isHub) {
          this.bus.emit('ui:toast', {
            text: '区域肃清 / AREA CLEARED — 门闸已解锁',
            color: PALETTE.NEON_CYAN,
            durationMs: 2200,
          });
        }
      }),

      this.bus.on('boss:phase_change', (e) => {
        const biome = this.currentRoom.biome ?? ACT_TO_BIOME[this.currentAct];
        const bossType = e.bossType ?? BIOME_DEFS[biome].bossType;
        const bossName = ENEMY_STATS[bossType]?.name ?? BIOME_DEFS[biome].bossName;
        let detail = '注意水平激光扫射';
        if (bossType === 'boss_chimera') {
          detail = '注意毒泉喷发与自爆虫群，挥刀击飞虫群可炸晕母体';
        } else if (bossType === 'boss_seraph') {
          detail = '光翼已展开！警惕棱镜激光与次元裁决切线';
        }
        this.bus.emit('ui:toast', {
          text: `警告：${bossName} 进入二阶段过载！${detail}`,
          color: PALETTE.NEON_MAGENTA,
          durationMs: 3400,
        });
      }),

      this.bus.on('world:wall_broken', () => {
        const activeHitbox = this.player.getActiveHitbox();
        if (activeHitbox && !activeHitbox.hitConfirmed) {
          this.player.registerMeleeHit({ isDestructible: true });
        }
        this.bus.emit('ui:toast', {
          text: '磁轨锤击碎了隐藏裂纹墙！',
          color: PALETTE.NEON_AMBER,
          durationMs: 2200,
        });
      }),

      this.bus.on('input:gamepad_status', (e) => {
        this.bus.emit('ui:toast', {
          text: e.connected ? `已连接手柄：${e.name}` : '手柄已断开连接',
          color: e.connected ? PALETTE.NEON_CYAN : PALETTE.TEXT_DIM,
          durationMs: 2400,
        });
      }),

      this.bus.on('player:attack', (e) => {
        if (e.weaponId === 'rail_hammer') {
          this.bus.emit('input:rumble', { weak: 0.45, strong: 0.85, durationMs: 130 });
        }
      }),

      this.bus.on('player:charge_release', () => {
        this.bus.emit('input:rumble', { weak: 0.55, strong: 0.75, durationMs: 120 });
      }),

      // v8.0 Hammer Aerial Spin Slam heavy impact, Nano-Flask haptic, Charge Evolution & 8-Way Dash-Slash bullet bounce
      this.bus.on('player:hammer_air_slam', () => {
        this.timeScale.triggerHitstop(110);
        this.bus.emit('input:rumble', { weak: 0.9, strong: 1.0, durationMs: 260 });
      }),

      this.bus.on('player:flask_use', () => {
        this.bus.emit('input:rumble', { weak: 0.25, strong: 0.15, durationMs: 70 });
      }),

      this.bus.on('player:charge_evolution', () => {
        this.bus.emit('input:rumble', { weak: 0.65, strong: 0.85, durationMs: 220 });
      }),

      this.bus.on('combat:bullet_deflected', () => {
        const active = this.player.getActiveHitbox();
        if (
          active &&
          active.dashDirY !== undefined &&
          active.dashDirY > 0.25 &&
          !active.dashBounceTriggered
        ) {
          active.dashBounceTriggered = true;
          this.player.triggerDashSlashBounce('bullet');
        }
      }),

      this.bus.on('enemy:hit', (e) => {
        this.metaSave.recordEnemyEncounter(e.enemyType);
        if (e.shieldBroken) {
          this.bus.emit('input:rumble', { weak: 0.6, strong: 0.9, durationMs: 170 });
        }
      }),

      this.bus.on('player:hurt', (e) => {
        this.bus.emit('input:rumble', { weak: 0.7, strong: 0.9, durationMs: 180 });
        const room = this.currentRoom;
        const isActiveCombatRoom =
          Boolean(room) &&
          !room.isHub &&
          !room.cleared &&
          (room.type === 'combat' ||
            room.type === 'elite' ||
            room.isBossRoom ||
            Boolean(room.lockdownActive) ||
            this.trialActive ||
            this.enemies.hasRemainingEnemies());
        if ((e.damage > 0 || e.shieldAbsorbed > 0) && isActiveCombatRoom) {
          this.roomDamaged = true;
        }
      }),

      this.bus.on('player:die', () => {
        if (this.pendingDeath || this.pendingVictory) return;
        this.pendingDeath = true;
        this.endDelayTimer = 0.95;
      }),
    );
  }

  private isCheatTainted(): boolean {
    return this.cheatModeEnabled || this.runTaintedByCheat;
  }

  private syncOverlayTouchMode(): void {
    const touchOnly =
      this.input.getActiveDevice() === 'touch' && !this.input.isGamepadConnected();
    this.overlays.setTouchOnlyMode(touchOnly);
  }

  private bindLifecycleHandlers(): void {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;

    const handleBackground = (): void => {
      if (this.trailerHook) return;
      this.audio.suspend();
      this.input.clearState();
      this.clearHitstopInputCarry();
      if (this.phase === 'playing' && !this.pendingDeath && !this.pendingVictory) {
        this.openPauseMenu();
      }
    };

    const onVisibilityChange = (): void => {
      if (document.hidden) {
        handleBackground();
      } else {
        this.audio.resume();
      }
    };
    const onWindowBlur = (): void => {
      handleBackground();
    };
    const onWindowFocus = (): void => {
      if (!document.hidden) {
        this.audio.resume();
      }
    };
    const onGestureResume = (): void => {
      if (!document.hidden) {
        this.audio.resume();
      }
    };
    const onAndroidBack = (): void => {
      this.handleAndroidBackPress();
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('focus', onWindowFocus);
    window.addEventListener('pageshow', onWindowFocus);
    window.addEventListener('pointerdown', onGestureResume, { passive: true });
    window.addEventListener('neon-remnant:android-back', onAndroidBack);

    this.unsubscribers.push(() => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('focus', onWindowFocus);
      window.removeEventListener('pageshow', onWindowFocus);
      window.removeEventListener('pointerdown', onGestureResume);
      window.removeEventListener('neon-remnant:android-back', onAndroidBack);
    });
  }

  private handleAndroidBackPress(): void {
    if (this.phase === 'playing') {
      if (!this.pendingDeath && !this.pendingVictory) {
        this.openPauseMenu();
      }
      return;
    }
    if (this.phase === 'title') {
      const now = performance.now();
      if (now - this.lastAndroidBackToastMs < 2200) {
        const win = window as Window & {
          NeonAndroid?: { exitApp?: () => void };
          Capacitor?: { Plugins?: { App?: { exitApp?: () => void } } };
        };
        if (win.NeonAndroid?.exitApp) {
          win.NeonAndroid.exitApp();
        } else {
          win.Capacitor?.Plugins?.App?.exitApp?.();
        }
        return;
      }
      this.lastAndroidBackToastMs = now;
      this.bus.emit('ui:toast', {
        text: '再按一次返回键退出游戏',
        color: PALETTE.NEON_AMBER,
        durationMs: 2000,
      });
      return;
    }
    this.overlays.triggerBackAction();
  }

  private applyCheatBuildToPlayer(grantRunShards: boolean): void {
    this.player.setCheatUndying(true);
    this.player.unlockAbility('thruster_jump');
    this.player.unlockAbility('phase_dash');
    const granted = this.build.grantFullCheatBuild();
    this.lastSyncedChargeLevel = 3;
    this.syncPlayerBuildStats();

    const snap = this.player.getSnapshot();
    this.player.heal(snap.maxHp * 2);
    if (snap.maxShield > 0) {
      this.player.addShield(snap.maxShield);
    }
    this.player.refillFlask(FLASK_CONFIG.maxCharges, 'reset');

    if (grantRunShards) {
      // Strictly temporary in-run spending shards — NEVER written to MetaSave!
      if (snap.shards < 9999) {
        this.player.setShards(9999);
      }
      this.runRelicsCollected = Math.max(this.runRelicsCollected, granted.totalRelicStacks);
      this.runSynergiesTriggered = Math.max(this.runSynergiesTriggered, granted.synergyCount);
    }
  }

  private enableCheatMode(): void {
    this.cheatModeEnabled = true;
    if (this.inDungeonRun) {
      this.runTaintedByCheat = true;
    }
    this.applyCheatBuildToPlayer(this.inDungeonRun);
    const center = this.player.getCenter();
    this.bus.emit('combat:shockwave', {
      x: center.x,
      y: center.y,
      radius: 84,
      color: PALETTE.NEON_AMBER,
    });
    this.bus.emit('ui:toast', {
      text: '菜就多练！作弊模式已开启：全28芯片满层 + 4共鸣 + 全锻造 + 奥义Lv.3 + 1血锁血（零局外结算）',
      color: PALETTE.NEON_AMBER,
      durationMs: 4200,
    });
  }

  private disableCheatModeFromSafeZone(): void {
    this.cheatModeEnabled = false;
    this.runTaintedByCheat = false;
    this.player.setCheatUndying(false);
    const savedPhase = this.phase;
    this.prepareHubSession(false);
    this.phase = savedPhase;
    this.bus.emit('ui:toast', {
      text: '作弊模式已关闭，已恢复正常构筑与局外碎片结算',
      color: PALETTE.NEON_CYAN,
      durationMs: 2600,
    });
  }

  private disableCheatModeAndAbortRun(): void {
    this.cheatModeEnabled = false;
    this.runTaintedByCheat = false;
    this.player.setCheatUndying(false);
    this.overlays.hide();
    this.prepareHubSession(true);
    this.phase = 'playing';
    this.input.clearState();
    this.syncAudioAmbientForRoom(this.currentRoom);
    this.bus.emit('ui:toast', {
      text: '已关闭作弊模式并结束本轮远征，安全返回休眠舱（本局不结算碎片）',
      color: PALETTE.NEON_MAGENTA,
      durationMs: 3200,
    });
  }

  private requestToggleCheatMode(
    desiredEnabled: boolean,
    returnTo: 'title_settings' | 'paused',
  ): void {
    const reopen = (): void => {
      if (returnTo === 'title_settings') {
        this.openTitleSettings();
      } else {
        this.phase = 'playing';
        this.openPauseMenu();
      }
    };

    if (desiredEnabled) {
      this.overlays.showCheatEnableConfirm(
        () => {
          this.enableCheatMode();
          reopen();
        },
        () => {
          reopen();
        },
      );
      return;
    }

    if (!this.inDungeonRun) {
      this.disableCheatModeFromSafeZone();
      reopen();
      return;
    }

    this.overlays.showCheatDisableConfirm(
      () => {
        this.disableCheatModeAndAbortRun();
      },
      () => {
        reopen();
      },
    );
  }

  private openTitleSettings(): void {
    this.phase = 'settings';
    this.input.clearState();
    this.syncOverlayTouchMode();
    this.overlays.showSystemSettings({
      audio: this.audio,
      controlSettings: this.input,
      cheatModeEnabled: this.cheatModeEnabled,
      onOpenKeybinds: () => this.openKeybindSettings('settings'),
      onRequestToggleCheatMode: (desired) =>
        this.requestToggleCheatMode(desired, 'title_settings'),
      onClose: () => {
        this.overlays.hide();
        this.showTitleScreen();
      },
    });
  }

  // ==========================================================================
  // SESSION & WORLD FLOW
  // ==========================================================================

  private showTitleScreen(): void {
    this.phase = 'title';
    this.input.clearState();
    this.syncOverlayTouchMode();
    this.audio.setChargeProgress(false, 0, this.player.getSnapshot().activeWeapon);
    this.audio.setTimeScale(1, false);
    this.audio.setAmbientMode('silent');
    const meta = this.metaSave.getData();
    this.overlays.showTitle(
      this.metaSave.hasSavedProgress(),
      () => {
        this.audio.unlock();
        this.audio.resume();
        this.overlays.hide();
        this.phase = 'playing';
        this.input.clearState();
        this.syncAudioAmbientForRoom(this.currentRoom);
        const biome = this.currentRoom.biome ?? ACT_TO_BIOME[this.currentAct];
        this.bus.emit('world:room_enter', {
          roomId: this.currentRoom.id,
          roomName: this.currentRoom.name,
          roomType: this.currentRoom.type,
          subtitle: this.currentRoom.subtitle,
          biome,
          act: this.currentRoom.act ?? this.currentAct,
        });
        const touchOnly = this.overlays.isTouchOnlyMode();
        const atkKey = this.input.getActionDisplayLabel('attack');
        const dashKey = this.input.getActionDisplayLabel('dash');
        const swapKey = this.input.getActionDisplayLabel('swap_weapon');
        const flaskKey = this.input.getActionDisplayLabel('use_flask');
        this.bus.emit('ui:toast', {
          text: touchOnly
            ? 'NEON REMNANT // 霓虹残响 就绪！左摇杆移动下穿 · 右下攻击长按蓄力、冲刺瞬斩与血瓶'
            : `NEON REMNANT // 霓虹残响 就绪！[${atkKey}] 5段连斩/自由蓄力 · [${dashKey}] 八向冲刺斩 · [${flaskKey}] 纳米血瓶 · [${swapKey}] 切武`,
          color: PALETTE.NEON_CYAN,
          durationMs: 4200,
        });
        this.maybeShowV7EconomyWipeNotice();
      },
      {
        controls: this.input,
        onOpenSettings: () => this.openTitleSettings(),
        onOpenKeybinds: () => this.openKeybindSettings('title'),
        onOpenCodex: () => this.openCodex('title'),
        bestAct: meta.bestAct,
        heatLevel: meta.heatLevel,
        cheatModeEnabled: this.cheatModeEnabled,
      },
    );
  }

  private openKeybindSettings(returnTo: 'title' | 'paused' | 'settings'): void {
    this.phase = 'keybinds';
    this.input.clearState();
    this.overlays.showKeybindSettings(this.input, () => {
      this.overlays.hide();
      if (returnTo === 'title') {
        this.showTitleScreen();
      } else if (returnTo === 'settings') {
        this.openTitleSettings();
      } else {
        this.phase = 'playing';
        this.openPauseMenu();
      }
    });
  }

  private openCodex(returnTo: 'title' | 'paused' | 'hub_terminal'): void {
    this.phase = 'codex';
    this.input.clearState();
    const codexCtx: CodexViewContext = {
      saveData: this.metaSave.getData(),
      allRelics: RELIC_POOL,
      allSynergies: RELIC_SYNERGIES,
      getEnemyPortrait: (type: EnemyType) => this.sprites.getEnemyPortraitDataUrl(type),
    };
    this.overlays.showCodex(codexCtx, () => {
      this.overlays.hide();
      if (returnTo === 'title') {
        this.showTitleScreen();
      } else if (returnTo === 'paused') {
        this.phase = 'playing';
        this.openPauseMenu();
      } else {
        this.openHubTerminalModal(this.lastHubTerminalItem ?? undefined);
      }
    });
  }

  private openHubTerminalModal(item?: InteractableEntity): void {
    this.lastHubTerminalItem = item ?? this.lastHubTerminalItem;
    this.phase = 'hub_terminal';
    this.input.clearState();
    this.overlays.showHubTerminal(
      this.metaSave,
      () => {
        // Immediately reflect permanent upgrade & shard changes on Hub player
        const meta = this.metaSave.getData();
        this.build.resetForRun(meta);
        const mods = this.build.getComputedModifiers(1, meta.shards);
        this.player.resetForRun({
          maxHp: COMBAT.PLAYER_BASE_HP + mods.maxHpBonus,
          maxShield: COMBAT.PLAYER_BASE_SHIELD_CAP + mods.maxShieldBonus,
          unlockedAbilities: meta.unlockedAbilities,
          shards: meta.shards,
        });
        this.syncPlayerBuildStats();
        if (this.cheatModeEnabled) {
          this.applyCheatBuildToPlayer(false);
        }
        const anchor = this.lastHubTerminalItem;
        if (anchor) {
          this.player.setPosition(
            anchor.x + anchor.w + 6,
            anchor.y + anchor.h - this.player.getBounds().h,
          );
        }
      },
      () => {
        this.overlays.hide();
        this.phase = 'playing';
        this.input.clearState();
      },
      () => this.openCodex('hub_terminal'),
    );
  }

  private syncAudioAmbientForRoom(room: RoomInstance): void {
    const biome = room.biome ?? ACT_TO_BIOME[this.currentAct];
    this.audio.setBiome(biome);
    if (this.phase === 'title') {
      this.audio.setAmbientMode('silent');
      return;
    }
    if (room.isHub) {
      this.audio.setAmbientMode('hub');
    } else if (room.isBossRoom && !room.cleared) {
      this.audio.setAmbientMode('boss');
    } else {
      this.audio.setAmbientMode('combat');
    }
  }

  private openPauseMenu(): void {
    if (this.phase !== 'playing' || this.pendingDeath || this.pendingVictory) return;
    this.phase = 'paused';
    this.input.clearState();
    this.clearHitstopInputCarry();

    const snap = this.player.getSnapshot();
    this.audio.setChargeProgress(false, 0, snap.activeWeapon);
    this.audio.setTimeScale(1, false);
    this.bus.emit('audio:ui_click', { pitch: 0.96 });

    const relicCount = snap.relics.reduce((acc, item) => acc + item.stacks, 0);
    const wasInDungeonRun = this.inDungeonRun;
    const biome = this.currentRoom.biome ?? ACT_TO_BIOME[this.currentAct];
    const liveMods = this.build.getComputedModifiers(this.player.getHpRatio(), snap.shards);

    this.overlays.showPauseMenu(
      this.audio,
      {
        inDungeonRun: wasInDungeonRun,
        roomName: this.currentRoom.name,
        activeWeapon: snap.activeWeapon,
        relicCount,
        act: this.currentAct,
        biome,
        heatLevel: this.metaSave.getHeatLevel(),
        activeSynergies: this.build.getActiveSynergies(),
        activeWeaponMods: this.build.getActiveWeaponMods(),
        ownedRelics: this.build.getOwnedRelics(),
        chargeLevel: this.build.getChargeLevel(),
        shards: snap.shards,
        flaskCharges: snap.flaskCharges,
        flaskMaxCharges: snap.flaskMaxCharges,
        cheatModeEnabled: this.cheatModeEnabled,
        buildStats: {
          totalDamageMult: computeSoftCappedDamageMult(liveMods.damageMult - 1),
          critChance: liveMods.critChance,
          critDamageMult: liveMods.critDamageMult,
          attackSpeedMult: liveMods.attackSpeedMult,
          chargeSpeedMult: liveMods.chargeSpeedMult,
        },
      },
      {
        onResume: () => {
          this.overlays.hide();
          this.phase = 'playing';
          this.input.clearState();
          this.syncAudioAmbientForRoom(this.currentRoom);
        },
        onRestartRun: () => {
          this.overlays.hide();
          this.prepareHubSession(false);
          if (wasInDungeonRun) {
            this.beginDungeonExpedition();
          } else {
            this.syncAudioAmbientForRoom(this.currentRoom);
            this.bus.emit('world:room_enter', {
              roomId: this.currentRoom.id,
              roomName: this.currentRoom.name,
              roomType: this.currentRoom.type,
              subtitle: this.currentRoom.subtitle,
              biome: this.currentRoom.biome ?? 'wasteland',
              act: this.currentRoom.act ?? 1,
            });
          }
          this.phase = 'playing';
          this.input.clearState();
        },
        onReturnHub: () => {
          this.overlays.hide();
          this.prepareHubSession(true);
          this.phase = 'playing';
          this.input.clearState();
          this.syncAudioAmbientForRoom(this.currentRoom);
          this.bus.emit('ui:toast', {
            text: '已返回休眠舱中枢',
            color: PALETTE.NEON_CYAN,
            durationMs: 2200,
          });
        },
        onOpenKeybinds: () => this.openKeybindSettings('paused'),
        onOpenCodex: () => this.openCodex('paused'),
        onRequestToggleCheatMode: (desired) => this.requestToggleCheatMode(desired, 'paused'),
      },
      this.input,
    );
  }

  private resetDynamicRoomEvents(): void {
    this.trialActive = false;
    this.trialTimeLeft = 0;
    this.trialRoomId = '';
    this.trialObeliskItem = null;
    this.pendingCursedRewardRoomId = null;
    this.pendingCursedRewardPos = null;
  }

  /**
   * Initializes a fresh seeded Act I WorldGraph and places the player safely inside the Cryo-Pod Hub.
   */
  private prepareHubSession(announceRoom = true): void {
    const meta = this.metaSave.getData();
    this.build.resetForRun(meta);
    this.shopOffersByRoom.clear();
    this.shopRerollsByRoom.clear();
    this.forgeModsByRoom.clear();
    this.roomRewardRolled.clear();
    this.bossFlaskRefilledForAct.clear();
    this.lastSyncedChargeLevel = 1;
    this.v8SpecialProjectiles = [];
    this.pendingLv3DimCuts = [];
    this.resetDynamicRoomEvents();

    this.currentAct = 1;
    this.build.setCurrentAct(1);
    this.heatLevel = this.metaSave.getHeatLevel();
    this.enemies.setHeatLevel(this.heatLevel);
    this.world = this.mapGen.generateAct(1, undefined, meta.unlockedAbilities, true);
    this.inDungeonRun = false;
    this.runTaintedByCheat = this.cheatModeEnabled;
    this.runElapsedSec = 0;
    this.runShardsEarned = 0;
    this.runEnemiesKilled = 0;
    this.runRelicsCollected = 0;
    this.runBossDefeated = false;
    this.runBossesDefeated = 0;
    this.runRoomsExploredTotal = 0;
    this.runSynergiesTriggered = 0;
    this.runMaxDepth = 0;
    this.roomDamaged = false;
    this.flawlessRoomsCleared = 0;
    this.runResultFinalized = false;
    this.pendingVictory = false;
    this.pendingDeath = false;
    this.endDelayTimer = 0;
    this.timeScale.reset(false);
    this.chromatic.reset();
    this.hiDpiOverlay.clearWorldTexts();
    this.clearHitstopInputCarry();

    const mods = this.build.getComputedModifiers(1, meta.shards);
    this.player.resetForRun({
      maxHp: COMBAT.PLAYER_BASE_HP + mods.maxHpBonus,
      maxShield: COMBAT.PLAYER_BASE_SHIELD_CAP + mods.maxShieldBonus,
      unlockedAbilities: meta.unlockedAbilities,
      shards: meta.shards, // Display banked shards while in Hub
    });
    this.player.resetRoomCombatState();
    this.player.setCheatUndying(this.cheatModeEnabled);
    this.syncPlayerBuildStats();
    if (this.cheatModeEnabled) {
      this.applyCheatBuildToPlayer(false);
    }

    const hub = this.world.rooms.get(this.world.hubRoomId);
    if (!hub) {
      throw new Error('Generated world is missing hub room');
    }

    this.enterRoom(hub, hub.playerSpawn.x, hub.playerSpawn.y, announceRoom);
  }

  /**
   * Launches a 3-Act dungeon run from the Hub Warp Portal into Act I Wasteland Relay.
   */
  private beginDungeonExpedition(selectedHeat?: OverclockHeatLevel): void {
    if (selectedHeat !== undefined) {
      this.metaSave.setHeatLevel(selectedHeat);
    }

    const meta = this.metaSave.getData();
    const heatLevel = this.metaSave.getHeatLevel();
    const heatDef = OVERCLOCK_HEAT_DEFS[heatLevel];

    this.build.resetForRun(meta);
    this.shopOffersByRoom.clear();
    this.shopRerollsByRoom.clear();
    this.forgeModsByRoom.clear();
    this.roomRewardRolled.clear();
    this.bossFlaskRefilledForAct.clear();
    this.lastSyncedChargeLevel = 1;
    this.v8SpecialProjectiles = [];
    this.pendingLv3DimCuts = [];
    this.resetDynamicRoomEvents();

    this.currentAct = 1;
    this.build.setCurrentAct(1);
    this.heatLevel = heatLevel;
    this.runTaintedByCheat = this.cheatModeEnabled;
    const cheatActive = this.isCheatTainted();
    if (!cheatActive) {
      this.metaSave.recordActReached(1);
    }
    this.enemies.setHeatLevel(heatLevel);
    const runAbilities: AbilityId[] = cheatActive
      ? ['thruster_jump', 'phase_dash']
      : meta.unlockedAbilities;
    this.world = this.mapGen.generateAct(1, undefined, runAbilities, true);

    this.inDungeonRun = true;
    this.runElapsedSec = 0;
    this.runShardsEarned = 0;
    this.runEnemiesKilled = 0;
    this.runRelicsCollected = 0;
    this.runBossDefeated = false;
    this.runBossesDefeated = 0;
    this.runRoomsExploredTotal = 0;
    this.runSynergiesTriggered = 0;
    this.runMaxDepth = 0;
    this.roomDamaged = false;
    this.flawlessRoomsCleared = 0;
    this.runResultFinalized = false;
    this.pendingVictory = false;
    this.pendingDeath = false;
    this.endDelayTimer = 0;
    this.timeScale.reset(false);
    this.chromatic.reset();
    this.hiDpiOverlay.clearWorldTexts();
    this.clearHitstopInputCarry();

    const startShards = this.metaSave.getStartShards();
    const mods = this.build.getComputedModifiers(1, startShards);
    this.player.resetForRun({
      maxHp: COMBAT.PLAYER_BASE_HP + mods.maxHpBonus,
      maxShield: COMBAT.PLAYER_BASE_SHIELD_CAP + mods.maxShieldBonus,
      unlockedAbilities: meta.unlockedAbilities,
      shards: startShards,
    });
    this.player.resetRoomCombatState();
    this.player.setCheatUndying(cheatActive);
    this.syncPlayerBuildStats();
    if (cheatActive) {
      this.applyCheatBuildToPlayer(true);
    }

    const startRoom = this.world.rooms.get(this.world.startRoomId);
    if (!startRoom) return;

    this.enterRoom(startRoom, startRoom.playerSpawn.x, startRoom.playerSpawn.y, true);
    const act1Def = BIOME_DEFS.wasteland;
    const shardNote = startShards > 0 ? ` · 初始碎片 ◆${startShards}` : '';
    this.bus.emit('ui:toast', {
      text: `${act1Def.name} [HEAT ${heatLevel}] 启动！目标：${act1Def.bossName}${shardNote}`,
      color: heatDef.accentColor,
      durationMs: 3600,
    });
  }

  /**
   * Warps cleanly into Campaign Act II (Refinery) or Act III (Neural Spire), preserving full player build.
   */
  private advanceToAct(nextAct: ActNumber): void {
    // Accumulate current Act's explored dungeon rooms before replacing WorldGraph
    for (const r of this.world.rooms.values()) {
      if (r.visited && !r.isHub) {
        this.runRoomsExploredTotal += 1;
      }
    }

    const fromAct = this.currentAct;
    // v8.0 Cross-Act Portal fallback flask refill (+2 once per Act if Boss kill did not already grant it)
    let portalFlaskNote = '';
    if (!this.bossFlaskRefilledForAct.has(fromAct)) {
      this.bossFlaskRefilledForAct.add(fromAct);
      const added = this.player.refillFlask(FLASK_CONFIG.bossClearRefill, 'boss');
      if (added > 0) {
        portalFlaskNote = ` · 纳米血瓶 +${added}`;
      }
    }

    this.currentAct = nextAct;
    this.build.setCurrentAct(nextAct);
    const cheatActive = this.isCheatTainted();
    if (!cheatActive) {
      this.metaSave.recordActReached(nextAct);
    }
    this.shopOffersByRoom.clear();
    this.shopRerollsByRoom.clear();
    this.forgeModsByRoom.clear();
    this.roomRewardRolled.clear();
    this.v8SpecialProjectiles = [];
    this.pendingLv3DimCuts = [];
    this.resetDynamicRoomEvents();

    const biome = ACT_TO_BIOME[nextAct];
    const biomeDef = BIOME_DEFS[biome];
    this.enemies.setHeatLevel(this.heatLevel);
    this.world = this.mapGen.generateAct(
      nextAct,
      undefined,
      cheatActive ? ['thruster_jump', 'phase_dash'] : this.metaSave.getData().unlockedAbilities,
      false,
    );

    this.syncPlayerBuildStats();
    this.audio.setBiome(biome);
    this.bus.emit('world:stage_transition', {
      fromAct,
      toAct: nextAct,
      biome,
    });

    const startRoom = this.world.rooms.get(this.world.startRoomId);
    if (!startRoom) return;

    this.enterRoom(startRoom, startRoom.playerSpawn.x, startRoom.playerSpawn.y, true);
    this.bus.emit('ui:toast', {
      text: `深层跃迁完成${portalFlaskNote}！${biomeDef.subtitle} — ${biomeDef.name} · 终极目标：${biomeDef.bossName}`,
      color: biomeDef.accentColor,
      durationMs: 4000,
    });
  }

  private enterRoom(
    room: RoomInstance,
    spawnX: number,
    spawnY: number,
    emitBanner: boolean,
  ): void {
    this.currentRoom = room;
    room.visited = true;
    this.roomDamaged = false;
    this.player.resetRoomCombatState();
    if (room.depth > this.runMaxDepth) {
      this.runMaxDepth = room.depth;
    }

    // Clamp spawn cleanly inside safe interior bounds & away from any lockdownTiles / LockedDoor
    const safeSpawn = this.resolveSafePlayerSpawn(room, spawnX, spawnY);
    this.player.setPosition(safeSpawn.x, safeSpawn.y);
    this.player.consumePendingProjectiles(); // discard stale projectiles from previous room
    this.v8SpecialProjectiles = [];
    this.pendingLv3DimCuts = [];
    this.enemies.loadRoom(room);

    // v5.0 Auto-record encountered enemies in Holographic Codex
    for (const enemy of this.enemies.getEnemies()) {
      this.metaSave.recordEnemyEncounter(enemy.type);
    }

    this.particles.clear();
    this.hiDpiOverlay.clearWorldTexts();
    this.chromatic.reset();
    this.clearHitstopInputCarry();

    const center = this.player.getCenter();
    this.camera.snapTo(center.x, center.y, room);
    const camOffset = this.camera.getOffset();
    this.particles.update(0, camOffset.x, camOffset.y);
    this.audio.setListenerCenter(
      camOffset.x + LOGICAL_WIDTH * 0.5,
      camOffset.y + LOGICAL_HEIGHT * 0.5,
    );
    this.audio.setChargeProgress(false, 0, this.player.getSnapshot().activeWeapon);
    this.syncAudioAmbientForRoom(room);

    // v4.0 Combat Lockdown & Multi-Wave Lifecycle (cleared rooms never re-lock)
    const shouldLockdown =
      !room.cleared &&
      (room.type === 'combat' || room.type === 'elite' || room.isBossRoom) &&
      this.enemies.hasRemainingEnemies();
    if (shouldLockdown) {
      applyRoomLockdown(room, true);
      this.bus.emit('world:lockdown_start', {
        roomId: room.id,
        waveTotal: this.enemies.getWaveStatus().total,
      });
    } else {
      applyRoomLockdown(room, false);
    }

    this.doorCooldown = 0.35;
    this.roomFadeAlpha = 0.72;
    this.nearestInteractable = null;

    if (emitBanner) {
      this.bus.emit('world:room_enter', {
        roomId: room.id,
        roomName: room.name,
        roomType: room.type,
        subtitle: room.subtitle,
        biome: room.biome ?? ACT_TO_BIOME[this.currentAct],
        act: room.act ?? this.currentAct,
      });
    }

    if (room.isHub && this.phase === 'playing') {
      this.maybeShowV7EconomyWipeNotice();
    }
  }

  private maybeShowV7EconomyWipeNotice(): void {
    if (!this.currentRoom?.isHub || this.phase !== 'playing') return;
    if (!this.metaSave.consumeV7EconomyWipeNotice()) return;
    this.bus.emit('meta:v7_economy_wipe_notice', {
      message: V7_ECONOMY_WIPE_NOTICE,
    });
  }

  /**
   * Resolves a player spawn point strictly inside room interior bounds and clear of
   * every `room.lockdownTiles` anchor and `TileType.LockedDoor` tile.
   */
  private resolveSafePlayerSpawn(
    room: RoomInstance,
    rawX: number,
    rawY: number,
  ): { x: number; y: number } {
    const pb = this.player.getBounds();
    const minX = TILE_SIZE + 4;
    const maxX = Math.max(minX, room.width - TILE_SIZE - pb.w - 4);
    const minY = TILE_SIZE;
    const maxY = Math.max(minY, room.height - TILE_SIZE - pb.h);

    let x = Math.max(minX, Math.min(maxX, rawX));
    let y = Math.max(minY, Math.min(maxY, rawY));

    const lockdownAnchors = room.lockdownTiles ?? [];
    for (const anchor of lockdownAnchors) {
      const tileRect: AABB = {
        x: anchor.col * TILE_SIZE,
        y: anchor.row * TILE_SIZE,
        w: TILE_SIZE,
        h: TILE_SIZE,
      };
      if (aabbOverlap({ x, y, w: pb.w, h: pb.h }, tileRect)) {
        if (anchor.side === 'left') {
          x = Math.max(x, (anchor.col + 1) * TILE_SIZE + 6);
        } else if (anchor.side === 'right') {
          x = Math.min(x, anchor.col * TILE_SIZE - pb.w - 6);
        } else if (anchor.side === 'top') {
          y = Math.max(y, (anchor.row + 1) * TILE_SIZE + 4);
        } else if (anchor.side === 'bottom') {
          y = Math.min(y, anchor.row * TILE_SIZE - pb.h - 2);
        }
      }
    }

    x = Math.max(minX, Math.min(maxX, x));
    y = Math.max(minY, Math.min(maxY, y));

    const overlapsLockedOrSolid = (px: number, py: number): boolean => {
      const minCol = worldToTile(px + 0.5);
      const maxCol = worldToTile(px + pb.w - 0.5);
      const minRow = worldToTile(py + 0.5);
      const maxRow = worldToTile(py + pb.h - 0.5);
      for (let r = minRow; r <= maxRow; r++) {
        for (let c = minCol; c <= maxCol; c++) {
          const tile = getTileAt(room, c, r);
          if (tile === TileType.LockedDoor || isSolidTile(tile)) {
            return true;
          }
          if (lockdownAnchors.some((a) => a.col === c && a.row === r)) {
            return true;
          }
        }
      }
      return false;
    };

    if (overlapsLockedOrSolid(x, y)) {
      const fallbackX = Math.max(minX, Math.min(maxX, room.playerSpawn.x));
      const fallbackY = Math.max(minY, Math.min(maxY, room.playerSpawn.y));
      if (!overlapsLockedOrSolid(fallbackX, fallbackY)) {
        return { x: fallbackX, y: fallbackY };
      }
    }

    return { x, y };
  }

  /**
   * Resolves a clean floor-snapped top-left coordinate for spawning any dynamic interactable.
   */
  private resolveFloorSnappedPos(
    room: RoomInstance,
    worldX: number,
    worldY: number,
    w: number,
    h: number,
  ): Vec2 {
    const minCol = 1;
    const maxCol = Math.max(1, room.cols - 2);
    const originCol = Math.max(minCol, Math.min(maxCol, worldToTile(worldX)));
    const startRow = Math.max(1, Math.min(room.rows - 2, worldToTile(worldY)));

    const isClearAbove = (c: number, floorRow: number): boolean => {
      if (floorRow <= 1 || floorRow >= room.rows) return false;
      const above = getTileAt(room, c, floorRow - 1);
      return (
        !isSolidTile(above) &&
        above !== TileType.HazardSpike &&
        above !== TileType.LaserGate
      );
    };

    const findFloorRowInCol = (c: number, fromRow: number): number | null => {
      for (let r = fromRow; r < room.rows; r++) {
        const tile = getTileAt(room, c, r);
        if (tile === TileType.HazardSpike || tile === TileType.LaserGate) {
          return null;
        }
        if (isSolidTile(tile) || tile === TileType.OneWay) {
          if (isClearAbove(c, r)) {
            return r;
          }
          return null;
        }
      }
      return null;
    };

    let chosenCol: number | null = null;
    let chosenFloorRow: number | null = null;

    const maxOffset = Math.max(originCol - minCol, maxCol - originCol);
    for (let offset = 0; offset <= maxOffset; offset++) {
      const candidates =
        offset === 0 ? [originCol] : [originCol - offset, originCol + offset];
      for (const c of candidates) {
        if (c < minCol || c > maxCol) continue;
        const row =
          findFloorRowInCol(c, startRow) ?? findFloorRowInCol(c, 1);
        if (row !== null) {
          chosenCol = c;
          chosenFloorRow = row;
          break;
        }
      }
      if (chosenCol !== null) break;
    }

    if (chosenCol !== null && chosenFloorRow !== null) {
      return {
        x: Math.max(
          TILE_SIZE + 2,
          Math.min(
            room.width - TILE_SIZE - w - 2,
            chosenCol * TILE_SIZE + Math.round((TILE_SIZE - w) * 0.5),
          ),
        ),
        y: chosenFloorRow * TILE_SIZE - h,
      };
    }

    const pb = this.player.getBounds();
    return {
      x: Math.max(
        TILE_SIZE + 2,
        Math.min(room.width - TILE_SIZE - w - 2, pb.x + (pb.w - w) * 0.5),
      ),
      y: Math.max(
        TILE_SIZE,
        Math.min(room.height - TILE_SIZE - h, pb.y + pb.h - h),
      ),
    };
  }

  /**
   * Weighted random selection across the 4 Neon-Abyss room-clear chest tiers.
   */
  private pickWeightedChestTier(weights: Record<ChestTier, number>): ChestTier {
    const ordered: ChestTier[] = ['supply', 'standard', 'golden', 'epic'];
    let total = 0;
    for (const tier of ordered) {
      total += Math.max(0, weights[tier] ?? 0);
    }
    if (total <= 0) return 'standard';
    let roll = Math.random() * total;
    for (const tier of ordered) {
      const w = Math.max(0, weights[tier] ?? 0);
      if (w <= 0) continue;
      roll -= w;
      if (roll <= 0) return tier;
    }
    return 'standard';
  }

  /**
   * Spawns the 3 post-boss Act I / Act II interactables inside the cleared Boss Arena:
   *  - Center-left: Post-boss Nano Heal Pod (+55 HP)
   *  - Center-right: Deep Stage Warp Portal to Act II / Act III
   *  - Center (safe floor avoiding portal & heal pod): Guaranteed Tier IV Epic Core Drop-Pod Chest
   */
  private spawnPostBossRewards(
    room: RoomInstance,
    nextAct: ActNumber,
    flawless = false,
  ): void {
    const centerX = Math.round(room.width * 0.5);
    const probeY = room.height - TILE_SIZE * 2;

    // 1. Center-left: Nano Heal Pod
    const healPos = this.resolveFloorSnappedPos(room, centerX - 96, probeY, 26, 38);
    room.interactables.push({
      id: `${room.id}_boss_heal_${++this.dynamicInteractableSeq}`,
      type: 'heal_pod',
      x: healPos.x,
      y: healPos.y,
      w: 26,
      h: 38,
      used: false,
      label: '战后纳米补给舱',
      promptKey: 'E',
      healAmount: 55,
    });

    // 2. Center-right: Stage Warp Portal (pushed BEFORE chest lookup so chest avoids overlapping portal)
    const portalLabel =
      nextAct === 2
        ? '深层跃迁传送门 → Act II 生化酸液精炼厂'
        : '深层跃迁传送门 → Act III 天穹神经主脑塔';
    const portalPos = this.resolveFloorSnappedPos(room, centerX + 96, probeY, 40, 56);
    room.interactables.push({
      id: `${room.id}_stage_portal_${++this.dynamicInteractableSeq}`,
      type: 'stage_portal',
      x: portalPos.x,
      y: portalPos.y,
      w: 40,
      h: 56,
      used: false,
      label: portalLabel,
      promptKey: 'E',
      targetAct: nextAct,
    });

    // 3. Center safe floor: Guaranteed Tier IV Epic Overclock Core Chest
    const epicPos = findSafeRoomCenterFloor(room);
    const epicChest = createDropChestInteractable(room, 'epic', epicPos);
    room.interactables.push(epicChest);

    room.hasTreasure = true;
    this.bus.emit('world:chest_spawn', {
      x: epicPos.x + epicChest.w * 0.5,
      y: epicPos.y + epicChest.h * 0.5,
      tier: 'epic',
      flawless,
    });
    this.bus.emit('combat:shockwave', {
      x: portalPos.x + 20,
      y: portalPos.y + 28,
      radius: 72,
      color: BIOME_DEFS[ACT_TO_BIOME[nextAct]].accentColor,
    });
  }

  private syncPlayerBuildStats(): void {
    const mods = this.build.getComputedModifiers(
      this.player.getHpRatio(),
      this.player.getSnapshot().shards,
    );
    this.player.setStatsFromBuild(
      COMBAT.PLAYER_BASE_HP + mods.maxHpBonus,
      COMBAT.PLAYER_BASE_SHIELD_CAP + mods.maxShieldBonus,
      this.build.getWeaponLevels(),
      this.build.getOwnedRelicSummary(),
      mods.healEfficiencyMult,
    );
    const chargeLevel = this.build.getChargeLevel();
    this.player.setChargeLevel(chargeLevel);
    if (chargeLevel > this.lastSyncedChargeLevel) {
      const prevLevel = this.lastSyncedChargeLevel;
      this.lastSyncedChargeLevel = chargeLevel;
      const pCenter = this.player.getCenter();
      const tierCfg = CHARGE_LEVEL_CONFIG[chargeLevel];
      this.bus.emit('player:charge_evolution', {
        prevLevel,
        newLevel: chargeLevel,
        x: pCenter.x,
        y: pCenter.y,
      });
      this.bus.emit('combat:shockwave', {
        x: pCenter.x,
        y: pCenter.y,
        radius: 68,
        color: tierCfg.accentColor,
      });
      this.bus.emit('ui:toast', {
        text: `✦ 蓄力奥义升阶！【Lv.${chargeLevel} · ${tierCfg.name}】— ${tierCfg.shortEffect}`,
        color: tierCfg.accentColor,
        durationMs: 3600,
      });
    } else {
      this.lastSyncedChargeLevel = chargeLevel;
    }
  }

  private finalizeRunAndShowEndScreen(victory: boolean): void {
    if (this.runResultFinalized) return;
    this.runResultFinalized = true;

    // v6.0 Separated End-of-Run Heat Settlement + v1.0.0 Cheat Mode Zero-Meta Isolation:
    const cheatUsed = this.isCheatTainted();
    const heatLevel = this.heatLevel;
    const heatDef = OVERCLOCK_HEAT_DEFS[heatLevel];
    const heatMult = heatDef.shardRewardMult;
    const rawInRunShards = Math.max(0, Math.round(this.runShardsEarned));
    const inRunShardsEarned = cheatUsed ? 0 : rawInRunShards;
    const heatBonusShards = cheatUsed
      ? 0
      : Math.round(inRunShardsEarned * Math.max(0, heatMult - 1));
    const totalSettlementShards = cheatUsed ? 0 : inRunShardsEarned + heatBonusShards;

    if (!cheatUsed && totalSettlementShards > 0) {
      this.metaSave.addShards(totalSettlementShards);
    }

    let currentActRooms = 0;
    for (const r of this.world.rooms.values()) {
      if (r.visited && !r.isHub) currentActRooms += 1;
    }
    const roomsExplored = this.runRoomsExploredTotal + currentActRooms;

    const summary: RunSummary = {
      victory,
      roomsExplored,
      enemiesKilled: this.runEnemiesKilled,
      shardsEarned: totalSettlementShards,
      inRunShardsEarned,
      heatBonusShards,
      totalSettlementShards,
      flawlessRoomsCleared: this.flawlessRoomsCleared,
      bossDefeated: this.runBossDefeated,
      durationSec: this.runElapsedSec,
      relicsCollected: this.runRelicsCollected,
      actReached: this.currentAct,
      bossesDefeated: this.runBossesDefeated,
      heatLevel,
      heatShardMult: heatMult,
      synergiesTriggered: this.runSynergiesTriggered,
      weaponModsCount: this.build.getActiveWeaponMods().length,
      cheatUsed,
    };

    if (!cheatUsed) {
      this.metaSave.recordRunResult(summary, this.runMaxDepth);
    }
    this.phase = victory ? 'victory' : 'dead';
    this.input.clearState();
    this.audio.setChargeProgress(false, 0, this.player.getSnapshot().activeWeapon);
    this.audio.setTimeScale(1, false);
    this.audio.setAmbientMode('hub');

    this.overlays.showEndScreen(
      summary,
      () => {
        this.overlays.hide();
        this.prepareHubSession(true);
        this.phase = 'playing';
        this.input.clearState();
        this.bus.emit('ui:toast', {
          text: `已回到休眠舱！保留碎片 ◆${this.metaSave.getData().shards} 与所有永久符文`,
          color: PALETTE.NEON_AMBER,
          durationMs: 3200,
        });
      },
      { chargeLevel: this.build.getChargeLevel() },
    );
  }

  // ==========================================================================
  // MAIN LOOP (FIXED TIMESTEP 1/60s + DECOUPLED RENDER)
  // ==========================================================================

  private readonly loop = (timestamp: number): void => {
    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const frameDt = Math.max(0, Math.min(rawDt, MAX_FRAME_DT));
    this.lastFrameDt = frameDt;

    // Track smoothed FPS
    this.fpsFrameCount += 1;
    this.fpsAccum += frameDt;
    if (this.fpsAccum >= 0.4) {
      this.fps = Math.round(this.fpsFrameCount / this.fpsAccum);
      this.fpsFrameCount = 0;
      this.fpsAccum = 0;
    }

    this.handleDebugHotkeys();
    this.audio.setPaused(
      this.phase === 'paused' ||
        this.phase === 'settings' ||
        this.phase === 'keybinds' ||
        this.phase === 'codex',
    );

    if (this.phase === 'playing') {
      this.accumulator += frameDt;
      while (this.accumulator >= FIXED_DT) {
        this.fixedUpdate(FIXED_DT);
        this.accumulator -= FIXED_DT;
      }
    } else {
      // Poll Gamepad UI navigation for Title, Relic Choice, Hub Terminal, Shop, Pause & End overlays
      const nav = this.input.pollUINav();
      this.overlays.handleNavInput(nav);

      // Keep ambient animations gentle while on title/modals
      this.elapsedTime += frameDt;
      this.uiTime += frameDt;
      this.chromatic.update(frameDt);
      this.hiDpiOverlay.update(frameDt);
      const cam = this.camera.getOffset();
      this.particles.update(frameDt * 0.4, cam.x, cam.y);
      this.accumulator = 0;
    }

    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private clearHitstopInputCarry(): void {
    this.hitstopInputCarry.downPressed = false;
    this.hitstopInputCarry.jumpPressed = false;
    this.hitstopInputCarry.jumpReleased = false;
    this.hitstopInputCarry.attackPressed = false;
    this.hitstopInputCarry.attackReleased = false;
    this.hitstopInputCarry.dashPressed = false;
    this.hitstopInputCarry.swapWeaponPressed = false;
    this.hitstopInputCarry.useFlaskPressed = false;
    this.hitstopInputCarry.interactPressed = false;
    this.hitstopInputCarry.pausePressed = false;
  }

  private fixedUpdate(realDt: number): void {
    this.uiTime += realDt;

    if (this.inDungeonRun && !this.pendingVictory && !this.pendingDeath) {
      this.runElapsedSec += realDt;
    }

    if (this.doorCooldown > 0) {
      this.doorCooldown = Math.max(0, this.doorCooldown - realDt);
    }
    if (this.roomFadeAlpha > 0) {
      this.roomFadeAlpha = Math.max(0, this.roomFadeAlpha - realDt * 4.5);
    }

    this.hiDpiOverlay.update(realDt);
    this.chromatic.update(realDt);

    // Consume input every fixed step (including during hitstop/slow-mo so F5, ESC and edge taps stay crisp)
    const stepInput = this.trailerHook?.overrideInput?.(realDt) ?? this.input.consumeStep();

    if (!this.trailerHook && stepInput.pausePressed && !this.pendingDeath && !this.pendingVictory) {
      this.openPauseMenu();
      return;
    }

    if (import.meta.env.DEV && stepInput.slowMoTogglePressed) {
      const enabled = this.timeScale.toggleDevSlowMo();
      this.bus.emit('ui:toast', {
        text: enabled ? 'SLOW-MO 0.25x [F5]' : 'NORMAL SPEED [F5]',
        color: enabled ? PALETTE.NEON_CYAN : PALETTE.TEXT_DIM,
        durationMs: 1600,
      });
    }

    // Advance hitstop & dramatic/dev time dilation at real 60Hz cadence (silky 60fps 0.25x slow-mo)
    const step = this.timeScale.update(realDt);
    const simDt = step.simDt;
    this.audio.setTimeScale(step.timeScale, step.inSlowMo);

    if (!step.inHitstop) {
      this.elapsedTime += simDt;
    }

    // Handle post-death or post-boss celebration delay before showing End Overlay
    if (this.pendingDeath || this.pendingVictory) {
      this.clearHitstopInputCarry();
      this.audio.setChargeProgress(false, 0, this.player.getSnapshot().activeWeapon);
      this.endDelayTimer -= realDt;
      const center = this.player.getCenter();
      this.camera.update(
        realDt,
        center.x,
        center.y,
        this.player.getSnapshot().facing,
        this.currentRoom,
      );
      const endCam = this.camera.getOffset();
      this.audio.setListenerCenter(
        endCam.x + LOGICAL_WIDTH * 0.5,
        endCam.y + LOGICAL_HEIGHT * 0.5,
      );
      if (!step.inHitstop) {
        const fxDt = step.inSlowMo ? simDt : realDt * 0.65;
        for (const inter of this.currentRoom.interactables) {
          if (inter.dropAnimTimer !== undefined && inter.dropAnimTimer > 0) {
            inter.dropAnimTimer = Math.max(0, inter.dropAnimTimer - fxDt);
          }
        }
        this.particles.update(fxDt, endCam.x, endCam.y);
      }
      if (this.endDelayTimer <= 0 && !this.trailerHook?.suppressEndScreen) {
        this.finalizeRunAndShowEndScreen(this.pendingVictory);
      }
      return;
    }

    // Hit-stop freezes entity motion & combat frames while camera shake stays responsive
    if (step.inHitstop) {
      if (stepInput.downPressed) this.hitstopInputCarry.downPressed = true;
      if (stepInput.jumpPressed) this.hitstopInputCarry.jumpPressed = true;
      if (stepInput.jumpReleased) this.hitstopInputCarry.jumpReleased = true;
      if (stepInput.attackPressed) this.hitstopInputCarry.attackPressed = true;
      if (stepInput.attackReleased) this.hitstopInputCarry.attackReleased = true;
      if (stepInput.dashPressed) this.hitstopInputCarry.dashPressed = true;
      if (stepInput.swapWeaponPressed) this.hitstopInputCarry.swapWeaponPressed = true;
      if (stepInput.useFlaskPressed) this.hitstopInputCarry.useFlaskPressed = true;
      if (stepInput.interactPressed) this.hitstopInputCarry.interactPressed = true;
      if (stepInput.pausePressed) this.hitstopInputCarry.pausePressed = true;

      const center = this.player.getCenter();
      this.camera.update(
        realDt,
        center.x,
        center.y,
        this.player.getSnapshot().facing,
        this.currentRoom,
      );
      const hitCam = this.camera.getOffset();
      this.audio.setListenerCenter(
        hitCam.x + LOGICAL_WIDTH * 0.5,
        hitCam.y + LOGICAL_HEIGHT * 0.5,
      );
      return;
    }

    // Merge any edge taps buffered during hitstop so 40ms/80ms freeze frames never drop inputs
    if (this.hitstopInputCarry.downPressed) stepInput.downPressed = true;
    if (this.hitstopInputCarry.jumpPressed) stepInput.jumpPressed = true;
    if (this.hitstopInputCarry.jumpReleased) stepInput.jumpReleased = true;
    if (this.hitstopInputCarry.attackPressed) stepInput.attackPressed = true;
    if (this.hitstopInputCarry.attackReleased) stepInput.attackReleased = true;
    if (this.hitstopInputCarry.dashPressed) stepInput.dashPressed = true;
    if (this.hitstopInputCarry.swapWeaponPressed) stepInput.swapWeaponPressed = true;
    if (this.hitstopInputCarry.useFlaskPressed) stepInput.useFlaskPressed = true;
    if (this.hitstopInputCarry.interactPressed) stepInput.interactPressed = true;
    if (this.hitstopInputCarry.pausePressed) stepInput.pausePressed = true;
    this.clearHitstopInputCarry();

    if (stepInput.pausePressed) {
      this.openPauseMenu();
      return;
    }

    const modifiers = this.build.getComputedModifiers(
      this.player.getHpRatio(),
      this.player.getSnapshot().shards,
    );
    const weaponDefs = this.build.getWeaponDefs();
    const activeWeaponMods = this.build.getOwnedWeaponModIds();

    // 0. Update v5.0 Crumble Floors, v6.0 Drop-Pod Chest Animations & Trial Obelisk countdown
    updateRoomCrumbleTiles(this.currentRoom, simDt, this.bus);
    for (const inter of this.currentRoom.interactables) {
      if (inter.dropAnimTimer !== undefined && inter.dropAnimTimer > 0) {
        inter.dropAnimTimer = Math.max(0, inter.dropAnimTimer - simDt);
      }
    }
    if (this.trialActive) {
      this.trialTimeLeft = Math.max(0, this.trialTimeLeft - simDt);
      if (this.trialTimeLeft <= 0) {
        this.trialActive = false;
        if (this.trialObeliskItem) {
          this.trialObeliskItem.trialActive = false;
          this.trialObeliskItem.used = true;
        }
        const timedOutRoomId = this.trialRoomId;
        this.trialObeliskItem = null;
        this.trialRoomId = '';
        this.bus.emit('world:trial_complete', {
          roomId: timedOutRoomId,
          success: false,
        });
        this.bus.emit('ui:toast', {
          text: '血战试炼倒计时耗尽！清空剩余敌机以解除门闸封锁',
          color: PALETTE.NEON_MAGENTA,
          durationMs: 3200,
        });
      }
    }

    // 0.5 Sync combat state for Phase Barrier out-of-combat decay & defensive graze gating
    const inCombatBefore =
      !this.currentRoom.isHub &&
      !this.currentRoom.cleared &&
      this.enemies.hasRemainingEnemies();
    this.player.setCombatState(inCombatBefore);

    // 1. Update player movement, abilities, spring squash, Verlet scarf, and weapon state machine
    this.player.update({
      input: stepInput,
      room: this.currentRoom,
      modifiers,
      weaponDefs,
      dt: simDt,
      activeWeaponMods,
    });

    // Safety guard: clamp player strictly inside playable room box
    this.clampPlayerInsideRoom();

    // v6.0 Phase Barrier defensive graze trigger during active combat phase-dash
    if (inCombatBefore && this.player.isPhasing() && modifiers.dashShieldGain > 0) {
      const grazeSrc = this.enemies.checkPlayerPhaseBarrierGraze(this.player.getBounds());
      if (grazeSrc) {
        this.player.tryTriggerPhaseBarrier(grazeSrc, modifiers);
      }
    }

    // 2. Drain projectiles spawned by player (route ion_trail to EnemyManager native burn ticks; keep orbital_pillar in Game.ts so solid ceilings never swallow it)
    const spawnedProjectiles = this.player.consumePendingProjectiles();
    for (const proj of spawnedProjectiles) {
      if (proj.kind === 'orbital_pillar') {
        this.v8SpecialProjectiles.push(proj);
      } else {
        this.enemies.addProjectile(proj);
      }
    }

    // 3. Apply player's active melee hitbox to breakable geometry & enemies (with v6.0 room LOS validation)
    const activeHitbox = this.player.getActiveHitbox();
    if (activeHitbox) {
      if (
        !activeHitbox.hitConfirmed &&
        this.hitboxTouchesCrackedWall(activeHitbox.rect, this.currentRoom)
      ) {
        this.player.registerMeleeHit({ isDestructible: true });
      }
      const prevHitIds = new Set(activeHitbox.hitEntityIds);
      const prevDeflectCount = activeHitbox.deflectCount ?? 0;

      this.enemies.applyPlayerAttack(
        activeHitbox,
        this.player,
        modifiers,
        activeWeaponMods,
        this.currentRoom,
      );

      // v8.0 8-Way Dash-Slash downward / diag-down air bounce on enemy hit or bullet parry
      if (
        activeHitbox.dashDirY !== undefined &&
        activeHitbox.dashDirY > 0.25 &&
        !activeHitbox.dashBounceTriggered
      ) {
        if (activeHitbox.hitEntityIds.size > prevHitIds.size) {
          activeHitbox.dashBounceTriggered = true;
          this.player.triggerDashSlashBounce('enemy');
        } else if ((activeHitbox.deflectCount ?? 0) > prevDeflectCount) {
          activeHitbox.dashBounceTriggered = true;
          this.player.triggerDashSlashBounce('bullet');
        }
      }

      // v8.0 / v1.1 Charge Evolution Lv.3 Blade Cleave Delayed Crimson Dimensional Slash (~0.16s)
      // When triggersDimensionalCut is true, EnemyDamageSystem already schedules the single 24% dimCut
      // (avoiding duplicate dimCut procs / double-dipping).
      if (
        activeHitbox.slashStyle === 'blade_charge_cleave_lv3' &&
        !activeHitbox.triggersDimensionalCut &&
        activeHitbox.hitEntityIds.size > prevHitIds.size
      ) {
        const enemySnaps = this.enemies.getEnemies();
        const lv3Ratio = CHARGE_LEVEL_CONFIG[3].cleaveDimCutDamageRatio;
        const preScale = computeSoftCappedDamageMult(
          (modifiers.damageMult - 1) + modifiers.chargeDamageBonus,
        );
        const bonusDamage = Math.max(
          5,
          Math.round(activeHitbox.damage * preScale * lv3Ratio),
        );
        for (const hitId of activeHitbox.hitEntityIds) {
          if (prevHitIds.has(hitId)) continue;
          const target = enemySnaps.find((e) => e.id === hitId && !e.dead);
          if (!target) continue;
          this.pendingLv3DimCuts.push({
            enemyId: target.id,
            timer: 0.16,
            damage: bonusDamage,
            facing: activeHitbox.facing,
            x: target.x + target.w * 0.5,
            y: target.y + target.h * 0.5,
          });
        }
      }
    }

    // 3.5 Update v8.0 Special Projectiles (Lv.3 orbital_pillar lightning strikes) & Lv.3 Delayed Dimensional Cuts
    this.updateV8SpecialProjectiles(simDt, modifiers, activeWeaponMods);
    this.updatePendingLv3DimCuts(simDt, modifiers, activeWeaponMods);

    // 4. Update room enemies, Boss AI, projectiles & laser beams
    this.enemies.update(simDt, this.currentRoom, this.player, modifiers, activeWeaponMods);

    // Re-sync combat state & check post-enemy-update graze (e.g. newly activated attack hitbox/projectile)
    const inCombat =
      !this.currentRoom.isHub &&
      !this.currentRoom.cleared &&
      this.enemies.hasRemainingEnemies();
    this.player.setCombatState(inCombat);
    if (inCombat && this.player.isPhasing() && modifiers.dashShieldGain > 0) {
      const grazeSrc = this.enemies.checkPlayerPhaseBarrierGraze(this.player.getBounds());
      if (grazeSrc) {
        this.player.tryTriggerPhaseBarrier(grazeSrc, modifiers);
      }
    }

    // 5. Detect closest interactable & handle [E] interaction
    this.nearestInteractable = this.findNearestInteractable();
    if (stepInput.interactPressed && this.nearestInteractable) {
      this.audio.setChargeProgress(false, 0, this.player.getSnapshot().activeWeapon);
      this.triggerInteractable(this.nearestInteractable);
      if (this.phase !== 'playing') return;
    }

    // 6. Check room doorway transitions
    if (this.doorCooldown <= 0) {
      this.checkDoorTransitions();
    }

    // 7. Update camera (realDt for crisp shake & smooth tracking), audio listener/charge sync & pooled VFX (simDt for 60fps slow-mo)
    const center = this.player.getCenter();
    const snap = this.player.getSnapshot();
    this.camera.update(realDt, center.x, center.y, snap.facing, this.currentRoom);
    const camOffset = this.camera.getOffset();
    this.audio.setListenerCenter(
      camOffset.x + LOGICAL_WIDTH * 0.5,
      camOffset.y + LOGICAL_HEIGHT * 0.5,
    );
    this.audio.setChargeProgress(
      Boolean(snap.isCharging),
      snap.chargeRatio ?? 0,
      snap.chargeWeapon ?? snap.activeWeapon,
    );
    this.audio.setCombatIntensity(
      inCombat || Boolean(this.currentRoom.lockdownActive),
      snap.comboRank ?? '',
    );
    this.particles.setComboRank(snap.comboRank ?? '');
    this.particles.update(simDt, camOffset.x, camOffset.y);
  }

  private updateV8SpecialProjectiles(
    dt: number,
    modifiers: ComputedBuildModifiers,
    activeWeaponMods: ReadonlySet<WeaponModId>,
  ): void {
    if (this.v8SpecialProjectiles.length === 0) return;

    for (let i = this.v8SpecialProjectiles.length - 1; i >= 0; i -= 1) {
      const proj = this.v8SpecialProjectiles[i];

      if (proj.delayTimer !== undefined && proj.delayTimer > 0) {
        proj.delayTimer = Math.max(0, proj.delayTimer - dt);
        continue;
      }

      proj.life -= dt;
      if (proj.life <= 0) {
        this.v8SpecialProjectiles.splice(i, 1);
        continue;
      }

      if (proj.kind === 'orbital_pillar') {
        if (!this.eruptedOrbitalPillars.has(proj)) {
          this.eruptedOrbitalPillars.add(proj);
          const cx = proj.x + proj.w * 0.5;
          const baseY = proj.y + proj.h;
          if (proj.breaksCrackedWall) {
            breakCrackedWallsInRect(this.currentRoom, proj, this.bus);
          }
          this.bus.emit('combat:shockwave', {
            x: cx,
            y: baseY - 2,
            radius: 56,
            color: proj.color || PALETTE.SPIRE_CRIMSON,
          });
          this.bus.emit('camera:shake', {
            intensity: 4.6,
            durationMs: 140,
            dirY: 1,
          });
        }

        const dir: Direction = proj.facing ?? 1;
        const synthBox: AttackHitbox = {
          id: `v8_orbital_${++this.syntheticHitboxSeq}`,
          source: 'player',
          rect: { x: proj.x, y: proj.y, w: proj.w, h: proj.h },
          damage: proj.damage,
          knockback: { x: dir * 110, y: -280 },
          hitstopMs: 42,
          shakeIntensity: 5.2,
          facing: dir,
          weaponId: 'rail_hammer',
          comboStep: 1,
          isCrit: false,
          isFinisher: false,
          breaksShield: true,
          breaksCrackedWall: true,
          isHeavy: true,
          isDashSlash: false,
          isAirSlash: false,
          canDeflect: false,
          isChargeAttack: true,
          chargeLevel: 3,
          isSecondaryProc: true,
          staggerPower: proj.staggerPower ?? 38,
          poiseDamage: proj.poiseDamage ?? 85,
          hitEntityIds: proj.hitIds,
        };
        this.enemies.applyPlayerAttack(synthBox, this.player, modifiers, activeWeaponMods);
      }
    }
  }

  private updatePendingLv3DimCuts(
    dt: number,
    modifiers: ComputedBuildModifiers,
    activeWeaponMods: ReadonlySet<WeaponModId>,
  ): void {
    if (this.pendingLv3DimCuts.length === 0) return;

    for (let i = this.pendingLv3DimCuts.length - 1; i >= 0; i -= 1) {
      const cut = this.pendingLv3DimCuts[i];
      cut.timer -= dt;
      if (cut.timer > 0) continue;

      this.pendingLv3DimCuts.splice(i, 1);

      const enemies = this.enemies.getEnemies();
      const target = enemies.find((e) => e.id === cut.enemyId && !e.dead);
      if (!target) continue;

      const cx = target.x + target.w * 0.5;
      const cy = target.y + target.h * 0.5;
      this.bus.emit('vfx:dimensional_cut', {
        x: cx,
        y: cy,
        facing: cut.facing,
        color: PALETTE.SPIRE_CRIMSON,
        count: 4,
      });
      this.bus.emit('camera:shake', {
        intensity: 3.4,
        durationMs: 95,
        dirX: cut.facing,
      });

      // Target strictly this marked enemy by pre-excluding all other active enemy IDs
      const excludedIds = new Set<string>();
      for (const other of enemies) {
        if (other.id !== target.id) {
          excludedIds.add(other.id);
        }
      }
      const synthBox: AttackHitbox = {
        id: `v8_dimcut_${++this.syntheticHitboxSeq}`,
        source: 'player',
        rect: { x: target.x - 4, y: target.y - 4, w: target.w + 8, h: target.h + 8 },
        damage: cut.damage,
        knockback: { x: cut.facing * 85, y: -55 },
        hitstopMs: 36,
        shakeIntensity: 3.2,
        facing: cut.facing,
        weaponId: 'neon_blade',
        comboStep: 0,
        isCrit: false,
        isFinisher: false,
        breaksShield: false,
        breaksCrackedWall: false,
        isHeavy: false,
        isDashSlash: false,
        isAirSlash: false,
        canDeflect: false,
        isChargeAttack: true,
        chargeLevel: 3,
        isSecondaryProc: true,
        triggersDimensionalCut: false,
        poiseDamage: 24,
        hitEntityIds: excludedIds,
      };
      this.enemies.applyPlayerAttack(synthBox, this.player, modifiers, activeWeaponMods);
    }
  }

  private hitboxTouchesCrackedWall(rect: AABB, room: RoomInstance): boolean {
    const minCol = Math.max(0, worldToTile(rect.x - 4));
    const maxCol = Math.min(room.cols - 1, worldToTile(rect.x + rect.w + 4));
    const minRow = Math.max(0, worldToTile(rect.y - 4));
    const maxRow = Math.min(room.rows - 1, worldToTile(rect.y + rect.h + 4));
    for (let row = minRow; row <= maxRow; row += 1) {
      for (let col = minCol; col <= maxCol; col += 1) {
        if (getTileAt(room, col, row) === TileType.CrackedWall) {
          return true;
        }
      }
    }
    return false;
  }

  private clampPlayerInsideRoom(): void {
    const b = this.player.getBounds();
    const maxX = this.currentRoom.width - b.w;
    const maxY = this.currentRoom.height - b.h;
    if (b.x < -8 || b.x > maxX + 8 || b.y < -8 || b.y > maxY + 8) {
      const safeX = Math.max(TILE_SIZE, Math.min(this.currentRoom.width - TILE_SIZE - b.w, b.x));
      const safeY = Math.max(TILE_SIZE, Math.min(this.currentRoom.height - TILE_SIZE - b.h, b.y));
      this.player.setPosition(safeX, safeY);
    }
  }

  // ==========================================================================
  // DOORS & INTERACTABLES
  // ==========================================================================

  private checkDoorTransitions(): void {
    const playerBounds = this.player.getBounds();

    for (const door of this.currentRoom.doors) {
      if (door.locked) continue;
      if (!aabbOverlap(playerBounds, door.rect)) continue;

      const targetRoom = this.world.rooms.get(door.targetRoomId);
      if (!targetRoom) continue;

      // Find the matching entry door in the target room
      const arrivalDoor: DoorConnection | undefined =
        targetRoom.doors.find(
          (d) => d.targetRoomId === this.currentRoom.id && d.side === door.targetSide,
        ) ?? targetRoom.doors.find((d) => d.side === door.targetSide);

      const entry = arrivalDoor ? arrivalDoor.entryPoint : targetRoom.playerSpawn;
      this.enterRoom(targetRoom, entry.x, entry.y, true);
      return;
    }
  }

  private hasAvailableForgeMod(roomId: string): boolean {
    const cached = this.forgeModsByRoom.get(roomId);
    if (cached) {
      const chargeLv = this.build.getChargeLevel();
      return cached.some(
        (m) =>
          !this.build.hasWeaponMod(m.id) &&
          !(m.isChargeEvolutionCore && m.targetChargeLevel !== undefined && chargeLv >= m.targetChargeLevel),
      );
    }
    return this.build.hasAnyAvailableForgeMod(this.currentAct);
  }

  private findNearestInteractable(): InteractableEntity | null {
    const pb = this.player.getBounds();
    const expanded: AABB = {
      x: pb.x - 14,
      y: pb.y - 10,
      w: pb.w + 28,
      h: pb.h + 20,
    };
    const pcx = pb.x + pb.w * 0.5;
    const pcy = pb.y + pb.h * 0.5;

    let best: InteractableEntity | null = null;
    let bestDistSq = Number.POSITIVE_INFINITY;

    for (const item of this.currentRoom.interactables) {
      if (item.type === 'trial_obelisk' && (item.used || item.trialActive || item.trialCompleted)) {
        continue;
      }
      const repeatable =
        item.type === 'terminal' ||
        item.type === 'portal' ||
        item.type === 'shop_item' ||
        item.type === 'stage_portal' ||
        (item.type === 'weapon_anvil' && this.hasAvailableForgeMod(this.currentRoom.id));
      if (item.used && !repeatable) continue;

      if (!aabbOverlap(expanded, item)) continue;
      const icx = item.x + item.w * 0.5;
      const icy = item.y + item.h * 0.5;
      const distSq = (icx - pcx) ** 2 + (icy - pcy) ** 2;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        best = item;
      }
    }

    return best;
  }

  private handleRelicAdded(added: AddRelicResult | null, prefix = '已植入芯片'): void {
    if (!added) return;
    this.runRelicsCollected += 1;
    this.metaSave.recordRelicDiscovered(added.relic.id);
    this.syncPlayerBuildStats();
    this.bus.emit('pickup:relic', { relic: added.relic, stacks: added.stacks });
    this.bus.emit('ui:toast', {
      text: `${prefix}【${added.relic.name}】×${added.stacks} — ${added.relic.shortEffect}`,
      color: added.relic.accentColor,
      durationMs: 2800,
    });

    for (const syn of added.newlyUnlockedSynergies) {
      this.runSynergiesTriggered += 1;
      this.metaSave.recordSynergyDiscovered(syn.id);
      this.bus.emit('combat:synergy_unlocked', { synergy: syn });
      this.bus.emit('ui:toast', {
        text: `★ 遗物共鸣激活【${syn.name}】— ${syn.shortEffect}`,
        color: PALETTE.SPIRE_GOLD,
        durationMs: 4200,
      });
    }
  }

  private createCursedAmbushSpawns(
    room: RoomInstance,
    item: InteractableEntity,
  ): EnemySpawnPoint[] {
    const biome = room.biome ?? ACT_TO_BIOME[this.currentAct];
    const poolByBiome: Record<BiomeId, readonly EnemyType[]> = {
      wasteland: ['phase_assassin', 'riot_enforcer', 'voltaic_roller'],
      refinery: ['flame_purifier', 'spore_kamikaze', 'acid_bomber'],
      spire: ['cyber_ronin', 'gravity_weaver', 'phase_assassin'],
    };
    const affixPool: readonly EliteAffix[] = [
      'overclocked',
      'armored',
      'volatile',
      'vampiric',
      'frost_matrix',
    ];
    const pool = poolByBiome[biome];
    const cx = item.x + item.w * 0.5;
    const baseY = item.y + item.h;

    const pickOffset = (deltaX: number): Vec2 => {
      const targetX = Math.max(
        TILE_SIZE * 2,
        Math.min(room.width - TILE_SIZE * 2, cx + deltaX),
      );
      const snapped = this.resolveFloorSnappedPos(room, targetX, baseY - 24, 24, 30);
      return { x: snapped.x + 12, y: snapped.y + 30 };
    };

    const leftPos = pickOffset(-96);
    const rightPos = pickOffset(96);
    const t1 = pool[Math.floor(Math.random() * pool.length)];
    const t2 = pool[(pool.indexOf(t1) + 1) % pool.length];
    const a1 = affixPool[Math.floor(Math.random() * affixPool.length)];
    const a2 = affixPool[(affixPool.indexOf(a1) + 2) % affixPool.length];

    return [
      { type: t1, x: leftPos.x, y: leftPos.y, wave: 1, eliteAffix: a1 },
      { type: t2, x: rightPos.x, y: rightPos.y, wave: 1, eliteAffix: a2 },
    ];
  }

  private createFallbackTrialSpawns(room: RoomInstance): EnemySpawnPoint[] {
    const biome = room.biome ?? ACT_TO_BIOME[this.currentAct];
    const cx = Math.round(room.width * 0.5);
    const floorY = room.height - TILE_SIZE;
    const leftX = Math.max(TILE_SIZE * 3, cx - 120);
    const rightX = Math.min(room.width - TILE_SIZE * 3, cx + 120);

    if (biome === 'refinery') {
      return [
        { type: 'spore_kamikaze', x: leftX, y: floorY, wave: 1 },
        { type: 'flame_purifier', x: rightX, y: floorY, wave: 1 },
        { type: 'acid_bomber', x: leftX, y: floorY, wave: 2 },
        { type: 'spore_kamikaze', x: cx, y: floorY, wave: 2 },
        { type: 'flame_purifier', x: rightX, y: floorY, wave: 3, eliteAffix: 'vampiric' },
        { type: 'sniper_drone', x: leftX, y: floorY - 64, wave: 3 },
      ];
    }
    if (biome === 'spire') {
      return [
        { type: 'cyber_ronin', x: leftX, y: floorY, wave: 1 },
        { type: 'gravity_weaver', x: rightX, y: floorY - 64, wave: 1 },
        { type: 'phase_assassin', x: leftX, y: floorY, wave: 2 },
        { type: 'necrotech_medibot', x: rightX, y: floorY - 64, wave: 2 },
        { type: 'cyber_ronin', x: cx, y: floorY, wave: 3, eliteAffix: 'frost_matrix' },
        { type: 'gravity_weaver', x: leftX, y: floorY - 64, wave: 3 },
      ];
    }
    return [
      { type: 'scrap_stalker', x: leftX, y: floorY, wave: 1 },
      { type: 'acid_bomber', x: rightX, y: floorY, wave: 1 },
      { type: 'phase_assassin', x: leftX, y: floorY, wave: 2 },
      { type: 'sniper_drone', x: rightX, y: floorY - 64, wave: 2 },
      { type: 'riot_enforcer', x: cx, y: floorY, wave: 3, eliteAffix: 'overclocked' },
      { type: 'aegis_pylon', x: rightX, y: floorY - 64, wave: 3 },
    ];
  }

  private triggerInteractable(item: InteractableEntity): void {
    this.bus.emit('audio:ui_click', { pitch: 1.1 });

    switch (item.type) {
      case 'terminal': {
        this.openHubTerminalModal(item);
        break;
      }

      case 'portal': {
        this.phase = 'heat_select';
        this.input.clearState();
        const meta = this.metaSave.getData();
        this.overlays.showHeatSelector(
          meta.heatLevel,
          meta.highestHeatCleared,
          (heat) => {
            this.overlays.hide();
            this.phase = 'playing';
            this.input.clearState();
            this.beginDungeonExpedition(heat);
          },
          () => {
            this.overlays.hide();
            this.phase = 'playing';
            this.input.clearState();
          },
        );
        break;
      }

      case 'stage_portal': {
        const nextAct =
          item.targetAct ?? (Math.min(3, this.currentAct + 1) as ActNumber);
        this.advanceToAct(nextAct);
        break;
      }

      case 'chest': {
        if (item.used) return;
        item.used = true;
        this.updateRoomTreasureFlag(this.currentRoom);

        const tier: ChestTier = item.chestTier ?? (item.highTier ? 'golden' : 'standard');
        const cx = item.x + item.w * 0.5;
        const cy = item.y + item.h * 0.5;

        this.bus.emit('world:chest_open', { x: cx, y: cy, tier });

        const snap = this.player.getSnapshot();
        const mods = this.build.getComputedModifiers(this.player.getHpRatio(), snap.shards);

        // v6.0 shard_magnet chest-open heal hook (replaces old per-kill shardHealAmount)
        if (mods.chestOpenHealAmount > 0) {
          this.player.heal(mods.chestOpenHealAmount);
          this.bus.emit('vfx:floating_text', {
            x: cx,
            y: item.y - 18,
            text: `+${mods.chestOpenHealAmount} HP (超算修复)`,
            color: PALETTE.ACID_GREEN,
            accentColor: PALETTE.NEON_CYAN,
            size: 'sm',
            lifeMs: 1050,
            vy: -36,
          });
        }

        // Tier I (supply): direct heal/shield + shards, NO relic choice modal!
        if (tier === 'supply') {
          const baseSupplyShards =
            ROOM_CHEST_CONFIG.SUPPLY_SHARDS_MIN +
            Math.floor(
              Math.random() *
                (ROOM_CHEST_CONFIG.SUPPLY_SHARDS_MAX - ROOM_CHEST_CONFIG.SUPPLY_SHARDS_MIN + 1),
            );
          const supplyShards = Math.max(1, Math.round(baseSupplyShards * mods.shardBonusMult));
          this.player.addShards(supplyShards);
          this.runShardsEarned += supplyShards;
          this.bus.emit('pickup:shards', {
            amount: supplyShards,
            x: cx,
            y: item.y,
          });

          const curSnap = this.player.getSnapshot();
          let vitalLabel = '';
          if (curSnap.hp < curSnap.maxHp) {
            this.player.heal(ROOM_CHEST_CONFIG.SUPPLY_HEAL_HP);
            vitalLabel = `+${ROOM_CHEST_CONFIG.SUPPLY_HEAL_HP} HP`;
          } else {
            this.player.addShield(ROOM_CHEST_CONFIG.SUPPLY_SHIELD_GAIN);
            vitalLabel = `+${ROOM_CHEST_CONFIG.SUPPLY_SHIELD_GAIN} 护盾`;
          }

          // v8.0 Rusted Supply Crate Nano-Flask Refill (+1)
          const flaskAdded = this.player.refillFlask(FLASK_CONFIG.supplyRefill, 'supply');
          const flaskFloatNote = flaskAdded > 0 ? ` · +${flaskAdded} 血瓶` : '';
          const flaskToastNote = flaskAdded > 0 ? ` · 纳米血瓶 +${flaskAdded}` : '';

          this.bus.emit('vfx:floating_text', {
            x: cx,
            y: item.y - 6,
            text: `${vitalLabel} · ◆+${supplyShards}${flaskFloatNote}`,
            color: CHEST_TIER_DEFS.supply.glowColor,
            accentColor: flaskAdded > 0 ? PALETTE.FLASK_EMERALD : PALETTE.ACID_GREEN,
            size: 'md',
            lifeMs: 1150,
            vy: -36,
          });
          this.bus.emit('ui:toast', {
            text: `锈铁补给箱：补给已回收（${vitalLabel} · 加密碎片 ◆+${supplyShards}${flaskToastNote}）`,
            color: flaskAdded > 0 ? PALETTE.FLASK_EMERALD : CHEST_TIER_DEFS.supply.glowColor,
            durationMs: 2800,
          });
          break;
        }

        // Tier II / III / IV: roll tiered relic choices (+ golden free weapon upgrade chance)
        let choices = this.build.rollChestRelicChoices(tier, this.currentAct);
        let freeWeaponUpgrade:
          | { weaponId: WeaponId; name: string; currentLevel: number }
          | undefined;

        if (
          tier === 'golden' &&
          Math.random() < ROOM_CHEST_CONFIG.GOLDEN_WEAPON_UPGRADE_CHANCE
        ) {
          const activeWep = this.player.getSnapshot().activeWeapon;
          const otherWep: WeaponId =
            activeWep === 'neon_blade' ? 'rail_hammer' : 'neon_blade';
          const upgradeWep: WeaponId | null = this.build.canUpgradeWeapon(activeWep)
            ? activeWep
            : this.build.canUpgradeWeapon(otherWep)
              ? otherWep
              : null;
          if (upgradeWep) {
            const wepDef = this.build.getWeaponDef(upgradeWep);
            freeWeaponUpgrade = {
              weaponId: upgradeWep,
              name: wepDef.name,
              currentLevel: this.build.getWeaponLevel(upgradeWep),
            };
            if (choices.length > 2) {
              choices = choices.slice(0, 2);
            }
          }
        }

        if (choices.length === 0 && !freeWeaponUpgrade) {
          const fallbackBase = tier === 'epic' ? 35 : tier === 'golden' ? 25 : 15;
          const fallbackShards = Math.max(1, Math.round(fallbackBase * mods.shardBonusMult));
          this.player.addShards(fallbackShards);
          this.runShardsEarned += fallbackShards;
          this.bus.emit('pickup:shards', {
            amount: fallbackShards,
            x: cx,
            y: item.y,
          });
          this.bus.emit('ui:toast', {
            text: `芯片槽已满！转换为加密碎片 ◆+${fallbackShards}`,
            color: CHEST_TIER_DEFS[tier].accentColor,
            durationMs: 2600,
          });
          break;
        }

        const choiceCount: 2 | 3 = tier === 'standard' ? 2 : 3;
        const pickPrefix =
          tier === 'epic'
            ? '已植入史诗核心'
            : tier === 'golden'
              ? '已植入高阶芯片'
              : '已植入制式芯片';

        this.phase = 'relic_choice';
        this.input.clearState();
        this.overlays.showRelicChoice(
          choices,
          (relic) => {
            this.handleRelicAdded(this.build.addRelic(relic.id), pickPrefix);
            this.overlays.hide();
            this.phase = 'playing';
            this.input.clearState();
          },
          {
            tier,
            choiceCount,
            freeWeaponUpgrade,
            onPickWeaponUpgrade: freeWeaponUpgrade
              ? (weaponId: WeaponId) => {
                  const nextLv = this.build.upgradeWeapon(weaponId);
                  this.syncPlayerBuildStats();
                  const wepName = this.build.getWeaponDef(weaponId).name;
                  const pCenter = this.player.getCenter();
                  this.bus.emit('combat:shockwave', {
                    x: pCenter.x,
                    y: pCenter.y,
                    radius: 64,
                    color: PALETTE.SPIRE_GOLD,
                  });
                  this.bus.emit('vfx:floating_text', {
                    x: pCenter.x,
                    y: pCenter.y - 26,
                    text: `★ ${wepName} Lv.${nextLv}!`,
                    color: '#FFF4C2',
                    accentColor: PALETTE.SPIRE_GOLD,
                    size: 'lg',
                    lifeMs: 1200,
                    vy: -38,
                  });
                  const upgradeStepPct = Math.round(WEAPON_BALANCE.WEAPON_LEVEL_DAMAGE_STEP * 100);
                  this.bus.emit('ui:toast', {
                    text: `★ 黄金免费升阶！【${wepName}】已强化至 Lv.${nextLv}（基础伤害 +${upgradeStepPct}%）`,
                    color: PALETTE.SPIRE_GOLD,
                    durationMs: 3400,
                  });
                  this.overlays.hide();
                  this.phase = 'playing';
                  this.input.clearState();
                }
              : undefined,
          },
        );
        break;
      }

      case 'cursed_chest': {
        if (item.used) return;
        item.used = true;
        this.updateRoomTreasureFlag(this.currentRoom);

        const snap = this.player.getSnapshot();
        const mods = this.build.getComputedModifiers(this.player.getHpRatio(), snap.shards);
        const cx = item.x + item.w * 0.5;
        const cy = item.y + item.h * 0.5;

        if (Math.random() < 0.5) {
          // 50% Blood Pact: sacrifice 25% current HP (non-lethal, >= 1 HP) -> immediate bonus shards + Epic choices
          this.bus.emit('world:chest_open', { x: cx, y: cy, tier: 'epic' });
          const hpCost = Math.floor(snap.hp * 0.25);
          const drained = this.player.drainHpNonLethal(hpCost);
          const bonusShards = Math.round(45 * mods.shardBonusMult);
          this.player.addShards(bonusShards);
          this.runShardsEarned += bonusShards;
          this.bus.emit('pickup:shards', {
            amount: bonusShards,
            x: cx,
            y: item.y,
          });
          if (mods.chestOpenHealAmount > 0) {
            this.player.heal(mods.chestOpenHealAmount);
            this.bus.emit('vfx:floating_text', {
              x: cx,
              y: item.y - 18,
              text: `+${mods.chestOpenHealAmount} HP (超算修复)`,
              color: PALETTE.ACID_GREEN,
              accentColor: PALETTE.NEON_CYAN,
              size: 'sm',
              lifeMs: 1050,
              vy: -36,
            });
          }

          this.bus.emit('ui:toast', {
            text: `诅咒血契生效！献祭 ${drained} HP 换取 ◆+${bonusShards} 与 Ⅳ 级史诗核心三选一`,
            color: PALETTE.NEON_MAGENTA,
            durationMs: 3400,
          });

          const choices = this.build.rollChestRelicChoices('epic', this.currentAct);
          if (choices.length > 0) {
            this.phase = 'relic_choice';
            this.input.clearState();
            this.overlays.showRelicChoice(
              choices,
              (relic) => {
                this.handleRelicAdded(this.build.addRelic(relic.id), '已植入诅咒史诗核心');
                this.overlays.hide();
                this.phase = 'playing';
                this.input.clearState();
              },
              { tier: 'epic', choiceCount: 3 },
            );
          }
        } else {
          // 50% Elite Ambush: seal room + spawn 2 elite biome guards -> clear to claim Epic Core Chest + shards
          this.roomDamaged = false;
          this.currentRoom.cleared = false;
          applyRoomLockdown(this.currentRoom, true);
          const ambushSpawns = this.createCursedAmbushSpawns(this.currentRoom, item);
          this.enemies.startDynamicWaves(ambushSpawns, this.currentRoom);
          this.bus.emit('world:lockdown_start', {
            roomId: this.currentRoom.id,
            waveTotal: this.enemies.getWaveStatus().total,
          });
          this.pendingCursedRewardRoomId = this.currentRoom.id;
          this.pendingCursedRewardPos = {
            x: cx,
            y: item.y + item.h,
          };
          this.bus.emit('ui:toast', {
            text: '诅咒警报！双精英守卫伏击现身，全歼后解封 Ⅳ 级超频史诗核心箱与赏金！',
            color: PALETTE.NEON_MAGENTA,
            durationMs: 3600,
          });
        }
        break;
      }

      case 'trial_obelisk': {
        if (item.trialActive || item.trialCompleted || item.used) return;
        item.trialActive = true;
        this.trialActive = true;
        this.trialTimeLeft = COMBAT.TRIAL_DURATION_SEC;
        this.trialRoomId = this.currentRoom.id;
        this.trialObeliskItem = item;
        this.roomDamaged = false;
        this.currentRoom.cleared = false;

        applyRoomLockdown(this.currentRoom, true);
        const spawns =
          this.currentRoom.trialSpawns && this.currentRoom.trialSpawns.length > 0
            ? this.currentRoom.trialSpawns
            : this.createFallbackTrialSpawns(this.currentRoom);
        this.enemies.startDynamicWaves(spawns, this.currentRoom);
        const totalWaves = this.enemies.getWaveStatus().total;

        this.bus.emit('world:trial_start', {
          roomId: this.currentRoom.id,
          durationSec: COMBAT.TRIAL_DURATION_SEC,
          totalWaves,
        });
        this.bus.emit('world:lockdown_start', {
          roomId: this.currentRoom.id,
          waveTotal: totalWaves,
        });
        this.bus.emit('ui:toast', {
          text: `⚔ 血战试炼开启！${COMBAT.TRIAL_DURATION_SEC}s 内全歼 ${totalWaves} 波敌群可获免费武器升级与高阶芯片箱！`,
          color: '#FF5522',
          durationMs: 3600,
        });
        break;
      }

      case 'weapon_anvil': {
        let choices = this.forgeModsByRoom.get(this.currentRoom.id);
        if (!choices) {
          choices = this.build.getWeaponModChoices(3, this.currentAct);
          this.forgeModsByRoom.set(this.currentRoom.id, choices);
        }

        if (
          choices.length === 0 ||
          choices.every(
            (m) =>
              this.build.hasWeaponMod(m.id) ||
              (m.isChargeEvolutionCore &&
                m.targetChargeLevel !== undefined &&
                this.build.getChargeLevel() >= m.targetChargeLevel),
          )
        ) {
          item.used = true;
          this.bus.emit('ui:toast', {
            text: '本座铁砧的所有武器重铸模组均已装配完毕！',
            color: PALETTE.SPIRE_GOLD,
            durationMs: 2400,
          });
          return;
        }

        this.phase = 'forge';
        this.input.clearState();
        this.overlays.showWeaponForge(
          this.player.getSnapshot().shards,
          choices,
          this.build.getOwnedWeaponModIds(),
          (modId: WeaponModId) => {
            const modDef = this.build.getWeaponModById(modId, this.currentAct);
            if (!modDef || this.build.hasWeaponMod(modId)) return false;
            if (
              modDef.isChargeEvolutionCore &&
              modDef.targetChargeLevel !== undefined &&
              this.build.getChargeLevel() >= modDef.targetChargeLevel
            ) {
              return false;
            }
            const modCost =
              choices?.find((m) => m.id === modId)?.cost ??
              this.build.getWeaponModCost(modId, this.currentAct);
            if (!this.player.spendShards(modCost)) return false;
            const applied = this.build.applyWeaponMod(modId);
            if (!applied) return false;
            this.syncPlayerBuildStats();
            this.bus.emit('combat:shockwave', {
              x: item.x + item.w * 0.5,
              y: item.y + item.h * 0.5,
              radius: applied.isChargeEvolutionCore ? 74 : 62,
              color: applied.accentColor,
            });
            if (!applied.isChargeEvolutionCore) {
              this.bus.emit('ui:toast', {
                text: `⚒ 重铸完成【${applied.name}】— ${applied.shortEffect}`,
                color: applied.accentColor,
                durationMs: 3200,
              });
            }
            if (
              choices &&
              choices.every(
                (m) =>
                  this.build.hasWeaponMod(m.id) ||
                  (m.isChargeEvolutionCore &&
                    m.targetChargeLevel !== undefined &&
                    this.build.getChargeLevel() >= m.targetChargeLevel),
              )
            ) {
              item.used = true;
            }
            return true;
          },
          () => {
            this.overlays.hide();
            this.phase = 'playing';
            this.input.clearState();
          },
          this.build.getChargeLevel(),
        );
        break;
      }

      case 'altar': {
        if (item.used) return;
        item.used = true;
        this.updateRoomTreasureFlag(this.currentRoom);

        const abilityId: AbilityId = item.abilityId ?? 'thruster_jump';
        const alreadyHadAbility = this.player.hasAbility(abilityId);
        this.player.unlockAbility(abilityId);
        if (!this.isCheatTainted()) {
          this.metaSave.unlockAbility(abilityId);
        }

        if (!alreadyHadAbility) {
          const msg =
            abilityId === 'thruster_jump'
              ? '永久解锁【推进器二段跳】！空中再次按跳跃键喷射跳跃'
              : '永久解锁【相位闪烁冲刺】！按冲刺键无敌穿透红激光与敌人';
          this.bus.emit('ui:toast', {
            text: msg,
            color: abilityId === 'thruster_jump' ? PALETTE.NEON_CYAN : PALETTE.NEON_MAGENTA,
            durationMs: 4200,
          });
          break;
        }

        // v2.0 High-Tier Chip Altar Blessing + Heal + Bonus Shards + High-Tier Relic Choice
        const kind = abilityId === 'thruster_jump' ? 'vitality' : 'precision';
        const blessing = this.build.grantAltarBlessing(kind);
        this.syncPlayerBuildStats();
        this.player.heal(25);

        const mods = this.build.getComputedModifiers(
          this.player.getHpRatio(),
          this.player.getSnapshot().shards,
        );
        const altarShards = Math.round(20 * mods.shardBonusMult);
        this.player.addShards(altarShards);
        this.runShardsEarned += altarShards;
        this.bus.emit('pickup:shards', {
          amount: altarShards,
          x: item.x + item.w * 0.5,
          y: item.y,
        });

        const isVitality = kind === 'vitality';
        const accent = isVitality ? PALETTE.ACID_GREEN : PALETTE.NEON_AMBER;
        const floatLabel =
          blessing.maxHpBonusAdded > 0
            ? `+${blessing.maxHpBonusAdded} 最大生命!`
            : `+${Math.round(blessing.critChanceAdded * 100)}% 暴击率!`;
        this.bus.emit('vfx:floating_text', {
          x: item.x + item.w * 0.5,
          y: item.y - 18,
          text: floatLabel,
          color: accent,
          accentColor: accent,
          size: 'lg',
          lifeMs: 1150,
          vy: -38,
        });

        const blessingShort =
          blessing.maxHpBonusAdded > 0
            ? `最大生命 +${blessing.maxHpBonusAdded}`
            : `暴击率 +${Math.round(blessing.critChanceAdded * 100)}%`;
        this.bus.emit('ui:toast', {
          text: `高阶祭坛祝福：${blessingShort} · 回复 25HP · ◆+${altarShards}`,
          color: accent,
          durationMs: 3200,
        });

        const choices = this.build.rollHighTierRelicChoices(3, this.currentAct);
        if (choices.length === 0) {
          this.bus.emit('ui:toast', {
            text: `芯片槽已满！获得高阶祭坛加密碎片 ◆${altarShards}`,
            color: PALETTE.NEON_AMBER,
          });
          break;
        }

        this.phase = 'relic_choice';
        this.input.clearState();
        this.overlays.showRelicChoice(
          choices,
          (relic) => {
            this.handleRelicAdded(this.build.addRelic(relic.id), '已植入高阶芯片');
            this.overlays.hide();
            this.phase = 'playing';
            this.input.clearState();
          },
          { tier: 'golden', choiceCount: 3, title: '高阶祭坛核心芯片（三选一）' },
        );
        break;
      }

      case 'shop_item': {
        const shopRoomId = this.currentRoom.id;
        let offers = this.shopOffersByRoom.get(shopRoomId);
        if (!offers) {
          offers = this.build.generateShopOffers(
            this.currentAct,
            undefined,
            this.getShopGenerateContext(),
          );
          this.shopOffersByRoom.set(shopRoomId, offers);
        }

        this.phase = 'shop';
        this.input.clearState();
        this.overlays.showShop(
          offers,
          () => this.player.getSnapshot().shards,
          (offer) => this.purchaseShopOffer(offer),
          () => {
            this.overlays.hide();
            this.phase = 'playing';
            this.input.clearState();
          },
          {
            getRerollsUsed: () => this.shopRerollsByRoom.get(shopRoomId) ?? 0,
            maxRerolls: SHOP_MAX_REROLLS,
            getRerollCost: (used) => this.build.getShopRerollCost(used),
            onReroll: () => this.rerollShopOffersForRoom(shopRoomId),
            getFlaskStatus: () => ({
              charges: this.player.flaskCharges,
              maxCharges: this.player.flaskMaxCharges,
            }),
            getChargeLevel: () => this.build.getChargeLevel(),
          },
        );
        break;
      }

      case 'heal_pod': {
        if (item.used) return;
        item.used = true;
        this.player.heal(item.healAmount ?? 45);
        const flaskAdded = this.player.refillFlask(FLASK_CONFIG.healPodRefill, 'heal_pod');
        this.bus.emit('ui:toast', {
          text:
            flaskAdded > 0
              ? `纳米修复完成！生命值已恢复 · 纳米血瓶 +${flaskAdded}`
              : '纳米修复完成！生命值已恢复',
          color: flaskAdded > 0 ? PALETTE.FLASK_EMERALD : PALETTE.ACID_GREEN,
        });
        break;
      }
    }
  }

  private getShopGenerateContext(): ShopGenerateContext {
    return {
      flaskCharges: this.player.flaskCharges,
      flaskMaxCharges: this.player.flaskMaxCharges,
    };
  }

  private rerollShopOffersForRoom(roomId: string): ShopItemOffer[] | null {
    const used = this.shopRerollsByRoom.get(roomId) ?? 0;
    const cost = this.build.getShopRerollCost(used);
    if (cost === null || used >= SHOP_MAX_REROLLS) return null;
    if (!this.player.spendShards(cost)) return null;

    const nextUsed = used + 1;
    this.shopRerollsByRoom.set(roomId, nextUsed);
    const prevOffers = this.shopOffersByRoom.get(roomId);
    const nextOffers = this.build.rerollShopOffers(
      this.currentAct,
      prevOffers,
      this.getShopGenerateContext(),
    );
    this.shopOffersByRoom.set(roomId, nextOffers);
    this.syncPlayerBuildStats();

    this.bus.emit('shop:reroll', {
      roomId,
      rerollCount: nextUsed,
      maxRerolls: SHOP_MAX_REROLLS,
      cost,
      remainingShards: this.player.getSnapshot().shards,
    });

    return nextOffers;
  }

  private purchaseShopOffer(offer: ShopItemOffer): boolean {
    if (offer.purchased) return false;

    if (offer.kind === 'weapon_mod') {
      if (!offer.weaponModId || this.build.hasWeaponMod(offer.weaponModId)) {
        return false;
      }
    } else if (offer.kind === 'relic') {
      if (!offer.relicId) return false;
      const relicDef = this.build.getRelicById(offer.relicId);
      const ownedEntry = this.build
        .getOwnedRelics()
        .find((entry) => entry.relic.id === offer.relicId);
      if (relicDef && ownedEntry && ownedEntry.stacks >= relicDef.maxStacks) {
        return false;
      }
    } else if (offer.kind === 'weapon_upgrade') {
      if (!offer.weaponId || !this.build.canUpgradeWeapon(offer.weaponId)) {
        return false;
      }
    } else if (offer.kind === 'flask_refill') {
      if (this.player.flaskCharges >= this.player.flaskMaxCharges) {
        return false;
      }
    } else if (offer.kind === 'charge_evolution') {
      if (
        !this.build.canUpgradeChargeLevel(this.currentAct) ||
        this.build.getChargeLevel() >= (offer.chargeEvolutionTargetLevel ?? 3)
      ) {
        return false;
      }
    }

    if (!this.player.spendShards(offer.cost)) return false;

    switch (offer.kind) {
      case 'relic': {
        if (offer.relicId) {
          this.handleRelicAdded(this.build.addRelic(offer.relicId), '购入芯片');
        }
        break;
      }
      case 'weapon_upgrade': {
        if (offer.weaponId) {
          const nextLv = this.build.upgradeWeapon(offer.weaponId);
          this.syncPlayerBuildStats();
          const weaponName = this.build.getWeaponDef(offer.weaponId).name;
          this.bus.emit('ui:toast', {
            text: `${weaponName} 已强化至 Lv.${nextLv}！`,
            color: PALETTE.NEON_AMBER,
          });
        }
        break;
      }
      case 'weapon_mod': {
        if (offer.weaponModId) {
          const applied = this.build.applyWeaponMod(offer.weaponModId);
          if (applied) {
            this.syncPlayerBuildStats();
            const pCenter = this.player.getCenter();
            this.bus.emit('combat:shockwave', {
              x: pCenter.x,
              y: pCenter.y,
              radius: 58,
              color: applied.accentColor,
            });
            this.bus.emit('ui:toast', {
              text: `⚒ 购入武器重铸【${applied.name}】— ${applied.shortEffect}`,
              color: applied.accentColor,
              durationMs: 3200,
            });
          }
        }
        break;
      }
      case 'heal': {
        const healAmt = offer.healAmount ?? 45;
        this.player.heal(healAmt);
        this.syncPlayerBuildStats();
        this.bus.emit('ui:toast', {
          text: `恢复生命值（基础 +${healAmt}）`,
          color: PALETTE.ACID_GREEN,
        });
        break;
      }
      case 'shield': {
        const shieldBonus = offer.maxShieldBonus ?? 0;
        if (shieldBonus > 0) {
          this.build.grantShopMaxShieldBonus(shieldBonus);
          this.syncPlayerBuildStats();
        }
        const shieldAmt = offer.shieldAmount ?? 35;
        this.player.addShield(shieldAmt);
        if (shieldBonus <= 0) {
          this.syncPlayerBuildStats();
        }
        const capNote = shieldBonus > 0 ? ` · 护盾上限 +${shieldBonus}` : '';
        this.bus.emit('ui:toast', {
          text: `偏导护盾超充完成！+${shieldAmt} 护盾${capNote}`,
          color: PALETTE.NEON_CYAN,
        });
        break;
      }
      case 'purge': {
        const hpBonus = offer.maxHpBonus ?? 0;
        const shieldBonus = offer.maxShieldBonus ?? 0;
        if (hpBonus > 0) {
          this.build.grantShopMaxHpBonus(hpBonus);
        }
        if (shieldBonus > 0) {
          this.build.grantShopMaxShieldBonus(shieldBonus);
        }
        this.syncPlayerBuildStats();
        this.player.clearStatusEffects();
        const healAmt = offer.healAmount ?? 25;
        const shieldAmt = offer.shieldAmount ?? 20;
        if (healAmt > 0) {
          this.player.heal(healAmt);
        }
        if (shieldAmt > 0) {
          this.player.addShield(shieldAmt);
        }
        const maxHpNote = hpBonus > 0 ? ` · 最大生命 +${hpBonus}` : '';
        this.bus.emit('ui:toast', {
          text: `神经净化完成！已清除异常状态 · +${healAmt} HP · +${shieldAmt} 护盾${maxHpNote}`,
          color: PALETTE.REFINERY_PURPLE,
          durationMs: 3000,
        });
        break;
      }
      case 'flask_refill': {
        const added = this.player.refillFlask(offer.flaskRefillAmount ?? 1, 'shop');
        this.syncPlayerBuildStats();
        this.bus.emit('ui:toast', {
          text: `纳米血瓶充能完成！+${added} 格（当前 ${this.player.flaskCharges}/${this.player.flaskMaxCharges}）`,
          color: PALETTE.FLASK_EMERALD,
          durationMs: 2600,
        });
        break;
      }
      case 'charge_evolution': {
        const prevLevel = this.build.getChargeLevel();
        const newLevel = this.build.upgradeChargeLevel();
        this.lastSyncedChargeLevel = newLevel;
        this.player.setChargeLevel(newLevel);
        this.syncPlayerBuildStats();
        const pCenter = this.player.getCenter();
        const tierCfg = CHARGE_LEVEL_CONFIG[newLevel];
        this.bus.emit('player:charge_evolution', {
          prevLevel,
          newLevel,
          x: pCenter.x,
          y: pCenter.y,
        });
        this.bus.emit('combat:shockwave', {
          x: pCenter.x,
          y: pCenter.y,
          radius: 76,
          color: tierCfg.accentColor,
        });
        this.bus.emit('ui:toast', {
          text: `✦ 蓄力奥义升阶完成！【Lv.${newLevel} · ${tierCfg.name}】— ${tierCfg.shortEffect}`,
          color: tierCfg.accentColor,
          durationMs: 3800,
        });
        break;
      }
    }

    return true;
  }

  private updateRoomTreasureFlag(room: RoomInstance): void {
    room.hasTreasure = room.interactables.some(
      (i) => !i.used && (i.type === 'chest' || i.type === 'cursed_chest' || i.type === 'altar'),
    );
  }

  // ==========================================================================
  // DEVELOPER DEBUG HOTKEYS (F1 - F4 + M)
  // ==========================================================================

  private handleDebugHotkeys(): void {
    const dbg = this.input.consumeDebugTriggers();

    if (dbg.toggleMute) {
      this.audio.setMuted(!this.audio.isMuted());
      this.bus.emit('ui:toast', {
        text: this.audio.isMuted() ? '音频已静音 [M]' : '音频已恢复 [M]',
        color: PALETTE.TEXT_DIM,
        durationMs: 1600,
      });
    }

    // Official release v1.0.0 security guard: strictly disable F1~F4 developer cheats in production builds
    if (!import.meta.env.DEV) return;

    if (dbg.toggleDebug) {
      this.debugEnabled = !this.debugEnabled;
      this.bus.emit('ui:toast', {
        text: this.debugEnabled ? '[F1] 调试碰撞盒与状态监控：开启' : '[F1] 调试模式：关闭',
        color: PALETTE.ACID_GREEN,
        durationMs: 1800,
      });
    }

    if (this.phase !== 'playing') return;

    if (dbg.unlockAllAbilities) {
      this.player.unlockAbility('thruster_jump');
      this.player.unlockAbility('phase_dash');
      this.metaSave.unlockAbility('thruster_jump');
      this.metaSave.unlockAbility('phase_dash');
      this.bus.emit('ui:toast', {
        text: '[F2] 全机动模块就绪：推进器二段跳 + 相位闪烁冲刺已激活！',
        color: PALETTE.NEON_CYAN,
        durationMs: 2800,
      });
    }

    if (dbg.warpBeforeBoss) {
      this.warpToPreBossRoom();
    }

    if (dbg.fullHeal) {
      const snap = this.player.getSnapshot();
      this.player.heal(snap.maxHp);
      if (snap.maxShield > 0) {
        this.player.addShield(snap.maxShield);
      }
      this.player.refillFlask(FLASK_CONFIG.maxCharges, 'reset');
      this.bus.emit('ui:toast', {
        text: '[F4] 生命、护盾与纳米血瓶已补满！',
        color: PALETTE.ACID_GREEN,
        durationMs: 2000,
      });
    }
  }

  private warpToPreBossRoom(): void {
    const bossRoom = this.world.rooms.get(this.world.bossRoomId);
    if (!bossRoom) return;

    // Ensure dungeon run mode is active so shards & victory stats track cleanly
    if (!this.inDungeonRun) {
      this.inDungeonRun = true;
    }

    // Convenience for multi-Act testing: if standing in a cleared Act I/II boss room, warp to next Act
    if (this.currentRoom.id === bossRoom.id && bossRoom.cleared && this.currentAct < 3) {
      this.advanceToAct((this.currentAct + 1) as ActNumber);
      return;
    }

    const biome = bossRoom.biome ?? ACT_TO_BIOME[this.currentAct];
    const bossName = BIOME_DEFS[biome].bossName;

    // Locate the room immediately preceding the Boss Arena
    let preBossRoom: RoomInstance | undefined;
    let doorToBoss: DoorConnection | undefined;

    for (const room of this.world.rooms.values()) {
      const link = room.doors.find((d) => d.targetRoomId === bossRoom.id);
      if (link) {
        preBossRoom = room;
        doorToBoss = link;
        break;
      }
    }

    // If already standing in the pre-boss room, warp straight into Boss Arena entrance!
    if (preBossRoom && this.currentRoom.id === preBossRoom.id) {
      this.enterRoom(bossRoom, bossRoom.playerSpawn.x, bossRoom.playerSpawn.y, true);
      this.bus.emit('ui:toast', {
        text: `[F3] 已传送至 Boss 竞技场：${bossName}！`,
        color: PALETTE.NEON_MAGENTA,
        durationMs: 2800,
      });
      return;
    }

    if (preBossRoom && doorToBoss) {
      // Mark rooms along the spine as visited so minimap leads nicely to Boss
      preBossRoom.visited = true;
      const spawnX = Math.max(
        TILE_SIZE * 2,
        doorToBoss.entryPoint.x - 42,
      );
      const spawnY = doorToBoss.entryPoint.y;
      this.enterRoom(preBossRoom, spawnX, spawnY, true);
      this.bus.emit('ui:toast', {
        text: `[F3] 已传送至 Boss 房前（穿过闸门即触发 ${bossName} Boss 战，再按 F3 直入）`,
        color: PALETTE.NEON_AMBER,
        durationMs: 3200,
      });
    } else {
      this.enterRoom(bossRoom, bossRoom.playerSpawn.x, bossRoom.playerSpawn.y, true);
    }
  }

  // ==========================================================================
  // RENDERING PIPELINE (640x360 CRISP PIXEL CANVAS)
  // ==========================================================================

  private render(): void {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    const cam = this.camera.getOffset();
    const playerSnap = this.player.getSnapshot();
    const enemyList = this.enemies.getEnemies();
    const bossSnap = this.enemies.getBoss();
    const projectiles = this.enemies.getProjectiles();
    const laserBeams = this.enemies.getLaserBeams();
    const waveStatus = this.enemies.getWaveStatus();
    const activeDevice = this.input.getActiveDevice();
    const gamepadConnected = this.input.isGamepadConnected();
    const lockdownActive = Boolean(this.currentRoom.lockdownActive);
    const biome = this.currentRoom.biome ?? ACT_TO_BIOME[this.currentAct];
    const heatLevel = this.metaSave.getHeatLevel();

    const ctrlSettings = this.input.getSettings();
    this.syncOverlayTouchMode();
    this.touchControls?.sync({
      player: playerSnap,
      hasInteractable: this.nearestInteractable !== null,
      phase: this.phase,
      mode: this.trailerHook?.cleanHud ? 'off' : ctrlSettings.touchControlsMode,
      scale: ctrlSettings.touchScale,
    });
    if (this.touchControls) {
      const flaskCdMax = Math.max(0.05, playerSnap.flaskCooldownMax ?? FLASK_CONFIG.cooldown);
      const flaskCdRatio = Math.max(0, Math.min(1, (playerSnap.flaskCooldown ?? 0) / flaskCdMax));
      this.touchControls.setFlaskDisplay(
        playerSnap.flaskCharges ?? this.player.flaskCharges,
        playerSnap.flaskMaxCharges ?? this.player.flaskMaxCharges,
        flaskCdRatio,
      );
    }

    // 1. Multi-layer parallax biome sky & skyline (screen space)
    this.sprites.renderParallaxBackground(
      ctx,
      cam.x,
      cam.y,
      this.elapsedTime,
      this.currentRoom.isBossRoom,
      biome,
    );

    // 2. World-space rendering pass
    ctx.save();
    ctx.translate(-cam.x, -cam.y);

    // Ambient acid-rain / cyber dust behind foreground
    this.particles.renderAmbient(ctx, cam.x, cam.y);

    // Room terrain tiles, laser gates, cracked walls, hazards & doorway markers
    this.sprites.renderRoomTiles(ctx, this.currentRoom, cam.x, cam.y, this.elapsedTime);

    // Interactables (terminals, portals, chests, altars, shop pedestals)
    for (const item of this.currentRoom.interactables) {
      const highlighted =
        this.nearestInteractable !== null && this.nearestInteractable.id === item.id;
      this.sprites.renderInteractable(ctx, item, this.elapsedTime, highlighted);
    }

    // v4.0 Multi-wave reinforcement teleport beacons
    this.sprites.renderWaveBeacons(ctx, this.enemies.getWaveBeacons(), this.elapsedTime);

    // Enemies & Boss
    for (const enemy of enemyList) {
      this.sprites.renderEnemy(ctx, enemy, this.elapsedTime);
    }

    // v1.5 Sprite-pose afterimages drawn cleanly BEHIND the player & Verlet scarf
    this.particles.renderAfterimages(ctx, cam.x, cam.y);

    // Player character (with 7-node Verlet scarf, spring squash/stretch & dynamic tilt)
    this.sprites.renderPlayer(ctx, playerSnap, this.elapsedTime);

    // Projectiles & Laser Beams (includes Game-managed v8.0 orbital_pillar)
    for (const proj of projectiles) {
      this.sprites.renderProjectile(ctx, proj, this.elapsedTime);
    }
    for (const proj of this.v8SpecialProjectiles) {
      this.sprites.renderProjectile(ctx, proj, this.elapsedTime);
    }
    for (const beam of laserBeams) {
      this.sprites.renderLaserBeam(ctx, beam, this.elapsedTime);
    }

    // Foreground pooled combat VFX (ground cracks, rings, hex ripples, slash smears, cut lines, sparks, damage numbers)
    this.particles.render(ctx, cam.x, cam.y);

    // Developer F1 world-space collision hitboxes
    if (this.debugEnabled) {
      this.renderDebugWorldOverlay(
        ctx,
        playerSnap,
        enemyList,
        this.v8SpecialProjectiles.length > 0
          ? [...projectiles, ...this.v8SpecialProjectiles]
          : projectiles,
      );
    }

    ctx.restore();

    // 2.5 Lightweight 100ms RGB Chromatic Aberration post-FX pass on world canvas (keeps HUD razor-sharp)
    this.chromatic.apply(ctx, this.canvas);

    // 3. Room transition micro-fade
    if (this.roomFadeAlpha > 0.01) {
      ctx.save();
      ctx.fillStyle = PALETTE.BLACK;
      ctx.globalAlpha = this.roomFadeAlpha;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      ctx.restore();
    }

    // 4. Screen-space HUD, Fog-of-War Minimap & Native-DPR High-DPI Overlay
    if (this.viewportMapper) {
      // Render crisp pixel minimap body/nodes while suppressing blurry low-res header text
      this.minimap.render(ctx, this.world, this.currentRoom.id, this.uiTime, true);

      // Render native-DPR vector/text overlay (overhead dash bar, world capsules, floating texts, HUD, minimap header, boss bar, telemetry & slow-mo badge)
      const transform = this.viewportMapper.beginFrame(cam.x, cam.y);
      this.hiDpiOverlay.render(this.viewportMapper.getContext(), {
        player: playerSnap,
        room: this.currentRoom,
        world: this.world,
        boss: bossSnap,
        build: this.build,
        nearestInteractable: this.nearestInteractable,
        time: this.uiTime,
        debugEnabled: this.debugEnabled,
        fps: this.fps,
        enemyCount: enemyList.length,
        devSlowMoActive: this.timeScale.isDevSlowMo(),
        transform,
        activeDevice,
        gamepadConnected,
        lockdownActive,
        waveCurrent: waveStatus.current,
        waveTotal: waveStatus.total,
        controls: this.input,
        act: this.currentAct,
        biome,
        heatLevel,
        trialActive: this.trialActive,
        trialTimeLeft: this.trialTimeLeft,
        trailerCleanHud: Boolean(this.trailerHook?.cleanHud),
      });
    }
    this.trailerHook?.afterRender?.(this.canvas, this.viewportMapper?.getCanvas() ?? null, this.lastFrameDt);
  }

  private renderDebugWorldOverlay(
    ctx: CanvasRenderingContext2D,
    playerSnap: ReturnType<Player['getSnapshot']>,
    enemies: ReturnType<EnemyManager['getEnemies']>,
    projectiles: ReturnType<EnemyManager['getProjectiles']>,
  ): void {
    ctx.save();
    ctx.lineWidth = 1;

    // Special tiles (LaserGate, CrackedWall, OneWay, HazardSpike)
    for (let r = 0; r < this.currentRoom.rows; r++) {
      for (let c = 0; c < this.currentRoom.cols; c++) {
        const t = this.currentRoom.tiles[r][c];
        if (t === TileType.LaserGate) {
          ctx.strokeStyle = PALETTE.NEON_MAGENTA;
          ctx.strokeRect(c * TILE_SIZE + 0.5, r * TILE_SIZE + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
        } else if (t === TileType.CrackedWall) {
          ctx.strokeStyle = PALETTE.NEON_AMBER;
          ctx.strokeRect(c * TILE_SIZE + 0.5, r * TILE_SIZE + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
        } else if (t === TileType.OneWay) {
          ctx.strokeStyle = 'rgba(0, 240, 255, 0.55)';
          ctx.strokeRect(c * TILE_SIZE + 0.5, r * TILE_SIZE + 0.5, TILE_SIZE - 1, 6);
        } else if (t === TileType.LockedDoor) {
          ctx.strokeStyle = '#FF4444';
          ctx.strokeRect(c * TILE_SIZE + 0.5, r * TILE_SIZE + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
        } else if (t === TileType.JumpPad) {
          ctx.strokeStyle = PALETTE.ACID_GREEN;
          ctx.strokeRect(c * TILE_SIZE + 3.5, r * TILE_SIZE + 16.5, TILE_SIZE - 7, 15);
        } else if (t === TileType.CrumbleFloor) {
          ctx.strokeStyle = PALETTE.SPIRE_GOLD;
          ctx.strokeRect(c * TILE_SIZE + 0.5, r * TILE_SIZE + 0.5, TILE_SIZE - 1, 8);
        }
      }
    }

    // Door trigger rects
    ctx.strokeStyle = PALETTE.ACID_GREEN;
    for (const door of this.currentRoom.doors) {
      ctx.strokeRect(door.rect.x + 0.5, door.rect.y + 0.5, door.rect.w - 1, door.rect.h - 1);
    }

    // Player body AABB
    ctx.strokeStyle = playerSnap.isInvulnerable ? PALETTE.WHITE : PALETTE.NEON_CYAN;
    ctx.strokeRect(
      Math.round(playerSnap.x) + 0.5,
      Math.round(playerSnap.y) + 0.5,
      playerSnap.w - 1,
      playerSnap.h - 1,
    );

    // Active player melee hitbox
    const activeHitbox = this.player.getActiveHitbox();
    if (activeHitbox) {
      ctx.fillStyle = 'rgba(255, 174, 0, 0.25)';
      ctx.fillRect(
        activeHitbox.rect.x,
        activeHitbox.rect.y,
        activeHitbox.rect.w,
        activeHitbox.rect.h,
      );
      ctx.strokeStyle = PALETTE.NEON_AMBER;
      ctx.strokeRect(
        activeHitbox.rect.x + 0.5,
        activeHitbox.rect.y + 0.5,
        activeHitbox.rect.w - 1,
        activeHitbox.rect.h - 1,
      );
    }

    // Enemy AABBs
    ctx.strokeStyle = PALETTE.NEON_MAGENTA;
    for (const e of enemies) {
      ctx.strokeRect(Math.round(e.x) + 0.5, Math.round(e.y) + 0.5, e.w - 1, e.h - 1);
    }

    // Projectiles
    ctx.strokeStyle = PALETTE.NEON_AMBER;
    for (const p of projectiles) {
      ctx.strokeRect(Math.round(p.x) + 0.5, Math.round(p.y) + 0.5, p.w - 1, p.h - 1);
    }

    ctx.restore();
  }
}
