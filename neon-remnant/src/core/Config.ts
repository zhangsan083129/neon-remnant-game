import type {
  AbilityId,
  ChargeEvolutionLevel,
  ChargeEvolutionTierDef,
  ComboRank,
  ComboRankTierDef,
  ComputedBuildModifiers,
  PlayerPoseKey,
  SlashStyle,
} from '../types/game';
import { PALETTE } from '../data/PaletteAndCombatData';

export type { ComboRank, ComboRankTierDef, ChargeEvolutionLevel, ChargeEvolutionTierDef };
export * from '../data/PaletteAndCombatData';
export * from '../data/BiomesAndHeatData';
export * from '../data/KeybindDefaults';
export { WEAPON_BALANCE, WEAPON_DEFS } from '../data/WeaponsAndModsData';
export * from '../data/EconomyAndChestsData';
export * from '../data/EnemiesAndCodexData';

// ============================================================================
// NEON REMNANT v8.0 — Centralized Game Constants & Tuning (Phase 1 Locked)
// ============================================================================

export const LOGICAL_WIDTH = 640;
export const LOGICAL_HEIGHT = 360;
export const TILE_SIZE = 32;
export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.05;

/** v2.0 decoupled offscreen player sprite dimensions (bottom-center feet aligned) */
export const PLAYER_SPRITE_WIDTH = 64;
export const PLAYER_SPRITE_HEIGHT = 48;

/** Full-mobility unlock: double jump & phase dash unlocked from frame 1 */
export const DEFAULT_UNLOCKED_ABILITIES: readonly AbilityId[] = [
  'thruster_jump',
  'phase_dash',
];

// ============================================================================
// PHYSICS & COMBAT TUNING
// ============================================================================

export const PHYSICS = {
  GRAVITY: 1380,
  APEX_VY_THRESHOLD: 42,
  APEX_GRAVITY_MULT: 0.72,
  FALL_GRAVITY_MULT: 1.48,
  MAX_FALL_SPEED: 600,
  MOVE_SPEED: 185,
  GROUND_ACCEL: 2500,
  GROUND_DECEL: 3000,
  AIR_ACCEL: 1550,
  AIR_DECEL: 1650,

  JUMP_VELOCITY: -435,
  DOUBLE_JUMP_VELOCITY: -425,
  JUMP_CUT_MULTIPLIER: 0.45,
  COYOTE_TIME_MS: 100,
  JUMP_BUFFER_MS: 120,
  DROP_THROUGH_MS: 175,
  DROP_HOLD_SEC: 0.14,
  ANALOG_DROP_THRESHOLD: 0.68,
  ATTACK_GROUND_DECEL_MULT: 0.72,

  WALL_SLIDE_SPEED: 75,
  WALL_JUMP_VX: 235,
  WALL_JUMP_VY: -430,
  WALL_JUMP_LOCK_MS: 90,

  DASH_SPEED: 475,
  DASH_DURATION_MS: 175,
  DASH_INVULN_MS: 175,
  DASH_COOLDOWN_MS: 900,
  DASH_UP_EXIT_VY: -170,
  DASH_DIAGONAL_SLIDE_MULT: 0.68,

  // v5.0 Jump Pad ('!') & Crumble Platform ('~') terrain physics
  JUMP_PAD_VY: -610,
  JUMP_PAD_COOLDOWN_SEC: 0.16,
  CRUMBLE_SHAKE_SEC: 0.5,
  CRUMBLE_RESPAWN_SEC: 2.4,

  PLAYER_WIDTH: 18,
  PLAYER_HEIGHT: 28,
} as const;

// ============================================================================
// v7.0 ACTION COMBO, KATANA PARRY / DEFLECT CAPACITOR & ENEMY REWORK CONTRACTS
// ============================================================================

export const COMBO_MAX = 50;

