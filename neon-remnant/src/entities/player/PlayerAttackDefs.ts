import {
  BLADE_CHARGE_CONFIG,
  COMBAT,
  DASH_SLASH_CONFIG,
  HAMMER_AIR_SPIN_SLAM_CONFIG,
  JUICE,
  SLASH_TANGENT_ANGLES,
} from '../../core/Config';
import type {
  AABB,
  ChargeEvolutionLevel,
  ComboRank,
  ComputedBuildModifiers,
  Direction,
  InputState,
  RoomInstance,
  Vec2,
  WeaponAttackStep,
  WeaponDef,
  WeaponId,
  WeaponModId,
} from '../../types/game';

export interface PlayerUpdateContext {
  input: InputState;
  room: RoomInstance;
  modifiers: ComputedBuildModifiers;
  weaponDefs: Record<WeaponId, WeaponDef>;
  dt: number;
  activeWeaponMods?: ReadonlySet<WeaponModId>;
}

export const WALL_COYOTE_SEC = 0.085;
export const ATTACK_BUFFER_SEC = 0.13;
export const HURT_LOCK_SEC = 0.15;
export const AFTERIMAGE_INTERVAL_SEC = JUICE.AFTERIMAGE_INTERVAL_MS / 1000;
export const DOUBLE_JUMP_AFTERIMAGE_WINDOW_SEC = Math.max(
  0.14,
  JUICE.DOUBLE_JUMP_AFTERIMAGE_WINDOW_MS / 1000,
);
export const HAMMER_CHARGE_INTERVAL_SEC = JUICE.HAMMER_CHARGE_INTERVAL_MS / 1000;
export const WALL_SLIDE_SPARK_INTERVAL_SEC = JUICE.WALL_SLIDE_SPARK_INTERVAL_MS / 1000;
export const STOP_DUST_COOLDOWN_SEC = 0.12;
export const HAMMER_ACTIVE_TILT_RAD = (8 * Math.PI) / 180;
export const BLADE3_ACTIVE_TILT_RAD = (9 * Math.PI) / 180;
export const DOUBLE_JUMP_FLIP_DURATION_SEC = 0.26;
export const RUN_BLADE_SPARK_INTERVAL_SEC = 0.085;
export const MAX_VISOR_TRAIL_POINTS = 6;
export const VISOR_TRAIL_TELEPORT_DIST_SQ = 96 * 96;
export const DASH_SLASH_FORCED_AFTERIMAGES = 3;
export const DRAW_SLASH_STARTUP_MS = 25;

export const DASH_SLASH_STEP: WeaponAttackStep = {
  name: '八向居合瞬斩',
  damageMult: DASH_SLASH_CONFIG.damageMult,
  startupMs: 0,
  activeMs: DASH_SLASH_CONFIG.activeMs,
  recoveryMs: DASH_SLASH_CONFIG.recoveryMs,
  hitboxOffset: { x: DASH_SLASH_CONFIG.hitboxForwardOffset, y: 0 },
  hitboxSize: { x: DASH_SLASH_CONFIG.hitboxLength, y: DASH_SLASH_CONFIG.hitboxWidth },
  knockback: { x: DASH_SLASH_CONFIG.knockbackSpeed, y: -85 },
  lungeVx: DASH_SLASH_CONFIG.speed,
  hitstopMs: DASH_SLASH_CONFIG.hitstopMs,
  shakeIntensity: DASH_SLASH_CONFIG.shakeIntensity,
  isCrit: true,
  breaksShield: false,
  breaksCrackedWall: false,
  slashStyle: 'blade_dash_slash_8way',
  tangentAngle: SLASH_TANGENT_ANGLES.blade_dash_slash_8way,
  poiseDamage: DASH_SLASH_CONFIG.poiseDamage,
};

