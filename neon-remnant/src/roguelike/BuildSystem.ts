import {
  CHARGE_LEVEL_CONFIG,
  COMBAT,
  DEFAULT_BUILD_MODIFIERS,
  ECONOMY,
  PHASE_BARRIER_CONFIG,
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
  RelicSynergyDef,
  RelicSynergyId,
  ShopGenerateContext,
  ShopItemOffer,
  WeaponDef,
  WeaponId,
  WeaponModDef,
  WeaponModId,
} from '../types/game';
import { RELIC_POOL, RELIC_SYNERGIES } from '../data/RelicsAndSynergiesData';
import { WEAPON_MOD_POOL } from '../data/WeaponsAndModsData';
import {
  generateShopOffersPool,
  rollChestRelicChoicesPool,
  rollEpicRelicChoicesPool,
  rollHighTierRelicChoicesPool,
  rollRelicChoicesPool,
  shuffleInPlace,
  type BuildOfferContext,
} from './BuildOffersAndPools';

export { SHOP_MAX_REROLLS, SHOP_REROLL_COSTS, WEAPON_DEFS, getShopRerollCost };
export { RELIC_POOL, RELIC_SYNERGIES } from '../data/RelicsAndSynergiesData';
export { WEAPON_MOD_POOL } from '../data/WeaponsAndModsData';

const RELIC_MAP = new Map<string, RelicDef>(RELIC_POOL.map((r) => [r.id, r]));
const SYNERGY_MAP = new Map<RelicSynergyId, RelicSynergyDef>(
  RELIC_SYNERGIES.map((s) => [s.id, s]),
);
const WEAPON_MOD_MAP = new Map<WeaponModId, WeaponModDef>(
  WEAPON_MOD_POOL.map((m) => [m.id, m]),
);

const WEAPON_LEVEL_DAMAGE_STEP = WEAPON_BALANCE.WEAPON_LEVEL_DAMAGE_STEP;
const MAX_WEAPON_LEVEL = WEAPON_BALANCE.MAX_WEAPON_LEVEL;
const META_HP_PER_LEVEL = ECONOMY.META_UPGRADE_TUNING.max_hp.valuePerLevel;
const META_ATK_PER_LEVEL = ECONOMY.META_UPGRADE_TUNING.base_atk.valuePerLevel / 100;
const META_SHIELD_PER_LEVEL = ECONOMY.META_UPGRADE_TUNING.max_shield.valuePerLevel;
const META_HEAL_PER_LEVEL = 0.08;
const META_VIP_DISCOUNT_PER_LEVEL = 0.05;
const META_VIP_RARE_BIAS_PER_LEVEL = 0.13;
const MIN_DASH_COOLDOWN_MULT = 0.4;
const MAX_HAMMER_DAMAGE_REDUCTION = 0.45;
const MAX_SHOP_DISCOUNT = 0.45;
const MAX_GREED_DAMAGE_BONUS = ECONOMY.GREED_PROTOCOL_MAX_BONUS;

/**
 * v1.1 Diminishing returns curve for stacked duplicate percentage relics:
 * 1 stack -> 1.00x, 2 stacks -> 1.55x (+55%), 3+ stacks -> 1.90x (+35%).
 */
