import type {
  AudioMixerController,
  ControlSettingsController,
  TouchScalePreset,
} from '../../types/game';
import {
  MODAL_CONFIRM_GUARD_MS,
  escapeHtml,
  formatGamepadLabel,
  type OverlayHost,
} from './modalHelpers';

// ============================================================================
// NEON REMNANT v1.0.0 — Shared System Settings Section & Title Settings Modal
// Used by both PauseModal ('系统设置' tab) and Title Screen ('系统设置' modal).
// ============================================================================

export interface SettingsNavRowItem {
  el: HTMLElement | null;
  onConfirm?: () => void;
  onLeft?: () => void;
  onRight?: () => void;
}

export interface SystemSettingsRenderOptions {
  audio: AudioMixerController;
  controlSettings?: ControlSettingsController;
  canOpenKeybinds: boolean;
  canOpenCodex: boolean;
  cheatModeEnabled: boolean;
  inDungeonRun: boolean;
  touchOnly: boolean;
  hasCheatToggle: boolean;
}

export interface SystemSettingsBindOptions {
  host: OverlayHost;
  audio: AudioMixerController;
  controlSettings?: ControlSettingsController;
  canOpenKeybinds: boolean;
  canOpenCodex: boolean;
  cheatModeEnabled: boolean;
  hasCheatToggle: boolean;
  onOpenKeybinds: () => void;
  onOpenCodex: () => void;
  onRequestToggleCheatMode?: (desiredEnabled: boolean) => void;
}

export interface TitleSettingsModalOptions {
  audio: AudioMixerController;
  controlSettings?: ControlSettingsController;
  cheatModeEnabled: boolean;
  onOpenKeybinds?: () => void;
  onRequestToggleCheatMode: (desiredEnabled: boolean) => void;
  onClose: () => void;
}

const TOUCH_MODES: ReadonlyArray<'auto' | 'always' | 'off'> = ['auto', 'always', 'off'];
const TOUCH_SCALES: ReadonlyArray<TouchScalePreset> = ['compact', 'normal', 'large'];

