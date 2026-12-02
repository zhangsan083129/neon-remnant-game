import {
  CHARGE_LEVEL_CONFIG,
  COMBAT,
  DEFAULT_BUILD_MODIFIERS,
  ECONOMY,
  FLASK_CONFIG,
  PALETTE,
  PHASE_BARRIER_CONFIG,
  ROOM_CHEST_CONFIG,
  SHOP_MAX_REROLLS,
  SHOP_REROLL_COSTS,
  WEAPON_BALANCE,
  WEAPON_DEFS,
  getShopRerollCost,
} from '../core/Config';
import type {
  ActNumber,
  ChargeEvolutionLevel,
  ChargeEvolutionOffer,
  ChestTier,
  ComputedBuildModifiers,
  MetaSaveData,
  RelicDef,
  RelicRarity,
  RelicSynergyDef,
  RelicSynergyId,
  ShopGenerateContext,
  ShopItemOffer,
  WeaponDef,
  WeaponId,
  WeaponModDef,
  WeaponModId,
} from '../types/game';

export { SHOP_MAX_REROLLS, SHOP_REROLL_COSTS, WEAPON_DEFS, getShopRerollCost };
import { RELIC_POOL, RELIC_SYNERGIES } from '../data/RelicsAndSynergiesData';
import { WEAPON_MOD_POOL } from '../data/WeaponsAndModsData';

export { RELIC_POOL, RELIC_SYNERGIES } from '../data/RelicsAndSynergiesData';
export { WEAPON_MOD_POOL } from '../data/WeaponsAndModsData';

const RELIC_MAP = new Map<string, RelicDef>(RELIC_POOL.map((r) => [r.id, r]));
const SYNERGY_MAP = new Map<RelicSynergyId, RelicSynergyDef>(
  RELIC_SYNERGIES.map((s) => [s.id, s]),
);
const WEAPON_MOD_MAP = new Map<WeaponModId, WeaponModDef>(
  WEAPON_MOD_POOL.map((m) => [m.id, m]),
);

const RARITY_SHOP_COST: Record<RelicRarity, number> = {
  common: ECONOMY.SHOP_BASE_PRICES.commonRelic,
  rare: ECONOMY.SHOP_BASE_PRICES.rareRelic,
  epic: ECONOMY.SHOP_BASE_PRICES.epicRelic,
};

const WEAPON_LEVEL_DAMAGE_STEP = WEAPON_BALANCE.WEAPON_LEVEL_DAMAGE_STEP;
const META_HP_PER_LEVEL = ECONOMY.META_UPGRADE_TUNING.max_hp.valuePerLevel;
const META_ATK_PER_LEVEL = ECONOMY.META_UPGRADE_TUNING.base_atk.valuePerLevel / 100;
const META_SHIELD_PER_LEVEL = ECONOMY.META_UPGRADE_TUNING.max_shield.valuePerLevel;
const META_HEAL_PER_LEVEL = 0.15;
const META_VIP_DISCOUNT_PER_LEVEL = 0.08;
const META_VIP_RARE_BIAS_PER_LEVEL = 0.22;
const MIN_DASH_COOLDOWN_MULT = 0.4;
const MAX_HAMMER_DAMAGE_REDUCTION = 0.45;
const MAX_SHOP_DISCOUNT = 0.45;
const MAX_GREED_DAMAGE_BONUS = ECONOMY.GREED_PROTOCOL_MAX_BONUS;

function shuffleInPlace<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

function pickWeightedRelics(
  eligible: RelicDef[],
  count: number,
  rareDropBias: number,
): RelicDef[] {
  const pool = [...eligible];
  const chosen: RelicDef[] = [];
  const bias = Math.max(0, Math.min(1, rareDropBias));

  const rarityWeight = (rarity: RelicRarity): number => {
    if (rarity === 'epic') return 1.0 + bias * 2.2;
    if (rarity === 'rare') return 1.15 + bias * 1.1;
    return Math.max(0.45, 1.25 - bias * 0.65);
  };

  while (chosen.length < count && pool.length > 0) {
    let total = 0;
    for (let i = 0; i < pool.length; i++) {
      total += rarityWeight(pool[i].rarity);
    }
    let roll = Math.random() * total;
    let pickIdx = pool.length - 1;
    for (let i = 0; i < pool.length; i++) {
      roll -= rarityWeight(pool[i].rarity);
      if (roll <= 0) {
        pickIdx = i;
        break;
      }
    }
    const [picked] = pool.splice(pickIdx, 1);
    if (picked) chosen.push(picked);
  }
  return chosen;
}

export interface AltarBlessingResult {
  kind: 'vitality' | 'precision';
  maxHpBonusAdded: number;
  critChanceAdded: number;
  label: string;
}

export interface AddRelicResult {
  relic: RelicDef;
  stacks: number;
  newlyUnlockedSynergies: RelicSynergyDef[];
}

export class BuildSystem {
  private ownedRelics = new Map<string, number>();
  private ownedWeaponMods = new Set<WeaponModId>();
  private unlockedSynergies = new Set<RelicSynergyId>();
  private weaponLevels: Record<WeaponId, number> = {
    neon_blade: 1,
    rail_hammer: 1,
  };
  private metaMaxHpBonus = 0;
  private metaBaseAtkBonus = 0;
  private metaMaxShieldBonus = 0;
  private metaHealEfficiencyBonus = 0;
  private metaShopDiscountRatio = 0;
  private metaRareDropBias = 0;
  private altarMaxHpBonus = 0;
  private altarCritChanceBonus = 0;
  private shopMaxHpBonus = 0;
  private shopMaxShieldBonus = 0;
  private chargeEvolutionUpgrades = 0;
  private shopOfferSeq = 0;

