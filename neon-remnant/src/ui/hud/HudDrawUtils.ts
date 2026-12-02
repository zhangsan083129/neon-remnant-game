import {
  CHEST_TIER_DEFS,
  LOGICAL_WIDTH,
  PALETTE,
} from '../../core/Config';
import type {
  ActNumber,
  ComboRank,
  InteractableEntity,
  RoomType,
  ViewportTransform,
  WeaponId,
} from '../../types/game';

export const FONT_STACK =
  "'JetBrains Mono', 'Cascadia Code', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans CJK SC', 'WenQuanYi Micro Hei', 'Source Han Sans SC', 'Noto Sans SC', system-ui, sans-serif";

export const CONTROL_HINT_KEYBOARD =
  'WASD 移动 · S/↓ 下穿平台 · SPACE 跳 · J 斩/自由蓄力 · K/SHIFT 冲刺 · Q 切武 · R 血瓶 · E 交互 · ESC 暂停';
export const CONTROL_HINT_GAMEPAD =
  '左摇杆/十字键 移动 · 下推下穿 · [A] 跳 · [X] 斩/自由蓄力 · [RT] 冲刺 · [Y] 切武 · [LB] 血瓶 · [B] 交互 · [START] 暂停';

export const SHIELD_BLUE = '#38B6FF';
export const ELITE_ACCENT = '#FF4E6A';
export const LOCKDOWN_CRIMSON = '#FF2A5F';
export const TRIAL_ACCENT = '#FF5522';
export const STAGE_PORTAL_ACCENT = '#C084FC';

// Minimap top-right header & footer geometry (pixel-locked to src/world/Minimap.ts)
export const MINIMAP_PANEL_W = 158;
export const MINIMAP_PANEL_H = 100;
export const MINIMAP_MARGIN = 8;
export const MINIMAP_PANEL_X = LOGICAL_WIDTH - MINIMAP_PANEL_W - MINIMAP_MARGIN; // 474
export const MINIMAP_PANEL_Y = MINIMAP_MARGIN; // 8
export const MINIMAP_HEADER_H = 13;
export const MINIMAP_FOOTER_H = 12;

// Diegetic Overhead Dash CD Bar, Charge Gauge & 2.5s Charge Cooldown Bar tuning
export const DASH_BAR_LOGICAL_W = 26;
export const DASH_BAR_LOGICAL_H = 3.2;
export const DASH_IDLE_HOLD_SEC = 0.45;
export const DASH_FADE_OUT_SEC = 0.28;
export const DASH_READY_FLASH_SEC = 0.24;

export const CHARGE_BAR_LOGICAL_W = 30;
export const CHARGE_BAR_LOGICAL_H = 3.8;
export const CHARGE_FULL_FLASH_SEC = 0.22;
export const CHARGE_CD_BAR_LOGICAL_W = 24;
export const CHARGE_CD_BAR_LOGICAL_H = 2.6;
export const CHARGE_CD_READY_FLASH_SEC = 0.34;

// Pooled High-DPI world floating combat texts
export const MAX_FLOATING_TEXTS = 72;

export interface FloatingTextItem {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  text: string;
  color: string;
  glowColor: string;
  baseFontPx: number;
  bold: boolean;
  popScale: number;
  life: number;
  maxLife: number;
}

export interface RoomBannerState {
  name: string;
  subtitle: string;
  roomType: RoomType;
  timer: number;
  maxTimer: number;
}

export interface FlawlessBannerState {
  roomId: string;
  timer: number;
  maxTimer: number;
}

export interface ToastItem {
  text: string;
  color: string;
  timer: number;
  maxTimer: number;
}

