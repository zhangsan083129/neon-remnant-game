import {
  isSolidTile,
  type PhysicsMoveOptions,
  type PhysicsMoveResult,
} from '../../combat/Physics';
import {
  COMBAT,
  DASH_ARC_CONFIG,
  ENEMY_STATS,
  FROST_MATRIX_CONFIG,
} from '../../core/Config';
import type { EventBus } from '../../core/EventBus';
import {
  TileType,
  type AABB,
  type AttackDirection,
  type AttackHitbox,
  type ComputedBuildModifiers,
  type Direction,
  type EliteAffix,
  type EnemySpawnPoint,
  type EnemyTelegraphKind,
  type EnemyType,
  type LaserBeamState,
  type OverclockHeatLevel,
  type ProjectileEntity,
  type ProjectileKind,
  type RoomInstance,
  type Vec2,
  type VoltaicRollerBouncePreview,
  type WeaponModId,
} from '../../types/game';
import type { SquashSpring2D } from '../MotionJuice';
import type { Player } from '../Player';

export interface EnemyRuntime {
  id: string;
  type: EnemyType;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: Direction;
  hp: number;
  maxHp: number;
  shieldActive: boolean;
  shieldBrokenTimer: number;
  shieldBlockTimer: number;
  state: string;
  stateTimer: number;
  attackCooldown: number;
  turnDelayTimer: number;
  animTime: number;
  hitFlashTimer: number;
  hitOutlineTimer: number;
  hitJitterTimer: number;
  hitJitterX: number;
  hitJitterY: number;
  jitterSeed: number;
  squash: SquashSpring2D;
  hitStunTimer: number;
  telegraphTimer: number;
  telegraphDuration: number;
  telegraphType?: EnemyTelegraphKind;
  aimTarget?: Vec2;
  beamId?: string;
  bossPhase?: 1 | 2;
  bossPatternIndex: number;
  bossLastPattern: number;
  bossSubStep: number;
  bossSubHitPlayer: boolean;
  acidTimer: number;
  acidTickTimer: number;
  acidStacks: number;
  staggerGauge: number;
  staggerMax: number;
  staggerTimer: number;
  dimCutTimer: number;
  dimCutDamage: number;
  dimCutFacing: Direction;
  grounded: boolean;
  dead: boolean;
  // v4.0 Poise, Hit Feel, Elite Affixes & New Enemy State
  poise: number;
  maxPoise: number;
  poiseRegenDelay: number;
  poiseBrokenTimer: number;
  postStunBreatherTimer: number;
  heavyArmor: boolean;
  eliteAffix?: EliteAffix;
  speedMult: number;
  cooldownMult: number;
  shardDrop: number;
  aegisShielded: boolean;
  aegisShieldTimer: number;
  aegisTethers: Vec2[];
  pylonLinkedIds: Set<string>;
  phaseAlpha: number;
  volatileTimer: number;
  volatileDuration: number;
  rollerBouncesLeft: number;
  rollerExposed: boolean;
  assassinSlashHit: boolean;
  // v5.0 New Enemy, Boss & Affix Runtime State
  parryStance: boolean;
  launchedBomb: boolean;
  launchedAirTime: number;
  healTetherTarget?: Vec2;
  healSfxTimer: number;
  medibotSpeedBoostTimer: number;
  frostPulseTimer: number;
  frostPulseProgress: number;
  prismNodes: Vec2[];
  prismBeamIds: string[];
  wingsActive: boolean;
  flameTickTimer: number;
  sporeHopTimer: number;
  jumpPadCooldown: number;
  trapDamageCooldown: number;
  // v6.0 3D Platform Mobility, Anti-Air, Pogo Super-Armor & Act/Depth Scaling
  damageMult: number;
  telegraphMult: number;
  jumpCooldown: number;
  jumpWindupTimer: number;
  pendingJumpVx: number;
  pendingJumpVy: number;
  dropThroughDelayTimer: number;
  dropThroughTimer: number;
  onOneWay: boolean;
  consecutivePogoHits: number;
  pogoResetTimer: number;
  antiAirOverloadTimer: number;
  antiAirCooldown: number;
  antiAirHitPlayer: boolean;
  // v7.0 / v1.1 Poise Wakeup, Hitstun Chain Limit, Circle Reworks, Telegraph Meta & Boss Overhauls
  poiseWakeupTimer: number;
  poiseWakeupMax: number;
  consecutiveHitstunHits: number;
  hitstunChainResetTimer: number;
  consecutiveAirUpSlashHits: number;
  frostChargeTimer: number;
  frostChargeMax: number;
  gravityCastTimer: number;
  gravityCastMax: number;
  gravityTargetX?: number;
  gravityTargetY?: number;
  gravityAttackToggle: number;
  blinkTargetX?: number;
  blinkTargetY?: number;
  counterWindupTimer: number;
  counterWindupMax: number;
  canopyChargeTimer: number;
  canopyChargeMax: number;
  canopyCooldown: number;
  canopyHitPlayer: boolean;
  pogoCount: number;
  overheadHoverTimer: number;
  sporeLockTimer: number;
  sporeLockMax: number;
  shotCounter: number;
  consecutiveUnparryable: number;
  nextShotUnparryable: boolean;
  chimeraThrowRemaining: number;
  chimeraThrowTimer: number;
  chimeraThrowIndex: number;
  chimeraVolleyBioCores: number;
  chimeraNextIsBioCore: boolean;
  chimeraReflectedTimer: number;
  chimeraReflectedCount: number;
  // v7.0 / v8.0 World-Space Telegraph Metadata
  telegraphKind?: EnemyTelegraphKind;
  telegraphTargetX?: number;
  telegraphTargetY?: number;
  telegraphDir?: Direction;
  telegraphAngle?: number;
  telegraphRange?: number;
  telegraphRadius?: number;
  telegraphWidth?: number;
  telegraphHeight?: number;
  telegraphUnparryable: boolean;
  rollerBouncePreview?: VoltaicRollerBouncePreview;
  showShockwaveArrows?: boolean;
  shockwaveArrowSpan?: number;
}