export const COMBO_RANK_TIERS: readonly ComboRankTierDef[] = [
  { rank: 'D', minStacks: 1, maxStacks: 9, label: 'DATA', accentColor: PALETTE.TEXT_LIGHT },
  { rank: 'C', minStacks: 10, maxStacks: 19, label: 'CYBER', accentColor: PALETTE.NEON_CYAN },
  { rank: 'B', minStacks: 20, maxStacks: 29, label: 'BLITZ', accentColor: PALETTE.ACID_GREEN },
  { rank: 'A', minStacks: 30, maxStacks: 39, label: 'APEX', accentColor: PALETTE.NEON_AMBER },
  { rank: 'S', minStacks: 40, maxStacks: 50, label: 'SYNAPSE', accentColor: PALETTE.NEON_MAGENTA },
] as const;

export const ACTION_COMBO = {
  MAX_STACKS: COMBO_MAX,
  /** v1.1 +0.44% damage per stack, max +22% (1.22x at S rank 50 stacks) */
  DAMAGE_BONUS_PER_STACK: 0.0044,
  MAX_DAMAGE_BONUS: 0.22,
  MAX_DAMAGE_MULT: 1.22,
  /** Effective hit gains (whiffs NEVER add combo) */
  GAIN_MELEE_NORMAL: 1,
  GAIN_MELEE_HEAVY: 2,
  GAIN_DEFLECT_PER_SWING: 1,
  /** Hold timer refreshed on effective hit/deflect; after expiry decays smoothly at 8 stacks/sec */
  HOLD_DURATION_SEC: 3.6,
  DECAY_RATE_PER_SEC: 8,
  /** Whiff penalty: when consecutive whiffs >= 2, each extra whiff subtracts 0.65s hold or 1 stack if hold <= 0 */
  WHIFF_PENALTY_THRESHOLD: 2,
  WHIFF_HOLD_PENALTY_SEC: 0.65,
  WHIFF_STACK_PENALTY: 1,
  /** Real damage taken (HP loss or shield break, NOT i-frame dodge): lose 40% (keep 60%) */
  DAMAGE_LOSS_RATIO: 0.4,
  DAMAGE_KEEP_RATIO: 0.6,
} as const;

export function getComboRank(stacks: number): ComboRank {
  const n = Math.floor(stacks);
  if (n <= 0) return '';
  if (n >= 40) return 'S';
  if (n >= 30) return 'A';
  if (n >= 20) return 'B';
  if (n >= 10) return 'C';
  return 'D';
}

export function getComboRankTierDef(rank: ComboRank): ComboRankTierDef | null {
  if (!rank) return null;
  for (let i = 0; i < COMBO_RANK_TIERS.length; i++) {
    if (COMBO_RANK_TIERS[i].rank === rank) return COMBO_RANK_TIERS[i];
  }
  return null;
}

export function getComboDamageMult(stacks: number): number {
  const clamped = Math.max(0, Math.min(COMBO_MAX, Math.floor(stacks)));
  return 1 + Math.min(ACTION_COMBO.MAX_DAMAGE_BONUS, clamped * ACTION_COMBO.DAMAGE_BONUS_PER_STACK);
}

export function applyComboDamagePenalty(combo: number): number {
  if (!Number.isFinite(combo) || combo <= 0) return 0;
  return Math.floor(combo * ACTION_COMBO.DAMAGE_KEEP_RATIO);
}

export const DEFLECT_CAPACITOR_MAX = 3;