function stackScale(stacks: number): number {
  if (stacks <= 0) return 0;
  if (stacks === 1) return 1.0;
  if (stacks === 2) return 1.55;
  return 1.9;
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
  private currentAct: ActNumber = 1;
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

  private readonly offerCtx: BuildOfferContext = {
    isRelicEligible: (relic, act) => this.isRelicEligible(relic, act),
    getComputedModifiers: (hpRatio, shards) => this.getComputedModifiers(hpRatio, shards),
    scaleActPrice: (baseCost, act, minPrice) => this.scaleActPrice(baseCost, act, minPrice),
    hasWeaponMod: (id) => this.hasWeaponMod(id),
    canUpgradeChargeLevel: (act) => this.canUpgradeChargeLevel(act),
    getChargeEvolutionOffer: (act) => this.getChargeEvolutionOffer(act),
    getWeaponLevel: (weaponId) => this.getWeaponLevel(weaponId),
    canUpgradeWeapon: (weaponId) => this.canUpgradeWeapon(weaponId),
    nextShopOfferId: (tag) => {
      this.shopOfferSeq += 1;
      return `shop_${tag}_${this.shopOfferSeq}`;
    },
  };

  public setCurrentAct(act: ActNumber): void {
    this.currentAct = act;
  }

  public getCurrentAct(): ActNumber {
    return this.currentAct;
  }

  public resetForRun(meta: MetaSaveData): void {
    this.ownedRelics.clear();
    this.ownedWeaponMods.clear();
    this.unlockedSynergies.clear();
    this.weaponLevels = {
      neon_blade: 1,
      rail_hammer: 1,
    };
    this.currentAct = 1;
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
   * Built-in Cheat Mode ("菜就多练") one-click god-build injection:
   * - All 28 relics at maxStacks + all 4 dual-relic synergies unlocked
   * - All regular Weapon Forge mods unlocked
   * - Charge Evolution upgraded to Lv.3 (三阶·次元满月奥义)
   * - Both Neon Blade & Rail Hammer raised to MAX_WEAPON_LEVEL (Lv.4)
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
      neon_blade: MAX_WEAPON_LEVEL,
      rail_hammer: MAX_WEAPON_LEVEL,
    };

    return {
      relicTypes: RELIC_POOL.length,
      totalRelicStacks,
      synergyCount: RELIC_SYNERGIES.length,
      weaponModCount,
    };
  }

  // ==========================================================================
  // v8.0 / v1.1 CHARGE EVOLUTION (Act I max Lv.2; Act II+ unlocks Lv.3)
  // ==========================================================================

  public getChargeLevel(): ChargeEvolutionLevel {
    const relicStacks = this.ownedRelics.get('charge_evolution_core') ?? 0;
    const total = 1 + this.chargeEvolutionUpgrades + relicStacks;
    if (total >= 3) return 3;
    if (total === 2) return 2;
    return 1;
  }

  public canUpgradeChargeLevel(act?: ActNumber): boolean {
    const effectiveAct = act ?? this.currentAct;
    const maxAllowed: ChargeEvolutionLevel = effectiveAct >= 2 ? 3 : 2;
    return this.getChargeLevel() < maxAllowed;
  }

  public upgradeChargeLevel(): ChargeEvolutionLevel {
    if (this.getChargeLevel() < 3) {
      this.chargeEvolutionUpgrades += 1;
      this.syncChargeCoreModMarkers();
    }
    return this.getChargeLevel();
  }

  public getChargeEvolutionCost(act: ActNumber = this.currentAct): number | null {
    if (!this.canUpgradeChargeLevel(act)) return null;
    const current = this.getChargeLevel();
    const target = (current + 1) as Exclude<ChargeEvolutionLevel, 1>;
    return this.scaleActPrice(CHARGE_LEVEL_CONFIG[target].upgradeBaseCost, act, 25);
  }

  public getChargeEvolutionOffer(act: ActNumber = this.currentAct): ChargeEvolutionOffer | null {
    if (!this.canUpgradeChargeLevel(act)) return null;
    const current = this.getChargeLevel();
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

  private isRelicEligible(relic: RelicDef, act?: ActNumber): boolean {
    if ((this.ownedRelics.get(relic.id) ?? 0) >= relic.maxStacks) return false;
    if (relic.id === 'charge_evolution_core') {
      const effectiveAct = act ?? this.currentAct;
      if (effectiveAct < 2 || !this.canUpgradeChargeLevel(effectiveAct)) {
        return false;
      }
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
    const current = this.ownedRelics.get(relicId) ?? 0;
    if (current >= relic.maxStacks) return null;
    if (relic.id === 'charge_evolution_core' && this.getChargeLevel() >= 3) return null;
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

  public hasAnyAvailableForgeMod(act: ActNumber = this.currentAct): boolean {
    return (
      WEAPON_MOD_POOL.some(
        (m) => !m.isChargeEvolutionCore && !this.ownedWeaponMods.has(m.id),
      ) || this.canUpgradeChargeLevel(act)
    );
  }

  private scaleActPrice(baseCost: number, act: ActNumber = this.currentAct, minPrice = 15): number {
    const actMult = ECONOMY.ACT_PRICE_MULT[act] ?? 1.0;
    const mods = this.getComputedModifiers();
    const discountMult = 1 - Math.max(0, Math.min(MAX_SHOP_DISCOUNT, mods.shopDiscountRatio));
    return Math.max(minPrice, Math.round((baseCost * actMult * discountMult) / 5) * 5);
  }

  public getWeaponModCost(id: WeaponModId, act: ActNumber = this.currentAct): number {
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
      if (this.getChargeLevel() >= 3) return null;
      this.upgradeChargeLevel();
      return def;
    }
    this.ownedWeaponMods.add(id);
    return def;
  }

  public getWeaponModChoices(count = 3, act: ActNumber = this.currentAct): WeaponModDef[] {
    const targetCount = Math.max(0, Math.floor(count));
    if (targetCount === 0) return [];

    const scaleChoices = (items: WeaponModDef[]): WeaponModDef[] =>
      items.map((m) => ({
        ...m,
        cost: this.scaleActPrice(m.cost, act, 20),
      }));

    // Act I max Lv.2; Act II/III unlocks Lv.3
    const chargeLv = this.getChargeLevel();
    const nextCoreId: WeaponModId | null = this.canUpgradeChargeLevel(act)
      ? chargeLv === 1
        ? 'charge_core_lv2'
        : chargeLv === 2
          ? 'charge_core_lv3'
          : null
      : null;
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

  public canUpgradeWeapon(weaponId: WeaponId): boolean {
    return this.getWeaponLevel(weaponId) < MAX_WEAPON_LEVEL;
  }

  public upgradeWeapon(weaponId: WeaponId): number {
    const current = this.weaponLevels[weaponId] ?? 1;
    const next = Math.min(MAX_WEAPON_LEVEL, current + 1);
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
      const scaled = stackScale(stacks);

      // Percentage stat modifiers use diminishing returns stackScale(stacks)
      if (m.damageMult) mods.damageMult += m.damageMult * scaled;
      if (m.attackSpeedMult) mods.attackSpeedMult += m.attackSpeedMult * scaled;
      if (m.critChance) mods.critChance += m.critChance * scaled;
      if (m.critDamageMult) mods.critDamageMult += m.critDamageMult * scaled;
      if (m.backstabBonus) mods.backstabBonus += m.backstabBonus * scaled;
      if (m.dashCooldownMult) mods.dashCooldownMult += m.dashCooldownMult * scaled;
      if (m.shardBonusMult) mods.shardBonusMult += m.shardBonusMult * scaled;
      if (m.chargeSpeedMult) mods.chargeSpeedMult += m.chargeSpeedMult * scaled;
      if (m.chargeDamageBonus) mods.chargeDamageBonus += m.chargeDamageBonus * scaled;
      if (m.pogoDamageBonus) mods.pogoDamageBonus += m.pogoDamageBonus * scaled;
      if (m.morphAttackBonus) mods.morphAttackBonus += m.morphAttackBonus * scaled;
      if (m.poiseDamageMult) mods.poiseDamageMult += m.poiseDamageMult * scaled;
      if (m.deflectDamageBonus) mods.deflectDamageBonus += m.deflectDamageBonus * scaled;
      if (m.risingWaveWidthBonus) mods.risingWaveWidthBonus += m.risingWaveWidthBonus * scaled;
      if (m.hammerDamageReduction) mods.hammerDamageReduction += m.hammerDamageReduction * scaled;
      if (m.airComboDamageBonus) mods.airComboDamageBonus += m.airComboDamageBonus * scaled;
      if (m.shardGreedBonusPer50) mods.shardGreedBonusPer50 += m.shardGreedBonusPer50 * scaled;
      if (m.shardGreedBonusPer80) mods.shardGreedBonusPer80 += m.shardGreedBonusPer80 * scaled;
      if (m.healEfficiencyMult) mods.healEfficiencyMult += m.healEfficiencyMult * scaled;
      if (m.shopDiscountRatio) mods.shopDiscountRatio += m.shopDiscountRatio * scaled;
      if (m.rareDropBias) mods.rareDropBias += m.rareDropBias * scaled;
      if (m.bladeComboSpeedBonus) mods.bladeComboSpeedBonus += m.bladeComboSpeedBonus * scaled;
      if (m.hammerPoiseMult) mods.hammerPoiseMult += m.hammerPoiseMult * scaled;

      // Discrete count / flat resource / boolean modifiers
      if (m.dashLeavesArc) mods.dashLeavesArc += m.dashLeavesArc * stacks;
      if (m.critChainCount) mods.critChainCount += m.critChainCount * stacks;
      if (m.killShieldGain) mods.killShieldGain += m.killShieldGain * stacks;
      if (m.maxShieldBonus) mods.maxShieldBonus += m.maxShieldBonus * stacks;
      if (m.doubleJumpShockwave) mods.doubleJumpShockwave += m.doubleJumpShockwave * stacks;
      if (m.lowHpOverclock) mods.lowHpOverclock += m.lowHpOverclock * stacks;
      if (m.heavyAftershock) mods.heavyAftershock += m.heavyAftershock * stacks;
      if (m.shardHealAmount) mods.shardHealAmount += m.shardHealAmount * stacks;
      if (m.postDashGuaranteedCrit) mods.postDashGuaranteedCrit = true;
      if (m.acidDotStacks) mods.acidDotStacks += m.acidDotStacks * stacks;
      if (m.maxHpBonus) mods.maxHpBonus += m.maxHpBonus * stacks;
      if (m.pogoResetsDash) mods.pogoResetsDash = true;
      if (m.poiseBreakNova) mods.poiseBreakNova += m.poiseBreakNova * stacks;
      if (m.deflectSplitCount) mods.deflectSplitCount += m.deflectSplitCount * stacks;
      if (m.risingWaveIonTrail) mods.risingWaveIonTrail = true;
      if (m.hammerLightningStacks) mods.hammerLightningStacks += m.hammerLightningStacks * stacks;
      if (m.chestOpenHealAmount) mods.chestOpenHealAmount += m.chestOpenHealAmount * stacks;
      if (m.finisherHealAmount) mods.finisherHealAmount += m.finisherHealAmount * stacks;
      if (id === 'phase_barrier') {
        mods.dashShieldGain +=
          PHASE_BARRIER_CONFIG.BASE_SHIELD +
          Math.max(0, stacks - 1) * PHASE_BARRIER_CONFIG.STACK_SHIELD;
      } else if (m.dashShieldGain) {
        mods.dashShieldGain += m.dashShieldGain * stacks;
      }
      if (m.chargeLevelBonus) mods.chargeLevelBonus += m.chargeLevelBonus * stacks;
    }

    // Charge Evolution tier modifiers
    const effectiveChargeLevel = this.getChargeLevel();
    const chargeTierCfg = CHARGE_LEVEL_CONFIG[effectiveChargeLevel];
    mods.chargeLevel = effectiveChargeLevel;
    mods.chargeLevelBonus = Math.max(0, effectiveChargeLevel - 1);
    mods.chargeSpeedMult += chargeTierCfg.chargeSpeedBonus;
    if (chargeTierCfg.risingWaveIonTrail) {
      mods.risingWaveIonTrail = true;
    }

    // v1.1 Balanced Dual-Relic Synergy bonuses (zero double-counting with EnemyDamageSystem!)
    if (this.unlockedSynergies.has('aegis_juggernaut')) {
      mods.maxShieldBonus += 20;
    }
    if (this.unlockedSynergies.has('sky_phantom')) {
      mods.critDamageMult += 0.20;
      mods.dashCooldownMult -= 0.10;
    }
    if (this.unlockedSynergies.has('rail_cataclysm')) {
      mods.chargeDamageBonus += 0.18;
    }

    // v1.1 Low-HP emergency overclock (unique 1-stack core, <35% HP -> +28% speed, +22% dmg)
    if (
      mods.lowHpOverclock > 0 &&
      hpRatio !== undefined &&
      hpRatio < COMBAT.LOW_HP_THRESHOLD
    ) {
      mods.attackSpeedMult += 0.28;
      mods.damageMult += 0.22;
    }

    // Greed Protocol shard-scaling damage bonus (+5% per 80 shards, capped at +35%)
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
    mods.critChance = Math.max(0, Math.min(COMBAT.CRIT_CHANCE_CAP, mods.critChance));
    mods.critDamageMult = Math.max(1.25, Math.min(COMBAT.CRIT_DAMAGE_CAP, mods.critDamageMult));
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

  public rollRelicChoices(count = 3, act?: ActNumber): RelicDef[] {
    return rollRelicChoicesPool(this.offerCtx, count, act ?? this.currentAct);
  }

  public rollHighTierRelicChoices(count = 3, act?: ActNumber): RelicDef[] {
    return rollHighTierRelicChoicesPool(this.offerCtx, count, act ?? this.currentAct);
  }

  public rollEpicRelicChoices(count = 3, act?: ActNumber): RelicDef[] {
    return rollEpicRelicChoicesPool(this.offerCtx, count, act ?? this.currentAct);
  }

  public rollChestRelicChoices(tier: ChestTier, act?: ActNumber): RelicDef[] {
    return rollChestRelicChoicesPool(this.offerCtx, tier, act ?? this.currentAct);
  }

  public getShopRerollCost(rerollsUsed: number): number | null {
    return getShopRerollCost(rerollsUsed);
  }

  public generateShopOffers(
    act: ActNumber = this.currentAct,
    excludeIds?: ReadonlySet<string>,
    context?: ShopGenerateContext,
  ): ShopItemOffer[] {
    return generateShopOffersPool(this.offerCtx, act, excludeIds, context);
  }

  public rerollShopOffers(
    act: ActNumber = this.currentAct,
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