  public resetForRun(meta: MetaSaveData): void {
    this.ownedRelics.clear();
    this.ownedWeaponMods.clear();
    this.unlockedSynergies.clear();
    this.weaponLevels = {
      neon_blade: 1,
      rail_hammer: 1,
    };
    this.metaMaxHpBonus = Math.max(0, meta.upgrades.max_hp ?? 0) * META_HP_PER_LEVEL;
    this.metaBaseAtkBonus = Math.max(0, meta.upgrades.base_atk ?? 0) * META_ATK_PER_LEVEL;
    this.metaMaxShieldBonus =
      Math.max(0, meta.upgrades.max_shield ?? 0) * META_SHIELD_PER_LEVEL;
    this.metaHealEfficiencyBonus =
      Math.max(0, meta.upgrades.nano_heal ?? 0) * META_HEAL_PER_LEVEL;
    const vipLevel = Math.max(0, meta.upgrades.market_vip ?? 0);
    this.metaShopDiscountRatio = Math.min(
      MAX_SHOP_DISCOUNT,
      vipLevel * META_VIP_DISCOUNT_PER_LEVEL,
    );
    this.metaRareDropBias = Math.min(1, vipLevel * META_VIP_RARE_BIAS_PER_LEVEL);
    this.altarMaxHpBonus = 0;
    this.altarCritChanceBonus = 0;
    this.shopMaxHpBonus = 0;
    this.shopMaxShieldBonus = 0;
    this.chargeEvolutionUpgrades = 0;
  }

  /**
   * v1.0.0 Built-in Cheat Mode ("菜就多练") one-click god-build injection:
   * - All 28 relics at maxStacks + all 4 dual-relic synergies unlocked
   * - All regular Weapon Forge mods unlocked
   * - Charge Evolution upgraded to Lv.3 (三阶·次元满月奥义)
   * - Both Neon Blade & Rail Hammer raised to Lv.5
   */
  public grantFullCheatBuild(): {
    relicTypes: number;
    totalRelicStacks: number;
    synergyCount: number;
    weaponModCount: number;
  } {
    let totalRelicStacks = 0;
    for (let i = 0; i < RELIC_POOL.length; i += 1) {
      const relic = RELIC_POOL[i];
      const maxStacks = Math.max(1, Math.floor(relic.maxStacks));
      this.ownedRelics.set(relic.id, maxStacks);
      totalRelicStacks += maxStacks;
    }

    for (let i = 0; i < RELIC_SYNERGIES.length; i += 1) {
      this.unlockedSynergies.add(RELIC_SYNERGIES[i].id);
    }

    let weaponModCount = 0;
    for (let i = 0; i < WEAPON_MOD_POOL.length; i += 1) {
      const mod = WEAPON_MOD_POOL[i];
      if (!mod.isChargeEvolutionCore) {
        this.ownedWeaponMods.add(mod.id);
        weaponModCount += 1;
      }
    }

    this.chargeEvolutionUpgrades = 2;
    this.syncChargeCoreModMarkers();

    this.weaponLevels = {
      neon_blade: Math.max(5, this.weaponLevels.neon_blade),
      rail_hammer: Math.max(5, this.weaponLevels.rail_hammer),
    };

    return {
      relicTypes: RELIC_POOL.length,
      totalRelicStacks,
      synergyCount: RELIC_SYNERGIES.length,
      weaponModCount,
    };
  }

  // ==========================================================================
  // v8.0 CHARGE EVOLUTION (Lv.1 初式 -> Lv.2 二阶·残月重奏 -> Lv.3 三阶·次元满月奥义)
  // ==========================================================================

  public getChargeLevel(): ChargeEvolutionLevel {
    const relicStacks = this.ownedRelics.get('charge_evolution_core') ?? 0;
    const total = 1 + this.chargeEvolutionUpgrades + relicStacks;
    if (total >= 3) return 3;
    if (total === 2) return 2;
    return 1;
  }

  public canUpgradeChargeLevel(): boolean {
    return this.getChargeLevel() < 3;
  }

  public upgradeChargeLevel(): ChargeEvolutionLevel {
    if (this.getChargeLevel() < 3) {
      this.chargeEvolutionUpgrades += 1;
      this.syncChargeCoreModMarkers();
    }
    return this.getChargeLevel();
  }

  public getChargeEvolutionCost(act: ActNumber = 1): number | null {
    const current = this.getChargeLevel();
    if (current >= 3) return null;
    const target = (current + 1) as Exclude<ChargeEvolutionLevel, 1>;
    return this.scaleActPrice(CHARGE_LEVEL_CONFIG[target].upgradeBaseCost, act, 25);
  }

  public getChargeEvolutionOffer(act: ActNumber = 1): ChargeEvolutionOffer | null {
    const current = this.getChargeLevel();
    if (current >= 3) return null;
    const target = (current + 1) as Exclude<ChargeEvolutionLevel, 1>;
    const cfg = CHARGE_LEVEL_CONFIG[target];
    const cost = this.scaleActPrice(cfg.upgradeBaseCost, act, 25);
    return {
      currentLevel: current,
      targetLevel: target,
      title: `蓄力奥义升阶核心 (Lv.${current} → Lv.${target})`,
      name: cfg.name,
      shortEffect: cfg.shortEffect,
      description: cfg.description,
      cost,
      accentColor: cfg.accentColor,
    };
  }

  private syncChargeCoreModMarkers(): void {
    const lv = this.getChargeLevel();
    if (lv >= 2) {
      this.ownedWeaponMods.add('charge_core_lv2');
    } else {
      this.ownedWeaponMods.delete('charge_core_lv2');
    }
    if (lv >= 3) {
      this.ownedWeaponMods.add('charge_core_lv3');
    } else {
      this.ownedWeaponMods.delete('charge_core_lv3');
    }
  }

  private isRelicEligible(relic: RelicDef): boolean {
    if ((this.ownedRelics.get(relic.id) ?? 0) >= relic.maxStacks) return false;
    if (relic.id === 'charge_evolution_core' && !this.canUpgradeChargeLevel()) {
      return false;
    }
    return true;
  }

  public grantShopMaxHpBonus(amount: number): number {
    const added = Math.max(0, Math.round(amount));
    this.shopMaxHpBonus += added;
    return this.shopMaxHpBonus;
  }

  public grantShopMaxShieldBonus(amount: number): number {
    const added = Math.max(0, Math.round(amount));
    this.shopMaxShieldBonus += added;
    return this.shopMaxShieldBonus;
  }

