import {
  CHARGE_LEVEL_CONFIG,
  GAMEPAD_BUTTON_INDEX,
  SHOP_MAX_REROLLS,
  SHOP_REROLL_COSTS,
  getShopRerollCost,
} from '../../core/Config';
import type {
  ShopItemOffer,
} from '../../types/game';
import {
  MODAL_CONFIRM_GUARD_MS,
  escapeHtml,
  getChargeTierShortLabel,
  getShopKindLabel,
  type OverlayHost,
  type ShopRerollOptions,
} from './modalHelpers';

export { showWeaponForge } from './ForgeModal';
export { showRelicChoice } from './RelicChoiceModal';

export function showShop(
  host: OverlayHost,
  offers: ShopItemOffer[],
  getShards: () => number,
  onBuy: (offer: ShopItemOffer) => boolean,
  onClose: () => void,
  rerollOpts?: ShopRerollOptions,
): void {
  host.clearOverlayCleanups();
  const openedAt = performance.now();
  let currentOffers: ShopItemOffer[] = offers;
  let selectedIndex = 0;
  let focusZone: 'cards' | 'reroll' | 'close' = currentOffers.length > 0 ? 'cards' : 'close';
  let closed = false;

  const maxRerolls = rerollOpts?.maxRerolls ?? SHOP_MAX_REROLLS;
  const resolveRerollCost = (used: number): number | null =>
    rerollOpts?.getRerollCost ? rerollOpts.getRerollCost(used) : getShopRerollCost(used);
  const scheduleText = SHOP_REROLL_COSTS.map((c) => `◆${c}`).join(' → ');

  const rerollSectionHtml = rerollOpts
    ? `
        <div class="nr-shop-reroll-group">
          <button
            type="button"
            class="nr-btn nr-btn--reroll"
            data-action="reroll-shop"
          >
            <span class="nr-reroll-icon" aria-hidden="true">↻</span>
            <span data-reroll-label>刷新货架 (Reroll)</span>
            <span class="nr-key" data-reroll-key>R / X</span>
          </button>
          <span class="nr-reroll-schedule" data-reroll-schedule>递增费用 ${escapeHtml(scheduleText)}</span>
        </div>
      `
    : `<span class="nr-hint">${host.isTouchOnlyMode() ? '点击商品卡片快速购买' : '点击商品、快捷键 [1-4] 或手柄 [A] 快速购买'}</span>`;

  // Build modal skeleton ONCE — all purchases and rerolls update DOM nodes in-place (zero flicker!)
  host.activate(`
    <div class="nr-backdrop">
      <div class="nr-panel nr-panel--wide nr-panel--shop">
        <div class="nr-header">
          <div>
            <div class="nr-kicker">BLACK-MARKET DATA RELAY // 黑市数据商店</div>
            <div class="nr-title">废土补给中继站</div>
            <div class="nr-subtitle">4 槽位黑市货架：核心芯片 ×2 · 奥义升阶/武器重铸 · 血瓶充能剂/护盾净化（支持递增付费刷新货架）</div>
          </div>
          <div class="nr-header-pills">
            ${
              rerollOpts?.getFlaskStatus
                ? '<div class="nr-flask-pill" data-shop-flask>🧪 血瓶 3/3</div>'
                : ''
            }
            ${
              rerollOpts?.getChargeLevel
                ? '<div class="nr-charge-pill" data-shop-charge>✦ 奥义 Lv.1</div>'
                : ''
            }
            <div class="nr-shards-pill" data-shop-shards>◆ ${Math.floor(getShards())} 碎片</div>
          </div>
        </div>

        <div class="nr-cards nr-cards--4col nr-cards--shop" data-shop-cards></div>

        <div class="nr-footer-bar nr-shop-footer">
          ${rerollSectionHtml}
          <button
            type="button"
            class="nr-btn nr-btn--ghost"
            data-action="close-shop"
          >
            离开商店 <span class="nr-pc-hint">[ESC / B]</span>
          </button>
        </div>

        <div class="nr-key-guide">
          <span class="nr-key-guide-item"><span class="nr-key">A/D · 方向键</span> 切换</span>
          <span class="nr-key-guide-item"><span class="nr-key">J / ENTER / [A]</span> 确认购买</span>
          <span class="nr-key-guide-item"><span class="nr-key">1-4</span> 快购</span>
          ${
            rerollOpts
              ? '<span class="nr-key-guide-item"><span class="nr-key">R / [X]</span> 刷新货架</span>'
              : ''
          }
          <span class="nr-key-guide-item"><span class="nr-key">ESC / [B]</span> 离开</span>
        </div>
      </div>
    </div>
  `);

  const shardsPillEl = host.container.querySelector<HTMLElement>('[data-shop-shards]');
  const flaskPillEl = host.container.querySelector<HTMLElement>('[data-shop-flask]');
  const chargePillEl = host.container.querySelector<HTMLElement>('[data-shop-charge]');
  const cardsContainerEl = host.container.querySelector<HTMLElement>('[data-shop-cards]');
  const rerollBtn = host.container.querySelector<HTMLButtonElement>(
    '[data-action="reroll-shop"]',
  );
  const rerollLabelEl = host.container.querySelector<HTMLElement>('[data-reroll-label]');
  const rerollScheduleEl = host.container.querySelector<HTMLElement>('[data-reroll-schedule]');
  const closeBtn = host.container.querySelector<HTMLButtonElement>(
    '[data-action="close-shop"]',
  );

  interface ShopCardRef {
    btn: HTMLButtonElement;
    rarityEl: HTMLElement;
    keyEl: HTMLElement;
    nameEl: HTMLElement;
    descEl: HTMLElement;
    priceEl: HTMLElement;
    ctaEl: HTMLElement;
    statusEl: HTMLElement;
  }

  let cardRefs: ShopCardRef[] = [];

  const buildCardNodes = (count: number): void => {
    if (!cardsContainerEl) return;
    if (count <= 0) {
      cardsContainerEl.innerHTML =
        '<div style="grid-column:1/-1;text-align:center;padding:20px 0;color:#9eb0c9;">当前货架暂无商品</div>';
      cardRefs = [];
      return;
    }

    cardsContainerEl.innerHTML = Array.from({ length: count }, (_, idx) => `
      <button
        type="button"
        class="nr-card"
        data-offer-idx="${idx}"
        aria-selected="false"
        aria-disabled="false"
      >
        <span class="nr-select-pointer" aria-hidden="true">▼</span>
        <div class="nr-card-top">
          <span class="nr-rarity" data-card-rarity></span>
          <span class="nr-key" data-card-key>${idx + 1}</span>
        </div>
        <div class="nr-card-name" data-card-name></div>
        <div class="nr-card-desc" data-card-desc></div>
        <div class="nr-card-footer">
          <span data-card-price style="font-weight:700;"></span>
          <span class="nr-card-cta" data-card-cta>
            <span class="nr-cta-arrow" aria-hidden="true">▶</span>
            <span data-card-status></span>
          </span>
        </div>
      </button>
    `).join('');

    const btns = Array.from(
      cardsContainerEl.querySelectorAll<HTMLButtonElement>('[data-offer-idx]'),
    );
    cardRefs = btns.map((btn, idx) => {
      const onHover = (): void => applySelection(idx, true);
      btn.addEventListener('mouseenter', onHover);
      btn.addEventListener('pointerenter', onHover);
      btn.addEventListener('click', () => {
        host.blurActiveElement();
        applySelection(idx, false);
        buyIndex(idx);
      });
      return {
        btn,
        rarityEl: btn.querySelector<HTMLElement>('[data-card-rarity]')!,
        keyEl: btn.querySelector<HTMLElement>('[data-card-key]')!,
        nameEl: btn.querySelector<HTMLElement>('[data-card-name]')!,
        descEl: btn.querySelector<HTMLElement>('[data-card-desc]')!,
        priceEl: btn.querySelector<HTMLElement>('[data-card-price]')!,
        ctaEl: btn.querySelector<HTMLElement>('[data-card-cta]')!,
        statusEl: btn.querySelector<HTMLElement>('[data-card-status]')!,
      };
    });
  };

  const syncFocusUi = (): void => {
    for (let i = 0; i < cardRefs.length; i += 1) {
      const isSel = focusZone === 'cards' && i === selectedIndex;
      cardRefs[i].btn.classList.toggle('nr-card--selected', isSel);
      cardRefs[i].btn.classList.toggle('selected', isSel);
      cardRefs[i].btn.setAttribute('aria-selected', isSel ? 'true' : 'false');
    }
    rerollBtn?.classList.toggle('gamepad-focus', focusZone === 'reroll');
    closeBtn?.classList.toggle('gamepad-focus', focusZone === 'close');
  };

  const syncShopUi = (animateShuffle = false): void => {
    if (closed) return;
    const shards = Math.floor(getShards());
    const totalCards = currentOffers.length;

    if (totalCards > 0) {
      selectedIndex = Math.max(0, Math.min(selectedIndex, totalCards - 1));
    } else {
      selectedIndex = 0;
      if (focusZone === 'cards') focusZone = 'close';
    }

    if (shardsPillEl) {
      shardsPillEl.textContent = `◆ ${shards} 碎片`;
    }

    const flaskStatus = rerollOpts?.getFlaskStatus?.();
    if (flaskPillEl && flaskStatus) {
      flaskPillEl.textContent = `🧪 血瓶 ${flaskStatus.charges}/${flaskStatus.maxCharges}`;
    }

    const currentChargeLv = rerollOpts?.getChargeLevel?.();
    if (chargePillEl && currentChargeLv !== undefined) {
      const evoCfg = CHARGE_LEVEL_CONFIG[currentChargeLv];
      chargePillEl.style.setProperty('--evo-accent', evoCfg.accentColor);
      chargePillEl.textContent = `✦ 奥义 Lv.${currentChargeLv} · ${getChargeTierShortLabel(currentChargeLv)}`;
    }

    if (cardRefs.length !== totalCards) {
      buildCardNodes(totalCards);
    }

    for (let i = 0; i < totalCards; i += 1) {
      const offer = currentOffers[i];
      const ref = cardRefs[i];
      if (!offer || !ref) continue;
      const flaskFullBlocked =
        offer.kind === 'flask_refill' &&
        flaskStatus !== undefined &&
        flaskStatus.charges >= flaskStatus.maxCharges;
      const chargeMaxBlocked =
        offer.kind === 'charge_evolution' &&
        currentChargeLv !== undefined &&
        currentChargeLv >= (offer.chargeEvolutionTargetLevel ?? 3);
      const canAfford =
        !offer.purchased && !flaskFullBlocked && !chargeMaxBlocked && shards >= offer.cost;
      const isDisabled = offer.purchased || flaskFullBlocked || chargeMaxBlocked || !canAfford;
      const statusText = offer.purchased
        ? '已购入 SOLD'
        : flaskFullBlocked
          ? `血瓶已满 (${flaskStatus!.charges}/${flaskStatus!.maxCharges})`
          : chargeMaxBlocked
            ? `已达 Lv.${currentChargeLv} MAX`
            : canAfford
              ? offer.kind === 'charge_evolution'
                ? `升阶 · ◆${offer.cost}`
                : offer.kind === 'flask_refill'
                  ? `充能 · ◆${offer.cost}`
                  : `购买 · ◆${offer.cost}`
              : `碎片不足 (${offer.cost})`;

      const rarityLabel =
        offer.kind === 'charge_evolution' && offer.chargeEvolutionTargetLevel
          ? `EVO // 奥义升阶 Lv.${offer.chargeEvolutionTargetLevel}`
          : getShopKindLabel(offer.kind);
      let offerDesc = offer.description;
      if (offer.kind === 'charge_evolution' && offer.chargeEvolutionTargetLevel && !offerDesc) {
        offerDesc = CHARGE_LEVEL_CONFIG[offer.chargeEvolutionTargetLevel].description;
      }

      ref.btn.style.setProperty('--card-accent', offer.accentColor);
      ref.btn.classList.toggle('nr-card--disabled', isDisabled);
      ref.btn.setAttribute('aria-disabled', isDisabled ? 'true' : 'false');
      ref.rarityEl.textContent = rarityLabel;
      ref.keyEl.textContent = String(i + 1);
      ref.nameEl.textContent = offer.title;
      ref.descEl.textContent = offerDesc;
      ref.priceEl.textContent = `◆ ${offer.cost}`;
      ref.priceEl.style.color =
        offer.purchased || flaskFullBlocked || chargeMaxBlocked ? '#7f8fa6' : '#ffae00';
      ref.ctaEl.style.color =
        offer.purchased
          ? '#7f8fa6'
          : flaskFullBlocked
            ? '#10f58a'
            : chargeMaxBlocked
              ? '#7f8fa6'
              : canAfford
                ? 'var(--card-accent)'
                : '#ff2a85';
      ref.statusEl.textContent = statusText;

      if (animateShuffle) {
        ref.btn.classList.remove('nr-card--reroll-flash');
        void ref.btn.offsetWidth;
        ref.btn.classList.add('nr-card--reroll-flash');
      }
    }

    if (rerollOpts && rerollBtn && rerollLabelEl) {
      const used = Math.max(0, Math.floor(rerollOpts.getRerollsUsed()));
      const remaining = Math.max(0, maxRerolls - used);
      const cost = resolveRerollCost(used);
      const maxedOut = cost === null || remaining <= 0;
      const canAffordReroll = !maxedOut && shards >= cost;
      const isDisabled = maxedOut || !canAffordReroll;

      rerollBtn.disabled = isDisabled;
      rerollBtn.classList.toggle('nr-btn--disabled', isDisabled);
      rerollBtn.setAttribute('aria-disabled', isDisabled ? 'true' : 'false');

      if (maxedOut) {
        rerollLabelEl.textContent = `已达刷新上限 (0/${maxRerolls})`;
        if (rerollScheduleEl) {
          rerollScheduleEl.textContent = '本商店刷新次数已用尽';
        }
      } else if (!canAffordReroll) {
        rerollLabelEl.textContent = `刷新货架 · 碎片不足 ◆${cost} (余 ${remaining}/${maxRerolls})`;
        if (rerollScheduleEl) {
          rerollScheduleEl.textContent = `递增费用 ${scheduleText}`;
        }
      } else {
        rerollLabelEl.textContent = `刷新货架 (Reroll) · ◆${cost} (余 ${remaining}/${maxRerolls})`;
        if (rerollScheduleEl) {
          rerollScheduleEl.textContent = `递增费用 ${scheduleText}`;
        }
      }
    }

    syncFocusUi();
  };

  const applySelection = (nextIdx: number, playSound: boolean): void => {
    if (cardRefs.length === 0) return;
    const normalized = ((nextIdx % cardRefs.length) + cardRefs.length) % cardRefs.length;
    const changed = focusZone !== 'cards' || normalized !== selectedIndex;
    focusZone = 'cards';
    selectedIndex = normalized;
    syncFocusUi();
    if (playSound && changed) host.emitNav(selectedIndex);
  };

  const buyIndex = (idx: number): void => {
    const offer = currentOffers[idx];
    if (!offer || offer.purchased) {
      host.emitClick(0.65);
      return;
    }
    if (offer.kind === 'flask_refill') {
      const fs = rerollOpts?.getFlaskStatus?.();
      if (fs && fs.charges >= fs.maxCharges) {
        host.emitClick(0.65);
        return;
      }
    }
    if (offer.kind === 'charge_evolution') {
      const curLv = rerollOpts?.getChargeLevel?.();
      if (curLv !== undefined && curLv >= (offer.chargeEvolutionTargetLevel ?? 3)) {
        host.emitClick(0.65);
        return;
      }
    }
    const ok = onBuy(offer);
    if (ok) {
      offer.purchased = true;
      host.emitConfirm('shop');
      syncShopUi(false);
    } else {
      host.emitClick(0.65);
    }
  };

  const triggerReroll = (): void => {
    if (!rerollOpts || closed) return;
    const used = Math.max(0, Math.floor(rerollOpts.getRerollsUsed()));
    const cost = resolveRerollCost(used);
    const shards = Math.floor(getShards());
    if (cost === null || used >= maxRerolls || shards < cost) {
      host.emitClick(0.62);
      return;
    }
    const nextOffers = rerollOpts.onReroll();
    if (!nextOffers || nextOffers.length === 0) {
      host.emitClick(0.62);
      return;
    }
    currentOffers = nextOffers;
    selectedIndex = Math.max(0, Math.min(selectedIndex, currentOffers.length - 1));
    syncShopUi(true);
  };

  const triggerClose = (): void => {
    if (closed) return;
    closed = true;
    host.emitClick(0.95);
    onClose();
  };

  rerollBtn?.addEventListener('click', () => {
    host.blurActiveElement();
    triggerReroll();
  });
  closeBtn?.addEventListener('click', triggerClose);

  // Gamepad quick-reroll watcher ([X] or [Y] button edge-triggered while Shop is open)
  if (rerollOpts && typeof window !== 'undefined') {
    let rafId = 0;
    let watcherActive = true;
    const sampleRerollGamepadBtn = (): boolean => {
      if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
        return false;
      }
      try {
        const pads = Array.from(navigator.getGamepads());
        for (const gp of pads) {
          if (!gp || !gp.connected) continue;
          const bX = gp.buttons?.[GAMEPAD_BUTTON_INDEX.X];
          const bY = gp.buttons?.[GAMEPAD_BUTTON_INDEX.Y];
          if (bX?.pressed || (bX?.value ?? 0) > 0.5 || bY?.pressed || (bY?.value ?? 0) > 0.5) {
            return true;
          }
        }
      } catch {
        return false;
      }
      return false;
    };
    let prevPressed = sampleRerollGamepadBtn();
    const pollGamepadReroll = (): void => {
      if (!watcherActive || closed || !host.visible) return;
      const pressed = sampleRerollGamepadBtn();
      if (pressed && !prevPressed && performance.now() - openedAt >= MODAL_CONFIRM_GUARD_MS) {
        triggerReroll();
      }
      prevPressed = pressed;
      rafId = requestAnimationFrame(pollGamepadReroll);
    };
    rafId = requestAnimationFrame(pollGamepadReroll);
    host.overlayCleanups.push(() => {
      watcherActive = false;
      cancelAnimationFrame(rafId);
    });
  }

  const moveFooterHorizontal = (): void => {
    if (!rerollOpts) return;
    focusZone = focusZone === 'reroll' ? 'close' : 'reroll';
    syncFocusUi();
    host.emitNav(focusZone === 'reroll' ? currentOffers.length : currentOffers.length + 1);
  };

  host.setKeyHandler((e) => {
    const totalCards = currentOffers.length;
    if (e.code === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      triggerClose();
    } else if (e.code === 'KeyR' && rerollOpts) {
      e.preventDefault();
      e.stopPropagation();
      if (performance.now() - openedAt < MODAL_CONFIRM_GUARD_MS) return;
      triggerReroll();
    } else if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
      e.preventDefault();
      e.stopPropagation();
      if (focusZone === 'cards' && totalCards > 1) applySelection(selectedIndex - 1, true);
      else if (focusZone !== 'cards') moveFooterHorizontal();
    } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      if (focusZone === 'cards' && totalCards > 1) applySelection(selectedIndex + 1, true);
      else if (focusZone !== 'cards') moveFooterHorizontal();
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      e.preventDefault();
      e.stopPropagation();
      if (focusZone === 'cards') {
        focusZone = rerollOpts ? 'reroll' : 'close';
        syncFocusUi();
        host.emitNav(totalCards);
      }
    } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      e.stopPropagation();
      if (focusZone !== 'cards' && totalCards > 0) {
        focusZone = 'cards';
        syncFocusUi();
        host.emitNav(selectedIndex);
      }
    } else if (
      e.code === 'KeyJ' ||
      e.code === 'KeyZ' ||
      e.code === 'Enter' ||
      e.code === 'Space'
    ) {
      e.preventDefault();
      e.stopPropagation();
      if (performance.now() - openedAt < MODAL_CONFIRM_GUARD_MS) return;
      if (focusZone === 'close') triggerClose();
      else if (focusZone === 'reroll') triggerReroll();
      else buyIndex(selectedIndex);
    } else {
      const digitMatch = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
      if (digitMatch) {
        const numIdx = Number(digitMatch[1]) - 1;
        if (numIdx >= 0 && numIdx < totalCards) {
          e.preventDefault();
          e.stopPropagation();
          applySelection(numIdx, false);
          buyIndex(numIdx);
        }
      }
    }
  });

  host.setNavHandler((nav) => {
    const totalCards = currentOffers.length;
    if (nav.cancel) {
      triggerClose();
      return;
    }
    if (nav.down) {
      if (focusZone === 'cards') {
        focusZone = rerollOpts ? 'reroll' : 'close';
        syncFocusUi();
        host.emitNav(totalCards);
      }
    } else if (nav.up) {
      if (focusZone !== 'cards' && totalCards > 0) {
        focusZone = 'cards';
        syncFocusUi();
        host.emitNav(selectedIndex);
      }
    } else if (nav.left) {
      if (focusZone === 'cards' && totalCards > 1) applySelection(selectedIndex - 1, true);
      else if (focusZone !== 'cards') moveFooterHorizontal();
    } else if (nav.right) {
      if (focusZone === 'cards' && totalCards > 1) applySelection(selectedIndex + 1, true);
      else if (focusZone !== 'cards') moveFooterHorizontal();
    } else if (nav.confirm) {
      if (performance.now() - openedAt < MODAL_CONFIRM_GUARD_MS) return;
      if (focusZone === 'close') triggerClose();
      else if (focusZone === 'reroll') triggerReroll();
      else buyIndex(selectedIndex);
    }
  });

  syncShopUi(false);
}
