// ============================================================================
// NEON REMNANT v8.0 — Shared Domain Contracts (Phase 1 Locked)
// Do NOT modify this file from parallel Swarm workers without coordinator approval.
// ============================================================================

export interface Vec2 {
  x: number;
  y: number;
}

export interface AABB {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type Direction = 1 | -1;

export type DoorSide = 'left' | 'right' | 'top' | 'bottom';

/** v5.0 Three-Act Campaign Biomes */
export type BiomeId = 'wasteland' | 'refinery' | 'spire';
export type ActNumber = 1 | 2 | 3;

export interface BiomeDef {
  id: BiomeId;
  act: ActNumber;
  name: string;
  subtitle: string;
  bossType: EnemyType;
  bossName: string;
  accentColor: string;
  secondaryColor: string;
  skyTop: string;
  skyBottom: string;
  steelDark: string;
  steelMid: string;
  steelLight: string;
}

/**
 * Tile grid cell types (32x32 logical grid).
 * ASCII template legend (v5.0):
 *   '.' -> Empty
 *   '#' -> Solid wall / floor
 *   '=' -> One-way platform (drop through via Down or Down + Jump)
 *   '|' -> Red laser gate (blocks & damages unless Player is Phase Dashing)
 *   '%' -> Cracked wall (breakable ONLY by Rail Hammer)
 *   '^' -> Acid / electric floor hazard spikes
 *   '!' -> Jump Pad (electromagnetic launcher, vy = -610, resets air jump & dash)
 *   '~' -> Crumble Floor (shakes 0.50s on step, breaks, reforms after 2.4s)
 *   (runtime) LockedDoor -> Solid combat lockdown barrier (Phase Dash CANNOT pass)
 * Spawn markers in templates (converted to Empty tiles at build time):
 *   'S' -> Player spawn
 *   '1' -> Scrap Stalker (Act I+)
 *   '2' -> Sniper Drone (Act I+)
 *   '3' -> Riot Enforcer (Act I+)
 *   '4' -> Acid Bomber (Act I+)
 *   '5' -> Voltaic Roller (Act I+)
 *   '6' -> Phase Assassin (Act I+)
 *   '7' -> Aegis Pylon (Act I+)
 *   '8' -> Spore Kamikaze (Act II)
 *   '9' -> Flame Purifier (Act II)
 *   't' -> Rail Turret (Act II/III)
 *   'r' -> Cyber Ronin (Act III)
 *   'g' -> Gravity Weaver (Act III)
 *   'm' -> Necrotech Medibot (Act III)
 *   'B' -> Act I Boss: V-09 Arbiter
 *   'M' -> Act II Boss: CHIMERA-04
 *   'Z' -> Act III Boss: SERAPH-PRIME
 *   'C' -> Relic Chest / Chip Pod
 *   'X' -> Cursed Relic Chest (costs 25% HP or spawns 2 elite guards -> guaranteed Epic + shards)
 *   'K' -> Trial Obelisk (45s 3-wave ambush -> free weapon +1 Lv & high-tier relic chest)
 *   'F' -> Weapon Forge Anvil (attach per-run Weapon Mod)
 *   'A' -> Ability Rune Altar
 *   'T' -> Hub Upgrade Terminal
 *   'P' -> Data Shop Pedestal
 *   'H' -> Nano Heal Pod
 *   'O' -> Dungeon Entry Portal
 *   '<' '>' 'U' 'D' -> Door opening anchors (Left / Right / Top / Bottom)
 */
export enum TileType {
  Empty = 0,
  Solid = 1,
  OneWay = 2,
  LaserGate = 3,
  CrackedWall = 4,
  HazardSpike = 5,
  LockedDoor = 6,
  JumpPad = 7,
  CrumbleFloor = 8,
}

/** v5.0 Runtime state of a single '~' Crumble Floor tile */
export interface CrumbleTileState {
  col: number;
  row: number;
  state: 'intact' | 'shaking' | 'broken';
  timer: number;
}

export type RoomType =
  | 'hub'
  | 'combat'
  | 'elite'
  | 'relic'
  | 'shop'
  | 'secret'
  | 'altar'
  | 'boss'
  | 'trial'
  | 'forge';

export type WeaponId = 'neon_blade' | 'rail_hammer';

/** v8.0 Charge Evolution tier (Lv.1 初式 -> Lv.2 二阶·残月重奏 -> Lv.3 三阶·次元满月奥义) */
export type ChargeEvolutionLevel = 1 | 2 | 3;

export interface ChargeEvolutionTierDef {
  level: ChargeEvolutionLevel;
  name: string;
  title: string;
  shortEffect: string;
  description: string;
  accentColor: string;
  /** Additive charge speed bonus (0 / +0.20 / +0.35) */
  chargeSpeedBonus: number;
  /** Blade 180° half-moon cleave range scale (1.0 / 1.22 / 1.38) */
  cleaveRangeMult: number;
  /** Lv.2+: spawns delayed cyan-violet phantom echo cleave */
  cleaveHasEcho: boolean;
  cleaveEchoDelaySec: number;
  cleaveEchoDamageRatio: number;
  /** Lv.3: crimson-cyan dual full moon visual & expanded cleave */
  cleaveDualFullMoon: boolean;
  /** Lv.3: triggers delayed dimensional slash on hit targets */
  cleaveTriggersDimCut: boolean;
  cleaveDimCutDelaySec: number;
  cleaveDimCutDamageRatio: number;
  /** Blade rising crescent wave size scale (1.0 / 1.25 / 1.40) */
  risingWaveSizeMult: number;
  /** Lv.2+: rising wave leaves ionized burn trail */
  risingWaveIonTrail: boolean;
  /** Lv.3: rising wave launches twin crossed giant waves */
  risingWaveTwinCross: boolean;
  /** Hammer shockwave range & damage multipliers (1.0 / 1.25 / 1.38+) */
  hammerShockwaveRangeMult: number;
  hammerShockwaveDamageMult: number;
  /** Lv.3: Hammer landing spawns twin high-voltage orbital lightning pillars */
  hammerSpawnsTwinLightningPillars: boolean;
  hammerLightningPillarDamageMult: number;
  /** Base shard cost to upgrade INTO this level (0 for Lv.1) */
  upgradeBaseCost: number;
}

export interface ChargeEvolutionOffer {
  currentLevel: ChargeEvolutionLevel;
  targetLevel: Exclude<ChargeEvolutionLevel, 1>;
  title: string;
  name: string;
  shortEffect: string;
  description: string;
  cost: number;
  accentColor: string;
}

/** v5.0 / v8.0 Per-run Weapon Forge Anvil modification traits & Charge Evolution Cores */
export type WeaponModId =
  | 'blade_phantom_wave'
  | 'blade_twin_crescent'
  | 'blade_crimson_iai'
  | 'hammer_plasma_wake'
  | 'hammer_aegis_charge'
  | 'hammer_orbital_strike'
  | 'charge_core_lv2'
  | 'charge_core_lv3';

export interface WeaponModDef {
  id: WeaponModId;
  weaponId: WeaponId;
  name: string;
  description: string;
  shortEffect: string;
  cost: number;
  accentColor: string;
  /** v8.0 True for universal Forge items (e.g. Charge Evolution Cores affecting both Blade & Hammer) */
  appliesToAllWeapons?: boolean;
  /** v8.0 True for 蓄力奥义升阶核心 Forge mod entries */
  isChargeEvolutionCore?: boolean;
  /** v8.0 Target ChargeEvolutionLevel unlocked when forged */
  targetChargeLevel?: ChargeEvolutionLevel;
}

/** v2.5 Katana ZERO-style scabbard stance state */
export type KatanaStance = 'sheathed' | 'drawn';

/** v2.5 Directional melee attack axis (up/down active for neon_blade only) */
export type AttackDirection = 'left' | 'right' | 'up' | 'down';

export type AbilityId = 'thruster_jump' | 'phase_dash';

/** v5.0 Full Enemy & Boss roster (13 regular + 3 Act Bosses = 16 total) */
export type EnemyType =
  | 'scrap_stalker'
  | 'sniper_drone'
  | 'riot_enforcer'
  | 'acid_bomber'
  | 'voltaic_roller'
  | 'phase_assassin'
  | 'aegis_pylon'
  | 'spore_kamikaze'
  | 'flame_purifier'
  | 'rail_turret'
  | 'cyber_ronin'
  | 'gravity_weaver'
  | 'necrotech_medibot'
  | 'boss_v09'
  | 'boss_chimera'
  | 'boss_seraph';

/** v5.0 Codex tactical entry metadata per enemy/boss */
export interface EnemyCodexMeta {
  type: EnemyType;
  biome: BiomeId;
  isBoss: boolean;
  title: string;
  codename: string;
  description: string;
  tacticalTip: string;
}

/** v5.0 Elite enemy modifier affixes (5 total) */
export type EliteAffix =
  | 'overclocked'
  | 'armored'
  | 'volatile'
  | 'vampiric'
  | 'frost_matrix';

/** v4.0 Active player input device kind for dynamic prompts & vibration gating */
export type InputDeviceKind = 'keyboard' | 'gamepad' | 'touch';

// ============================================================================
// v5.0 FULL CUSTOM KEYBINDING & GAMEPAD REMAPPING CONTRACTS
// ============================================================================

/** All 11 keyboard/mouse rebindable actions (dual-slot: [primary, secondary | null]) */
export type BindableAction =
  | 'move_left'
  | 'move_right'
  | 'move_up'
  | 'move_down'
  | 'jump'
  | 'attack'
  | 'dash'
  | 'swap_weapon'
  | 'use_flask'
  | 'interact'
  | 'pause';

/**
 * Dual-slot code binding tuple: [primaryCode, secondaryCode | null].
 * Codes are KeyboardEvent.code (e.g. 'KeyA', 'Space', 'ShiftLeft') or
 * mouse codes: 'Mouse0' (LMB), 'Mouse1' (RMB), 'Mouse2' (MMB), 'Mouse3' (Side1), 'Mouse4' (Side2).
 */
export type BindingSlot = [string, string | null];

export type KeyBindingsConfig = Record<BindableAction, BindingSlot>;

/** 6 standard gamepad rebindable gameplay actions */
export type GamepadBindableAction =
  | 'jump'
  | 'attack'
  | 'dash'
  | 'swap_weapon'
  | 'use_flask'
  | 'interact';

/** Standard gamepad button identifiers supported for remapping */
export type GamepadButtonId =
  | 'A'
  | 'B'
  | 'X'
  | 'Y'
  | 'LB'
  | 'RB'
  | 'LT'
  | 'RT'
  | 'Back'
  | 'L3'
  | 'R3';

export type GamepadBindingsConfig = Record<GamepadBindableAction, GamepadButtonId>;

export type KeybindPresetId = 'wasd_default' | 'arrows_classic';

export interface KeybindSwapResult {
  success: boolean;
  reason?: 'reserved' | 'empty_primary' | 'invalid';
  swappedAction?: BindableAction;
  swappedSlot?: 0 | 1;
  swappedCode?: string | null;
  message?: string;
}

export interface GamepadBindSwapResult {
  success: boolean;
  swappedAction?: GamepadBindableAction;
  swappedButton?: GamepadButtonId;
  message?: string;
}

// ============================================================================
// WORLD, INTERACTABLES & ROOM CONTRACTS
// ============================================================================

export type InteractableType =
  | 'terminal'
  | 'portal'
  | 'chest'
  | 'altar'
  | 'shop_item'
  | 'heal_pod'
  | 'cursed_chest'
  | 'trial_obelisk'
  | 'weapon_anvil'
  | 'stage_portal';

/** v6.0 Neon Abyss style 4-tier probabilistic room-clear chest tiers */
export type ChestTier = 'supply' | 'standard' | 'golden' | 'epic';

export interface ChestTierDef {
  tier: ChestTier;
  level: 1 | 2 | 3 | 4;
  name: string;
  subtitle: string;
  accentColor: string;
  glowColor: string;
  choiceCount: 0 | 2 | 3;
}

export interface RelicChoiceModalOptions {
  title?: string;
  subtitle?: string;
  tier?: ChestTier;
  choiceCount?: 2 | 3;
  freeWeaponUpgrade?: {
    weaponId: WeaponId;
    name: string;
    currentLevel: number;
  };
}

export interface InteractableEntity {
  id: string;
  type: InteractableType;
  /** Top-left world pixel position inside the room */
  x: number;
  y: number;
  w: number;
  h: number;
  used: boolean;
  label: string;
  promptKey: string;
  cost?: number;
  abilityId?: AbilityId;
  relicId?: string;
  healAmount?: number;
  weaponUpgradeId?: WeaponId;
  /** v5.0 Target act for post-boss stage_portal warp */
  targetAct?: ActNumber;
  /** v5.0 True for cursed chest & high-tier rewards */
  highTier?: boolean;
  /** v5.0 Trial obelisk active / completed state */
  trialActive?: boolean;
  trialCompleted?: boolean;
  /** v6.0 4-tier room-clear drop pod chest metadata & drop animation state */
  chestTier?: ChestTier;
  isDropPod?: boolean;
  dropAnimTimer?: number;
  dropAnimDuration?: number;
}

export interface DoorConnection {
  side: DoorSide;
  targetRoomId: string;
  targetSide: DoorSide;
  /** Trigger volume at room border */
  rect: AABB;
  /** Safe player spawn position (top-left of player hitbox) when arriving via this door */
  entryPoint: Vec2;
  locked: boolean;
  requiresAbility?: AbilityId;
}

export interface RoomBlueprint {
  id: string;
  name: string;
  subtitle?: string;
  type: RoomType;
  /** v5.0 Optional biome tag (defaults to 'wasteland' when omitted) */
  biome?: BiomeId;
  /** Width in 32px tiles (>= 20) */
  cols: number;
  /** Height in 32px tiles (>= 12) */
  rows: number;
  /** Supported door sides carved into this template */
  openings: DoorSide[];
  /** Exactly `rows` strings, each of length `cols` */
  grid: string[];
  /** Optional Metroidvania progression tag */
  gateTag?: 'none' | 'thruster_jump' | 'phase_dash' | 'rail_hammer';
}

export interface EnemySpawnPoint {
  type: EnemyType;
  /** World pixel center-bottom position of the spawn tile */
  x: number;
  y: number;
  /** v4.0 1-based combat wave index (default 1) */
  wave?: number;
  /** v4.0 optional elite affix applied to this enemy */
  eliteAffix?: EliteAffix;
}

/** v4.0 Pre-spawn teleport beacon for multi-wave reinforcement telegraph */
export interface WaveBeacon {
  x: number;
  y: number;
  enemyType: EnemyType;
  eliteAffix?: EliteAffix;
  /** 0..1 progress through 0.9s spawn telegraph */
  progress: number;
}

/** v4.0 Door cell coordinates toggled to TileType.LockedDoor during combat lockdown */
export interface LockdownTileAnchor {
  col: number;
  row: number;
  side: DoorSide;
  originalTile: TileType;
}

export interface RoomInstance {
  id: string;
  blueprintId: string;
  name: string;
  subtitle?: string;
  type: RoomType;
  /** v5.0 Biome theme & act number (defaults to wasteland / 1) */
  biome?: BiomeId;
  act?: ActNumber;
  /** Coordinates in the world minimap graph */
  gridX: number;
  gridY: number;
  cols: number;
  rows: number;
  /** Pixel width = cols * TILE_SIZE */
  width: number;
  /** Pixel height = rows * TILE_SIZE */
  height: number;
  /** Mutable [row][col] tile matrix */
  tiles: TileType[][];
  brokenTiles: Set<string>;
  /** v5.0 Mutable runtime state of '~' CrumbleFloor tiles keyed by "col,row" */
  crumbleTiles?: Map<string, CrumbleTileState>;
  doors: DoorConnection[];
  /** Default player spawn (top-left of player hitbox) */
  playerSpawn: Vec2;
  enemySpawns: EnemySpawnPoint[];
  interactables: InteractableEntity[];
  visited: boolean;
  cleared: boolean;
  hasTreasure: boolean;
  hasSecret: boolean;
  isBossRoom: boolean;
  isHub: boolean;
  depth: number;
  /** v4.0 Door anchor tiles replaced with TileType.LockedDoor while room is locked down */
  lockdownTiles?: LockdownTileAnchor[];
  /** v4.0 True while room doors are physically sealed with LockedDoor tiles */
  lockdownActive?: boolean;
  /** v4.0 Total enemy waves configured for this room (1..3) */
  totalWaves?: number;
  /** v4.0 True for dedicated elite challenge rooms */
  isEliteRoom?: boolean;
  /** v5.0 Trial room 3-wave ambush spawn templates */
  trialSpawns?: EnemySpawnPoint[];
}

export interface WorldGraph {
  seed: number;
  /** v5.0 Act number (1..3) & biome theme */
  act?: ActNumber;
  biome?: BiomeId;
  hubRoomId: string;
  startRoomId: string;
  bossRoomId: string;
  rooms: Map<string, RoomInstance>;
  orderedRoomIds: string[];
}

// ============================================================================
// WEAPONS, RELICS & SYNERGIES
// ============================================================================

export interface WeaponAttackStep {
  name: string;
  damageMult: number;
  startupMs: number;
  activeMs: number;
  recoveryMs: number;
  /** Offset from player center (x is mirrored by facing) */
  hitboxOffset: Vec2;
  hitboxSize: Vec2;
  /** Knockback velocity (x is mirrored by facing) */
  knockback: Vec2;
  /** Forward velocity impulse during active frames */
  lungeVx: number;
  hitstopMs: number;
  shakeIntensity: number;
  isCrit?: boolean;
  breaksShield?: boolean;
  breaksCrackedWall?: boolean;
  spawnsShockwave?: boolean;
  /** v1.5 visual slash style identifier */
  slashStyle?: SlashStyle;
  /** v1.5 right-facing tangent angle in radians (mirrored via PI - angle when facing -1) */
  tangentAngle?: number;
  /** v4.0 poise damage inflicted on enemy poise/posture gauge */
  poiseDamage?: number;
  /** v8.0 Multi-hit strike count within active window (default 1; 2 for Blade Hit 4 X-cross slash) */
  hitCount?: number;
  /** v8.0 Interval in ms between multi-hit strikes within activeMs (e.g. 56ms for Hit 4) */
  multiHitIntervalMs?: number;
  /** v8.0 Secondary slash style for multi-hit steps (e.g. 'blade_combo_4_b') */
  secondarySlashStyle?: SlashStyle;
  /** v8.0 Secondary slash tangent angle in radians for multi-hit steps */
  secondaryTangentAngle?: number;
  /** v8.0 True if hitbox wraps 360° around the player (e.g. Blade Hit 3 spin) */
  is360Spin?: boolean;
  /** v8.0 True if finisher triggers residual dimensional slash lines (e.g. Blade Hit 5) */
  spawnsResidualDimLines?: boolean;
  /** v8.0 True if recovery uses dedicated Chiburi flick pose (e.g. Blade Hit 5) */
  hasChiburiRecover?: boolean;
  /** v8.0 True if this step is a combo finisher */
  isFinisher?: boolean;
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  shortName: string;
  description: string;
  baseDamage: number;
  color: string;
  comboResetMs: number;
  steps: WeaponAttackStep[];
}

export type RelicRarity = 'common' | 'rare' | 'epic';

/** v5.0 Four dual-relic synergy resonance IDs */
export type RelicSynergyId =
  | 'storm_overload'
  | 'aegis_juggernaut'
  | 'sky_phantom'
  | 'rail_cataclysm';

export interface RelicSynergyDef {
  id: RelicSynergyId;
  name: string;
  requiredRelics: [string, string];
  description: string;
  shortEffect: string;
  accentColor: string;
}

export interface ComputedBuildModifiers {
  damageMult: number;
  attackSpeedMult: number;
  critChance: number;
  critDamageMult: number;
  backstabBonus: number;
  dashCooldownMult: number;
  dashLeavesArc: number;
  critChainCount: number;
  killShieldGain: number;
  maxShieldBonus: number;
  doubleJumpShockwave: number;
  lowHpOverclock: number;
  heavyAftershock: number;
  shardBonusMult: number;
  shardHealAmount: number;
  postDashGuaranteedCrit: boolean;
  acidDotStacks: number;
  maxHpBonus: number;
  /** v3.0 charge speed multiplier (base 1.0, stacks additively) */
  chargeSpeedMult: number;
  /** v3.0 bonus damage ratio on charged release skills (base 0) */
  chargeDamageBonus: number;
  /** v3.0 aerial down-slash pogo refreshes Phase Dash cooldown immediately */
  pogoResetsDash: boolean;
  /** v3.0 bonus damage ratio on aerial down-slash / post-pogo strikes (base 0) */
  pogoDamageBonus: number;
  /** v3.0 bonus damage ratio on Quick-Swap Morph Attacks (base 0) */
  morphAttackBonus: number;