export interface ActiveWaveBeacon {
  spawn: EnemySpawnPoint;
  x: number;
  y: number;
  timer: number;
  duration: number;
  wave: number;
}

export interface DamageOptions {
  rawDamage: number;
  knockback: Vec2;
  hitstopMs: number;
  shakeIntensity: number;
  facing: Direction;
  sourceX: number;
  guaranteedCrit: boolean;
  breaksShield: boolean;
  isHeavy: boolean;
  canTriggerProcs: boolean;
  isDeflected?: boolean;
  deflectedSwingId?: string;
  swingStaggerCap?: number;
  isToxicCanister?: boolean;
  hitbox?: AttackHitbox;
  isChargeAttack?: boolean;
  isMorphAttack?: boolean;
  attackDir?: AttackDirection;
  staggerPower?: number;
  triggersDimensionalCut?: boolean;
  poiseDamage?: number;
  bonusChainJumps?: number;
  activeWeaponMods?: ReadonlySet<WeaponModId>;
  noHitstun?: boolean;
  noKnockback?: boolean;
  /** v1.1 Skill-inherent bonus damage % added into unified bonusPool */
  bonusDamagePct?: number;
  /** v1.1 Skill-inherent bonus crit chance (subject to global 75% cap) */
  bonusCritChance?: number;
  /** v1.1 Secondary/derived proc damage (already derived from finalDamage / fixed base; skips bonusPool & crit re-multiply) */
  isSecondaryProc?: boolean;
}