  public removeRelic(
    relicId: string,
  ): { relic: RelicDef; remainingStacks: number; lostSynergies: RelicSynergyId[] } | null {
    const relic = RELIC_MAP.get(relicId);
    if (!relic) return null;
    const current = this.ownedRelics.get(relicId) ?? 0;
    if (current <= 0) return null;

    const remainingStacks = current - 1;
    if (remainingStacks <= 0) {
      this.ownedRelics.delete(relicId);
    } else {
      this.ownedRelics.set(relicId, remainingStacks);
    }
    if (relicId === 'charge_evolution_core') {
      this.syncChargeCoreModMarkers();
    }

    const lostSynergies: RelicSynergyId[] = [];
    for (let i = 0; i < RELIC_SYNERGIES.length; i++) {
      const syn = RELIC_SYNERGIES[i];
      if (!this.unlockedSynergies.has(syn.id)) continue;
      const [reqA, reqB] = syn.requiredRelics;
      if ((this.ownedRelics.get(reqA) ?? 0) <= 0 || (this.ownedRelics.get(reqB) ?? 0) <= 0) {
        this.unlockedSynergies.delete(syn.id);
        lostSynergies.push(syn.id);
      }
    }

    return { relic, remainingStacks, lostSynergies };
  }

  public grantAltarBlessing(kind: 'vitality' | 'precision'): AltarBlessingResult {
    if (kind === 'vitality') {
      this.altarMaxHpBonus += 20;
      return {
        kind,
        maxHpBonusAdded: 20,
        critChanceAdded: 0,
        label: '生命矩阵超频（最大生命 +20）',
      };
    }
    this.altarCritChanceBonus += 0.1;
    return {
      kind,
      maxHpBonusAdded: 0,
      critChanceAdded: 0.1,
      label: '光学瞄准超频（暴击率 +10%）',
    };
  }

  public addRelic(relicId: string): AddRelicResult | null {
    const relic = RELIC_MAP.get(relicId);
    if (!relic) return null;
    if (!this.isRelicEligible(relic)) return null;
    const current = this.ownedRelics.get(relicId) ?? 0;
    const next = current + 1;
    this.ownedRelics.set(relicId, next);
    if (relicId === 'charge_evolution_core') {
      this.syncChargeCoreModMarkers();
    }

    const newlyUnlockedSynergies: RelicSynergyDef[] = [];
    for (let i = 0; i < RELIC_SYNERGIES.length; i++) {
      const syn = RELIC_SYNERGIES[i];
      if (this.unlockedSynergies.has(syn.id)) continue;
      const [reqA, reqB] = syn.requiredRelics;
      if ((this.ownedRelics.get(reqA) ?? 0) > 0 && (this.ownedRelics.get(reqB) ?? 0) > 0) {
        this.unlockedSynergies.add(syn.id);
        newlyUnlockedSynergies.push(syn);
      }
    }

    return { relic, stacks: next, newlyUnlockedSynergies };
  }

  public getActiveSynergies(): RelicSynergyDef[] {
    const active: RelicSynergyDef[] = [];
    for (const id of this.unlockedSynergies) {
      const def = SYNERGY_MAP.get(id);
      if (def) active.push(def);
    }
    return active;
  }

  public getSynergyById(id: RelicSynergyId): RelicSynergyDef | undefined {
    return SYNERGY_MAP.get(id);
  }

  public getOwnedWeaponModIds(): ReadonlySet<WeaponModId> {
    return this.ownedWeaponMods;
  }

  public getActiveWeaponMods(): WeaponModDef[] {
    const mods: WeaponModDef[] = [];
    for (const id of this.ownedWeaponMods) {
      const def = WEAPON_MOD_MAP.get(id);
      if (def && !def.isChargeEvolutionCore) mods.push(def);
    }
    return mods;
  }

  public hasWeaponMod(id: WeaponModId): boolean {
    if (id === 'charge_core_lv2') {
      return this.ownedWeaponMods.has(id) || this.getChargeLevel() >= 2;
    }
    if (id === 'charge_core_lv3') {
      return this.ownedWeaponMods.has(id) || this.getChargeLevel() >= 3;
    }
    return this.ownedWeaponMods.has(id);
  }

  public hasAnyAvailableForgeMod(): boolean {
    return (
      WEAPON_MOD_POOL.some(
        (m) => !m.isChargeEvolutionCore && !this.ownedWeaponMods.has(m.id),
      ) || this.canUpgradeChargeLevel()
    );
  }

  private scaleActPrice(baseCost: number, act: ActNumber = 1, minPrice = 15): number {
    const actMult = ECONOMY.ACT_PRICE_MULT[act] ?? 1.0;
    const mods = this.getComputedModifiers();
    const discountMult = 1 - Math.max(0, Math.min(MAX_SHOP_DISCOUNT, mods.shopDiscountRatio));
    return Math.max(minPrice, Math.round((baseCost * actMult * discountMult) / 5) * 5);
  }

  public getWeaponModCost(id: WeaponModId, act: ActNumber = 1): number {
    const def = WEAPON_MOD_MAP.get(id);
    if (!def) return 0;
    return this.scaleActPrice(def.cost, act, 20);
  }

  public getWeaponModById(id: WeaponModId, act?: ActNumber): WeaponModDef | undefined {
    const def = WEAPON_MOD_MAP.get(id);
    if (!def) return undefined;
    if (act === undefined) return def;
    return {
      ...def,
      cost: this.scaleActPrice(def.cost, act, 20),
    };
  }

  public applyWeaponMod(id: WeaponModId): WeaponModDef | null {
    const def = WEAPON_MOD_MAP.get(id);
    if (!def || this.hasWeaponMod(id)) return null;
    if (def.isChargeEvolutionCore) {
      if (!this.canUpgradeChargeLevel()) return null;
      this.upgradeChargeLevel();
      return def;
    }
    this.ownedWeaponMods.add(id);
    return def;
  }