export function renderSystemSettingsHtml(opts: SystemSettingsRenderOptions): string {
  const curAudio = opts.audio.getSettings();
  const toPct = (v: number): number => Math.round(Math.max(0, Math.min(1, v)) * 100);
  const masterPct = toPct(curAudio.masterVolume);
  const sfxPct = toPct(curAudio.sfxVolume);
  const ambientPct = toPct(curAudio.ambientVolume);
  const isMuted = Boolean(curAudio.muted);

  const ctrl = opts.controlSettings?.getSettings() ?? {
    rumbleEnabled: true,
    touchControlsMode: 'auto' as const,
    touchScale: 'normal' as const,
  };
  const gpConnected = opts.controlSettings?.isGamepadConnected() ?? false;
  const gpName = opts.controlSettings?.getGamepadName() ?? '';
  const deviceSummary = gpConnected
    ? `手柄已连接 · ${formatGamepadLabel(gpName)}`
    : opts.touchOnly
      ? '移动端触屏模式 · 支持手柄即插即用'
      : '键盘鼠标 · 手柄即插即用';

  const showKeybindRow = opts.canOpenKeybinds && !opts.touchOnly;
  const cheatOn = Boolean(opts.cheatModeEnabled);
  const cheatDesc =
    cheatOn && opts.inDungeonRun
      ? '已生效（全构筑 + 1 HP 锁血 · 本局不结算碎片；局内关闭将结束本轮）'
      : '开启后无法获得局外加密碎片';

  return `
    <div class="nr-settings-stack">
      <div class="nr-settings-card ${isMuted ? 'nr-settings-card--muted' : ''}" data-mixer-box>
        <div class="nr-settings-card-head">
          <span class="nr-settings-card-title">音频混音</span>
          <button
            type="button"
            class="nr-toggle-pill ${isMuted ? 'nr-toggle-pill--danger' : 'nr-toggle-pill--on'}"
            data-action="pause-mute"
            aria-pressed="${isMuted ? 'true' : 'false'}"
          >
            <span class="nr-toggle-track"><span class="nr-toggle-thumb"></span></span>
            <span data-mute-label>${isMuted ? '已静音' : '声音开启'}</span>
          </button>
        </div>
        <div class="nr-form-list">
          <label class="nr-form-row nr-form-row--audio" data-nav-row="master">
            <span class="nr-form-meta">
              <span class="nr-form-title">主音量</span>
              <span class="nr-form-desc">全局音频母带输出电平</span>
            </span>
            <span class="nr-form-control">
              <input type="range" min="0" max="100" step="1" value="${masterPct}" class="nr-slider nr-slider-inline" style="--slider-pct:${masterPct}%;--slider-color:#00f0ff" data-slider="master" aria-label="主音量" />
              <span class="nr-slider-pct" data-val-for="master">${masterPct}%</span>
            </span>
          </label>
          <label class="nr-form-row nr-form-row--audio" data-nav-row="sfx">
            <span class="nr-form-meta">
              <span class="nr-form-title">战斗音效</span>
              <span class="nr-form-desc">斩击、命中打击、弹反与首领技能</span>
            </span>
            <span class="nr-form-control">
              <input type="range" min="0" max="100" step="1" value="${sfxPct}" class="nr-slider nr-slider-inline" style="--slider-pct:${sfxPct}%;--slider-color:#00f0ff" data-slider="sfx" aria-label="战斗音效" />
              <span class="nr-slider-pct" data-val-for="sfx">${sfxPct}%</span>
            </span>
          </label>
          <label class="nr-form-row nr-form-row--audio" data-nav-row="ambient">
            <span class="nr-form-meta">
              <span class="nr-form-title">背景音乐与环境</span>
              <span class="nr-form-desc">动态赛博战斗配乐与废土环境声场</span>
            </span>
            <span class="nr-form-control">
              <input type="range" min="0" max="100" step="1" value="${ambientPct}" class="nr-slider nr-slider-inline" style="--slider-pct:${ambientPct}%;--slider-color:#00f0ff" data-slider="ambient" aria-label="背景音乐与环境" />
              <span class="nr-slider-pct" data-val-for="ambient">${ambientPct}%</span>
            </span>
          </label>
        </div>
      </div>

      <div class="nr-settings-card">
        <div class="nr-settings-card-head">
          <span class="nr-settings-card-title">操控与反馈</span>
          <span class="nr-tabs-hint" data-gp-status>${escapeHtml(deviceSummary)}</span>
        </div>
        <div class="nr-form-list">
          ${
            showKeybindRow
              ? `
                <div class="nr-form-row" data-nav-row="keybinds">
                  <span class="nr-form-meta">
                    <span class="nr-form-title">键位与手柄映射</span>
                    <span class="nr-form-desc">自定义键盘、鼠标及手柄按键方案</span>
                  </span>
                  <span class="nr-form-control">
                    <button type="button" class="nr-btn nr-btn--sm nr-btn--ghost" data-action="pause-keybinds">自定义键位 &gt;</button>
                  </span>
                </div>
              `
              : ''
          }
          ${
            opts.controlSettings
              ? `
                <div class="nr-form-row" data-nav-row="rumble">
                  <span class="nr-form-meta">
                    <span class="nr-form-title">震动反馈</span>
                    <span class="nr-form-desc">手柄与移动端命中、弹反及重击触觉反馈</span>
                  </span>
                  <span class="nr-form-control">
                    <button
                      type="button"
                      class="nr-toggle-pill ${ctrl.rumbleEnabled ? 'nr-toggle-pill--on' : ''}"
                      data-action="pause-rumble"
                      aria-pressed="${ctrl.rumbleEnabled ? 'true' : 'false'}"
                    >
                      <span class="nr-toggle-track"><span class="nr-toggle-thumb"></span></span>
                      <span data-rumble-label>${ctrl.rumbleEnabled ? '开启' : '关闭'}</span>
                    </button>
                  </span>
                </div>

                <div class="nr-form-row" data-nav-row="touch">
                  <span class="nr-form-meta">
                    <span class="nr-form-title">触屏虚拟按键</span>
                    <span class="nr-form-desc">移动端虚拟摇杆与动作按钮显示模式</span>
                  </span>
                  <span class="nr-form-control">
                    <div class="nr-seg-group" role="group" aria-label="触屏虚拟按键">
                      <button type="button" class="nr-seg-btn ${ctrl.touchControlsMode === 'auto' ? 'nr-seg-btn--active' : ''}" data-touch-set="auto">自动</button>
                      <button type="button" class="nr-seg-btn ${ctrl.touchControlsMode === 'always' ? 'nr-seg-btn--active' : ''}" data-touch-set="always">开启</button>
                      <button type="button" class="nr-seg-btn ${ctrl.touchControlsMode === 'off' ? 'nr-seg-btn--active' : ''}" data-touch-set="off">关闭</button>
                    </div>
                  </span>
                </div>

                <div class="nr-form-row" data-nav-row="touch-scale">
                  <span class="nr-form-meta">
                    <span class="nr-form-title">触控按键尺寸</span>
                    <span class="nr-form-desc">适配不同手机与平板屏幕握持手感</span>
                  </span>
                  <span class="nr-form-control">
                    <div class="nr-seg-group" role="group" aria-label="触控按键尺寸">
                      <button type="button" class="nr-seg-btn ${ctrl.touchScale === 'compact' ? 'nr-seg-btn--active' : ''}" data-touch-scale="compact">紧凑</button>
                      <button type="button" class="nr-seg-btn ${ctrl.touchScale === 'normal' ? 'nr-seg-btn--active' : ''}" data-touch-scale="normal">标准</button>
                      <button type="button" class="nr-seg-btn ${ctrl.touchScale === 'large' ? 'nr-seg-btn--active' : ''}" data-touch-scale="large">放大</button>
                    </div>
                  </span>
                </div>
              `
              : ''
          }
          ${
            opts.canOpenCodex
              ? `
                <div class="nr-form-row" data-nav-row="codex">
                  <span class="nr-form-meta">
                    <span class="nr-form-title">全息战术图鉴</span>
                    <span class="nr-form-desc">查阅敌机情报、核心芯片与双芯共鸣档案</span>
                  </span>
                  <span class="nr-form-control">
                    <button type="button" class="nr-btn nr-btn--sm nr-btn--ghost" data-action="pause-codex">打开图鉴 &gt;</button>
                  </span>
                </div>
              `
              : ''
          }
        </div>
      </div>

      ${
        opts.hasCheatToggle
          ? `
            <div class="nr-settings-card nr-settings-card--cheat ${cheatOn ? 'is-cheat-on' : ''}">
              <div class="nr-settings-card-head">
                <span class="nr-settings-card-title">辅助与作弊模式</span>
                <span class="nr-tabs-hint" style="color:${cheatOn ? '#ffd859' : '#8b9bb4'}">${cheatOn ? '菜就多练 · 已启用' : '官方内置爽局开关'}</span>
              </div>
              <div class="nr-form-list">
                <div class="nr-form-row" data-nav-row="cheat">
                  <span class="nr-form-meta">
                    <span class="nr-form-title">作弊模式（全构筑 + 1血锁血）</span>
                    <span class="nr-form-desc">${escapeHtml(cheatDesc)}</span>
                  </span>
                  <span class="nr-form-control">
                    <button
                      type="button"
                      class="nr-toggle-pill ${cheatOn ? 'nr-toggle-pill--cheat-on' : ''}"
                      data-action="pause-cheat"
                      aria-pressed="${cheatOn ? 'true' : 'false'}"
                    >
                      <span class="nr-toggle-track"><span class="nr-toggle-thumb"></span></span>
                      <span data-cheat-label>${cheatOn ? '已开启' : '关闭'}</span>
                    </button>
                  </span>
                </div>
              </div>
            </div>
          `
          : ''
      }
    </div>
  `;
}