export interface ExplicitWorldPrompt {
  visible: boolean;
  worldX: number;
  worldY: number;
  key: string;
  label: string;
  cost?: number;
  accentColor?: string;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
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

export function getRoomAccent(type: RoomType): string {
  switch (type) {
    case 'boss':
      return PALETTE.NEON_MAGENTA;
    case 'elite':
      return ELITE_ACCENT;
    case 'trial':
      return TRIAL_ACCENT;
    case 'forge':
      return PALETTE.SPIRE_GOLD;
    case 'altar':
      return PALETTE.ACID_GREEN;
    case 'shop':
    case 'relic':
    case 'secret':
      return PALETTE.NEON_AMBER;
    case 'hub':
    case 'combat':
    default:
      return PALETTE.NEON_CYAN;
  }
}

export function getInteractableAccent(item: InteractableEntity): string {
  switch (item.type) {
    case 'cursed_chest':
      return PALETTE.NEON_MAGENTA;
    case 'trial_obelisk':
      return TRIAL_ACCENT;
    case 'weapon_anvil':
      return PALETTE.SPIRE_GOLD;
    case 'stage_portal':
      return STAGE_PORTAL_ACCENT;
    case 'chest':
      if (item.chestTier && CHEST_TIER_DEFS[item.chestTier]) {
        return CHEST_TIER_DEFS[item.chestTier].accentColor;
      }
      return PALETTE.NEON_AMBER;
    case 'altar':
    case 'shop_item':
      return PALETTE.NEON_AMBER;
    case 'heal_pod':
      return PALETTE.ACID_GREEN;
    case 'terminal':
    case 'portal':
    default:
      return PALETTE.NEON_CYAN;
  }
}

export function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function traceSlantedBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  skew: number,
): void {
  const s = Math.max(0, Math.min(skew, w * 0.45));
  ctx.beginPath();
  ctx.moveTo(x + s, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w - s, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
}

export function sizeToBaseFontPx(size?: 'sm' | 'md' | 'lg' | 'xl'): number {
  switch (size) {
    case 'sm':
      return 7.8;
    case 'lg':
      return 11.4;
    case 'xl':
      return 14.2;
    case 'md':
    default:
      return 9.6;
  }
}

export interface HudOverlayState {
  unsubscribers: Array<() => void>;
  readonly floatingTexts: FloatingTextItem[];
  textCursor: number;

  banner: RoomBannerState | null;
  flawlessBanner: FlawlessBannerState | null;
  toasts: ToastItem[];

  phaseBarrierFlashTimer: number;
  prevPhaseBarrierCooling: boolean;

  comboRankPopTimer: number;
  readonly comboRankPopMax: number;
  comboHitBumpTimer: number;
  readonly comboHitBumpMax: number;
  comboShatterTimer: number;
  readonly comboShatterMax: number;
  shatterPrevCombo: number;
  shatterPrevRank: ComboRank;
  shatterLostStacks: number;
  capDepletedFlashTimer: number;
  capRechargeFlashTimer: number;
  v7WipeNoticeBanner: { message: string; timer: number; maxTimer: number } | null;

  hpFullFlashTimer: number;
  flaskUseFlashTimer: number;
  flaskRefillFlashTimer: number;
  flaskEmptyFlashTimer: number;
  flaskFeedbackCooldown: number;
  chargeEvoFlashTimer: number;

  worldPromptOverride: ExplicitWorldPrompt | null;

  playerLagHp: number;
  playerLagHold: number;
  lastPlayerHp: number;

  bossLagHp: number;
  bossLagHold: number;
  lastBossId: string;
  lastBossHp: number;

  dashBarAlpha: number;
  dashIdleFullTimer: number;
  dashReadyFlashTimer: number;
  prevDashOnCooldown: boolean;
  dashEventTriggered: boolean;
  dashPendingDt: number;
  lastRenderTime: number;
  prevChargeFull: boolean;
  chargeFullFlashTimer: number;
  chargeCdReadyFlashTimer: number;
  chargeCdReadyWeapon: WeaponId;
  lockdownWavePulseTimer: number;
  trackedWaveCurrent: number;
  trackedWaveTotal: number;
}

export function createInitialHudOverlayState(): HudOverlayState {
  return {
    unsubscribers: [],
    floatingTexts: Array.from({ length: MAX_FLOATING_TEXTS }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: -36,
      text: '',
      color: PALETTE.TEXT_LIGHT,
      glowColor: '',
      baseFontPx: 9.6,
      bold: true,
      popScale: 1.2,
      life: 0,
      maxLife: 0.72,
    })),
    textCursor: 0,
    banner: null,
    flawlessBanner: null,
    toasts: [],
    phaseBarrierFlashTimer: 0,
    prevPhaseBarrierCooling: false,
    comboRankPopTimer: 0,
    comboRankPopMax: 0.42,
    comboHitBumpTimer: 0,
    comboHitBumpMax: 0.16,
    comboShatterTimer: 0,
    comboShatterMax: 0.58,
    shatterPrevCombo: 0,
    shatterPrevRank: '',
    shatterLostStacks: 0,
    capDepletedFlashTimer: 0,
    capRechargeFlashTimer: 0,
    v7WipeNoticeBanner: null,
    hpFullFlashTimer: 0,
    flaskUseFlashTimer: 0,
    flaskRefillFlashTimer: 0,
    flaskEmptyFlashTimer: 0,
    flaskFeedbackCooldown: 0,
    chargeEvoFlashTimer: 0,
    worldPromptOverride: null,
    playerLagHp: -1,
    playerLagHold: 0,
    lastPlayerHp: -1,
    bossLagHp: -1,
    bossLagHold: 0,
    lastBossId: '',
    lastBossHp: -1,
    dashBarAlpha: 0,
    dashIdleFullTimer: 999,
    dashReadyFlashTimer: 0,
    prevDashOnCooldown: false,
    dashEventTriggered: false,
    dashPendingDt: 0,
    lastRenderTime: -1,
    prevChargeFull: false,
    chargeFullFlashTimer: 0,
    chargeCdReadyFlashTimer: 0,
    chargeCdReadyWeapon: 'neon_blade',
    lockdownWavePulseTimer: 0,
    trackedWaveCurrent: 1,
    trackedWaveTotal: 1,
  };
}

