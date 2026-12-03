import { COMBAT, FLASK_CONFIG, PHYSICS } from './Config';
import type { VirtualTouchInput } from './Input';
import type { GamePhase, PlayerSnapshot, TouchScalePreset, WeaponId } from '../types/game';

export interface TouchControlsSyncOptions {
  player: PlayerSnapshot;
  hasInteractable: boolean;
  phase: GamePhase;
  mode: 'auto' | 'always' | 'off';
  scale?: TouchScalePreset;
}

const TOUCH_SCALE_RATIO: Record<TouchScalePreset, number> = {
  compact: 0.88,
  normal: 1.0,
  large: 1.16,
};

type TouchButtonKey = 'jump' | 'attack' | 'dash' | 'swap' | 'flask' | 'interact' | 'pause';

const RING_RADIUS = 45;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const JOY_DEADZONE = 0.08;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function detectTouchCapable(): boolean {
  if (typeof window === 'undefined') return false;
  if ('ontouchstart' in window) return true;
  if (typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 0) return true;
  try {
    if (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) {
      return true;
    }
  } catch {
    // Ignore unsupported matchMedia query
  }
  return false;
}

/**
 * Sleek translucent cyberpunk multi-touch virtual gamepad overlay.
 * Tracks every finger strictly via PointerEvent.pointerId + setPointerCapture so
 * dragging the left joystick never interferes with holding Attack (charge) while
 * tapping Jump or Dash simultaneously.
 */
export class TouchControls {
  private readonly container: HTMLElement;
  private readonly onInput: (state: VirtualTouchInput) => void;
  private readonly onFirstGesture?: () => void;

  private rootEl!: HTMLElement;
  private joyZoneEl!: HTMLElement;
  private joyBaseEl!: HTMLElement;
  private joyNubEl!: HTMLElement;

  private attackBtnEl!: HTMLButtonElement;
  private attackRingProgressEl!: SVGCircleElement;
  private attackSubLabelEl!: HTMLElement;

  private jumpBtnEl!: HTMLButtonElement;

  private dashBtnEl!: HTMLButtonElement;
  private dashRingProgressEl!: SVGCircleElement;

  private swapBtnEl!: HTMLButtonElement;
  private swapRingProgressEl!: SVGCircleElement;
  private swapIconEl!: HTMLElement;
  private swapLabelEl!: HTMLElement;

  private flaskBtnEl!: HTMLButtonElement;
  private flaskRingProgressEl!: SVGCircleElement;
  private flaskBadgeEl!: HTMLElement;

  private interactBtnEl!: HTMLButtonElement;
  private pauseBtnEl!: HTMLButtonElement;

  private buttonEls = new Map<TouchButtonKey, HTMLButtonElement>();
  private cleanupFns: Array<() => void> = [];

  // Multi-touch pointer tracking
  private joyPointerId: number | null = null;
  private joyOriginX = 0;
  private joyOriginY = 0;
  private joyMaxRadius = 46;
  private axisX = 0;
  private axisY = 0;

  private readonly buttonPointers = new Map<number, TouchButtonKey>();

  // Visibility & diff-cached visual states
  private visible = false;
  private seenTouchPointer = false;
  private gestureTriggered = false;
  private lastWeapon: WeaponId | null = null;
  private lastHasInteractable = false;
  private lastAttackStateKey = '';
  private lastAttackDashOffset = '';
  private lastDashDashOffset = '';
  private lastDashOnCd = false;
  private lastSwapDashOffset = '';
  private lastSwapOnCd = false;
  private lastSwapLabelText = '';
  private lastFlaskStateKey = '';
  private lastFlaskDashOffset = '';
  private lastFlaskBadgeText = '';
  private lastScale: TouchScalePreset | null = null;

  constructor(
    container: HTMLElement,
    onInput: (state: VirtualTouchInput) => void,
    onFirstGesture?: () => void,
  ) {
    this.container = container;
    this.onInput = onInput;
    this.onFirstGesture = onFirstGesture;

    this.buildDom();
    this.bindEvents();
    this.setFlaskDisplay(FLASK_CONFIG.startCharges, FLASK_CONFIG.maxCharges, 0);
    this.setVisible(false, false);
  }