export function bindSystemSettings(opts: SystemSettingsBindOptions): SettingsNavRowItem[][] {
  const { host, audio, controlSettings } = opts;
  const mixerBox = host.container.querySelector<HTMLElement>('[data-mixer-box]');
  const muteBtn = host.container.querySelector<HTMLButtonElement>('[data-action="pause-mute"]');
  const muteLabel = host.container.querySelector<HTMLElement>('[data-mute-label]');
  const keybindsBtn = host.container.querySelector<HTMLButtonElement>('[data-action="pause-keybinds"]');
  const codexBtn = host.container.querySelector<HTMLButtonElement>('[data-action="pause-codex"]');
  const rumbleBtn = host.container.querySelector<HTMLButtonElement>('[data-action="pause-rumble"]');
  const rumbleLabel = host.container.querySelector<HTMLElement>('[data-rumble-label]');
  const cheatBtn = host.container.querySelector<HTMLButtonElement>('[data-action="pause-cheat"]');
  const touchBtns = Array.from(host.container.querySelectorAll<HTMLButtonElement>('[data-touch-set]'));
  const scaleBtns = Array.from(host.container.querySelectorAll<HTMLButtonElement>('[data-touch-scale]'));
  const gpStatusEl = host.container.querySelector<HTMLElement>('[data-gp-status]');

  const syncMuteUi = (mutedNow: boolean): void => {
    mixerBox?.classList.toggle('nr-settings-card--muted', mutedNow);
    if (muteBtn) {
      muteBtn.classList.toggle('nr-toggle-pill--danger', mutedNow);
      muteBtn.classList.toggle('nr-toggle-pill--on', !mutedNow);
      muteBtn.setAttribute('aria-pressed', mutedNow ? 'true' : 'false');
    }
    if (muteLabel) muteLabel.textContent = mutedNow ? '已静音' : '声音开启';
  };

  const toggleMute = (): void => {
    const nextMuted = !audio.isMuted();
    audio.setMuted(nextMuted);
    syncMuteUi(nextMuted);
    if (!nextMuted) host.emitClick(1.05);
  };
  muteBtn?.addEventListener('click', toggleMute);

  const sliderAdjusters = new Map<'master' | 'sfx' | 'ambient', (delta: number) => void>();
  const bindSlider = (kind: 'master' | 'sfx' | 'ambient', apply: (ratio: number) => void, preview: boolean): void => {
    const slider = host.container.querySelector<HTMLInputElement>(`[data-slider="${kind}"]`);
    const readout = host.container.querySelector<HTMLElement>(`[data-val-for="${kind}"]`);
    if (!slider) return;
    const setPct = (rawPct: number, playPreview: boolean): void => {
      const pct = Math.max(0, Math.min(100, Math.round(rawPct)));
      slider.value = String(pct);
      slider.style.setProperty('--slider-pct', `${pct}%`);
      if (readout) readout.textContent = `${pct}%`;
      apply(pct / 100);
      if (playPreview && !audio.isMuted()) host.emitClick(1.08);
    };
    slider.addEventListener('input', () => setPct(Number(slider.value) || 0, false));
    if (preview) {
      slider.addEventListener('change', () => {
        if (!audio.isMuted()) host.emitClick(1.08);
      });
    }
    sliderAdjusters.set(kind, (delta: number) => setPct((Number(slider.value) || 0) + delta, preview));
  };

  bindSlider('master', (v) => audio.setMasterVolume(v), false);
  bindSlider('sfx', (v) => audio.setSfxVolume(v), true);
  bindSlider('ambient', (v) => audio.setAmbientVolume(v), false);

  const syncControlUi = (): void => {
    if (!controlSettings) return;
    const cur = controlSettings.getSettings();
    if (rumbleBtn) {
      rumbleBtn.classList.toggle('nr-toggle-pill--on', cur.rumbleEnabled);
      rumbleBtn.setAttribute('aria-pressed', cur.rumbleEnabled ? 'true' : 'false');
    }
    if (rumbleLabel) rumbleLabel.textContent = cur.rumbleEnabled ? '开启' : '关闭';
    touchBtns.forEach((b) => {
      b.classList.toggle('nr-seg-btn--active', b.dataset.touchSet === cur.touchControlsMode);
    });
    scaleBtns.forEach((b) => {
      b.classList.toggle('nr-seg-btn--active', b.dataset.touchScale === cur.touchScale);
    });
    if (gpStatusEl) {
      const connected = controlSettings.isGamepadConnected();
      gpStatusEl.textContent = connected
        ? `手柄已连接 · ${formatGamepadLabel(controlSettings.getGamepadName())}`
        : host.isTouchOnlyMode()
          ? '移动端触屏模式 · 支持手柄即插即用'
          : '键盘鼠标 · 手柄即插即用';
    }
  };

  const toggleRumble = (): void => {
    if (!controlSettings) return;
    const next = !controlSettings.getSettings().rumbleEnabled;
    controlSettings.setRumbleEnabled(next);
    syncControlUi();
    host.emitClick(next ? 1.1 : 0.85);
    if (next) host.bus.emit('input:rumble', { weak: 0.35, strong: 0.25, durationMs: 90 });
  };
  rumbleBtn?.addEventListener('click', toggleRumble);

  const setTouchMode = (mode: 'auto' | 'always' | 'off'): void => {
    if (!controlSettings) return;
    controlSettings.setTouchControlsMode(mode);
    syncControlUi();
    host.emitClick(1.04);
  };
  const cycleTouchMode = (delta: -1 | 1): void => {
    if (!controlSettings) return;
    const cur = controlSettings.getSettings().touchControlsMode;
    const idx = TOUCH_MODES.indexOf(cur);
    setTouchMode(TOUCH_MODES[(idx + delta + TOUCH_MODES.length) % TOUCH_MODES.length]);
  };
  touchBtns.forEach((b) => {
    b.addEventListener('click', () => {
      setTouchMode((b.dataset.touchSet ?? 'auto') as 'auto' | 'always' | 'off');
    });
  });

  const setTouchScale = (scale: TouchScalePreset): void => {
    if (!controlSettings) return;
    controlSettings.setTouchScale(scale);
    syncControlUi();
    host.emitClick(1.06);
  };
  const cycleTouchScale = (delta: -1 | 1): void => {
    if (!controlSettings) return;
    const cur = controlSettings.getSettings().touchScale;
    const idx = TOUCH_SCALES.indexOf(cur);
    setTouchScale(TOUCH_SCALES[(idx + delta + TOUCH_SCALES.length) % TOUCH_SCALES.length]);
  };
  scaleBtns.forEach((b) => {
    b.addEventListener('click', () => {
      setTouchScale((b.dataset.touchScale ?? 'normal') as TouchScalePreset);
    });
  });

  const toggleCheat = (): void => {
    if (!opts.onRequestToggleCheatMode) return;
    host.emitClick(1.06);
    opts.onRequestToggleCheatMode(!opts.cheatModeEnabled);
  };
  cheatBtn?.addEventListener('click', toggleCheat);
  keybindsBtn?.addEventListener('click', opts.onOpenKeybinds);
  codexBtn?.addEventListener('click', opts.onOpenCodex);

  const navRows: SettingsNavRowItem[][] = [];
  navRows.push([{ el: muteBtn, onConfirm: toggleMute, onLeft: toggleMute, onRight: toggleMute }]);
  navRows.push([{ el: host.container.querySelector('[data-nav-row="master"]'), onLeft: () => sliderAdjusters.get('master')?.(-5), onRight: () => sliderAdjusters.get('master')?.(5) }]);
  navRows.push([{ el: host.container.querySelector('[data-nav-row="sfx"]'), onLeft: () => sliderAdjusters.get('sfx')?.(-5), onRight: () => sliderAdjusters.get('sfx')?.(5) }]);
  navRows.push([{ el: host.container.querySelector('[data-nav-row="ambient"]'), onLeft: () => sliderAdjusters.get('ambient')?.(-5), onRight: () => sliderAdjusters.get('ambient')?.(5) }]);
  if (keybindsBtn) navRows.push([{ el: host.container.querySelector('[data-nav-row="keybinds"]'), onConfirm: opts.onOpenKeybinds }]);
  if (controlSettings) {
    navRows.push([{ el: host.container.querySelector('[data-nav-row="rumble"]'), onConfirm: toggleRumble, onLeft: toggleRumble, onRight: toggleRumble }]);
    navRows.push([{ el: host.container.querySelector('[data-nav-row="touch"]'), onConfirm: () => cycleTouchMode(1), onLeft: () => cycleTouchMode(-1), onRight: () => cycleTouchMode(1) }]);
    navRows.push([{ el: host.container.querySelector('[data-nav-row="touch-scale"]'), onConfirm: () => cycleTouchScale(1), onLeft: () => cycleTouchScale(-1), onRight: () => cycleTouchScale(1) }]);
  }
  if (codexBtn) navRows.push([{ el: host.container.querySelector('[data-nav-row="codex"]'), onConfirm: opts.onOpenCodex }]);
  if (opts.hasCheatToggle && cheatBtn) {
    navRows.push([{ el: host.container.querySelector('[data-nav-row="cheat"]'), onConfirm: toggleCheat, onLeft: toggleCheat, onRight: toggleCheat }]);
  }
  return navRows;
}

