import type { ChargeEvolutionLevel, ChargeEvolutionTierDef, SlashStyle } from '../types/game';

/** Wasteland Cyber-Neon Palette */
export const PALETTE = {
  BG_DEEP: '#0B0E17',
  BG_NIGHT: '#111626',
  STEEL_DARK: '#1A2030',
  STEEL_MID: '#2A344B',
  STEEL_LIGHT: '#42506E',
  RUST_BROWN: '#4D4044',
  RUST_LIGHT: '#725C61',
  RUST_DARK: '#2D2428',
  NEON_CYAN: '#00F0FF',
  NEON_CYAN_DIM: '#008B99',
  NEON_MAGENTA: '#FF2A85',
  NEON_MAGENTA_DIM: '#99184F',
  NEON_AMBER: '#FFAE00',
  NEON_AMBER_DIM: '#996800',
  ACID_GREEN: '#B8FF00',
  ACID_GREEN_DIM: '#5F8700',
  TEXT_LIGHT: '#E6F1FF',
  TEXT_DIM: '#7F8FA6',
  WHITE: '#FFFFFF',
  BLACK: '#05070C',
  // v5.0 Act II & Act III accent tones
  REFINERY_PURPLE: '#9B4DFF',
  REFINERY_DARK: '#160E24',
  REFINERY_SLATE: '#2D2044',
  SPIRE_GOLD: '#FFD859',
  SPIRE_CRIMSON: '#FF3366',
  SPIRE_TITANIUM: '#DCE6F5',
  SPIRE_TITANIUM_MID: '#94A6C4',
  SPIRE_TITANIUM_DARK: '#3E4C66',
  FROST_BLUE: '#5CE1FF',
  // v8.0 Nano-Flask emerald & Charge Evolution accents
  FLASK_EMERALD: '#10F58A',
  FLASK_EMERALD_DIM: '#0A8F52',
  CHARGE_ECHO_VIOLET: '#A855F7',
} as const;

