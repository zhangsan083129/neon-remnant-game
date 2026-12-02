import {
  BIOME_DEFS,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  PALETTE,
} from '../../core/Config';
import type {
  ActNumber,
  BiomeId,
  ControlSettingsController,
  HighDpiBuildReader,
  InputDeviceKind,
  OverclockHeatLevel,
  PlayerSnapshot,
  RoomInstance,
  ViewportTransform,
  WorldGraph,
} from '../../types/game';
import {
  CONTROL_HINT_GAMEPAD,
  CONTROL_HINT_KEYBOARD,
  FONT_STACK,
  MINIMAP_FOOTER_H,
  MINIMAP_HEADER_H,
  MINIMAP_PANEL_H,
  MINIMAP_PANEL_W,
  MINIMAP_PANEL_X,
  MINIMAP_PANEL_Y,
  clamp,
  getActRoman,
  getRoomAccent,
  truncateText,
  wrapTextLines,
  type HudOverlayState,
} from './HudDrawUtils';
import { getLastMinimapBossMarker } from '../../world/Minimap';

export function renderBannerAndToasts(
  hud: HudOverlayState,
  ctx: CanvasRenderingContext2D,
  transform: ViewportTransform,
  time: number,
  bossActive: boolean,
  lockdownActive = false,
  trialActive = false,
): void {
  // Strictly confine banner & toasts inside clear top-center lane [214, MINIMAP_PANEL_X - 4]
  // so they never overlap top-left HUD (x<=208) or expanded top-right Minimap (x>=474).
  const sx = transform.scaleX;
  const sy = transform.scaleY;
  const scale = Math.min(sx, sy);

  const laneLeft = 214;
  const laneRight = MINIMAP_PANEL_X - 4; // 470
  const laneMaxW = laneRight - laneLeft - 4; // 252
  const laneCenterX = (laneLeft + laneRight) * 0.5;
  const baseY = (bossActive ? 34 : 10) + (trialActive ? 22 : 0);
  const startY = lockdownActive ? baseY + 17 : baseY;
  let nextToastY = startY;

  if (hud.banner) {
    const elapsed = hud.banner.maxTimer - hud.banner.timer;
    let alpha = 1;
    if (elapsed < 0.25) {
      alpha = clamp(elapsed / 0.25, 0, 1);
    } else if (hud.banner.timer < 0.7) {
      alpha = clamp(hud.banner.timer / 0.7, 0, 1);
    }

    const accent = getRoomAccent(hud.banner.roomType);
    const boxW = 224;
    const hasSub = hud.banner.subtitle.length > 0;
    const boxH = hasSub ? 32 : 21;
    const boxX = clamp(laneCenterX - boxW * 0.5, laneLeft, laneRight - boxW);
    const boxY = startY;

    const pos = transform.logicalToScreen(boxX, boxY);
    const wPx = boxW * sx;
    const hPx = boxH * sy;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(11, 14, 23, 0.86)';
    ctx.fillRect(pos.x, pos.y, wPx, hPx);

    // Top & inset bottom neon accent lines
    ctx.fillStyle = accent;
    ctx.fillRect(pos.x, pos.y, wPx, Math.max(1.2, 1.2 * sy));
    ctx.fillRect(pos.x + 18 * sx, pos.y + hPx - Math.max(1, 1 * sy), wPx - 36 * sx, Math.max(1, 1 * sy));
    // Corner ticks
    ctx.fillRect(pos.x, pos.y, Math.max(2, 2 * sx), 6 * sy);
    ctx.fillRect(pos.x + wPx - Math.max(2, 2 * sx), pos.y, Math.max(2, 2 * sx), 6 * sy);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${Math.max(10, 9.6 * scale)}px ${FONT_STACK}`;
    ctx.fillStyle = PALETTE.TEXT_LIGHT;
    const titleText = truncateText(ctx, hud.banner.name, (boxW - 14) * sx);
    ctx.fillText(
      titleText,
      pos.x + wPx * 0.5,
      pos.y + (hasSub ? 11.5 * sy : hPx * 0.5 + 0.5),
    );

    if (hasSub) {
      ctx.font = `600 ${Math.max(8, 6.8 * scale)}px ${FONT_STACK}`;
      ctx.fillStyle = accent;
      const subText = truncateText(ctx, hud.banner.subtitle, (boxW - 14) * sx);
      ctx.fillText(subText, pos.x + wPx * 0.5, pos.y + 23.5 * sy);
    }

    ctx.restore();
    nextToastY = boxY + boxH + 5;
  }

  // v6.0 High-Impact Animated Flawless Room Clear Banner (~2.6s)
  if (hud.flawlessBanner) {
    const fb = hud.flawlessBanner;
    const elapsed = fb.maxTimer - fb.timer;
    let alpha = 1;
    let scaleXAnim = 1;
    let slideY = 0;

    if (elapsed < 0.22) {
      const p = clamp(elapsed / 0.22, 0, 1);
      const easeOut = 1 - Math.pow(1 - p, 3);
      alpha = p;
      scaleXAnim = 0.84 + 0.16 * easeOut;
      slideY = (1 - easeOut) * -6;
    } else if (fb.timer < 0.45) {
      alpha = clamp(fb.timer / 0.45, 0, 1);
    }

    const headline = '★ 无伤肃清 FLAWLESS · 宝箱概率 +18% & 品质提升';
    const boxW = Math.min(248, laneMaxW);
    const boxH = 26;
    const boxX = clamp(laneCenterX - boxW * 0.5, laneLeft, laneRight - boxW);
    const boxY = nextToastY + slideY;

    const pos = transform.logicalToScreen(boxX, boxY);
    const wPx = boxW * sx;
    const hPx = boxH * sy;
    const cx = pos.x + wPx * 0.5;
    const cy = pos.y + hPx * 0.5;
    const pulse = 0.72 + 0.28 * Math.sin(time * 11);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy);
    if (Math.abs(scaleXAnim - 1) > 0.004) {
      ctx.scale(scaleXAnim, 1);
    }

    // Rich gold-to-cyber dark backdrop with animated outer glow
    ctx.save();
    ctx.shadowColor = PALETTE.SPIRE_GOLD;
    ctx.shadowBlur = Math.max(6, 9 * scale) * pulse;
    const bgGrad = ctx.createLinearGradient(-wPx * 0.5, 0, wPx * 0.5, 0);
    bgGrad.addColorStop(0, 'rgba(18, 16, 26, 0.93)');
    bgGrad.addColorStop(0.5, 'rgba(46, 33, 8, 0.95)');
    bgGrad.addColorStop(1, 'rgba(14, 24, 34, 0.93)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(-wPx * 0.5, -hPx * 0.5, wPx, hPx);
    ctx.strokeStyle = PALETTE.SPIRE_GOLD;
    ctx.lineWidth = Math.max(1.2, 0.85 * scale);
    ctx.strokeRect(-wPx * 0.5 + 0.5, -hPx * 0.5 + 0.5, wPx - 1, hPx - 1);
    ctx.restore();

    // Animated sweeping sheen highlight inside banner
    ctx.save();
    ctx.beginPath();
    ctx.rect(-wPx * 0.5, -hPx * 0.5, wPx, hPx);
    ctx.clip();
    const sheenCycle = ((elapsed * 1.15) % 1.4) - 0.2;
    const sheenX = -wPx * 0.5 + sheenCycle * wPx;
    const sheenW = wPx * 0.24;
    const sheenGrad = ctx.createLinearGradient(sheenX - sheenW, 0, sheenX + sheenW, 0);
    sheenGrad.addColorStop(0, 'rgba(255, 244, 194, 0)');
    sheenGrad.addColorStop(0.5, 'rgba(255, 244, 194, 0.24)');
    sheenGrad.addColorStop(1, 'rgba(0, 240, 255, 0)');
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(sheenX - sheenW, -hPx * 0.5, sheenW * 2, hPx);
    ctx.restore();

    // Side gold & cyan accent bars
    const sideBarW = Math.max(2.5, 3 * sx);
    ctx.fillStyle = PALETTE.SPIRE_GOLD;
    ctx.fillRect(-wPx * 0.5, -hPx * 0.5, sideBarW, hPx);
    ctx.fillStyle = PALETTE.NEON_CYAN;
    ctx.fillRect(wPx * 0.5 - sideBarW, -hPx * 0.5, sideBarW, hPx);

    // Kicker micro-label
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${Math.max(7, 5.2 * scale)}px ${FONT_STACK}`;
    ctx.fillStyle = PALETTE.NEON_CYAN;
    ctx.fillText('PERFECT CLEAR BONUS // 无伤战果', 0, -hPx * 0.24, wPx - 14 * sx);

    // Main high-impact headline
    let mainFontPx = Math.max(9.5, 7.2 * scale);
    ctx.font = `800 ${mainFontPx}px ${FONT_STACK}`;
    if (ctx.measureText(headline).width > wPx - 14 * sx) {
      mainFontPx = Math.max(8.5, 6.2 * scale);
      ctx.font = `800 ${mainFontPx}px ${FONT_STACK}`;
    }
    ctx.shadowColor = PALETTE.SPIRE_GOLD;
    ctx.shadowBlur = Math.max(3, 4 * scale);
    ctx.fillStyle = '#FFF5C8';
    ctx.fillText(headline, 0, hPx * 0.19, wPx - 12 * sx);

    ctx.restore();
    nextToastY = boxY + boxH + 5;
  }

  // v7.0 One-Time Economy Wipe Notice Banner (auto-wrapping, readable 7.5s, never truncates)
  if (hud.v7WipeNoticeBanner) {
    const nb = hud.v7WipeNoticeBanner;
    const elapsed = nb.maxTimer - nb.timer;
    let alpha = 1;
    if (elapsed < 0.28) {
      alpha = clamp(elapsed / 0.28, 0, 1);
    } else if (nb.timer < 0.65) {
      alpha = clamp(nb.timer / 0.65, 0, 1);
    }

    const noticeW = Math.min(250, laneMaxW);
    const padX = 8;
    const fontPx = Math.max(8.5, 6.4 * scale);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `600 ${fontPx}px ${FONT_STACK}`;
    const lines = wrapTextLines(ctx, nb.message, (noticeW - padX * 2 - 4) * sx);
    const lineStepLogical = 9.5;
    const boxH = 14 + lines.length * lineStepLogical + 4;
    const boxX = clamp(laneCenterX - noticeW * 0.5, laneLeft, laneRight - noticeW);
    const boxY = nextToastY;
    const pos = transform.logicalToScreen(boxX, boxY);
    const wPx = noticeW * sx;
    const hPx = boxH * sy;
    const pulse = 0.72 + 0.28 * Math.sin(time * 5.2);

    // Cyber notice plate
    ctx.save();
    ctx.shadowColor = PALETTE.NEON_CYAN;
    ctx.shadowBlur = Math.max(4, 6 * scale) * pulse;
    ctx.fillStyle = 'rgba(10, 16, 28, 0.94)';
    ctx.fillRect(pos.x, pos.y, wPx, hPx);
    ctx.strokeStyle = PALETTE.SPIRE_GOLD;
    ctx.lineWidth = Math.max(1, 0.75 * scale);
    ctx.strokeRect(pos.x + 0.5, pos.y + 0.5, wPx - 1, hPx - 1);
    ctx.restore();

    // Left gold-cyan stripe
    const stripeW = Math.max(2.5, 3 * sx);
    ctx.fillStyle = PALETTE.SPIRE_GOLD;
    ctx.fillRect(pos.x, pos.y, stripeW, hPx * 0.5);
    ctx.fillStyle = PALETTE.NEON_CYAN;
    ctx.fillRect(pos.x, pos.y + hPx * 0.5, stripeW, hPx * 0.5);

    // Kicker line
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${Math.max(7.5, 5.5 * scale)}px ${FONT_STACK}`;
    ctx.fillStyle = PALETTE.SPIRE_GOLD;
    ctx.fillText(
      'BALANCE NOTICE // 平衡性更新说明',
      pos.x + (padX + 2) * sx,
      pos.y + 6.5 * sy,
      wPx - (padX * 2 + 4) * sx,
    );

    // Wrapped message lines
    ctx.font = `600 ${fontPx}px ${FONT_STACK}`;
    ctx.fillStyle = PALETTE.TEXT_LIGHT;
    for (let li = 0; li < lines.length; li += 1) {
      ctx.fillText(
        lines[li],
        pos.x + (padX + 2) * sx,
        pos.y + (16.5 + li * lineStepLogical) * sy,
      );
    }

    // Slim bottom read-timer progress bar
    const remainRatio = clamp(nb.timer / Math.max(0.1, nb.maxTimer), 0, 1);
    const railH = Math.max(1.5, 1.5 * sy);
    ctx.fillStyle = 'rgba(255, 216, 89, 0.18)';
    ctx.fillRect(pos.x + stripeW, pos.y + hPx - railH, wPx - stripeW, railH);
    ctx.fillStyle = PALETTE.NEON_CYAN;
    ctx.fillRect(pos.x + stripeW, pos.y + hPx - railH, (wPx - stripeW) * remainRatio, railH);

    ctx.restore();
    nextToastY = boxY + boxH + 5;
  }

  // Floating cyber toast queue (strictly inside logical [214, 492])
  const laneLeftPx = laneLeft * sx;
  const laneRightPx = laneRight * sx;
  const laneCenterPx = laneCenterX * sx;
  const laneMaxWPx = laneMaxW * sx;

  for (let i = 0; i < hud.toasts.length; i += 1) {
    const toast = hud.toasts[i];
    const elapsed = toast.maxTimer - toast.timer;
    let alpha = 1;
    if (elapsed < 0.15) {
      alpha = clamp(elapsed / 0.15, 0, 1);
    } else if (toast.timer < 0.45) {
      alpha = clamp(toast.timer / 0.45, 0, 1);
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let fontPx = Math.max(9, 7.6 * scale);
    ctx.font = `700 ${fontPx}px ${FONT_STACK}`;
    let textW = Math.ceil(ctx.measureText(toast.text).width);
    const hPad = Math.max(12, 16 * sx);

    if (textW + hPad > laneMaxWPx) {
      fontPx = Math.max(8, 6.7 * scale);
      ctx.font = `700 ${fontPx}px ${FONT_STACK}`;
      textW = Math.ceil(ctx.measureText(toast.text).width);
    }

    const displayText = truncateText(ctx, toast.text, laneMaxWPx - hPad);
    const finalTextW = Math.ceil(ctx.measureText(displayText).width);

    const pillW = Math.min(laneMaxWPx, Math.max(88 * sx, finalTextW + hPad));
    const pillH = 15.5 * sy;
    const pillX = clamp(
      laneCenterPx - pillW * 0.5,
      laneLeftPx,
      laneRightPx - pillW,
    );
    const pillY = (nextToastY + i * 18.5) * sy;

    ctx.fillStyle = 'rgba(11, 14, 23, 0.92)';
    ctx.fillRect(pillX, pillY, pillW, pillH);
    ctx.strokeStyle = toast.color;
    ctx.lineWidth = Math.max(1, 0.6 * scale);
    ctx.strokeRect(pillX + 0.5, pillY + 0.5, pillW - 1, pillH - 1);

    ctx.fillStyle = toast.color;
    ctx.fillRect(pillX, pillY, Math.max(2.5, 3 * sx), pillH);

    ctx.fillStyle = PALETTE.TEXT_LIGHT;
    ctx.fillText(displayText, pillX + pillW * 0.5 + 1.5 * sx, pillY + pillH * 0.5 + 0.5);
    ctx.restore();
  }
}

function formatCurrentRoomStatus(room: RoomInstance): { text: string; color: string } {
  if (room.isHub) return { text: '● 当前：休眠舱中枢', color: '#6CF7FF' };
  if (room.type === 'boss' || room.isBossRoom) {
    return {
      text: room.cleared ? '☠ 当前：首领房 [已击破]' : '☠ 当前：首领决战房',
      color: '#FF4E9B',
    };
  }
  if (room.type === 'elite' || room.isEliteRoom) {
    return {
      text: room.cleared ? '★ 当前：精英区 [已肃清]' : '★ 当前：精英拦截区 [未肃清]',
      color: '#FFB84D',
    };
  }
  if (room.type === 'shop') return { text: '◈ 当前：黑市补给站', color: PALETTE.ACID_GREEN };
  if (room.type === 'forge') return { text: '⚒ 当前：武器锻造台', color: PALETTE.SPIRE_GOLD };
  if (room.type === 'trial') return { text: '⚔ 当前：试炼竞技场', color: '#FF8547' };
  if (room.type === 'relic') return { text: '❖ 当前：芯片密室', color: PALETTE.NEON_AMBER };
  if (room.type === 'altar') return { text: '❖ 当前：协议祭坛', color: PALETTE.NEON_AMBER };
  if (room.type === 'secret') return { text: '✧ 当前：隐藏密室', color: '#D68FFF' };
  const suffix = room.lockdownActive ? ' [封锁]' : room.cleared ? ' [已肃清]' : ' [未肃清]';
  return {
    text: `● 当前：${room.name}${suffix}`,
    color: room.lockdownActive ? '#FF5C7C' : room.cleared ? '#9EEFFF' : '#E2EEFF',
  };
}

export function renderMinimapHeader(
  ctx: CanvasRenderingContext2D,
  world: WorldGraph,
  currentRoomId: string,
  transform: ViewportTransform,
  act: ActNumber,
  biome: BiomeId,
  time = 0,
): void {
  const sx = transform.scaleX;
  const sy = transform.scaleY;
  const scale = Math.min(sx, sy);
  const biomeDef = BIOME_DEFS[biome];
  const currentRoom = world.rooms.get(currentRoomId);

  let visitedCount = 0;
  for (const r of world.rooms.values()) {
    if (r.visited || r.id === currentRoomId) {
      visitedCount += 1;
    }
  }
  const totalRooms = world.rooms.size;

  const topLeft = transform.logicalToScreen(MINIMAP_PANEL_X + 1, MINIMAP_PANEL_Y + 1);
  const innerW = (MINIMAP_PANEL_W - 2) * sx;
  const innerH = (MINIMAP_HEADER_H - 2) * sy;

  ctx.save();
  ctx.fillStyle = 'rgba(18, 26, 42, 0.96)';
  ctx.fillRect(topLeft.x, topLeft.y, innerW, innerH);

  const centerY = transform.logicalToScreen(0, MINIMAP_PANEL_Y + MINIMAP_HEADER_H * 0.5).y;
  const leftX = transform.logicalToScreen(MINIMAP_PANEL_X + 5, 0).x;
  const rightX = transform.logicalToScreen(MINIMAP_PANEL_X + MINIMAP_PANEL_W - 5, 0).x;

  ctx.font = `800 ${Math.max(8, 6.6 * scale)}px ${FONT_STACK}`;
  ctx.textBaseline = 'middle';

  ctx.fillStyle = biomeDef.accentColor;
  ctx.textAlign = 'left';
  ctx.fillText(currentRoom?.isHub ? 'RELAY MAP' : `${getActRoman(act)} MAP`, leftX, centerY + 0.5);

  ctx.font = `700 ${Math.max(8, 6.4 * scale)}px ${FONT_STACK}`;
  ctx.fillStyle = '#9BB0CC';
  ctx.textAlign = 'right';
  ctx.fillText(`${visitedCount}/${totalRooms}`, rightX, centerY + 0.5);

  // Crisp native-DPR `BOSS` micro-tag anchored directly to the Boss room / fog beacon
  const bossMarker = getLastMinimapBossMarker();
  if (bossMarker.visible) {
    const pulse = 0.65 + 0.35 * Math.sin(time * 8.5);
    const preferAbove = bossMarker.y - bossMarker.nodeH * 0.5 - 7 >= bossMarker.bodyTop + 2;
    const tagLogicalY = preferAbove
      ? bossMarker.y - bossMarker.nodeH * 0.5 - 4.5
      : Math.min(bossMarker.bodyBottom - 4.5, bossMarker.y + bossMarker.nodeH * 0.5 + 4.5);
    const tagLogicalX = clamp(
      bossMarker.x,
      MINIMAP_PANEL_X + 16,
      MINIMAP_PANEL_X + MINIMAP_PANEL_W - 16,
    );
    const tagPos = transform.logicalToScreen(tagLogicalX, tagLogicalY);
    const pillW = 23 * sx;
    const pillH = 7.5 * sy;

    ctx.save();
    ctx.globalAlpha = bossMarker.cleared ? 0.55 : bossMarker.discovered ? 0.96 : 0.72 + pulse * 0.24;
    ctx.fillStyle = bossMarker.cleared ? 'rgba(42, 20, 34, 0.92)' : 'rgba(138, 12, 58, 0.94)';
    ctx.fillRect(tagPos.x - pillW * 0.5, tagPos.y - pillH * 0.5, pillW, pillH);
    ctx.strokeStyle = bossMarker.cleared ? '#A65F7C' : '#FF4D9E';
    ctx.lineWidth = Math.max(0.8, 0.6 * scale);
    ctx.strokeRect(
      tagPos.x - pillW * 0.5 + 0.5,
      tagPos.y - pillH * 0.5 + 0.5,
      pillW - 1,
      pillH - 1,
    );
    ctx.font = `900 ${Math.max(6.8, 5.2 * scale)}px ${FONT_STACK}`;
    ctx.fillStyle = bossMarker.cleared ? '#D9A7BA' : '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BOSS', tagPos.x, tagPos.y + 0.4);
    ctx.restore();
  }

  // Bottom Current Room Status Strip (crisp native-DPR Chinese room type & status)
  if (currentRoom) {
    const status = formatCurrentRoomStatus(currentRoom);
    const footerTopY = MINIMAP_PANEL_Y + MINIMAP_PANEL_H - MINIMAP_FOOTER_H;
    const footerPos = transform.logicalToScreen(MINIMAP_PANEL_X + 1, footerTopY + 1);
    const footerH = (MINIMAP_FOOTER_H - 2) * sy;

    ctx.fillStyle = 'rgba(12, 18, 30, 0.96)';
    ctx.fillRect(footerPos.x, footerPos.y, innerW, footerH);

    ctx.font = `700 ${Math.max(7.5, 5.9 * scale)}px ${FONT_STACK}`;
    ctx.fillStyle = status.color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const labelText = truncateText(ctx, status.text, (MINIMAP_PANEL_W - 10) * sx);
    ctx.fillText(labelText, leftX, footerPos.y + footerH * 0.5 + 0.4);
  }

  ctx.restore();
}

export function renderControlBar(
  ctx: CanvasRenderingContext2D,
  room: RoomInstance,
  transform: ViewportTransform,
  activeDevice: InputDeviceKind,
  controls: ControlSettingsController | undefined,
  act: ActNumber,
  biome: BiomeId,
): void {
  const sx = transform.scaleX;
  const sy = transform.scaleY;
  const scale = Math.min(sx, sy);
  const biomeDef = BIOME_DEFS[biome];
  const depthLabel = room.isHub ? 'HUB' : `${getActRoman(act)}·S${room.depth}`;

  // In touch mode, hide the wide bottom control hint bar so it never overlaps virtual controls;
  // render only a tiny unobtrusive bottom-center sector tag.
  if (activeDevice === 'touch') {
    const pillW = 64 * sx;
    const pillH = 12 * sy;
    const pillX = transform.displayWidth * 0.5 - pillW * 0.5;
    const pillY = transform.displayHeight - pillH - 4 * sy;

    ctx.save();
    ctx.fillStyle = 'rgba(5, 7, 12, 0.62)';
    ctx.fillRect(pillX, pillY, pillW, pillH);
    ctx.strokeStyle = biomeDef.accentColor;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = Math.max(1, 0.5 * scale);
    ctx.strokeRect(pillX + 0.5, pillY + 0.5, pillW - 1, pillH - 1);
    ctx.globalAlpha = 1;
    ctx.font = `700 ${Math.max(8, 6.2 * scale)}px ${FONT_STACK}`;
    ctx.fillStyle = biomeDef.accentColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(depthLabel, pillX + pillW * 0.5, pillY + pillH * 0.5 + 0.5);
    ctx.restore();
    return;
  }

  const barH = 15;
  const barY = LOGICAL_HEIGHT - barH;
  const pos = transform.logicalToScreen(0, barY);
  const hPx = barH * sy;

  ctx.save();
  ctx.fillStyle = 'rgba(5, 7, 12, 0.82)';
  ctx.fillRect(0, pos.y, transform.displayWidth, hPx);
  ctx.fillStyle = biomeDef.accentColor;
  ctx.globalAlpha = 0.28;
  ctx.fillRect(0, pos.y, transform.displayWidth, Math.max(1, 0.8 * sy));
  ctx.globalAlpha = 1;

  const centerY = pos.y + hPx * 0.5 + 0.5;
  ctx.textBaseline = 'middle';

  // Compact Act + depth tag on bottom-left
  ctx.font = `700 ${Math.max(8, 6.6 * scale)}px ${FONT_STACK}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = biomeDef.accentColor;
  ctx.fillText(depthLabel, 8 * sx, centerY, 64 * sx);

  // Centered crisp dynamic v5.0 control hints (live custom keybinds / gamepad)
  const hintText = controls
    ? controls.getControlHintSummary(activeDevice)
    : activeDevice === 'gamepad'
      ? CONTROL_HINT_GAMEPAD
      : CONTROL_HINT_KEYBOARD;
  ctx.font = `500 ${Math.max(8, 6.2 * scale)}px ${FONT_STACK}`;
  ctx.fillStyle = activeDevice === 'gamepad' ? '#B8D4F2' : '#97A8C2';
  ctx.textAlign = 'center';
  ctx.fillText(
    hintText,
    transform.displayWidth * 0.5 + 18 * sx,
    centerY,
    Math.max(120, transform.displayWidth - 104 * sx),
  );
  ctx.restore();
}

export function renderDebugTelemetry(
  ctx: CanvasRenderingContext2D,
  player: PlayerSnapshot,
  room: RoomInstance,
  build: HighDpiBuildReader,
  fps: number,
  enemyCount: number,
  transform: ViewportTransform,
  act: ActNumber,
  heatLevel: OverclockHeatLevel,
  comboGaugeVisible = false,
): void {
  const sx = transform.scaleX;
  const sy = transform.scaleY;
  const scale = Math.min(sx, sy);

  const hpRatio = player.hp / Math.max(1, player.maxHp);
  const mods = build.getComputedModifiers(hpRatio, player.shards);

  // Placed on mid-right cleanly below expanded Minimap (y:8..108) and Action Combo (y:112..140)
  const boxW = 168;
  const boxH = 123;
  const boxX = LOGICAL_WIDTH - boxW - 8;
  const boxY = comboGaugeVisible ? 146 : 114;

  const pos = transform.logicalToScreen(boxX, boxY);
  const wPx = boxW * sx;
  const hPx = boxH * sy;

  ctx.save();
  ctx.fillStyle = 'rgba(5, 7, 12, 0.9)';
  ctx.fillRect(pos.x, pos.y, wPx, hPx);
  ctx.strokeStyle = PALETTE.ACID_GREEN;
  ctx.lineWidth = Math.max(1, 0.65 * scale);
  ctx.strokeRect(pos.x + 0.5, pos.y + 0.5, wPx - 1, hPx - 1);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `800 ${Math.max(8, 6.8 * scale)}px ${FONT_STACK}`;
  ctx.fillStyle = PALETTE.ACID_GREEN;
  ctx.fillText(`DEBUG TELEMETRY  FPS:${Math.round(fps)}`, pos.x + 5 * sx, pos.y + 4 * sy);

  const poseLabel = player.pose ?? player.animState;
  const stanceLabel =
    player.activeWeapon === 'rail_hammer'
      ? 'HAMMER'
      : (player.katanaStance ?? 'sheathed').toUpperCase();
  const dirLabel = (
    player.attackDir ?? (player.facing === 1 ? 'right' : 'left')
  ).toUpperCase();
  const hammerCdLabel =
    player.activeWeapon === 'rail_hammer' && (player.hammerCooldown ?? 0) > 0.01
      ? `  HCD:${(player.hammerCooldown ?? 0).toFixed(2)}s`
      : '';

  const lines = [
    `ACT:${act} H${heatLevel} ${room.id} (${room.type})`,
    `CLR: ${room.cleared ? 'Y' : 'N'}  ENEMIES: ${enemyCount}`,
    `POS: ${Math.round(player.x)},${Math.round(player.y)}  V:${Math.round(player.vx)},${Math.round(player.vy)}`,
    `POSE: ${poseLabel}  GND:${player.grounded ? 1 : 0} WS:${player.wallSliding ? 1 : 0}`,
    `STANCE: ${stanceLabel}  DIR: ${dirLabel}${hammerCdLabel}`,
    `DMG: x${mods.damageMult.toFixed(2)}  SPD: x${mods.attackSpeedMult.toFixed(2)}`,
    `CRIT: ${Math.round(mods.critChance * 100)}%  SYN: ${mods.activeSynergies.length}`,
    `RELICS: ${player.relics.length}  KILLS: ${player.kills}`,
    `DPR: ${transform.dpr.toFixed(1)}  SCALE: ${scale.toFixed(2)}x`,
    `F1:DBG F2:RUNES F3:BOSS F4:HEAL F5:SLOW`,
  ];

  ctx.font = `500 ${Math.max(7, 6.3 * scale)}px ${FONT_STACK}`;
  ctx.fillStyle = PALETTE.TEXT_LIGHT;
  const maxLineW = (boxW - 10) * sx;
  for (let i = 0; i < lines.length; i += 1) {
    if (i === lines.length - 1) {
      ctx.fillStyle = PALETTE.TEXT_DIM;
    }
    ctx.fillText(lines[i], pos.x + 5 * sx, pos.y + (15 + i * 10.5) * sy, maxLineW);
  }

  ctx.restore();
}

export function renderSlowMoBadge(
  ctx: CanvasRenderingContext2D,
  time: number,
  transform: ViewportTransform,
): void {
  const sx = transform.scaleX;
  const sy = transform.scaleY;
  const scale = Math.min(sx, sy);

  const badgeW = 114;
  const badgeH = 15;
  const badgeX = LOGICAL_WIDTH - badgeW - 8;
  const badgeY = LOGICAL_HEIGHT - 15 - badgeH - 4;

  const pos = transform.logicalToScreen(badgeX, badgeY);
  const wPx = badgeW * sx;
  const hPx = badgeH * sy;
  const pulse = 0.65 + 0.35 * Math.sin(time * 8);

  ctx.save();
  ctx.fillStyle = 'rgba(5, 7, 12, 0.88)';
  ctx.fillRect(pos.x, pos.y, wPx, hPx);

  ctx.strokeStyle = PALETTE.NEON_CYAN;
  ctx.globalAlpha = 0.55 + 0.35 * pulse;
  ctx.lineWidth = Math.max(1, 0.65 * scale);
  ctx.strokeRect(pos.x + 0.5, pos.y + 0.5, wPx - 1, hPx - 1);

  // Left pulsing indicator bar
  ctx.fillStyle = PALETTE.NEON_CYAN;
  ctx.globalAlpha = 0.8 + 0.2 * pulse;
  ctx.fillRect(pos.x, pos.y, Math.max(2.5, 3 * sx), hPx);

  ctx.globalAlpha = 0.96;
  ctx.font = `800 ${Math.max(8, 6.8 * scale)}px ${FONT_STACK}`;
  ctx.fillStyle = PALETTE.NEON_CYAN;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SLOW-MO 0.25x [F5]', pos.x + wPx * 0.5 + 1.5 * sx, pos.y + hPx * 0.5 + 0.5);

  ctx.restore();
}