  // v5.0 Expanded build specialization & synergy modifiers
  /** Poise damage multiplier (base 1.0) */
  poiseDamageMult: number;
  /** Stacks of electromagnetic nova burst on enemy poise break (base 0) */
  poiseBreakNova: number;
  /** Extra homing split projectiles emitted on bullet deflection (0 = normal 1, >0 = 3-way split) */
  deflectSplitCount: number;
  /** Bonus damage ratio on deflected bullets (base 0) */
  deflectDamageBonus: number;
  /** Rising crescent wave width multiplier bonus (base 0) */
  risingWaveWidthBonus: number;
  /** Rising crescent wave leaves lingering ion trail damage zone */
  risingWaveIonTrail: boolean;
  /** Stacks of lightning bolts summoned by Hammer charged slam (base 0) */
  hammerLightningStacks: number;
  /** Damage reduction ratio while wielding Rail Hammer (base 0, capped 0.45) */
  hammerDamageReduction: number;
  /** Bonus damage ratio on mid-air attacks (base 0) */
  airComboDamageBonus: number;
  /** Bonus damage ratio per 50 shards held (legacy transition field, default 0) */
  shardGreedBonusPer50: number;
  /** v6.0 Bonus damage ratio per 80 shards held (base 0, capped by ECONOMY.GREED_PROTOCOL_MAX_BONUS) */
  shardGreedBonusPer80: number;
  /** v6.0 HP recovered on opening any supply/relic chest (base 0) */
  chestOpenHealAmount: number;
  /** Healing effectiveness multiplier from meta & relics (base 1.0) */
  healEfficiencyMult: number;
  /** Shop price discount ratio (0..0.45) */
  shopDiscountRatio: number;
  /** Rare/Epic chip roll weight bias (0..1) */
  rareDropBias: number;
  /** HP recovered on enemy poise break or finisher kill (base 0) */
  finisherHealAmount: number;
  /** Shield gained on Phase Dash activation (base 0) */
  dashShieldGain: number;
  /** Bonus attack speed specifically for Neon Blade (base 0) */
  bladeComboSpeedBonus: number;
  /** Bonus poise multiplier specifically for Rail Hammer (base 1.0) */
  hammerPoiseMult: number;
  /** v8.0 Active Charge Evolution level (1 = 初式, 2 = 二阶·残月重奏, 3 = 三阶·次元满月奥义) */
  chargeLevel: ChargeEvolutionLevel;
  /** v8.0 Additive Charge Evolution level bonus from relics (e.g. charge_evolution_core) */
  chargeLevelBonus: number;
  /** Active dual-relic synergy IDs currently unlocked this run */
  activeSynergies: RelicSynergyId[];
}

export interface RelicDef {
  id: string;
  name: string;
  description: string;
  shortEffect: string;
  rarity: RelicRarity;
  accentColor: string;
  iconKey: string;
  maxStacks: number;
  modifiers: Partial<Omit<ComputedBuildModifiers, 'activeSynergies'>>;
}

// ============================================================================
// COMBAT HITBOXES, ACTION COMBO, PROJECTILES & LASERS
// ============================================================================

/** v7.0 Action Combo Rank tiers: D (1-9), C (10-19), B (20-29), A (30-39), S (40-50) */
export type ComboRank = '' | 'D' | 'C' | 'B' | 'A' | 'S';

export interface ComboRankTierDef {
  rank: Exclude<ComboRank, ''>;
  minStacks: number;
  maxStacks: number;
  label: string;
  accentColor: string;
}

export interface AttackHitbox {
  id: string;
  source: 'player' | 'enemy';
  rect: AABB;
  damage: number;
  knockback: Vec2;
  hitstopMs: number;
  shakeIntensity: number;
  facing: Direction;
  weaponId?: WeaponId;
  comboStep?: number;
  slashStyle?: SlashStyle;
  /** World-space slash tangent angle in radians for directional hit sparks & cut line */
  slashAngle?: number;
  isCrit?: boolean;
  isFinisher?: boolean;
  breaksShield?: boolean;
  breaksCrackedWall?: boolean;
  isHeavy?: boolean;
  isDashSlash?: boolean;
  isAirSlash?: boolean;
  canDeflect?: boolean;
  attackDir?: AttackDirection;
  isDrawSlash?: boolean;
  pogoTriggered?: boolean;
  isAltSwing?: boolean;
  isChargeAttack?: boolean;
  isFullCharge?: boolean;
  isMorphAttack?: boolean;
  staggerPower?: number;
  triggersDimensionalCut?: boolean;
  poiseDamage?: number;
  /** v7.0 Unique per-swing identifier linking multi-projectile deflects, capacitor cost & boss stagger cap */
  swingId?: string;
  /** v7.0 Elapsed active duration of this hitbox in seconds */
  activeElapsedSec?: number;
  /** v7.0 Front active parry window duration in seconds (0.048s for katana swings) */
  parryWindowSec?: number;
  /** v7.0 True while activeElapsedSec is within the active parry window */
  inParryWindow?: boolean;
  /** v7.0 Number of projectiles deflected by this swing (uncapped per swing) */
  deflectCount?: number;
  /** v7.0 True once this swing has consumed its 1 deflect capacitor cell */
  capacitorConsumed?: boolean;
  /** v7.0 True once this swing confirms a hit on an enemy or deflects a projectile (prevents whiff penalty) */
  hitConfirmed?: boolean;
  /** v7.0 True once this swing granted its per-swing deflection combo gain */
  comboGained?: boolean;
  /** v7.0 Cumulative Boss stagger already dealt by projectiles reflected during this swing (capped at 24) */
  deflectedBossStaggerAccum?: number;
  /** v8.0 Charge evolution level active for this attack (1 | 2 | 3) */
  chargeLevel?: ChargeEvolutionLevel;
  /** v8.0 True if this hitbox is a delayed Lv.2/Lv.3 phantom echo half-moon cleave */
  isPhantomEcho?: boolean;
  /** v8.0 8-way dash-slash normalized thrust vector */
  dashDirX?: number;
  dashDirY?: number;
  /** v8.0 True once a downward/diag-down 8-way dash-slash triggered its vy=-285 air bounce */
  dashBounceTriggered?: boolean;
  /** v8.0 True for 360° surround spin swings (Blade Hit 3 / Hammer Air Spin) */
  is360Spin?: boolean;
  /** v8.0 Multi-hit sub-strike index & total hits (e.g. Blade Hit 4 X-cross slash: 0/2 -> 1/2) */
  multiHitIndex?: number;
  multiHitTotal?: number;
  /** v8.0 Hammer air spin slam phase markers */
  isHammerAirSpin?: boolean;
  isHammerAirSlam?: boolean;
  /** v1.1 Skill-inherent bonus crit chance (subject to global 75% cap) */
  bonusCritChance?: number;
  /** v1.1 Secondary/derived proc hitbox (skips bonusPool & crit re-multiply) */
  isSecondaryProc?: boolean;
  hitEntityIds: Set<string>;
}

export type ProjectileKind =
  | 'sniper_bolt'
  | 'plasma_orb'
  | 'shockwave'
  | 'boss_wave'
  | 'dash_arc'
  | 'chain_bolt'
  | 'crescent_wave'
  | 'tremor_pillar'
  | 'surge_wave'
  | 'acid_flask'
  | 'acid_pool'
  // v5.0 New Enemy, Boss & Weapon Mod Projectiles
  | 'flame_jet'
  | 'turret_plasma'
  | 'gravity_orb'
  | 'gravity_well'
  | 'poison_canister'
  | 'poison_geyser'
  | 'seraph_crescent'
  | 'seraph_meteor'
  | 'seraph_judgment'
  | 'phantom_wave'
  | 'plasma_wake'
  | 'frost_ring'
  | 'thunder_bolt'
  // v8.0 Charge Evolution Lv.2/Lv.3 Projectiles
  | 'ion_trail'
  | 'orbital_pillar';

export interface ProjectileEntity {
  id: string;
  owner: 'player' | 'enemy';
  kind: ProjectileKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  damage: number;
  color: string;
  life: number;
  maxLife: number;
  piercing?: boolean;
  breaksShield?: boolean;
  breaksCrackedWall?: boolean;
  deflected?: boolean;
  deflectedCrit?: boolean;
  canDeflect?: boolean;
  triggersDimensionalCut?: boolean;
  delayTimer?: number;
  pillarIndex?: number;
  facing?: Direction;
  isChargeAttack?: boolean;
  staggerPower?: number;
  poiseDamage?: number;
  gravity?: number;
  rotRad?: number;
  /** v5.0 Homing acceleration for deflected split bolts or gravity_orb */
  homingStrength?: number;
  /** v5.0 Slow factor (0..1) applied to player inside gravity_well / frost_ring */
  slowFactor?: number;
  /** v5.0 True if deflected poison canister should detonate for bonus Boss stagger */
  isToxicCanister?: boolean;
  /** v6.0 Fine-grained projectile proc/hitstun/ground-hugging controls */
  canTriggerProcs?: boolean;
  noHitstun?: boolean;
  noKnockback?: boolean;
  isGroundWave?: boolean;
  /** v7.0 Explicit unparryable flag (e.g. CHIMERA-04 dark-red bio-core canister) */
  unparryable?: boolean;
  /** v7.0 True for CHIMERA-04 unparryable dark-red bio-core projectile */
  bioCore?: boolean;
  /** v7.0 Owning enemy ID for cap/cleanup tracking (e.g. gravity_well max 1 per weaver, frost_ring) */
  ownerId?: string;
  /** v7.0 Active visual & ring-band collision radius in px (frost_ring / gravity_well) */
  ringRadius?: number;
  /** v7.0 Half-thickness of ring-band collision shell in px (frost_ring) */
  ringBandHalfWidth?: number;
  /** v7.0 Inward pull speed in px/s applied to player inside gravity_well (45 px/s) */
  pullSpeed?: number;
  /** v7.0 Collapse pulse damage dealt when gravity_well expires (no contact knockback damage) */
  collapsePulseDamage?: number;
  /** v7.0 Internal guard so gravity_well end-of-life collapse pulse triggers once */
  collapseTriggered?: boolean;
  /** v7.0 Originating player swingId for deflected projectiles (single-swing Boss stagger cap) */
  deflectedSwingId?: string;
  /** v7.0 Maximum Boss stagger budget shared across projectiles reflected by the same swing (24) */
  swingStaggerCap?: number;
  /** v8.0 Charge evolution tier governing projectile size/visuals (1 | 2 | 3) */
  chargeLevel?: ChargeEvolutionLevel;
  /** v8.0 Cross slant angle in radians for Lv.3 rising wave twin crossed giant waves */
  crossAngleRad?: number;
  /** v1.1 Skill-inherent bonus damage % added into unified bonusPool */
  bonusDamagePct?: number;
  /** v1.1 Skill-inherent bonus crit chance (subject to global 75% cap) */
  bonusCritChance?: number;
  /** v1.1 Secondary/derived proc projectile (skips bonusPool & crit re-multiply) */
  isSecondaryProc?: boolean;
  hitIds: Set<string>;
}

/** v7.0 Ground / circle hazard projectile kinds & alias for clarity */
export type HazardZoneKind =
  | 'gravity_well'
  | 'frost_ring'
  | 'acid_pool'
  | 'poison_geyser'
  | 'plasma_wake';

export type HazardZone = ProjectileEntity;

export interface LaserBeamState {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  thickness: number;
  phase: 'telegraph' | 'active' | 'fade';
  progress: number;
  damage: number;
  color: string;
}

// ============================================================================
// PLAYER POSES, VFX & TIMESCALE CONTRACTS
// ============================================================================

export type PlayerAnimState =
  | 'idle'
  | 'run'
  | 'jump'
  | 'fall'
  | 'wall_slide'
  | 'dash'
  | 'attack_blade'
  | 'attack_hammer'
  | 'hurt'
  | 'dead';

export type AttackPhase = 'none' | 'windup' | 'active' | 'recover';

export type SlashStyle =
  | 'blade_cleave_down'
  | 'blade_reverse_up'
  | 'blade_iai_lunge'
  // v8.0 5-Hit Cyber Katana Combo styles
  | 'blade_combo_1'
  | 'blade_combo_2'
  | 'blade_combo_3'
  | 'blade_combo_4_a'
  | 'blade_combo_4_b'
  | 'blade_combo_5'
  | 'blade_air_slash'
  | 'blade_air_slash_alt'
  | 'blade_dash_slash'
  /** v8.0 8-Way Dash-Slash directional thrust smear */
  | 'blade_dash_slash_8way'
  | 'blade_up_slash'
  | 'blade_up_slash_alt'
  | 'blade_down_slash'
  | 'blade_down_slash_alt'
  | 'blade_morph_slash'
  | 'blade_charge_iai'
  /** v8.0 Blade 180° Half-Moon Cleave (Lv.1 / Lv.2 Echo / Lv.3 Dual Full Moon) */
  | 'blade_charge_cleave'
  | 'blade_charge_cleave_echo'
  | 'blade_charge_cleave_lv3'
  | 'blade_charge_rising'
  | 'blade_charge_meteor'
  | 'hammer_slam'
  /** v8.0 Hammer Hit 2 sweeping rising oblique cleave */
  | 'hammer_rising_cleave'
  | 'hammer_morph_slam'
  | 'hammer_charge_quake'
  /** v8.0 Hammer aerial 360° spin & landing meteor slam */
  | 'hammer_air_spin'
  | 'hammer_air_slam';

export type PlayerPoseKey =
  | 'idle'
  | 'run'
  | 'jumpUp'
  | 'jumpApex'
  | 'doubleJumpFlip'
  | 'fall'
  | 'wallSlide'
  | 'dash'
  | 'idleDrawn'
  | 'runDrawn'
  | 'jumpUpDrawn'
  | 'jumpApexDrawn'
  | 'doubleJumpFlipDrawn'
  | 'fallDrawn'
  | 'wallSlideDrawn'
  | 'dashDrawn'
  | 'hurtDrawn'
  | 'blade1Windup'
  | 'blade1Active'
  | 'blade1Recover'
  | 'blade2Windup'
  | 'blade2Active'
  | 'blade2Recover'
  | 'blade3Windup'
  | 'blade3Active'
  | 'blade3Recover'
  // v8.0 Blade Hit 4 (X-cross) & Hit 5 (Finisher + Chiburi)
  | 'blade4Windup'
  | 'blade4Active'
  | 'blade4Recover'
  | 'blade5Windup'
  | 'blade5Active'
  | 'blade5Chiburi'
  | 'airSlash'
  | 'airSlashAlt'
  | 'dashSlash'
  // v8.0 8-Way Dash-Slash directional poses (mirrored via facing for left/right diagonals)
  | 'dashSlashUp'
  | 'dashSlashDown'
  | 'dashSlashDiagUp'
  | 'dashSlashDiagDown'
  | 'bladeUpSlash'
  | 'bladeUpSlashAlt'
  | 'bladeDownSlash'
  | 'bladeDownSlashAlt'
  | 'bladeMorphSlash'
  | 'bladeChargeHold'
  // v8.0 Blade free-movement charge run (6f), charge air (2f) & 180° half-moon cleave (3f)
  | 'bladeChargeRun'
  | 'bladeChargeAir'
  | 'bladeChargeCleave'
  | 'bladeChargeRelease'
  | 'bladeChargeUpRelease'
  | 'bladeChargeDownRelease'
  | 'sheathe'
  | 'hammerIdle'
  | 'hammerRun'
  | 'hammerJump'
  | 'hammerFall'
  | 'hammerWallSlide'
  | 'hammerDash'
  | 'hammerDoubleJumpFlip'
  | 'hammerHurt'
  | 'hammerWindup'
  | 'hammerActive'
  | 'hammerRecover'
  // v8.0 Hammer 2-Hit Combo (Hit 2 rising oblique cleave) & Air Spin Slam (4f spin + 2f meteor dive)
  | 'hammer2Windup'
  | 'hammer2Active'
  | 'hammer2Recover'
  | 'hammerAirSpin'
  | 'hammerAirDive'
  | 'hammerMorphSlam'
  | 'hammerChargeHold'
  | 'hammerChargeRelease'
  | 'hurt'
  | 'dead';

export type AfterimageTint = 'cyan' | 'magenta' | 'amber';

export type MotionFxKind =
  | 'stop_dust'
  | 'wall_slide_spark'
  | 'scarf_dust'
  | 'run_blade_spark'
  | 'hammer_charge'
  | 'blade_charge'
  | 'hammer_overcharge'
  | 'dash_burst'
  // v8.0 Nano-Flask emerald mist, Hit 5 Chiburi flick spark & Lv.2/Lv.3 echo aura
  | 'flask_mist'
  | 'chiburi_spark'
  | 'charge_echo_aura';

export interface PlayerSpriteProvider {
  getPlayerTintedFrame(
    pose: PlayerPoseKey,
    frameIndex: number,
    tint: AfterimageTint,
  ): HTMLCanvasElement;
}

export interface TimeScaleStepResult {
  realDt: number;
  simDt: number;
  timeScale: number;
  inHitstop: boolean;
  inSlowMo: boolean;
  devSlowMoActive: boolean;
}

export interface ITimeScaleController {
  triggerHitstop(durationMs: number): void;
  triggerSlowMo(scale: number, durationMs: number, recoverMs?: number): void;
  toggleDevSlowMo(): boolean;
  setDevSlowMo(enabled: boolean): void;
  isDevSlowMo(): boolean;
  update(realDt: number): TimeScaleStepResult;
  getTimeScale(): number;
  isInHitstop(): boolean;
  reset(resetDev?: boolean): void;
  destroy(): void;
}

export interface IChromaticAberrationFX {
  trigger(durationMs: number, intensityPx?: number): void;
  update(realDt: number): void;
  isActive(): boolean;
  getCurrentOffsetPx(): number;
  apply(ctx: CanvasRenderingContext2D, sourceCanvas: HTMLCanvasElement): void;
  reset(): void;
  destroy(): void;
}

// ============================================================================
// INPUT, SETTINGS & CONTROL CONTROLLER CONTRACTS
// ============================================================================

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  downPressed: boolean;
  downAnalogDrop: boolean;
  moveAxisX: number;
  moveAxisY: number;
  activeDevice: InputDeviceKind;
  jumpHeld: boolean;
  jumpPressed: boolean;
  jumpReleased: boolean;
  attackPressed: boolean;
  attackHeld: boolean;
  attackReleased: boolean;
  dashPressed: boolean;
  swapWeaponPressed: boolean;
  /** v8.0 Edge-triggered Nano-Flask heal input ('use_flask') */
  useFlaskPressed: boolean;
  interactPressed: boolean;
  pausePressed: boolean;
  slowMoTogglePressed: boolean;
}