  public getWeaponModChoices(count = 3, act: ActNumber = 1): WeaponModDef[] {
    const targetCount = Math.max(0, Math.floor(count));
    if (targetCount === 0) return [];

    const scaleChoices = (items: WeaponModDef[]): WeaponModDef[] =>
      items.map((m) => ({
        ...m,
        cost: this.scaleActPrice(m.cost, act, 20),
      }));

    // Determine next applicable Charge Evolution Core (Lv.1 -> charge_core_lv2, Lv.2 -> charge_core_lv3)
    const chargeLv = this.getChargeLevel();
    const nextCoreId: WeaponModId | null =
      chargeLv === 1 ? 'charge_core_lv2' : chargeLv === 2 ? 'charge_core_lv3' : null;
    const nextCoreDef = nextCoreId ? WEAPON_MOD_MAP.get(nextCoreId) : undefined;

    const regularAvailable = WEAPON_MOD_POOL.filter(
      (m) => !m.isChargeEvolutionCore && !this.hasWeaponMod(m.id),
    );

    const chosen: WeaponModDef[] = [];
    if (nextCoreDef && chosen.length < targetCount) {
      chosen.push(nextCoreDef);
    }

    const remainingSlots = targetCount - chosen.length;
    if (remainingSlots <= 0) {
      return scaleChoices(chosen);
    }

    if (regularAvailable.length <= remainingSlots) {
      chosen.push(...shuffleInPlace([...regularAvailable]));
      return scaleChoices(chosen);
    }

    // Try to include at least one mod for each weapon among remaining Forge Anvil slots
    const bladeMods = shuffleInPlace(
      regularAvailable.filter((m) => m.weaponId === 'neon_blade'),
    );
    const hammerMods = shuffleInPlace(
      regularAvailable.filter((m) => m.weaponId === 'rail_hammer'),
    );

    if (remainingSlots >= 2 && bladeMods.length > 0 && hammerMods.length > 0) {
      const b = bladeMods.pop();
      const h = hammerMods.pop();
      if (b) chosen.push(b);
      if (h) chosen.push(h);
    }

    const rest = shuffleInPlace([...bladeMods, ...hammerMods]);
    while (chosen.length < targetCount && rest.length > 0) {
      const next = rest.pop();
      if (next) chosen.push(next);
    }
    return scaleChoices(chosen);
  }

  public upgradeWeapon(weaponId: WeaponId): number {
    const next = (this.weaponLevels[weaponId] ?? 1) + 1;
    this.weaponLevels[weaponId] = next;
    return next;
  }

  public getWeaponLevel(weaponId: WeaponId): number {
    return this.weaponLevels[weaponId] ?? 1;
  }

  public getWeaponLevels(): Record<WeaponId, number> {
    return {
      neon_blade: this.weaponLevels.neon_blade,
      rail_hammer: this.weaponLevels.rail_hammer,
    };
  }

  public getWeaponDef(id: WeaponId): WeaponDef {
    const base = WEAPON_DEFS[id];
    const level = this.getWeaponLevel(id);
    const levelMult = 1 + (level - 1) * WEAPON_LEVEL_DAMAGE_STEP;
    return {
      ...base,
      baseDamage: Math.round(base.baseDamage * levelMult),
      steps: base.steps.map((step) => ({
        ...step,
        hitboxOffset: { ...step.hitboxOffset },
        hitboxSize: { ...step.hitboxSize },
        knockback: { ...step.knockback },
      })),
    };
  }

  public getWeaponDefs(): Record<WeaponId, WeaponDef> {
    return {
      neon_blade: this.getWeaponDef('neon_blade'),
      rail_hammer: this.getWeaponDef('rail_hammer'),
    };
  }

  public getOwnedRelics(): Array<{ relic: RelicDef; stacks: number }> {
    const list: Array<{ relic: RelicDef; stacks: number }> = [];
    for (const [id, stacks] of this.ownedRelics.entries()) {
      const relic = RELIC_MAP.get(id);
      if (relic && stacks > 0) {
        list.push({ relic, stacks });
      }
    }
    return list;
  }

  public getOwnedRelicSummary(): Array<{ id: string; stacks: number }> {
    const summary: Array<{ id: string; stacks: number }> = [];
    for (const [id, stacks] of this.ownedRelics.entries()) {
      if (stacks > 0) {
        summary.push({ id, stacks });
      }
    }
    return summary;
  }

  public getRelicById(id: string): RelicDef | undefined {
    return RELIC_MAP.get(id);
  }