  /**
   * Updates the emerald-green Nano-Flask touch button badge, ready/empty state,
   * and cooldown ring (`cooldownRatio`: 0 = ready, 1 = full cooldown remaining).
   */
  public setFlaskDisplay(
    charges: number,
    maxCharges: number,
    cooldownRatio = 0,
  ): void {
    const safeMax = Math.max(1, Math.round(maxCharges));
    const safeCharges = clamp(Math.round(charges), 0, safeMax);
    const safeCdRatio = clamp(Number.isFinite(cooldownRatio) ? cooldownRatio : 0, 0, 1);
    const isEmpty = safeCharges <= 0;
    const isOnCd = !isEmpty && safeCdRatio > 0.01;

    const stateKey = isEmpty ? 'empty' : isOnCd ? 'cd' : 'ready';
    if (stateKey !== this.lastFlaskStateKey) {
      this.lastFlaskStateKey = stateKey;
      this.flaskBtnEl.classList.toggle('is-empty', isEmpty);
      this.flaskBtnEl.classList.toggle('is-cooldown', isOnCd);
      this.flaskBtnEl.classList.toggle('is-ready', !isEmpty && !isOnCd);
    }

    const badgeText = `${safeCharges}`;
    if (badgeText !== this.lastFlaskBadgeText) {
      this.lastFlaskBadgeText = badgeText;
      this.flaskBadgeEl.textContent = badgeText;
      this.flaskBtnEl.setAttribute('aria-label', `纳米血瓶 (${safeCharges}/${safeMax})`);
    }

    const ringRatio = isEmpty ? 0 : isOnCd ? clamp(1 - safeCdRatio, 0, 1) : 1;
    const offsetStr = (RING_CIRCUMFERENCE * (1 - ringRatio)).toFixed(2);
    if (offsetStr !== this.lastFlaskDashOffset) {
      this.lastFlaskDashOffset = offsetStr;
      this.flaskRingProgressEl.style.strokeDashoffset = offsetStr;
    }
  }

  public setScale(scale: TouchScalePreset): void {
    if (scale === this.lastScale) return;
    this.lastScale = scale;
    const ratio = TOUCH_SCALE_RATIO[scale] ?? 1.0;
    this.container.style.setProperty('--tc-scale', String(ratio));
  }