export interface EnemyContext {
  readonly bus: EventBus;
  enemies: EnemyRuntime[];
  projectiles: ProjectileEntity[];
  laserBeams: LaserBeamState[];
  readonly arcTickTimers: WeakMap<ProjectileEntity, number>;
  readonly poolTickTimers: WeakMap<ProjectileEntity, number>;
  readonly wakeTickTimers: WeakMap<ProjectileEntity, number>;
  readonly ionTrailTickTimers: WeakMap<ProjectileEntity, number>;
  readonly projectileSourceEnemy: WeakMap<ProjectileEntity, EnemyRuntime>;
  readonly eruptedPillars: WeakSet<ProjectileEntity>;
  readonly eruptedHazards: WeakSet<ProjectileEntity>;
  readonly groundWaveOverhang: WeakMap<ProjectileEntity, number>;
  readonly swingBossStaggerAccum: Map<string, number>;
  readonly unparryableRejectedSwings: WeakMap<ProjectileEntity, Set<string>>;
  readonly enemyDashArcCooldown: Map<string, number>;
  stormOverloadArcHitCounter: number;
  /** v1.1 Internal cooldown (0.45s) for Rail Hammer sky lightning strikes */
  hammerThunderCooldown: number;
  readonly pendingWaveSpawns: Map<number, EnemySpawnPoint[]>;
  activeWaveBeacons: ActiveWaveBeacon[];
  currentWave: number;
  totalWaves: number;
  heatLevel: OverclockHeatLevel;
  lastActiveWeaponMods: ReadonlySet<WeaponModId> | undefined;
  currentRoom: RoomInstance | null;
  currentRoomId: string;
  currentEnemyMoveResult: PhysicsMoveResult | null;
  roomClearEmitted: boolean;
  entitySeq: number;
  projSeq: number;
  beamSeq: number;