  public getComputedModifiers(hpRatio?: number, shards?: number): ComputedBuildModifiers {
    const mods: ComputedBuildModifiers = {
      ...DEFAULT_BUILD_MODIFIERS,
      damageMult: DEFAULT_BUILD_MODIFIERS.damageMult + this.metaBaseAtkBonus,
      critChance: DEFAULT_BUILD_MODIFIERS.critChance + this.altarCritChanceBonus,
      maxHpBonus:
        DEFAULT_BUILD_MODIFIERS.maxHpBonus +
        this.metaMaxHpBonus +
        this.altarMaxHpBonus +
        this.shopMaxHpBonus,
      maxShieldBonus:
        DEFAULT_BUILD_MODIFIERS.maxShieldBonus +
        this.metaMaxShieldBonus +
        this.shopMaxShieldBonus,
      healEfficiencyMult:
        DEFAULT_BUILD_MODIFIERS.healEfficiencyMult + this.metaHealEfficiencyBonus,
      shopDiscountRatio:
        DEFAULT_BUILD_MODIFIERS.shopDiscountRatio + this.metaShopDiscountRatio,
      rareDropBias: DEFAULT_BUILD_MODIFIERS.rareDropBias + this.metaRareDropBias,
      activeSynergies: Array.from(this.unlockedSynergies),
    };

    for (const [id, stacks] of this.ownedRelics.entries()) {
      if (stacks <= 0) continue;
      const relic = RELIC_MAP.get(id);
      if (!relic) continue;
      const m = relic.modifiers;

      if (m.damageMult) mods.damageMult += m.damageMult * stacks;
      if (m.attackSpeedMult) mods.attackSpeedMult += m.attackSpeedMult * stacks;
      if (m.critChance) mods.critChance += m.critChance * stacks;
      if (m.critDamageMult) mods.critDamageMult += m.critDamageMult * stacks;
      if (m.backstabBonus) mods.backstabBonus += m.backstabBonus * stacks;
      if (m.dashCooldownMult) mods.dashCooldownMult += m.dashCooldownMult * stacks;
      if (m.dashLeavesArc) mods.dashLeavesArc += m.dashLeavesArc * stacks;
      if (m.critChainCount) mods.critChainCount += m.critChainCount * stacks;
      if (m.killShieldGain) mods.killShieldGain += m.killShieldGain * stacks;
      if (m.maxShieldBonus) mods.maxShieldBonus += m.maxShieldBonus * stacks;
      if (m.doubleJumpShockwave) {
        mods.doubleJumpShockwave += m.doubleJumpShockwave * stacks;
      }
      if (m.lowHpOverclock) mods.lowHpOverclock += m.lowHpOverclock * stacks;
      if (m.heavyAftershock) mods.heavyAftershock += m.heavyAftershock * stacks;
      if (m.shardBonusMult) mods.shardBonusMult += m.shardBonusMult * stacks;
      if (m.shardHealAmount) mods.shardHealAmount += m.shardHealAmount * stacks;
      if (m.postDashGuaranteedCrit) mods.postDashGuaranteedCrit = true;
      if (m.acidDotStacks) mods.acidDotStacks += m.acidDotStacks * stacks;
      if (m.maxHpBonus) mods.maxHpBonus += m.maxHpBonus * stacks;
      if (m.chargeSpeedMult) mods.chargeSpeedMult += m.chargeSpeedMult * stacks;
      if (m.chargeDamageBonus) mods.chargeDamageBonus += m.chargeDamageBonus * stacks;
      if (m.pogoResetsDash) mods.pogoResetsDash = true;
      if (m.pogoDamageBonus) mods.pogoDamageBonus += m.pogoDamageBonus * stacks;
      if (m.morphAttackBonus) mods.morphAttackBonus += m.morphAttackBonus * stacks;

      // v5.0 Expanded build specialization fields
      if (m.poiseDamageMult) mods.poiseDamageMult += m.poiseDamageMult * stacks;
      if (m.poiseBreakNova) mods.poiseBreakNova += m.poiseBreakNova * stacks;
      if (m.deflectSplitCount) mods.deflectSplitCount += m.deflectSplitCount * stacks;
      if (m.deflectDamageBonus) mods.deflectDamageBonus += m.deflectDamageBonus * stacks;
      if (m.risingWaveWidthBonus) mods.risingWaveWidthBonus += m.risingWaveWidthBonus * stacks;
      if (m.risingWaveIonTrail) mods.risingWaveIonTrail = true;
      if (m.hammerLightningStacks) {
        mods.hammerLightningStacks += m.hammerLightningStacks * stacks;
      }
      if (m.hammerDamageReduction) {
        mods.hammerDamageReduction += m.hammerDamageReduction * stacks;
      }
      if (m.airComboDamageBonus) mods.airComboDamageBonus += m.airComboDamageBonus * stacks;
      if (m.shardGreedBonusPer50) {
        mods.shardGreedBonusPer50 += m.shardGreedBonusPer50 * stacks;
      }
      if (m.shardGreedBonusPer80) {
        mods.shardGreedBonusPer80 += m.shardGreedBonusPer80 * stacks;
      }
      if (m.chestOpenHealAmount) {
        mods.chestOpenHealAmount += m.chestOpenHealAmount * stacks;
      }
      if (m.healEfficiencyMult) mods.healEfficiencyMult += m.healEfficiencyMult * stacks;
      if (m.shopDiscountRatio) mods.shopDiscountRatio += m.shopDiscountRatio * stacks;
      if (m.rareDropBias) mods.rareDropBias += m.rareDropBias * stacks;
      if (m.finisherHealAmount) mods.finisherHealAmount += m.finisherHealAmount * stacks;
      if (id === 'phase_barrier') {
        mods.dashShieldGain +=
          PHASE_BARRIER_CONFIG.BASE_SHIELD +
          Math.max(0, stacks - 1) * PHASE_BARRIER_CONFIG.STACK_SHIELD;
      } else if (m.dashShieldGain) {
        mods.dashShieldGain += m.dashShieldGain * stacks;
      }
      if (m.bladeComboSpeedBonus) {
        mods.bladeComboSpeedBonus += m.bladeComboSpeedBonus * stacks;
      }
      if (m.hammerPoiseMult) mods.hammerPoiseMult += m.hammerPoiseMult * stacks;
      if (m.chargeLevelBonus) mods.chargeLevelBonus += m.chargeLevelBonus * stacks;
    }

    // v8.0 Charge Evolution tier modifiers (mods.chargeSpeedMult already includes tier speed bonus!)
    const effectiveChargeLevel = this.getChargeLevel();
    const chargeTierCfg = CHARGE_LEVEL_CONFIG[effectiveChargeLevel];
    mods.chargeLevel = effectiveChargeLevel;
    mods.chargeLevelBonus = Math.max(0, effectiveChargeLevel - 1);
    mods.chargeSpeedMult += chargeTierCfg.chargeSpeedBonus;
    if (chargeTierCfg.risingWaveIonTrail) {
      mods.risingWaveIonTrail = true;
    }

    // Active dual-relic Synergy stat bonuses
    // Note: storm_overload (+35% dash_arc dmg & every 3rd arc hit chain) is applied in Player & Enemies
    if (this.unlockedSynergies.has('aegis_juggernaut')) {
      mods.maxShieldBonus += 25;
      mods.poiseDamageMult += 0.35;
    }
    if (this.unlockedSynergies.has('sky_phantom')) {
      mods.critDamageMult += 0.25;
      mods.dashCooldownMult -= 0.12;
    }
    if (this.unlockedSynergies.has('rail_cataclysm')) {
      mods.hammerLightningStacks = Math.max(2, mods.hammerLightningStacks * 2);
      mods.poiseBreakNova += 1;
      mods.chargeDamageBonus += 0.25;
    }

    // Low-HP emergency overclock
    if (
      mods.lowHpOverclock > 0 &&
      hpRatio !== undefined &&
      hpRatio < COMBAT.LOW_HP_THRESHOLD
    ) {
      mods.attackSpeedMult += 0.45 * mods.lowHpOverclock;
      mods.damageMult += 0.25 * mods.lowHpOverclock;
    }

    // v6.0 Greed Protocol shard-scaling damage bonus (+5% per 80 shards, capped at +35%)
    if (mods.shardGreedBonusPer80 > 0 && shards !== undefined && shards > 0) {
      const tiers = Math.floor(shards / ECONOMY.GREED_PROTOCOL_SHARD_STEP);
      const greedBonus = Math.min(
        MAX_GREED_DAMAGE_BONUS,
        tiers * mods.shardGreedBonusPer80,
      );
      mods.damageMult += greedBonus;
    }

    mods.dashCooldownMult = Math.max(MIN_DASH_COOLDOWN_MULT, mods.dashCooldownMult);
    mods.chargeSpeedMult = Math.max(0.4, mods.chargeSpeedMult);
    mods.critChance = Math.max(0, Math.min(1, mods.critChance));
    mods.hammerDamageReduction = Math.max(
      0,
      Math.min(MAX_HAMMER_DAMAGE_REDUCTION, mods.hammerDamageReduction),
    );
    mods.shopDiscountRatio = Math.max(
      0,
      Math.min(MAX_SHOP_DISCOUNT, mods.shopDiscountRatio),
    );
    mods.rareDropBias = Math.max(0, Math.min(1, mods.rareDropBias));
    mods.healEfficiencyMult = Math.max(0.5, mods.healEfficiencyMult);
    mods.poiseDamageMult = Math.max(0.5, mods.poiseDamageMult);
    mods.hammerPoiseMult = Math.max(0.5, mods.hammerPoiseMult);

    return mods;
  }