export function showTitleSettingsModal(host: OverlayHost, opts: TitleSettingsModalOptions): void {
  host.clearOverlayCleanups();
  const openedAt = performance.now();
  const touchOnly = host.isTouchOnlyMode();
  const canOpenKeybinds = Boolean(opts.onOpenKeybinds || opts.controlSettings);
  let closed = false;
  let focusRow = 0;
  let gamepadFocusActive = false;

  const bodyHtml = renderSystemSettingsHtml({
    audio: opts.audio,
    controlSettings: opts.controlSettings,
    canOpenKeybinds,
    canOpenCodex: false,
    cheatModeEnabled: opts.cheatModeEnabled,
    inDungeonRun: false,
    touchOnly,
    hasCheatToggle: true,
  });

  host.activate(`
    <div class="nr-backdrop">
      <div class="nr-panel nr-panel--pause">
        <div class="nr-header">
          <div>
            <div class="nr-kicker">SYSTEM CONFIGURATION // 系统参数与辅助选项</div>
            <div class="nr-title">系统设置</div>
          </div>
          <div class="nr-pause-summary">
            <span>NEON REMNANT v1.0.0</span>
          </div>
        </div>

        ${bodyHtml}

        <div class="nr-pause-footer">
          <span class="nr-hint">音量、触控手感与震动设置自动持久化保存</span>
          <button type="button" class="nr-btn nr-btn--primary-pulse" data-action="settings-close">
            <span>返回标题</span>
            <span class="nr-key nr-pc-hint" style="border-color:#05070c;color:#05070c;background:rgba(5,7,12,0.14)">ESC / B</span>
          </button>
        </div>
      </div>
    </div>
  `);

  const triggerClose = (): void => {
    if (closed) return;
    closed = true;
    host.emitClick(0.95);
    opts.onClose();
  };

  const triggerOpenKeybinds = (): void => {
    if (closed) return;
    host.emitClick(1.06);
    if (opts.onOpenKeybinds) {
      closed = true;
      opts.onOpenKeybinds();
    } else if (opts.controlSettings) {
      host.showKeybindSettings(opts.controlSettings, () => {
        showTitleSettingsModal(host, opts);
      });
    }
  };

  const navRows = bindSystemSettings({
    host,
    audio: opts.audio,
    controlSettings: opts.controlSettings,
    canOpenKeybinds,
    canOpenCodex: false,
    cheatModeEnabled: opts.cheatModeEnabled,
    hasCheatToggle: true,
    onOpenKeybinds: triggerOpenKeybinds,
    onOpenCodex: () => {},
    onRequestToggleCheatMode: opts.onRequestToggleCheatMode,
  });

  const closeBtn = host.container.querySelector<HTMLButtonElement>('[data-action="settings-close"]');
  closeBtn?.addEventListener('click', triggerClose);
  navRows.push([{ el: closeBtn, onConfirm: triggerClose }]);
  focusRow = navRows.length - 1;

  const applyFocus = (sound: boolean): void => {
    for (const row of navRows) {
      for (const item of row) item.el?.classList.remove('gamepad-focus');
    }
    focusRow = Math.max(0, Math.min(focusRow, navRows.length - 1));
    const target = navRows[focusRow]?.[0];
    if (gamepadFocusActive && target?.el) {
      target.el.classList.add('gamepad-focus');
      target.el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    if (sound) host.emitNav(focusRow);
  };

  host.setKeyHandler((e) => {
    if (e.code === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      triggerClose();
    }
  });

  host.setNavHandler((nav) => {
    if (nav.cancel || nav.pause) {
      if (performance.now() - openedAt < MODAL_CONFIRM_GUARD_MS) return;
      triggerClose();
      return;
    }
    if (!gamepadFocusActive && (nav.up || nav.down || nav.left || nav.right)) {
      gamepadFocusActive = true;
    }
    const item = navRows[focusRow]?.[0];
    if (nav.up) {
      focusRow = (focusRow - 1 + navRows.length) % navRows.length;
      applyFocus(true);
    } else if (nav.down) {
      focusRow = (focusRow + 1) % navRows.length;
      applyFocus(true);
    } else if (nav.left) {
      item?.onLeft?.();
    } else if (nav.right) {
      item?.onRight?.();
    } else if (nav.confirm) {
      if (performance.now() - openedAt < MODAL_CONFIRM_GUARD_MS) return;
      item?.onConfirm?.();
    }
  });
}