export const DEFLECT_CAPACITOR_CONFIG = {
  MAX_CELLS: DEFLECT_CAPACITOR_MAX,
  /** Consumes at most 1 cell per swing even when reflecting multiple projectiles simultaneously */
  SWING_CELL_COST: 1,
  /** Natural recharge: 2.2s per cell (1 / 2.2 cells/sec) */
  RECHARGE_SEC_PER_CELL: 2.2,
  RECHARGE_RATE_PER_SEC: 1 / 2.2,
  /** Direct melee hit on an enemy instantly recharges +0.5 cell */
  MELEE_HIT_RECHARGE_CELLS: 0.5,
  /** Minimum available cells required to deflect projectiles */
  MIN_CELLS_TO_DEFLECT: 1,
  /** Front 48ms of katana swing deflects ALL parryable projectiles in arc (never capped to 1) */
  ACTIVE_PARRY_WINDOW_SEC: 0.048,
  ACTIVE_PARRY_WINDOW_MS: 48,
  /** Bare deflected projectile tuning */
  BARE_DAMAGE_MULT: 0.95,
  BARE_GUARANTEED_CRIT: false,
  /** Single-swing total Boss stagger from deflected projectiles capped at 24 */
  SWING_BOSS_STAGGER_CAP: 24,
} as const;

export const KATANA_TIMING = {
  /** Bare katana 3-hit normal combo timing increase (+18ms~22ms total per step; +10ms startup / +10ms recovery) */
  COMBO_INTERVAL_ADD_MS: 20,
  COMBO_STARTUP_ADD_MS: 10,
  COMBO_RECOVERY_ADD_MS: 10,
  /** Extra recovery on whiff (+90ms) vs tight cancel on hit-confirm / deflect */
  WHIFF_RECOVERY_PENALTY_SEC: 0.09,
  WHIFF_RECOVERY_PENALTY_MS: 90,
  ACTIVE_PARRY_WINDOW_SEC: 0.048,
  ACTIVE_PARRY_WINDOW_MS: 48,
} as const;

/** v7.0 / v1.1 Poise break wakeup hyperarmor (85% poise DR, immune to hitstun, 100% HP damage) */
export const POISE_WAKEUP_DURATION = 1.35;
export const POISE_WAKEUP_LIGHT_DURATION = 1.05;
export const POISE_WAKEUP_POISE_DR = 0.85;

/** v7.0 Global minimum telegraph floors enforced AFTER actScale.telegraphMult & heat.telegraphMult */
export const TELEGRAPH_FLOORS = {
  STANDARD_SEC: 0.34,
  ANTI_AIR_SEC: 0.38,
  BLINK_AMBUSH_SEC: 0.36,
  BOSS_P2_BLINK_AMBUSH_SEC: 0.32,
  SPORE_LOCKIN_WINDUP_SEC: 0.35,
  SPORE_LOCKIN_RADIUS_PX: 48,
} as const;

export function enforceTelegraphFloor(
  durationSec: number,
  floorSec: number = TELEGRAPH_FLOORS.STANDARD_SEC,
): number {
  return Math.max(floorSec, durationSec);
}

/** v7.0 Gravity Weaver / gravity_well rework constants */
export const GRAVITY_WELL_CONFIG = {
  MAX_PER_WEAVER: 1,
  MAX_PER_ROOM: 2,
  CAST_COOLDOWN_SEC: 4.0,
  CAST_TELEGRAPH_SEC: 0.85,
  ACTIVE_DURATION_SEC: 2.4,
  SLOW_MULT: 0.65,
  INWARD_PULL_PX_PER_SEC: 45,
  /** No contact knockback damage; triggers collapse pulse at end of active duration */
  COLLAPSE_PULSE_DAMAGE: 10,
  WELL_RADIUS_PX: 38,
} as const;

/** v7.0 Frost Matrix / frost_ring rework constants */
export const FROST_MATRIX_CONFIG = {
  INTERVAL_SEC: 5.2,
  CHARGE_TELEGRAPH_SEC: 0.75,
  CHARGE_RADIUS_START_PX: 54,
  CHARGE_RADIUS_END_PX: 14,
  EXPAND_DURATION_SEC: 0.55,
  RING_MAX_RADIUS_PX: 56,
  RING_BAND_HALF_WIDTH_PX: 10,
  SLOW_MULT: 0.65,
  SLOW_DURATION_SEC: 1.0,
} as const;

/** v7.0 Cyber Ronin / Seraph-Prime parry counter flash windup before counter_slash */
export const PARRY_COUNTER_CONFIG = {
  COUNTER_WINDUP_SEC: 0.28,
} as const;

