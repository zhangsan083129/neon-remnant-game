import {
  OVERCLOCK_HEAT_DEFS,
} from '../../core/Config';
import { META_UPGRADES, type MetaSave } from '../../roguelike/MetaSave';
import type {
  OverclockHeatLevel,
} from '../../types/game';
import {
  MODAL_CONFIRM_GUARD_MS,
  escapeHtml,
  getActRoman,
  type OverlayHost,
} from './modalHelpers';

export function showHubTerminal(
  host: OverlayHost,
  metaSave: MetaSave,
  onChanged: () => void,
  onClose: () => void,
  onOpenCodex?: () => void,
): void {
  host.clearOverlayCleanups();
  const openedAt = performance.now();
  let selectedIndex = 0;
  let focusZone: 'cards' | 'reset' | 'codex' | 'close' = 'cards';
  host.resetConfirmArmed = false;

  const upgradeAccents: Record<string, string> = {
    max_hp: '#ff2a85',
    base_atk: '#00f0ff',
    start_shards: '#ffae00',
    max_shield: '#38b6ff',
    nano_heal: '#b8ff00',
    market_vip: '#ffd859',
  };

  const renderTerminal = (): void => {
    const data = metaSave.getData();
    const hasDoubleJump = metaSave.hasAbility('thruster_jump');
    const hasPhaseDash = metaSave.hasAbility('phase_dash');
    const totalCards = META_UPGRADES.length;
    const cols = 3;

    if (totalCards > 0) {
      selectedIndex = Math.max(0, Math.min(selectedIndex, totalCards - 1));
    } else {
      selectedIndex = 0;
      focusZone = 'close';
    }

    const cardsHtml = META_UPGRADES.map((upg, idx) => {
      const level = data.upgrades[upg.id] ?? 0;
      const cost = metaSave.getUpgradeCost(upg.id);
      const maxed = cost === null;
      const canAfford = cost !== null && data.shards >= cost;
      const currentVal = level * upg.valuePerLevel;
      const nextVal = (level + 1) * upg.valuePerLevel;
      const accent = upgradeAccents[upg.id] ?? '#00f0ff';
      const isSelected = focusZone === 'cards' && idx === selectedIndex;

      const pips = Array.from({ length: upg.maxLevel }, (_, p) => {
        return `<span class="nr-pip ${p < level ? 'nr-pip--filled' : ''}"></span>`;
      }).join('');

      const statLine = maxed
        ? `当前 +${currentVal}${upg.unit} (MAX)`
        : `+${currentVal}${upg.unit} → +${nextVal}${upg.unit}`;

      const btnLabel = maxed ? '已满级 MAX' : `升级 · ◆ ${cost}`;

      return `
        <div
          class="nr-upgrade-card ${isSelected ? 'nr-upgrade-card--selected' : ''}"
          style="--upg-accent: ${accent}"
          data-upgrade-idx="${idx}"
          aria-selected="${isSelected ? 'true' : 'false'}"
        >
          <span class="nr-select-pointer" aria-hidden="true">▼</span>
          <div class="nr-upgrade-head">
            <span class="nr-key">${idx + 1}</span>
            <span class="nr-upgrade-lv">Lv.${level} / ${upg.maxLevel}</span>
          </div>
          <div class="nr-upgrade-name">${escapeHtml(upg.name)}</div>
          <div class="nr-pips">${pips}</div>
          <div class="nr-upgrade-desc">${escapeHtml(upg.description)}</div>
          <div class="nr-upgrade-stat">${escapeHtml(statLine)}</div>
          <button
            type="button"
            class="nr-btn ${maxed ? 'nr-btn--ghost' : 'nr-btn--amber'} ${maxed || !canAfford ? 'nr-btn--disabled' : ''}"
            data-upgrade-id="${upg.id}"
            aria-disabled="${maxed || !canAfford ? 'true' : 'false'}"
          >
            <span class="nr-cta-arrow" aria-hidden="true">▶</span>
            <span>${escapeHtml(btnLabel)}</span>
          </button>
        </div>
      `;
    }).join('');

    const bestAct = data.bestAct ?? 1;
    const highestHeat = typeof data.highestHeatCleared === 'number' ? data.highestHeatCleared : -1;
    const codexBtnHtml = onOpenCodex
      ? `
          <button
            type="button"
            class="nr-btn nr-btn--ghost ${focusZone === 'codex' ? 'gamepad-focus' : ''}"
            data-action="open-codex"
          >
            全息图鉴 // CODEX
          </button>
        `
      : '';

    host.activate(`
      <div class="nr-backdrop">
        <div class="nr-panel nr-panel--wide">
          <div class="nr-header">
            <div>
              <div class="nr-kicker">CRYO-HUB UPGRADE TERMINAL // 永久强化终端</div>
              <div class="nr-title">休眠舱神经强化系统</div>
              <div class="nr-subtitle">消耗加密碎片永久强化 6 项机体核心性能，跨越三章战役永久保留</div>
            </div>
            <div class="nr-shards-pill">◆ ${data.shards} 碎片</div>
          </div>

          <div class="nr-meta-strip">
            <span class="nr-meta-tag ${hasDoubleJump ? 'nr-meta-tag--unlocked' : ''}">
              ${hasDoubleJump ? '✓' : '○'} 推进二段跳
            </span>
            <span class="nr-meta-tag ${hasPhaseDash ? 'nr-meta-tag--unlocked' : ''}">
              ${hasPhaseDash ? '✓' : '○'} 相位冲刺
            </span>
            <span class="nr-meta-tag">最高章节 ${getActRoman(bestAct)}</span>
            <span class="nr-meta-tag">超频通关 ${highestHeat >= 0 ? `HEAT ${highestHeat}` : '未通关'}</span>
            <span class="nr-meta-tag">出击 ${data.totalRuns} 次</span>
            <span class="nr-meta-tag">累计击杀 ${data.totalKills}</span>
            <span class="nr-meta-tag">击败首领 ${data.bossDefeatedCount}</span>
          </div>

          <div class="nr-upgrade-grid">${cardsHtml}</div>

          <div class="nr-footer-bar">
            <button
              type="button"
              class="nr-btn nr-btn--danger ${focusZone === 'reset' ? 'gamepad-focus' : ''}"
              data-action="reset-save"
            >
              ${host.resetConfirmArmed ? '再次点击确认清空存档' : '重置本地存档'}
            </button>
            <div class="nr-pause-actions-secondary">
              ${codexBtnHtml}
              <button
                type="button"
                class="nr-btn nr-btn--ghost ${focusZone === 'close' ? 'gamepad-focus' : ''}"
                data-action="close"
              >
                关闭终端 <span class="nr-pc-hint">[ESC / B]</span>
              </button>
            </div>
          </div>

          <div class="nr-key-guide">
            <span class="nr-key-guide-item"><span class="nr-key">WASD · 方向键</span> 选卡</span>
            <span class="nr-key-guide-item"><span class="nr-key">J / ENTER / [A]</span> 确认升级</span>
            <span class="nr-key-guide-item"><span class="nr-key">1-${Math.max(1, totalCards)}</span> 快购</span>
            <span class="nr-key-guide-item"><span class="nr-key">ESC / [B]</span> 关闭</span>
          </div>
        </div>
      </div>
    `);

    const cardEls = Array.from(
      host.container.querySelectorAll<HTMLElement>('[data-upgrade-idx]'),
    );
    const resetBtn = host.container.querySelector<HTMLButtonElement>(
      '[data-action="reset-save"]',
    );
    const codexBtn = host.container.querySelector<HTMLButtonElement>(
      '[data-action="open-codex"]',
    );
    const closeBtn = host.container.querySelector<HTMLButtonElement>(
      '[data-action="close"]',
    );

    const footerZones: Array<'reset' | 'codex' | 'close'> = onOpenCodex
      ? ['reset', 'codex', 'close']
      : ['reset', 'close'];

    const syncFocusUi = (): void => {
      for (let i = 0; i < cardEls.length; i += 1) {
        const isSel = focusZone === 'cards' && i === selectedIndex;
        cardEls[i].classList.toggle('nr-upgrade-card--selected', isSel);
        cardEls[i].setAttribute('aria-selected', isSel ? 'true' : 'false');
      }
      resetBtn?.classList.toggle('gamepad-focus', focusZone === 'reset');
      codexBtn?.classList.toggle('gamepad-focus', focusZone === 'codex');
      closeBtn?.classList.toggle('gamepad-focus', focusZone === 'close');
    };

    const applySelection = (nextIdx: number, playSound: boolean): void => {
      if (cardEls.length === 0) return;
      const normalized = ((nextIdx % cardEls.length) + cardEls.length) % cardEls.length;
      const changed = focusZone !== 'cards' || normalized !== selectedIndex;
      focusZone = 'cards';
      selectedIndex = normalized;
      syncFocusUi();
      if (playSound && changed) {
        host.emitNav(selectedIndex);
      }
    };

    const buyByIndex = (idx: number): void => {
      const def = META_UPGRADES[idx];
      if (!def) return;
      if (metaSave.purchaseUpgrade(def.id)) {
        host.resetConfirmArmed = false;
        host.emitConfirm('upgrade');
        onChanged();
        renderTerminal();
      } else {
        host.emitClick(0.65);
      }
    };

    const triggerReset = (): void => {
      if (!host.resetConfirmArmed) {
        host.resetConfirmArmed = true;
        host.emitClick(0.8);
        renderTerminal();
        return;
      }
      host.resetConfirmArmed = false;
      metaSave.resetSave();
      host.emitClick(0.6);
      onChanged();
      renderTerminal();
    };

    const triggerCodex = (): void => {
      if (!onOpenCodex) return;
      host.emitClick(1.06);
      onOpenCodex();
    };

    const triggerClose = (): void => {
      host.emitClick(0.95);
      onClose();
    };

    const moveDown = (): void => {
      if (focusZone === 'cards') {
        if (selectedIndex + cols < totalCards) {
          applySelection(selectedIndex + cols, true);
        } else {
          focusZone = 'close';
          syncFocusUi();
          host.emitNav(totalCards + 1);
        }
      }
    };

    const moveUp = (): void => {
      if (focusZone !== 'cards') {
        if (totalCards > 0) {
          focusZone = 'cards';
          syncFocusUi();
          host.emitNav(selectedIndex);
        }
      } else if (selectedIndex - cols >= 0) {
        applySelection(selectedIndex - cols, true);
      }
    };

    const moveHorizontal = (delta: -1 | 1): void => {
      if (focusZone === 'cards' && totalCards > 1) {
        applySelection(selectedIndex + delta, true);
      } else if (focusZone !== 'cards') {
        const curIdx = footerZones.indexOf(focusZone);
        const nextIdx = (curIdx + delta + footerZones.length) % footerZones.length;
        focusZone = footerZones[nextIdx];
        syncFocusUi();
        host.emitNav(totalCards + nextIdx);
      }
    };

    const confirmCurrent = (): void => {
      if (focusZone === 'cards') {
        buyByIndex(selectedIndex);
      } else if (focusZone === 'reset') {
        triggerReset();
      } else if (focusZone === 'codex') {
        triggerCodex();
      } else {
        triggerClose();
      }
    };

    cardEls.forEach((card) => {
      const idx = Number(card.dataset.upgradeIdx);
      const onHover = (): void => {
        applySelection(idx, true);
      };
      card.addEventListener('mouseenter', onHover);
      card.addEventListener('pointerenter', onHover);
      card.addEventListener('click', () => {
        host.blurActiveElement();
        applySelection(idx, false);
        buyByIndex(idx);
      });
    });

    resetBtn?.addEventListener('click', triggerReset);
    codexBtn?.addEventListener('click', triggerCodex);
    closeBtn?.addEventListener('click', triggerClose);

    host.setKeyHandler((e) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        triggerClose();
      } else if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        moveHorizontal(-1);
      } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        moveHorizontal(1);
      } else if (e.code === 'KeyS' || e.code === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        moveDown();
      } else if (e.code === 'KeyW' || e.code === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        moveUp();
      } else if (
        e.code === 'KeyJ' ||
        e.code === 'KeyZ' ||
        e.code === 'Enter' ||
        e.code === 'Space'
      ) {
        e.preventDefault();
        e.stopPropagation();
        if (performance.now() - openedAt < MODAL_CONFIRM_GUARD_MS) return;
        confirmCurrent();
      } else {
        const digitMatch = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
        if (digitMatch) {
          const numIdx = Number(digitMatch[1]) - 1;
          if (numIdx >= 0 && numIdx < totalCards) {
            e.preventDefault();
            e.stopPropagation();
            applySelection(numIdx, false);
            buyByIndex(numIdx);
          }
        }
      }
    });

    host.setNavHandler((nav) => {
      if (nav.cancel) {
        triggerClose();
        return;
      }
      if (nav.down) moveDown();
      else if (nav.up) moveUp();
      else if (nav.left) moveHorizontal(-1);
      else if (nav.right) moveHorizontal(1);
      else if (nav.confirm) {
        if (performance.now() - openedAt < MODAL_CONFIRM_GUARD_MS) return;
        confirmCurrent();
      }
    });
  };

  renderTerminal();
}