  public rollRelicChoices(count = 3): RelicDef[] {
    const targetCount = Math.max(0, Math.floor(count));
    if (targetCount === 0) return [];

    const eligible = RELIC_POOL.filter((relic) => this.isRelicEligible(relic));
    if (eligible.length <= targetCount) {
      return shuffleInPlace(eligible);
    }

    const rareBias = this.getComputedModifiers().rareDropBias;
    if (rareBias > 0.01) {
      return pickWeightedRelics(eligible, targetCount, rareBias);
    }
    shuffleInPlace(eligible);
    return eligible.slice(0, targetCount);
  }

  public rollHighTierRelicChoices(count = 3): RelicDef[] {
    const targetCount = Math.max(0, Math.floor(count));
    if (targetCount === 0) return [];

    const eligible = RELIC_POOL.filter((relic) => this.isRelicEligible(relic));
    const epics = shuffleInPlace(eligible.filter((r) => r.rarity === 'epic'));
    const rares = shuffleInPlace(eligible.filter((r) => r.rarity === 'rare'));
    const commons = shuffleInPlace(eligible.filter((r) => r.rarity === 'common'));

    const chosen: RelicDef[] = [];
    // Guarantee at least one epic chip when available, then fill from remaining epic/rare pool
    if (epics.length > 0 && chosen.length < targetCount) {
      const topEpic = epics.pop();
      if (topEpic) chosen.push(topEpic);
    }

    const highTierRest = shuffleInPlace([...epics, ...rares]);
    while (chosen.length < targetCount && highTierRest.length > 0) {
      const next = highTierRest.pop();
      if (next) chosen.push(next);
    }
    while (chosen.length < targetCount && commons.length > 0) {
      const next = commons.pop();
      if (next) chosen.push(next);
    }
    return shuffleInPlace(chosen);
  }

  /** v5.0 Guaranteed Epic-prioritized roll for Cursed Chests & Act Bosses */
  public rollEpicRelicChoices(count = 3): RelicDef[] {
    const targetCount = Math.max(0, Math.floor(count));
    if (targetCount === 0) return [];

    const eligible = RELIC_POOL.filter((relic) => this.isRelicEligible(relic));
    const epics = shuffleInPlace(eligible.filter((r) => r.rarity === 'epic'));
    const rares = shuffleInPlace(eligible.filter((r) => r.rarity === 'rare'));
    const commons = shuffleInPlace(eligible.filter((r) => r.rarity === 'common'));

    const chosen: RelicDef[] = [];
    while (chosen.length < targetCount && epics.length > 0) {
      const next = epics.pop();
      if (next) chosen.push(next);
    }
    while (chosen.length < targetCount && rares.length > 0) {
      const next = rares.pop();
      if (next) chosen.push(next);
    }
    while (chosen.length < targetCount && commons.length > 0) {
      const next = commons.pop();
      if (next) chosen.push(next);
    }
    return shuffleInPlace(chosen);
  }

  /** v6.0 4-Tier Neon-Abyss style chest relic choice rolling */
  public rollChestRelicChoices(tier: ChestTier): RelicDef[] {
    if (tier === 'supply') return [];

    const eligible = RELIC_POOL.filter((relic) => this.isRelicEligible(relic));
    if (eligible.length === 0) return [];

    const commons = shuffleInPlace(eligible.filter((r) => r.rarity === 'common'));
    const rares = shuffleInPlace(eligible.filter((r) => r.rarity === 'rare'));
    const epics = shuffleInPlace(eligible.filter((r) => r.rarity === 'epic'));
    const rareBias = this.getComputedModifiers().rareDropBias;
    const chosen: RelicDef[] = [];

    const popFirstAvailable = (...buckets: RelicDef[][]): RelicDef | undefined => {
      for (const bucket of buckets) {
        if (bucket.length > 0) return bucket.pop();
      }
      return undefined;
    };

    if (tier === 'standard') {
      // Lv 2 Standard Chip Crate: 2 distinct relics, Common 78% / Rare 22% (mildly boosted by rareDropBias, no Epic)
      const rareChance = Math.min(
        0.42,
        ROOM_CHEST_CONFIG.STANDARD_RARE_RATE + rareBias * 0.15,
      );
      for (let i = 0; i < 2; i++) {
        const picked =
          Math.random() < rareChance
            ? popFirstAvailable(rares, commons, epics)
            : popFirstAvailable(commons, rares, epics);
        if (picked) chosen.push(picked);
      }
      return shuffleInPlace(chosen);
    }

    if (tier === 'golden') {
      // Lv 3 Golden Encrypted Chest: 3 distinct relics, Rare+ guaranteed, ~22% chance per slot for Epic
      const epicChance = Math.min(
        0.4,
        ROOM_CHEST_CONFIG.GOLDEN_EPIC_CHANCE + rareBias * 0.12,
      );
      for (let i = 0; i < 3; i++) {
        const picked =
          Math.random() < epicChance
            ? popFirstAvailable(epics, rares, commons)
            : popFirstAvailable(rares, epics, commons);
        if (picked) chosen.push(picked);
      }
      return shuffleInPlace(chosen);
    }

    // Lv 4 Epic Overclock Core Chest: 3 distinct relics, guaranteed 1~2 Epic, remainder Rare
    const firstEpic = popFirstAvailable(epics, rares, commons);
    if (firstEpic) chosen.push(firstEpic);

    const secondEpicChance = Math.min(0.85, 0.55 + rareBias * 0.25);
    const secondPick =
      Math.random() < secondEpicChance
        ? popFirstAvailable(epics, rares, commons)
        : popFirstAvailable(rares, epics, commons);
    if (secondPick) chosen.push(secondPick);

    const thirdEpicChance = Math.min(0.45, 0.22 + rareBias * 0.15);
    const thirdPick =
      Math.random() < thirdEpicChance
        ? popFirstAvailable(epics, rares, commons)
        : popFirstAvailable(rares, epics, commons);
    if (thirdPick) chosen.push(thirdPick);

    return shuffleInPlace(chosen);
  }