export interface UINavInput {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  confirm: boolean;
  cancel: boolean;
  pause: boolean;
  tabPrev?: boolean;
  tabNext?: boolean;
  activeDevice: InputDeviceKind;
}

export type TouchScalePreset = 'compact' | 'normal' | 'large';

export interface ControlSettings {
  rumbleEnabled: boolean;
  touchControlsMode: 'auto' | 'always' | 'off';
  touchScale: TouchScalePreset;
}

export interface ControlSettingsController {
  getSettings(): ControlSettings;
  setRumbleEnabled(enabled: boolean): void;
  setTouchControlsMode(mode: 'auto' | 'always' | 'off'): void;
  setTouchScale(scale: TouchScalePreset): void;
  getActiveDevice(): InputDeviceKind;
  isGamepadConnected(): boolean;
  getGamepadName(): string;

  // v5.0 Full Custom Keybind & Gamepad Remap API
  getKeyBindings(): KeyBindingsConfig;
  setKeyBinding(
    action: BindableAction,
    slot: 0 | 1,
    code: string | null,
  ): KeybindSwapResult;
  applyKeybindPreset(preset: KeybindPresetId): void;
  resetKeyBindings(): void;

  getGamepadBindings(): GamepadBindingsConfig;
  setGamepadBinding(
    action: GamepadBindableAction,
    button: GamepadButtonId,
  ): GamepadBindSwapResult;
  resetGamepadBindings(): void;