/** v7.0 Boss 1 (V-09) Overhead Canopy Discharge anti-pogo/hover mechanic */
export const BOSS_V09_CANOPY_CONFIG = {
  TRIGGER_POGO_COUNT: 2,
  OVERHEAD_HOVER_TRIGGER_SEC: 0.85,
  TELEGRAPH_SEC: 0.45,
  COOLDOWN_SEC: 2.4,
  RADIUS_X_PX: 68,
  HEIGHT_PX: 72,
  DAMAGE: 20,
} as const;

/** v7.0 Boss 2 (CHIMERA-04) staggered canister throw (2 parryable green + 1 unparryable dark-red bio-core) */
export const BOSS_CHIMERA_CANISTER_CONFIG = {
  STAGGER_INTERVAL_SEC: 0.16,
  TOTAL_COUNT: 3,
  PARRYABLE_GREEN_COUNT: 2,
  UNPARRYABLE_BIOCORE_COUNT: 1,
  BIOCORE_COLOR: '#8B0028',
  BIOCORE_ACCENT: '#FF1744',
  REFLECTED_DAMAGE_MULT: 0.95,
  REFLECTED_DAMAGE_CAP: 42,
  REFLECTED_STAGGER_PER_CANISTER: 18,
  SWING_STAGGER_CAP: 24,
} as const;

export const ENEMY_AI = {
  VERTICAL_AGGRO_RANGE: 240,
  JUMP_COOLDOWN_SEC: 1.4,
  JUMP_VY_AGILE: -495,
  JUMP_VY_HEAVY: -455,
  JUMP_UP_DY_THRESHOLD: -36,
  JUMP_UP_MAX_TILES: 3,
  GAP_LEAP_MAX_TILES: 3,
  DROP_THROUGH_DY_THRESHOLD: 42,
  DROP_THROUGH_DELAY_SEC: 0.25,
  ANTIAIR_DX_MAX: 48,
  ANTIAIR_DY_MIN: 16,
  ANTIAIR_DY_MAX: 88,
  ANTIAIR_TELEGRAPH_SEC: 0.38,
  POGO_IMMUNITY_HITS: 2,
  POGO_RESET_SEC: 1.5,
  POGO_OVERLOAD_SEC: 1.2,
  PLAYER_POGO_DECAY_START_HIT: 3,
  PLAYER_POGO_DECAY_MULT: 0.7,
  GROUND_WAVE_MAX_OVERHANG_PX: 12,
} as const;

export const DASH_ARC_CONFIG = {
  MAX_SEGMENTS: 2,
  INTERVAL_SEC: 0.09,
  LIFE_SEC: 0.45,
  BASE_DAMAGE: 4,
  STACK_DAMAGE: 3,
  ENEMY_HIT_COOLDOWN_SEC: 0.45,
  POISE_DAMAGE: 2,
  STORM_OVERLOAD_DAMAGE_MULT: 1.35,
  STORM_OVERLOAD_CHAIN_EVERY_N: 3,
} as const;