export const COMBAT = {
  LIGHT_HITSTOP_MS: 40,
  HEAVY_HITSTOP_MS: 95,
  HAMMER_HITSTOP_MS: 95,
  CRIT_HITSTOP_MS: 80,
  DEFLECT_HITSTOP_MS: 65,
  DEFLECT_SPEED_MULT: 2.0,
  /** v7.0 Bare deflected projectile damage mult (0.95x; no default guaranteed crit unless relic/mod adds it) */
  DEFLECT_DAMAGE_MULT: 0.95,
  DEFLECT_DEFAULT_CRIT: false,
  DEFLECT_SWING_BOSS_STAGGER_CAP: 24,
  DEFLECT_ACTIVE_WINDOW_SEC: 0.048,
  DEFLECT_ACTIVE_WINDOW_MS: 48,
  KATANA_WHIFF_RECOVERY_SEC: 0.09,
  KATANA_WHIFF_RECOVERY_MS: 90,
  DASH_SLASH_WINDOW_MS: 100,
  SHEATHE_IDLE_DELAY_SEC: 0.85,
  SHEATHE_DURATION_SEC: 0.42,
  POGO_BOUNCE_VY: -360,
  HAMMER_WINDUP_MS: 185,
  HAMMER_RECOVERY_MS: 340,
  HAMMER_RECOVERY_LOCK_RATIO: 0.75,
  /** v8.0 Hammer Hit 1 -> Hit 2 combo cancel unlock ratio */
  HAMMER_COMBO2_CHAIN_LOCK_RATIO: 0.52,
  HAMMER_SWING_COOLDOWN_SEC: 0.56,
  HAMMER_SHOCKWAVE_MULT: 0.45,
  HAMMER_SHOCKWAVE_LIFE_SEC: 0.24,
  HAMMER_MORPH_SLAM_MULT: 1.28,
  HAMMER_CHARGE_QUAKE_MULT: 2.25,
  CHARGE_HOLD_THRESHOLD_SEC: 0.2,
  /** v1.1 Balanced Blade free-charge fill time (0.78s) vs Hammer fill time (0.96s) */
  BLADE_CHARGE_TIME: 0.78,
  HAMMER_CHARGE_TIME: 0.96,
  CHARGE_FILL_DURATION_SEC: 0.96,
  CHARGE_MIN_FILL_DURATION_SEC: 0.48,
  BLADE_CHARGE_MIN_FILL_SEC: 0.48,
  HAMMER_CHARGE_MIN_FILL_SEC: 0.58,
  /** v1.1 Post-release charge cooldown (0.65s) preventing zero-lag charge spam */
  CHARGE_RESET_COOLDOWN: 0.65,
  /** @deprecated Use CHARGE_RESET_COOLDOWN (0.65s) */
  CHARGE_COOLDOWN_SEC: 0.65,
  CHARGE_REQUIRE_FULL: true,
  CHARGE_MOVE_SPEED_MULT: 1.0,
  /** v8.0 Blade maintains 100% run speed while charging; Hammer moves at 42% */
  CHARGE_MOVE_SPEED_BLADE: 1.0,
  CHARGE_MOVE_SPEED_HAMMER: 0.42,
  /** v8.0 Horizontal 180° half-moon cleave multiplier */
  BLADE_CHARGE_CLEAVE_MULT: 1.85,
  /** @deprecated Legacy alias mirroring BLADE_CHARGE_CLEAVE_MULT */
  BLADE_CHARGE_IAI_MULT: 1.85,
  BLADE_CHARGE_RISING_MELEE_MULT: 0.95,
  BLADE_CHARGE_RISING_WAVE_MULT: 1.35,
  BLADE_CHARGE_RISING_WAVE_VY: -480,
  BLADE_CHARGE_METEOR_MULT: 1.65,
  BLADE_CHARGE_DIMCUT_MULT: 0.24,
  MORPH_SWAP_WINDOW_SEC: 0.26,
  /** v1.1 Base weapon swap cooldown (Hammer -> Blade: 1.2s) */
  WEAPON_SWAP_COOLDOWN_SEC: 1.2,
  /** v1.1 Swap cooldown after swapping Blade -> Hammer (waiting to swap Hammer -> Blade: 1.2s) */
  WEAPON_SWAP_TO_BLADE_COOLDOWN_SEC: 1.2,
  /** v1.1 Asymmetric swap cooldown after swapping Hammer -> Blade (waiting to swap Blade -> Hammer: 2.5s) */
  WEAPON_SWAP_TO_HAMMER_COOLDOWN_SEC: 2.5,
  BOSS_STAGGER_THRESHOLD: 100,
  BOSS_STAGGER_DURATION_SEC: 2.0,
  BOSS_STAGGER_DAMAGE_MULT: 1.35,
  ENEMY_LIGHT_HITSTUN_SEC: 0.32,
  ENEMY_HEAVY_HITSTUN_SEC: 0.48,
  ENEMY_BACKSTAB_HITSTUN_SEC: 0.35,
  ENEMY_POISE_STUN_SEC: 0.85,
  ENEMY_POISE_BREAK_VULN_MULT: 1.25,
  ENEMY_POISE_REGEN_DELAY_SEC: 2.4,
  ENEMY_POISE_REGEN_RATE: 18,
  ENEMY_POST_STUN_BREATHER_SEC: 0.18,
  ENEMY_INTERRUPT_COOLDOWN_SEC: 0.45,
  ENEMY_HEAVY_LIGHT_STUN_SEC: 0.12,
  POISE_DMG_BLADE_LIGHT: 16,
  POISE_DMG_BLADE_FINISHER: 30,
  POISE_DMG_BLADE_CHARGE: 45,
  POISE_DMG_HAMMER_LIGHT: 62,
  POISE_DMG_HAMMER_MORPH: 82,
  POISE_DMG_HAMMER_CHARGE: 180,
  ACID_POOL_DURATION_SEC: 2.5,
  ACID_POOL_TICK_SEC: 0.45,
  ACID_POOL_DAMAGE: 10,
  WAVE_SPAWN_TELEGRAPH_SEC: 0.9,
  PLAYER_HURT_INVULN_MS: 620,
  PLAYER_BASE_HP: 100,
  PLAYER_BASE_SHIELD_CAP: 35,
  PLAYER_HURT_KNOCKBACK_X: 190,
  PLAYER_HURT_KNOCKBACK_Y: -220,
  HAZARD_SPIKE_DAMAGE: 14,
  LASER_GATE_DAMAGE: 16,
  SHIELD_FRONT_REDUCTION: 0.9,
  AEGIS_SHIELD_LIGHT_REDUCTION: 0.72,
  ACID_DOT_DURATION: 3.0,
  ACID_DOT_TICK: 0.5,
  LOW_HP_THRESHOLD: 0.35,
  /** v1.1 Relic internal cooldowns & global damage/crit caps */
  POGO_DASH_RESET_ICD_SEC: 1.2,
  POST_DASH_CRIT_ICD_SEC: 2.5,
  HAMMER_THUNDER_ICD_SEC: 0.45,
  CRIT_CHANCE_CAP: 0.75,
  CRIT_DAMAGE_CAP: 2.35,
  DAMAGE_BONUS_SOFT_CAP_THRESHOLD: 1.0,
  DAMAGE_BONUS_SOFT_CAP_SLOPE: 0.45,
  DAMAGE_BONUS_HARD_CAP: 1.75,
  /** v5.0 Trial Obelisk duration in seconds */
  TRIAL_DURATION_SEC: 45,
  /** v5.0 Spore Kamikaze launched bomb friendly-fire damage */
  SPORE_BOMB_FRIENDLY_DAMAGE: 78,
  SPORE_BOMB_BOSS_STAGGER: 55,
  /** v5.0 / v7.0 Gravity Weaver & Frost Matrix slow factor */
  GRAVITY_SLOW_MULT: 0.65,
  /** v7.0 / v1.1 Poise break wakeup hyperarmor, light enemy hitstun limit & parry counter windup */
  POISE_WAKEUP_DURATION_SEC: 1.35,
  POISE_WAKEUP_LIGHT_DURATION_SEC: 1.05,
  POISE_WAKEUP_POISE_DR: 0.85,
  LIGHT_ENEMY_HITSTUN_LIMIT: 4,
  HITSTUN_CHAIN_RESET_SEC: 0.85,
  PARRY_COUNTER_WINDUP_SEC: 0.28,
} as const;

