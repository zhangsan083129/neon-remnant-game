import {
  ALL_ENEMY_TYPES,
  DEFAULT_UNLOCKED_ABILITIES,
  ECONOMY,
  SAVE_STORAGE_KEY,
} from '../core/Config';
import type {
  AbilityId,
  ActNumber,
  CodexSaveData,
  EnemyType,
  MetaSaveData,
  MetaUpgradeDef,
  MetaUpgradeId,
  OverclockHeatLevel,
  RelicSynergyId,
  RunSummary,
} from '../types/game';

// ============================================================================
// NEON REMNANT v7.0 — Meta Persistence, 6 Upgrades, Heat, Codex & v7 Migration
// ============================================================================

export const SAVE_VERSION = 6;
export const V7_ECONOMY_WIPE_NOTICE =
  '测试版 v7.0 平衡性更新：已重置旧版局外货币与强化等级，您的自定义键位与设置已完整保留';

let moduleV7EconomyWipeNoticePending = false;

/** Returns true once if an existing pre-v7 save was migrated on load, then clears the notice flag. */
export function consumeV7EconomyWipeNotice(): boolean {
  if (!moduleV7EconomyWipeNoticePending) return false;
  moduleV7EconomyWipeNoticePending = false;
  return true;
}

export function hasPendingV7EconomyWipeNotice(): boolean {
  return moduleV7EconomyWipeNoticePending;
}
const VALID_ABILITIES: ReadonlySet<AbilityId> = new Set<AbilityId>([
  'thruster_jump',
  'phase_dash',
]);
const VALID_ENEMY_TYPES: ReadonlySet<EnemyType> = new Set<EnemyType>(ALL_ENEMY_TYPES);
const VALID_SYNERGY_IDS: ReadonlySet<RelicSynergyId> = new Set<RelicSynergyId>([
  'storm_overload',
  'aegis_juggernaut',
  'sky_phantom',
  'rail_cataclysm',
]);

export const META_UPGRADES: MetaUpgradeDef[] = [
  {
    id: 'max_hp',
    name: '强化装甲',
    description: '加固休眠机体纳米装甲层，每级永久提升 +8 最大生命值（满级 +40 HP）。',
    maxLevel: ECONOMY.META_UPGRADE_TUNING.max_hp.maxLevel,
    baseCost: 45,
    costStep: 35,
    valuePerLevel: ECONOMY.META_UPGRADE_TUNING.max_hp.valuePerLevel,
    unit: 'HP',
  },
  {
    id: 'base_atk',
    name: '高频超频',
    description: '校准武器核心共振频率，每级永久提升 +3% 全武器与技能基础伤害（满级 +15%）。',
    maxLevel: ECONOMY.META_UPGRADE_TUNING.base_atk.maxLevel,
    baseCost: 55,
    costStep: 45,
    valuePerLevel: ECONOMY.META_UPGRADE_TUNING.base_atk.valuePerLevel,
    unit: '%',
  },
  {
    id: 'start_shards',
    name: '加密缓存',
    description: '预加载黑市加密密钥，每级进入废土时多携带 +15 初始加密碎片（满级 +60）。',
    maxLevel: 4,
    baseCost: 40,
    costStep: 35,
    valuePerLevel: 15,
    unit: '碎片',
  },
  {
    id: 'max_shield',
    name: '纳米护盾核心',
    description: '扩容能量偏导电容，每级永久提升 +5 最大纳米护盾上限（满级 +25）。',
    maxLevel: ECONOMY.META_UPGRADE_TUNING.max_shield.maxLevel,
    baseCost: 45,
    costStep: 35,
    valuePerLevel: ECONOMY.META_UPGRADE_TUNING.max_shield.valuePerLevel,
    unit: '护盾',
  },
  {
    id: 'nano_heal',
    name: '医疗纳米提纯',
    description: '提纯修复纳米群活性，每级永久提升 +8% 治疗舱、宝箱修复与处决回血效果（满级 +32%）。',
    maxLevel: 4,
    baseCost: 50,
    costStep: 40,
    valuePerLevel: 8,
    unit: '%',
  },
  {
    id: 'market_vip',
    name: '黑市VIP协议',
    description: '解锁高权限黑市折扣协议，每级降低 5% 商店与锻造售价（满级 -20%）并温和提升稀有/史诗芯片概率。',
    maxLevel: 4,
    baseCost: 60,
    costStep: 50,
    valuePerLevel: 5,
    unit: '%',
  },
];