  /** Suspend menu hotkeys / UI nav while capturing a new key, mouse button, or gamepad button */
  setCaptureMode(active: boolean): void;
  isCaptureMode(): boolean;

  /** Dynamic human-readable display key/button label for HUD, prompts, title & pause screen */
  getActionDisplayLabel(action: BindableAction, device?: InputDeviceKind): string;
  getCodeDisplayLabel(code: string | null): string;
  getGamepadButtonLabel(button: GamepadButtonId): string;
  getControlHintSummary(device?: InputDeviceKind): string;
  onBindingsChanged(listener: () => void): () => void;
}

// ============================================================================
// ENTITY SNAPSHOTS
// ============================================================================

export interface PlayerSnapshot {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: Direction;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  activeWeapon: WeaponId;
  comboStep: number;
  weaponLevel: Record<WeaponId, number>;
  unlockedAbilities: AbilityId[];
  dashCooldown: number;
  dashCooldownMax: number;
  isDashing: boolean;
  isInvulnerable: boolean;
  invulnTimer: number;
  grounded: boolean;
  wallSliding: boolean;
  wallDir: -1 | 0 | 1;
  airJumpsLeft: number;
  animState: PlayerAnimState;
  animTime: number;
  hitFlashTimer: number;
  postDashCritReady: boolean;
  shards: number;
  kills: number;
  relics: Array<{ id: string; stacks: number }>;
  pose?: PlayerPoseKey;
  poseFrame?: number;
  attackPhase?: AttackPhase;
  attackPhaseProgress?: number;
  scaleX?: number;
  scaleY?: number;
  tiltRad?: number;
  scarfNodes?: ReadonlyArray<Vec2>;
  isSheathing?: boolean;
  sheatheProgress?: number;
  visorTrail?: ReadonlyArray<Vec2>;
  katanaStance?: KatanaStance;
  attackDir?: AttackDirection;
  sheatheTimer?: number;
  hammerCooldown?: number;
  dashDirX?: number;
  dashDirY?: number;
  isCharging?: boolean;
  chargeRatio?: number;
  chargeFull?: boolean;
  chargeWeapon?: WeaponId;
  isChargeReleasing?: boolean;
  isMorphAttacking?: boolean;
  morphWindowActive?: boolean;
  /** v1.1 Global weapon swap cooldown & max duration */
  weaponSwapCooldown?: number;
  weaponSwapCooldownMax?: number;
  chargeCooldown?: number;
  chargeCooldownMax?: number;
  chargeCooldownReadyFlash?: number;
  /** v5.0 Slow status timer from Gravity Weaver / Frost Matrix */
  slowTimer?: number;
  /** v5.0 Super-armor / Aegis Hammer charge active */
  superArmorActive?: boolean;
  /** v6.0 Phase Barrier defensive graze cooldown, room proc budget & temp shield decay */
  phaseBarrierCooldown?: number;
  phaseBarrierCooldownMax?: number;
  phaseBarrierProcsLeft?: number;
  phaseBarrierMaxProcs?: number;
  tempShieldBonus?: number;
  /** v7.0 Action Combo state (0..50 stacks, D/C/B/A/S rank, +0.7%/stack up to 1.35x) */
  actionCombo?: number;
  actionComboFloat?: number;
  actionComboMax?: number;
  comboRank?: ComboRank;
  comboHoldTimer?: number;
  comboHoldMax?: number;
  comboDamageMult?: number;
  consecutiveWhiffs?: number;
  /** v7.0 3-Cell Deflect Capacitor & front-48ms active parry window */
  deflectCapacitor?: number;
  deflectCapacitorMax?: number;
  inParryWindow?: boolean;
  /** v8.0 Nano-Flask charges & cooldown state */
  flaskCharges?: number;
  flaskMaxCharges?: number;
  flaskCooldown?: number;
  flaskCooldownMax?: number;
  /** v8.0 Charge Evolution tier (1 | 2 | 3) */
  chargeLevel?: ChargeEvolutionLevel;
  /** v8.0 8-Way Dash-Slash thrust vector & world angle (radians) */
  dashSlashAngle?: number;
  dashSlashDirX?: number;
  dashSlashDirY?: number;
  /** v8.0 Hammer aerial spin-slam & Katana Hit 5 Chiburi flags */
  isHammerAirSpinning?: boolean;
  isHammerAirDiving?: boolean;
  isChiburiRecovering?: boolean;
  /** v1.0.0 Built-in Cheat Mode 1 HP undying lock flag */
  cheatUndying?: boolean;
}