  // Cross-module delegates
  activatePogoOverloadCounter(enemy: EnemyRuntime, player: Player): void;
  applyAcidTick(
    enemy: EnemyRuntime,
    damage: number,
    player: Player,
    modifiers: ComputedBuildModifiers,
  ): void;
  applyHorizontalLungeTelegraph(
    enemy: EnemyRuntime,
    room: RoomInstance,
    dir: Direction,
    bodyDisplacement: number,
    hitboxForwardOverhang: number,
  ): void;
  applyPlayerHit(
    enemy: EnemyRuntime | undefined,
    player: Player,
    amount: number,
    kbDir: Direction,
    noKnockback?: boolean,
  ): boolean;
  applyVoltaicRollerChargeTelegraph(
    enemy: EnemyRuntime,
    room: RoomInstance,
    rollSpeed: number,
  ): void;
  armNextChimeraThrow(
    boss: EnemyRuntime,
    playerCenter: Vec2,
    isFirstThrow: boolean,
  ): void;
  castAimLine(room: RoomInstance, from: Vec2, toward: Vec2): Vec2;
  clearEnemyTelegraph(enemy: EnemyRuntime): void;
  clearSeraphPrisms(boss: EnemyRuntime): void;
  clearTelegraphMeta(enemy: EnemyRuntime): void;
  commitUnparryableShotOutcome(enemy: EnemyRuntime, wasUnparryable: boolean): void;
  computeDeceleratedDisplacement(
    v0: number,
    vTarget: number,
    decel: number,
    duration: number,
  ): number;
  computeTelegraphDuration(
    enemy: EnemyRuntime,
    baseSec: number,
    floorSec?: number,
    useCooldownMult?: boolean,
  ): number;
  damageEnemy(
    enemy: EnemyRuntime,
    opts: DamageOptions,
    player: Player,
    modifiers: ComputedBuildModifiers,
  ): 'hit' | 'parried' | 'ignored';
  deflectEnemyProjectile(
    proj: ProjectileEntity,
    deflectInputFacing: Direction,
    player: Player,
    modifiers: ComputedBuildModifiers,
    hitbox?: AttackHitbox,
  ): void;
  emitUnparryableAlert(enemy: EnemyRuntime, x: number, y: number): void;
  findFloorYBelow(room: RoomInstance, worldX: number, startY: number): number;
  flipRollerStunned(enemy: EnemyRuntime, recoilVx: number, recoilVy: number): void;
  getEffectiveSpeedMult(enemy: EnemyRuntime): number;
  getEnemyActiveDangerRect(enemy: EnemyRuntime): AABB | null;
  getLaserBeamRect(beam: LaserBeamState): AABB;
  handleEnemyKill(
    enemy: EnemyRuntime,
    player: Player,
    modifiers: ComputedBuildModifiers,
  ): void;
  handleLethalDamage(
    enemy: EnemyRuntime,
    player: Player,
    modifiers: ComputedBuildModifiers,
  ): void;
  hasMeleeLineOfSight(
    room: RoomInstance,
    playerBounds: AABB,
    playerCenter: Vec2,
    enemy: EnemyRuntime,
  ): boolean;
  isLedgeOrSpikeAhead(room: RoomInstance, enemy: EnemyRuntime, dir: Direction): boolean;
  isSafeTeleportRect(
    room: RoomInstance,
    x: number,
    y: number,
    w: number,
    h: number,
  ): boolean;
  releasePylonShields(pylon: EnemyRuntime): void;
  removeLaserBeam(beamId?: string): void;
  resetEnemyToIdleState(enemy: EnemyRuntime): void;
  resolveEnemyPhysics(
    enemy: EnemyRuntime,
    dt: number,
    room: RoomInstance,
    opts?: PhysicsMoveOptions,
  ): PhysicsMoveResult;
  rollUnparryableShot(
    enemy: EnemyRuntime,
    chance: number,
    requireFirstNormal: boolean,
  ): boolean;
  scaledDamage(enemy: EnemyRuntime, baseDamage: number): number;
  spawnAcidPool(
    room: RoomInstance,
    impactX: number,
    impactY: number,
    owner: 'player' | 'enemy',
    sourceEnemy?: EnemyRuntime,
  ): void;
  spawnAmbientEnemy(spawn: EnemySpawnPoint, room: RoomInstance): void;
  startAntiAirTelegraph(enemy: EnemyRuntime, playerCenter: Vec2, fast?: boolean): void;
  stepGroundMobility(
    enemy: EnemyRuntime,
    dt: number,
    room: RoomInstance,
    dirToPlayer: Direction,
    dx: number,
    dy: number,
    speed: number,
    isHeavy: boolean,
    playerCenter: Vec2,
  ): boolean;
  stepGroundedEnemyPhysics(
    enemy: EnemyRuntime,
    dt: number,
    room: RoomInstance,
    isHeavy: boolean,
  ): PhysicsMoveResult;
  triggerBossPhase2(boss: EnemyRuntime): void;
  triggerChainLightning(
    origin: EnemyRuntime,
    critDamage: number,
    player: Player,
    modifiers: ComputedBuildModifiers,
    maxTargetsOverride?: number,
  ): void;
  triggerPoiseWakeup(
    enemy: EnemyRuntime,
    room: RoomInstance,
    playerCenter: Vec2,
    playerAlive: boolean,
  ): void;
  triggerSmallStormArcChain(
    origin: EnemyRuntime,
    arcDamage: number,
    player: Player,
    modifiers: ComputedBuildModifiers,
  ): void;
  tryTriggerAntiAir(
    enemy: EnemyRuntime,
    playerCenter: Vec2,
    playerAlive: boolean,
  ): boolean;
  updateAntiAirStates(
    enemy: EnemyRuntime,
    dt: number,
    player: Player,
    playerBounds: AABB,
    playerCenter: Vec2,
    playerAlive: boolean,
  ): boolean;
}

