import type { EventBus } from '../../core/EventBus';
import type {
  ActNumber,
  AudioMixerController,
  BindableAction,
  ChargeEvolutionLevel,
  ControlSettingsController,
  OverclockHeatLevel,
  PauseMenuCallbacks,
  PauseMenuState,
  RelicRarity,
  RunSummary,
  ShopItemOffer,
  UINavInput,
  WeaponId,
} from '../../types/game';

export interface TitleOverlayOptions {
  controls?: ControlSettingsController;
  onOpenSettings?: () => void;
  onOpenKeybinds?: () => void;
  onOpenCodex?: () => void;
  bestAct?: ActNumber;
  heatLevel?: OverclockHeatLevel;
  cheatModeEnabled?: boolean;
}

export interface ShopRerollOptions {
  getRerollsUsed: () => number;
  maxRerolls?: number;
  getRerollCost?: (rerollsUsed: number) => number | null;
  onReroll: () => ShopItemOffer[] | null;
  /** v8.0 Live flask & charge evolution readers for Shop status pills & purchase guards */
  getFlaskStatus?: () => { charges: number; maxCharges: number };
  getChargeLevel?: () => ChargeEvolutionLevel;
}

export interface OverlayHost {
  readonly container: HTMLElement;
  readonly bus: EventBus;
  readonly overlayCleanups: Array<() => void>;
  readonly visible: boolean;
  resetConfirmArmed: boolean;
  clearOverlayCleanups(): void;
  setKeyHandler(handler: ((e: KeyboardEvent) => void) | null): void;
  setNavHandler(handler: ((nav: UINavInput) => void) | null): void;
  blurActiveElement(): void;
  activate(html: string): void;
  emitClick(pitch?: number): void;
  emitNav(index: number): void;
  emitConfirm(kind: 'relic' | 'shop' | 'upgrade' | 'default'): void;
  isTouchOnlyMode(): boolean;
  hide(): void;
  showTitle(hasSave: boolean, onStart: () => void, opts?: TitleOverlayOptions): void;
  showKeybindSettings(controls: ControlSettingsController, onClose: () => void): void;
  showPauseMenu(
    audio: AudioMixerController,
    state: PauseMenuState,
    callbacks: PauseMenuCallbacks,
    controlSettings?: ControlSettingsController,
  ): void;
  showEndScreen(
    summary: RunSummary,
    onReturnHub: () => void,
    extra?: { chargeLevel?: ChargeEvolutionLevel },
  ): void;
}