export const UP_SLASH_STEP: WeaponAttackStep = {
  name: '上段迎空斩',
  damageMult: 1.05,
  startupMs: 42,
  activeMs: 100,
  recoveryMs: 132,
  hitboxOffset: { x: 8, y: -30 },
  hitboxSize: { x: 64, y: 48 },
  knockback: { x: 95, y: -65 },
  lungeVx: 0,
  hitstopMs: COMBAT.LIGHT_HITSTOP_MS,
  shakeIntensity: 2.6,
  breaksShield: false,
  breaksCrackedWall: false,
  slashStyle: 'blade_up_slash',
  tangentAngle: SLASH_TANGENT_ANGLES.blade_up_slash,
  poiseDamage: COMBAT.POISE_DMG_BLADE_LIGHT,
};

export const UP_SLASH_ALT_STEP: WeaponAttackStep = {
  name: '逆手迎空斩',
  damageMult: 1.08,
  startupMs: 42,
  activeMs: 100,
  recoveryMs: 132,
  hitboxOffset: { x: 6, y: -30 },
  hitboxSize: { x: 66, y: 48 },
  knockback: { x: 95, y: -65 },
  lungeVx: 0,
  hitstopMs: COMBAT.LIGHT_HITSTOP_MS,
  shakeIntensity: 2.8,
  breaksShield: false,
  breaksCrackedWall: false,
  slashStyle: 'blade_up_slash_alt',
  tangentAngle: SLASH_TANGENT_ANGLES.blade_up_slash_alt,
  poiseDamage: COMBAT.POISE_DMG_BLADE_LIGHT,
};

export const DOWN_SLASH_STEP: WeaponAttackStep = {
  name: '空降下劈斩',
  damageMult: 1.05,
  startupMs: 30,
  activeMs: 105,
  recoveryMs: 95,
  hitboxOffset: { x: 4, y: 26 },
  hitboxSize: { x: 56, y: 44 },
  knockback: { x: 40, y: 120 },
  lungeVx: 0,
  hitstopMs: COMBAT.LIGHT_HITSTOP_MS,
  shakeIntensity: 2.8,
  breaksShield: false,
  breaksCrackedWall: false,
  slashStyle: 'blade_down_slash',
  tangentAngle: SLASH_TANGENT_ANGLES.blade_down_slash,
  poiseDamage: COMBAT.POISE_DMG_BLADE_LIGHT,
};

export const DOWN_SLASH_ALT_STEP: WeaponAttackStep = {
  name: '逆手空降斩',
  damageMult: 1.08,
  startupMs: 28,
  activeMs: 105,
  recoveryMs: 95,
  hitboxOffset: { x: 4, y: 26 },
  hitboxSize: { x: 58, y: 44 },
  knockback: { x: 42, y: 125 },
  lungeVx: 0,
  hitstopMs: COMBAT.LIGHT_HITSTOP_MS,
  shakeIntensity: 2.9,
  breaksShield: false,
  breaksCrackedWall: false,
  slashStyle: 'blade_down_slash_alt',
  tangentAngle: SLASH_TANGENT_ANGLES.blade_down_slash_alt,
  poiseDamage: COMBAT.POISE_DMG_BLADE_LIGHT,
};

export const BLADE_MORPH_SLASH_STEP: WeaponAttackStep = {
  name: '变形拔刀斩',
  damageMult: 1.45,
  startupMs: 0,
  activeMs: 115,
  recoveryMs: 110,
  hitboxOffset: { x: 38, y: -6 },
  hitboxSize: { x: 84, y: 40 },
  knockback: { x: 185, y: -75 },
  lungeVx: 270,
  hitstopMs: COMBAT.CRIT_HITSTOP_MS,
  shakeIntensity: 4.8,
  breaksShield: false,
  breaksCrackedWall: false,
  slashStyle: 'blade_morph_slash',
  tangentAngle: SLASH_TANGENT_ANGLES.blade_morph_slash,
  poiseDamage: COMBAT.POISE_DMG_BLADE_FINISHER,
};