export const CHAIN_LIGHTNING_RANGE = 185;
export const DASH_ARC_TICK_SEC = DASH_ARC_CONFIG.ENEMY_HIT_COOLDOWN_SEC;
export const PLASMA_WAKE_TICK_SEC = 0.32;
export const ION_TRAIL_TICK_SEC = 0.26;
export const VOLATILE_COUNTDOWN_SEC = 0.75;
export const VOLATILE_BLAST_RADIUS = 64;
export const VOLATILE_BLAST_DAMAGE = 24;
export const ACID_FLASK_GRAVITY = 680;
export const POISON_CANISTER_GRAVITY = 660;
export const ACID_POOL_WIDTH = 54;
export const ACID_POOL_HEIGHT = 10;
export const AEGIS_SHIELD_DURATION_SEC = 3.8;
export const AEGIS_MAX_TARGETS = 3;
export const FROST_PULSE_EXPAND_SEC = FROST_MATRIX_CONFIG.EXPAND_DURATION_SEC;
export const SERAPH_STAGGER_THRESHOLD = 120;
export const ENEMY_TRAP_DAMAGE_COOLDOWN_SEC = COMBAT.PLAYER_HURT_INVULN_MS / 1000;
export const TRAP_SCAN_EPS = 0.001;
export const TRAP_SPIKE_INSET_X = 3;
export const TRAP_SPIKE_INSET_TOP = 6;
// v8.0 Shared exact physics/telegraph calibration constants
export const VOLTAIC_ROLLER_ROLL_DURATION_SEC = 1.4;
export const BOSS_V09_CHARGE_SPEED = 475;
export const BOSS_V09_CHARGE_DURATION_SEC = 0.95;
export const BOSS_V09_SLAM_SHOCKWAVE_RADIUS = 95;
export const BOSS_CHIMERA_SLAM_SHOCKWAVE_RADIUS = 102;

export const ALL_ELITE_AFFIXES: readonly EliteAffix[] = [
  'overclocked',
  'armored',
  'volatile',
  'vampiric',
  'frost_matrix',
];

export const ELITE_NAME_PREFIX: Record<EliteAffix, string> = {
  overclocked: '[超频]',
  armored: '[重装]',
  volatile: '[裂变]',
  vampiric: '[噬血]',
  frost_matrix: '[寒霜]',
};

export const NON_DEFLECTABLE_PROJECTILES: ReadonlySet<ProjectileKind> = new Set<ProjectileKind>([
  'acid_pool',
  'flame_jet',
  'gravity_well',
  'poison_geyser',
  'seraph_judgment',
  'frost_ring',
  'plasma_wake',
  'ion_trail',
  'thunder_bolt',
  'tremor_pillar',
]);

export const STATIONARY_OR_PASSTHROUGH_PROJECTILES: ReadonlySet<ProjectileKind> = new Set<ProjectileKind>([
  'dash_arc',
  'tremor_pillar',
  'acid_pool',
  'gravity_well',
  'poison_geyser',
  'seraph_judgment',
  'plasma_wake',
  'ion_trail',
  'frost_ring',
  'thunder_bolt',
]);

export function isBossType(type: EnemyType): boolean {
  return type === 'boss_v09' || type === 'boss_chimera' || type === 'boss_seraph';
}

export function isAgileAntiAirType(type: EnemyType): boolean {
  return (
    type === 'scrap_stalker' ||
    type === 'cyber_ronin' ||
    type === 'phase_assassin'
  );
}

export function isHeavyAntiAirType(type: EnemyType): boolean {
  return (
    type === 'riot_enforcer' ||
    type === 'flame_purifier' ||
    type === 'voltaic_roller'
  );
}

export function isAntiAirEnemyType(type: EnemyType): boolean {
  return isAgileAntiAirType(type) || isHeavyAntiAirType(type);
}

export function randomInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

export function getBossPhase2Ratio(type: EnemyType): number {
  if (type === 'boss_chimera') return ENEMY_STATS.boss_chimera.phase2Ratio;
  if (type === 'boss_seraph') return ENEMY_STATS.boss_seraph.phase2Ratio;
  return ENEMY_STATS.boss_v09.phase2Ratio;
}


export function isSolidOrLockedTile(tile: TileType): boolean {
  return isSolidTile(tile) || tile === TileType.LockedDoor;
}

export function isHorizontalBlockingTile(tile: TileType): boolean {
  return (
    tile === TileType.Solid ||
    tile === TileType.CrackedWall ||
    tile === TileType.LockedDoor ||
    tile === TileType.LaserGate
  );
}

export function getCenterOf(e: { x: number; y: number; w: number; h: number }): Vec2 {
  return { x: e.x + e.w * 0.5, y: e.y + e.h * 0.5 };
}

export function moveToward(current: number, target: number, maxDelta: number): number {
  if (Math.abs(target - current) <= maxDelta) return target;
  return current + Math.sign(target - current) * maxDelta;
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