const UPGRADE_MAP = new Map<MetaUpgradeId, MetaUpgradeDef>(
  META_UPGRADES.map((def) => [def.id, def]),
);

function createEmptyCodex(): CodexSaveData {
  return {
    enemyKills: {},
    discoveredEnemies: [],
    discoveredRelics: [],
    discoveredSynergies: [],
  };
}

function createZeroUpgrades(): Record<MetaUpgradeId, number> {
  return {
    max_hp: 0,
    base_atk: 0,
    start_shards: 0,
    max_shield: 0,
    nano_heal: 0,
    market_vip: 0,
  };
}

function createDefaultMetaSave(): MetaSaveData {
  return {
    version: SAVE_VERSION,
    shards: 0,
    unlockedAbilities: [...DEFAULT_UNLOCKED_ABILITIES],
    upgrades: createZeroUpgrades(),
    bestDepth: 0,
    bestAct: 1,
    bossDefeatedCount: 0,
    totalRuns: 0,
    totalKills: 0,
    heatLevel: 0,
    highestHeatCleared: -1,
    codex: createEmptyCodex(),
    v7EconomyWipeApplied: true,
  };
}

function clampNonNegInt(value: unknown, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(max, Math.floor(value)));
}

function clampActNumber(value: unknown): ActNumber {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 1;
  const n = Math.floor(value);
  if (n >= 3) return 3;
  if (n === 2) return 2;
  return 1;
}

function clampHeatLevel(value: unknown): OverclockHeatLevel {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  const n = Math.floor(value);
  if (n >= 3) return 3;
  if (n === 2) return 2;
  if (n === 1) return 1;
  return 0;
}

function clampHighestHeatCleared(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return -1;
  const n = Math.floor(value);
  if (n < 0) return -1;
  return Math.min(3, n);
}

function sanitizeCodex(raw: unknown): CodexSaveData {
  const empty = createEmptyCodex();
  if (!raw || typeof raw !== 'object') return empty;
  const obj = raw as Record<string, unknown>;

  const enemyKills: Partial<Record<EnemyType, number>> = {};
  const enemySet = new Set<EnemyType>();

  if (obj.enemyKills && typeof obj.enemyKills === 'object') {
    const rawKills = obj.enemyKills as Record<string, unknown>;
    for (const [k, v] of Object.entries(rawKills)) {
      if (VALID_ENEMY_TYPES.has(k as EnemyType)) {
        const count = clampNonNegInt(v);
        if (count > 0) {
          enemyKills[k as EnemyType] = count;
          enemySet.add(k as EnemyType);
        }
      }
    }
  }

  if (Array.isArray(obj.discoveredEnemies)) {
    for (const entry of obj.discoveredEnemies) {
      if (typeof entry === 'string' && VALID_ENEMY_TYPES.has(entry as EnemyType)) {
        enemySet.add(entry as EnemyType);
      }
    }
  }

  const relicSet = new Set<string>();
  if (Array.isArray(obj.discoveredRelics)) {
    for (const entry of obj.discoveredRelics) {
      if (typeof entry === 'string' && entry.trim().length > 0) {
        relicSet.add(entry);
      }
    }
  }

  const synergySet = new Set<RelicSynergyId>();
  if (Array.isArray(obj.discoveredSynergies)) {
    for (const entry of obj.discoveredSynergies) {
      if (typeof entry === 'string' && VALID_SYNERGY_IDS.has(entry as RelicSynergyId)) {
        synergySet.add(entry as RelicSynergyId);
      }
    }
  }

  return {
    enemyKills,
    discoveredEnemies: Array.from(enemySet),
    discoveredRelics: Array.from(relicSet),
    discoveredSynergies: Array.from(synergySet),
  };
}

