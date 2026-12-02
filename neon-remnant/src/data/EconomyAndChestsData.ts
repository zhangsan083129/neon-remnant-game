import type { ActNumber, ChestTier, ChestTierDef } from '../types/game';
import { CHARGE_LEVEL_CONFIG, FLASK_CONFIG } from './PaletteAndCombatData';

export const CHEST_TIER_DEFS: Record<ChestTier, ChestTierDef> = {
  supply: {
    tier: 'supply',
    level: 1,
    name: '锈铁补给箱',
    subtitle: 'TIER I // 立即回复生命、护盾并掉落数据碎片',
    accentColor: '#7D9B8A',
    glowColor: '#A8D8B9',
    choiceCount: 0,
  },
  standard: {
    tier: 'standard',
    level: 2,
    name: '制式芯片箱',
    subtitle: 'TIER II // 2 选 1 战术芯片（78% 普通 / 22% 稀有）',
    accentColor: '#00F0FF',
    glowColor: '#66F7FF',
    choiceCount: 2,
  },
  golden: {
    tier: 'golden',
    level: 3,
    name: '黄金加密箱',
    subtitle: 'TIER III // 3 选 1 高阶芯片（稀有起步，概率史诗或免费武器升阶）',
    accentColor: '#FFAE00',
    glowColor: '#FFE066',
    choiceCount: 3,
  },
  epic: {
    tier: 'epic',
    level: 4,
    name: '超频史诗核心箱',
    subtitle: 'TIER IV // 3 选 1 史诗核心（高质变史诗芯片保障）',
    accentColor: '#FF2A85',
    glowColor: '#D45BFF',
    choiceCount: 3,
  },
};

export const ROOM_CHEST_CONFIG = {
  WAVE1_CHANCE: 0.42,
  WAVE2_CHANCE: 0.68,
  ELITE_CHANCE: 1.0,
  FLAWLESS_CHANCE_BONUS: 0.18,
  DROP_ANIM_DURATION_SEC: 0.45,

  TIER_WEIGHTS_WAVE1: {
    supply: 48,
    standard: 38,
    golden: 12,
    epic: 2,
  } as Record<ChestTier, number>,
  TIER_WEIGHTS_WAVE2: {
    supply: 32,
    standard: 42,
    golden: 21,
    epic: 5,
  } as Record<ChestTier, number>,
  /** Elite rooms are guaranteed >= standard (supply = 0) with heavy golden/epic weights */
  TIER_WEIGHTS_ELITE: {
    supply: 0,
    standard: 24,
    golden: 52,
    epic: 24,
  } as Record<ChestTier, number>,

  ACT_TIER_WEIGHT_SHIFT: {
    1: { supply: 0, standard: 0, golden: 0, epic: 0 },
    2: { supply: -8, standard: 2, golden: 4, epic: 2 },
    3: { supply: -14, standard: 2, golden: 7, epic: 5 },
  } as Record<ActNumber, Record<ChestTier, number>>,
  DEPTH_TIER_SHIFT_PER_ROOM: {
    supply: -1.5,
    standard: 0.3,
    golden: 0.8,
    epic: 0.4,
  } as Record<ChestTier, number>,
  DEPTH_TIER_SHIFT_MAX_DEPTH: 6,
  FLAWLESS_TIER_WEIGHT_SHIFT: {
    supply: -18,
    standard: 4,
    golden: 10,
    epic: 4,
  } as Record<ChestTier, number>,

  SUPPLY_HEAL_HP: 18,
  SUPPLY_SHIELD_GAIN: 15,
  SUPPLY_SHARDS_MIN: 8,
  SUPPLY_SHARDS_MAX: 14,

  STANDARD_COMMON_RATE: 0.78,
  STANDARD_RARE_RATE: 0.22,

  GOLDEN_WEAPON_UPGRADE_CHANCE: 0.28,
  GOLDEN_EPIC_CHANCE: 0.22,

  NO_CHEST_FALLBACK_SHARDS_MIN: 3,
  NO_CHEST_FALLBACK_SHARDS_MAX: 6,
  NO_CHEST_MICRO_HEAL_HP: 8,
  NO_CHEST_MICRO_SHIELD: 8,
} as const;