export type EnemyTelegraphKind =
  | 'exclaim'
  | 'aim_line'
  | 'slam'
  | 'laser'
  | 'charge'
  | 'acid'
  | 'roll'
  | 'teleport'
  | 'pulse'
  | 'parry'
  | 'flame'
  | 'gravity'
  | 'heal'
  | 'explode'
  | 'judgment'
  | 'anti_air'
  // v7.0 World-space telegraph kinds
  | 'frost_charge'
  | 'counter_windup'
  | 'canopy_discharge'
  | 'blink_ambush'
  | 'spore_lock'
  | 'bio_core';

/** v8.0 Voltaic Roller real raycast & wall-bounce trajectory preview data */
export interface VoltaicRollerBouncePreview {
  /** World X start of the primary roll trajectory */
  startX: number;
  /** Floor Y level of the roll trajectory */
  floorY: number;
  /** Primary travel direction (1 = right, -1 = left) */
  primaryDir: Direction;
  /** Real raycast primary roll distance to wall or max range (px) */
  primaryDistance: number;
  /** True when raycast hits a solid wall within roll distance */
  hasWallBounce: boolean;
  /** World-space wall impact point (present when hasWallBounce is true) */
  wallBouncePoint?: Vec2;
  /** Rebound direction after hitting the wall (-primaryDir) */
  bounceDir?: Direction;
  /** Remaining rebound roll distance after wall impact (px, wall-clamped) */
  bounceDistance?: number;
}

/** v7.0 / v8.0 Strongly-typed world-space telegraph & rework timer fields shared across EnemyRuntime & EnemySnapshot */
export interface EnemyTelegraphMeta {
  /** World-space telegraph visual kind (mirrors or refines telegraphType) */
  telegraphKind?: EnemyTelegraphKind;
  telegraphTargetX?: number;
  telegraphTargetY?: number;
  telegraphDir?: Direction;
  telegraphAngle?: number;
  telegraphRange?: number;
  telegraphRadius?: number;
  telegraphWidth?: number;
  telegraphHeight?: number;
  /**
   * Explicit unparryable telegraph flag: side-mounted dark-red/gold spiked diamond `!`
   * draws on ALL unparryable telegraphs including `aim_line`, `bio_core`, `boss_v09` fan bolts & `rail_turret`.
   */
  telegraphUnparryable?: boolean;
  /** v8.0 Voltaic Roller real raycast & wall-bounce trajectory preview */
  rollerBouncePreview?: VoltaicRollerBouncePreview;
  /** v8.0 Boss leap-slam outward shockwave arrows (`<< >>`) indicator */
  showShockwaveArrows?: boolean;
  /** v8.0 Optional outward shockwave arrow span from landing bracket edges (px) */
  shockwaveArrowSpan?: number;
}

export interface EnemyV7StateFields extends EnemyTelegraphMeta {
  /** Poise break wakeup hyperarmor timer (1.15s, 80% poise DR, hitstun-immune, 100% HP dmg) */
  poiseWakeupTimer?: number;
  poiseWakeupMax?: number;
  /** Frost Matrix shrinking charge telegraph (0.75s, radius 54 -> 14px) */
  frostChargeTimer?: number;
  frostChargeMax?: number;
  /** Gravity Weaver cast telegraph (0.85s) & target world coordinates */
  gravityCastTimer?: number;
  gravityCastMax?: number;
  gravityTargetX?: number;
  gravityTargetY?: number;
  /** Phase Assassin / Boss Seraph blink ambush arrival coordinates */
  blinkTargetX?: number;
  blinkTargetY?: number;
  /** Cyber Ronin / Boss Seraph parry counter windup flash window (0.28s) */
  counterWindupTimer?: number;
  counterWindupMax?: number;
  /** Boss V-09 Overhead Canopy Discharge (2 pogos or 0.85s hover -> 0.45s telegraph) */
  canopyChargeTimer?: number;
  canopyChargeMax?: number;
  pogoCount?: number;
  overheadHoverTimer?: number;
  /** Spore Kamikaze proximity lock-in explosion windup (0.35s, 48px radius) */
  sporeLockTimer?: number;
  sporeLockMax?: number;
}

