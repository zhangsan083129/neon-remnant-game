import './overlays.css';
import type { EventBus } from '../core/EventBus';
import type { MetaSave } from '../roguelike/MetaSave';
import type {
  AudioMixerController,
  ChargeEvolutionLevel,
  CodexViewContext,
  ControlSettingsController,
  OverclockHeatLevel,
  PauseMenuCallbacks,
  PauseMenuState,
  RelicChoiceModalOptions,
  RelicDef,
  RunSummary,
  ShopItemOffer,
  UINavInput,
  WeaponId,
  WeaponModDef,
  WeaponModId,
} from '../types/game';
import { showCheatDisableConfirm, showCheatEnableConfirm } from './modals/CheatConfirmModal';
import { showCodex } from './modals/CodexModal';
import { showHeatSelector, showHubTerminal } from './modals/HubAndHeatModal';
import { showKeybindSettings } from './modals/KeybindModal';
import {
  type OverlayHost,
  type ShopRerollOptions,
  type TitleOverlayOptions,
} from './modals/modalHelpers';
import { showRelicChoice, showShop, showWeaponForge } from './modals/ShopAndForgeModal';
import {
  showTitleSettingsModal,
  type TitleSettingsModalOptions,
} from './modals/SystemSettingsSection';
import { showEndScreen, showPauseMenu, showRunEnd, showTitle } from './modals/TitleAndEndModal';

export type { ShopRerollOptions, TitleOverlayOptions, TitleSettingsModalOptions };

// ============================================================================
// NEON REMNANT v1.0.0 — Scoped Cyber-Neon DOM Overlays Facade
// (Delegates rendering & interaction to src/ui/modals/* + src/ui/overlays.css)
// ============================================================================

export class Overlays {
  private container: HTMLElement;
  private bus: EventBus;
  private visible = false;
  private touchOnlyMode = false;
  private keyHandler: ((e: KeyboardEvent) => void) | null = null;
  private rawKeyHandler: ((e: KeyboardEvent) => void) | null = null;
  private navHandler: ((nav: UINavInput) => void) | null = null;
  private overlayCleanups: Array<() => void> = [];
  private resetConfirmArmed = false;
  private readonly host: OverlayHost;

  constructor(container: HTMLElement, bus: EventBus) {
    this.container = container;
    this.bus = bus;

    const self = this;
    this.host = {
      container: this.container,
      bus: this.bus,
      get overlayCleanups() {
        return self.overlayCleanups;
      },
      get visible() {
        return self.visible;
      },
      get resetConfirmArmed() {
        return self.resetConfirmArmed;
      },
      set resetConfirmArmed(v: boolean) {
        self.resetConfirmArmed = v;
      },
      clearOverlayCleanups: () => this.clearOverlayCleanups(),
      setKeyHandler: (handler) => this.setKeyHandler(handler),
      setNavHandler: (handler) => this.setNavHandler(handler),
      blurActiveElement: () => this.blurActiveElement(),
      activate: (html) => this.activate(html),
      emitClick: (pitch) => this.emitClick(pitch),
      emitNav: (index) => this.emitNav(index),
      emitConfirm: (kind) => this.emitConfirm(kind),
      isTouchOnlyMode: () => this.touchOnlyMode,
      hide: () => this.hide(),
      showTitle: (hasSave, onStart, opts) => this.showTitle(hasSave, onStart, opts),
      showKeybindSettings: (controls, onClose) => this.showKeybindSettings(controls, onClose),
      showPauseMenu: (audio, state, callbacks, controlSettings) =>
        this.showPauseMenu(audio, state, callbacks, controlSettings),
      showEndScreen: (summary, onReturnHub, extra) =>
        this.showEndScreen(summary, onReturnHub, extra),
    };
  }

  public setTouchOnlyMode(touchOnly: boolean): void {
    const next = Boolean(touchOnly);
    if (next === this.touchOnlyMode) return;
    this.touchOnlyMode = next;
    this.container.classList.toggle('nr-touch-only', next);
  }

  public isTouchOnlyMode(): boolean {
    return this.touchOnlyMode;
  }

  /**
   * Handles Android hardware/gesture back button when a modal is visible.
   * Returns true if the current modal consumed the back action.
   */
  public triggerBackAction(): boolean {
    if (!this.visible) return false;
    if (this.rawKeyHandler) {
      const synthEvent = new KeyboardEvent('keydown', {
        code: 'Escape',
        key: 'Escape',
        cancelable: true,
      });
      this.rawKeyHandler(synthEvent);
      return true;
    }
    if (this.navHandler) {
      this.navHandler({
        up: false,
        down: false,
        left: false,
        right: false,
        confirm: false,
        cancel: true,
        pause: false,
        activeDevice: 'touch',
      });
      return true;
    }
    return false;
  }

  private clearOverlayCleanups(): void {
    const cleanups = this.overlayCleanups;
    this.overlayCleanups = [];
    for (const fn of cleanups) {
      try {
        fn();
      } catch {
        // Ignore cleanup errors
      }
    }
  }