export function showHeatSelector(
  host: OverlayHost,
  currentHeat: OverclockHeatLevel,
  highestCleared: number,
  onLaunch: (heat: OverclockHeatLevel) => void,
  onCancel: () => void,
): void {
  host.clearOverlayCleanups();
  const openedAt = performance.now();
  const heatLevels: readonly OverclockHeatLevel[] = [0, 1, 2, 3];
  let selectedHeat: OverclockHeatLevel = heatLevels.includes(currentHeat) ? currentHeat : 0;
  let launched = false;

  const initialDef = OVERCLOCK_HEAT_DEFS[selectedHeat];
  const cardsHtml = heatLevels
    .map((lv) => {
      const def = OVERCLOCK_HEAT_DEFS[lv];
      const isSelected = lv === selectedHeat;
      const isCleared = highestCleared >= lv;

      return `
        <button
          type="button"
          class="nr-card ${isSelected ? 'nr-card--selected selected' : ''}"
          style="--card-accent: ${escapeHtml(def.accentColor)}"
          data-heat-lv="${lv}"
          aria-selected="${isSelected ? 'true' : 'false'}"
        >
          <span class="nr-select-pointer" aria-hidden="true">▼</span>
          <div class="nr-card-top">
            <span class="nr-rarity">HEAT ${lv}</span>
            <span class="nr-key">${lv + 1}</span>
          </div>
          <div class="nr-card-name">${escapeHtml(def.name)}</div>
          <div class="nr-card-desc">${escapeHtml(def.subtitle)}</div>
          <div class="nr-heat-stats">
            <span>• 敌机生命：×${def.enemyHpMult.toFixed(2)}</span>
            <span>• 攻速移速：×${def.enemySpeedMult.toFixed(2)}</span>
            <span>• 精英概率：+${Math.round(def.eliteChanceBonus * 100)}%</span>
            <span style="color:#ffd859;font-weight:700;">• 结算荣誉碎片：×${def.shardRewardMult.toFixed(2)}（仅局外结算）</span>
          </div>
          <div class="nr-card-footer">
            <span style="color:${isCleared ? '#b8ff00' : '#7f8fa6'};font-weight:700;">
              ${isCleared ? '★ 三章已通关' : '○ 尚未通关'}
            </span>
            <span class="nr-card-cta" style="color:var(--card-accent)">
              <span class="nr-cta-arrow" aria-hidden="true">▶</span>
              <span data-heat-cta-text>${isSelected ? '已选定' : '选择'}</span>
            </span>
          </div>
        </button>
      `;
    })
    .join('');

  // Build panel skeleton and 4 heat card nodes ONCE — NEVER rebuild innerHTML on selection change!
  host.activate(`
    <div class="nr-backdrop">
      <div class="nr-panel nr-panel--wide nr-panel--heat" style="--heat-accent:${escapeHtml(initialDef.accentColor)}" data-heat-panel>
        <div class="nr-header">
          <div>
            <div class="nr-kicker" data-heat-kicker style="color:${escapeHtml(initialDef.accentColor)};transition:color 180ms ease;">OVERCLOCK PROTOCOL // 超频热力协议</div>
            <div class="nr-title">选择远征超频热力等级</div>
            <div class="nr-subtitle">提高超频热力将全面强化敌机血量、移速与精英率；超频碎片倍率仅在单局结束结算时发放休眠舱荣誉加成，不影响局内常规掉落</div>
          </div>
          <div class="nr-shards-pill nr-heat-mult-pill" data-heat-mult-pill style="border-color:${escapeHtml(initialDef.accentColor)};color:${escapeHtml(initialDef.accentColor)}">
            结算荣誉倍率 ×${initialDef.shardRewardMult.toFixed(2)}
          </div>
        </div>

        <div class="nr-heat-detail-bar" data-heat-detail-bar style="--heat-accent:${escapeHtml(initialDef.accentColor)}">
          <div class="nr-heat-detail-left">
            <span class="nr-heat-detail-badge" data-heat-detail-badge>HEAT ${selectedHeat}</span>
            <span class="nr-heat-detail-name" data-heat-detail-name>${escapeHtml(initialDef.name)}</span>
          </div>
          <div class="nr-heat-detail-tags" data-heat-detail-tags>
            <span class="nr-heat-tag" data-heat-tag-hp>敌机生命 ×${initialDef.enemyHpMult.toFixed(2)}</span>
            <span class="nr-heat-tag" data-heat-tag-spd>攻速移速 ×${initialDef.enemySpeedMult.toFixed(2)}</span>
            <span class="nr-heat-tag" data-heat-tag-elite>精英率 +${Math.round(initialDef.eliteChanceBonus * 100)}%</span>
            <span class="nr-heat-tag nr-heat-tag--reward" data-heat-tag-shard>荣誉碎片 ×${initialDef.shardRewardMult.toFixed(2)}</span>
          </div>
        </div>

        <div class="nr-cards nr-cards--4col">${cardsHtml}</div>

        <div class="nr-footer-bar">
          <button type="button" class="nr-btn nr-btn--ghost" data-action="heat-cancel">
            返回休眠舱 <span class="nr-pc-hint">[ESC / B]</span>
          </button>
          <button
            type="button"
            class="nr-btn nr-btn--primary-pulse nr-btn--heat-launch"
            data-action="heat-launch"
            style="--launch-accent:${escapeHtml(initialDef.accentColor)}"
          >
            <span data-heat-launch-label>启动跃迁 · HEAT ${selectedHeat}</span>
            <span class="nr-key" style="border-color:#05070c;color:#05070c;background:rgba(5,7,12,0.12)">ENTER / A</span>
          </button>
        </div>

        <div class="nr-key-guide">
          <span class="nr-key-guide-item"><span class="nr-key">A/D · ←/→</span> 调节热力</span>
          <span class="nr-key-guide-item"><span class="nr-key">1-4</span> 快选</span>
          <span class="nr-key-guide-item"><span class="nr-key">ENTER / SPACE / [A]</span> 启动跃迁</span>
          <span class="nr-key-guide-item"><span class="nr-key">ESC / [B]</span> 取消</span>
        </div>
      </div>
    </div>
  `);

  // Cache all targeted DOM references for flicker-free in-place updates
  const panelEl = host.container.querySelector<HTMLElement>('[data-heat-panel]');
  const kickerEl = host.container.querySelector<HTMLElement>('[data-heat-kicker]');
  const multPillEl = host.container.querySelector<HTMLElement>('[data-heat-mult-pill]');
  const detailBarEl = host.container.querySelector<HTMLElement>('[data-heat-detail-bar]');
  const detailBadgeEl = host.container.querySelector<HTMLElement>('[data-heat-detail-badge]');
  const detailNameEl = host.container.querySelector<HTMLElement>('[data-heat-detail-name]');
  const tagHpEl = host.container.querySelector<HTMLElement>('[data-heat-tag-hp]');
  const tagSpdEl = host.container.querySelector<HTMLElement>('[data-heat-tag-spd]');
  const tagEliteEl = host.container.querySelector<HTMLElement>('[data-heat-tag-elite]');
  const tagShardEl = host.container.querySelector<HTMLElement>('[data-heat-tag-shard]');
  const launchBtn = host.container.querySelector<HTMLButtonElement>(
    '[data-action="heat-launch"]',
  );
  const launchLabelEl = host.container.querySelector<HTMLElement>('[data-heat-launch-label]');
  const cancelBtn = host.container.querySelector<HTMLButtonElement>(
    '[data-action="heat-cancel"]',
  );
  const cardRefs = Array.from(
    host.container.querySelectorAll<HTMLButtonElement>('[data-heat-lv]'),
  ).map((btn) => ({
    lv: Number(btn.dataset.heatLv) as OverclockHeatLevel,
    btn,
    ctaTextEl: btn.querySelector<HTMLElement>('[data-heat-cta-text]'),
  }));

  const syncHeatSelectionUi = (): void => {
    const activeDef = OVERCLOCK_HEAT_DEFS[selectedHeat];
    const accent = activeDef.accentColor;

    for (let i = 0; i < cardRefs.length; i += 1) {
      const ref = cardRefs[i];
      const isSel = ref.lv === selectedHeat;
      ref.btn.classList.toggle('nr-card--selected', isSel);
      ref.btn.classList.toggle('selected', isSel);
      ref.btn.setAttribute('aria-selected', isSel ? 'true' : 'false');
      if (ref.ctaTextEl) {
        ref.ctaTextEl.textContent = isSel ? '已选定' : '选择';
      }
    }

    if (panelEl) {
      panelEl.style.setProperty('--heat-accent', accent);
    }
    if (kickerEl) {
      kickerEl.style.color = accent;
    }
    if (multPillEl) {
      multPillEl.textContent = `结算荣誉倍率 ×${activeDef.shardRewardMult.toFixed(2)}`;
      multPillEl.style.borderColor = accent;
      multPillEl.style.color = accent;
    }
    if (detailBarEl) {
      detailBarEl.style.setProperty('--heat-accent', accent);
    }
    if (detailBadgeEl) {
      detailBadgeEl.textContent = `HEAT ${selectedHeat}`;
    }
    if (detailNameEl) {
      detailNameEl.textContent = activeDef.name;
    }
    if (tagHpEl) {
      tagHpEl.textContent = `敌机生命 ×${activeDef.enemyHpMult.toFixed(2)}`;
    }
    if (tagSpdEl) {
      tagSpdEl.textContent = `攻速移速 ×${activeDef.enemySpeedMult.toFixed(2)}`;
    }
    if (tagEliteEl) {
      tagEliteEl.textContent = `精英率 +${Math.round(activeDef.eliteChanceBonus * 100)}%`;
    }
    if (tagShardEl) {
      tagShardEl.textContent = `荣誉碎片 ×${activeDef.shardRewardMult.toFixed(2)}`;
    }
    if (launchBtn) {
      launchBtn.style.setProperty('--launch-accent', accent);
    }
    if (launchLabelEl) {
      launchLabelEl.textContent = `启动跃迁 · HEAT ${selectedHeat}`;
    }
  };

  const triggerLaunch = (): void => {
    if (launched) return;
    launched = true;
    host.emitConfirm('default');
    onLaunch(selectedHeat);
  };

  const triggerCancel = (): void => {
    if (launched) return;
    launched = true;
    host.emitClick(0.9);
    onCancel();
  };

  const selectHeat = (nextLv: OverclockHeatLevel, playSound: boolean): void => {
    if (nextLv === selectedHeat) return;
    selectedHeat = nextLv;
    if (playSound) host.emitNav(nextLv);
    syncHeatSelectionUi();
  };

  cardRefs.forEach(({ lv, btn }) => {
    btn.addEventListener('click', () => {
      host.blurActiveElement();
      if (lv === selectedHeat) {
        triggerLaunch();
      } else {
        selectHeat(lv, true);
      }
    });
  });

  launchBtn?.addEventListener('click', triggerLaunch);
  cancelBtn?.addEventListener('click', triggerCancel);

  host.setKeyHandler((e) => {
    if (e.code === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      triggerCancel();
    } else if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
      e.preventDefault();
      e.stopPropagation();
      const next = ((selectedHeat - 1 + 4) % 4) as OverclockHeatLevel;
      selectHeat(next, true);
    } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      const next = ((selectedHeat + 1) % 4) as OverclockHeatLevel;
      selectHeat(next, true);
    } else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyJ') {
      e.preventDefault();
      e.stopPropagation();
      if (performance.now() - openedAt < MODAL_CONFIRM_GUARD_MS) return;
      triggerLaunch();
    } else if (e.code === 'Digit1' || e.code === 'Numpad1') {
      e.preventDefault();
      selectHeat(0, true);
    } else if (e.code === 'Digit2' || e.code === 'Numpad2') {
      e.preventDefault();
      selectHeat(1, true);
    } else if (e.code === 'Digit3' || e.code === 'Numpad3') {
      e.preventDefault();
      selectHeat(2, true);
    } else if (e.code === 'Digit4' || e.code === 'Numpad4') {
      e.preventDefault();
      selectHeat(3, true);
    }
  });

  host.setNavHandler((nav) => {
    if (nav.cancel) {
      triggerCancel();
      return;
    }
    if (nav.left || nav.up) {
      selectHeat((((selectedHeat - 1 + 4) % 4) as OverclockHeatLevel), true);
    } else if (nav.right || nav.down) {
      selectHeat((((selectedHeat + 1) % 4) as OverclockHeatLevel), true);
    } else if (nav.confirm) {
      if (performance.now() - openedAt < MODAL_CONFIRM_GUARD_MS) return;
      triggerLaunch();
    }
  });

  syncHeatSelectionUi();
}