export interface EnemySnapshot extends EnemyV7StateFields {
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
  state: string;
  animTime: number;
  hitFlashTimer: number;
  telegraphTimer: number;
  telegraphType?: EnemyTelegraphKind;
  aimTarget?: Vec2;
  bossPhase?: 1 | 2;
  acidTimer: number;
  dead: boolean;
  hitJitterTimer?: number;
  hitJitterX?: number;
  hitJitterY?: number;
  hitOutlineTimer?: number;
  scaleX?: number;
  scaleY?: number;
  telegraphProgress?: number;
  shieldBlockTimer?: number;
  staggerTimer?: number;
  staggerGauge?: number;
  staggerMax?: number;
  poise?: number;
  maxPoise?: number;
  showPoiseBar?: boolean;
  poiseBrokenTimer?: number;
  eliteAffix?: EliteAffix;
  aegisShielded?: boolean;
  aegisTethers?: Vec2[];
  phaseAlpha?: number;
  volatileProgress?: number;
  /** v5.0 Cyber Ronin / Seraph-Prime frontal parry stance active */
  parryStance?: boolean;
  /** v5.0 Spore Kamikaze knocked into live flying bomb state */
  launchedBomb?: boolean;
  /** v5.0 Necrotech Medibot green nano-heal tether target world pos */
  healTetherTarget?: Vec2;
  /** v5.0 Frost Matrix elite pulse ring visual progress (0..1) */
  frostPulseProgress?: number;
  /** v5.0 Seraph-Prime floating prism laser emitters */
  prismNodes?: Vec2[];
  /** v5.0 Seraph-Prime phase 2 glowing neon wings */
  wingsActive?: boolean;
  /** v6.0 Remaining anti-air overload/pogo-immunity shock shell timer (sec) */
  antiAirOverloadTimer?: number;
}

// ============================================================================
// AUDIO, MENUS, META PROGRESSION, CODEX & OVERCLOCK HEAT
// ============================================================================

export interface AudioMixerSettings {
  masterVolume: number;
  sfxVolume: number;
  ambientVolume: number;
  muted: boolean;
}

export interface AudioMixerController {
  getSettings(): AudioMixerSettings;
  setMasterVolume(value: number): void;
  setSfxVolume(value: number): void;
  setAmbientVolume(value: number): void;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
}

export type OverclockHeatLevel = 0 | 1 | 2 | 3;

export interface OverclockHeatDef {
  level: OverclockHeatLevel;
  name: string;
  subtitle: string;
  enemyHpMult: number;
  enemySpeedMult: number;
  eliteChanceBonus: number;
  shardRewardMult: number;
  /** v7.0 Alias equal to shardRewardMult ([1.0, 1.08, 1.16, 1.25]) */
  shardMult: number;
  accentColor: string;
}

export interface CodexSaveData {
  enemyKills: Partial<Record<EnemyType, number>>;
  discoveredEnemies: EnemyType[];
  discoveredRelics: string[];
  discoveredSynergies: RelicSynergyId[];
}

export interface PauseMenuState {
  inDungeonRun: boolean;
  roomName: string;
  activeWeapon: WeaponId;
  relicCount: number;
  /** v5.0 Campaign act, biome, heat, active synergies & weapon mods */
  act?: ActNumber;
  biome?: BiomeId;
  heatLevel?: OverclockHeatLevel;
  activeSynergies?: RelicSynergyDef[];
  activeWeaponMods?: WeaponModDef[];
  ownedRelics?: Array<{ relic: RelicDef; stacks: number }>;
  /** v8.0 Active Charge Evolution tier (1 | 2 | 3) */
  chargeLevel?: ChargeEvolutionLevel;
  /** v9.0 Live shards & Nano-Flask summary for Pause Build tab */
  shards?: number;
  flaskCharges?: number;
  flaskMaxCharges?: number;
  /** v1.0.0 Built-in Cheat Mode live toggle status */
  cheatModeEnabled?: boolean;
  /** v1.1 Live build combat stats summary for Pause Build tab transparency */
  buildStats?: {
    totalDamageMult: number;
    critChance: number;
    critDamageMult: number;
    attackSpeedMult: number;
    chargeSpeedMult: number;
  };
}

export interface PauseMenuCallbacks {
  onResume: () => void;
  onRestartRun: () => void;
  onReturnHub: () => void;
  /** v5.0 Optional shortcuts to open Keybinds or Codex directly from Pause Menu */
  onOpenKeybinds?: () => void;
  onOpenCodex?: () => void;
  /** v1.0.0 Request toggling Cheat Mode (opens "菜就多练" or mid-run abort confirm) */
  onRequestToggleCheatMode?: (desiredEnabled: boolean) => void;
}

/** v5.0 6 Permanent Cryo-Hub upgrades */
export type MetaUpgradeId =
  | 'max_hp'
  | 'base_atk'
  | 'start_shards'
  | 'max_shield'
  | 'nano_heal'
  | 'market_vip';

export interface MetaUpgradeDef {
  id: MetaUpgradeId;
  name: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  valuePerLevel: number;
  unit: string;
}

export interface MetaSaveData {
  version: number;
  shards: number;
  unlockedAbilities: AbilityId[];
  upgrades: Record<MetaUpgradeId, number>;
  bestDepth: number;
  /** v5.0 Deepest campaign act reached (1..3) */
  bestAct: ActNumber;
  bossDefeatedCount: number;
  totalRuns: number;
  totalKills: number;
  /** v5.0 Selected Overclock Heat difficulty level (0..3) */
  heatLevel: OverclockHeatLevel;
  /** v5.0 Highest Overclock Heat level with a full Act III clear (-1 if none) */
  highestHeatCleared: number;
  /** v5.0 Persistent Holographic Codex tracking */
  codex: CodexSaveData;
  /** v7.0 One-time balance update economy wipe migration flag */
  v7EconomyWipeApplied?: boolean;
}

export type GamePhase =
  | 'title'
  | 'settings'
  | 'playing'
  | 'relic_choice'
  | 'hub_terminal'
  | 'shop'
  | 'forge'
  | 'codex'
  | 'keybinds'
  | 'heat_select'
  | 'dead'
  | 'victory'
  | 'paused';

export interface RunSummary {
  victory: boolean;
  roomsExplored: number;
  enemiesKilled: number;
  shardsEarned: number;
  bossDefeated: boolean;
  durationSec: number;
  relicsCollected: number;
  /** v5.0 Extended campaign summary stats */
  actReached?: ActNumber;
  bossesDefeated?: number;
  heatLevel?: OverclockHeatLevel;
  heatShardMult?: number;
  synergiesTriggered?: number;
  weaponModsCount?: number;
  /** v6.0 Separated in-run shard earnings vs heat settlement bonus & flawless room count */
  inRunShardsEarned?: number;
  heatBonusShards?: number;
  totalSettlementShards?: number;
  flawlessRoomsCleared?: number;
  /** v1.0.0 True if Cheat Mode was active at any point during this run (blocks meta shard & honor settlement) */
  cheatUsed?: boolean;
}

/** v7.0 / v8.0 Black-Market 4-Slot shop offer categories */
export type ShopOfferKind =
  | 'relic'
  | 'weapon_upgrade'
  | 'weapon_mod'
  | 'charge_evolution'
  | 'flask_refill'
  | 'heal'
  | 'shield'
  | 'purge';

/** v8.0 Optional player context passed to BuildSystem shop generation/reroll */
export interface ShopGenerateContext {
  flaskCharges?: number;
  flaskMaxCharges?: number;
}

export interface ShopItemOffer {
  id: string;
  kind: ShopOfferKind;
  title: string;
  description: string;
  cost: number;
  accentColor: string;
  relicId?: string;
  weaponId?: WeaponId;
  /** v7.0 Weapon Forge Mod ID for slot 3 ('weapon_mod') */
  weaponModId?: WeaponModId;
  /** v8.0 Target Charge Evolution tier (2 | 3) for 'charge_evolution' offers */
  chargeEvolutionTargetLevel?: Exclude<ChargeEvolutionLevel, 1>;
  /** v8.0 Nano-Flask charges added by 'flask_refill' offers (default 1) */
  flaskRefillAmount?: number;
  healAmount?: number;
  /** v7.0 Immediate shield restore amount for 'shield' / 'purge' offers */
  shieldAmount?: number;
  /** v7.0 Permanent run maxShield bonus granted by 'shield' overcharge offer */
  maxShieldBonus?: number;
  /** v7.0 Permanent run maxHp bonus granted by 'purge' stabilizer offer */
  maxHpBonus?: number;
  /** v7.0 True if purchasing cleanses slow/status debuffs ('purge') */
  cleansesStatus?: boolean;
  /** v7.0 0-based shop slot index (0..3) */
  slotIndex?: number;
  purchased: boolean;
}

/** v5.0 Portrait & read-only Codex provider passed to Overlays.showCodex() */
export interface CodexViewContext {
  saveData: MetaSaveData;
  allRelics: readonly RelicDef[];
  allSynergies: readonly RelicSynergyDef[];
  getEnemyPortrait: (type: EnemyType) => string | null;
}

// ============================================================================
// EVENT BUS MAP
// ============================================================================