  private setKeyHandler(handler: ((e: KeyboardEvent) => void) | null): void {
    if (this.keyHandler) {
      window.removeEventListener('keydown', this.keyHandler);
      this.keyHandler = null;
    }
    this.rawKeyHandler = handler;
    if (handler) {
      this.keyHandler = (e: KeyboardEvent) => {
        if (e.repeat) return;
        handler(e);
      };
      window.addEventListener('keydown', this.keyHandler);
    }
  }

  private setNavHandler(handler: ((nav: UINavInput) => void) | null): void {
    this.navHandler = handler;
  }

  public handleNavInput(nav: UINavInput): void {
    if (!this.visible || !this.navHandler) return;
    if (
      !nav.up &&
      !nav.down &&
      !nav.left &&
      !nav.right &&
      !nav.confirm &&
      !nav.cancel &&
      !nav.pause &&
      !nav.tabPrev &&
      !nav.tabNext
    ) {
      return;
    }
    this.navHandler(nav);
  }

  private blurActiveElement(): void {
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }

  private activate(html: string): void {
    this.blurActiveElement();
    this.container.innerHTML = html;
    this.container.classList.add('active');
    this.visible = true;
  }

  private emitClick(pitch = 1.0): void {
    this.bus.emit('audio:ui_click', { pitch });
  }

  private emitNav(index: number): void {
    this.bus.emit('audio:ui_nav', { index });
  }

  private emitConfirm(kind: 'relic' | 'shop' | 'upgrade' | 'default'): void {
    this.bus.emit('audio:ui_confirm', { kind });
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public hide(): void {
    this.setKeyHandler(null);
    this.setNavHandler(null);
    this.clearOverlayCleanups();
    this.resetConfirmArmed = false;
    this.container.innerHTML = '';
    this.container.classList.remove('active');
    this.visible = false;
  }

  public showTitle(hasSave: boolean, onStart: () => void, opts?: TitleOverlayOptions): void {
    showTitle(this.host, hasSave, onStart, opts);
  }

  public showRelicChoice(
    choices: RelicDef[],
    onPick: (relic: RelicDef) => void,
    options?:
      | string
      | (RelicChoiceModalOptions & {
          onPickWeaponUpgrade?: (weaponId: WeaponId) => void;
        }),
  ): void {
    showRelicChoice(this.host, choices, onPick, options);
  }

  public showHubTerminal(
    metaSave: MetaSave,
    onChanged: () => void,
    onClose: () => void,
    onOpenCodex?: () => void,
  ): void {
    showHubTerminal(this.host, metaSave, onChanged, onClose, onOpenCodex);
  }

  public showShop(
    offers: ShopItemOffer[],
    getShards: () => number,
    onBuy: (offer: ShopItemOffer) => boolean,
    onClose: () => void,
    rerollOpts?: ShopRerollOptions,
  ): void {
    showShop(this.host, offers, getShards, onBuy, onClose, rerollOpts);
  }

  public showWeaponForge(
    shards: number,
    mods: WeaponModDef[],
    ownedModIds: ReadonlySet<WeaponModId>,
    onForge: (modId: WeaponModId) => boolean,
    onClose: () => void,
    currentChargeLevel: ChargeEvolutionLevel = 1,
  ): void {
    showWeaponForge(this.host, shards, mods, ownedModIds, onForge, onClose, currentChargeLevel);
  }

  public showHeatSelector(
    currentHeat: OverclockHeatLevel,
    highestCleared: number,
    onLaunch: (heat: OverclockHeatLevel) => void,
    onCancel: () => void,
  ): void {
    showHeatSelector(this.host, currentHeat, highestCleared, onLaunch, onCancel);
  }

  public showKeybindSettings(controls: ControlSettingsController, onClose: () => void): void {
    showKeybindSettings(this.host, controls, onClose);
  }

  public showCodex(ctx: CodexViewContext, onClose: () => void): void {
    showCodex(this.host, ctx, onClose);
  }

  public showRunEnd(
    summary: RunSummary,
    onReturnHub: () => void,
    extra?: { chargeLevel?: ChargeEvolutionLevel },
  ): void {
    showRunEnd(this.host, summary, onReturnHub, extra);
  }

  public showEndScreen(
    summary: RunSummary,
    onReturnHub: () => void,
    extra?: { chargeLevel?: ChargeEvolutionLevel },
  ): void {
    showEndScreen(this.host, summary, onReturnHub, extra);
  }

  public showPauseMenu(
    audio: AudioMixerController,
    state: PauseMenuState,
    callbacks: PauseMenuCallbacks,
    controlSettings?: ControlSettingsController,
  ): void {
    showPauseMenu(this.host, audio, state, callbacks, controlSettings);
  }

  public showSystemSettings(opts: TitleSettingsModalOptions): void {
    showTitleSettingsModal(this.host, opts);
  }

  public showCheatEnableConfirm(onConfirm: () => void, onCancel: () => void): void {
    showCheatEnableConfirm(this.host, onConfirm, onCancel);
  }

  public showCheatDisableConfirm(onConfirm: () => void, onCancel: () => void): void {
    showCheatDisableConfirm(this.host, onConfirm, onCancel);
  }
}
