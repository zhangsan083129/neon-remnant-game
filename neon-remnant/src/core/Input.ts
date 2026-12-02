import {
  BINDABLE_ACTION_LABELS,
  BINDABLE_ACTION_ORDER,
  DEFAULT_GAMEPAD_BINDINGS,
  DEFAULT_KEY_BINDINGS,
  GAMEPAD_BINDABLE_ACTIONS,
  GAMEPAD_BUTTON_INDEX,
  GAMEPAD_BUTTON_LABELS,
  GAMEPAD_BUTTON_ORDER,
  KEYBINDS_STORAGE_KEY,
  PHYSICS,
  PRESET_KEY_BINDINGS,
  RESERVED_KEY_CODES,
  mouseButtonToCode,
} from './Config';
import type { EventBus } from './EventBus';
import type {
  BindableAction,
  BindingSlot,
  ControlSettings,
  ControlSettingsController,
  GamepadBindSwapResult,
  GamepadBindableAction,
  GamepadBindingsConfig,
  GamepadButtonId,
  InputDeviceKind,
  InputState,
  KeyBindingsConfig,
  KeybindPresetId,
  KeybindSwapResult,
  TouchScalePreset,
  UINavInput,
} from '../types/game';

export interface DebugInputTriggers {
  toggleDebug: boolean;
  unlockAllAbilities: boolean;
  warpBeforeBoss: boolean;
  fullHeal: boolean;
  toggleMute: boolean;
}

export interface VirtualTouchInput {
  axisX: number;
  axisY: number;
  jump: boolean;
  attack: boolean;
  dash: boolean;
  swap: boolean;
  useFlask: boolean;
  interact: boolean;
  pause: boolean;
  active: boolean;
}

export interface InputOptions {
  onFirstGesture?: () => void;
  canvasEl?: HTMLElement;
  bus?: EventBus;
}

interface GamepadSnapshot {
  connected: boolean;
  name: string;
  stickX: number;
  stickY: number;
  dpadUp: boolean;
  dpadDown: boolean;
  dpadLeft: boolean;
  dpadRight: boolean;
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  downDrop: boolean;
  jump: boolean;
  attack: boolean;
  dash: boolean;
  swap: boolean;
  useFlask: boolean;
  interact: boolean;
  pause: boolean;
  uiConfirm: boolean;
  uiCancel: boolean;
  uiTabPrev: boolean;
  uiTabNext: boolean;
  anyActive: boolean;
}

interface GamepadButtonEdges {
  jump: boolean;
  attack: boolean;
  dash: boolean;
  swap: boolean;
  useFlask: boolean;
  interact: boolean;
  pause: boolean;
  downDrop: boolean;
}

interface UINavRepeatState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  confirm: boolean;
  cancel: boolean;
  pause: boolean;
  tabPrev: boolean;
  tabNext: boolean;
  nextRepeatAt: {
    up: number;
    down: number;
    left: number;
    right: number;
  };
}

interface StoredKeybindsPayload {
  version: number;
  keyboard?: Partial<Record<BindableAction, [string | null, string | null]>>;
  gamepad?: Partial<Record<GamepadBindableAction, GamepadButtonId>>;
}

const CONTROLS_STORAGE_KEY = 'neon_remnant_controls_v4';

function detectPrimaryTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const coarse =
      typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    const fine =
      typeof window.matchMedia === 'function' && window.matchMedia('(pointer: fine)').matches;
    if (coarse && !fine) return true;
  } catch {
    // Ignore unsupported matchMedia
  }
  if (typeof navigator !== 'undefined') {
    const ua = navigator.userAgent || '';
    if ((navigator.maxTouchPoints ?? 0) > 0 && /Android|iPhone|iPad|iPod|Mobile/i.test(ua)) {
      return true;
    }
  }
  return false;
}
const KEYBINDS_STORAGE_VERSION = 8;
const STICK_DEADZONE = 0.22;
const STICK_DIR_THRESHOLD = 0.32;
const STICK_UI_THRESHOLD = 0.48;
const LINUX_DPAD_AXIS_THRESHOLD = 0.5;
const TRIGGER_THRESHOLD = 0.35;
const UI_NAV_REPEAT_INITIAL_MS = 220;
const UI_NAV_REPEAT_INTERVAL_MS = 180;
const UI_NAV_REENTRY_GAP_MS = 240;

const PREVENT_DEFAULT_CODES = new Set<string>([
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'F1',
  'F2',
  'F3',
  'F4',
  'F5',
]);

const VALID_ACTIONS = new Set<BindableAction>(BINDABLE_ACTION_ORDER);
const VALID_GAMEPAD_ACTIONS = new Set<GamepadBindableAction>(GAMEPAD_BINDABLE_ACTIONS);
const VALID_GAMEPAD_BUTTONS = new Set<GamepadButtonId>(GAMEPAD_BUTTON_ORDER);

const FALLBACK_KEY_POOL: readonly string[] = [
  'KeyR',
  'KeyH',
  'KeyF',
  'KeyV',
  'KeyG',
  'KeyT',
  'KeyB',
  'KeyC',
  'KeyZ',
  'KeyX',
  'KeyY',
  'KeyN',
  'KeyU',
  'KeyI',
  'KeyO',
  'KeyP',
  'KeyL',
  'Digit1',
  'Digit2',
  'Digit3',
  'Digit4',
  'Digit5',
  'Tab',
  'Backquote',
  'BracketLeft',
  'BracketRight',
  'Semicolon',
  'Comma',
  'Period',
  'Slash',
  'KeyA',
  'KeyD',
  'KeyW',
  'KeyS',
  'Space',
  'KeyJ',
  'KeyK',
  'KeyQ',
  'KeyE',
  'Escape',
];

/** Ergonomic fallback order when migrating legacy saves whose default flask keys (KeyR/KeyH) are occupied */
const FLASK_FALLBACK_KEY_POOL: readonly string[] = [
  'KeyR',
  'KeyH',
  'KeyF',
  'KeyV',
  'KeyG',
  'KeyT',
  'Digit1',
  'Digit2',
  'Digit3',
  'Digit4',
  'KeyB',
  'KeyC',
  'KeyZ',
  'KeyX',
  'Tab',
  'Backquote',
  ...FALLBACK_KEY_POOL,
];