export const HAMMER_MORPH_SLAM_STEP: WeaponAttackStep = {
  name: '变形跃砸',
  damageMult: COMBAT.HAMMER_MORPH_SLAM_MULT,
  startupMs: 145,
  activeMs: 115,
  recoveryMs: 300,
  hitboxOffset: { x: 34, y: 0 },
  hitboxSize: { x: 64, y: 42 },
  knockback: { x: 300, y: -165 },
  lungeVx: 215,
  hitstopMs: COMBAT.HAMMER_HITSTOP_MS,
  shakeIntensity: 9.0,
  breaksShield: true,
  breaksCrackedWall: true,
  spawnsShockwave: true,
  slashStyle: 'hammer_morph_slam',
  tangentAngle: SLASH_TANGENT_ANGLES.hammer_morph_slam,
  poiseDamage: COMBAT.POISE_DMG_HAMMER_MORPH,
};

export const BLADE_CHARGE_CLEAVE_STEP: WeaponAttackStep = {
  name: BLADE_CHARGE_CONFIG.cleave.name,
  damageMult: BLADE_CHARGE_CONFIG.cleave.damageMult,
  startupMs: BLADE_CHARGE_CONFIG.cleave.startupMs,
  activeMs: BLADE_CHARGE_CONFIG.cleave.activeMs,
  recoveryMs: BLADE_CHARGE_CONFIG.cleave.recoveryMs,
  hitboxOffset: { ...BLADE_CHARGE_CONFIG.cleave.hitboxOffset },
  hitboxSize: { ...BLADE_CHARGE_CONFIG.cleave.hitboxSize },
  knockback: { ...BLADE_CHARGE_CONFIG.cleave.knockback },
  // Crisp small forward half-step (~80 px/s), pure 180° melee cleave without long dash or projectile
  lungeVx: 80,
  hitstopMs: BLADE_CHARGE_CONFIG.cleave.hitstopMs,
  shakeIntensity: BLADE_CHARGE_CONFIG.cleave.shakeIntensity,
  isCrit: false,
  isFinisher: true,
  breaksShield: false,
  breaksCrackedWall: false,
  slashStyle: 'blade_charge_cleave',
  tangentAngle: SLASH_TANGENT_ANGLES.blade_charge_cleave,
  poiseDamage: BLADE_CHARGE_CONFIG.cleave.poiseDamage,
};

export const BLADE_CHARGE_RISING_STEP: WeaponAttackStep = {
  name: BLADE_CHARGE_CONFIG.rising.name,
  damageMult: BLADE_CHARGE_CONFIG.rising.meleeDamageMult,
  startupMs: BLADE_CHARGE_CONFIG.rising.startupMs,
  activeMs: BLADE_CHARGE_CONFIG.rising.activeMs,
  recoveryMs: BLADE_CHARGE_CONFIG.rising.recoveryMs,
  hitboxOffset: { ...BLADE_CHARGE_CONFIG.rising.hitboxOffset },
  hitboxSize: { ...BLADE_CHARGE_CONFIG.rising.hitboxSize },
  knockback: { ...BLADE_CHARGE_CONFIG.rising.knockback },
  lungeVx: 0,
  hitstopMs: BLADE_CHARGE_CONFIG.rising.hitstopMs,
  shakeIntensity: BLADE_CHARGE_CONFIG.rising.shakeIntensity,
  breaksShield: false,
  breaksCrackedWall: false,
  slashStyle: 'blade_charge_rising',
  tangentAngle: SLASH_TANGENT_ANGLES.blade_charge_rising,
  poiseDamage: BLADE_CHARGE_CONFIG.rising.poiseDamage,
};

