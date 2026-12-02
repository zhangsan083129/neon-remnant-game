import {
  CHEST_TIER_DEFS,
  WEAPON_BALANCE,
} from '../../core/Config';
import type {
  ChestTier,
  RelicChoiceModalOptions,
  RelicDef,
  WeaponId,
} from '../../types/game';
import {
  MODAL_CONFIRM_GUARD_MS,
  escapeHtml,
  getChestTierRoman,
  getRarityLabel,
  renderRelicSvg,
  renderWeaponUpgradeSvg,
  type OverlayHost,
} from './modalHelpers';

export function showRelicChoice(
  host: OverlayHost,
  choices: RelicDef[],
  onPick: (relic: RelicDef) => void,
  options?:
    | string
    | (RelicChoiceModalOptions & {
        onPickWeaponUpgrade?: (weaponId: WeaponId) => void;
      }),
): void {
  host.clearOverlayCleanups();
  const openedAt = performance.now();
  let selectedIndex = 0;

  const opts: RelicChoiceModalOptions & {
    onPickWeaponUpgrade?: (weaponId: WeaponId) => void;
  } = typeof options === 'string' ? { title: options } : (options ?? {});

  const tier: ChestTier | undefined = opts.tier;
  const tierDef = tier ? CHEST_TIER_DEFS[tier] : undefined;
  const freeWeaponUpgrade = opts.freeWeaponUpgrade;

  const targetTotal =
    opts.choiceCount ??
    (tierDef && tierDef.choiceCount > 0 ? tierDef.choiceCount : undefined);

  const maxRelics = freeWeaponUpgrade
    ? Math.max(0, (targetTotal ?? 3) - 1)
    : targetTotal !== undefined
      ? Math.max(0, targetTotal)
      : choices.length;

  const displayedRelics = choices.slice(0, maxRelics);

  type RelicModalEntry =
    | { kind: 'relic'; relic: RelicDef }
    | {
        kind: 'weapon_upgrade';
        upgrade: NonNullable<RelicChoiceModalOptions['freeWeaponUpgrade']>;
      };

  const entries: RelicModalEntry[] = displayedRelics.map((relic) => ({
    kind: 'relic',
    relic,
  }));
  if (freeWeaponUpgrade) {
    entries.push({ kind: 'weapon_upgrade', upgrade: freeWeaponUpgrade });
  }

  const totalCards = entries.length;
  const weaponDmgStepPct = Math.round(WEAPON_BALANCE.WEAPON_LEVEL_DAMAGE_STEP * 100);

  const panelTierClass = tier ? `nr-panel--tier-${tier}` : '';
  const cardsGridClass =
    totalCards === 2
      ? 'nr-cards nr-cards--2col-centered'
      : totalCards === 1
        ? 'nr-cards nr-cards--1col-centered'
        : 'nr-cards';

  let headerKicker =
    totalCards === 2
      ? 'NEURAL CHIP PROTOCOL // 芯片二选一'
      : 'NEURAL CHIP PROTOCOL // 芯片三选一';
  let headerTitle = opts.title ?? '选择植入核心芯片';
  let headerSubtitle =
    opts.subtitle ??
    '使用键盘、手柄或触屏选择核心芯片并确认植入，集齐特定组合将激活金色双芯共鸣！';
  let headerAccent = '#00f0ff';
  let tierBadgeHtml = '';

  if (tierDef) {
    const roman = getChestTierRoman(tierDef.level);
    headerAccent = tierDef.accentColor;
    tierBadgeHtml = `
      <div
        class="nr-tier-badge ${tierDef.tier === 'epic' ? 'nr-tier-badge--epic' : ''}"
        style="--tier-accent:${escapeHtml(tierDef.accentColor)};--tier-glow:${escapeHtml(tierDef.glowColor)}"
      >
        ${tierDef.tier === 'epic' ? '★' : tierDef.tier === 'golden' ? '◆' : '◈'}
        <span>${roman} 级 · ${escapeHtml(tierDef.name)}</span>
      </div>
    `;

    if (tierDef.tier === 'standard') {
      headerKicker = 'TIER II // 制式芯片箱 · 芯片二选一';
      headerTitle = opts.title ?? '制式芯片解码（二选一）';
      headerSubtitle = opts.subtitle ?? tierDef.subtitle;
    } else if (tierDef.tier === 'golden') {
      headerKicker = 'TIER III // 黄金加密箱 · 高阶三选一';
      headerTitle = opts.title ?? '黄金加密协议（高阶三选一）';
      headerSubtitle =
        opts.subtitle ??
        (freeWeaponUpgrade
          ? `${tierDef.subtitle} · 已检测到免费武器升阶模块（+1 Lv / +${weaponDmgStepPct}% 伤害）！`
          : tierDef.subtitle);
    } else if (tierDef.tier === 'epic') {
      headerKicker = 'TIER IV // 超频史诗核心箱 · 超频史诗三选一';
      headerTitle = opts.title ?? '超频史诗核心（史诗三选一）';
      headerSubtitle = opts.subtitle ?? tierDef.subtitle;
    } else {
      headerKicker = `TIER I // ${tierDef.name}`;
      headerTitle = opts.title ?? tierDef.name;
      headerSubtitle = opts.subtitle ?? tierDef.subtitle;
    }
  }

  const cardsHtml =
    totalCards > 0
      ? entries
          .map((entry, idx) => {
            const keyNum = idx + 1;
            const isSelected = idx === selectedIndex;

            if (entry.kind === 'weapon_upgrade') {
              const { weaponId, name, currentLevel } = entry.upgrade;
              const nextLevel = Math.max(2, Math.floor(currentLevel) + 1);
              return `
                <button
                  type="button"
                  class="nr-card nr-card--weapon-upgrade ${isSelected ? 'nr-card--selected' : ''}"
                  style="--card-accent: #ffd859"
                  data-choice-idx="${idx}"
                  data-relic-idx="${idx}"
                  data-weapon-upgrade-id="${escapeHtml(weaponId)}"
                  aria-selected="${isSelected ? 'true' : 'false'}"
                >
                  <span class="nr-select-pointer" style="color:#ffd859" aria-hidden="true">▼</span>
                  <div class="nr-card-top">
                    <span class="nr-rarity" style="border-color:#ffd859;color:#ffd859;background:rgba(255,216,89,0.16)">
                      FREE MOD // 免费武器强化
                    </span>
                    <span class="nr-key">${keyNum}</span>
                  </div>
                  <div class="nr-card-icon" style="border-color:#ffd859;color:#ffd859;background:rgba(46,34,10,0.92)">
                    ${renderWeaponUpgradeSvg(weaponId)}
                  </div>
                  <div class="nr-card-name" style="color:#fff4c2">★ 免费武器强化模块</div>
                  <div class="nr-card-effect" style="color:#ffd859">
                    ${escapeHtml(name)} Lv.${Math.floor(currentLevel)} → Lv.${nextLevel}（+1 Lv / +${weaponDmgStepPct}% 伤害）
                  </div>
                  <div class="nr-card-desc">
                    黄金加密箱专属高阶模组：零碎片消耗直接升阶【${escapeHtml(name)}】，永久提升 +${weaponDmgStepPct}% 基础伤害（本次远征持续生效）。
                  </div>
                  <div class="nr-card-footer">
                    <span style="color:#ffd859;font-weight:700;">免费升阶 · ◆ 0</span>
                    <span class="nr-card-cta" style="color:#ffd859">
                      <span class="nr-cta-arrow" aria-hidden="true">▶</span>
                      <span>强化 +1 Lv</span>
                    </span>
                  </div>
                </button>
              `;
            }

            const relic = entry.relic;
            return `
              <button
                type="button"
                class="nr-card ${isSelected ? 'nr-card--selected' : ''}"
                style="--card-accent: ${escapeHtml(relic.accentColor)}"
                data-choice-idx="${idx}"
                data-relic-idx="${idx}"
                aria-selected="${isSelected ? 'true' : 'false'}"
              >
                <span class="nr-select-pointer" aria-hidden="true">▼</span>
                <div class="nr-card-top">
                  <span class="nr-rarity">${escapeHtml(getRarityLabel(relic.rarity))}</span>
                  <span class="nr-key">${keyNum}</span>
                </div>
                <div class="nr-card-icon">${renderRelicSvg(relic.iconKey)}</div>
                <div class="nr-card-name">${escapeHtml(relic.name)}</div>
                <div class="nr-card-effect">${escapeHtml(relic.shortEffect)}</div>
                <div class="nr-card-desc">${escapeHtml(relic.description)}</div>
                <div class="nr-card-footer">
                  <span style="color:#7f8fa6">最大叠层 ×${relic.maxStacks}</span>
                  <span class="nr-card-cta" style="color:var(--card-accent)">
                    <span class="nr-cta-arrow" aria-hidden="true">▶</span>
                    <span>植入芯片</span>
                  </span>
                </div>
              </button>
            `;
          })
          .join('')
      : `
          <div style="grid-column: 1 / -1; text-align:center; padding: 24px 0; color:#9eb0c9;">
            <div style="margin-bottom: 14px;">当前所有芯片已达最大叠层上限。</div>
            <button type="button" class="nr-btn nr-btn--ghost gamepad-focus" data-action="close-empty-relic">
              确认继续 <span class="nr-pc-hint">[ENTER / A / B]</span>
            </button>
          </div>
        `;

  const quickKeyRange = totalCards <= 1 ? '1' : `1-${totalCards}`;

  host.activate(`
    <div class="nr-backdrop">
      <div class="nr-panel ${panelTierClass}">
        <div class="nr-header">
          <div>
            <div class="nr-kicker" style="color:${escapeHtml(headerAccent)}">${escapeHtml(headerKicker)}</div>
            <div class="nr-title" style="${tierDef?.tier === 'golden' ? 'color:#ffd859' : tierDef?.tier === 'epic' ? 'color:#ff85c0' : ''}">${escapeHtml(headerTitle)}</div>
            <div class="nr-subtitle">${escapeHtml(headerSubtitle)}</div>
          </div>
          ${tierBadgeHtml}
        </div>
        <div class="${cardsGridClass}">${cardsHtml}</div>
        <div class="nr-key-guide">
          <span class="nr-key-guide-item"><span class="nr-key">A/D · ←/→ · 摇杆</span> 切换</span>
          <span class="nr-key-guide-item"><span class="nr-key">J / ENTER / [A]</span> 确认</span>
          <span class="nr-key-guide-item"><span class="nr-key">${escapeHtml(quickKeyRange)}</span> 快选</span>
        </div>
      </div>
    </div>
  `);

  const closeEmptyBtn = host.container.querySelector<HTMLButtonElement>(
    '[data-action="close-empty-relic"]',
  );
  closeEmptyBtn?.addEventListener('click', () => {
    host.emitClick(0.95);
    host.hide();
  });

  const cardEls = Array.from(
    host.container.querySelectorAll<HTMLButtonElement>('[data-choice-idx]'),
  );

  const applySelection = (nextIdx: number, playSound: boolean): void => {
    if (cardEls.length === 0) return;
    const normalized = ((nextIdx % cardEls.length) + cardEls.length) % cardEls.length;
    const changed = normalized !== selectedIndex;
    selectedIndex = normalized;
    for (let i = 0; i < cardEls.length; i += 1) {
      const isSel = i === selectedIndex;
      cardEls[i].classList.toggle('nr-card--selected', isSel);
      cardEls[i].setAttribute('aria-selected', isSel ? 'true' : 'false');
    }
    if (playSound && changed) {
      host.emitNav(selectedIndex);
    }
  };

  let picked = false;
  const pickIndex = (idx: number): void => {
    if (picked) return;
    const entry = entries[idx];
    if (!entry) return;
    picked = true;
    if (entry.kind === 'weapon_upgrade') {
      host.emitConfirm('upgrade');
      if (opts.onPickWeaponUpgrade) {
        opts.onPickWeaponUpgrade(entry.upgrade.weaponId);
      } else {
        host.hide();
      }
    } else {
      host.emitConfirm('relic');
      onPick(entry.relic);
    }
  };

  cardEls.forEach((el) => {
    const idx = Number(el.dataset.choiceIdx);
    const onHover = (): void => {
      applySelection(idx, true);
    };
    el.addEventListener('mouseenter', onHover);
    el.addEventListener('pointerenter', onHover);
    el.addEventListener('click', () => {
      applySelection(idx, false);
      pickIndex(idx);
    });
  });

  host.setKeyHandler((e) => {
    if (totalCards === 0) {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        host.emitClick(0.95);
        host.hide();
        return;
      }
      if (
        e.code === 'KeyJ' ||
        e.code === 'KeyZ' ||
        e.code === 'Enter' ||
        e.code === 'Space'
      ) {
        e.preventDefault();
        e.stopPropagation();
        if (performance.now() - openedAt < MODAL_CONFIRM_GUARD_MS) return;
        host.emitClick(0.95);
        host.hide();
      }
      return;
    }

    if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
      e.preventDefault();
      e.stopPropagation();
      if (totalCards > 1) applySelection(selectedIndex - 1, true);
    } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      if (totalCards > 1) applySelection(selectedIndex + 1, true);
    } else if (
      e.code === 'KeyJ' ||
      e.code === 'KeyZ' ||
      e.code === 'Enter' ||
      e.code === 'Space'
    ) {
      e.preventDefault();
      e.stopPropagation();
      if (performance.now() - openedAt < MODAL_CONFIRM_GUARD_MS) return;
      pickIndex(selectedIndex);
    } else if (e.key === '1' || e.code === 'Digit1' || e.code === 'Numpad1') {
      e.preventDefault();
      e.stopPropagation();
      if (totalCards > 0) {
        applySelection(0, false);
        pickIndex(0);
      }
    } else if (e.key === '2' || e.code === 'Digit2' || e.code === 'Numpad2') {
      e.preventDefault();
      e.stopPropagation();
      if (totalCards > 1) {
        applySelection(1, false);
        pickIndex(1);
      }
    } else if (e.key === '3' || e.code === 'Digit3' || e.code === 'Numpad3') {
      e.preventDefault();
      e.stopPropagation();
      if (totalCards > 2) {
        applySelection(2, false);
        pickIndex(2);
      }
    }
  });

  host.setNavHandler((nav) => {
    if (totalCards === 0) {
      if (nav.cancel || nav.confirm) {
        if (performance.now() - openedAt < MODAL_CONFIRM_GUARD_MS) return;
        host.emitClick(0.95);
        host.hide();
      }
      return;
    }

    if (nav.left || nav.up) {
      if (totalCards > 1) applySelection(selectedIndex - 1, true);
    } else if (nav.right || nav.down) {
      if (totalCards > 1) applySelection(selectedIndex + 1, true);
    } else if (nav.confirm) {
      if (performance.now() - openedAt < MODAL_CONFIRM_GUARD_MS) return;
      pickIndex(selectedIndex);
    }
  });
}