// ============================================================================
// v8.0 NANO-FLASK, UNPARRYABLE PROBABILITY, 8-WAY DASH-SLASH, FREE CHARGE & EVOLUTION
// ============================================================================

/** Canonical top-level aliases for free-charge tuning */
export const CHARGE_RESET_COOLDOWN = COMBAT.CHARGE_RESET_COOLDOWN; // 0.65s
export const CHARGE_MOVE_SPEED_BLADE = COMBAT.CHARGE_MOVE_SPEED_BLADE; // 1.0
export const CHARGE_MOVE_SPEED_HAMMER = COMBAT.CHARGE_MOVE_SPEED_HAMMER; // 0.42
export const BLADE_CHARGE_TIME = COMBAT.BLADE_CHARGE_TIME; // 0.78s

/**
 * v1.1 Unified Additive Damage Bonus Pool Soft Cap:
 * - bonusPool <= +100% (2.0x): 100% full effect
 * - overflow > +100%: scaled by 0.45x
 * - hard cap: +175% (total 2.75x)
 */
export function computeSoftCappedDamageMult(bonusPool: number): number {
  if (!Number.isFinite(bonusPool) || bonusPool <= 0) {
    return Math.max(0.25, 1 + (Number.isFinite(bonusPool) ? bonusPool : 0));
  }
  const effectiveBonus =
    bonusPool <= COMBAT.DAMAGE_BONUS_SOFT_CAP_THRESHOLD
      ? bonusPool
      : COMBAT.DAMAGE_BONUS_SOFT_CAP_THRESHOLD +
        (bonusPool - COMBAT.DAMAGE_BONUS_SOFT_CAP_THRESHOLD) *
          COMBAT.DAMAGE_BONUS_SOFT_CAP_SLOPE;
  return 1 + Math.min(COMBAT.DAMAGE_BONUS_HARD_CAP, effectiveBonus);
}

/** v8.0 Nano-Flask portable healing system constants */
export const FLASK_CONFIG = {
  maxCharges: 3,
  startCharges: 3,
  healPercent: 0.40,
  minHeal: 42,
  cooldown: 0.45,
  bossClearRefill: 2,
  supplyRefill: 1,
  healPodRefill: 1,
  shopRefillPrice: 40,
} as const;

/** v8.0 Probabilistic Unparryable Telegraph & Volley Cap Tuning */
export const UNPARRYABLE_CONFIG = {
  sniperDroneChance: 0.32,
  railTurretChance: 0.28,
  bossV09FanChance: 0.45,
  bossChimeraCoreChance: 0.35,
  bossChimeraMaxCoresPerVolley: 2,
  maxConsecutive: 2,
  chimeraCoreTelegraphDuration: 0.26,
} as const;