export const BLADE_CHARGE_METEOR_STEP: WeaponAttackStep = {
  name: BLADE_CHARGE_CONFIG.meteor.name,
  damageMult: BLADE_CHARGE_CONFIG.meteor.damageMult,
  startupMs: BLADE_CHARGE_CONFIG.meteor.startupMs,
  activeMs: BLADE_CHARGE_CONFIG.meteor.activeMs,
  recoveryMs: BLADE_CHARGE_CONFIG.meteor.recoveryMs,
  hitboxOffset: { ...BLADE_CHARGE_CONFIG.meteor.hitboxOffset },
  hitboxSize: { ...BLADE_CHARGE_CONFIG.meteor.hitboxSize },
  knockback: { ...BLADE_CHARGE_CONFIG.meteor.knockback },
  lungeVx: 0,
  hitstopMs: BLADE_CHARGE_CONFIG.meteor.hitstopMs,
  shakeIntensity: BLADE_CHARGE_CONFIG.meteor.shakeIntensity,
  breaksShield: false,
  breaksCrackedWall: false,
  slashStyle: 'blade_charge_meteor',
  tangentAngle: SLASH_TANGENT_ANGLES.blade_charge_meteor,
  poiseDamage: BLADE_CHARGE_CONFIG.meteor.poiseDamage,
};

export const HAMMER_CHARGE_QUAKE_STEP: WeaponAttackStep = {
  name: '超载磁暴震地轰击',
  damageMult: COMBAT.HAMMER_CHARGE_QUAKE_MULT,
  startupMs: 55,
  activeMs: 135,
  recoveryMs: 360,
  hitboxOffset: { x: 36, y: -2 },
  hitboxSize: { x: 76, y: 48 },
  knockback: { x: 330, y: -210 },
  lungeVx: 95,
  hitstopMs: COMBAT.HAMMER_HITSTOP_MS,
  shakeIntensity: 10.5,
  isFinisher: true,
  breaksShield: true,
  breaksCrackedWall: true,
  spawnsShockwave: true,
  slashStyle: 'hammer_charge_quake',
  tangentAngle: SLASH_TANGENT_ANGLES.hammer_charge_quake,
  poiseDamage: COMBAT.POISE_DMG_HAMMER_CHARGE,
};

export const HAMMER_AIR_SPIN_STEP: WeaponAttackStep = {
  name: HAMMER_AIR_SPIN_SLAM_CONFIG.name,
  damageMult: HAMMER_AIR_SPIN_SLAM_CONFIG.spinDamageMult,
  startupMs: 0,
  activeMs: Math.round(HAMMER_AIR_SPIN_SLAM_CONFIG.spinDurationSec * 1000),
  recoveryMs: HAMMER_AIR_SPIN_SLAM_CONFIG.slamRecoveryMs,
  hitboxOffset: { x: 0, y: 0 },
  hitboxSize: {
    x: HAMMER_AIR_SPIN_SLAM_CONFIG.spinRadius * 2,
    y: HAMMER_AIR_SPIN_SLAM_CONFIG.spinRadius * 2,
  },
  knockback: { x: 140, y: -110 },
  lungeVx: 0,
  hitstopMs: HAMMER_AIR_SPIN_SLAM_CONFIG.spinHitstopMs,
  shakeIntensity: HAMMER_AIR_SPIN_SLAM_CONFIG.spinShakeIntensity,
  is360Spin: true,
  breaksShield: true,
  breaksCrackedWall: true,
  slashStyle: HAMMER_AIR_SPIN_SLAM_CONFIG.spinSlashStyle,
  tangentAngle: SLASH_TANGENT_ANGLES.hammer_air_spin,
  poiseDamage: HAMMER_AIR_SPIN_SLAM_CONFIG.spinPoiseDamage,
};

export const HAMMER_AIR_DIVE_STEP: WeaponAttackStep = {
  name: HAMMER_AIR_SPIN_SLAM_CONFIG.name,
  damageMult: HAMMER_AIR_SPIN_SLAM_CONFIG.diveDamageMult,
  startupMs: 0,
  activeMs: 1200,
  recoveryMs: HAMMER_AIR_SPIN_SLAM_CONFIG.slamRecoveryMs,
  hitboxOffset: { x: 0, y: 10 },
  hitboxSize: { ...HAMMER_AIR_SPIN_SLAM_CONFIG.diveHitboxSize },
  knockback: { x: 135, y: 240 },
  lungeVx: 0,
  hitstopMs: 45,
  shakeIntensity: 5.5,
  breaksShield: true,
  breaksCrackedWall: true,
  slashStyle: HAMMER_AIR_SPIN_SLAM_CONFIG.spinSlashStyle,
  tangentAngle: SLASH_TANGENT_ANGLES.hammer_air_spin,
  poiseDamage: 85,
};