export interface GameEventMap {
  'player:jump': { x: number; y: number; isDoubleJump: boolean; isWallJump: boolean };
  'player:land': { x: number; y: number; impactSpeed: number; isDownDashSlam?: boolean };
  'player:dash': {
    x: number;
    y: number;
    facing: Direction;
    leavesArc: boolean;
    dirX?: number;
    dirY?: number;
  };
  'player:attack': {
    x: number;
    y: number;
    facing: Direction;
    weaponId: WeaponId;
    comboStep: number;
    isCrit: boolean;
    slashStyle?: SlashStyle;
    tangentAngle?: number;
    groundY?: number;
    grounded?: boolean;
    attackDir?: AttackDirection;
    isDrawSlash?: boolean;
    scabbardX?: number;
    scabbardY?: number;
    isAltSwing?: boolean;
    isChargeRelease?: boolean;
    chargeRatio?: number;
    isMorphAttack?: boolean;
    /** v8.0 Charge evolution level, phantom echo, 8-way dash-slash, 360° spin & multi-hit cues */
    chargeLevel?: ChargeEvolutionLevel;
    isPhantomEcho?: boolean;
    dashDirX?: number;
    dashDirY?: number;
    is360Spin?: boolean;
    multiHitIndex?: number;
    spawnsResidualDimLines?: boolean;
  };
  'player:attack_windup': {
    x: number;
    y: number;
    facing: Direction;
    weaponId: WeaponId;
    comboStep: number;
    durationMs: number;
  };
  'player:afterimage': {
    x: number;
    y: number;
    facing: Direction;
    pose: PlayerPoseKey;
    frameIndex: number;
    tint: AfterimageTint;
    lifeMs?: number;
    scaleX?: number;
    scaleY?: number;
    tiltRad?: number;
    alpha?: number;
  };
  'player:move_fx': {
    kind: MotionFxKind;
    x: number;
    y: number;
    dir?: Direction;
    color?: string;
    intensity?: number;
  };
  'player:weapon_swap': {
    weaponId: WeaponId;
    x?: number;
    y?: number;
    facing?: Direction;
  };
  'player:hurt': {
    damage: number;
    shieldAbsorbed: number;
    hp: number;
    maxHp: number;
    x: number;
    y: number;
    knockbackDir: Direction;
  };
  'player:heal': { amount: number; x: number; y: number };
  'player:die': { x: number; y: number };
  'player:ability_unlock': { abilityId: AbilityId; x: number; y: number };
  'enemy:hit': {
    enemyId: string;
    enemyType: EnemyType;
    x: number;
    y: number;
    damage: number;
    isCrit: boolean;
    isBackstab: boolean;
    blocked: boolean;
    shieldBroken: boolean;
    hitstopMs: number;
    shakeIntensity: number;
    facing: Direction;
    slashAngle?: number;
    weaponId?: WeaponId;
    comboStep?: number;
    isHeavy?: boolean;
    isFinisher?: boolean;
    impactX?: number;
    impactY?: number;
    isDot?: boolean;
    isChargeAttack?: boolean;
    isMorphAttack?: boolean;
    attackDir?: AttackDirection;
    isStaggerBreak?: boolean;
    poiseBroken?: boolean;
  };
  'enemy:kill': {
    enemyId: string;
    enemyType: EnemyType;
    x: number;
    y: number;
    shardDrop: number;
    isBoss: boolean;
    eliteAffix?: EliteAffix;
  };
  'enemy:telegraph': {
    enemyId: string;
    enemyType: EnemyType;
    x: number;
    y: number;
    kind: EnemyTelegraphKind;
  };
  'boss:phase_change': {
    bossId: string;
    bossType?: EnemyType;
    phase: 2;
    x: number;
    y: number;
  };
  'combat:hitstop': { durationMs: number };
  'combat:slowmo': { scale: number; durationMs: number; recoverMs?: number };
  'combat:shockwave': { x: number; y: number; radius: number; color: string };
  'combat:chain_lightning': { from: Vec2; to: Vec2; damage: number };
  'vfx:slash_cut': {
    x: number;
    y: number;
    angle: number;
    length?: number;
    color?: string;
    durationMs?: number;
  };
  'vfx:ground_crack': {
    x: number;
    y: number;
    facing: Direction;
    width?: number;
    color?: string;
    durationMs?: number;
  };
  'vfx:chromatic': { durationMs: number; intensityPx: number };
  'camera:shake': { intensity: number; durationMs: number; dirX?: number; dirY?: number };
  'world:wall_broken': { col: number; row: number; x: number; y: number };
  'world:laser_pass': { x: number; y: number };
  'world:room_enter': {
    roomId: string;
    roomName: string;
    roomType: RoomType;
    subtitle?: string;
    biome?: BiomeId;
    act?: ActNumber;
  };
  'world:room_clear': {
    roomId: string;
    flawless?: boolean;
    chestTier?: ChestTier | null;
    chestX?: number;
    chestY?: number;
  };
  'world:chest_spawn': {
    x: number;
    y: number;
    tier: ChestTier;
    flawless?: boolean;
  };
  'world:chest_open': {
    x: number;
    y: number;
    tier: ChestTier;
  };
  'world:room_flawless': {
    roomId: string;
    x: number;
    y: number;
  };
  'pickup:shards': { amount: number; x: number; y: number };
  'pickup:relic': { relic: RelicDef; stacks: number };
  'ui:toast': { text: string; color?: string; durationMs?: number };
  'audio:laser_fire': { isBoss: boolean; x?: number; y?: number; phase?: 'telegraph' | 'active' };
  'audio:ui_click': { pitch?: number };

  // v2.0 Cyber-Samurai & High-DPI Overlay events
  'combat:bullet_deflected': {
    x: number;
    y: number;
    vx: number;
    vy: number;
    projectileId: string;
    facing: Direction;
    damage: number;
    /** v7.0 Originating katana swing ID & batch count for multi-deflect swings */
    swingId?: string;
    deflectedCountInSwing?: number;
  };
  'player:sheathe_start': { x: number; y: number; facing: Direction };
  'player:sheathe_glint': { x: number; y: number; facing: Direction };
  'ui:world_prompt': {
    visible: boolean;
    worldX: number;
    worldY: number;
    key: string;
    label: string;
    cost?: number;
    accentColor?: string;
  };
  'vfx:floating_text': {
    x: number;
    y: number;
    text: string;
    color: string;
    size?: 'sm' | 'md' | 'lg' | 'xl';
    lifeMs?: number;
    vy?: number;
    accentColor?: string;
  };

  // v2.5 Action Closure & UI audio events
  'player:draw_slash': {
    x: number;
    y: number;
    facing: Direction;
    attackDir: AttackDirection;
  };
  'player:pogo_bounce': {
    x: number;
    y: number;
    facing: Direction;
    source: 'enemy' | 'bullet';
  };
  'audio:ui_nav': { index?: number; pitch?: number };
  'audio:ui_confirm': { kind?: 'relic' | 'shop' | 'upgrade' | 'default' };

  // v3.0 / v8.0 Charge, Morph & Boss Stagger events
  'player:charge_start': {
    x: number;
    y: number;
    facing: Direction;
    weaponId: WeaponId;
    maxChargeSec: number;
    chargeLevel?: ChargeEvolutionLevel;
  };
  'player:charge_full': {
    x: number;
    y: number;
    facing: Direction;
    weaponId: WeaponId;
    chargeLevel?: ChargeEvolutionLevel;
  };
  'player:charge_release': {
    x: number;
    y: number;
    facing: Direction;
    weaponId: WeaponId;
    attackDir: AttackDirection;
    chargeRatio: number;
    isFullCharge: boolean;
    slashStyle: SlashStyle;
    chargeLevel?: ChargeEvolutionLevel;
    isAirSpinSlam?: boolean;
  };
  'player:charge_cancel': {
    x: number;
    y: number;
    weaponId: WeaponId;
  };
  'player:morph_attack': {
    x: number;
    y: number;
    facing: Direction;
    fromWeapon: WeaponId;
    toWeapon: WeaponId;
    slashStyle: SlashStyle;
  };
  'combat:tremor_pillar': {
    x: number;
    y: number;
    index: number;
    total: number;
    facing: Direction;
  };
  'vfx:dimensional_cut': {
    x: number;
    y: number;
    facing: Direction;
    color?: string;
    count?: number;
  };
  'boss:stagger': {
    bossId: string;
    bossType?: EnemyType;
    x: number;
    y: number;
    durationMs: number;
    source: 'charge' | 'deflect' | 'heavy';
  };

  // v4.0 Lockdown, Poise & Multi-Platform Input events
  'player:charge_cooldown_ready': {
    x: number;
    y: number;
    weaponId: WeaponId;
  };
  'world:lockdown_start': {
    roomId: string;
    waveTotal: number;
  };
  'world:lockdown_clear': {
    roomId: string;
  };
  'world:wave_spawn': {
    roomId: string;
    wave: number;
    totalWaves: number;
    count: number;
  };
  'enemy:poise_break': {
    enemyId: string;
    enemyType: EnemyType;
    x: number;
    y: number;
    durationSec: number;
  };
  'enemy:attack_sfx': {
    enemyType: EnemyType;
    kind:
      | 'acid_throw'
      | 'acid_splash'
      | 'roller_charge'
      | 'roller_bounce'
      | 'assassin_blink'
      | 'assassin_slash'
      | 'pylon_shield'
      | 'volatile_explode'
      | 'flame_jet'
      | 'turret_fire'
      | 'ronin_parry'
      | 'ronin_slash'
      | 'gravity_cast'
      | 'medibot_heal'
      | 'spore_beep'
      | 'spore_boom'
      | 'chimera_roar'
      | 'chimera_lob'
      | 'seraph_blink'
      | 'seraph_judgment'
      | 'frost_pulse'
      | 'enemy_jump'
      | 'anti_air_telegraph'
      | 'anti_air_strike'
      // v7.0 Enemy & Boss rework SFX cues
      | 'frost_charge'
      | 'gravity_collapse'
      | 'counter_windup'
      | 'canopy_discharge'
      | 'biocore_throw'
      | 'spore_lock'
      // v8.0 Unparryable telegraph warning audio cue
      | 'unparryable_alert'
      // v9.0 Basic melee enemy active strike SFX
      | 'stalker_lunge'
      | 'riot_bash';
    x: number;
    y: number;
  };
  'input:device_change': {
    device: InputDeviceKind;
    gamepadName?: string;
  };
  'input:gamepad_status': {
    connected: boolean;
    name: string;
  };
  'input:rumble': {
    weak: number;
    strong: number;
    durationMs: number;
  };

  // v5.0 New Terrain Mechanics, 3-Act Campaign, Combat Specials & Keybinds events
  'world:jump_pad': {
    x: number;
    y: number;
    entity: 'player' | 'enemy';
  };
  'world:crumble_break': {
    col: number;
    row: number;
    x: number;
    y: number;
  };
  'world:crumble_reform': {
    col: number;
    row: number;
    x: number;
    y: number;
  };
  'world:stage_transition': {
    fromAct: ActNumber;
    toAct: ActNumber;
    biome: BiomeId;
  };
  'world:trial_start': {
    roomId: string;
    durationSec: number;
    totalWaves: number;
  };
  'world:trial_complete': {
    roomId: string;
    success: boolean;
  };
  'combat:parry_clang': {
    x: number;
    y: number;
    facing: Direction;
    broken: boolean;
  };
  'combat:poise_nova': {
    x: number;
    y: number;
    radius: number;
    damage: number;
  };
  'combat:thunder_strike': {
    x: number;
    y: number;
    damage: number;
  };
  'combat:spore_launch': {
    x: number;
    y: number;
    vx: number;
    vy: number;
  };
  'combat:spore_explode': {
    x: number;
    y: number;
    radius: number;
    friendlyFire: boolean;
  };
  'combat:synergy_unlocked': {
    synergy: RelicSynergyDef;
  };
  'input:keybinds_changed': {
    preset?: KeybindPresetId;
  };

