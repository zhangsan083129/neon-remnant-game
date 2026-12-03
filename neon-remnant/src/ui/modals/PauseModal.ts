import {
  ACT_TO_BIOME,
  BIOME_DEFS,
  CHARGE_LEVEL_CONFIG,
  OVERCLOCK_HEAT_DEFS,
} from '../../core/Config';
import type {
  ActNumber,
  AudioMixerController,
  BiomeId,
  ChargeEvolutionLevel,
  ControlSettingsController,
  OverclockHeatLevel,
  PauseMenuCallbacks,
  PauseMenuState,
  WeaponId,
} from '../../types/game';
import {
  escapeHtml,
  formatGamepadLabel,
  getActRoman,
  getChargeTierShortLabel,
  getGpLabel,
  getKeyLabel,
  type OverlayHost,
} from './modalHelpers';
import {
  bindSystemSettings,
  renderSystemSettingsHtml,
  type SettingsNavRowItem,
} from './SystemSettingsSection';

type PauseTabId = 'settings' | 'build' | 'manual';
const TAB_ORDER: readonly PauseTabId[] = ['settings', 'build', 'manual'];

export function showPauseMenu(
  host: OverlayHost,
  audio: AudioMixerController,
  state: PauseMenuState,
  callbacks: PauseMenuCallbacks,
  controlSettings?: ControlSettingsController,
): void {
  host.clearOverlayCleanups();
  const openedAt = performance.now();
  const PAUSE_ESC_GUARD_MS = 140;

  let activeTab: PauseTabId = 'settings';
  let hubConfirmArmed = false;
  let hubArmTimer: number | null = null;
  let actionTaken = false;
  let gamepadFocusActive = false;
  let focusRow = 0;
  let focusCol = 0;

  const clearHubArm = (): void => {
    hubConfirmArmed = false;
    if (hubArmTimer !== null) {
      window.clearTimeout(hubArmTimer);
      hubArmTimer = null;
    }
  };
  host.overlayCleanups.push(clearHubArm);

  const act: ActNumber = state.act ?? (state.biome ? BIOME_DEFS[state.biome].act : 1);
  const biomeId: BiomeId = state.biome ?? ACT_TO_BIOME[act];
  const biomeDef = BIOME_DEFS[biomeId];
  const heatLevel: OverclockHeatLevel = state.heatLevel ?? 0;
  const heatDef = OVERCLOCK_HEAT_DEFS[heatLevel];
  const chargeLevel: ChargeEvolutionLevel = state.chargeLevel ?? 1;
  const chargeCfg = CHARGE_LEVEL_CONFIG[chargeLevel];
  const chargeShort = getChargeTierShortLabel(chargeLevel);
  const weaponName = (id: WeaponId): string => (id === 'rail_hammer' ? '废铁磁轨锤' : '高频霓虹刃');

  const canOpenKeybinds = Boolean(callbacks.onOpenKeybinds || controlSettings);
  const canOpenCodex = Boolean(callbacks.onOpenCodex);
  const cheatOn = Boolean(state.cheatModeEnabled);
  const pauseKey = getKeyLabel(controlSettings, 'pause', 'ESC');
  const pauseBindCodes = controlSettings ? controlSettings.getKeyBindings().pause : (['Escape', null] as const);

  const triggerResume = (): void => {
    if (actionTaken) return;
    actionTaken = true;
    clearHubArm();
    host.emitClick(1.05);
    callbacks.onResume();
  };

  const triggerRestart = (): void => {
    if (actionTaken) return;
    actionTaken = true;
    clearHubArm();
    host.emitClick(0.95);
    callbacks.onRestartRun();
  };

  const triggerOpenKeybinds = (): void => {
    if (actionTaken) return;
    clearHubArm();
    host.emitClick(1.08);
    if (callbacks.onOpenKeybinds) {
      actionTaken = true;
      callbacks.onOpenKeybinds();
    } else if (controlSettings) {
      host.showKeybindSettings(controlSettings, () => {
        host.showPauseMenu(audio, state, callbacks, controlSettings);
      });
    }
  };

  const triggerOpenCodex = (): void => {
    if (actionTaken || !callbacks.onOpenCodex) return;
    actionTaken = true;
    clearHubArm();
    host.emitClick(1.08);
    callbacks.onOpenCodex();
  };

  const triggerToggleCheat = (desiredEnabled: boolean): void => {
    if (actionTaken || !callbacks.onRequestToggleCheatMode) return;
    actionTaken = true;
    clearHubArm();
    callbacks.onRequestToggleCheatMode(desiredEnabled);
  };

  const switchTab = (next: PauseTabId): void => {
    if (next === activeTab) return;
    activeTab = next;
    focusRow = 0;
    focusCol = 0;
    clearHubArm();
    host.emitClick(1.04);
    renderPause();
  };

  const stepTab = (delta: -1 | 1): void => {
    const idx = TAB_ORDER.indexOf(activeTab);
    switchTab(TAB_ORDER[(idx + delta + TAB_ORDER.length) % TAB_ORDER.length]);
  };

  const renderBuildBody = (): string => {
    const shards = Math.max(0, Math.floor(state.shards ?? 0));
    const flaskCur = Math.max(0, Math.floor(state.flaskCharges ?? 3));
    const flaskMax = Math.max(1, Math.floor(state.flaskMaxCharges ?? 3));
    const synergies = state.activeSynergies ?? [];
    const mods = state.activeWeaponMods ?? [];
    const relics = state.ownedRelics ?? [];
    const stats = state.buildStats;
    const totalDmgText = stats ? `×${stats.totalDamageMult.toFixed(2)}` : '×1.00';
    const critRatePct = stats ? Math.round(stats.critChance * 100) : 8;
    const critDmgPct = stats ? Math.round(stats.critDamageMult * 100) : 150;

    const badgesHtml =
      synergies.length > 0 || mods.length > 0
        ? `
          <div class="nr-resonance-chips">
            ${synergies
              .map(
                (syn) => `
                  <span class="nr-synergy-badge" title="${escapeHtml(syn.description)}">
                    ★ ${escapeHtml(syn.name)} · ${escapeHtml(syn.shortEffect)}
                  </span>
                `,
              )
              .join('')}
            ${mods
              .map(
                (mod) => `
                  <span class="nr-mod-badge" style="--mod-accent:${escapeHtml(mod.accentColor)}" title="${escapeHtml(mod.description)}">
                    ⚒ ${escapeHtml(mod.name)} · ${escapeHtml(mod.shortEffect)}
                  </span>
                `,
              )
              .join('')}
          </div>
        `
        : '<div class="nr-empty-state">尚未激活双芯共鸣或武器重铸词条</div>';

    const relicsHtml =
      relics.length > 0
        ? `
          <div class="nr-build-relic-grid">
            ${relics
              .map(({ relic, stacks }) => {
                const accent =
                  relic.rarity === 'epic'
                    ? '#ffd859'
                    : relic.rarity === 'rare'
                      ? '#00f0ff'
                      : '#8b9bb4';
                return `
                  <div class="nr-build-relic-row" style="--relic-accent:${accent}" title="${escapeHtml(relic.description)}">
                    <span class="nr-form-meta">
                      <span class="nr-form-title">${escapeHtml(relic.name)}${stacks > 1 ? ` ×${stacks}` : ''}</span>
                      <span class="nr-form-desc">${escapeHtml(relic.shortEffect)}</span>
                    </span>
                  </div>
                `;
              })
              .join('')}
          </div>
        `
        : '<div class="nr-empty-state">本局尚未装配核心芯片</div>';

    return `
      <div class="nr-settings-stack">
        <div class="nr-build-metrics">
          <div class="nr-build-metric">
            <span class="nr-build-metric-label">当前章节与热力</span>
            <span class="nr-build-metric-val">${escapeHtml(getActRoman(act))} · ${escapeHtml(biomeDef.name)}${heatLevel > 0 ? ` · HEAT ${heatLevel}` : ''}</span>
          </div>
          <div class="nr-build-metric">
            <span class="nr-build-metric-label">加密碎片${cheatOn ? '（作弊零结算）' : ''}</span>
            <span class="nr-build-metric-val" style="color:#ffd859">◆ ${shards}</span>
          </div>
          <div class="nr-build-metric">
            <span class="nr-build-metric-label">纳米血瓶</span>
            <span class="nr-build-metric-val">${flaskCur} / ${flaskMax} 格</span>
          </div>
          <div class="nr-build-metric">
            <span class="nr-build-metric-label">蓄力奥义阶位</span>
            <span class="nr-build-metric-val" style="color:${escapeHtml(chargeCfg.accentColor)}">Lv.${chargeLevel} · ${escapeHtml(chargeShort)}</span>
          </div>
          <div class="nr-build-metric">
            <span class="nr-build-metric-label">总增伤倍率（含软上限）</span>
            <span class="nr-build-metric-val" style="color:#00f0ff">${totalDmgText}</span>
          </div>
          <div class="nr-build-metric">
            <span class="nr-build-metric-label">暴击率 / 暴击伤害</span>
            <span class="nr-build-metric-val" style="color:#ff2a85">${critRatePct}% / ${critDmgPct}%</span>
          </div>
        </div>

        <div class="nr-settings-card">
          <div class="nr-settings-card-head">
            <span class="nr-settings-card-title">双芯共鸣与武器锻造</span>
            <span class="nr-tabs-hint">${escapeHtml(heatDef.name)}</span>
          </div>
          ${badgesHtml}
        </div>

        <div class="nr-settings-card">
          <div class="nr-settings-card-head">
            <span class="nr-settings-card-title">已收集核心芯片</span>
            <span class="nr-tabs-hint">共 ${Math.max(0, Math.floor(state.relicCount))} 层（${relics.length} 种）</span>
          </div>
          ${relicsHtml}
        </div>
      </div>
    `;
  };

  const renderManualBody = (): string => {
    const touchOnly = host.isTouchOnlyMode();
    const downKey = getKeyLabel(controlSettings, 'move_down', 'S');
    const upKey = getKeyLabel(controlSettings, 'move_up', 'W');
    const jumpKey = getKeyLabel(controlSettings, 'jump', 'SPACE');
    const jumpGp = getGpLabel(controlSettings, 'jump', 'A');
    const atkKey = getKeyLabel(controlSettings, 'attack', 'J');
    const atkGp = getGpLabel(controlSettings, 'attack', 'X');
    const dashKey = getKeyLabel(controlSettings, 'dash', 'K');
    const dashGp = getGpLabel(controlSettings, 'dash', 'RT');
    const swapKey = getKeyLabel(controlSettings, 'swap_weapon', 'Q');
    const swapGp = getGpLabel(controlSettings, 'swap_weapon', 'Y');
    const flaskKey = getKeyLabel(controlSettings, 'use_flask', 'R');
    const flaskGp = getGpLabel(controlSettings, 'use_flask', 'LB');
    const interactKey = getKeyLabel(controlSettings, 'interact', 'E');
    const interactGp = getGpLabel(controlSettings, 'interact', 'B');

    const rows: Array<{ keys: string; name: string; desc: string }> = touchOnly
      ? [
          {
            keys: '<span class="nr-touch-tag">点按 [攻击]</span>',
            name: '五段连斩 · 破盾重锤',
            desc: '霓虹刃连续点按打出五段连斩并触发弹反；磁轨锤可击碎正面防爆盾与裂墙。',
          },
          {
            keys: '<span class="nr-touch-tag">长按 [攻击]</span>',
            name: `自由蓄力奥义（Lv.${chargeLevel}）`,
            desc: '左摇杆移动中长按攻击自由蓄力，松手释放半月断空斩或空中旋风陨石砸地。',
          },
          {
            keys: '<span class="nr-touch-tag">[冲刺] → [攻击]</span>',
            name: '八向冲刺瞬斩',
            desc: '左摇杆推向任意八向按冲刺并衔接攻击挥出瞬斩；下/斜下瞬斩命中敌机或子弹可高弹跳。',
          },
          {
            keys: '<span class="nr-touch-tag">摇杆上/下 + [攻击]</span>',
            name: '上下劈斩与弹反',
            desc: '摇杆推上接攻击拦截空敌，空中推下接攻击实现下劈弹跳并精准弹回敌弹。',
          },
          {
            keys: '<span class="nr-touch-tag">[切·锤 / 切·刃]</span>',
            name: '切武变形斩',
            desc: '攻击判定后段/收招瞬间点击切武触发变形斩（锤切刃 CD 1.2s，刃切锤 CD 2.5s）。',
          },
          {
            keys: '<span class="nr-touch-tag">[血瓶] · [跳跃] · 下拉下穿</span>',
            name: '纳米血瓶 · 身法 · 交互',
            desc: '血瓶瞬回 40% 生命（满血不耗）；摇杆拉至底部“下穿”区穿落单向平台，贴墙可蹬墙跳。',
          },
        ]
      : [
          {
            keys: `<span class="nr-key">${escapeHtml(atkKey)} / ${escapeHtml(atkGp)}</span>`,
            name: '五段连斩 · 破盾重锤',
            desc: '霓虹刃连续轻击打出五段连斩并触发弹反；磁轨锤可击碎正面防爆盾与裂墙。',
          },
          {
            keys: `长按 <span class="nr-key">${escapeHtml(atkKey)} / ${escapeHtml(atkGp)}</span>`,
            name: `自由蓄力奥义（Lv.${chargeLevel}）`,
            desc: '移动中自由蓄力松开释放半月断空斩或磁轨震荡；空中蓄满锤击触发旋风陨石砸地。',
          },
          {
            keys: `<span class="nr-key">${escapeHtml(dashKey)} / ${escapeHtml(dashGp)}</span> → <span class="nr-key">${escapeHtml(atkKey)}</span>`,
            name: '八向冲刺瞬斩',
            desc: '任意八向相位冲刺中衔接攻击挥出瞬斩；下/斜下冲刺斩命中敌机或弹反敌弹可高弹跳。',
          },
          {
            keys: `<span class="nr-key">${escapeHtml(upKey)} / ${escapeHtml(downKey)}</span> + <span class="nr-key">${escapeHtml(atkKey)}</span>`,
            name: '上下劈斩与弹反',
            desc: '上劈拦截空中单位，空中下劈命中敌机或敌弹实现弹跳浮空并精准弹回子弹。',
          },
          {
            keys: `<span class="nr-key">${escapeHtml(swapKey)} / ${escapeHtml(swapGp)}</span>`,
            name: '切武变形斩',
            desc: '攻击判定后段/收招瞬间切换武器可触发变形斩（锤切刃 CD 1.2s，刃切锤 CD 2.5s）。',
          },
          {
            keys: `<span class="nr-key">${escapeHtml(flaskKey)} / ${escapeHtml(flaskGp)}</span> · <span class="nr-key">${escapeHtml(jumpKey)}/${escapeHtml(jumpGp)}</span> · <span class="nr-key">${escapeHtml(interactKey)}/${escapeHtml(interactGp)}</span>`,
            name: '纳米血瓶 · 身法 · 交互',
            desc: `血瓶瞬回 40% 生命（满血不耗）；单向平台按 ${escapeHtml(downKey)} 下穿，贴墙可二段蹬墙跳。`,
          },
        ];

    return `
      <div class="nr-manual-grid">
        ${rows
          .map(
            (r) => `
              <div class="nr-manual-item">
                <div class="nr-manual-top">
                  <span class="nr-manual-name">${r.name}</span>
                  <span class="nr-manual-keys">${r.keys}</span>
                </div>
                <div class="nr-manual-desc">${r.desc}</div>
              </div>
            `,
          )
          .join('')}
      </div>
    `;
  };

  const renderPause = (): void => {
    const touchOnly = host.isTouchOnlyMode();
    const bodyHtml =
      activeTab === 'settings'
        ? renderSystemSettingsHtml({
            audio,
            controlSettings,
            canOpenKeybinds,
            canOpenCodex,
            cheatModeEnabled: cheatOn,
            inDungeonRun: state.inDungeonRun,
            touchOnly,
            hasCheatToggle: Boolean(callbacks.onRequestToggleCheatMode),
          })
        : activeTab === 'build'
          ? renderBuildBody()
          : renderManualBody();

    const hubBtnText = hubConfirmArmed ? '确认放弃本局？(再次点击)' : '放弃并返回休眠舱';
    const hubBtnClass = hubConfirmArmed ? 'nr-btn nr-btn--danger-armed' : 'nr-btn nr-btn--danger-subtle';

    host.activate(`
      <div class="nr-backdrop">
        <div class="nr-panel nr-panel--pause">
          <div class="nr-header">
            <div>
              <div class="nr-kicker">TACTICAL PAUSE // 神经同步挂起</div>
              <div class="nr-title">系统暂停${cheatOn ? ' <span class="nr-cheat-inline-tag">[作弊·锁血]</span>' : ''}</div>
            </div>
            <div class="nr-pause-summary">
              <span><strong>${escapeHtml(getActRoman(act))} · ${escapeHtml(biomeDef.name)}</strong></span>
              <span class="nr-pause-summary-sep">|</span>
              <span>${escapeHtml(state.roomName || '未知区域')}</span>
              <span class="nr-pause-summary-sep">|</span>
              <span>${escapeHtml(weaponName(state.activeWeapon))}</span>
            </div>
          </div>

          <div class="nr-tabs-bar">
            <div class="nr-tabs-group" role="tablist">
              <button type="button" class="nr-tab ${activeTab === 'settings' ? 'nr-tab--active' : ''}" data-pause-tab="settings" role="tab">系统设置</button>
              <button type="button" class="nr-tab ${activeTab === 'build' ? 'nr-tab--active' : ''}" data-pause-tab="build" role="tab">当前构筑</button>
              <button type="button" class="nr-tab ${activeTab === 'manual' ? 'nr-tab--active' : ''}" data-pause-tab="manual" role="tab">出招指南</button>
            </div>
            <span class="nr-tabs-hint nr-pc-hint">Q / E · LB / RB 切换页签</span>
          </div>

          ${bodyHtml}

          <div class="nr-pause-footer">
            <div class="nr-pause-actions-secondary">
              <button type="button" class="nr-btn nr-btn--ghost" data-action="pause-restart">重新开始本局</button>
              <button type="button" class="${hubBtnClass}" data-action="pause-hub">${hubBtnText}</button>
            </div>
            <button type="button" class="nr-btn nr-btn--primary-pulse" data-action="pause-resume">
              <span>继续战斗</span>
              <span class="nr-key nr-pc-hint" style="border-color:#05070c;color:#05070c;background:rgba(5,7,12,0.14)">${escapeHtml(pauseKey)}</span>
            </button>
          </div>
        </div>
      </div>
    `);

    bindPauseInteractions();
  };

  const bindPauseInteractions = (): void => {
    host.container.querySelectorAll<HTMLButtonElement>('[data-pause-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = (btn.dataset.pauseTab ?? 'settings') as PauseTabId;
        switchTab(next);
      });
    });

    const resumeBtn = host.container.querySelector<HTMLButtonElement>('[data-action="pause-resume"]');
    const restartBtn = host.container.querySelector<HTMLButtonElement>('[data-action="pause-restart"]');
    const hubBtn = host.container.querySelector<HTMLButtonElement>('[data-action="pause-hub"]');

    const navRows: SettingsNavRowItem[][] =
      activeTab === 'settings'
        ? bindSystemSettings({
            host,
            audio,
            controlSettings,
            canOpenKeybinds,
            canOpenCodex,
            cheatModeEnabled: cheatOn,
            hasCheatToggle: Boolean(callbacks.onRequestToggleCheatMode),
            onOpenKeybinds: triggerOpenKeybinds,
            onOpenCodex: triggerOpenCodex,
            onRequestToggleCheatMode: triggerToggleCheat,
          })
        : [];

    const handleHubClick = (): void => {
      if (actionTaken) return;
      if (!state.inDungeonRun || hubConfirmArmed) {
        actionTaken = true;
        clearHubArm();
        host.emitClick(0.85);
        callbacks.onReturnHub();
        return;
      }
      hubConfirmArmed = true;
      host.emitClick(0.75);
      if (hubBtn) {
        hubBtn.textContent = '确认放弃本局？(再次点击)';
        hubBtn.className = 'nr-btn nr-btn--danger-armed';
      }
      hubArmTimer = window.setTimeout(() => {
        hubConfirmArmed = false;
        hubArmTimer = null;
        if (hubBtn && host.visible) {
          hubBtn.textContent = '放弃并返回休眠舱';
          hubBtn.className = 'nr-btn nr-btn--danger-subtle';
        }
      }, 3500);
    };

    resumeBtn?.addEventListener('click', triggerResume);
    restartBtn?.addEventListener('click', triggerRestart);
    hubBtn?.addEventListener('click', handleHubClick);

    const footerRowIdx = navRows.length;
    navRows.push([
      { el: restartBtn, onConfirm: triggerRestart },
      { el: hubBtn, onConfirm: handleHubClick },
      { el: resumeBtn, onConfirm: triggerResume },
    ]);
    if (!gamepadFocusActive) {
      focusRow = footerRowIdx;
      focusCol = 2;
    }

    const applyFocus = (playSound: boolean): void => {
      for (const row of navRows) {
        for (const item of row) item.el?.classList.remove('gamepad-focus');
      }
      focusRow = Math.max(0, Math.min(focusRow, navRows.length - 1));
      const row = navRows[focusRow];
      if (!row || row.length === 0) return;
      focusCol = Math.max(0, Math.min(focusCol, row.length - 1));
      const target = row[focusCol];
      if (gamepadFocusActive && target.el) {
        target.el.classList.add('gamepad-focus');
        target.el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
      if (playSound) host.emitNav(focusRow * 4 + focusCol);
    };
    applyFocus(false);

    host.setKeyHandler((e) => {
      const isPauseKey =
        e.code === 'Escape' ||
        e.code === pauseBindCodes[0] ||
        (pauseBindCodes[1] !== null && e.code === pauseBindCodes[1]);
      if (isPauseKey) {
        e.preventDefault();
        e.stopPropagation();
        if (performance.now() - openedAt < PAUSE_ESC_GUARD_MS) return;
        triggerResume();
      } else if (e.code === 'KeyQ') {
        e.preventDefault();
        e.stopPropagation();
        stepTab(-1);
      } else if (e.code === 'KeyE') {
        e.preventDefault();
        e.stopPropagation();
        stepTab(1);
      } else if (e.code === 'Enter') {
        const active = document.activeElement;
        if (
          active instanceof HTMLElement &&
          host.container.contains(active) &&
          active.tagName === 'BUTTON' &&
          active.dataset.action !== 'pause-resume'
        ) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        if (performance.now() - openedAt < PAUSE_ESC_GUARD_MS) return;
        triggerResume();
      }
    });

    host.setNavHandler((nav) => {
      if (nav.cancel || nav.pause) {
        if (performance.now() - openedAt < PAUSE_ESC_GUARD_MS) return;
        triggerResume();
        return;
      }
      if (nav.tabPrev) {
        gamepadFocusActive = true;
        stepTab(-1);
        return;
      }
      if (nav.tabNext) {
        gamepadFocusActive = true;
        stepTab(1);
        return;
      }
      if (!gamepadFocusActive && (nav.up || nav.down || nav.left || nav.right)) {
        gamepadFocusActive = true;
      }
      const row = navRows[focusRow];
      const item = row?.[focusCol];
      if (nav.up) {
        focusRow = (focusRow - 1 + navRows.length) % navRows.length;
        focusCol = Math.min(focusCol, navRows[focusRow].length - 1);
        applyFocus(true);
      } else if (nav.down) {
        focusRow = (focusRow + 1) % navRows.length;
        focusCol = Math.min(focusCol, navRows[focusRow].length - 1);
        applyFocus(true);
      } else if (nav.left) {
        if (row && row.length > 1) {
          focusCol = (focusCol - 1 + row.length) % row.length;
          applyFocus(true);
        } else if (item?.onLeft) {
          item.onLeft();
          applyFocus(false);
        }
      } else if (nav.right) {
        if (row && row.length > 1) {
          focusCol = (focusCol + 1) % row.length;
          applyFocus(true);
        } else if (item?.onRight) {
          item.onRight();
          applyFocus(false);
        }
      } else if (nav.confirm) {
        if (performance.now() - openedAt < PAUSE_ESC_GUARD_MS) return;
        if (!gamepadFocusActive) {
          gamepadFocusActive = true;
          applyFocus(false);
        }
        item?.onConfirm?.();
      }
    });
  };

  if (controlSettings) {
    const unsubGp = host.bus.on('input:gamepad_status', () => {
      if (host.visible && activeTab === 'settings') {
        const el = host.container.querySelector<HTMLElement>('[data-gp-status]');
        if (el) {
          el.textContent = controlSettings.isGamepadConnected()
            ? `手柄已连接 · ${formatGamepadLabel(controlSettings.getGamepadName())}`
            : host.isTouchOnlyMode()
              ? '移动端触屏模式 · 支持手柄即插即用'
              : '键盘鼠标 · 手柄即插即用';
        }
      }
    });
    host.overlayCleanups.push(unsubGp);
  }

  renderPause();
}
