import type { ActNumber, BiomeDef, BiomeId, OverclockHeatDef, OverclockHeatLevel } from '../types/game';
import { PALETTE } from './PaletteAndCombatData';

// ============================================================================
// v5.0 THREE-ACT BIOMES & OVERCLOCK HEAT DEFINITIONS
// ============================================================================

export const ACT_TO_BIOME: Record<ActNumber, BiomeId> = {
  1: 'wasteland',
  2: 'refinery',
  3: 'spire',
};

export const BIOME_DEFS: Record<BiomeId, BiomeDef> = {
  wasteland: {
    id: 'wasteland',
    act: 1,
    name: '锈蚀废土中继区',
    subtitle: 'ACT I // RUST WASTELAND RELAY',
    bossType: 'boss_v09',
    bossName: 'V-09 裁决者',
    accentColor: PALETTE.NEON_CYAN,
    secondaryColor: PALETTE.NEON_MAGENTA,
    skyTop: '#070912',
    skyBottom: '#141B30',
    steelDark: '#1A2030',
    steelMid: '#2A344B',
    steelLight: '#42506E',
  },
  refinery: {
    id: 'refinery',
    act: 2,
    name: '生化酸液精炼厂',
    subtitle: 'ACT II // BIO-ACID REFINERY',
    bossType: 'boss_chimera',
    bossName: 'CHIMERA-04 腐殖炼金母体',
    accentColor: PALETTE.ACID_GREEN,
    secondaryColor: PALETTE.REFINERY_PURPLE,
    skyTop: '#0B0614',
    skyBottom: '#1F1336',
    steelDark: '#1E162E',
    steelMid: '#33244D',
    steelLight: '#563D7A',
  },
  spire: {
    id: 'spire',
    act: 3,
    name: '天穹神经主脑塔',
    subtitle: 'ACT III // SKYLINE NEURAL SPIRE',
    bossType: 'boss_seraph',
    bossName: 'SERAPH-PRIME 零号炽天使',
    accentColor: PALETTE.SPIRE_GOLD,
    secondaryColor: PALETTE.SPIRE_CRIMSON,
    skyTop: '#0F182B',
    skyBottom: '#2B3E5E',
    steelDark: '#3A475E',
    steelMid: '#6E7F9E',
    steelLight: '#CBD8ED',
  },
};

export const OVERCLOCK_HEAT_DEFS: Record<OverclockHeatLevel, OverclockHeatDef> = {
  0: {
    level: 0,
    name: '标准同步 [HEAT 0]',
    subtitle: '标准战役难度，适合熟悉三章流程与全构筑体系 · 局外结算荣誉碎片 ×1.0',
    enemyHpMult: 1.0,
    enemySpeedMult: 1.0,
    eliteChanceBonus: 0,
    shardRewardMult: 1.0,
    shardMult: 1.0,
    accentColor: PALETTE.NEON_CYAN,
  },
  1: {
    level: 1,
    name: '一线超频 [HEAT 1]',
    subtitle: '敌机血量 +22%、攻速移速 +10%、精英率 +15% · 局外结算荣誉碎片 ×1.08',
    enemyHpMult: 1.22,
    enemySpeedMult: 1.1,
    eliteChanceBonus: 0.15,
    shardRewardMult: 1.08,
    shardMult: 1.08,
    accentColor: PALETTE.ACID_GREEN,
  },
  2: {
    level: 2,
    name: '临界过载 [HEAT 2]',
    subtitle: '敌机血量 +48%、攻速移速 +20%、精英率 +32% · 局外结算荣誉碎片 ×1.16',
    enemyHpMult: 1.48,
    enemySpeedMult: 1.2,
    eliteChanceBonus: 0.32,
    shardRewardMult: 1.16,
    shardMult: 1.16,
    accentColor: PALETTE.NEON_AMBER,
  },
  3: {
    level: 3,
    name: '神经熔毁 [HEAT 3]',
    subtitle: '敌机血量 +80%、攻速移速 +30%、高频双词缀精英 · 局外结算荣誉碎片 ×1.25',
    enemyHpMult: 1.8,
    enemySpeedMult: 1.3,
    eliteChanceBonus: 0.5,
    shardRewardMult: 1.25,
    shardMult: 1.25,
    accentColor: PALETTE.NEON_MAGENTA,
  },
};

/** v7.0 Canonical alias for Overclock Heat definitions */
export const HEAT_LEVELS = OVERCLOCK_HEAT_DEFS;