export const HAMMER_AIR_SLAM_STEP: WeaponAttackStep = {
  name: HAMMER_AIR_SPIN_SLAM_CONFIG.name,
  damageMult: HAMMER_AIR_SPIN_SLAM_CONFIG.slamDamageMult,
  startupMs: 0,
  activeMs: 95,
  recoveryMs: HAMMER_AIR_SPIN_SLAM_CONFIG.slamRecoveryMs,
  hitboxOffset: { x: 0, y: -4 },
  hitboxSize: { ...HAMMER_AIR_SPIN_SLAM_CONFIG.slamHitboxSize },
  knockback: { x: 320, y: -230 },
  lungeVx: 0,
  hitstopMs: HAMMER_AIR_SPIN_SLAM_CONFIG.slamHitstopMs,
  shakeIntensity: HAMMER_AIR_SPIN_SLAM_CONFIG.slamShakeIntensity,
  isCrit: false,
  isFinisher: true,
  breaksShield: true,
  breaksCrackedWall: true,
  spawnsShockwave: true,
  slashStyle: HAMMER_AIR_SPIN_SLAM_CONFIG.slamSlashStyle,
  tangentAngle: SLASH_TANGENT_ANGLES.hammer_air_slam,
  poiseDamage: HAMMER_AIR_SPIN_SLAM_CONFIG.slamPoiseDamage,
};

export type ChargeAttackKind =
  | 'none'
  | 'blade_cleave'
  | 'blade_rising'
  | 'blade_meteor'
  | 'hammer_quake'
  | 'hammer_air_spin_slam';

export type HammerAirStage = 'none' | 'spin' | 'dive' | 'slam';

export interface PendingChargeEcho {
  timer: number;
  x: number;
  y: number;
  facing: Direction;
  rect: AABB;
  damage: number;
  knockback: Vec2;
  chargeLevel: ChargeEvolutionLevel;
  rangeMult: number;
  poiseDamage: number;
  staggerPower: number;
}

export const HAMMER_SWAP_CANCEL_LOCK_RATIO = 0.35;
export const CHARGE_CLEAVE_FORCED_AFTERIMAGES = 3;
export const CHARGE_RISING_FORCED_AFTERIMAGES = 3;
export const BLADE5_FORCED_AFTERIMAGES = 4;
export const BLADE3_SPIN_FORCED_AFTERIMAGES = 2;
export const HAMMER2_FORCED_AFTERIMAGES = 2;
export const MORPH_FORCED_AFTERIMAGES = 2;
export const CHARGE_COOLDOWN_READY_FLASH_SEC = 0.35;
export const FLASK_VFX_DURATION_SEC = 0.55;
export const FLASK_MIST_INTERVAL_SEC = 0.095;
export const FLASK_FULL_FEEDBACK_SEC = 0.45;
export const CHIBURI_TRIGGER_PROGRESS = 0.22;
export const ECHO_HITBOX_ACTIVE_SEC = 0.085;
export const HAMMER_AIR_DIVE_MAX_SEC = 1.6;
export const COMBO_SHATTER_DURATION_SEC = 0.45;
export const COMBO_RANK_ORDER: Record<ComboRank, number> = {
  '': 0,
  D: 1,
  C: 2,
  B: 3,
  A: 4,
  S: 5,
};

export function moveToward(current: number, target: number, maxDelta: number): number {
  if (Math.abs(target - current) <= maxDelta) return target;
  return current + Math.sign(target - current) * maxDelta;
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}