export function getRoomChestTierWeights(options: {
  isElite?: boolean;
  totalWaves?: number;
  act?: ActNumber;
  depth?: number;
  flawless?: boolean;
  rareDropBias?: number;
}): Record<ChestTier, number> {
  const isElite = Boolean(options.isElite);
  const totalWaves = options.totalWaves ?? 1;
  const act: ActNumber = options.act ?? 1;
  const depth = Math.max(
    0,
    Math.min(ROOM_CHEST_CONFIG.DEPTH_TIER_SHIFT_MAX_DEPTH, options.depth ?? 0),
  );
  const flawless = Boolean(options.flawless);
  const rareDropBias = Math.max(0, options.rareDropBias ?? 0);

  const base = isElite
    ? ROOM_CHEST_CONFIG.TIER_WEIGHTS_ELITE
    : totalWaves >= 2
      ? ROOM_CHEST_CONFIG.TIER_WEIGHTS_WAVE2
      : ROOM_CHEST_CONFIG.TIER_WEIGHTS_WAVE1;
  const actShift = ROOM_CHEST_CONFIG.ACT_TIER_WEIGHT_SHIFT[act] ?? ROOM_CHEST_CONFIG.ACT_TIER_WEIGHT_SHIFT[1];
  const depthShift = ROOM_CHEST_CONFIG.DEPTH_TIER_SHIFT_PER_ROOM;
  const flawlessShift = ROOM_CHEST_CONFIG.FLAWLESS_TIER_WEIGHT_SHIFT;

  let supply =
    base.supply +
    actShift.supply +
    depthShift.supply * depth +
    (flawless ? flawlessShift.supply : 0) -
    rareDropBias * 18;
  let standard =
    base.standard +
    actShift.standard +
    depthShift.standard * depth +
    (flawless ? flawlessShift.standard : 0);
  let golden =
    base.golden +
    actShift.golden +
    depthShift.golden * depth +
    (flawless ? flawlessShift.golden : 0) +
    rareDropBias * 12;
  let epic =
    base.epic +
    actShift.epic +
    depthShift.epic * depth +
    (flawless ? flawlessShift.epic : 0) +
    rareDropBias * 6;

  if (isElite) {
    supply = 0;
  }

  return {
    supply: Math.max(0, supply),
    standard: Math.max(0, standard),
    golden: Math.max(0, golden),
    epic: Math.max(0, epic),
  };
}

export interface ActDepthScalingConfig {
  hpMin: number;
  hpMax: number;
  damageMin: number;
  damageMax: number;
  poiseMult: number;
  speedMult: number;
  telegraphMult: number;
  maxDepthForRamp: number;
}

export interface ActDepthScalingResult {
  hpMult: number;
  damageMult: number;
  poiseMult: number;
  speedMult: number;
  telegraphMult: number;
}

export const ACT_DEPTH_SCALING: Record<ActNumber, ActDepthScalingConfig> = {
  1: {
    hpMin: 1.05,
    hpMax: 1.3,
    damageMin: 1.0,
    damageMax: 1.15,
    poiseMult: 1.0,
    speedMult: 1.0,
    telegraphMult: 1.0,
    maxDepthForRamp: 6,
  },
  2: {
    hpMin: 1.85,
    hpMax: 2.35,
    damageMin: 1.35,
    damageMax: 1.55,
    poiseMult: 1.45,
    speedMult: 1.1,
    telegraphMult: 0.94,
    maxDepthForRamp: 6,
  },
  3: {
    hpMin: 2.9,
    hpMax: 3.65,
    damageMin: 1.75,
    damageMax: 2.0,
    poiseMult: 1.9,
    speedMult: 1.18,
    telegraphMult: 0.88,
    maxDepthForRamp: 6,
  },
};