function sanitizeMetaSave(raw: unknown): MetaSaveData {
  const fallback = createDefaultMetaSave();
  if (!raw || typeof raw !== 'object') return fallback;

  const obj = raw as Record<string, unknown>;
  const rawAbilities = Array.isArray(obj.unlockedAbilities)
    ? obj.unlockedAbilities
    : [];
  // Always guarantee default full-mobility abilities are unlocked
  const abilitySet = new Set<AbilityId>(DEFAULT_UNLOCKED_ABILITIES);
  for (const entry of rawAbilities) {
    if (typeof entry === 'string' && VALID_ABILITIES.has(entry as AbilityId)) {
      abilitySet.add(entry as AbilityId);
    }
  }

  const rawUpgrades =
    obj.upgrades && typeof obj.upgrades === 'object'
      ? (obj.upgrades as Record<string, unknown>)
      : {};

  const upgrades: Record<MetaUpgradeId, number> = {
    max_hp: clampNonNegInt(
      rawUpgrades.max_hp,
      UPGRADE_MAP.get('max_hp')?.maxLevel ?? 5,
    ),
    base_atk: clampNonNegInt(
      rawUpgrades.base_atk,
      UPGRADE_MAP.get('base_atk')?.maxLevel ?? 5,
    ),
    start_shards: clampNonNegInt(
      rawUpgrades.start_shards,
      UPGRADE_MAP.get('start_shards')?.maxLevel ?? 4,
    ),
    max_shield: clampNonNegInt(
      rawUpgrades.max_shield,
      UPGRADE_MAP.get('max_shield')?.maxLevel ?? 5,
    ),
    nano_heal: clampNonNegInt(
      rawUpgrades.nano_heal,
      UPGRADE_MAP.get('nano_heal')?.maxLevel ?? 4,
    ),
    market_vip: clampNonNegInt(
      rawUpgrades.market_vip,
      UPGRADE_MAP.get('market_vip')?.maxLevel ?? 4,
    ),
  };

  return {
    version: SAVE_VERSION,
    shards: clampNonNegInt(obj.shards),
    unlockedAbilities: Array.from(abilitySet),
    upgrades,
    bestDepth: clampNonNegInt(obj.bestDepth),
    bestAct: clampActNumber(obj.bestAct),
    bossDefeatedCount: clampNonNegInt(obj.bossDefeatedCount),
    totalRuns: clampNonNegInt(obj.totalRuns),
    totalKills: clampNonNegInt(obj.totalKills),
    heatLevel: clampHeatLevel(obj.heatLevel),
    highestHeatCleared: clampHighestHeatCleared(obj.highestHeatCleared),
    codex: sanitizeCodex(obj.codex),
    v7EconomyWipeApplied: obj.v7EconomyWipeApplied === true,
  };
}

function safeStorageGet(key: string): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, value: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore quota / private-mode storage errors cleanly.
  }
}

function safeStorageRemove(key: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage unavailability cleanly.
  }
}

export class MetaSave {
  private data: MetaSaveData;
  private v7EconomyWipeNoticePending = false;

  constructor() {
    this.data = this.load();
  }

  private load(): MetaSaveData {
    this.v7EconomyWipeNoticePending = false;
    moduleV7EconomyWipeNoticePending = false;

    const raw = safeStorageGet(SAVE_STORAGE_KEY);
    if (!raw) {
      // Brand-new save: starts with v7EconomyWipeApplied = true and MUST NOT trigger wipe notice.
      return createDefaultMetaSave();
    }
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') {
        return createDefaultMetaSave();
      }
      const obj = parsed as Record<string, unknown>;
      const sanitized = sanitizeMetaSave(parsed);

      if (obj.v7EconomyWipeApplied !== true) {
        // v7.0 One-Time Economy Wipe Migration:
        // Reset shards, all permanent upgrades, and persisted heatLevel to 0 while
        // preserving codex/stats and leaving keybinds, gamepad, audio, and control settings untouched.
        const migrated: MetaSaveData = {
          ...sanitized,
          version: SAVE_VERSION,
          shards: 0,
          upgrades: createZeroUpgrades(),
          heatLevel: 0,
          v7EconomyWipeApplied: true,
        };
        this.v7EconomyWipeNoticePending = true;
        moduleV7EconomyWipeNoticePending = true;
        safeStorageSet(SAVE_STORAGE_KEY, JSON.stringify(migrated));
        return migrated;
      }

