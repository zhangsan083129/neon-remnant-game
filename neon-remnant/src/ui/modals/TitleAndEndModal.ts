import {
  ACT_TO_BIOME,
  BIOME_DEFS,
  CHARGE_LEVEL_CONFIG,
  OVERCLOCK_HEAT_DEFS,
} from '../../core/Config';
import type {
  ActNumber,
  ChargeEvolutionLevel,
  OverclockHeatLevel,
  RunSummary,
} from '../../types/game';
import {
  MODAL_CONFIRM_GUARD_MS,
  escapeHtml,
  formatDuration,
  getActRoman,
  getGpLabel,
  getKeyLabel,
  getMoveSummary,
  type OverlayHost,
  type TitleOverlayOptions,
} from './modalHelpers';

export { showPauseMenu } from './PauseModal';

export function showTitle(
  host: OverlayHost,
  hasSave: boolean,
  onStart: () => void,
  opts?: TitleOverlayOptions,
): void {
  host.clearOverlayCleanups();
  const openedAt = performance.now();
  const controls = opts?.controls;
  const canOpenSettings = Boolean(opts?.onOpenSettings);
  const canOpenKeybinds = Boolean(opts?.onOpenKeybinds || controls);
  const canOpenCodex = Boolean(opts?.onOpenCodex);

  let focusedIdx = 0;

  const renderTitle = (): void => {
    const touchOnly = host.isTouchOnlyMode();
    const startLabel = hasSave ? '接入休眠舱 // 开始出击' : '启动机体 // 开始出击';
    const bestActText = opts?.bestAct ? ` · 最高进度 ${getActRoman(opts.bestAct)}` : '';
    const heatLevel = opts?.heatLevel ?? 0;
    const heatText = heatLevel > 0 ? ` · 超频 HEAT ${heatLevel}` : '';
    const cheatBadge = opts?.cheatModeEnabled
      ? '<span class="nr-cheat-inline-tag" style="margin-left:6px;">[作弊·锁血已开启]</span>'
      : '';
    const saveBadge = hasSave
      ? `<div class="nr-save-pill">● 检测到本地神经存档（永久强化与图鉴已同步${escapeHtml(bestActText + heatText)}）${cheatBadge}</div>`
      : opts?.cheatModeEnabled
        ? `<div class="nr-save-pill" style="border-color:rgba(255,174,0,0.6);color:#ffd859;">● 作弊模式已开启（全构筑 + 1 HP 锁血 · 本局不结算局外碎片）</div>`
        : '';

    const moveKey = getMoveSummary(controls);
    const downKey = getKeyLabel(controls, 'move_down', 'S');
    const upKey = getKeyLabel(controls, 'move_up', 'W');
    const jumpKey = getKeyLabel(controls, 'jump', 'SPACE');
    const jumpGp = getGpLabel(controls, 'jump', 'A');
    const atkKey = getKeyLabel(controls, 'attack', 'J');
    const atkGp = getGpLabel(controls, 'attack', 'X');
    const dashKey = getKeyLabel(controls, 'dash', 'K');
    const dashGp = getGpLabel(controls, 'dash', 'RT');
    const swapKey = getKeyLabel(controls, 'swap_weapon', 'Q');
    const swapGp = getGpLabel(controls, 'swap_weapon', 'Y');
    const flaskKey = getKeyLabel(controls, 'use_flask', 'R');
    const flaskGp = getGpLabel(controls, 'use_flask', 'LB');
    const interactKey = getKeyLabel(controls, 'interact', 'E');
    const interactGp = getGpLabel(controls, 'interact', 'B');
    const pauseKey = getKeyLabel(controls, 'pause', 'ESC');

    const settingsBtnHtml = canOpenSettings
      ? `<button type="button" class="nr-btn nr-btn--ghost" data-title-btn="settings">系统设置 // SETTINGS</button>`
      : '';
    const keybindsBtnHtml =
      canOpenKeybinds && !touchOnly
        ? `<button type="button" class="nr-btn nr-btn--ghost" data-title-btn="keybinds">键位设置 // CONTROLS</button>`
        : '';
    const codexBtnHtml = canOpenCodex
      ? `<button type="button" class="nr-btn nr-btn--ghost" data-title-btn="codex">全息图鉴 // CODEX</button>`
      : '';

    const controlsGuideHtml = touchOnly
      ? `
          <div class="nr-controls-grid nr-controls-grid--touch">
            <div class="nr-control-chip"><span class="nr-touch-tag">左摇杆</span> 8向移动 · 拉底单向平台下穿</div>
            <div class="nr-control-chip"><span class="nr-touch-tag">右下键簇</span> 攻击/长按蓄力 · 跳跃 · 冲刺 · 切武 · 血瓶</div>
            <div class="nr-control-chip"><span class="nr-touch-tag">顶栏暂停</span> 随时调节音量、触控按键尺寸与作弊模式</div>
          </div>
        `
      : `
          <div class="nr-controls-grid">
            <div class="nr-control-chip"><span class="nr-key">${escapeHtml(moveKey)} / 摇杆</span> 移动 · <span class="nr-key">${escapeHtml(downKey)}</span> 单键下穿</div>
            <div class="nr-control-chip"><span class="nr-key">${escapeHtml(jumpKey)} / ${escapeHtml(jumpGp)}</span> 跳跃 / 二段跳 / 蹬墙跳</div>
            <div class="nr-control-chip"><span class="nr-key">${escapeHtml(atkKey)} / ${escapeHtml(atkGp)}</span> 五段连斩 · 长按自由蓄力</div>
            <div class="nr-control-chip"><span class="nr-key">${escapeHtml(dashKey)} / ${escapeHtml(dashGp)}</span> 八向冲刺斩 · <span class="nr-key">${escapeHtml(upKey)}/${escapeHtml(downKey)}+${escapeHtml(atkKey)}</span> 上下劈</div>
            <div class="nr-control-chip"><span class="nr-key" style="border-color:#10f58a;color:#10f58a">${escapeHtml(flaskKey)} / ${escapeHtml(flaskGp)}</span> 纳米血瓶 · <span class="nr-key">${escapeHtml(swapKey)} / ${escapeHtml(swapGp)}</span> 切武变形斩</div>
            <div class="nr-control-chip"><span class="nr-key">${escapeHtml(interactKey)} / ${escapeHtml(interactGp)}</span> 交互 · <span class="nr-key">${escapeHtml(pauseKey)} / START</span> 暂停</div>
          </div>
        `;

    host.activate(`
      <div class="nr-backdrop">
        <div class="nr-panel nr-title-hero">
          <div class="nr-kicker">NEON REMNANT v1.0 // CYBER-SAMURAI ACTION ROGUELITE</div>
          <div class="nr-logo">NEON REMNANT</div>
          <div class="nr-logo-cn">霓 虹 残 响</div>
          <p class="nr-tagline">
            纵贯三章赛博废土——锈蚀中继区、生化精炼厂与天穹神经主脑塔。
            自由蓄力奥义、八向冲刺瞬斩、精准刀刃弹反与双武器变形连携，直面失控机械主脑。
          </p>
          ${saveBadge}
          <div class="nr-title-actions">
            <button type="button" class="nr-btn nr-btn--primary-pulse" data-title-btn="start">
              <span>${escapeHtml(startLabel)}</span>
              <span class="nr-key nr-pc-hint" style="border-color:#05070c;color:#05070c;background:rgba(5,7,12,0.12)">ENTER / A</span>
            </button>
            ${settingsBtnHtml}
            ${keybindsBtnHtml}
            ${codexBtnHtml}
          </div>
          ${controlsGuideHtml}
        </div>
      </div>
    `);

    const btnEls = Array.from(
      host.container.querySelectorAll<HTMLButtonElement>('[data-title-btn]'),
    );
    if (btnEls.length > 0) {
      focusedIdx = Math.max(0, Math.min(focusedIdx, btnEls.length - 1));
    }

    const syncFocus = (): void => {
      for (let i = 0; i < btnEls.length; i += 1) {
        btnEls[i].classList.toggle('gamepad-focus', i === focusedIdx);
      }
    };

    let actionFired = false;
    const activateByKind = (kind: string): void => {
      if (actionFired) return;
      if (kind === 'start') {
        actionFired = true;
        host.emitClick(1.15);
        onStart();
      } else if (kind === 'settings' && opts?.onOpenSettings) {
        actionFired = true;
        host.emitClick(1.06);
        opts.onOpenSettings();
      } else if (kind === 'keybinds') {
        host.emitClick(1.06);
        if (opts?.onOpenKeybinds) {
          actionFired = true;
          opts.onOpenKeybinds();
        } else if (controls) {
          host.showKeybindSettings(controls, () => {
            host.showTitle(hasSave, onStart, opts);
          });
        }
      } else if (kind === 'codex' && opts?.onOpenCodex) {
        actionFired = true;
        host.emitClick(1.06);
        opts.onOpenCodex();
      }
    };

    btnEls.forEach((btn, idx) => {
      const kind = btn.dataset.titleBtn ?? 'start';
      btn.addEventListener('mouseenter', () => {
        focusedIdx = idx;
        syncFocus();
      });
      btn.addEventListener('click', () => activateByKind(kind));
    });

    host.setKeyHandler((e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        if (btnEls.length > 1) {
          e.preventDefault();
          e.stopPropagation();
          focusedIdx = (focusedIdx - 1 + btnEls.length) % btnEls.length;
          syncFocus();
          host.emitNav(focusedIdx);
        }
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        if (btnEls.length > 1) {
          e.preventDefault();
          e.stopPropagation();
          focusedIdx = (focusedIdx + 1) % btnEls.length;
          syncFocus();
          host.emitNav(focusedIdx);
        }
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        const targetKind = btnEls[focusedIdx]?.dataset.titleBtn ?? 'start';
        activateByKind(targetKind);
      }
    });

    host.setNavHandler((nav) => {
      if (nav.left || nav.up) {
        if (btnEls.length > 1) {
          focusedIdx = (focusedIdx - 1 + btnEls.length) % btnEls.length;
          host.emitNav(focusedIdx);
        }
        syncFocus();
      } else if (nav.right || nav.down) {
        if (btnEls.length > 1) {
          focusedIdx = (focusedIdx + 1) % btnEls.length;
          host.emitNav(focusedIdx);
        }
        syncFocus();
      } else if (nav.confirm) {
        if (performance.now() - openedAt < MODAL_CONFIRM_GUARD_MS) return;
        const targetKind = btnEls[focusedIdx]?.dataset.titleBtn ?? 'start';
        activateByKind(targetKind);
      }
    });
  };

  if (controls) {
    const unsubBinds = controls.onBindingsChanged(() => {
      if (host.visible) renderTitle();
    });
    host.overlayCleanups.push(unsubBinds);
  }
  const unsubDevice = host.bus.on('input:device_change', () => {
    if (host.visible) renderTitle();
  });
  host.overlayCleanups.push(unsubDevice);

  renderTitle();
}

