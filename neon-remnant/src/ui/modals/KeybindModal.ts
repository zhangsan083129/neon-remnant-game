import {
  BINDABLE_ACTION_LABELS,
  GAMEPAD_BINDABLE_ACTIONS,
  GAMEPAD_BUTTON_INDEX,
  GAMEPAD_BUTTON_LABELS,
  GAMEPAD_BUTTON_ORDER,
  mouseButtonToCode,
} from '../../core/Config';
import type {
  BindableAction,
  ControlSettingsController,
  GamepadBindableAction,
  GamepadButtonId,
} from '../../types/game';
import {
  MODAL_CONFIRM_GUARD_MS,
  escapeHtml,
  formatGamepadLabel,
  type OverlayHost,
} from './modalHelpers';

interface KeyboardActionGroup {
  title: string;
  actions: readonly BindableAction[];
}

const KEYBOARD_GROUPS: readonly KeyboardActionGroup[] = [
  {
    title: '移动与身法',
    actions: ['move_left', 'move_right', 'move_up', 'move_down', 'jump', 'dash'],
  },
  {
    title: '武器与战斗',
    actions: ['attack', 'swap_weapon', 'use_flask'],
  },
  {
    title: '交互与系统',
    actions: ['interact', 'pause'],
  },
];

const FLAT_KEYBOARD_ACTIONS: readonly BindableAction[] = KEYBOARD_GROUPS.flatMap(
  (g) => g.actions,
);