/** v8.0 8-Way Dash-Slash thrust, air-bounce & end-of-dash direction tweak buffer */
export const DASH_SLASH_CONFIG = {
  /** Thrust speed along normalized 8-way dash vector (px/s) */
  speed: 330,
  activeMs: 120,
  recoveryMs: 115,
  /** End-of-dash direction tweak / dash-slash grace window (sec) */
  endDirectionBufferSec: 0.10,
  /** Upward bounce velocity when downward or diag-down dash-slash hits enemy or deflects bullet */
  downBounceVy: -285,
  damageMult: 1.55,
  hitboxForwardOffset: 34,
  hitboxLength: 82,
  hitboxWidth: 36,
  graceInvulnSec: 0.14,
  knockbackSpeed: 225,
  poiseDamage: 32,
  hitstopMs: 70,
  shakeIntensity: 5.5,
} as const;

/** v8.0 Neon Blade Free Charge Skills (180° Half-Moon Cleave / Rising Crescent Wave / Downward Meteor) */
export const BLADE_CHARGE_CONFIG = {
  chargeTimeSec: BLADE_CHARGE_TIME,
  moveSpeedMult: CHARGE_MOVE_SPEED_BLADE,
  cleave: {
    name: '半月斩·残月一闪',
    slashStyle: 'blade_charge_cleave' as SlashStyle,
    damageMult: COMBAT.BLADE_CHARGE_CLEAVE_MULT,
    startupMs: 0,
    activeMs: 145,
    recoveryMs: 140,
    /** Pure melee 180° front half-moon coverage (~112x96, no projectile) */
    hitboxOffset: { x: 44, y: -8 },
    hitboxSize: { x: 112, y: 96 },
    knockback: { x: 255, y: -105 },
    lungeVx: 145,
    hitstopMs: 85,
    shakeIntensity: 7.5,
    parryWindowSec: 0.048,
    poiseDamage: 48,
    pureMelee: true,
  },
  rising: {
    name: '对空裂风斩',
    slashStyle: 'blade_charge_rising' as SlashStyle,
    meleeDamageMult: COMBAT.BLADE_CHARGE_RISING_MELEE_MULT,
    waveDamageMult: COMBAT.BLADE_CHARGE_RISING_WAVE_MULT,
    waveBaseWidth: 74,
    waveBaseHeight: 44,
    waveVy: COMBAT.BLADE_CHARGE_RISING_WAVE_VY,
    waveLifeSec: 0.62,
    startupMs: 0,
    activeMs: 155,
    recoveryMs: 135,
    hitboxOffset: { x: 10, y: -28 },
    hitboxSize: { x: 78, y: 72 },
    knockback: { x: 65, y: -240 },
    hitstopMs: 75,
    shakeIntensity: 6.2,
    poiseDamage: COMBAT.POISE_DMG_BLADE_CHARGE,
  },
  meteor: {
    name: '陨星坠雷斩',
    slashStyle: 'blade_charge_meteor' as SlashStyle,
    damageMult: COMBAT.BLADE_CHARGE_METEOR_MULT,
    diveVy: 540,
    startupMs: 0,
    activeMs: 420,
    recoveryMs: 140,
    hitboxOffset: { x: 4, y: 24 },
    hitboxSize: { x: 66, y: 58 },
    knockback: { x: 80, y: 210 },
    hitstopMs: 85,
    shakeIntensity: 7.0,
    poiseDamage: COMBAT.POISE_DMG_BLADE_CHARGE,
  },
} as const;

/** v8.0 Rail Hammer Aerial 360° Spin + Meteor Dive + Landing Slam (hammer_air_spin_slam) */
export const HAMMER_AIR_SPIN_SLAM_CONFIG = {
  name: '天穹回旋磁暴砸',
  spinDurationSec: 0.24,
  spinVy: -95,
  spinRadius: 46,
  spinDamageMult: 0.85,
  spinPoiseDamage: 45,
  spinHitstopMs: 45,
  spinShakeIntensity: 4.5,
  spinSlashStyle: 'hammer_air_spin' as SlashStyle,
  diveVy: 700,
  diveHitboxSize: { x: 56, y: 48 },
  diveDamageMult: 1.15,
  slamDamageMult: 2.35,
  slamHitboxSize: { x: 112, y: 54 },
  slamHitstopSec: 0.11,
  slamHitstopMs: 110,
  slamShakeIntensity: 11.5,
  slamPoiseDamage: 185,
  slamShockwaveMult: 0.65,
  slamPillarCount: 2,
  slamPillarOffsetX: 54,
  slamPillarDamageMult: 0.72,
  slamRecoveryMs: 360,
  slamSlashStyle: 'hammer_air_slam' as SlashStyle,
} as const;