  public sync(opts: TouchControlsSyncOptions): void {
    if (opts.scale) {
      this.setScale(opts.scale);
    }
    const shouldShow = this.computeVisibility(opts.phase, opts.mode);
    if (shouldShow !== this.visible) {
      this.setVisible(shouldShow, true);
    }
    if (!this.visible) return;

    const { player, hasInteractable } = opts;

    // 1. Attack button live SVG charge progress & short free-charge reset feedback
    const isCharging = Boolean(player.isCharging);
    const isChargeFull = Boolean(player.chargeFull);
    const chargeCd = Math.max(0, player.chargeCooldown ?? 0);
    const chargeCdMax = Math.max(0.05, player.chargeCooldownMax ?? COMBAT.CHARGE_RESET_COOLDOWN);
    const showChargeCd = chargeCd > 0.01 && chargeCdMax > 0.3;
    const readyFlash = Math.max(0, player.chargeCooldownReadyFlash ?? 0);
    const chargeWeapon: WeaponId = player.chargeWeapon ?? player.activeWeapon;

    let ringRatio = 0;
    let attackStateKey = `idle:${player.activeWeapon}`;
    let subLabel = '长按蓄力';

    if (isCharging) {
      ringRatio = isChargeFull ? 1 : clamp(player.chargeRatio ?? 0, 0, 1);
      attackStateKey = isChargeFull ? `full:${chargeWeapon}` : `charging:${chargeWeapon}`;
      subLabel = isChargeFull ? '满蓄释放' : '蓄力中';
    } else if (showChargeCd) {
      ringRatio = clamp(1 - chargeCd / chargeCdMax, 0, 1);
      attackStateKey = `cd:${player.activeWeapon}`;
      subLabel = `${chargeCd.toFixed(1)}s`;
    } else if (readyFlash > 0.01) {
      ringRatio = 1;
      attackStateKey = `ready:${player.activeWeapon}`;
      subLabel = '奥义就绪';
    }

    if (attackStateKey !== this.lastAttackStateKey) {
      this.lastAttackStateKey = attackStateKey;
      this.attackBtnEl.classList.toggle('is-charging', isCharging);
      this.attackBtnEl.classList.toggle('is-charge-full', isCharging && isChargeFull);
      this.attackBtnEl.classList.toggle('is-charge-cd', !isCharging && showChargeCd);
      this.attackBtnEl.classList.toggle(
        'is-charge-ready',
        !isCharging && !showChargeCd && readyFlash > 0.01,
      );
      this.attackBtnEl.classList.toggle('is-hammer', chargeWeapon === 'rail_hammer');
    }

    const attackOffsetStr = (RING_CIRCUMFERENCE * (1 - ringRatio)).toFixed(2);
    if (attackOffsetStr !== this.lastAttackDashOffset) {
      this.lastAttackDashOffset = attackOffsetStr;
      this.attackRingProgressEl.style.strokeDashoffset = attackOffsetStr;
    }
    if (this.attackSubLabelEl.textContent !== subLabel) {
      this.attackSubLabelEl.textContent = subLabel;
    }

    // 2. Dash button cooldown dim + recovery ring
    const dashCd = Math.max(0, player.dashCooldown);
    const dashCdMax = Math.max(0.05, player.dashCooldownMax);
    const dashOnCd = dashCd > 0.01;
    const dashRatio = dashOnCd ? clamp(1 - dashCd / dashCdMax, 0, 1) : 1;
    if (dashOnCd !== this.lastDashOnCd) {
      this.lastDashOnCd = dashOnCd;
      this.dashBtnEl.classList.toggle('is-cooldown', dashOnCd);
    }
    const dashOffsetStr = (RING_CIRCUMFERENCE * (1 - dashRatio)).toFixed(2);
    if (dashOffsetStr !== this.lastDashDashOffset) {
      this.lastDashDashOffset = dashOffsetStr;
      this.dashRingProgressEl.style.strokeDashoffset = dashOffsetStr;
    }

    // 3. Swap weapon button active weapon icon, accent & v1.1 1.2s cooldown ring
    const isHammer = player.activeWeapon === 'rail_hammer';
    if (player.activeWeapon !== this.lastWeapon) {
      this.lastWeapon = player.activeWeapon;
      this.swapBtnEl.classList.toggle('is-weapon-hammer', isHammer);
      this.swapBtnEl.classList.toggle('is-weapon-blade', !isHammer);
      this.swapIconEl.innerHTML = isHammer ? this.renderHammerSvg() : this.renderBladeSvg();
    }
    const swapCd = Math.max(0, player.weaponSwapCooldown ?? 0);
    const swapCdMax = Math.max(
      0.05,
      player.weaponSwapCooldownMax ?? COMBAT.WEAPON_SWAP_COOLDOWN_SEC,
    );
    const swapOnCd = swapCd > 0.01;
    const swapRatio = swapOnCd ? clamp(1 - swapCd / swapCdMax, 0, 1) : 1;
    if (swapOnCd !== this.lastSwapOnCd) {
      this.lastSwapOnCd = swapOnCd;
      this.swapBtnEl.classList.toggle('is-cooldown', swapOnCd);
    }
    const swapOffsetStr = (RING_CIRCUMFERENCE * (1 - swapRatio)).toFixed(2);
    if (swapOffsetStr !== this.lastSwapDashOffset) {
      this.lastSwapDashOffset = swapOffsetStr;
      this.swapRingProgressEl.style.strokeDashoffset = swapOffsetStr;
    }
    const swapLabelText = swapOnCd ? `${swapCd.toFixed(1)}s` : isHammer ? '切·刃' : '切·锤';
    if (swapLabelText !== this.lastSwapLabelText) {
      this.lastSwapLabelText = swapLabelText;
      this.swapLabelEl.textContent = swapLabelText;
    }

    // 4. Context-sensitive Interact button glow & visibility
    if (hasInteractable !== this.lastHasInteractable) {
      this.lastHasInteractable = hasInteractable;
      this.interactBtnEl.classList.toggle('is-available', hasInteractable);
      this.interactBtnEl.setAttribute('aria-hidden', hasInteractable ? 'false' : 'true');
    }

    // 5. Emerald Nano-Flask charges & cooldown ring sync (when present on PlayerSnapshot)
    if (player.flaskCharges !== undefined) {
      const maxCharges = player.flaskMaxCharges ?? FLASK_CONFIG.maxCharges;
      const cd = Math.max(0, player.flaskCooldown ?? 0);
      const cdMax = Math.max(0.05, player.flaskCooldownMax ?? FLASK_CONFIG.cooldown);
      this.setFlaskDisplay(player.flaskCharges, maxCharges, cd > 0.01 ? cd / cdMax : 0);
    }
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public destroy(): void {
    this.resetAllInputs(true);
    for (const fn of this.cleanupFns) {
      fn();
    }
    this.cleanupFns = [];
    this.buttonEls.clear();
    if (this.rootEl && this.rootEl.parentElement === this.container) {
      this.container.removeChild(this.rootEl);
    }
    this.container.classList.remove('is-visible');
    this.container.setAttribute('aria-hidden', 'true');
  }

  // ==========================================================================
  // DOM CONSTRUCTION
  // ==========================================================================

  private buildDom(): void {
    const root = document.createElement('div');
    root.className = 'nr-tc-root';
    root.innerHTML = `
      <div class="nr-tc-joy-zone" data-tc-joy-zone>
        <div class="nr-tc-joy-base" data-tc-joy-base>
          <svg class="nr-tc-joy-svg" viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="60" r="54" class="nr-tc-joy-ring-outer" />
            <circle cx="60" cy="60" r="36" class="nr-tc-joy-ring-inner" />
            <!-- 8-way tactical direction ticks -->
            <g class="nr-tc-joy-ticks">
              <line x1="60" y1="4" x2="60" y2="14" />
              <line x1="60" y1="106" x2="60" y2="116" />
              <line x1="4" y1="60" x2="14" y2="60" />
              <line x1="106" y1="60" x2="116" y2="60" />
              <line x1="20.4" y1="20.4" x2="26.8" y2="26.8" />
              <line x1="99.6" y1="20.4" x2="93.2" y2="26.8" />
              <line x1="20.4" y1="99.6" x2="26.8" y2="93.2" />
              <line x1="99.6" y1="99.6" x2="93.2" y2="93.2" />
            </g>
            <!-- Downward single-key drop-through arc highlight (ay > 0.68) -->
            <path d="M 32 106 A 54 54 0 0 0 88 106" class="nr-tc-drop-arc" />
          </svg>
          <span class="nr-tc-drop-tag">下穿</span>
          <div class="nr-tc-joy-nub" data-tc-joy-nub></div>
        </div>
      </div>

      <button type="button" class="nr-tc-btn nr-tc-btn--pause" data-tc-btn="pause" aria-label="暂停">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
          <rect x="6" y="4.5" width="4" height="15" rx="1" />
          <rect x="14" y="4.5" width="4" height="15" rx="1" />
        </svg>
      </button>

      <div class="nr-tc-right-cluster">
        <button type="button" class="nr-tc-btn nr-tc-btn--interact" data-tc-btn="interact" aria-label="交互" aria-hidden="true">
          <span class="nr-tc-btn-icon" aria-hidden="true">◆</span>
          <span class="nr-tc-btn-label">交互</span>
        </button>

        <button type="button" class="nr-tc-btn nr-tc-btn--swap is-weapon-blade" data-tc-btn="swap" aria-label="切换武器">
          <svg class="nr-tc-ring" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="${RING_RADIUS}" class="nr-tc-ring-track" />
            <circle
              cx="50"
              cy="50"
              r="${RING_RADIUS}"
              class="nr-tc-ring-progress nr-tc-ring-progress--swap"
              stroke-dasharray="${RING_CIRCUMFERENCE.toFixed(3)}"
              stroke-dashoffset="0"
              data-tc-swap-ring
            />
          </svg>
          <span class="nr-tc-swap-icon" data-tc-swap-icon>${this.renderBladeSvg()}</span>
          <span class="nr-tc-btn-sub" data-tc-swap-label>切·锤</span>
        </button>

        <button type="button" class="nr-tc-btn nr-tc-btn--flask is-ready" data-tc-btn="flask" aria-label="纳米血瓶 (${FLASK_CONFIG.startCharges}/${FLASK_CONFIG.maxCharges})">
          <svg class="nr-tc-ring" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="${RING_RADIUS}" class="nr-tc-ring-track" />
            <circle
              cx="50"
              cy="50"
              r="${RING_RADIUS}"
              class="nr-tc-ring-progress nr-tc-ring-progress--flask"
              stroke-dasharray="${RING_CIRCUMFERENCE.toFixed(3)}"
              stroke-dashoffset="0"
              data-tc-flask-ring
            />
          </svg>
          <span class="nr-tc-flask-icon" aria-hidden="true">${this.renderFlaskSvg()}</span>
          <span class="nr-tc-btn-sub">血瓶</span>
          <span class="nr-tc-flask-badge" data-tc-flask-badge>${FLASK_CONFIG.startCharges}</span>
        </button>

        <button type="button" class="nr-tc-btn nr-tc-btn--dash" data-tc-btn="dash" aria-label="相位冲刺">
          <svg class="nr-tc-ring" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="${RING_RADIUS}" class="nr-tc-ring-track" />
            <circle
              cx="50"
              cy="50"
              r="${RING_RADIUS}"
              class="nr-tc-ring-progress nr-tc-ring-progress--dash"
              stroke-dasharray="${RING_CIRCUMFERENCE.toFixed(3)}"
              stroke-dashoffset="0"
              data-tc-dash-ring
            />
          </svg>
          <span class="nr-tc-btn-label">冲刺</span>
        </button>

        <button type="button" class="nr-tc-btn nr-tc-btn--jump" data-tc-btn="jump" aria-label="跳跃">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 19V5M6 11l6-6 6 6" />
          </svg>
          <span class="nr-tc-btn-label">跳跃</span>
        </button>

        <button type="button" class="nr-tc-btn nr-tc-btn--attack" data-tc-btn="attack" aria-label="攻击与蓄力">
          <svg class="nr-tc-ring" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="${RING_RADIUS}" class="nr-tc-ring-track" />
            <circle
              cx="50"
              cy="50"
              r="${RING_RADIUS}"
              class="nr-tc-ring-progress nr-tc-ring-progress--attack"
              stroke-dasharray="${RING_CIRCUMFERENCE.toFixed(3)}"
              stroke-dashoffset="${RING_CIRCUMFERENCE.toFixed(3)}"
              data-tc-attack-ring
            />
          </svg>
          <span class="nr-tc-btn-label nr-tc-btn-label--lg">攻击</span>
          <span class="nr-tc-btn-sub" data-tc-attack-sub>长按蓄力</span>
        </button>
      </div>
    `;

    this.container.innerHTML = '';
    this.container.appendChild(root);

    this.rootEl = root;
    this.joyZoneEl = root.querySelector<HTMLElement>('[data-tc-joy-zone]')!;
    this.joyBaseEl = root.querySelector<HTMLElement>('[data-tc-joy-base]')!;
    this.joyNubEl = root.querySelector<HTMLElement>('[data-tc-joy-nub]')!;

    this.attackBtnEl = root.querySelector<HTMLButtonElement>('[data-tc-btn="attack"]')!;
    this.attackRingProgressEl = root.querySelector<SVGCircleElement>('[data-tc-attack-ring]')!;
    this.attackSubLabelEl = root.querySelector<HTMLElement>('[data-tc-attack-sub]')!;

    this.jumpBtnEl = root.querySelector<HTMLButtonElement>('[data-tc-btn="jump"]')!;

    this.dashBtnEl = root.querySelector<HTMLButtonElement>('[data-tc-btn="dash"]')!;
    this.dashRingProgressEl = root.querySelector<SVGCircleElement>('[data-tc-dash-ring]')!;

    this.swapBtnEl = root.querySelector<HTMLButtonElement>('[data-tc-btn="swap"]')!;
    this.swapRingProgressEl = root.querySelector<SVGCircleElement>('[data-tc-swap-ring]')!;
    this.swapIconEl = root.querySelector<HTMLElement>('[data-tc-swap-icon]')!;
    this.swapLabelEl = root.querySelector<HTMLElement>('[data-tc-swap-label]')!;

    this.flaskBtnEl = root.querySelector<HTMLButtonElement>('[data-tc-btn="flask"]')!;
    this.flaskRingProgressEl = root.querySelector<SVGCircleElement>('[data-tc-flask-ring]')!;
    this.flaskBadgeEl = root.querySelector<HTMLElement>('[data-tc-flask-badge]')!;

    this.interactBtnEl = root.querySelector<HTMLButtonElement>('[data-tc-btn="interact"]')!;
    this.pauseBtnEl = root.querySelector<HTMLButtonElement>('[data-tc-btn="pause"]')!;

    this.buttonEls.set('attack', this.attackBtnEl);
    this.buttonEls.set('jump', this.jumpBtnEl);
    this.buttonEls.set('dash', this.dashBtnEl);
    this.buttonEls.set('swap', this.swapBtnEl);
    this.buttonEls.set('flask', this.flaskBtnEl);
    this.buttonEls.set('interact', this.interactBtnEl);
    this.buttonEls.set('pause', this.pauseBtnEl);
  }

  private renderBladeSvg(): string {
    return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19l4-4M7 13l4 4M9 15L20 4" /></svg>`;
  }

  private renderHammerSvg(): string {
    return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true"><rect x="4" y="4" width="14" height="6" /><path d="M11 10v10" /></svg>`;
  }

  private renderFlaskSvg(): string {
    return `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h6M10 3v4.5L5.5 16a3 3 0 0 0 2.6 4.5h7.8a3 3 0 0 0 2.6-4.5L14 7.5V3" /><path d="M12 11.5v5M9.5 14h5" /></svg>`;
  }

  // ==========================================================================
  // MULTI-TOUCH POINTER BINDING
  // ==========================================================================

  private bindEvents(): void {
    const add = <T extends EventTarget>(
      target: T,
      type: string,
      listener: EventListenerOrEventListenerObject,
      options?: AddEventListenerOptions,
    ): void => {
      target.addEventListener(type, listener, options);
      this.cleanupFns.push(() => target.removeEventListener(type, listener, options));
    };

    // Detect touch interaction anywhere on window so hybrid devices auto-enable in 'auto' mode
    if (typeof window !== 'undefined') {
      add(
        window,
        'pointerdown',
        ((e: PointerEvent) => {
          if (e.pointerType === 'touch') {
            this.seenTouchPointer = true;
          }
        }) as EventListener,
        { passive: true },
      );

      add(window, 'blur', () => {
        this.resetAllInputs(true);
      });
    }

    // Prevent context menus / double-tap selections on virtual controls
    add(this.rootEl, 'contextmenu', (e) => {
      e.preventDefault();
    });

    // ---- Left Zone: Multi-touch Virtual Joystick ----
    add(this.joyZoneEl, 'pointerdown', ((e: PointerEvent) => {
      if (!this.visible) return;
      if (this.joyPointerId !== null) return;
      e.preventDefault();
      e.stopPropagation();
      this.triggerFirstGesture();
      if (e.pointerType === 'touch') this.seenTouchPointer = true;

      this.joyPointerId = e.pointerId;
      try {
        this.joyZoneEl.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture unsupported
      }

      const zoneRect = this.joyZoneEl.getBoundingClientRect();
      const baseRect = this.joyBaseEl.getBoundingClientRect();
      const baseW = baseRect.width || 112;
      const baseH = baseRect.height || 112;
      this.joyMaxRadius = Math.max(30, Math.min(54, baseW * 0.44));

      // Place floating joystick center smoothly around touch point (clamped cleanly within left zone)
      const padX = baseW * 0.5 + 4;
      const padY = baseH * 0.5 + 4;
      const localX = clamp(e.clientX - zoneRect.left, padX, Math.max(padX, zoneRect.width - padX));
      const localY = clamp(e.clientY - zoneRect.top, padY, Math.max(padY, zoneRect.height - padY));

      this.joyOriginX = zoneRect.left + localX;
      this.joyOriginY = zoneRect.top + localY;

      this.joyBaseEl.classList.add('is-active');
      this.joyBaseEl.style.left = `${localX - baseW * 0.5}px`;
      this.joyBaseEl.style.top = `${localY - baseH * 0.5}px`;
      this.joyBaseEl.style.bottom = 'auto';

      this.updateJoystickFromClient(e.clientX, e.clientY);
    }) as EventListener);

    add(this.joyZoneEl, 'pointermove', ((e: PointerEvent) => {
      if (e.pointerId !== this.joyPointerId) return;
      e.preventDefault();
      this.updateJoystickFromClient(e.clientX, e.clientY);
    }) as EventListener);

    const endJoy = ((e: PointerEvent) => {
      if (e.pointerId !== this.joyPointerId) return;
      e.preventDefault();
      this.releaseJoystick();
      this.emitState();
    }) as EventListener;

    add(this.joyZoneEl, 'pointerup', endJoy);
    add(this.joyZoneEl, 'pointercancel', endJoy);
    add(this.joyZoneEl, 'lostpointercapture', endJoy);

    // ---- Right Zone & Pause: Independent Multi-Touch Buttons ----
    for (const [key, btn] of this.buttonEls.entries()) {
      add(btn, 'pointerdown', ((e: PointerEvent) => {
        if (!this.visible) return;
        if (key === 'interact' && !this.lastHasInteractable) return;
        e.preventDefault();
        e.stopPropagation();
        this.triggerFirstGesture();
        if (e.pointerType === 'touch') this.seenTouchPointer = true;

        try {
          btn.setPointerCapture(e.pointerId);
        } catch {
          // Ignore if capture unsupported
        }
        this.buttonPointers.set(e.pointerId, key);
        this.syncButtonPressedClasses();
        this.emitState();
      }) as EventListener);

      const releaseBtn = ((e: PointerEvent) => {
        if (this.buttonPointers.get(e.pointerId) !== key) return;
        e.preventDefault();
        this.buttonPointers.delete(e.pointerId);
        this.syncButtonPressedClasses();
        this.emitState();
      }) as EventListener;

      add(btn, 'pointerup', releaseBtn);
      add(btn, 'pointercancel', releaseBtn);
      add(btn, 'lostpointercapture', releaseBtn);
    }
  }

  private updateJoystickFromClient(clientX: number, clientY: number): void {
    const dx = clientX - this.joyOriginX;
    const dy = clientY - this.joyOriginY;
    const dist = Math.hypot(dx, dy);
    const maxR = Math.max(24, this.joyMaxRadius);
    const clampedDist = Math.min(dist, maxR);
    const angle = dist > 0.001 ? Math.atan2(dy, dx) : 0;

    const clampedX = Math.cos(angle) * clampedDist;
    const clampedY = Math.sin(angle) * clampedDist;

    const normMag = clampedDist / maxR;
    if (normMag < JOY_DEADZONE) {
      this.axisX = 0;
      this.axisY = 0;
    } else {
      const rescaled = clamp((normMag - JOY_DEADZONE) / (1 - JOY_DEADZONE), 0, 1);
      this.axisX = clamp(Math.cos(angle) * rescaled, -1, 1);
      this.axisY = clamp(Math.sin(angle) * rescaled, -1, 1);
    }

    this.joyNubEl.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0)`;
    const inDropZone = this.axisY > PHYSICS.ANALOG_DROP_THRESHOLD;
    this.joyBaseEl.classList.toggle('is-drop-zone', inDropZone);

    this.emitState();
  }

  private releaseJoystick(): void {
    this.joyPointerId = null;
    this.axisX = 0;
    this.axisY = 0;
    this.joyBaseEl.classList.remove('is-active', 'is-drop-zone');
    this.joyBaseEl.style.left = '';
    this.joyBaseEl.style.top = '';
    this.joyBaseEl.style.bottom = '';
    this.joyNubEl.style.transform = 'translate3d(0px, 0px, 0)';
  }

  private syncButtonPressedClasses(): void {
    const activeKeys = new Set<TouchButtonKey>(this.buttonPointers.values());
    for (const [key, btn] of this.buttonEls.entries()) {
      btn.classList.toggle('is-pressed', activeKeys.has(key));
    }
  }

  private emitState(): void {
    let jump = false;
    let attack = false;
    let dash = false;
    let swap = false;
    let useFlask = false;
    let interact = false;
    let pause = false;

    for (const key of this.buttonPointers.values()) {
      switch (key) {
        case 'jump':
          jump = true;
          break;
        case 'attack':
          attack = true;
          break;
        case 'dash':
          dash = true;
          break;
        case 'swap':
          swap = true;
          break;
        case 'flask':
          useFlask = true;
          break;
        case 'interact':
          interact = true;
          break;
        case 'pause':
          pause = true;
          break;
      }
    }

    const active =
      this.joyPointerId !== null ||
      this.buttonPointers.size > 0 ||
      Math.abs(this.axisX) > 0.01 ||
      Math.abs(this.axisY) > 0.01;

    this.onInput({
      axisX: this.axisX,
      axisY: this.axisY,
      jump,
      attack,
      dash,
      swap,
      useFlask,
      interact,
      pause,
      active,
    });
  }

  private resetAllInputs(emitNeutral: boolean): void {
    const hadAny =
      this.joyPointerId !== null ||
      this.buttonPointers.size > 0 ||
      this.axisX !== 0 ||
      this.axisY !== 0;

    this.releaseJoystick();
    this.buttonPointers.clear();
    this.syncButtonPressedClasses();

    if (emitNeutral && hadAny) {
      this.emitState();
    }
  }

  private computeVisibility(
    phase: GamePhase,
    mode: 'auto' | 'always' | 'off',
  ): boolean {
    // Strictly hide touch controls during all non-playing phases, including v5.0 modals
    // ('title' | 'paused' | 'shop' | 'relic_choice' | 'hub_terminal' | 'forge' | 'codex' | 'keybinds' | 'heat_select' | 'dead' | 'victory')
    if (phase !== 'playing') return false;
    if (mode === 'off') return false;
    if (mode === 'always') return true;
    return this.seenTouchPointer || detectTouchCapable();
  }

  private setVisible(next: boolean, emitNeutralOnHide: boolean): void {
    this.visible = next;
    this.rootEl.style.display = next ? '' : 'none';
    this.container.classList.toggle('is-visible', next);
    this.container.setAttribute('aria-hidden', next ? 'false' : 'true');
    if (!next) {
      this.resetAllInputs(emitNeutralOnHide);
    }
  }

  private triggerFirstGesture(): void {
    if (!this.gestureTriggered) {
      this.gestureTriggered = true;
    }
    this.onFirstGesture?.();
  }
}
