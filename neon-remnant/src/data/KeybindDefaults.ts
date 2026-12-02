import type {
  BindableAction,
  GamepadBindableAction,
  GamepadBindingsConfig,
  GamepadButtonId,
  KeybindPresetId,
  KeyBindingsConfig,
} from '../types/game';

// ============================================================================
// v5.0 FULL CUSTOM KEYBINDING & GAMEPAD CONSTANTS
// ============================================================================

export const KEYBINDS_STORAGE_KEY = 'neon_remnant_keybinds_v5';

/** Debug hotkeys reserved by engine — never overridable by player rebinds */
export const RESERVED_KEY_CODES: ReadonlySet<string> = new Set([
  'F1',
  'F2',
  'F3',
  'F4',
  'F5',
]);

/**
 * Mouse code convention:
 *   MouseEvent.button === 0 -> 'Mouse0' (左键)
 *   MouseEvent.button === 2 -> 'Mouse1' (右键)
 *   MouseEvent.button === 1 -> 'Mouse2' (中键)
 *   MouseEvent.button === 3 -> 'Mouse3' (侧键1)
 *   MouseEvent.button === 4 -> 'Mouse4' (侧键2)
 */
export function mouseButtonToCode(button: number): string | null {
  switch (button) {
    case 0:
      return 'Mouse0';
    case 2:
      return 'Mouse1';
    case 1:
      return 'Mouse2';
    case 3:
      return 'Mouse3';
    case 4:
      return 'Mouse4';
    default:
      return null;
  }
}

export const BINDABLE_ACTION_ORDER: readonly BindableAction[] = [
  'move_left',
  'move_right',
  'move_up',
  'move_down',
  'jump',
  'attack',
  'dash',
  'swap_weapon',
  'use_flask',
  'interact',
  'pause',
];

export const BINDABLE_ACTION_LABELS: Record<BindableAction, string> = {
  move_left: '左移',
  move_right: '右移',
  move_up: '上视 / 上劈',
  move_down: '下视 / 下穿平台',
  jump: '跳跃 / 二段跳',
  attack: '攻击 / 长按蓄力',
  dash: '相位冲刺',
  swap_weapon: '切换武器',
  use_flask: '纳米血瓶',
  interact: '场景交互',
  pause: '暂停菜单',
};

export const GAMEPAD_BINDABLE_ACTIONS: readonly GamepadBindableAction[] = [
  'jump',
  'attack',
  'dash',
  'swap_weapon',
  'use_flask',
  'interact',
];

export const GAMEPAD_BUTTON_INDEX: Record<GamepadButtonId, number> = {
  A: 0,
  B: 1,
  X: 2,
  Y: 3,
  LB: 4,
  RB: 5,
  LT: 6,
  RT: 7,
  Back: 8,
  L3: 10,
  R3: 11,
};

export const GAMEPAD_BUTTON_ORDER: readonly GamepadButtonId[] = [
  'A',
  'B',
  'X',
  'Y',
  'LB',
  'RB',
  'LT',
  'RT',
  'Back',
  'L3',
  'R3',
];

export const GAMEPAD_BUTTON_LABELS: Record<GamepadButtonId, string> = {
  A: 'A',
  B: 'B',
  X: 'X',
  Y: 'Y',
  LB: 'LB',
  RB: 'RB',
  LT: 'LT',
  RT: 'RT',
  Back: 'BACK',
  L3: 'L3',
  R3: 'R3',
};

export const DEFAULT_KEY_BINDINGS: KeyBindingsConfig = {
  move_left: ['KeyA', 'ArrowLeft'],
  move_right: ['KeyD', 'ArrowRight'],
  move_up: ['KeyW', 'ArrowUp'],
  move_down: ['KeyS', 'ArrowDown'],
  jump: ['Space', null],
  attack: ['KeyJ', 'Mouse0'],
  dash: ['KeyK', 'ShiftLeft'],
  swap_weapon: ['KeyQ', 'Mouse1'],
  use_flask: ['KeyR', 'KeyH'],
  interact: ['KeyE', null],
  pause: ['Escape', null],
};

export const PRESET_KEY_BINDINGS: Record<KeybindPresetId, KeyBindingsConfig> = {
  wasd_default: {
    move_left: ['KeyA', 'ArrowLeft'],
    move_right: ['KeyD', 'ArrowRight'],
    move_up: ['KeyW', 'ArrowUp'],
    move_down: ['KeyS', 'ArrowDown'],
    jump: ['Space', null],
    attack: ['KeyJ', 'Mouse0'],
    dash: ['KeyK', 'ShiftLeft'],
    swap_weapon: ['KeyQ', 'Mouse1'],
    use_flask: ['KeyR', 'KeyH'],
    interact: ['KeyE', null],
    pause: ['Escape', null],
  },
  arrows_classic: {
    move_left: ['ArrowLeft', null],
    move_right: ['ArrowRight', null],
    move_up: ['ArrowUp', null],
    move_down: ['ArrowDown', null],
    jump: ['KeyZ', 'Space'],
    attack: ['KeyX', 'Mouse0'],
    dash: ['KeyC', 'ShiftLeft'],
    swap_weapon: ['KeyA', 'KeyQ'],
    use_flask: ['KeyV', 'KeyR'],
    interact: ['KeyE', 'KeyS'],
    pause: ['Escape', null],
  },
};

export const DEFAULT_GAMEPAD_BINDINGS: GamepadBindingsConfig = {
  jump: 'A',
  attack: 'X',
  dash: 'RT',
  swap_weapon: 'Y',
  use_flask: 'LB',
  interact: 'B',
};