export const JUICE = {
  SPRING_STIFFNESS: 260,
  SPRING_DAMPING: 18,
  JUMP_SQUASH_X: 0.76,
  JUMP_SQUASH_Y: 1.26,
  DOUBLE_JUMP_SQUASH_X: 0.72,
  DOUBLE_JUMP_SQUASH_Y: 1.3,
  LAND_SQUASH_X: 1.3,
  LAND_SQUASH_Y: 0.72,
  DASH_STRETCH_X: 1.28,
  DASH_STRETCH_Y: 0.76,
  RECOIL_SQUASH_X: 1.22,
  RECOIL_SQUASH_Y: 0.8,
  HURT_SQUASH_X: 0.82,
  HURT_SQUASH_Y: 1.2,

  RUN_TILT_RAD: (6 * Math.PI) / 180,
  DASH_TILT_RAD: (11 * Math.PI) / 180,
  HAMMER_WINDUP_TILT_RAD: (-12 * Math.PI) / 180,
  TILT_LERP_SPEED: 16,

  SCARF_NODE_COUNT: 7,
  SCARF_SEGMENT_LEN: 3.2,
  SCARF_GRAVITY: 210,
  SCARF_WIND_BASE: 42,
  SCARF_WIND_AMP: 26,
  SCARF_WIND_FREQ: 6.5,
  SCARF_DAMPING: 0.88,
  SCARF_CONSTRAINT_ITERS: 4,
  SCARF_DUST_INTERVAL_SEC: 0.14,

  AFTERIMAGE_INTERVAL_MS: 25,
  AFTERIMAGE_LIFE_MS: 160,
  AFTERIMAGE_POOL_SIZE: 48,
  DOUBLE_JUMP_AFTERIMAGE_WINDOW_MS: 120,
  BLADE3_FORCED_AFTERIMAGES: 3,

  HAMMER_WINDUP_MS: 165,
  HAMMER_CHARGE_INTERVAL_MS: 22,
  WALL_SLIDE_SPARK_INTERVAL_MS: 45,
  STOP_DUST_SPEED_THRESHOLD: 95,
  JUMP_APEX_VY_THRESHOLD: 55,

  LIGHT_HITSTOP_MS: 40,
  HEAVY_HITSTOP_MS: 80,
  CRIT_HITSTOP_MS: 80,
  SLOWMO_SCALE: 0.25,
  SLOWMO_DURATION_MS: 250,
  SLOWMO_RECOVER_MS: 180,
  DEV_SLOWMO_SCALE: 0.25,

  CHROMATIC_DURATION_MS: 100,
  CHROMATIC_CRIT_PX: 3,
  CHROMATIC_HEAVY_PX: 4,

  ENEMY_HIT_JITTER_MS: 90,
  ENEMY_HIT_JITTER_AMP: 2.5,
  ENEMY_HIT_OUTLINE_MS: 90,
  ENEMY_HIT_FLASH_MS: 45,
  ENEMY_SQUASH_X: 0.78,
  ENEMY_SQUASH_Y: 1.24,
  RIOT_SHIELD_BLOCK_MS: 160,
} as const;

export const PLAYER_POSE_FRAME_COUNTS: Record<PlayerPoseKey, number> = {
  idle: 4,
  run: 6,
  jumpUp: 1,
  jumpApex: 1,
  doubleJumpFlip: 4,
  fall: 1,
  wallSlide: 1,
  dash: 1,
  idleDrawn: 4,
  runDrawn: 6,
  jumpUpDrawn: 1,
  jumpApexDrawn: 1,
  doubleJumpFlipDrawn: 4,
  fallDrawn: 1,
  wallSlideDrawn: 1,
  dashDrawn: 1,
  hurtDrawn: 1,
  blade1Windup: 1,
  blade1Active: 2,
  blade1Recover: 1,
  blade2Windup: 1,
  blade2Active: 2,
  blade2Recover: 1,
  blade3Windup: 1,
  blade3Active: 2,
  blade3Recover: 1,
  blade4Windup: 1,
  blade4Active: 2,
  blade4Recover: 1,
  blade5Windup: 1,
  blade5Active: 2,
  blade5Chiburi: 3,
  airSlash: 2,
  airSlashAlt: 2,
  dashSlash: 2,
  dashSlashUp: 2,
  dashSlashDown: 2,
  dashSlashDiagUp: 2,
  dashSlashDiagDown: 2,
  bladeUpSlash: 2,
  bladeUpSlashAlt: 2,
  bladeDownSlash: 2,
  bladeDownSlashAlt: 2,
  bladeMorphSlash: 2,
  bladeChargeHold: 2,
  bladeChargeRun: 6,
  bladeChargeAir: 2,
  bladeChargeCleave: 3,
  bladeChargeRelease: 2,
  bladeChargeUpRelease: 2,
  bladeChargeDownRelease: 2,
  sheathe: 4,
  hammerIdle: 4,
  hammerRun: 6,
  hammerJump: 1,
  hammerFall: 1,
  hammerWallSlide: 1,
  hammerDash: 1,
  hammerDoubleJumpFlip: 4,
  hammerHurt: 1,
  hammerWindup: 1,
  hammerActive: 1,
  hammerRecover: 2,
  hammer2Windup: 1,
  hammer2Active: 2,
  hammer2Recover: 2,
  hammerAirSpin: 4,
  hammerAirDive: 2,
  hammerMorphSlam: 2,
  hammerChargeHold: 2,
  hammerChargeRelease: 2,
  hurt: 1,
  dead: 1,
};