/** v8.0 Charge Evolution Tiers (Lv.1 初式 -> Lv.2 二阶·残月重奏 -> Lv.3 三阶·次元满月奥义) */
export const CHARGE_LEVEL_CONFIG: Record<ChargeEvolutionLevel, ChargeEvolutionTierDef> = {
  1: {
    level: 1,
    name: '初式',
    title: '一阶·初式',
    shortEffect: '基础蓄力奥义形态',
    description: '标准自由蓄力形态：高频霓虹刃 180° 半月斩 / 对空裂风波 / 陨星坠；磁轨锤地面震波 / 空中回旋陨星砸。',
    accentColor: PALETTE.NEON_CYAN,
    chargeSpeedBonus: 0,
    cleaveRangeMult: 1.0,
    cleaveHasEcho: false,
    cleaveEchoDelaySec: 0,
    cleaveEchoDamageRatio: 0,
    cleaveDualFullMoon: false,
    cleaveTriggersDimCut: false,
    cleaveDimCutDelaySec: 0,
    cleaveDimCutDamageRatio: 0,
    risingWaveSizeMult: 1.0,
    risingWaveIonTrail: false,
    risingWaveTwinCross: false,
    hammerShockwaveRangeMult: 1.0,
    hammerShockwaveDamageMult: 1.0,
    hammerSpawnsTwinLightningPillars: false,
    hammerLightningPillarDamageMult: 0,
    upgradeBaseCost: 0,
  },
  2: {
    level: 2,
    name: '二阶·残月重奏',
    title: '二阶·残月重奏',
    shortEffect: '蓄力+10% / 半月斩+22%与0.14s残影二段(30%) / 裂风+25%电离灼烧 / 重锤震波+25%',
    description:
      '蓄力速度 +10%；霓虹刃半月斩范围 +22% 并于 0.14s 后追击 30% 伤害青紫残影重奏斩；对空裂风波尺寸 +25% 且留存电离灼烧轨迹；磁轨锤震波范围与伤害 +25%。',
    accentColor: PALETTE.CHARGE_ECHO_VIOLET,
    chargeSpeedBonus: 0.10,
    cleaveRangeMult: 1.22,
    cleaveHasEcho: true,
    cleaveEchoDelaySec: 0.14,
    cleaveEchoDamageRatio: 0.30,
    cleaveDualFullMoon: false,
    cleaveTriggersDimCut: false,
    cleaveDimCutDelaySec: 0,
    cleaveDimCutDamageRatio: 0,
    risingWaveSizeMult: 1.25,
    risingWaveIonTrail: true,
    risingWaveTwinCross: false,
    hammerShockwaveRangeMult: 1.25,
    hammerShockwaveDamageMult: 1.25,
    hammerSpawnsTwinLightningPillars: false,
    hammerLightningPillarDamageMult: 0,
    upgradeBaseCost: 110,
  },
  3: {
    level: 3,
    name: '三阶·次元满月奥义',
    title: '三阶·次元满月奥义',
    shortEffect: '蓄力+18% / 赤青双满月+24%次元斩 / 双联交叉巨浪 / 重锤双48%轨道雷柱',
    description:
      '蓄力速度 +18%；霓虹刃半月斩升华赤青双满月奥义并对命中目标追加 24% 延时次元斩；对空裂风波释放双联交叉巨型剑浪；磁轨锤落地召唤双 48% 伤害高压轨道电磁雷柱（第二幕起开放）。',
    accentColor: PALETTE.SPIRE_CRIMSON,
    chargeSpeedBonus: 0.18,
    cleaveRangeMult: 1.38,
    cleaveHasEcho: true,
    cleaveEchoDelaySec: 0.14,
    cleaveEchoDamageRatio: 0.32,
    cleaveDualFullMoon: true,
    cleaveTriggersDimCut: true,
    cleaveDimCutDelaySec: 0.26,
    cleaveDimCutDamageRatio: 0.24,
    risingWaveSizeMult: 1.40,
    risingWaveIonTrail: true,
    risingWaveTwinCross: true,
    hammerShockwaveRangeMult: 1.38,
    hammerShockwaveDamageMult: 1.40,
    hammerSpawnsTwinLightningPillars: true,
    hammerLightningPillarDamageMult: 0.48,
    upgradeBaseCost: 170,
  },
};

export const PHASE_BARRIER_CONFIG = {
  BASE_SHIELD: 5,
  STACK_SHIELD: 3,
  COOLDOWN_SEC: 5.5,
  MAX_PROCS_PER_ROOM: 3,
  GRAZE_EXPAND_PX: 18,
  OUT_OF_COMBAT_DECAY_DELAY_SEC: 3.0,
} as const;
