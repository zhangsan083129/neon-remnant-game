import {
  ECONOMY,
  FLASK_CONFIG,
  PALETTE,
  ROOM_CHEST_CONFIG,
  WEAPON_BALANCE,
  WEAPON_DEFS,
} from '../core/Config';
import type {
  ActNumber,
  ChargeEvolutionOffer,
  ChestTier,
  ComputedBuildModifiers,
  RelicDef,
  RelicRarity,
  ShopGenerateContext,
  ShopItemOffer,
  WeaponId,
  WeaponModDef,
  WeaponModId,
} from '../types/game';
import { RELIC_POOL } from '../data/RelicsAndSynergiesData';
import { WEAPON_MOD_POOL } from '../data/WeaponsAndModsData';

const RARITY_SHOP_COST: Record<RelicRarity, number> = {
  common: ECONOMY.SHOP_BASE_PRICES.commonRelic,
  rare: ECONOMY.SHOP_BASE_PRICES.rareRelic,
  epic: ECONOMY.SHOP_BASE_PRICES.epicRelic,
};

export interface BuildOfferContext {
  isRelicEligible(relic: RelicDef, act?: ActNumber): boolean;
  getComputedModifiers(hpRatio?: number, shards?: number): ComputedBuildModifiers;
  scaleActPrice(baseCost: number, act?: ActNumber, minPrice?: number): number;
  hasWeaponMod(id: WeaponModId): boolean;
  canUpgradeChargeLevel(act?: ActNumber): boolean;
  getChargeEvolutionOffer(act?: ActNumber): ChargeEvolutionOffer | null;
  getWeaponLevel(weaponId: WeaponId): number;
  canUpgradeWeapon(weaponId: WeaponId): boolean;
  nextShopOfferId(tag: string): string;
}

export function shuffleInPlace<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