export function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function formatDuration(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function getActRoman(act: ActNumber): string {
  switch (act) {
    case 2:
      return 'ACT II';
    case 3:
      return 'ACT III';
    case 1:
    default:
      return 'ACT I';
  }
}

export function getChestTierRoman(level: 1 | 2 | 3 | 4): string {
  switch (level) {
    case 1:
      return 'Ⅰ';
    case 2:
      return 'Ⅱ';
    case 3:
      return 'Ⅲ';
    case 4:
    default:
      return 'Ⅳ';
  }
}

export function renderWeaponUpgradeSvg(weaponId: WeaponId): string {
  if (weaponId === 'rail_hammer') {
    return '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><path d="M4 7h10v5H4zM14 9h6v3h-6zM8 12v9h3v-9z"/><path d="M18 3l1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2z"/></svg>';
  }
  return '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><path d="M4 20l5-5M7 13l4 4M9 15L20 4"/><path d="M7 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2z"/></svg>';
}

export function getRarityLabel(rarity: RelicRarity): string {
  switch (rarity) {
    case 'epic':
      return 'EPIC // 史诗';
    case 'rare':
      return 'RARE // 稀有';
    case 'common':
    default:
      return 'COMMON // 标准';
  }
}

export function getShopKindLabel(kind: ShopItemOffer['kind']): string {
  switch (kind) {
    case 'relic':
      return 'CHIP // 核心芯片';
    case 'weapon_upgrade':
      return 'UPG // 武器强化';
    case 'weapon_mod':
      return 'MOD // 武器重铸';
    case 'heal':
      return 'MED // 纳米修复';
    case 'shield':
      return 'SHD // 护盾超充';
    case 'purge':
      return 'CLN // 神经净化';
    case 'flask_refill':
      return 'FLK // 血瓶充能';
    case 'charge_evolution':
      return 'EVO // 奥义升阶';
  }
}

export function getChargeTierShortLabel(level: ChargeEvolutionLevel): string {
  switch (level) {
    case 3:
      return '满月';
    case 2:
      return '残月';
    case 1:
    default:
      return '初式';
  }
}

export function renderRelicSvg(iconKey: string): string {
  const paths: Record<string, string> = {
    bolt: '<path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z"/>',
    chain: '<path d="M9 15l6-6M7 10L4 13a3 3 0 004 4l3-3M17 14l3-3a3 3 0 00-4-4l-3 3"/>',
    dagger: '<path d="M19 3l-8 8-4 1-4 4 3 3 4-4 1-4 8-8z"/>',
    shield: '<path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z"/>',
    wave: '<path d="M3 16c2-3 4-3 6 0s4 3 6 0 4-3 6 0M6 10c2-2 4-2 6 0s4 2 6 0"/>',
    heart: '<path d="M12 20s-7-4.5-8.5-9A4.5 4.5 0 0112 6a4.5 4.5 0 018.5 5C19 15.5 12 20 12 20z"/>',
    hammer: '<path d="M4 7h10v5H4zM14 9h6v3h-6zM8 12v9h3v-9z"/>',
    shard: '<path d="M12 2l6 10-6 10-6-10 6-10z"/>',
    phase: '<path d="M4 7h6v10H4zM11 5h4v14h-4zM17 8h3v8h-3z"/>',
    acid: '<path d="M12 3s6 6.5 6 11a6 6 0 11-12 0c0-4.5 6-11 6-11z"/>',
    charge:
      '<circle cx="12" cy="12" r="4"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5.5 5.5l2.5 2.5M16 16l2.5 2.5M18.5 5.5L16 8M8 16l-2.5 2.5"/>',
    pogo: '<path d="M12 3v12M8 11l4 4 4-4M4 19c2.5-2 5.5-2.5 8-2.5s5.5.5 8 2.5"/>',
    morph: '<path d="M4 8h14l-3.5-3.5M18 8l-3.5 3.5M20 16H6l3.5-3.5M6 16l3.5 3.5"/>',
    poise: '<path d="M4 12h4l2-5 4 10 2-5h4"/>',
    nova: '<circle cx="12" cy="12" r="3"/><path d="M12 2l2 5 5-2-2 5 5 2-5 2 2 5-5-2-2 5-2-5-5 2 2-5-5-2 5-2-2-5 5 2z"/>',
    deflect: '<path d="M4 18L14 8M14 8h-5M14 8v5M16 4l4 4-4 4"/>',
    crescent: '<path d="M18 5A8 8 0 1018 19a6 6 0 110-14z"/>',
    lightning: '<path d="M13 2L5 13h6l-2 9 10-12h-6l2-8z"/>',
    armor: '<path d="M5 4h14v7c0 5-3 8-7 10-4-2-7-5-7-10V4zM9 9h6M12 9v6"/>',
    air: '<path d="M4 10h12a2 2 0 100-4M4 14h15a2 2 0 110 4M4 18h9"/>',
    greed: '<path d="M12 2l7 6-7 14L5 8l7-6zM5 8h14"/>',
    heal: '<path d="M9 4h6v5h5v6h-5v5H9v-5H4V9h5V4z"/>',
    blade: '<path d="M4 20l5-5M7 13l4 4M9 15L20 4"/>',
    star: '<path d="M12 2l3 7h7l-5.5 4.5L18.5 21 12 16.5 5.5 21l2-7.5L2 9h7l3-7z"/>',
  };
  const body = paths[iconKey] ?? '<polygon points="12 3 21 12 12 21 3 12 12 3"/>';
  return `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter">${body}</svg>`;
}

export const MODAL_CONFIRM_GUARD_MS = 220;

export function formatGamepadLabel(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '标准手柄';
  const cleaned = trimmed.replace(/\s*\(STANDARD GAMEPAD[^)]*\)/i, '').trim();
  return cleaned.length > 24 ? `${cleaned.slice(0, 23)}…` : cleaned;
}

export function getTouchModeLabel(mode: 'auto' | 'always' | 'off'): string {
  switch (mode) {
    case 'always':
      return '常开';
    case 'off':
      return '关闭';
    case 'auto':
    default:
      return '自动';
  }
}

export function getKeyLabel(
  controls: ControlSettingsController | undefined,
  action: BindableAction,
  fallback: string,
): string {
  return controls ? controls.getActionDisplayLabel(action, 'keyboard') : fallback;
}

export function getGpLabel(
  controls: ControlSettingsController | undefined,
  action: BindableAction,
  fallback: string,
): string {
  return controls ? controls.getActionDisplayLabel(action, 'gamepad') : fallback;
}

export function getMoveSummary(controls: ControlSettingsController | undefined): string {
  if (!controls) return 'WASD';
  const kb = controls.getKeyBindings();
  const ml = kb.move_left[0];
  const mr = kb.move_right[0];
  const mu = kb.move_up[0];
  const md = kb.move_down[0];
  if (ml === 'KeyA' && mr === 'KeyD' && mu === 'KeyW' && md === 'KeyS') return 'WASD';
  if (
    ml === 'ArrowLeft' &&
    mr === 'ArrowRight' &&
    mu === 'ArrowUp' &&
    md === 'ArrowDown'
  ) {
    return '←↑↓→';
  }
  return `${controls.getCodeDisplayLabel(ml)}/${controls.getCodeDisplayLabel(mr)}`;
}