  // v6.0 Phase Barrier defensive graze proc event
  'player:phase_barrier_proc': {
    x: number;
    y: number;
    shieldGain: number;
    procsLeft: number;
    maxProcs: number;
    source: 'enemy' | 'hitbox' | 'projectile';
  };

  // v7.0 Action Combo, 3-Cell Deflect Capacitor, Enemy Reworks, Boss & Shop Reroll events
  'combat:combo_change': {
    combo: number;
    prevCombo: number;
    rank: ComboRank;
    prevRank: ComboRank;
    damageMult: number;
    reason: 'hit' | 'heavy' | 'deflect' | 'whiff' | 'decay' | 'damage' | 'reset';
    x?: number;
    y?: number;
  };
  'combat:combo_rank_up': {
    rank: Exclude<ComboRank, ''>;
    prevRank: ComboRank;
    combo: number;
    damageMult: number;
    x: number;
    y: number;
  };
  'combat:combo_shatter': {
    prevCombo: number;
    newCombo: number;
    lostStacks: number;
    prevRank: ComboRank;
    newRank: ComboRank;
    reason: 'damage' | 'whiff' | 'decay';
    x: number;
    y: number;
  };
  'combat:parry_burst': {
    x: number;
    y: number;
    facing: Direction;
    count: number;
    swingId?: string;
    cellsRemaining: number;
    cellsMax: number;
  };
  'player:deflect_capacitor_change': {
    cells: number;
    prevCells: number;
    maxCells: number;
    reason: 'deflect' | 'melee_recharge' | 'regen' | 'reset';
    x?: number;
    y?: number;
  };
  'player:deflect_capacitor_depleted': {
    x: number;
    y: number;
    cells: number;
  };
  'player:deflect_capacitor_recharged': {
    x: number;
    y: number;
    cells: number;
    maxCells: number;
    full: boolean;
  };
  'enemy:poise_wakeup': {
    enemyId: string;
    enemyType: EnemyType;
    x: number;
    y: number;
    durationSec: number;
  };
  'enemy:frost_charge': {
    enemyId: string;
    enemyType: EnemyType;
    x: number;
    y: number;
    durationSec: number;
    startRadius: number;
    endRadius: number;
  };
  'enemy:gravity_well_collapse': {
    wellId: string;
    ownerId?: string;
    x: number;
    y: number;
    radius: number;
    damage: number;
  };
  'enemy:counter_windup': {
    enemyId: string;
    enemyType: EnemyType;
    x: number;
    y: number;
    facing: Direction;
    durationSec: number;
  };
  'boss:canopy_discharge': {
    bossId: string;
    phase: 'telegraph' | 'active';
    x: number;
    y: number;
    radiusX: number;
    height: number;
    durationSec?: number;
  };
  'boss:biocore_throw': {
    bossId: string;
    x: number;
    y: number;
    targetX: number;
    targetY: number;
    index: number;
  };
  'shop:reroll': {
    roomId: string;
    rerollCount: number;
    maxRerolls: number;
    cost: number;
    remainingShards: number;
  };
  'meta:v7_economy_wipe_notice': {
    message: string;
  };

  // v8.0 Nano-Flask, 8-Way Dash-Slash Bounce, Chiburi, Charge Evolution & Hammer Air Spin Slam events
  'player:flask_use': {
    x: number;
    y: number;
    healAmount: number;
    chargesRemaining: number;
    maxCharges: number;
    facing: Direction;
  };
  'player:flask_refill': {
    x: number;
    y: number;
    added: number;
    charges: number;
    maxCharges: number;
    source: 'boss' | 'supply' | 'heal_pod' | 'shop' | 'reset';
  };
  'player:flask_empty': {
    x: number;
    y: number;
    reason: 'empty' | 'full_hp' | 'cooldown';
  };
  'player:chiburi': {
    x: number;
    y: number;
    facing: Direction;
  };
  'player:charge_echo': {
    x: number;
    y: number;
    facing: Direction;
    chargeLevel: ChargeEvolutionLevel;
    slashStyle: SlashStyle;
    rangeMult: number;
  };
  'player:hammer_air_spin': {
    x: number;
    y: number;
    facing: Direction;
    radius: number;
    durationSec: number;
  };
  'player:hammer_air_slam': {
    x: number;
    y: number;
    facing: Direction;
    chargeLevel: ChargeEvolutionLevel;
    spawnsOrbitalPillars: boolean;
  };
  'player:charge_evolution': {
    prevLevel: ChargeEvolutionLevel;
    newLevel: ChargeEvolutionLevel;
    x?: number;
    y?: number;
  };
  'player:dash_slash_bounce': {
    x: number;
    y: number;
    facing: Direction;
    source: 'enemy' | 'bullet';
    dirX: number;
    dirY: number;
  };
  'combat:orbital_pillar': {
    x: number;
    y: number;
    damage: number;
    index: number;
    total: number;
    color?: string;
  };
  // v9.0 Locomotion physical Foley events
  'player:footstep': {
    x: number;
    y: number;
    weaponId: WeaponId;
    speedRatio: number;
  };
  'player:wall_slide': {
    x: number;
    y: number;
    wallDir: Direction;
  };
}

/** Symbolic aliases for v2.0 events */
export const V2_EVENTS = {
  BULLET_DEFLECTED: 'combat:bullet_deflected',
  SHEATHE_GLINT: 'player:sheathe_glint',
  WORLD_PROMPT: 'ui:world_prompt',
} as const;

/** Symbolic aliases for v7.0 events */
export const V7_EVENTS = {
  COMBO_CHANGE: 'combat:combo_change',
  COMBO_RANK_UP: 'combat:combo_rank_up',
  COMBO_SHATTER: 'combat:combo_shatter',
  PARRY_BURST: 'combat:parry_burst',
  DEFLECT_CAPACITOR_CHANGE: 'player:deflect_capacitor_change',
  DEFLECT_CAPACITOR_DEPLETED: 'player:deflect_capacitor_depleted',
  DEFLECT_CAPACITOR_RECHARGED: 'player:deflect_capacitor_recharged',
  ENEMY_POISE_WAKEUP: 'enemy:poise_wakeup',
  ENEMY_FROST_CHARGE: 'enemy:frost_charge',
  ENEMY_GRAVITY_WELL_COLLAPSE: 'enemy:gravity_well_collapse',
  ENEMY_COUNTER_WINDUP: 'enemy:counter_windup',
  BOSS_CANOPY_DISCHARGE: 'boss:canopy_discharge',
  BOSS_BIOCORE_THROW: 'boss:biocore_throw',
  SHOP_REROLL: 'shop:reroll',
  V7_ECONOMY_WIPE_NOTICE: 'meta:v7_economy_wipe_notice',
} as const;

/** Symbolic aliases for v8.0 events */
export const V8_EVENTS = {
  FLASK_USE: 'player:flask_use',
  FLASK_REFILL: 'player:flask_refill',
  FLASK_EMPTY: 'player:flask_empty',
  CHIBURI: 'player:chiburi',
  CHARGE_ECHO: 'player:charge_echo',
  HAMMER_AIR_SPIN: 'player:hammer_air_spin',
  HAMMER_AIR_SLAM: 'player:hammer_air_slam',
  CHARGE_EVOLUTION: 'player:charge_evolution',
  DASH_SLASH_BOUNCE: 'player:dash_slash_bounce',
  ORBITAL_PILLAR: 'combat:orbital_pillar',
} as const;

// ============================================================================
// HIGH-DPI OVERLAY & BUILD READER CONTRACTS
// ============================================================================

export interface ViewportTransform {
  displayWidth: number;
  displayHeight: number;
  scaleX: number;
  scaleY: number;
  dpr: number;
  cameraX: number;
  cameraY: number;
  worldToScreen(wx: number, wy: number): Vec2;
  logicalToScreen(lx: number, ly: number): Vec2;
}

export interface HighDpiBuildReader {
  getWeaponDef(id: WeaponId): WeaponDef;
  getWeaponLevel(id: WeaponId): number;
  getOwnedRelics(): Array<{ relic: RelicDef; stacks: number }>;
  getComputedModifiers(hpRatio?: number, shards?: number): ComputedBuildModifiers;
  /** v5.0 Active dual-relic synergies & forged weapon mods */
  getActiveSynergies?(): RelicSynergyDef[];
  getActiveWeaponMods?(): WeaponModDef[];
  /** v8.0 Active Charge Evolution level (1 | 2 | 3) */
  getChargeLevel?(): ChargeEvolutionLevel;
}

export interface HighDpiOverlayRenderState {
  player: PlayerSnapshot;
  room: RoomInstance;
  world: WorldGraph;
  boss: EnemySnapshot | null;
  build: HighDpiBuildReader;
  nearestInteractable: InteractableEntity | null;
  time: number;
  debugEnabled: boolean;
  fps: number;
  enemyCount: number;
  devSlowMoActive: boolean;
  transform: ViewportTransform;
  activeDevice?: InputDeviceKind;
  gamepadConnected?: boolean;
  lockdownActive?: boolean;
  waveCurrent?: number;
  waveTotal?: number;
  /** v5.0 Dynamic keybind display controller, campaign act, biome, heat & trial timer */
  controls?: ControlSettingsController;
  act?: ActNumber;
  biome?: BiomeId;
  heatLevel?: OverclockHeatLevel;
  trialActive?: boolean;
  trialTimeLeft?: number;
  trailerCleanHud?: boolean;
}