      return {
        ...sanitized,
        version: SAVE_VERSION,
        v7EconomyWipeApplied: true,
      };
    } catch {
      // Corrupted JSON falls back cleanly to a fresh save without triggering migration notice.
      return createDefaultMetaSave();
    }
  }

  public hasPendingV7EconomyWipeNotice(): boolean {
    return this.v7EconomyWipeNoticePending && moduleV7EconomyWipeNoticePending;
  }

  public consumeV7EconomyWipeNotice(): boolean {
    if (!this.v7EconomyWipeNoticePending || !moduleV7EconomyWipeNoticePending) {
      this.v7EconomyWipeNoticePending = false;
      return false;
    }
    this.v7EconomyWipeNoticePending = false;
    moduleV7EconomyWipeNoticePending = false;
    return true;
  }

  private persist(): void {
    this.data.version = SAVE_VERSION;
    this.data.v7EconomyWipeApplied = true;
    safeStorageSet(SAVE_STORAGE_KEY, JSON.stringify(this.data));
  }

  public hasSavedProgress(): boolean {
    return (
      this.data.totalRuns > 0 ||
      this.data.shards > 0 ||
      this.data.upgrades.max_hp > 0 ||
      this.data.upgrades.base_atk > 0 ||
      this.data.upgrades.start_shards > 0 ||
      this.data.upgrades.max_shield > 0 ||
      this.data.upgrades.nano_heal > 0 ||
      this.data.upgrades.market_vip > 0 ||
      this.data.highestHeatCleared >= 0 ||
      this.data.codex.discoveredEnemies.length > 0 ||
      this.data.codex.discoveredRelics.length > 0
    );
  }

  public getData(): MetaSaveData {
    return {
      ...this.data,
      unlockedAbilities: [...this.data.unlockedAbilities],
      upgrades: { ...this.data.upgrades },
      codex: {
        enemyKills: { ...this.data.codex.enemyKills },
        discoveredEnemies: [...this.data.codex.discoveredEnemies],
        discoveredRelics: [...this.data.codex.discoveredRelics],
        discoveredSynergies: [...this.data.codex.discoveredSynergies],
      },
    };
  }

  public addShards(n: number): void {
    const amount = clampNonNegInt(n);
    if (amount <= 0) return;
    this.data.shards += amount;
    this.persist();
  }

  public spendShards(n: number): boolean {
    if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) return false;
    const cost = Math.floor(n);
    if (this.data.shards < cost) return false;
    this.data.shards -= cost;
    this.persist();
    return true;
  }

  public unlockAbility(id: AbilityId): boolean {
    if (!VALID_ABILITIES.has(id)) return false;
    if (this.data.unlockedAbilities.includes(id)) return false;
    this.data.unlockedAbilities.push(id);
    this.persist();
    return true;
  }

  public hasAbility(id: AbilityId): boolean {
    return this.data.unlockedAbilities.includes(id);
  }

  public getUpgradeCost(id: MetaUpgradeId): number | null {
    const def = UPGRADE_MAP.get(id);
    if (!def) return null;
    const level = this.data.upgrades[id] ?? 0;
    if (level >= def.maxLevel) return null;
    // v6.0 Steeper mid/late permanent upgrade cost curve
    const midLateSurcharge =
      level >= 2 ? Math.round(def.costStep * 0.5 * (level - 1) * level) : 0;
    const rawCost = def.baseCost + level * def.costStep + midLateSurcharge;
    return Math.round(rawCost / 5) * 5;
  }

  public purchaseUpgrade(id: MetaUpgradeId): boolean {
    const cost = this.getUpgradeCost(id);
    if (cost === null) return false;
    if (!this.spendShards(cost)) return false;
    this.data.upgrades[id] = (this.data.upgrades[id] ?? 0) + 1;
    this.persist();
    return true;
  }

  public getMaxHpBonus(): number {
    const def = UPGRADE_MAP.get('max_hp');
    const perLevel = def ? def.valuePerLevel : ECONOMY.META_UPGRADE_TUNING.max_hp.valuePerLevel;
    return (this.data.upgrades.max_hp ?? 0) * perLevel;
  }

  public getBaseAtkMult(): number {
    const def = UPGRADE_MAP.get('base_atk');
    const perLevelPct = def
      ? def.valuePerLevel
      : ECONOMY.META_UPGRADE_TUNING.base_atk.valuePerLevel;
    return 1 + (this.data.upgrades.base_atk ?? 0) * (perLevelPct / 100);
  }

  public getStartShards(): number {
    const def = UPGRADE_MAP.get('start_shards');
    const perLevel = def ? def.valuePerLevel : 15;
    return (this.data.upgrades.start_shards ?? 0) * perLevel;
  }

  public getMaxShieldBonus(): number {
    const def = UPGRADE_MAP.get('max_shield');
    const perLevel = def
      ? def.valuePerLevel
      : ECONOMY.META_UPGRADE_TUNING.max_shield.valuePerLevel;
    return (this.data.upgrades.max_shield ?? 0) * perLevel;
  }

  public getHealEfficiencyMult(): number {
    const def = UPGRADE_MAP.get('nano_heal');
    const perLevelPct = def ? def.valuePerLevel : 8;
    return 1 + (this.data.upgrades.nano_heal ?? 0) * (perLevelPct / 100);
  }

  public getShopDiscountRatio(): number {
    const def = UPGRADE_MAP.get('market_vip');
    const perLevelPct = def ? def.valuePerLevel : 5;
    return Math.min(0.45, (this.data.upgrades.market_vip ?? 0) * (perLevelPct / 100));
  }

  public getRareDropBias(): number {
    const level = this.data.upgrades.market_vip ?? 0;
    return Math.min(1, level * 0.13);
  }

  public getHeatLevel(): OverclockHeatLevel {
    return this.data.heatLevel;
  }

  public setHeatLevel(level: OverclockHeatLevel): void {
    const clamped = clampHeatLevel(level);
    if (this.data.heatLevel === clamped) return;
    this.data.heatLevel = clamped;
    this.persist();
  }

  public recordActReached(act: ActNumber): void {
    const clamped = clampActNumber(act);
    if (clamped > this.data.bestAct) {
      this.data.bestAct = clamped;
      this.persist();
    }
  }

  public recordEnemyEncounter(type: EnemyType): void {
    if (!VALID_ENEMY_TYPES.has(type)) return;
    if (!this.data.codex.discoveredEnemies.includes(type)) {
      this.data.codex.discoveredEnemies.push(type);
      this.persist();
    }
  }

  public recordEnemyKill(type: EnemyType): void {
    if (!VALID_ENEMY_TYPES.has(type)) return;
    if (!this.data.codex.discoveredEnemies.includes(type)) {
      this.data.codex.discoveredEnemies.push(type);
    }
    this.data.codex.enemyKills[type] = (this.data.codex.enemyKills[type] ?? 0) + 1;
    this.persist();
  }

  public recordRelicDiscovered(relicId: string): void {
    if (!relicId || typeof relicId !== 'string') return;
    if (!this.data.codex.discoveredRelics.includes(relicId)) {
      this.data.codex.discoveredRelics.push(relicId);
      this.persist();
    }
  }

  public recordSynergyDiscovered(synergyId: RelicSynergyId): void {
    if (!VALID_SYNERGY_IDS.has(synergyId)) return;
    if (!this.data.codex.discoveredSynergies.includes(synergyId)) {
      this.data.codex.discoveredSynergies.push(synergyId);
      this.persist();
    }
  }

  public recordRunResult(summary: RunSummary, bestDepth: number): void {
    this.data.totalRuns += 1;
    this.data.totalKills += clampNonNegInt(summary.enemiesKilled);
    const bossesCleared =
      typeof summary.bossesDefeated === 'number' && summary.bossesDefeated > 0
        ? clampNonNegInt(summary.bossesDefeated)
        : summary.bossDefeated
          ? 1
          : 0;
    this.data.bossDefeatedCount += bossesCleared;

    const depth = clampNonNegInt(bestDepth);
    if (depth > this.data.bestDepth) {
      this.data.bestDepth = depth;
    }

    if (summary.actReached !== undefined) {
      const act = clampActNumber(summary.actReached);
      if (act > this.data.bestAct) {
        this.data.bestAct = act;
      }
    }

    // Track highest Overclock Heat cleared on full Act III campaign victory
    if (summary.victory && (summary.actReached === undefined || summary.actReached >= 3)) {
      const heat = clampHeatLevel(summary.heatLevel ?? this.data.heatLevel);
      if (heat > this.data.highestHeatCleared) {
        this.data.highestHeatCleared = heat;
      }
      this.data.bestAct = 3;
    }

    this.persist();
  }

  public resetSave(): void {
    this.data = createDefaultMetaSave();
    this.v7EconomyWipeNoticePending = false;
    moduleV7EconomyWipeNoticePending = false;
    safeStorageRemove(SAVE_STORAGE_KEY);
  }
}