  public getShopRerollCost(rerollsUsed: number): number | null {
    return getShopRerollCost(rerollsUsed);
  }

  /**
   * v8.0 4-Slot Black-Market Shop generation:
   *   Slot 0 & 1: 2 distinct Cyber Relic Chips (widened pricing tiers: common 50 / rare 85 / epic 155)
   *   Slot 2:     1 Weapon Forge Mod or 蓄力奥义升阶核心 ('charge_evolution') when chargeLevel < 3
   *               (falls back to weapon_upgrade if all 6 regular mods owned & charge maxed)
   *   Slot 3:     1 Supply / Nano-Flask Refill / Shield / Purge utility slot
   *               ('flask_refill' base 40 appears when context.flaskCharges < flaskMaxCharges!)
   *
   * Optional `excludeIds` avoids repeating previously offered items on reroll.
   */
  public generateShopOffers(
    act: ActNumber = 1,
    excludeIds?: ReadonlySet<string>,
    context?: ShopGenerateContext,
  ): ShopItemOffer[] {
    const offers: ShopItemOffer[] = [];
    const mods = this.getComputedModifiers();
    const upgradeStepPct = Math.round(WEAPON_LEVEL_DAMAGE_STEP * 100);
    const scaleOfferPrice = (baseCost: number, minPrice = 15): number =>
      this.scaleActPrice(baseCost, act, minPrice);

    const nextId = (tag: string): string => {
      this.shopOfferSeq += 1;
      return `shop_${tag}_${this.shopOfferSeq}`;
    };

    const buildWeaponUpgradeFallback = (
      weaponId: WeaponId,
      slotIndex: number,
      reasonPrefix?: string,
    ): ShopItemOffer => {
      const def = WEAPON_DEFS[weaponId];
      const currentLv = this.getWeaponLevel(weaponId);
      const baseCost =
        ECONOMY.SHOP_BASE_PRICES.weaponUpgradeBase +
        (currentLv - 1) * ECONOMY.SHOP_BASE_PRICES.weaponUpgradeStep;
      return {
        id: nextId('weapon'),
        kind: 'weapon_upgrade',
        title: `${def.name} Lv.${currentLv} → Lv.${currentLv + 1}`,
        description: reasonPrefix
          ? `${reasonPrefix}强化「${def.shortName}」输出模块（基础伤害 +${upgradeStepPct}%）。`
          : `强化「${def.shortName}」输出模块，基础攻击力永久提升 +${upgradeStepPct}%。`,
        cost: scaleOfferPrice(baseCost),
        accentColor: def.color,
        weaponId,
        slotIndex,
        purchased: false,
      };
    };

    // Slots 0 & 1: Two distinct Cyber Relic Chips (honors rareDropBias + excludeIds + Act scaling + VIP discount)
    const takenRelicIds = new Set<string>();
    const pickRelicForShop = (): RelicDef | undefined => {
      const eligible = RELIC_POOL.filter(
        (r) => this.isRelicEligible(r) && !takenRelicIds.has(r.id),
      );
      if (eligible.length === 0) return undefined;

      const fresh = excludeIds
        ? eligible.filter((r) => !excludeIds.has(r.id))
        : eligible;
      const pool = fresh.length > 0 ? fresh : eligible;

      const [picked] =
        mods.rareDropBias > 0.01
          ? pickWeightedRelics(pool, 1, mods.rareDropBias + 0.15)
          : shuffleInPlace([...pool]);
      if (picked) {
        takenRelicIds.add(picked.id);
      }
      return picked;
    };

    for (let slot = 0; slot < 2; slot += 1) {
      const relic = pickRelicForShop();
      if (relic) {
        offers.push({
          id: nextId('relic'),
          kind: 'relic',
          title: relic.name,
          description: relic.description,
          cost: scaleOfferPrice(RARITY_SHOP_COST[relic.rarity]),
          accentColor: relic.accentColor,
          relicId: relic.id,
          slotIndex: slot,
          purchased: false,
        });
      } else {
        const fallbackWeapon: WeaponId = slot === 0 ? 'neon_blade' : 'rail_hammer';
        offers.push(
          buildWeaponUpgradeFallback(fallbackWeapon, slot, '芯片槽已满载，转为'),
        );
      }
    }

    // Slot 2: Charge Evolution Core ('charge_evolution') OR Weapon Mod OR Weapon Upgrade fallback
    const regularUnownedMods = WEAPON_MOD_POOL.filter(
      (m) => !m.isChargeEvolutionCore && !this.hasWeaponMod(m.id),
    );
    const freshMods = excludeIds
      ? regularUnownedMods.filter((m) => !excludeIds.has(m.id))
      : regularUnownedMods;
    const modPool = freshMods.length > 0 ? freshMods : regularUnownedMods;

    const chargeEvoOffer =
      this.canUpgradeChargeLevel() && !takenRelicIds.has('charge_evolution_core')
        ? this.getChargeEvolutionOffer(act)
        : null;
    const offerChargeEvo =
      chargeEvoOffer !== null &&
      !excludeIds?.has('charge_evolution') &&
      (modPool.length === 0 || Math.random() < 0.45);

    if (offerChargeEvo && chargeEvoOffer) {
      offers.push({
        id: nextId('charge_evo'),
        kind: 'charge_evolution',
        title: chargeEvoOffer.title,
        description: chargeEvoOffer.description,
        cost: chargeEvoOffer.cost,
        accentColor: chargeEvoOffer.accentColor,
        chargeEvolutionTargetLevel: chargeEvoOffer.targetLevel,
        slotIndex: 2,
        purchased: false,
      });
    } else if (modPool.length > 0) {
      const mod = modPool[Math.floor(Math.random() * modPool.length)];
      offers.push({
        id: nextId('mod'),
        kind: 'weapon_mod',
        title: `${WEAPON_DEFS[mod.weaponId].shortName}·${mod.name}`,
        description: mod.description,
        cost: scaleOfferPrice(mod.cost, 20),
        accentColor: mod.accentColor,
        weaponId: mod.weaponId,
        weaponModId: mod.id,
        slotIndex: 2,
        purchased: false,
      });
    } else if (chargeEvoOffer) {
      offers.push({
        id: nextId('charge_evo'),
        kind: 'charge_evolution',
        title: chargeEvoOffer.title,
        description: chargeEvoOffer.description,
        cost: chargeEvoOffer.cost,
        accentColor: chargeEvoOffer.accentColor,
        chargeEvolutionTargetLevel: chargeEvoOffer.targetLevel,
        slotIndex: 2,
        purchased: false,
      });
    } else {
      const bladeLv = this.getWeaponLevel('neon_blade');
      const hammerLv = this.getWeaponLevel('rail_hammer');
      const chosenWeapon: WeaponId =
        bladeLv < hammerLv
          ? 'neon_blade'
          : hammerLv < bladeLv
            ? 'rail_hammer'
            : Math.random() < 0.5
              ? 'neon_blade'
              : 'rail_hammer';
      offers.push(buildWeaponUpgradeFallback(chosenWeapon, 2));
    }

    // Slot 3: Supply / Nano-Flask Refill / Shield / Purge utility slot
    const flaskMax = Math.max(1, Math.round(context?.flaskMaxCharges ?? FLASK_CONFIG.maxCharges));
    const needsFlask =
      context?.flaskCharges !== undefined && context.flaskCharges < flaskMax;

    if (needsFlask && !excludeIds?.has('flask_refill')) {
      offers.push({
        id: nextId('flask'),
        kind: 'flask_refill',
        title: '血瓶充能剂 (+1 血瓶)',
        description: '向便携纳米血瓶注入高纯度再生液，立即补充 +1 格纳米血瓶充能。',
        cost: scaleOfferPrice(FLASK_CONFIG.shopRefillPrice),
        accentColor: PALETTE.FLASK_EMERALD,
        flaskRefillAmount: 1,
        slotIndex: 3,
        purchased: false,
      });
    } else {
      const supplyKinds = ['heal', 'shield', 'purge'] as const;
      const freshSupplyKinds = excludeIds
        ? supplyKinds.filter((k) => !excludeIds.has(k))
        : [...supplyKinds];
      const supplyPool = freshSupplyKinds.length > 0 ? freshSupplyKinds : [...supplyKinds];
      const chosenSupply = supplyPool[Math.floor(Math.random() * supplyPool.length)];

      if (chosenSupply === 'heal') {
        offers.push({
          id: nextId('heal'),
          kind: 'heal',
          title: '纳米修复舱',
          description: '注射高纯度修复纳米群，立即恢复 45 点生命值。',
          cost: scaleOfferPrice(ECONOMY.SHOP_BASE_PRICES.healPod),
          accentColor: PALETTE.ACID_GREEN,
          healAmount: 45,
          slotIndex: 3,
          purchased: false,
        });
      } else if (chosenSupply === 'shield') {
        offers.push({
          id: nextId('shield'),
          kind: 'shield',
          title: '偏导护盾超充',
          description: '超充纳米偏导电容，立即回复 35 点护盾，并永久提升本局护盾上限 +10。',
          cost: scaleOfferPrice(ECONOMY.SHOP_BASE_PRICES.shieldPod),
          accentColor: PALETTE.NEON_CYAN,
          shieldAmount: 35,
          maxShieldBonus: 10,
          slotIndex: 3,
          purchased: false,
        });
      } else {
        offers.push({
          id: nextId('purge'),
          kind: 'purge',
          title: '神经净化模块',
          description: '清除缓速与异常状态残留，立即恢复 25 生命与 20 护盾，并提升本局最大生命 +10。',
          cost: scaleOfferPrice(ECONOMY.SHOP_BASE_PRICES.purgePod),
          accentColor: PALETTE.REFINERY_PURPLE,
          healAmount: 25,
          shieldAmount: 20,
          maxHpBonus: 10,
          cleansesStatus: true,
          slotIndex: 3,
          purchased: false,
        });
      }
    }

    return offers;
  }

  /**
   * v8.0 Rerolls the 4-slot black market stock, avoiding repeats of the previous stock where possible.
   */
  public rerollShopOffers(
    act: ActNumber = 1,
    previousOffers?: readonly ShopItemOffer[],
    context?: ShopGenerateContext,
  ): ShopItemOffer[] {
    const excludeIds = new Set<string>();
    if (previousOffers) {
      for (let i = 0; i < previousOffers.length; i += 1) {
        const offer = previousOffers[i];
        if (offer.relicId) excludeIds.add(offer.relicId);
        if (offer.weaponModId) excludeIds.add(offer.weaponModId);
        if (
          offer.kind === 'charge_evolution' ||
          offer.kind === 'flask_refill' ||
          offer.kind === 'heal' ||
          offer.kind === 'shield' ||
          offer.kind === 'purge'
        ) {
          excludeIds.add(offer.kind);
        }
      }
    }
    return this.generateShopOffers(act, excludeIds, context);
  }
}