/** Ergonomic fallback button order when migrating legacy gamepad saves where LB is already occupied */
const FLASK_FALLBACK_GAMEPAD_POOL: readonly GamepadButtonId[] = [
  'LB',
  'RB',
  'LT',
  'RT',
  'Back',
  'L3',
  'R3',
  'Y',
  'B',
  'X',
  'A',
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function cloneKeyBindings(src: KeyBindingsConfig): KeyBindingsConfig {
  return {
    move_left: [src.move_left[0], src.move_left[1]],
    move_right: [src.move_right[0], src.move_right[1]],
    move_up: [src.move_up[0], src.move_up[1]],
    move_down: [src.move_down[0], src.move_down[1]],
    jump: [src.jump[0], src.jump[1]],
    attack: [src.attack[0], src.attack[1]],
    dash: [src.dash[0], src.dash[1]],
    swap_weapon: [src.swap_weapon[0], src.swap_weapon[1]],
    use_flask: [src.use_flask[0], src.use_flask[1]],
    interact: [src.interact[0], src.interact[1]],
    pause: [src.pause[0], src.pause[1]],
  };
}

function cloneGamepadBindings(src: GamepadBindingsConfig): GamepadBindingsConfig {
  return {
    jump: src.jump,
    attack: src.attack,
    dash: src.dash,
    swap_weapon: src.swap_weapon,
    use_flask: src.use_flask,
    interact: src.interact,
  };
}

function isValidBindCode(code: unknown): code is string {
  return (
    typeof code === 'string' &&
    code.trim().length > 0 &&
    !RESERVED_KEY_CODES.has(code)
  );
}

function createEmptyTouchState(): VirtualTouchInput {
  return {
    axisX: 0,
    axisY: 0,
    jump: false,
    attack: false,
    dash: false,
    swap: false,
    useFlask: false,
    interact: false,
    pause: false,
    active: false,
  };
}

function createEmptyGamepadSnapshot(): GamepadSnapshot {
  return {
    connected: false,
    name: '',
    stickX: 0,
    stickY: 0,
    dpadUp: false,
    dpadDown: false,
    dpadLeft: false,
    dpadRight: false,
    left: false,
    right: false,
    up: false,
    down: false,
    downDrop: false,
    jump: false,
    attack: false,
    dash: false,
    swap: false,
    useFlask: false,
    interact: false,
    pause: false,
    uiConfirm: false,
    uiCancel: false,
    uiTabPrev: false,
    uiTabNext: false,
    anyActive: false,
  };
}

function isBtnPressed(btn: GamepadButton | undefined, threshold = 0.5): boolean {
  return Boolean(btn && (btn.pressed || btn.value > threshold));
}

function isTriggerPressed(
  btn: GamepadButton | undefined,
  threshold = TRIGGER_THRESHOLD,
): boolean {
  return Boolean(btn && (btn.value > threshold || btn.pressed));
}

function isGamepadButtonPressed(
  buttons: readonly GamepadButton[],
  buttonId: GamepadButtonId,
): boolean {
  const idx = GAMEPAD_BUTTON_INDEX[buttonId];
  if (idx === undefined) return false;
  if (buttonId === 'LT' || buttonId === 'RT') {
    return isTriggerPressed(buttons[idx], TRIGGER_THRESHOLD);
  }
  return isBtnPressed(buttons[idx]);
}

function isIgnoredUiTarget(target: EventTarget | null): boolean {
  if (typeof Element === 'undefined' || !(target instanceof Element)) return false;
  return Boolean(target.closest('#ui-overlay, #touch-controls'));
}

function isTextInputTarget(target: EventTarget | null): boolean {
  if (typeof HTMLInputElement !== 'undefined' && target instanceof HTMLInputElement) {
    return target.type !== 'range' && target.type !== 'button' && target.type !== 'checkbox';
  }
  if (typeof HTMLTextAreaElement !== 'undefined' && target instanceof HTMLTextAreaElement) {
    return true;
  }
  return false;
}

function formatKeyCodeLabel(code: string | null): string {
  if (!code) return '未绑定';
  switch (code) {
    case 'Mouse0':
      return '左键';
    case 'Mouse1':
      return '右键';
    case 'Mouse2':
      return '中键';
    case 'Mouse3':
      return '侧键1';
    case 'Mouse4':
      return '侧键2';
    case 'Space':
      return 'SPACE';
    case 'Escape':
      return 'ESC';
    case 'Enter':
    case 'NumpadEnter':
      return 'ENTER';
    case 'Tab':
      return 'TAB';
    case 'Backspace':
      return 'BKSP';
    case 'Delete':
      return 'DEL';
    case 'CapsLock':
      return 'CAPS';
    case 'ShiftLeft':
      return 'SHIFT';
    case 'ShiftRight':
      return 'R-SHIFT';
    case 'ControlLeft':
      return 'CTRL';
    case 'ControlRight':
      return 'R-CTRL';
    case 'AltLeft':
      return 'ALT';
    case 'AltRight':
      return 'R-ALT';
    case 'ArrowLeft':
      return '←';
    case 'ArrowRight':
      return '→';
    case 'ArrowUp':
      return '↑';
    case 'ArrowDown':
      return '↓';
    case 'Minus':
      return '-';
    case 'Equal':
      return '=';
    case 'BracketLeft':
      return '[';
    case 'BracketRight':
      return ']';
    case 'Backslash':
      return '\\';
    case 'Semicolon':
      return ';';
    case 'Quote':
      return "'";
    case 'Comma':
      return ',';
    case 'Period':
      return '.';
    case 'Slash':
      return '/';
    case 'Backquote':
      return '`';
    default:
      break;
  }

  const keyMatch = /^Key([A-Z])$/.exec(code);
  if (keyMatch) return keyMatch[1];

  const digitMatch = /^Digit([0-9])$/.exec(code);
  if (digitMatch) return digitMatch[1];

  const numpadMatch = /^Numpad([0-9])$/.exec(code);
  if (numpadMatch) return `NUM${numpadMatch[1]}`;

  return code.toUpperCase();
}

/**
 * Multi-device input manager (Keyboard + Mouse + Standard/Linux Gamepad + Multi-Touch Virtual Gamepad)
 * with v5.0 full dual-slot custom keybindings, gamepad remapping, auto-swap anti-softlock,
 * and capture-mode safety.
 */
export class Input implements ControlSettingsController {
  private held = new Set<string>();
  private heldMouse = new Set<string>();

  // Queued edge triggers (keyboard, mouse, and virtual touch)
  private downPressedQueue = false;
  private jumpPressedQueue = false;
  private jumpReleasedQueue = false;
  private attackPressedQueue = false;
  private attackReleasedQueue = false;
  private dashPressedQueue = false;
  private swapWeaponPressedQueue = false;
  private useFlaskPressedQueue = false;
  private interactPressedQueue = false;
  private pausePressedQueue = false;
  private slowMoTogglePressedQueue = false;

  private debugQueue: DebugInputTriggers = {
    toggleDebug: false,
    unlockAllAbilities: false,
    warpBeforeBoss: false,
    fullHeal: false,
    toggleMute: false,
  };

  private gestureUnlocked = false;
  private onFirstGesture?: () => void;
  private canvasEl?: HTMLElement;
  private bus?: EventBus;
  private unsubscribers: Array<() => void> = [];

  // Multi-device, control settings & v5.0 custom keybinds state
  private settings: ControlSettings;
  private keyBindings: KeyBindingsConfig;
  private gamepadBindings: GamepadBindingsConfig;
  private captureMode = false;
  private bindingsListeners = new Set<() => void>();

  private activeDevice: InputDeviceKind = detectPrimaryTouchDevice() ? 'touch' : 'keyboard';
  private gamepadConnected = false;
  private gamepadName = '';
  private lastMobileHapticMs = 0;

  // Virtual touch state
  private touchState: VirtualTouchInput = createEmptyTouchState();

  // Previous gamepad state for gameplay edge synthesis
  private prevGpGameplay: GamepadButtonEdges = {
    jump: false,
    attack: false,
    dash: false,
    swap: false,
    useFlask: false,
    interact: false,
    pause: false,
    downDrop: false,
  };

  // Previous gamepad state for UI modal traversal (with repeat timers)
  private prevGpUI: UINavRepeatState = {
    up: false,
    down: false,
    left: false,
    right: false,
    confirm: false,
    cancel: false,
    pause: false,
    tabPrev: false,
    tabNext: false,
    nextRepeatAt: { up: 0, down: 0, left: 0, right: 0 },
  };
  private lastUiNavPollMs = -1;

  constructor(opts?: InputOptions) {
    this.onFirstGesture = opts?.onFirstGesture;
    this.canvasEl = opts?.canvasEl;
    this.bus = opts?.bus;
    this.settings = this.loadSettings();

    const loadedBinds = this.loadKeybinds();
    this.keyBindings = loadedBinds.keyboard;
    this.gamepadBindings = loadedBinds.gamepad;

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.handleKeyDown);
      window.addEventListener('keyup', this.handleKeyUp);
      window.addEventListener('blur', this.handleBlur);
      window.addEventListener('pointerdown', this.handlePointerDown);
      window.addEventListener('pointerup', this.handlePointerUp);
      window.addEventListener('pointercancel', this.handlePointerCancel);
      window.addEventListener('gamepadconnected', this.handleGamepadConnected);
      window.addEventListener('gamepaddisconnected', this.handleGamepadDisconnected);
    }

    if (this.canvasEl) {
      this.canvasEl.addEventListener('contextmenu', this.handleContextMenu);
    }

    if (this.bus) {
      this.unsubscribers.push(
        this.bus.on('input:rumble', (e) => {
          this.triggerRumble(e.weak, e.strong, e.durationMs);
        }),
      );
    }

    // Probe any already-attached gamepad on startup
    this.syncGamepadConnection(false);
  }

  public destroy(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.handleKeyDown);
      window.removeEventListener('keyup', this.handleKeyUp);
      window.removeEventListener('blur', this.handleBlur);
      window.removeEventListener('pointerdown', this.handlePointerDown);
      window.removeEventListener('pointerup', this.handlePointerUp);
      window.removeEventListener('pointercancel', this.handlePointerCancel);
      window.removeEventListener('gamepadconnected', this.handleGamepadConnected);
      window.removeEventListener('gamepaddisconnected', this.handleGamepadDisconnected);
    }
    if (this.canvasEl) {
      this.canvasEl.removeEventListener('contextmenu', this.handleContextMenu);
    }
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers = [];
    this.bindingsListeners.clear();
  }

  // ==========================================================================
  // ControlSettingsController IMPLEMENTATION
  // ==========================================================================

  public getSettings(): ControlSettings {
    return { ...this.settings };
  }

  public setRumbleEnabled(enabled: boolean): void {
    const next = Boolean(enabled);
    if (this.settings.rumbleEnabled === next) return;
    this.settings.rumbleEnabled = next;
    this.saveSettings();
  }

  public setTouchControlsMode(mode: 'auto' | 'always' | 'off'): void {
    if (mode !== 'auto' && mode !== 'always' && mode !== 'off') return;
    if (this.settings.touchControlsMode === mode) return;
    this.settings.touchControlsMode = mode;
    this.saveSettings();
  }

  public setTouchScale(scale: TouchScalePreset): void {
    if (scale !== 'compact' && scale !== 'normal' && scale !== 'large') return;
    if (this.settings.touchScale === scale) return;
    this.settings.touchScale = scale;
    this.saveSettings();
  }

  public getActiveDevice(): InputDeviceKind {
    return this.activeDevice;
  }

  public isGamepadConnected(): boolean {
    return this.gamepadConnected;
  }

  public getGamepadName(): string {
    return this.gamepadName;
  }

  // ==========================================================================
  // v5.0 FULL CUSTOM KEYBIND & GAMEPAD REMAP API
  // ==========================================================================

  public getKeyBindings(): KeyBindingsConfig {
    return cloneKeyBindings(this.keyBindings);
  }

  public setKeyBinding(
    action: BindableAction,
    slot: 0 | 1,
    code: string | null,
  ): KeybindSwapResult {
    if (!VALID_ACTIONS.has(action) || (slot !== 0 && slot !== 1)) {
      return {
        success: false,
        reason: 'invalid',
        message: '无效的按键操作或槽位',
      };
    }

    if (code === null) {
      if (slot === 0) {
        return {
          success: false,
          reason: 'empty_primary',
          message: '主按键不可清空',
        };
      }
      if (this.keyBindings[action][1] === null) {
        return { success: true, message: '副按键已为空' };
      }
      this.keyBindings[action][1] = null;
      this.saveKeybinds();
      this.notifyBindingsChanged();
      return {
        success: true,
        message: `已清空「${BINDABLE_ACTION_LABELS[action]}」副按键`,
      };
    }

    if (typeof code !== 'string' || code.trim().length === 0) {
      return {
        success: false,
        reason: 'invalid',
        message: '无效的按键代码',
      };
    }

    if (RESERVED_KEY_CODES.has(code)) {
      return {
        success: false,
        reason: 'reserved',
        message: 'F1~F5 为系统调试保留键，不可绑定',
      };
    }

    const currentSlotCode = this.keyBindings[action][slot];
    if (currentSlotCode === code) {
      return {
        success: true,
        message: `「${BINDABLE_ACTION_LABELS[action]}」已绑定为 ${this.getCodeDisplayLabel(code)}`,
      };
    }

    // Check conflict within the same action's sibling slot
    const siblingSlot: 0 | 1 = slot === 0 ? 1 : 0;
    if (this.keyBindings[action][siblingSlot] === code) {
      if (currentSlotCode !== null) {
        this.keyBindings[action][slot] = code;
        this.keyBindings[action][siblingSlot] = currentSlotCode;
      } else if (slot === 1) {
        // Attempting to assign the action's primary key onto an empty secondary slot:
        // keep primary non-null and secondary null.
        return {
          success: true,
          message: `${this.getCodeDisplayLabel(code)} 已是「${BINDABLE_ACTION_LABELS[action]}」的主按键`,
        };
      }
      this.saveKeybinds();
      this.notifyBindingsChanged();
      return {
        success: true,
        swappedAction: action,
        swappedSlot: siblingSlot,
        swappedCode: this.keyBindings[action][siblingSlot],
        message: `已互换「${BINDABLE_ACTION_LABELS[action]}」主副键位`,
      };
    }

    // Search all other actions for conflicts (Auto-Swap + Anti-Softlock)
    let conflictAction: BindableAction | undefined;
    let conflictSlot: 0 | 1 | undefined;
    for (const otherAction of BINDABLE_ACTION_ORDER) {
      if (otherAction === action) continue;
      const pair = this.keyBindings[otherAction];
      if (pair[0] === code) {
        conflictAction = otherAction;
        conflictSlot = 0;
        break;
      }
      if (pair[1] === code) {
        conflictAction = otherAction;
        conflictSlot = 1;
        break;
      }
    }

    if (conflictAction !== undefined && conflictSlot !== undefined) {
      let swappedCode: string | null = currentSlotCode;

      if (currentSlotCode !== null) {
        this.keyBindings[action][slot] = code;
        this.keyBindings[conflictAction][conflictSlot] = currentSlotCode;
        swappedCode = currentSlotCode;
      } else if (conflictSlot === 1) {
        // Moving another action's secondary key into our empty secondary slot
        this.keyBindings[action][1] = code;
        this.keyBindings[conflictAction][1] = null;
        swappedCode = null;
      } else {
        // currentSlotCode === null (slot === 1) AND conflictSlot === 0:
        // Never leave conflictAction with an empty primary slot!
        const conflictSecondary = this.keyBindings[conflictAction][1];
        if (conflictSecondary !== null) {
          this.keyBindings[action][1] = code;
          this.keyBindings[conflictAction][0] = conflictSecondary;
          this.keyBindings[conflictAction][1] = null;
          swappedCode = conflictSecondary;
        } else {
          // Promote swap with our own primary slot (action, 0)
          const ownPrimary = this.keyBindings[action][0];
          this.keyBindings[conflictAction][0] = ownPrimary;
          this.keyBindings[action][0] = code;
          this.keyBindings[action][1] = null;
          swappedCode = ownPrimary;
        }
      }

      this.saveKeybinds();
      this.notifyBindingsChanged();

      const targetLabel = BINDABLE_ACTION_LABELS[action];
      const otherLabel = BINDABLE_ACTION_LABELS[conflictAction];
      const newKeyText = this.getCodeDisplayLabel(code);
      const swapText =
        swappedCode !== null
          ? `「${otherLabel}」已自动调整为 ${this.getCodeDisplayLabel(swappedCode)}`
          : `「${otherLabel}」副键已清空`;

      return {
        success: true,
        swappedAction: conflictAction,
        swappedSlot: conflictSlot,
        swappedCode,
        message: `「${targetLabel}」已绑定 ${newKeyText}，${swapText}`,
      };
    }

    // No conflict — bind directly
    this.keyBindings[action][slot] = code;
    this.saveKeybinds();
    this.notifyBindingsChanged();

    return {
      success: true,
      message: `「${BINDABLE_ACTION_LABELS[action]}」已绑定为 ${this.getCodeDisplayLabel(code)}`,
    };
  }

  public applyKeybindPreset(preset: KeybindPresetId): void {
    const presetConfig = PRESET_KEY_BINDINGS[preset];
    if (!presetConfig) return;
    this.keyBindings = cloneKeyBindings(presetConfig);
    this.saveKeybinds();
    this.notifyBindingsChanged(preset);
  }

  public resetKeyBindings(): void {
    this.keyBindings = cloneKeyBindings(DEFAULT_KEY_BINDINGS);
    this.saveKeybinds();
    this.notifyBindingsChanged('wasd_default');
  }

  public getGamepadBindings(): GamepadBindingsConfig {
    return cloneGamepadBindings(this.gamepadBindings);
  }

  public setGamepadBinding(
    action: GamepadBindableAction,
    button: GamepadButtonId,
  ): GamepadBindSwapResult {
    if (!VALID_GAMEPAD_ACTIONS.has(action) || !VALID_GAMEPAD_BUTTONS.has(button)) {
      return {
        success: false,
        message: '无效的手柄操作或按键',
      };
    }

    const oldButton = this.gamepadBindings[action];
    if (oldButton === button) {
      return {
        success: true,
        message: `「${BINDABLE_ACTION_LABELS[action]}」手柄按键已是 [${this.getGamepadButtonLabel(button)}]`,
      };
    }

    let conflictAction: GamepadBindableAction | undefined;
    for (const otherAction of GAMEPAD_BINDABLE_ACTIONS) {
      if (otherAction !== action && this.gamepadBindings[otherAction] === button) {
        conflictAction = otherAction;
        break;
      }
    }

    this.gamepadBindings[action] = button;
    if (conflictAction) {
      this.gamepadBindings[conflictAction] = oldButton;
    }

    this.saveKeybinds();
    this.notifyBindingsChanged();

    if (conflictAction) {
      return {
        success: true,
        swappedAction: conflictAction,
        swappedButton: oldButton,
        message: `「${BINDABLE_ACTION_LABELS[action]}」设为 [${this.getGamepadButtonLabel(button)}]，与「${BINDABLE_ACTION_LABELS[conflictAction]}」互换为 [${this.getGamepadButtonLabel(oldButton)}]`,
      };
    }

    return {
      success: true,
      message: `「${BINDABLE_ACTION_LABELS[action]}」手柄按键已设为 [${this.getGamepadButtonLabel(button)}]`,
    };
  }

  public resetGamepadBindings(): void {
    this.gamepadBindings = cloneGamepadBindings(DEFAULT_GAMEPAD_BINDINGS);
    this.saveKeybinds();
    this.notifyBindingsChanged();
  }

  public setCaptureMode(active: boolean): void {
    const next = Boolean(active);
    if (this.captureMode === next) return;
    this.captureMode = next;
    // Clear live held inputs and resync gamepad edge snapshots so captured keys/buttons never leak
    this.clearState();
  }

  public isCaptureMode(): boolean {
    return this.captureMode;
  }

  public getCodeDisplayLabel(code: string | null): string {
    return formatKeyCodeLabel(code);
  }

  public getGamepadButtonLabel(button: GamepadButtonId): string {
    return GAMEPAD_BUTTON_LABELS[button] ?? button;
  }

  public getActionDisplayLabel(
    action: BindableAction,
    device?: InputDeviceKind,
  ): string {
    const target = device ?? this.activeDevice;
    if (target === 'touch') {
      switch (action) {
        case 'move_left':
        case 'move_right':
        case 'move_up':
        case 'move_down':
          return '摇杆';
        case 'jump':
          return '跳跃';
        case 'attack':
          return '攻击';
        case 'dash':
          return '冲刺';
        case 'swap_weapon':
          return '切';
        case 'use_flask':
          return '血瓶';
        case 'interact':
          return '交互';
        case 'pause':
          return '暂停';
      }
    }

    if (target === 'gamepad') {
      switch (action) {
        case 'move_left':
          return '←/摇杆';
        case 'move_right':
          return '→/摇杆';
        case 'move_up':
          return '↑/摇杆';
        case 'move_down':
          return '↓/摇杆';
        case 'pause':
          return 'START';
        case 'jump':
        case 'attack':
        case 'dash':
        case 'swap_weapon':
        case 'use_flask':
        case 'interact':
          return this.getGamepadButtonLabel(this.gamepadBindings[action]);
      }
    }

    const slot = this.keyBindings[action];
    return this.getCodeDisplayLabel(slot ? slot[0] : null);
  }

  public getControlHintSummary(device?: InputDeviceKind): string {
    const target = device ?? this.activeDevice;
    if (target === 'touch') {
      return '左摇杆移动/下推下穿 · 触控键 攻击/蓄力/跳跃/冲刺/切武/血瓶';
    }

    if (target === 'gamepad') {
      const jump = this.getGamepadButtonLabel(this.gamepadBindings.jump);
      const atk = this.getGamepadButtonLabel(this.gamepadBindings.attack);
      const dash = this.getGamepadButtonLabel(this.gamepadBindings.dash);
      const swap = this.getGamepadButtonLabel(this.gamepadBindings.swap_weapon);
      const flask = this.getGamepadButtonLabel(this.gamepadBindings.use_flask);
      const inter = this.getGamepadButtonLabel(this.gamepadBindings.interact);
      return `左摇杆/十字键 移动 · 下推下穿 · [${jump}] 跳 · [${atk}] 斩/蓄力 · [${dash}] 冲刺 · [${swap}] 切武 · [${flask}] 血瓶 · [${inter}] 交互 · [START] 暂停`;
    }

    const ml = this.keyBindings.move_left[0];
    const mr = this.keyBindings.move_right[0];
    const mu = this.keyBindings.move_up[0];
    const md = this.keyBindings.move_down[0];

    let moveText: string;
    if (ml === 'KeyA' && mr === 'KeyD' && mu === 'KeyW' && md === 'KeyS') {
      moveText = 'WASD';
    } else if (
      ml === 'ArrowLeft' &&
      mr === 'ArrowRight' &&
      mu === 'ArrowUp' &&
      md === 'ArrowDown'
    ) {
      moveText = '←↑↓→';
    } else {
      moveText = `${this.getCodeDisplayLabel(ml)}/${this.getCodeDisplayLabel(mr)}/${this.getCodeDisplayLabel(mu)}/${this.getCodeDisplayLabel(md)}`;
    }

    const formatPair = (action: BindableAction): string => {
      const [p, s] = this.keyBindings[action];
      const pLabel = this.getCodeDisplayLabel(p);
      if (!s) return pLabel;
      const sLabel = this.getCodeDisplayLabel(s);
      return `${pLabel}/${sLabel}`;
    };

    const downText = formatPair('move_down');
    const jumpText = formatPair('jump');
    const atkText = formatPair('attack');
    const dashText = formatPair('dash');
    const swapText = formatPair('swap_weapon');
    const flaskText = formatPair('use_flask');
    const interactText = this.getActionDisplayLabel('interact', 'keyboard');
    const pauseText = this.getActionDisplayLabel('pause', 'keyboard');

    return `${moveText} 移动 · ${downText} 下穿 · ${jumpText} 跳 · ${atkText} 斩/蓄力 · ${dashText} 冲刺 · ${swapText} 切武 · ${flaskText} 血瓶 · ${interactText} 交互 · ${pauseText} 暂停`;
  }

  public onBindingsChanged(listener: () => void): () => void {
    this.bindingsListeners.add(listener);
    return () => {
      this.bindingsListeners.delete(listener);
    };
  }

  // ==========================================================================
  // HAPTIC RUMBLE FEEDBACK
  // ==========================================================================

  public triggerRumble(weak: number, strong: number, durationMs: number): void {
    if (!this.settings.rumbleEnabled) return;

    if (this.activeDevice === 'gamepad') {
      const gp = this.getActiveGamepad();
      if (!gp) return;

      const actuator = (
        gp as Gamepad & {
          vibrationActuator?: {
            playEffect?: (
              type: string,
              params: {
                startDelay: number;
                duration: number;
                weakMagnitude: number;
                strongMagnitude: number;
              },
            ) => Promise<unknown> | void;
          };
        }
      ).vibrationActuator;

      if (!actuator?.playEffect) return;

      try {
        const result = actuator.playEffect('dual-rumble', {
          startDelay: 0,
          duration: clamp(Math.round(durationMs), 10, 2000),
          weakMagnitude: clamp(weak, 0, 1),
          strongMagnitude: clamp(strong, 0, 1),
        });
        if (result && typeof (result as Promise<unknown>).catch === 'function') {
          (result as Promise<unknown>).catch(() => {
            // Silently ignore browsers/drivers rejecting rumble effects
          });
        }
      } catch {
        // Ignore unsupported vibrationActuator errors
      }
      return;
    }

    if (this.activeDevice === 'touch' || detectPrimaryTouchDevice()) {
      this.triggerMobileHaptic(weak, strong);
    }
  }

  private triggerMobileHaptic(weak: number, strong: number): void {
    if (typeof window === 'undefined') return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastMobileHapticMs < 48) return;
    this.lastMobileHapticMs = nowMs;

    const peak = clamp(Math.max(weak, strong), 0, 1);
    const ms = Math.round(clamp(12 + peak * 23, 12, 35));

    const win = window as Window & {
      Capacitor?: {
        Plugins?: {
          Haptics?: {
            impact?: (opts: { style: 'LIGHT' | 'MEDIUM' | 'HEAVY' }) => Promise<unknown> | void;
          };
        };
      };
      NeonAndroid?: {
        vibrate?: (durationMs: number) => void;
      };
    };

    try {
      const haptics = win.Capacitor?.Plugins?.Haptics;
      if (haptics?.impact) {
        const style: 'LIGHT' | 'MEDIUM' | 'HEAVY' =
          peak >= 0.72 ? 'HEAVY' : peak >= 0.36 ? 'MEDIUM' : 'LIGHT';
        const res = haptics.impact({ style });
        if (res && typeof (res as Promise<unknown>).catch === 'function') {
          (res as Promise<unknown>).catch(() => {});
        }
        return;
      }
    } catch {
      // Fallback to native Android bridge or Web Vibration API
    }

    try {
      if (win.NeonAndroid?.vibrate) {
        win.NeonAndroid.vibrate(ms);
        return;
      }
    } catch {
      // Fallback to navigator.vibrate
    }

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(ms);
      }
    } catch {
      // Silently ignore vibration permission or unsupported platform errors
    }
  }

  // ==========================================================================
  // VIRTUAL TOUCH CONTROLS INJECTION
  // ==========================================================================

  public setVirtualTouchState(state: VirtualTouchInput): void {
    if (this.captureMode) {
      this.touchState = createEmptyTouchState();
      return;
    }

    const prev = this.touchState;
    const next: VirtualTouchInput = {
      axisX: clamp(Number.isFinite(state.axisX) ? state.axisX : 0, -1, 1),
      axisY: clamp(Number.isFinite(state.axisY) ? state.axisY : 0, -1, 1),
      jump: Boolean(state.jump),
      attack: Boolean(state.attack),
      dash: Boolean(state.dash),
      swap: Boolean(state.swap),
      useFlask: Boolean(state.useFlask),
      interact: Boolean(state.interact),
      pause: Boolean(state.pause),
      active: Boolean(state.active),
    };

    const hasAnyTouchInput =
      next.active ||
      Math.abs(next.axisX) > 0.12 ||
      Math.abs(next.axisY) > 0.12 ||
      next.jump ||
      next.attack ||
      next.dash ||
      next.swap ||
      next.useFlask ||
      next.interact ||
      next.pause;

    if (hasAnyTouchInput) {
      this.triggerGestureUnlock();
      this.setActiveDevice('touch');
    }

    const prevDownDrop = prev.axisY > PHYSICS.ANALOG_DROP_THRESHOLD;
    const nextDownDrop = next.axisY > PHYSICS.ANALOG_DROP_THRESHOLD;
    if (nextDownDrop && !prevDownDrop) {
      this.downPressedQueue = true;
    }

    if (next.jump && !prev.jump) {
      this.jumpPressedQueue = true;
    } else if (!next.jump && prev.jump) {
      this.jumpReleasedQueue = true;
    }

    if (next.attack && !prev.attack) {
      this.attackPressedQueue = true;
    } else if (!next.attack && prev.attack) {
      this.attackReleasedQueue = true;
    }

    if (next.dash && !prev.dash) {
      this.dashPressedQueue = true;
    }
    if (next.swap && !prev.swap) {
      this.swapWeaponPressedQueue = true;
    }
    if (next.useFlask && !prev.useFlask) {
      this.useFlaskPressedQueue = true;
    }
    if (next.interact && !prev.interact) {
      this.interactPressedQueue = true;
    }
    if (next.pause && !prev.pause) {
      this.pausePressedQueue = true;
    }

    this.touchState = next;
  }

  // ==========================================================================
  // SIMULATION STEP & UI NAVIGATION POLLING
  // ==========================================================================

  public clearState(): void {
    this.held.clear();
    this.heldMouse.clear();
    this.touchState = createEmptyTouchState();

    this.downPressedQueue = false;
    this.jumpPressedQueue = false;
    this.jumpReleasedQueue = false;
    this.attackPressedQueue = false;
    this.attackReleasedQueue = false;
    this.dashPressedQueue = false;
    this.swapWeaponPressedQueue = false;
    this.useFlaskPressedQueue = false;
    this.interactPressedQueue = false;
    this.pausePressedQueue = false;
    this.slowMoTogglePressedQueue = false;

    // Snapshot currently held gamepad buttons so held buttons across phase transitions
    // (e.g. Start entering Pause or A closing a modal) never trigger spurious edges.
    const gp = this.sampleGamepad();
    this.prevGpGameplay = {
      jump: gp.jump,
      attack: gp.attack,
      dash: gp.dash,
      swap: gp.swap,
      useFlask: gp.useFlask,
      interact: gp.interact,
      pause: gp.pause,
      downDrop: gp.downDrop,
    };
    this.prevGpUI = {
      up: gp.dpadUp || gp.stickY < -STICK_UI_THRESHOLD,
      down: gp.dpadDown || gp.stickY > STICK_UI_THRESHOLD,
      left: gp.dpadLeft || gp.stickX < -STICK_UI_THRESHOLD,
      right: gp.dpadRight || gp.stickX > STICK_UI_THRESHOLD,
      confirm: gp.uiConfirm,
      cancel: gp.uiCancel,
      pause: gp.pause,
      tabPrev: gp.uiTabPrev,
      tabNext: gp.uiTabNext,
      nextRepeatAt: { up: 0, down: 0, left: 0, right: 0 },
    };
  }

  public consumeStep(): InputState {
    const gp = this.sampleGamepad();

    if (this.captureMode) {
      this.syncPrevGpGameplay(gp);
      this.resetQueuedEdges();
      return {
        left: false,
        right: false,
        up: false,
        down: false,
        downPressed: false,
        downAnalogDrop: false,
        moveAxisX: 0,
        moveAxisY: 0,
        activeDevice: this.activeDevice,
        jumpHeld: false,
        jumpPressed: false,
        jumpReleased: false,
        attackPressed: false,
        attackHeld: false,
        attackReleased: false,
        dashPressed: false,
        swapWeaponPressed: false,
        useFlaskPressed: false,
        interactPressed: false,
        pausePressed: false,
        slowMoTogglePressed: false,
      };
    }

    if (gp.anyActive) {
      this.triggerGestureUnlock();
      this.setActiveDevice('gamepad');
    }

    // Dynamic keyboard + mouse bindings resolution (zero hardcoded action keys)
    const kbLeft = this.isActionHeldByKbMouse('move_left');
    const kbRight = this.isActionHeldByKbMouse('move_right');
    const kbUp = this.isActionHeldByKbMouse('move_up');
    const kbDown = this.isActionHeldByKbMouse('move_down');
    const kbJumpHeld = this.isActionHeldByKbMouse('jump');
    const kbAttackHeld = this.isActionHeldByKbMouse('attack');

    // Touch directions & actions
    const tx = this.touchState.axisX;
    const ty = this.touchState.axisY;
    const touchLeft = tx < -STICK_DIR_THRESHOLD;
    const touchRight = tx > STICK_DIR_THRESHOLD;
    const touchUp = ty < -STICK_DIR_THRESHOLD;
    const touchDown = ty > STICK_DIR_THRESHOLD;
    const touchDownDrop = ty > PHYSICS.ANALOG_DROP_THRESHOLD;

    // Synthesize gamepad edges relative to previous gameplay poll
    const gpJumpPressed = gp.jump && !this.prevGpGameplay.jump;
    const gpJumpReleased = !gp.jump && this.prevGpGameplay.jump;
    const gpAttackPressed = gp.attack && !this.prevGpGameplay.attack;
    const gpAttackReleased = !gp.attack && this.prevGpGameplay.attack;
    const gpDashPressed = gp.dash && !this.prevGpGameplay.dash;
    const gpSwapPressed = gp.swap && !this.prevGpGameplay.swap;
    const gpUseFlaskPressed = gp.useFlask && !this.prevGpGameplay.useFlask;
    const gpInteractPressed = gp.interact && !this.prevGpGameplay.interact;
    const gpPausePressed = gp.pause && !this.prevGpGameplay.pause;
    const gpDownPressed = gp.downDrop && !this.prevGpGameplay.downDrop;

    this.syncPrevGpGameplay(gp);

    // Combined digital & analog states
    const left = kbLeft || gp.left || touchLeft;
    const right = kbRight || gp.right || touchRight;
    const up = kbUp || gp.up || touchUp;
    const down = kbDown || gp.down || touchDown;
    const downAnalogDrop = kbDown || gp.downDrop || touchDownDrop;
    const downPressed = this.downPressedQueue || gpDownPressed;

    const jumpHeld = kbJumpHeld || gp.jump || this.touchState.jump;
    const attackHeld = kbAttackHeld || gp.attack || this.touchState.attack;

    const jumpPressed = this.jumpPressedQueue || gpJumpPressed;
    const jumpReleased = (this.jumpReleasedQueue || gpJumpReleased) && !jumpHeld;
    const attackPressed = this.attackPressedQueue || gpAttackPressed;
    const attackReleased = (this.attackReleasedQueue || gpAttackReleased) && !attackHeld;

    // Normalized continuous move axis (-1..1) from whichever active source is driving motion
    const kbAxisX = (kbRight ? 1 : 0) - (kbLeft ? 1 : 0);
    const kbAxisY = (kbDown ? 1 : 0) - (kbUp ? 1 : 0);
    const gpAxisX = gp.dpadRight ? 1 : gp.dpadLeft ? -1 : gp.stickX;
    const gpAxisY = gp.dpadDown ? 1 : gp.dpadUp ? -1 : gp.stickY;

    let moveAxisX = 0;
    let moveAxisY = 0;
    if (kbAxisX !== 0 || kbAxisY !== 0) {
      moveAxisX = kbAxisX;
      moveAxisY = kbAxisY;
    } else if (Math.abs(gpAxisX) > 0.01 || Math.abs(gpAxisY) > 0.01) {
      moveAxisX = gpAxisX;
      moveAxisY = gpAxisY;
    } else if (Math.abs(tx) > 0.01 || Math.abs(ty) > 0.01) {
      moveAxisX = tx;
      moveAxisY = ty;
    }

    const state: InputState = {
      left,
      right,
      up,
      down,
      downPressed,
      downAnalogDrop,
      moveAxisX: clamp(moveAxisX, -1, 1),
      moveAxisY: clamp(moveAxisY, -1, 1),
      activeDevice: this.activeDevice,
      jumpHeld,
      jumpPressed,
      jumpReleased,
      attackPressed,
      attackHeld,
      attackReleased,
      dashPressed: this.dashPressedQueue || gpDashPressed,
      swapWeaponPressed: this.swapWeaponPressedQueue || gpSwapPressed,
      useFlaskPressed: this.useFlaskPressedQueue || gpUseFlaskPressed,
      interactPressed: this.interactPressedQueue || gpInteractPressed,
      pausePressed: this.pausePressedQueue || gpPausePressed,
      slowMoTogglePressed: this.slowMoTogglePressedQueue,
    };

    this.resetQueuedEdges();
    return state;
  }

  /**
   * Polls connected Gamepad for modal / title / pause UI navigation every animation frame,
   * producing edge-triggered directions with ~0.22s hold repeat delay plus A/B/Start actions.
   * Returns all-false while captureMode is active so key/gamepad capture never leaks into menus.
   */
  public pollUINav(): UINavInput {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const gp = this.sampleGamepad();

    const curUp = gp.dpadUp || gp.stickY < -STICK_UI_THRESHOLD;
    const curDown = gp.dpadDown || gp.stickY > STICK_UI_THRESHOLD;
    const curLeft = gp.dpadLeft || gp.stickX < -STICK_UI_THRESHOLD;
    const curRight = gp.dpadRight || gp.stickX > STICK_UI_THRESHOLD;
    const curConfirm = gp.uiConfirm; // A (buttons[0])
    const curCancel = gp.uiCancel; // B (buttons[1])
    const curPause = gp.pause; // Start (buttons[9])
    const curTabPrev = gp.uiTabPrev; // LB (buttons[4])
    const curTabNext = gp.uiTabNext; // RB (buttons[5])

    // Keep gameplay snapshot synced so held buttons never leak on modal close
    this.syncPrevGpGameplay(gp);

    if (this.captureMode) {
      this.prevGpUI.up = curUp;
      this.prevGpUI.down = curDown;
      this.prevGpUI.left = curLeft;
      this.prevGpUI.right = curRight;
      this.prevGpUI.confirm = curConfirm;
      this.prevGpUI.cancel = curCancel;
      this.prevGpUI.pause = curPause;
      this.prevGpUI.tabPrev = curTabPrev;
      this.prevGpUI.tabNext = curTabNext;
      this.lastUiNavPollMs = now;
      return {
        up: false,
        down: false,
        left: false,
        right: false,
        confirm: false,
        cancel: false,
        pause: false,
        tabPrev: false,
        tabNext: false,
        activeDevice: this.activeDevice,
      };
    }

    if (gp.anyActive) {
      this.triggerGestureUnlock();
      this.setActiveDevice('gamepad');
    }

    const isFreshEntry =
      this.lastUiNavPollMs >= 0 && now - this.lastUiNavPollMs > UI_NAV_REENTRY_GAP_MS;
    this.lastUiNavPollMs = now;

    if (isFreshEntry) {
      this.prevGpUI.up = curUp;
      this.prevGpUI.down = curDown;
      this.prevGpUI.left = curLeft;
      this.prevGpUI.right = curRight;
      this.prevGpUI.confirm = curConfirm;
      this.prevGpUI.cancel = curCancel;
      this.prevGpUI.pause = curPause;
      this.prevGpUI.tabPrev = curTabPrev;
      this.prevGpUI.tabNext = curTabNext;
      this.prevGpUI.nextRepeatAt = {
        up: curUp ? now + UI_NAV_REPEAT_INITIAL_MS : 0,
        down: curDown ? now + UI_NAV_REPEAT_INITIAL_MS : 0,
        left: curLeft ? now + UI_NAV_REPEAT_INITIAL_MS : 0,
        right: curRight ? now + UI_NAV_REPEAT_INITIAL_MS : 0,
      };
      return {
        up: false,
        down: false,
        left: false,
        right: false,
        confirm: false,
        cancel: false,
        pause: false,
        tabPrev: false,
        tabNext: false,
        activeDevice: this.activeDevice,
      };
    }

    const stepDir = (dir: 'up' | 'down' | 'left' | 'right', active: boolean): boolean => {
      const wasActive = this.prevGpUI[dir];
      this.prevGpUI[dir] = active;
      if (!active) {
        this.prevGpUI.nextRepeatAt[dir] = 0;
        return false;
      }
      if (!wasActive) {
        this.prevGpUI.nextRepeatAt[dir] = now + UI_NAV_REPEAT_INITIAL_MS;
        return true;
      }
      if (now >= this.prevGpUI.nextRepeatAt[dir]) {
        this.prevGpUI.nextRepeatAt[dir] = now + UI_NAV_REPEAT_INTERVAL_MS;
        return true;
      }
      return false;
    };

    const up = stepDir('up', curUp);
    const down = stepDir('down', curDown);
    const left = stepDir('left', curLeft);
    const right = stepDir('right', curRight);

    const confirm = curConfirm && !this.prevGpUI.confirm;
    const cancel = curCancel && !this.prevGpUI.cancel;
    const pause = curPause && !this.prevGpUI.pause;
    const tabPrev = curTabPrev && !this.prevGpUI.tabPrev;
    const tabNext = curTabNext && !this.prevGpUI.tabNext;

    this.prevGpUI.confirm = curConfirm;
    this.prevGpUI.cancel = curCancel;
    this.prevGpUI.pause = curPause;
    this.prevGpUI.tabPrev = curTabPrev;
    this.prevGpUI.tabNext = curTabNext;

    return {
      up,
      down,
      left,
      right,
      confirm,
      cancel,
      pause,
      tabPrev,
      tabNext,
      activeDevice: this.activeDevice,
    };
  }

  public consumeDebugTriggers(): DebugInputTriggers {
    const copy: DebugInputTriggers = { ...this.debugQueue };
    this.debugQueue.toggleDebug = false;
    this.debugQueue.unlockAllAbilities = false;
    this.debugQueue.warpBeforeBoss = false;
    this.debugQueue.fullHeal = false;
    this.debugQueue.toggleMute = false;
    return copy;
  }

  // ==========================================================================
  // INTERNAL KEYBINDING & EDGE HELPERS
  // ==========================================================================

  private resetQueuedEdges(): void {
    this.downPressedQueue = false;
    this.jumpPressedQueue = false;
    this.jumpReleasedQueue = false;
    this.attackPressedQueue = false;
    this.attackReleasedQueue = false;
    this.dashPressedQueue = false;
    this.swapWeaponPressedQueue = false;
    this.useFlaskPressedQueue = false;
    this.interactPressedQueue = false;
    this.pausePressedQueue = false;
    this.slowMoTogglePressedQueue = false;
  }

  private syncPrevGpGameplay(gp: GamepadSnapshot): void {
    this.prevGpGameplay.jump = gp.jump;
    this.prevGpGameplay.attack = gp.attack;
    this.prevGpGameplay.dash = gp.dash;
    this.prevGpGameplay.swap = gp.swap;
    this.prevGpGameplay.useFlask = gp.useFlask;
    this.prevGpGameplay.interact = gp.interact;
    this.prevGpGameplay.pause = gp.pause;
    this.prevGpGameplay.downDrop = gp.downDrop;
  }

  private isCodeHeld(code: string | null): boolean {
    if (!code) return false;
    return this.held.has(code) || this.heldMouse.has(code);
  }

  private isActionHeldByKbMouse(action: BindableAction): boolean {
    const pair: BindingSlot = this.keyBindings[action];
    return this.isCodeHeld(pair[0]) || this.isCodeHeld(pair[1]);
  }

  private isCodeBoundToAction(code: string, action: BindableAction): boolean {
    const pair: BindingSlot = this.keyBindings[action];
    return pair[0] === code || pair[1] === code;
  }

  private isCodeBoundToAnyAction(code: string): boolean {
    for (const action of BINDABLE_ACTION_ORDER) {
      const pair = this.keyBindings[action];
      if (pair[0] === code || pair[1] === code) {
        return true;
      }
    }
    return false;
  }

  private handleCodeDown(code: string, isMouse: boolean): void {
    const alreadyHeld = isMouse ? this.heldMouse.has(code) : this.held.has(code);
    const wasDownHeld = this.isActionHeldByKbMouse('move_down');
    const wasJumpHeld = this.isActionHeldByKbMouse('jump');
    const wasAttackHeld = this.isActionHeldByKbMouse('attack');
    const wasDashHeld = this.isActionHeldByKbMouse('dash');
    const wasSwapHeld = this.isActionHeldByKbMouse('swap_weapon');
    const wasFlaskHeld = this.isActionHeldByKbMouse('use_flask');
    const wasInteractHeld = this.isActionHeldByKbMouse('interact');
    const wasPauseHeld = this.isActionHeldByKbMouse('pause');

    if (isMouse) {
      this.heldMouse.add(code);
    } else {
      this.held.add(code);
    }

    if (alreadyHeld) return;

    if (this.isCodeBoundToAction(code, 'move_down') && !wasDownHeld) {
      this.downPressedQueue = true;
    }
    if (this.isCodeBoundToAction(code, 'jump') && !wasJumpHeld) {
      this.jumpPressedQueue = true;
    }
    if (this.isCodeBoundToAction(code, 'attack') && !wasAttackHeld) {
      this.attackPressedQueue = true;
    }
    if (this.isCodeBoundToAction(code, 'dash') && !wasDashHeld) {
      this.dashPressedQueue = true;
    }
    if (this.isCodeBoundToAction(code, 'swap_weapon') && !wasSwapHeld) {
      this.swapWeaponPressedQueue = true;
    }
    if (this.isCodeBoundToAction(code, 'use_flask') && !wasFlaskHeld) {
      this.useFlaskPressedQueue = true;
    }
    if (this.isCodeBoundToAction(code, 'interact') && !wasInteractHeld) {
      this.interactPressedQueue = true;
    }
    if (this.isCodeBoundToAction(code, 'pause') && !wasPauseHeld) {
      this.pausePressedQueue = true;
    }
  }

  private handleCodeUp(code: string, isMouse: boolean): void {
    const wasHeld = isMouse ? this.heldMouse.has(code) : this.held.has(code);
    if (!wasHeld) return;

    const wasJumpHeld = this.isActionHeldByKbMouse('jump');
    const wasAttackHeld = this.isActionHeldByKbMouse('attack');

    if (isMouse) {
      this.heldMouse.delete(code);
    } else {
      this.held.delete(code);
    }

    if (wasJumpHeld && !this.isActionHeldByKbMouse('jump')) {
      this.jumpReleasedQueue = true;
    }
    if (wasAttackHeld && !this.isActionHeldByKbMouse('attack')) {
      this.attackReleasedQueue = true;
    }
  }

  private notifyBindingsChanged(preset?: KeybindPresetId): void {
    this.bus?.emit('input:keybinds_changed', preset ? { preset } : {});
    for (const listener of this.bindingsListeners) {
      try {
        listener();
      } catch {
        // Isolate listener failures
      }
    }
  }

  // ==========================================================================
  // INTERNAL GAMEPAD & DEVICE HELPERS
  // ==========================================================================

  private getActiveGamepad(): Gamepad | null {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return null;
    }
    let pads: (Gamepad | null)[];
    try {
      pads = Array.from(navigator.getGamepads());
    } catch {
      return null;
    }

    let fallback: Gamepad | null = null;
    for (const gp of pads) {
      if (!gp || !gp.connected) continue;
      if (gp.mapping === 'standard') return gp;
      if (!fallback) fallback = gp;
    }
    return fallback;
  }

  private syncGamepadConnection(emitOnChange: boolean): Gamepad | null {
    const gp = this.getActiveGamepad();
    const nextConnected = Boolean(gp);
    const nextName = gp?.id ?? '';

    if (nextConnected !== this.gamepadConnected || nextName !== this.gamepadName) {
      this.gamepadConnected = nextConnected;
      this.gamepadName = nextName;
      if (emitOnChange) {
        this.bus?.emit('input:gamepad_status', {
          connected: nextConnected,
          name: nextName,
        });
      }
      if (!nextConnected && this.activeDevice === 'gamepad') {
        this.setActiveDevice(detectPrimaryTouchDevice() ? 'touch' : 'keyboard');
      }
    }
    return gp;
  }

  private sampleGamepad(): GamepadSnapshot {
    const gp = this.syncGamepadConnection(true);
    if (!gp) return createEmptyGamepadSnapshot();

    const axes = gp.axes ?? [];
    const buttons = gp.buttons ?? [];

    // Left stick with radial deadzone 0.22
    const rawX = axes.length > 0 && Number.isFinite(axes[0]) ? axes[0] : 0;
    const rawY = axes.length > 1 && Number.isFinite(axes[1]) ? axes[1] : 0;
    const mag = Math.hypot(rawX, rawY);
    let stickX = 0;
    let stickY = 0;
    if (mag > STICK_DEADZONE) {
      const rescaled = clamp((mag - STICK_DEADZONE) / (1 - STICK_DEADZONE), 0, 1);
      stickX = clamp((rawX / mag) * rescaled, -1, 1);
      stickY = clamp((rawY / mag) * rescaled, -1, 1);
    }

    // D-Pad standard buttons[12..15] + Linux fallback axes[6]/axes[7]
    const axis6 = axes.length > 6 && Number.isFinite(axes[6]) ? axes[6] : 0;
    const axis7 = axes.length > 7 && Number.isFinite(axes[7]) ? axes[7] : 0;
    const dpadUp = isBtnPressed(buttons[12]) || axis7 < -LINUX_DPAD_AXIS_THRESHOLD;
    const dpadDown = isBtnPressed(buttons[13]) || axis7 > LINUX_DPAD_AXIS_THRESHOLD;
    const dpadLeft = isBtnPressed(buttons[14]) || axis6 < -LINUX_DPAD_AXIS_THRESHOLD;
    const dpadRight = isBtnPressed(buttons[15]) || axis6 > LINUX_DPAD_AXIS_THRESHOLD;

    const left = dpadLeft || stickX < -STICK_DIR_THRESHOLD;
    const right = dpadRight || stickX > STICK_DIR_THRESHOLD;
    const up = dpadUp || stickY < -STICK_DIR_THRESHOLD;
    const down = dpadDown || stickY > STICK_DIR_THRESHOLD;
    const downDrop = dpadDown || stickY > PHYSICS.ANALOG_DROP_THRESHOLD;

    // Dynamically remapped gamepad gameplay actions
    const jump = isGamepadButtonPressed(buttons, this.gamepadBindings.jump);
    const attack = isGamepadButtonPressed(buttons, this.gamepadBindings.attack);
    const dash = isGamepadButtonPressed(buttons, this.gamepadBindings.dash);
    const swap = isGamepadButtonPressed(buttons, this.gamepadBindings.swap_weapon);
    const useFlask = isGamepadButtonPressed(buttons, this.gamepadBindings.use_flask);
    const interact = isGamepadButtonPressed(buttons, this.gamepadBindings.interact);
    const pause = isBtnPressed(buttons[9]); // Start

    // Dedicated menu confirm/cancel/tab buttons (standard A/B/LB/RB)
    const uiConfirm = isBtnPressed(buttons[0]);
    const uiCancel = isBtnPressed(buttons[1]);
    const uiTabPrev = isBtnPressed(buttons[4]);
    const uiTabNext = isBtnPressed(buttons[5]);

    const anyActive =
      mag > STICK_DEADZONE ||
      dpadUp ||
      dpadDown ||
      dpadLeft ||
      dpadRight ||
      jump ||
      interact ||
      attack ||
      swap ||
      useFlask ||
      dash ||
      pause ||
      uiConfirm ||
      uiCancel ||
      uiTabPrev ||
      uiTabNext;

    return {
      connected: true,
      name: gp.id,
      stickX,
      stickY,
      dpadUp,
      dpadDown,
      dpadLeft,
      dpadRight,
      left,
      right,
      up,
      down,
      downDrop,
      jump,
      attack,
      dash,
      swap,
      useFlask,
      interact,
      pause,
      uiConfirm,
      uiCancel,
      uiTabPrev,
      uiTabNext,
      anyActive,
    };
  }

  private setActiveDevice(device: InputDeviceKind): void {
    if (this.activeDevice === device) return;
    this.activeDevice = device;
    this.bus?.emit('input:device_change', {
      device,
      gamepadName: device === 'gamepad' ? this.gamepadName : undefined,
    });
  }

  // ==========================================================================
  // PERSISTENCE & SANITIZATION
  // ==========================================================================

  private loadSettings(): ControlSettings {
    const defaults: ControlSettings = {
      rumbleEnabled: true,
      touchControlsMode: 'auto',
      touchScale: 'normal',
    };
    if (typeof localStorage === 'undefined') return defaults;
    try {
      const raw = localStorage.getItem(CONTROLS_STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw) as Partial<ControlSettings>;
      const rumbleEnabled =
        typeof parsed.rumbleEnabled === 'boolean' ? parsed.rumbleEnabled : true;
      const touchControlsMode =
        parsed.touchControlsMode === 'auto' ||
        parsed.touchControlsMode === 'always' ||
        parsed.touchControlsMode === 'off'
          ? parsed.touchControlsMode
          : 'auto';
      const touchScale: TouchScalePreset =
        parsed.touchScale === 'compact' ||
        parsed.touchScale === 'normal' ||
        parsed.touchScale === 'large'
          ? parsed.touchScale
          : 'normal';
      return { rumbleEnabled, touchControlsMode, touchScale };
    } catch {
      return defaults;
    }
  }

  private saveSettings(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(CONTROLS_STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }

  private loadKeybinds(): {
    keyboard: KeyBindingsConfig;
    gamepad: GamepadBindingsConfig;
  } {
    const fallbackKeyboard = cloneKeyBindings(DEFAULT_KEY_BINDINGS);
    const fallbackGamepad = cloneGamepadBindings(DEFAULT_GAMEPAD_BINDINGS);

    if (typeof localStorage === 'undefined') {
      return { keyboard: fallbackKeyboard, gamepad: fallbackGamepad };
    }

    try {
      const raw = localStorage.getItem(KEYBINDS_STORAGE_KEY);
      if (!raw) {
        return { keyboard: fallbackKeyboard, gamepad: fallbackGamepad };
      }
      const parsed = JSON.parse(raw) as StoredKeybindsPayload;
      if (!parsed || typeof parsed !== 'object') {
        return { keyboard: fallbackKeyboard, gamepad: fallbackGamepad };
      }

      const kbWasMissingFlask = !parsed.keyboard || parsed.keyboard.use_flask === undefined;
      const gpWasMissingFlask = !parsed.gamepad || parsed.gamepad.use_flask === undefined;
      const keyboard = this.sanitizeKeyboardBindings(parsed.keyboard);
      const gamepad = this.sanitizeGamepadBindings(parsed.gamepad);

      // Persist lossless migration once so upgraded v8 bindings are stored cleanly
      if (
        kbWasMissingFlask ||
        gpWasMissingFlask ||
        (parsed.version ?? 0) < KEYBINDS_STORAGE_VERSION
      ) {
        try {
          const upgraded: StoredKeybindsPayload = {
            version: KEYBINDS_STORAGE_VERSION,
            keyboard: cloneKeyBindings(keyboard),
            gamepad: cloneGamepadBindings(gamepad),
          };
          localStorage.setItem(KEYBINDS_STORAGE_KEY, JSON.stringify(upgraded));
        } catch {
          // Ignore storage quota or private-mode errors
        }
      }

      return { keyboard, gamepad };
    } catch {
      return { keyboard: fallbackKeyboard, gamepad: fallbackGamepad };
    }
  }

  private sanitizeKeyboardBindings(
    raw: Partial<Record<BindableAction, [string | null, string | null]>> | undefined,
  ): KeyBindingsConfig {
    if (!raw || typeof raw !== 'object') {
      return cloneKeyBindings(DEFAULT_KEY_BINDINGS);
    }

    const used = new Set<string>();
    const partial = new Map<BindableAction, [string | null, string | null]>();
    const missingActions = new Set<BindableAction>();

    // Pass 1: preserve ALL existing player bindings untouched first (lossless migration)
    for (const action of BINDABLE_ACTION_ORDER) {
      const entry = raw[action];
      if (!Array.isArray(entry)) {
        missingActions.add(action);
        partial.set(action, [null, null]);
        continue;
      }

      let primary: string | null = isValidBindCode(entry[0]) ? entry[0] : null;
      let secondary: string | null = isValidBindCode(entry[1]) ? entry[1] : null;

      if (!primary && secondary) {
        primary = secondary;
        secondary = null;
      }

      if (primary && used.has(primary)) {
        primary = null;
      }
      if (primary) {
        used.add(primary);
      }

      if (secondary && (secondary === primary || used.has(secondary))) {
        secondary = null;
      }
      if (secondary) {
        used.add(secondary);
      }

      if (!primary && secondary) {
        primary = secondary;
        secondary = null;
      }

      partial.set(action, [primary, secondary]);
    }

    // Pass 2: allocate missing actions (e.g. legacy saves missing 'use_flask') strictly from unoccupied keys
    const result = cloneKeyBindings(DEFAULT_KEY_BINDINGS);
    for (const action of BINDABLE_ACTION_ORDER) {
      const slot = partial.get(action) ?? [null, null];
      let primary = slot[0];
      let secondary = slot[1];
      const def = DEFAULT_KEY_BINDINGS[action];
      const fallbackPool =
        action === 'use_flask' ? FLASK_FALLBACK_KEY_POOL : FALLBACK_KEY_POOL;

      if (!primary) {
        if (!used.has(def[0])) {
          primary = def[0];
        } else if (def[1] && !used.has(def[1])) {
          primary = def[1];
        } else {
          const freeFallback = fallbackPool.find((k) => !used.has(k));
          primary = freeFallback ?? def[0];
        }
        used.add(primary);
        if (secondary === primary) {
          secondary = null;
        }
      }

      // If this action was newly migrated from a legacy save and its default secondary key is also free, attach it
      if (
        missingActions.has(action) &&
        !secondary &&
        def[1] &&
        def[1] !== primary &&
        !used.has(def[1])
      ) {
        secondary = def[1];
        used.add(secondary);
      }

      result[action] = [primary, secondary];
    }

    return result;
  }

  private sanitizeGamepadBindings(
    raw: Partial<Record<GamepadBindableAction, GamepadButtonId>> | undefined,
  ): GamepadBindingsConfig {
    if (!raw || typeof raw !== 'object') {
      return cloneGamepadBindings(DEFAULT_GAMEPAD_BINDINGS);
    }

    const used = new Set<GamepadButtonId>();
    const partial = new Map<GamepadBindableAction, GamepadButtonId>();

    // Pass 1: preserve ALL existing player gamepad bindings first (lossless migration)
    for (const action of GAMEPAD_BINDABLE_ACTIONS) {
      const candidate = raw[action];
      if (candidate && VALID_GAMEPAD_BUTTONS.has(candidate) && !used.has(candidate)) {
        partial.set(action, candidate);
        used.add(candidate);
      }
    }

    // Pass 2: allocate missing actions (e.g. legacy saves missing 'use_flask') from unoccupied buttons only
    const result = cloneGamepadBindings(DEFAULT_GAMEPAD_BINDINGS);
    for (const action of GAMEPAD_BINDABLE_ACTIONS) {
      let btn = partial.get(action);
      if (!btn) {
        const defBtn = DEFAULT_GAMEPAD_BINDINGS[action];
        const fallbackPool =
          action === 'use_flask' ? FLASK_FALLBACK_GAMEPAD_POOL : GAMEPAD_BUTTON_ORDER;
        if (!used.has(defBtn)) {
          btn = defBtn;
        } else {
          btn = fallbackPool.find((b) => !used.has(b)) ?? defBtn;
        }
        used.add(btn);
      }
      result[action] = btn;
    }

    return result;
  }

  private saveKeybinds(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      const payload: StoredKeybindsPayload = {
        version: KEYBINDS_STORAGE_VERSION,
        keyboard: cloneKeyBindings(this.keyBindings),
        gamepad: cloneGamepadBindings(this.gamepadBindings),
      };
      localStorage.setItem(KEYBINDS_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }

  private triggerGestureUnlock(): void {
    if (!this.gestureUnlocked) {
      this.gestureUnlocked = true;
      this.onFirstGesture?.();
    }
  }

  // ==========================================================================
  // WINDOW & CANVAS EVENT HANDLERS
  // ==========================================================================

  private readonly handleGamepadConnected = (e: GamepadEvent): void => {
    this.gamepadConnected = true;
    this.gamepadName = e.gamepad?.id ?? '';
    this.bus?.emit('input:gamepad_status', {
      connected: true,
      name: this.gamepadName,
    });
  };

  private readonly handleGamepadDisconnected = (): void => {
    this.syncGamepadConnection(true);
  };

  private readonly handleContextMenu = (e: MouseEvent): void => {
    if (this.captureMode || this.isCodeBoundToAnyAction('Mouse1')) {
      e.preventDefault();
    }
  };

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    this.triggerGestureUnlock();
    if (this.captureMode) {
      return;
    }

    this.setActiveDevice('keyboard');

    if (
      !isTextInputTarget(e.target) &&
      (PREVENT_DEFAULT_CODES.has(e.code) ||
        e.key === 'F5' ||
        this.isCodeBoundToAnyAction(e.code))
    ) {
      e.preventDefault();
    }

    // Reserved developer/system debug hotkeys (never overridable)
    if (e.code === 'F5' || e.key === 'F5') {
      if (!e.repeat) {
        this.slowMoTogglePressedQueue = true;
      }
      return;
    }

    if (RESERVED_KEY_CODES.has(e.code)) {
      if (!e.repeat) {
        switch (e.code) {
          case 'F1':
            this.debugQueue.toggleDebug = true;
            break;
          case 'F2':
            this.debugQueue.unlockAllAbilities = true;
            break;
          case 'F3':
            this.debugQueue.warpBeforeBoss = true;
            break;
          case 'F4':
            this.debugQueue.fullHeal = true;
            break;
          default:
            break;
        }
      }
      return;
    }

    // Quick mute shortcut (M) only when M is not bound to a gameplay action
    if (e.code === 'KeyM' && !e.repeat && !this.isCodeBoundToAnyAction('KeyM')) {
      this.debugQueue.toggleMute = true;
    }

    if (e.repeat) {
      this.held.add(e.code);
      return;
    }

    this.handleCodeDown(e.code, false);
  };

  private readonly handleKeyUp = (e: KeyboardEvent): void => {
    if (this.captureMode) {
      this.held.delete(e.code);
      return;
    }
    this.handleCodeUp(e.code, false);
  };

  private readonly handlePointerDown = (e: PointerEvent): void => {
    this.triggerGestureUnlock();
    if (this.captureMode) {
      return;
    }
    if (e.pointerType === 'touch') {
      this.setActiveDevice('touch');
      return;
    }
    if (isIgnoredUiTarget(e.target)) {
      return;
    }

    this.setActiveDevice('keyboard');

    const mouseCode = mouseButtonToCode(e.button);
    if (!mouseCode) return;

    // Only accept gameplay mouse presses on the canvas (or outside UI overlays when no canvasEl)
    if (this.canvasEl && e.target !== this.canvasEl) {
      return;
    }

    if (this.isCodeBoundToAnyAction(mouseCode)) {
      // Prevent middle-click autoscroll or side-button browser back/forward navigation
      if (e.button >= 1) {
        e.preventDefault();
      }
      this.handleCodeDown(mouseCode, true);
    }
  };

  private readonly handlePointerUp = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') return;
    const mouseCode = mouseButtonToCode(e.button);
    if (!mouseCode) return;

    if (this.captureMode) {
      this.heldMouse.delete(mouseCode);
      return;
    }
    this.handleCodeUp(mouseCode, true);
  };

  private readonly handlePointerCancel = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') return;
    if (this.heldMouse.size === 0) return;

    if (this.captureMode) {
      this.heldMouse.clear();
      return;
    }

    const activeMouseCodes = Array.from(this.heldMouse);
    for (const code of activeMouseCodes) {
      this.handleCodeUp(code, true);
    }
  };

  private readonly handleBlur = (): void => {
    this.clearState();
  };
}