export function pickWeightedRelics(
  eligible: RelicDef[],
  count: number,
  rareDropBias: number,
): RelicDef[] {
  const pool = [...eligible];
  const chosen: RelicDef[] = [];
  const bias = Math.max(0, Math.min(1, rareDropBias));

  const rarityWeight = (rarity: RelicRarity): number => {
    if (rarity === 'epic') return 1.0 + bias * 1.4;
    if (rarity === 'rare') return 1.15 + bias * 0.75;
    return Math.max(0.55, 1.25 - bias * 0.45);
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

export function rollRelicChoicesPool(
  ctx: BuildOfferContext,
  count = 3,
  act?: ActNumber,
): RelicDef[] {
  const targetCount = Math.max(0, Math.floor(count));
  if (targetCount === 0) return [];

  const eligible = RELIC_POOL.filter((relic) => ctx.isRelicEligible(relic, act));
  if (eligible.length <= targetCount) {
    return shuffleInPlace(eligible);
  }

  const rareBias = ctx.getComputedModifiers().rareDropBias;
  if (rareBias > 0.01) {
    return pickWeightedRelics(eligible, targetCount, rareBias);
  }
  shuffleInPlace(eligible);
  return eligible.slice(0, targetCount);
}

export function rollHighTierRelicChoicesPool(
  ctx: BuildOfferContext,
  count = 3,
  act?: ActNumber,
): RelicDef[] {
  const targetCount = Math.max(0, Math.floor(count));
  if (targetCount === 0) return [];

  const eligible = RELIC_POOL.filter((relic) => ctx.isRelicEligible(relic, act));
  const epics = shuffleInPlace(eligible.filter((r) => r.rarity === 'epic'));
  const rares = shuffleInPlace(eligible.filter((r) => r.rarity === 'rare'));
  const commons = shuffleInPlace(eligible.filter((r) => r.rarity === 'common'));

  const chosen: RelicDef[] = [];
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

export function rollEpicRelicChoicesPool(
  ctx: BuildOfferContext,
  count = 3,
  act?: ActNumber,
): RelicDef[] {
  const targetCount = Math.max(0, Math.floor(count));
  if (targetCount === 0) return [];

  const eligible = RELIC_POOL.filter((relic) => ctx.isRelicEligible(relic, act));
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

export function rollChestRelicChoicesPool(
  ctx: BuildOfferContext,
  tier: ChestTier,
  act?: ActNumber,
): RelicDef[] {
  if (tier === 'supply') return [];

  const eligible = RELIC_POOL.filter((relic) => ctx.isRelicEligible(relic, act));
  if (eligible.length === 0) return [];

  const commons = shuffleInPlace(eligible.filter((r) => r.rarity === 'common'));
  const rares = shuffleInPlace(eligible.filter((r) => r.rarity === 'rare'));
  const epics = shuffleInPlace(eligible.filter((r) => r.rarity === 'epic'));
  const rareBias = ctx.getComputedModifiers().rareDropBias;
  const chosen: RelicDef[] = [];

  const popFirstAvailable = (...buckets: RelicDef[][]): RelicDef | undefined => {
    for (const bucket of buckets) {
      if (bucket.length > 0) return bucket.pop();
    }
    return undefined;
  };

  if (tier === 'standard') {
    const rareChance = Math.min(
      0.38,
      ROOM_CHEST_CONFIG.STANDARD_RARE_RATE + rareBias * 0.12,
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
    const epicChance = Math.min(
      0.36,
      ROOM_CHEST_CONFIG.GOLDEN_EPIC_CHANCE + rareBias * 0.1,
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

  const firstEpic = popFirstAvailable(epics, rares, commons);
  if (firstEpic) chosen.push(firstEpic);

  const secondEpicChance = Math.min(0.78, 0.55 + rareBias * 0.2);
  const secondPick =
    Math.random() < secondEpicChance
      ? popFirstAvailable(epics, rares, commons)
      : popFirstAvailable(rares, epics, commons);
  if (secondPick) chosen.push(secondPick);

  const thirdEpicChance = Math.min(0.4, 0.22 + rareBias * 0.12);
  const thirdPick =
    Math.random() < thirdEpicChance
      ? popFirstAvailable(epics, rares, commons)
      : popFirstAvailable(rares, epics, commons);
  if (thirdPick) chosen.push(thirdPick);

  return shuffleInPlace(chosen);
}

export function generateShopOffersPool(
  ctx: BuildOfferContext,
  act: ActNumber = 1,
  excludeIds?: ReadonlySet<string>,
  context?: ShopGenerateContext,
): ShopItemOffer[] {
  const offers: ShopItemOffer[] = [];
  const mods = ctx.getComputedModifiers();
  const upgradeStepPct = Math.round(WEAPON_BALANCE.WEAPON_LEVEL_DAMAGE_STEP * 100);
  const scaleOfferPrice = (baseCost: number, minPrice = 15): number =>
    ctx.scaleActPrice(baseCost, act, minPrice);

  const buildWeaponOrSupplyFallback = (
    preferredWeapon: WeaponId,
    slotIndex: number,
    reasonPrefix?: string,
  ): ShopItemOffer => {
    const otherWeapon: WeaponId =
      preferredWeapon === 'neon_blade' ? 'rail_hammer' : 'neon_blade';
    const weaponId: WeaponId | null = ctx.canUpgradeWeapon(preferredWeapon)
      ? preferredWeapon
      : ctx.canUpgradeWeapon(otherWeapon)
        ? otherWeapon
        : null;

    if (weaponId) {
      const def = WEAPON_DEFS[weaponId];
      const currentLv = ctx.getWeaponLevel(weaponId);
      const baseCost =
        ECONOMY.SHOP_BASE_PRICES.weaponUpgradeBase +
        (currentLv - 1) * ECONOMY.SHOP_BASE_PRICES.weaponUpgradeStep;
      return {
        id: ctx.nextShopOfferId('weapon'),
        kind: 'weapon_upgrade',
        title: `${def.name} Lv.${currentLv} → Lv.${currentLv + 1}`,
        description: reasonPrefix
          ? `${reasonPrefix}强化「${def.shortName}」输出模块（基础伤害 +${upgradeStepPct}%，上限 Lv.${WEAPON_BALANCE.MAX_WEAPON_LEVEL}）。`
          : `强化「${def.shortName}」输出模块，基础攻击力永久提升 +${upgradeStepPct}%（上限 Lv.${WEAPON_BALANCE.MAX_WEAPON_LEVEL}）。`,
        cost: scaleOfferPrice(baseCost),
        accentColor: def.color,
        weaponId,
        slotIndex,
        purchased: false,
      };
    }

    return {
      id: ctx.nextShopOfferId('shield'),
      kind: 'shield',
      title: '偏导护盾超充',
      description: '武器均已满级！超充纳米偏导电容，立即回复 35 点护盾，并永久提升本局护盾上限 +10。',
      cost: scaleOfferPrice(ECONOMY.SHOP_BASE_PRICES.shieldPod),
      accentColor: PALETTE.NEON_CYAN,
      shieldAmount: 35,
      maxShieldBonus: 10,
      slotIndex,
      purchased: false,
    };
  };

  // Slots 0 & 1: Two distinct Cyber Relic Chips (honors Act II+ gate, rareDropBias, excludeIds)
  const takenRelicIds = new Set<string>();
  const pickRelicForShop = (): RelicDef | undefined => {
    const eligible = RELIC_POOL.filter(
      (r) => ctx.isRelicEligible(r, act) && !takenRelicIds.has(r.id),
    );
    if (eligible.length === 0) return undefined;

    const fresh = excludeIds
      ? eligible.filter((r) => !excludeIds.has(r.id))
      : eligible;
    const pool = fresh.length > 0 ? fresh : eligible;

    const [picked] =
      mods.rareDropBias > 0.01
        ? pickWeightedRelics(pool, 1, mods.rareDropBias + 0.1)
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
        id: ctx.nextShopOfferId('relic'),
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
        buildWeaponOrSupplyFallback(fallbackWeapon, slot, '芯片槽已满载，转为'),
      );
    }
  }

  // Slot 2: Charge Evolution Core (Act I max Lv.2; Act II+ unlocks Lv.3) OR Weapon Mod OR Upgrade fallback
  const regularUnownedMods: WeaponModDef[] = WEAPON_MOD_POOL.filter(
    (m) => !m.isChargeEvolutionCore && !ctx.hasWeaponMod(m.id),
  );
  const freshMods = excludeIds
    ? regularUnownedMods.filter((m) => !excludeIds.has(m.id))
    : regularUnownedMods;
  const modPool = freshMods.length > 0 ? freshMods : regularUnownedMods;

  const chargeEvoOffer =
    ctx.canUpgradeChargeLevel(act) && !takenRelicIds.has('charge_evolution_core')
      ? ctx.getChargeEvolutionOffer(act)
      : null;
  const offerChargeEvo =
    chargeEvoOffer !== null &&
    !excludeIds?.has('charge_evolution') &&
    (modPool.length === 0 || Math.random() < 0.45);

  if (offerChargeEvo && chargeEvoOffer) {
    offers.push({
      id: ctx.nextShopOfferId('charge_evo'),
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
      id: ctx.nextShopOfferId('mod'),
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
      id: ctx.nextShopOfferId('charge_evo'),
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
    const bladeLv = ctx.getWeaponLevel('neon_blade');
    const hammerLv = ctx.getWeaponLevel('rail_hammer');
    const chosenWeapon: WeaponId =
      bladeLv < hammerLv
        ? 'neon_blade'
        : hammerLv < bladeLv
          ? 'rail_hammer'
          : Math.random() < 0.5
            ? 'neon_blade'
            : 'rail_hammer';
    offers.push(buildWeaponOrSupplyFallback(chosenWeapon, 2));
  }

  // Slot 3: Supply / Nano-Flask Refill / Shield / Purge utility slot
  const flaskMax = Math.max(1, Math.round(context?.flaskMaxCharges ?? FLASK_CONFIG.maxCharges));
  const needsFlask =
    context?.flaskCharges !== undefined && context.flaskCharges < flaskMax;

  if (needsFlask && !excludeIds?.has('flask_refill')) {
    offers.push({
      id: ctx.nextShopOfferId('flask'),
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
        id: ctx.nextShopOfferId('heal'),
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
        id: ctx.nextShopOfferId('shield'),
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
        id: ctx.nextShopOfferId('purge'),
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
