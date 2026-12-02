import {
  CHARGE_LEVEL_CONFIG,
} from '../../core/Config';
import type {
  ChargeEvolutionLevel,
  WeaponModDef,
  WeaponModId,
} from '../../types/game';
import {
  MODAL_CONFIRM_GUARD_MS,
  escapeHtml,
  getChargeTierShortLabel,
  type OverlayHost,
} from './modalHelpers';

export function showWeaponForge(
  host: OverlayHost,
  shards: number,
  mods: WeaponModDef[],
  ownedModIds: ReadonlySet<WeaponModId>,
  onForge: (modId: WeaponModId) => boolean,
  onClose: () => void,
  currentChargeLevel: ChargeEvolutionLevel = 1,
): void {
  host.clearOverlayCleanups();
  const openedAt = performance.now();
  let localShards = Math.max(0, Math.floor(shards));
  const localOwned = new Set<WeaponModId>(ownedModIds);
  let localChargeLevel: ChargeEvolutionLevel = currentChargeLevel;
  let selectedIndex = 0;
  let focusZone: 'cards' | 'close' = mods.length > 0 ? 'cards' : 'close';
  let closed = false;

  const renderForge = (): void => {
    if (closed) return;
    const totalCards = mods.length;
    if (totalCards > 0) {
      selectedIndex = Math.max(0, Math.min(selectedIndex, totalCards - 1));
    } else {
      focusZone = 'close';
    }

    const cardsHtml =
      totalCards > 0
        ? mods
            .map((mod, idx) => {
              const isChargeCore = Boolean(mod.isChargeEvolutionCore);
              const owned =
                localOwned.has(mod.id) ||
                (isChargeCore &&
                  mod.targetChargeLevel !== undefined &&
                  localChargeLevel >= mod.targetChargeLevel);
              const canAfford = !owned && localShards >= mod.cost;
              const isDisabled = owned || !canAfford;
              const isSelected = focusZone === 'cards' && idx === selectedIndex;
              const weaponLabel = isChargeCore
                ? `EVO // 全武器奥义升阶 Lv.${mod.targetChargeLevel ?? Math.min(3, localChargeLevel + 1)}`
                : mod.appliesToAllWeapons
                  ? 'UNIVERSAL // 全武器通用'
                  : mod.weaponId === 'rail_hammer'
                    ? '废铁磁轨锤 // HAMMER'
                    : '高频霓虹刃 // BLADE';
              const statusText = owned
                ? isChargeCore
                  ? '已升阶 EVOLVED'
                  : '已重铸 INSTALLED'
                : canAfford
                  ? isChargeCore
                    ? `升阶奥义 · ◆ ${mod.cost}`
                    : `重铸词条 · ◆ ${mod.cost}`
                  : `碎片不足 (${mod.cost})`;
              const iconPrefix = isChargeCore ? '✦' : '⚒';

              return `
                <button
                  type="button"
                  class="nr-card ${isDisabled ? 'nr-card--disabled' : ''} ${isSelected ? 'nr-card--selected' : ''}"
                  style="--card-accent: ${escapeHtml(mod.accentColor)}"
                  data-forge-idx="${idx}"
                  aria-selected="${isSelected ? 'true' : 'false'}"
                  aria-disabled="${isDisabled ? 'true' : 'false'}"
                >
                  <span class="nr-select-pointer" aria-hidden="true">▼</span>
                  <div class="nr-card-top">
                    <span class="nr-rarity">${escapeHtml(weaponLabel)}</span>
                    <span class="nr-key">${idx + 1}</span>
                  </div>
                  <div class="nr-card-name">${iconPrefix} ${escapeHtml(mod.name)}</div>
                  <div class="nr-card-effect">${escapeHtml(mod.shortEffect)}</div>
                  <div class="nr-card-desc">${escapeHtml(mod.description)}</div>
                  <div class="nr-card-footer">
                    <span style="color:${owned ? '#b8ff00' : '#ffd859'};font-weight:700;">
                      ${owned ? (isChargeCore ? '✓ 已升阶' : '✓ 已装配') : `◆ ${mod.cost}`}
                    </span>
                    <span
                      class="nr-card-cta"
                      style="color:${owned ? '#b8ff00' : canAfford ? 'var(--card-accent)' : '#ff2a85'};"
                    >
                      <span class="nr-cta-arrow" aria-hidden="true">▶</span>
                      <span>${escapeHtml(statusText)}</span>
                    </span>
                  </div>
                </button>
              `;
            })
            .join('')
        : `<div style="grid-column:1/-1;text-align:center;padding:24px 0;color:#9eb0c9;">暂无可重铸武器模组</div>`;

    const gridClass = totalCards <= 2 ? 'nr-cards nr-cards--2col' : 'nr-cards';
    const chargeCfg = CHARGE_LEVEL_CONFIG[localChargeLevel];

    host.activate(`
      <div class="nr-backdrop">
        <div class="nr-panel nr-panel--wide nr-panel--forge">
          <div class="nr-header">
            <div>
              <div class="nr-kicker" style="color:#ffd859">CYBERNETIC FORGE ANVIL // 武器重铸与奥义铁砧</div>
              <div class="nr-title" style="color:#ffd859">高能武器模组 &amp; 奥义升阶</div>
              <div class="nr-subtitle">为高频霓虹刃与废铁磁轨锤铭刻专属战术词条，或直接注入全武器蓄力奥义升阶核心（初式 → 残月 → 满月）</div>
            </div>
            <div class="nr-header-pills">
              <div class="nr-charge-pill" style="--evo-accent:${escapeHtml(chargeCfg.accentColor)}">
                ✦ 奥义 Lv.${localChargeLevel} · ${escapeHtml(getChargeTierShortLabel(localChargeLevel))}
              </div>
              <div class="nr-shards-pill">◆ ${localShards} 碎片</div>
            </div>
          </div>
          <div class="${gridClass}">${cardsHtml}</div>
          <div class="nr-footer-bar">
            <span class="nr-hint">同一把武器可叠加多种重铸词条，奥义核心同时强化双武器蓄力终结技</span>
            <button
              type="button"
              class="nr-btn nr-btn--ghost ${focusZone === 'close' ? 'gamepad-focus' : ''}"
              data-action="close-forge"
            >
              离开铁砧 <span class="nr-pc-hint">[ESC / B]</span>
            </button>
          </div>
          <div class="nr-key-guide">
            <span class="nr-key-guide-item"><span class="nr-key">A/D · 方向键</span> 切换</span>
            <span class="nr-key-guide-item"><span class="nr-key">ENTER / SPACE / [A]</span> 锻造 / 升阶</span>
            <span class="nr-key-guide-item"><span class="nr-key">ESC / [B]</span> 离开</span>
          </div>
        </div>
      </div>
    `);

    const cardEls = Array.from(
      host.container.querySelectorAll<HTMLButtonElement>('[data-forge-idx]'),
    );
    const closeBtn = host.container.querySelector<HTMLButtonElement>(
      '[data-action="close-forge"]',
    );

    const syncFocusUi = (): void => {
      for (let i = 0; i < cardEls.length; i += 1) {
        const isSel = focusZone === 'cards' && i === selectedIndex;
        cardEls[i].classList.toggle('nr-card--selected', isSel);
        cardEls[i].setAttribute('aria-selected', isSel ? 'true' : 'false');
      }
      closeBtn?.classList.toggle('gamepad-focus', focusZone === 'close');
    };

    const applySelection = (nextIdx: number, playSound: boolean): void => {
      if (cardEls.length === 0) return;
      const normalized = ((nextIdx % cardEls.length) + cardEls.length) % cardEls.length;
      const changed = focusZone !== 'cards' || normalized !== selectedIndex;
      focusZone = 'cards';
      selectedIndex = normalized;
      syncFocusUi();
      if (playSound && changed) host.emitNav(selectedIndex);
    };

    const forgeIndex = (idx: number): void => {
      const mod = mods[idx];
      const alreadyEvolved = Boolean(
        mod?.isChargeEvolutionCore &&
          mod.targetChargeLevel !== undefined &&
          localChargeLevel >= mod.targetChargeLevel,
      );
      if (!mod || localOwned.has(mod.id) || alreadyEvolved) {
        host.emitClick(0.65);
        return;
      }
      const ok = onForge(mod.id);
      if (ok) {
        localOwned.add(mod.id);
        localShards = Math.max(0, localShards - mod.cost);
        if (mod.isChargeEvolutionCore && mod.targetChargeLevel) {
          localChargeLevel = Math.max(localChargeLevel, mod.targetChargeLevel) as ChargeEvolutionLevel;
        }
        host.emitConfirm('upgrade');
        if (host.visible && !closed) {
          renderForge();
        }
      } else {
        host.emitClick(0.65);
      }
    };

    const triggerClose = (): void => {
      if (closed) return;
      closed = true;
      host.emitClick(0.95);
      onClose();
    };

    cardEls.forEach((btn) => {
      const idx = Number(btn.dataset.forgeIdx);
      const onHover = (): void => applySelection(idx, true);
      btn.addEventListener('mouseenter', onHover);
      btn.addEventListener('pointerenter', onHover);
      btn.addEventListener('click', () => {
        host.blurActiveElement();
        applySelection(idx, false);
        forgeIndex(idx);
      });
    });

    closeBtn?.addEventListener('click', triggerClose);

    host.setKeyHandler((e) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        triggerClose();
      } else if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        if (focusZone === 'cards' && totalCards > 1) applySelection(selectedIndex - 1, true);
      } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        if (focusZone === 'cards' && totalCards > 1) applySelection(selectedIndex + 1, true);
      } else if (e.code === 'KeyS' || e.code === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        if (focusZone === 'cards') {
          if (selectedIndex + 3 < totalCards) {
            applySelection(selectedIndex + 3, true);
          } else {
            focusZone = 'close';
            syncFocusUi();
            host.emitNav(totalCards);
          }
        }
      } else if (e.code === 'KeyW' || e.code === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        if (focusZone === 'close' && totalCards > 0) {
          focusZone = 'cards';
          syncFocusUi();
          host.emitNav(selectedIndex);
        } else if (focusZone === 'cards' && selectedIndex - 3 >= 0) {
          applySelection(selectedIndex - 3, true);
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
        else forgeIndex(selectedIndex);
      } else {
        const digitMatch = /^(?:Digit|Numpad)([1-6])$/.exec(e.code);
        if (digitMatch) {
          const idx = Number(digitMatch[1]) - 1;
          if (idx >= 0 && idx < totalCards) {
            e.preventDefault();
            e.stopPropagation();
            applySelection(idx, false);
            forgeIndex(idx);
          }
        }
      }
    });

    host.setNavHandler((nav) => {
      if (nav.cancel) {
        triggerClose();
        return;
      }
      if (nav.down) {
        if (focusZone === 'cards') {
          if (selectedIndex + 3 < totalCards) applySelection(selectedIndex + 3, true);
          else {
            focusZone = 'close';
            syncFocusUi();
            host.emitNav(totalCards);
          }
        }
      } else if (nav.up) {
        if (focusZone === 'close' && totalCards > 0) {
          focusZone = 'cards';
          syncFocusUi();
          host.emitNav(selectedIndex);
        } else if (focusZone === 'cards' && selectedIndex - 3 >= 0) {
          applySelection(selectedIndex - 3, true);
        }
      } else if (nav.left) {
        if (focusZone === 'cards' && totalCards > 1) applySelection(selectedIndex - 1, true);
      } else if (nav.right) {
        if (focusZone === 'cards' && totalCards > 1) applySelection(selectedIndex + 1, true);
      } else if (nav.confirm) {
        if (performance.now() - openedAt < MODAL_CONFIRM_GUARD_MS) return;
        if (focusZone === 'close') triggerClose();
        else forgeIndex(selectedIndex);
      }
    });
  };

  renderForge();
}