export function showRunEnd(
  host: OverlayHost,
  summary: RunSummary,
  onReturnHub: () => void,
  extra?: { chargeLevel?: ChargeEvolutionLevel },
): void {
  host.showEndScreen(summary, onReturnHub, extra);
}

export function showEndScreen(
  host: OverlayHost,
  summary: RunSummary,
  onReturnHub: () => void,
  extra?: { chargeLevel?: ChargeEvolutionLevel },
): void {
  host.clearOverlayCleanups();
  const openedAt = performance.now();
  const victory = summary.victory;
  const actReached: ActNumber = summary.actReached ?? 1;
  const biomeDef = BIOME_DEFS[ACT_TO_BIOME[actReached]];
  const bossesDefeated = summary.bossesDefeated ?? (summary.bossDefeated ? 1 : 0);
  const heatLevel: OverclockHeatLevel = summary.heatLevel ?? 0;
  const heatDef = OVERCLOCK_HEAT_DEFS[heatLevel];
  const heatMult = summary.heatShardMult ?? heatDef.shardRewardMult;
  const synergiesCount = summary.synergiesTriggered ?? 0;
  const modsCount = summary.weaponModsCount ?? 0;
  const chargeLevel: ChargeEvolutionLevel = extra?.chargeLevel ?? 1;
  const chargeCfg = CHARGE_LEVEL_CONFIG[chargeLevel];
  const cheatUsed = Boolean(summary.cheatUsed);
  const hasDualSettlement = !cheatUsed && summary.inRunShardsEarned !== undefined;
  const inRunShards = cheatUsed
    ? 0
    : Math.max(0, Math.floor(summary.inRunShardsEarned ?? summary.shardsEarned));
  const heatBonusShards = cheatUsed ? 0 : Math.max(0, Math.floor(summary.heatBonusShards ?? 0));
  const totalSettlementShards = cheatUsed
    ? 0
    : Math.max(0, Math.floor(summary.totalSettlementShards ?? summary.shardsEarned));
  const flawlessRooms = Math.max(0, Math.floor(summary.flawlessRoomsCleared ?? 0));

  const panelClass = victory ? 'nr-panel nr-panel--victory' : 'nr-panel nr-panel--danger';
  const kicker = victory
    ? actReached >= 3
      ? 'ACT III APEX CLEARED // 终极三章战役全线凯旋'
      : 'MISSION ACCOMPLISHED // 协议清除完成'
    : 'SIGNAL TERMINATED // 机体信号中断';
  const title = victory
    ? actReached >= 3
      ? '天穹凯旋：SERAPH-PRIME 零号炽天使已肃清'
      : `突破成功：${biomeDef.bossName} 已摧毁`
    : '机体损毁：意识回传休眠舱';
  const subtitle = cheatUsed
    ? '本轮远征启用了官方内置作弊模式（菜就多练）。所有局外加密碎片收益与永久荣誉通关纪录均已隔离，不予计入存档。'
    : victory
      ? `成功通关三章赛博废土远征（${heatDef.name}）！局外结算荣誉碎片（×${heatMult.toFixed(2)}）、图鉴记录与永久强化均已同步。`
      : `止步于 ${getActRoman(actReached)} · ${biomeDef.name}。本次构筑芯片已清空，但你的结算加密碎片、图鉴收录与永久强化均已安全保留。`;
  const titleColor = victory ? '#ffd859' : '#ff2a85';

  const flawlessPillHtml =
    flawlessRooms > 0
      ? `<div class="nr-flawless-pill">★ 无伤肃清房间：${flawlessRooms} 房</div>`
      : '';

  const cheatSettlementBannerHtml = cheatUsed
    ? `
        <div class="nr-cheat-settlement-banner">
          <span class="nr-cheat-settlement-badge">作弊模式</span>
          <span>作弊模式已启用 — 本局不结算休眠舱加密碎片（入账 ◆ 0）</span>
        </div>
      `
    : '';

  const dualSettlementHtml = cheatUsed
    ? cheatSettlementBannerHtml
    : hasDualSettlement
    ? `
        <div class="nr-settlement-box">
          <div class="nr-pause-section-kicker" style="color:#ffd859;margin-bottom:2px;">
            SHARD SETTLEMENT // 加密碎片双明细结算
          </div>
          <div class="nr-settlement-row">
            <span>局内获取碎片</span>
            <span style="color:#e6f1ff;font-weight:700;">◆ ${inRunShards}</span>
          </div>
          <div class="nr-settlement-row">
            <span>超频难度荣誉加成（HEAT ${heatLevel} ×${heatMult.toFixed(2)}）</span>
            <span style="color:${heatBonusShards > 0 ? escapeHtml(heatDef.accentColor) : '#7f8fa6'};font-weight:800;">
              +${heatBonusShards}
            </span>
          </div>
          <div class="nr-settlement-row nr-settlement-row--total">
            <span>总计入账休眠舱碎片</span>
            <span>◆ ${totalSettlementShards}</span>
          </div>
        </div>
      `
    : '';

  host.activate(`
    <div class="nr-backdrop">
      <div class="${panelClass}">
        <div class="nr-header">
          <div>
            <div class="nr-kicker" style="color:${titleColor}">${escapeHtml(kicker)}</div>
            <div class="nr-title" style="color:${titleColor}">${escapeHtml(title)}</div>
            <div class="nr-subtitle">${escapeHtml(subtitle)}</div>
          </div>
          <div style="display:flex;flex-direction:column;align-items:flex-end;gap:5px;">
            <div class="nr-shards-pill" style="border-color:${escapeHtml(heatDef.accentColor)};color:${escapeHtml(heatDef.accentColor)}">
              HEAT ${heatLevel} · 结算 ×${heatMult.toFixed(2)}
            </div>
            ${flawlessPillHtml}
          </div>
        </div>

        <div class="nr-stats-grid">
          <div class="nr-stat-box">
            <div class="nr-stat-label">抵达章节</div>
            <div class="nr-stat-value" style="color:${escapeHtml(biomeDef.accentColor)}">
              ${escapeHtml(getActRoman(actReached))} · ${escapeHtml(biomeDef.name)}
            </div>
          </div>
          <div class="nr-stat-box">
            <div class="nr-stat-label">击败首领</div>
            <div class="nr-stat-value" style="color:${bossesDefeated >= 3 ? '#ffd859' : bossesDefeated > 0 ? '#b8ff00' : '#7f8fa6'}">
              ${bossesDefeated} / 3
            </div>
          </div>
          <div class="nr-stat-box">
            <div class="nr-stat-label">${hasDualSettlement ? '总计入账休眠舱碎片' : '获得加密碎片'}</div>
            <div class="nr-stat-value" style="color:#ffae00">◆ ${totalSettlementShards}</div>
          </div>
          <div class="nr-stat-box">
            <div class="nr-stat-label">探索房间 / 消灭敌机</div>
            <div class="nr-stat-value">
              ${summary.roomsExplored} 房 / ${summary.enemiesKilled} 敌
              ${flawlessRooms > 0 ? `<div style="font-size:10.5px;color:#ffd859;margin-top:2px;">★ 无伤肃清房间：${flawlessRooms}</div>` : ''}
            </div>
          </div>
          <div class="nr-stat-box">
            <div class="nr-stat-label">芯片 / 共鸣 / 重铸 / 奥义</div>
            <div class="nr-stat-value" style="color:#00f0ff">
              ${summary.relicsCollected} 芯 · <span style="color:#ffd859">${synergiesCount} 共鸣</span> · ${modsCount} 锻 · <span style="color:${escapeHtml(chargeCfg.accentColor)}">奥义 Lv.${chargeLevel}</span>
            </div>
          </div>
          <div class="nr-stat-box">
            <div class="nr-stat-label">远征时长</div>
            <div class="nr-stat-value">${formatDuration(summary.durationSec)}</div>
          </div>
        </div>

        ${dualSettlementHtml}

        <div class="nr-footer-bar">
          <span class="nr-hint">在休眠舱强化终端中使用碎片提升 6 项永久属性，或查阅全息图鉴准备下一次突袭</span>
          <button type="button" class="nr-btn nr-btn--primary-pulse" data-action="return-hub">
            <span>返回休眠舱</span>
            <span class="nr-key nr-pc-hint" style="border-color:#05070c;color:#05070c;background:rgba(5,7,12,0.12)">ENTER / A</span>
          </button>
        </div>
      </div>
    </div>
  `);

  let returned = false;
  const triggerReturn = (): void => {
    if (returned) return;
    returned = true;
    host.emitClick(1.1);
    onReturnHub();
  };

  const btn = host.container.querySelector<HTMLButtonElement>(
    '[data-action="return-hub"]',
  );
  btn?.addEventListener('click', triggerReturn);

  host.setKeyHandler((e) => {
    if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      e.stopPropagation();
      triggerReturn();
    }
  });

  host.setNavHandler((nav) => {
    if (nav.up || nav.down || nav.left || nav.right) {
      btn?.classList.add('gamepad-focus');
    }
    if (nav.confirm) {
      if (performance.now() - openedAt < MODAL_CONFIRM_GUARD_MS) return;
      triggerReturn();
    }
  });
}