export function showKeybindSettings(
  host: OverlayHost,
  controls: ControlSettingsController,
  onClose: () => void,
): void {
  host.clearOverlayCleanups();
  const openedAt = performance.now();

  let activeTab: 'keyboard' | 'gamepad' = 'keyboard';
  let capturing:
    | { kind: 'keyboard'; action: BindableAction; slot: 0 | 1 }
    | { kind: 'gamepad'; action: GamepadBindableAction }
    | null = null;
  let feedback: { text: string; tone: 'info' | 'success' | 'warn' } = {
    text: '点击任意键位槽或 [修改] 开始录入；若与现有键位冲突将自动安全互换。',
    tone: 'info',
  };
  let focusedRow = 0;
  let focusedSlot: 0 | 1 = 0;

  let captureCleanup: (() => void) | null = null;
  let closed = false;

  const stopCapture = (): void => {
    if (captureCleanup) {
      const fn = captureCleanup;
      captureCleanup = null;
      fn();
    }
    capturing = null;
    controls.setCaptureMode(false);
  };

  host.overlayCleanups.push(() => stopCapture());

  const unsubGp = host.bus.on('input:gamepad_status', () => {
    if (!closed && activeTab === 'gamepad' && !capturing) renderModal();
  });
  host.overlayCleanups.push(unsubGp);

  const startKeyboardCapture = (action: BindableAction, slot: 0 | 1): void => {
    stopCapture();
    capturing = { kind: 'keyboard', action, slot };
    controls.setCaptureMode(true);
    const startedAt = performance.now();
    host.emitClick(1.12);

    const onKeyDownCap = (e: KeyboardEvent): void => {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      if (e.repeat) return;

      if (e.code === 'Escape') {
        stopCapture();
        feedback = { text: `已取消「${BINDABLE_ACTION_LABELS[action]}」按键录入`, tone: 'info' };
        host.emitClick(0.85);
        renderModal();
        return;
      }

      if (slot === 1 && e.code === 'Backspace') {
        const res = controls.setKeyBinding(action, 1, null);
        stopCapture();
        feedback = { text: res.message ?? `已清空「${BINDABLE_ACTION_LABELS[action]}」副按键`, tone: 'success' };
        host.emitConfirm('default');
        renderModal();
        return;
      }

      const res = controls.setKeyBinding(action, slot, e.code);
      if (!res.success) {
        feedback = { text: res.message ?? '该按键不可绑定，请按其他键或 ESC 取消', tone: 'warn' };
        host.emitClick(0.58);
        updateFeedbackDom();
        return;
      }

      stopCapture();
      feedback = { text: res.message ?? '键位已更新', tone: res.swappedAction ? 'warn' : 'success' };
      host.emitConfirm('default');
      renderModal();
    };

    const onMouseDownCap = (e: MouseEvent): void => {
      if (performance.now() - startedAt < 45) return;
      const target = e.target;
      if (target instanceof Element && target.closest('[data-capture-cancel]')) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        stopCapture();
        feedback = { text: '已取消按键录入', tone: 'info' };
        host.emitClick(0.85);
        renderModal();
        return;
      }

      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();

      const mouseCode = mouseButtonToCode(e.button);
      if (!mouseCode) {
        feedback = { text: '未识别的鼠标按键，请按左/右/中/侧键或键盘按键（ESC 取消）', tone: 'warn' };
        host.emitClick(0.58);
        updateFeedbackDom();
        return;
      }

      const res = controls.setKeyBinding(action, slot, mouseCode);
      if (!res.success) {
        feedback = { text: res.message ?? '绑定失败，请重试或按 ESC 取消', tone: 'warn' };
        host.emitClick(0.58);
        updateFeedbackDom();
        return;
      }

      stopCapture();
      feedback = { text: res.message ?? '鼠标键位已更新', tone: res.swappedAction ? 'warn' : 'success' };
      host.emitConfirm('default');
      renderModal();
    };

    const preventCap = (e: Event): void => {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
    };

    window.addEventListener('keydown', onKeyDownCap, true);
    window.addEventListener('mousedown', onMouseDownCap, true);
    window.addEventListener('contextmenu', preventCap, true);
    window.addEventListener('auxclick', preventCap, true);

    captureCleanup = () => {
      window.removeEventListener('keydown', onKeyDownCap, true);
      window.removeEventListener('mousedown', onMouseDownCap, true);
      window.removeEventListener('contextmenu', preventCap, true);
      window.removeEventListener('auxclick', preventCap, true);
    };
    renderModal();
  };

  const startGamepadCapture = (action: GamepadBindableAction): void => {
    stopCapture();
    capturing = { kind: 'gamepad', action };
    controls.setCaptureMode(true);
    host.emitClick(1.12);

    let rafId = 0;
    let active = true;

    const samplePressedButtons = (): Set<GamepadButtonId> => {
      const set = new Set<GamepadButtonId>();
      if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return set;
      let pads: (Gamepad | null)[];
      try {
        pads = Array.from(navigator.getGamepads());
      } catch {
        return set;
      }
      for (const gp of pads) {
        if (!gp || !gp.connected) continue;
        const btns = gp.buttons ?? [];
        for (const btnId of GAMEPAD_BUTTON_ORDER) {
          const b = btns[GAMEPAD_BUTTON_INDEX[btnId]];
          if (!b) continue;
          const threshold = btnId === 'LT' || btnId === 'RT' ? 0.45 : 0.5;
          if (b.pressed || b.value > threshold) set.add(btnId);
        }
        break;
      }
      return set;
    };

    let prevPressed = samplePressedButtons();

    const pollFrame = (): void => {
      if (!active || !capturing || capturing.kind !== 'gamepad') return;
      const nowPressed = samplePressedButtons();
      for (const btnId of GAMEPAD_BUTTON_ORDER) {
        if (nowPressed.has(btnId) && !prevPressed.has(btnId)) {
          const res = controls.setGamepadBinding(action, btnId);
          stopCapture();
          feedback = {
            text: res.message ?? `手柄按键已更新为 [${GAMEPAD_BUTTON_LABELS[btnId]}]`,
            tone: res.swappedAction ? 'warn' : 'success',
          };
          host.emitConfirm('default');
          renderModal();
          return;
        }
      }
      prevPressed = nowPressed;
      rafId = requestAnimationFrame(pollFrame);
    };

    const onKeyDownGpCap = (e: KeyboardEvent): void => {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      if (e.code === 'Escape') {
        stopCapture();
        feedback = { text: '已取消手柄按键录入', tone: 'info' };
        host.emitClick(0.85);
        renderModal();
      }
    };

    window.addEventListener('keydown', onKeyDownGpCap, true);
    rafId = requestAnimationFrame(pollFrame);

    captureCleanup = () => {
      active = false;
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDownGpCap, true);
    };
    renderModal();
  };

  const updateFeedbackDom = (): void => {
    const el = host.container.querySelector<HTMLElement>('[data-kb-feedback]');
    if (!el) return;
    el.className = `nr-kb-feedback ${
      capturing
        ? 'nr-kb-feedback--capturing'
        : feedback.tone === 'success'
          ? 'nr-kb-feedback--success'
          : feedback.tone === 'warn'
            ? 'nr-kb-feedback--warn'
            : ''
    }`;
    const textEl = el.querySelector<HTMLElement>('[data-kb-feedback-text]');
    if (textEl) textEl.textContent = feedback.text;
  };

  const triggerClose = (): void => {
    if (closed) return;
    closed = true;
    stopCapture();
    host.emitClick(0.95);
    onClose();
  };

  const switchTab = (next: 'keyboard' | 'gamepad'): void => {
    if (next === activeTab) return;
    stopCapture();
    activeTab = next;
    focusedRow = 0;
    focusedSlot = 0;
    host.emitClick(1.06);
    renderModal();
  };

  const renderModal = (): void => {
    if (closed) return;
    const keybinds = controls.getKeyBindings();
    const gpBinds = controls.getGamepadBindings();
    const gpConnected = controls.isGamepadConnected();
    const gpName = controls.getGamepadName();

    let feedbackText = feedback.text;
    let feedbackClass =
      feedback.tone === 'success'
        ? 'nr-kb-feedback--success'
        : feedback.tone === 'warn'
          ? 'nr-kb-feedback--warn'
          : '';

    if (capturing) {
      feedbackClass = 'nr-kb-feedback--capturing';
      const actLabel = BINDABLE_ACTION_LABELS[capturing.action];
      if (capturing.kind === 'keyboard') {
        const slotLabel = capturing.slot === 0 ? '主按键' : '副按键';
        feedbackText =
          capturing.slot === 1
            ? `正在录入「${actLabel}」${slotLabel}… 按任意键盘或鼠标键绑定（ESC 取消 / Backspace 清空）`
            : `正在录入「${actLabel}」${slotLabel}… 按任意键盘或鼠标键绑定（ESC 取消）`;
      } else {
        feedbackText = `正在监听「${actLabel}」… 请按下任意手柄按键（ESC 取消）`;
      }
    }

    const keyboardBodyHtml = KEYBOARD_GROUPS.map((group) => {
      const rowsHtml = group.actions
        .map((action) => {
          const flatIdx = FLAT_KEYBOARD_ACTIONS.indexOf(action);
          const pair = keybinds[action];
          const isCap0 = capturing?.kind === 'keyboard' && capturing.action === action && capturing.slot === 0;
          const isCap1 = capturing?.kind === 'keyboard' && capturing.action === action && capturing.slot === 1;
          const isRowFocused = !capturing && flatIdx === focusedRow;
          const label0 = isCap0 ? '请按键…' : controls.getCodeDisplayLabel(pair[0]);
          const label1 = isCap1 ? '请按键…' : pair[1] ? controls.getCodeDisplayLabel(pair[1]) : '＋ 副键';

          return `
            <div class="nr-kb-row ${isRowFocused ? 'nr-kb-row--focused' : ''}">
              <span class="nr-kb-action">${escapeHtml(BINDABLE_ACTION_LABELS[action])}</span>
              <div class="nr-kb-slots">
                <button
                  type="button"
                  class="nr-slot-pill ${isCap0 ? 'nr-slot-pill--capturing' : ''} ${isRowFocused && focusedSlot === 0 ? 'nr-slot-pill--focused' : ''}"
                  data-bind-action="${action}"
                  data-bind-slot="0"
                >${escapeHtml(label0)}</button>
                <button
                  type="button"
                  class="nr-slot-pill nr-slot-pill--secondary ${!pair[1] ? 'nr-slot-pill--empty' : ''} ${isCap1 ? 'nr-slot-pill--capturing' : ''} ${isRowFocused && focusedSlot === 1 ? 'nr-slot-pill--focused' : ''}"
                  data-bind-action="${action}"
                  data-bind-slot="1"
                >${escapeHtml(label1)}</button>
                ${
                  pair[1]
                    ? `<button type="button" class="nr-slot-clear" data-clear-secondary="${action}" title="清空副按键">×</button>`
                    : ''
                }
              </div>
            </div>
          `;
        })
        .join('');

      return `
        <div class="nr-kb-group">
          <div class="nr-kb-group-title">${escapeHtml(group.title)}</div>
          <div class="nr-kb-grid">${rowsHtml}</div>
        </div>
      `;
    }).join('');

    const gamepadBodyHtml = `
      <div class="nr-gp-clean-grid">
        ${GAMEPAD_BINDABLE_ACTIONS.map((action, idx) => {
          const curBtn = gpBinds[action];
          const isCap = capturing?.kind === 'gamepad' && capturing.action === action;
          const isRowFocused = !capturing && idx === focusedRow;
          return `
            <div class="nr-gp-clean-row ${isRowFocused ? 'nr-gp-clean-row--focused' : ''}">
              <span class="nr-kb-action">${escapeHtml(BINDABLE_ACTION_LABELS[action])}</span>
              <div class="nr-gp-clean-right">
                <span class="nr-gp-badge-key ${isCap ? 'nr-gp-badge-key--capturing' : ''}">
                  ${isCap ? '请按键…' : `[${escapeHtml(GAMEPAD_BUTTON_LABELS[curBtn])}]`}
                </span>
                <button
                  type="button"
                  class="nr-btn nr-btn--sm ${isCap ? 'nr-btn--amber' : 'nr-btn--ghost'}"
                  data-gp-capture="${action}"
                >${isCap ? '监听中' : '修改'}</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    const toolbarRightHtml =
      activeTab === 'keyboard'
        ? `
          <div class="nr-seg-group">
            <button type="button" class="nr-seg-btn" data-kb-preset="wasd_default">WASD 默认</button>
            <button type="button" class="nr-seg-btn" data-kb-preset="arrows_classic">方向键经典</button>
            <button type="button" class="nr-seg-btn" data-kb-reset="keyboard">恢复默认</button>
          </div>
        `
        : `
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="nr-tabs-hint" title="${escapeHtml(gpName || '未检测到手柄')}">
              ${gpConnected ? `● 已连接 · ${escapeHtml(formatGamepadLabel(gpName))}` : '○ 未检测到手柄（连接后可随时录入）'}
            </span>
            <button type="button" class="nr-btn nr-btn--sm nr-btn--ghost" data-kb-reset="gamepad">恢复默认</button>
          </div>
        `;

    host.activate(`
      <div class="nr-backdrop">
        <div class="nr-panel nr-panel--wide">
          <div class="nr-header">
            <div>
              <div class="nr-kicker">CONTROL REMAPPING // 按键映射设置</div>
              <div class="nr-title">键位设置中心</div>
              <div class="nr-subtitle">修改即时保存并同步更新画面操作提示（F1~F5 为调试保留键）</div>
            </div>
            <button type="button" class="nr-btn nr-btn--ghost" data-action="kb-close">完成返回 [ESC]</button>
          </div>

          <div class="nr-kb-toolbar">
            <div class="nr-tabs-group">
              <button type="button" class="nr-tab ${activeTab === 'keyboard' ? 'nr-tab--active' : ''}" data-kb-tab="keyboard">键盘 / 鼠标</button>
              <button type="button" class="nr-tab ${activeTab === 'gamepad' ? 'nr-tab--active' : ''}" data-kb-tab="gamepad">手柄映射</button>
            </div>
            ${toolbarRightHtml}
          </div>

          <div class="nr-kb-feedback ${feedbackClass}" data-kb-feedback>
            <span data-kb-feedback-text>${escapeHtml(feedbackText)}</span>
            ${
              capturing
                ? `<button type="button" class="nr-btn nr-btn--sm nr-btn--ghost" data-capture-cancel>取消录入 [ESC]</button>`
                : ''
            }
          </div>

          ${activeTab === 'keyboard' ? keyboardBodyHtml : gamepadBodyHtml}

          <div class="nr-key-guide">
            <span class="nr-key-guide-item"><span class="nr-key">TAB / LB·RB</span> 切换设备</span>
            <span class="nr-key-guide-item"><span class="nr-key">BACKSPACE</span> 清空副键</span>
            <span class="nr-key-guide-item"><span class="nr-key">ESC</span> 取消录入 / 返回</span>
          </div>
        </div>
      </div>
    `);

    host.container.querySelectorAll<HTMLButtonElement>('[data-kb-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.kbTab === 'gamepad' ? 'gamepad' : 'keyboard'));
    });

    host.container.querySelectorAll<HTMLButtonElement>('[data-kb-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stopCapture();
        const preset = btn.dataset.kbPreset === 'arrows_classic' ? 'arrows_classic' : 'wasd_default';
        controls.applyKeybindPreset(preset);
        feedback = {
          text: preset === 'arrows_classic' ? '已切换预设：方向键经典方案' : '已切换预设：WASD 默认方案',
          tone: 'success',
        };
        host.emitConfirm('default');
        renderModal();
      });
    });

    host.container.querySelectorAll<HTMLButtonElement>('[data-kb-reset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stopCapture();
        if (btn.dataset.kbReset === 'gamepad') {
          controls.resetGamepadBindings();
          feedback = { text: '已恢复默认手柄按键映射', tone: 'success' };
        } else {
          controls.resetKeyBindings();
          feedback = { text: '已恢复默认键鼠按键映射', tone: 'success' };
        }
        host.emitConfirm('default');
        renderModal();
      });
    });

    host.container.querySelectorAll<HTMLButtonElement>('[data-bind-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.bindAction as BindableAction;
        const slot: 0 | 1 = btn.dataset.bindSlot === '1' ? 1 : 0;
        focusedRow = Math.max(0, FLAT_KEYBOARD_ACTIONS.indexOf(action));
        focusedSlot = slot;
        startKeyboardCapture(action, slot);
      });
    });

    host.container.querySelectorAll<HTMLButtonElement>('[data-clear-secondary]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stopCapture();
        const action = btn.dataset.clearSecondary as BindableAction;
        const res = controls.setKeyBinding(action, 1, null);
        feedback = { text: res.message ?? `已清空「${BINDABLE_ACTION_LABELS[action]}」副按键`, tone: 'info' };
        host.emitClick(0.9);
        renderModal();
      });
    });

    host.container.querySelectorAll<HTMLButtonElement>('[data-gp-capture]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.gpCapture as GamepadBindableAction;
        focusedRow = Math.max(0, GAMEPAD_BINDABLE_ACTIONS.indexOf(action));
        startGamepadCapture(action);
      });
    });

    host.container.querySelector<HTMLButtonElement>('[data-capture-cancel]')?.addEventListener('click', () => {
      stopCapture();
      feedback = { text: '已取消按键录入', tone: 'info' };
      host.emitClick(0.85);
      renderModal();
    });

    host.container.querySelector<HTMLButtonElement>('[data-action="kb-close"]')?.addEventListener('click', triggerClose);

    host.setKeyHandler((e) => {
      if (capturing !== null) return;
      const maxRows = activeTab === 'keyboard' ? FLAT_KEYBOARD_ACTIONS.length : GAMEPAD_BINDABLE_ACTIONS.length;
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (performance.now() - openedAt < 140) return;
        triggerClose();
      } else if (e.code === 'Tab' || e.code === 'KeyQ' || e.code === 'KeyE') {
        e.preventDefault();
        e.stopPropagation();
        switchTab(activeTab === 'keyboard' ? 'gamepad' : 'keyboard');
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        e.stopPropagation();
        focusedRow = (focusedRow - 1 + maxRows) % maxRows;
        host.emitNav(focusedRow);
        renderModal();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        e.stopPropagation();
        focusedRow = (focusedRow + 1) % maxRows;
        host.emitNav(focusedRow);
        renderModal();
      } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        if (activeTab === 'keyboard') {
          e.preventDefault();
          e.stopPropagation();
          focusedSlot = focusedSlot === 0 ? 1 : 0;
          host.emitNav(focusedRow * 2 + focusedSlot);
          renderModal();
        }
      } else if (e.code === 'Enter' || e.code === 'Space') {
        const activeEl = document.activeElement;
        if (
          activeEl instanceof HTMLButtonElement &&
          host.container.contains(activeEl) &&
          !activeEl.dataset.bindAction &&
          !activeEl.dataset.gpCapture
        ) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        if (performance.now() - openedAt < MODAL_CONFIRM_GUARD_MS) return;
        if (activeTab === 'keyboard') {
          const action = FLAT_KEYBOARD_ACTIONS[focusedRow];
          if (action) startKeyboardCapture(action, focusedSlot);
        } else {
          const action = GAMEPAD_BINDABLE_ACTIONS[focusedRow];
          if (action) startGamepadCapture(action);
        }
      }
    });

    host.setNavHandler((nav) => {
      if (capturing !== null) return;
      if (nav.cancel || nav.pause) {
        if (performance.now() - openedAt < 140) return;
        triggerClose();
        return;
      }
      if (nav.tabPrev || nav.tabNext) {
        switchTab(activeTab === 'keyboard' ? 'gamepad' : 'keyboard');
        return;
      }
      const maxRows = activeTab === 'keyboard' ? FLAT_KEYBOARD_ACTIONS.length : GAMEPAD_BINDABLE_ACTIONS.length;
      if (nav.up) {
        focusedRow = (focusedRow - 1 + maxRows) % maxRows;
        host.emitNav(focusedRow);
        renderModal();
      } else if (nav.down) {
        focusedRow = (focusedRow + 1) % maxRows;
        host.emitNav(focusedRow);
        renderModal();
      } else if (nav.left || nav.right) {
        if (activeTab === 'keyboard') {
          focusedSlot = focusedSlot === 0 ? 1 : 0;
          host.emitNav(focusedRow * 2 + focusedSlot);
          renderModal();
        }
      } else if (nav.confirm) {
        if (performance.now() - openedAt < MODAL_CONFIRM_GUARD_MS) return;
        if (activeTab === 'keyboard') {
          const action = FLAT_KEYBOARD_ACTIONS[focusedRow];
          if (action) startKeyboardCapture(action, focusedSlot);
        } else {
          const action = GAMEPAD_BINDABLE_ACTIONS[focusedRow];
          if (action) startGamepadCapture(action);
        }
      }
    });
  };

  renderModal();
}