export function drawCyberBox(
  ctx: CanvasRenderingContext2D,
  transform: ViewportTransform,
  lx: number,
  ly: number,
  lw: number,
  lh: number,
  bg: string,
  border: string,
): void {
  const pos = transform.logicalToScreen(lx, ly);
  const w = lw * transform.scaleX;
  const h = lh * transform.scaleY;
  const scale = Math.min(transform.scaleX, transform.scaleY);

  ctx.fillStyle = bg;
  ctx.fillRect(pos.x, pos.y, w, h);
  ctx.strokeStyle = border;
  ctx.lineWidth = Math.max(1, 0.6 * scale);
  ctx.strokeRect(pos.x + 0.5, pos.y + 0.5, w - 1, h - 1);
}

export function drawShardIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
): void {
  const rx = 3.2 * scale;
  const ry = 4.6 * scale;
  ctx.save();
  ctx.fillStyle = PALETTE.NEON_AMBER;
  ctx.beginPath();
  ctx.moveTo(cx, cy - ry);
  ctx.lineTo(cx + rx, cy);
  ctx.lineTo(cx, cy + ry);
  ctx.lineTo(cx - rx, cy);
  ctx.closePath();
  ctx.fill();

  // Specular facet
  ctx.fillStyle = PALETTE.WHITE;
  ctx.beginPath();
  ctx.moveTo(cx, cy - ry * 0.72);
  ctx.lineTo(cx + rx * 0.42, cy - ry * 0.12);
  ctx.lineTo(cx, cy + ry * 0.12);
  ctx.lineTo(cx - rx * 0.32, cy - ry * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawWeaponIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  weaponId: WeaponId,
  color: string,
  scale: number,
): void {
  ctx.fillStyle = 'rgba(26, 32, 48, 0.92)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.STEEL_MID;
  ctx.lineWidth = Math.max(1, 0.55 * scale);
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

  ctx.save();
  if (weaponId === 'neon_blade') {
    // Crisp diagonal glowing plasma katana
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.8, 2.0 * scale);
    ctx.lineCap = 'round';
    ctx.shadowColor = color;
    ctx.shadowBlur = Math.max(2, 2.5 * scale);
    ctx.beginPath();
    ctx.moveTo(x + w * 0.34, y + h * 0.68);
    ctx.lineTo(x + w * 0.84, y + h * 0.18);
    ctx.stroke();

    // White hot core edge
    ctx.shadowBlur = 0;
    ctx.strokeStyle = PALETTE.WHITE;
    ctx.lineWidth = Math.max(0.8, 0.85 * scale);
    ctx.beginPath();
    ctx.moveTo(x + w * 0.4, y + h * 0.62);
    ctx.lineTo(x + w * 0.82, y + h * 0.2);
    ctx.stroke();

    // Tsuba guard & wrapped grip
    ctx.strokeStyle = PALETTE.RUST_LIGHT;
    ctx.lineWidth = Math.max(1.4, 1.5 * scale);
    ctx.beginPath();
    ctx.moveTo(x + w * 0.22, y + h * 0.56);
    ctx.lineTo(x + w * 0.46, y + h * 0.8);
    ctx.stroke();

    ctx.strokeStyle = PALETTE.STEEL_LIGHT;
    ctx.lineWidth = Math.max(1.6, 1.7 * scale);
    ctx.beginPath();
    ctx.moveTo(x + w * 0.32, y + h * 0.7);
    ctx.lineTo(x + w * 0.18, y + h * 0.84);
    ctx.stroke();
  } else {
    // Heavy industrial rail hammer
    ctx.fillStyle = PALETTE.STEEL_LIGHT;
    ctx.fillRect(x + w * 0.43, y + h * 0.46, w * 0.16, h * 0.4);

    ctx.fillStyle = color;
    ctx.fillRect(x + w * 0.18, y + h * 0.16, w * 0.64, h * 0.34);

    ctx.fillStyle = PALETTE.WHITE;
    ctx.fillRect(x + w * 0.24, y + h * 0.22, w * 0.52, Math.max(1, h * 0.09));
  }
  ctx.restore();
}

export function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  if (!text) return [];
  if (ctx.measureText(text).width <= maxWidth) return [text];
  const lines: string[] = [];
  let current = '';
  for (const ch of text) {
    const candidate = current + ch;
    if (current.length > 0 && ctx.measureText(candidate).width > maxWidth) {
      lines.push(current);
      current = ch;
    } else {
      current = candidate;
    }
  }
  if (current.length > 0) lines.push(current);
  return lines;
}

export function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  const ellipsis = '…';
  let end = text.length;
  while (end > 1 && ctx.measureText(text.slice(0, end) + ellipsis).width > maxWidth) {
    end -= 1;
  }
  return text.slice(0, end) + ellipsis;
}