export const SLASH_TANGENT_ANGLES: Record<SlashStyle, number> = {
  blade_cleave_down: 0.65,
  blade_reverse_up: -0.65,
  blade_iai_lunge: 0,
  blade_combo_1: 0.62,
  blade_combo_2: -0.78,
  blade_combo_3: 0.12,
  blade_combo_4_a: 0.72,
  blade_combo_4_b: -0.72,
  blade_combo_5: 0,
  blade_air_slash: -0.35,
  blade_air_slash_alt: 0.42,
  blade_dash_slash: 0,
  blade_dash_slash_8way: 0,
  blade_up_slash: -Math.PI * 0.5,
  blade_up_slash_alt: -Math.PI * 0.42,
  blade_down_slash: Math.PI * 0.5,
  blade_down_slash_alt: Math.PI * 0.42,
  blade_morph_slash: -0.14,
  blade_charge_iai: 0,
  blade_charge_cleave: 0.25,
  blade_charge_cleave_echo: -0.25,
  blade_charge_cleave_lv3: 0.18,
  blade_charge_rising: -Math.PI * 0.5,
  blade_charge_meteor: Math.PI * 0.5,
  hammer_slam: 0.95,
  hammer_rising_cleave: -0.82,
  hammer_morph_slam: 0.82,
  hammer_charge_quake: 1.05,
  hammer_air_spin: 0.45,
  hammer_air_slam: 1.15,
};

export const DEFAULT_BUILD_MODIFIERS: ComputedBuildModifiers = {
  damageMult: 1,
  attackSpeedMult: 1,
  critChance: 0.08,
  critDamageMult: 1.5,
  backstabBonus: 0,
  dashCooldownMult: 1,
  dashLeavesArc: 0,
  critChainCount: 0,
  killShieldGain: 0,
  maxShieldBonus: 0,
  doubleJumpShockwave: 0,
  lowHpOverclock: 0,
  heavyAftershock: 0,
  shardBonusMult: 1,
  shardHealAmount: 0,
  postDashGuaranteedCrit: false,
  acidDotStacks: 0,
  maxHpBonus: 0,
  chargeSpeedMult: 1,
  chargeDamageBonus: 0,
  pogoResetsDash: false,
  pogoDamageBonus: 0,
  morphAttackBonus: 0,
  // v5.0 defaults
  poiseDamageMult: 1,
  poiseBreakNova: 0,
  deflectSplitCount: 0,
  deflectDamageBonus: 0,
  risingWaveWidthBonus: 0,
  risingWaveIonTrail: false,
  hammerLightningStacks: 0,
  hammerDamageReduction: 0,
  airComboDamageBonus: 0,
  shardGreedBonusPer50: 0,
  shardGreedBonusPer80: 0,
  chestOpenHealAmount: 0,
  healEfficiencyMult: 1,
  shopDiscountRatio: 0,
  rareDropBias: 0,
  finisherHealAmount: 0,
  dashShieldGain: 0,
  bladeComboSpeedBonus: 0,
  hammerPoiseMult: 1,
  chargeLevel: 1,
  chargeLevelBonus: 0,
  activeSynergies: [],
};

export const SAVE_STORAGE_KEY = 'neon_remnant_meta_v1';