export function getActDepthScaling(
  act: ActNumber,
  depth: number,
  isBoss = false,
): ActDepthScalingResult {
  const cfg = ACT_DEPTH_SCALING[act] ?? ACT_DEPTH_SCALING[1];
  const t = Math.max(0, Math.min(1, depth / Math.max(1, cfg.maxDepthForRamp)));
  if (isBoss) {
    // Bosses use explicit Act HP (720 / 1680 / 2850) & poise (170 / 260 / 380) without double-scaling
    return {
      hpMult: 1.0,
      damageMult: cfg.damageMin,
      poiseMult: 1.0,
      speedMult: 1.0,
      telegraphMult: 1.0,
    };
  }
  return {
    hpMult: cfg.hpMin + (cfg.hpMax - cfg.hpMin) * t,
    damageMult: cfg.damageMin + (cfg.damageMax - cfg.damageMin) * t,
    poiseMult: cfg.poiseMult,
    speedMult: cfg.speedMult,
    telegraphMult: cfg.telegraphMult,
  };
}

/** v7.0 Shard multiplier for Heat-promoted random elites (down from 2.2; dedicated elite challenge rooms keep higher reward) */
export const HEAT_RANDOM_ELITE_SHARD_MULT = 1.55;

/** v7.0 Black-Market Shop reroll cost schedule & per-shop cap */
export const SHOP_REROLL_COSTS = [35, 65, 105] as const;
export const SHOP_MAX_REROLLS = 3;

export function getShopRerollCost(rerollsUsed: number): number | null {
  if (!Number.isFinite(rerollsUsed) || rerollsUsed < 0) return SHOP_REROLL_COSTS[0];
  const idx = Math.floor(rerollsUsed);
  if (idx >= SHOP_MAX_REROLLS || idx >= SHOP_REROLL_COSTS.length) return null;
  return SHOP_REROLL_COSTS[idx];
}

export const ECONOMY = {
  NORMAL_DROP_CHANCE: 0.65,
  NORMAL_SHARD_MIN: 2,
  NORMAL_SHARD_MAX: 5,
  HEAVY_SHARD_MIN: 5,
  HEAVY_SHARD_MAX: 8,
  ELITE_BONUS_MIN: 10,
  ELITE_BONUS_MAX: 14,
  HEAT_RANDOM_ELITE_SHARD_MULT,
  ELITE_ROOM_SHARD_MULT: 2.2,
  BOSS_SHARDS: {
    boss_v09: 35,
    boss_chimera: 55,
    boss_seraph: 80,
  } as const,
  ACT_PRICE_MULT: {
    1: 1.0,
    2: 1.3,
    3: 1.6,
  } as Record<ActNumber, number>,
  SHOP_BASE_PRICES: {
    commonRelic: 50,
    rareRelic: 85,
    /** v7.0 ~+20% widened epic relic pricing tier (130 -> 155) */
    epicRelic: 155,
    weaponUpgradeBase: 70,
    weaponUpgradeStep: 45,
    forgeModMin: 85,
    /** v7.0 ~+20% widened high-tier weapon mod pricing tier (110 -> 130) */
    forgeModMax: 130,
    healPod: 40,
    shieldPod: 45,
    purgePod: 50,
    /** v8.0 Nano-Flask shop refill (+1 charge) & Charge Evolution Core base costs */
    flaskRefill: FLASK_CONFIG.shopRefillPrice,
    chargeCoreLv2: CHARGE_LEVEL_CONFIG[2].upgradeBaseCost,
    chargeCoreLv3: CHARGE_LEVEL_CONFIG[3].upgradeBaseCost,
  } as const,
  SHARD_MAGNET_BONUS_PER_STACK: 0.2,
  SHARD_MAGNET_CHEST_HEAL_PER_STACK: 6,
  GREED_PROTOCOL_SHARD_STEP: 80,
  GREED_PROTOCOL_BONUS_PER_STEP: 0.05,
  GREED_PROTOCOL_MAX_BONUS: 0.35,
  META_UPGRADE_TUNING: {
    max_hp: { valuePerLevel: 10, maxLevel: 5 },
    base_atk: { valuePerLevel: 5, maxLevel: 5 },
    max_shield: { valuePerLevel: 6, maxLevel: 5 },
  } as const,
} as const;
