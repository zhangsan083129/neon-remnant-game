import {
  ACTION_COMBO,
  COMBAT,
  COMBO_RANK_TIERS,
  LOGICAL_WIDTH,
  PALETTE,
  getComboDamageMult,
  getComboRank,
  getComboRankTierDef,
} from '../../core/Config';
import type {
  ComboRank,
  EnemySnapshot,
  InputDeviceKind,
  PlayerSnapshot,
  RoomInstance,
  ViewportTransform,
} from '../../types/game';
import {
  FONT_STACK,
  LOCKDOWN_CRIMSON,
  MINIMAP_MARGIN,
  MINIMAP_PANEL_H,
  MINIMAP_PANEL_X,
  MINIMAP_PANEL_Y,
  TRIAL_ACCENT,
  clamp,
  traceSlantedBar,
  truncateText,
  type HudOverlayState,
} from './HudDrawUtils';

export function renderTrialTimerBanner(
  ctx: CanvasRenderingContext2D,
  timeLeft: number,
  bossActive: boolean,
  time: number,
  transform: ViewportTransform,
): void {
  const sx = transform.scaleX;
  const sy = transform.scaleY;
  const scale = Math.min(sx, sy);

  const laneCenterX = (214 + (MINIMAP_PANEL_X - 4)) * 0.5;
  const pillW = 158;
  const pillH = 19;
  const pillY = bossActive ? 32 : 8;
  const urgent = timeLeft < 10;
  const pulse = urgent
    ? 0.55 + 0.45 * Math.sin(time * 16)
    : 0.78 + 0.22 * Math.sin(time * 6);
  const ratio = clamp(timeLeft / Math.max(1, COMBAT.TRIAL_DURATION_SEC), 0, 1);

  const pos = transform.logicalToScreen(laneCenterX - pillW * 0.5, pillY);
  const wPx = pillW * sx;
  const hPx = pillH * sy;
  const accent = urgent ? PALETTE.NEON_MAGENTA : TRIAL_ACCENT;

  ctx.save();
  ctx.shadowColor = accent;
  ctx.shadowBlur = Math.max(4, 5 * scale) * pulse;
  ctx.fillStyle = urgent ? 'rgba(34, 6, 12, 0.94)' : 'rgba(24, 12, 8, 0.92)';
  ctx.fillRect(pos.x, pos.y, wPx, hPx);

  ctx.strokeStyle = accent;
  ctx.lineWidth = Math.max(1, 0.75 * scale);
  ctx.strokeRect(pos.x + 0.5, pos.y + 0.5, wPx - 1, hPx - 1);
  ctx.shadowBlur = 0;

  // Left & right brackets
  ctx.fillStyle = accent;
  ctx.fillRect(pos.x, pos.y, Math.max(2.5, 3 * sx), hPx);
  ctx.fillRect(pos.x + wPx - Math.max(2.5, 3 * sx), pos.y, Math.max(2.5, 3 * sx), hPx);

  // Countdown progress rail along bottom
  const barPadX = 5 * sx;
  const barW = wPx - barPadX * 2;
  const barH = Math.max(2, 2.2 * sy);
  const barY = pos.y + hPx - barH - 2 * sy;
  ctx.fillStyle = 'rgba(5, 7, 12, 0.85)';
  ctx.fillRect(pos.x + barPadX, barY, barW, barH);
  if (ratio > 0.005) {
    ctx.fillStyle = urgent ? PALETTE.NEON_MAGENTA : PALETTE.SPIRE_GOLD;
    ctx.fillRect(pos.x + barPadX, barY, barW * ratio, barH);
  }

  // Crisp countdown label
  ctx.font = `800 ${Math.max(9, 7.6 * scale)}px ${FONT_STACK}`;
  ctx.fillStyle = urgent ? '#FFC4D6' : '#FFF1C2';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    `⚔ 血战试炼 · ${timeLeft.toFixed(1)}s`,
    pos.x + wPx * 0.5,
    pos.y + (hPx - barH) * 0.48,
    wPx - 14 * sx,
  );
  ctx.restore();
}

export function renderLockdownBanner(
  hud: HudOverlayState,
  ctx: CanvasRenderingContext2D,
  room: RoomInstance,
  bossActive: boolean,
  trialActive: boolean,
  waveCurrent: number,
  waveTotal: number,
  time: number,
  transform: ViewportTransform,
): void {
  const sx = transform.scaleX;
  const sy = transform.scaleY;
  const scale = Math.min(sx, sy);

  const laneLeft = 214;
  const laneRight = MINIMAP_PANEL_X - 4;
  const laneCenterX = (laneLeft + laneRight) * 0.5;
  const isBoss = room.isBossRoom || bossActive;
  const isElite = Boolean(room.isEliteRoom || room.type === 'elite');
  const isTrial = room.type === 'trial' || trialActive;

  const label = isBoss
    ? 'BOSS 封锁区 · LOCKDOWN'
    : isTrial
      ? `血战试炼波次 · WAVE ${waveCurrent}/${waveTotal}`
      : isElite
        ? waveTotal > 1
          ? `精英封锁 · WAVE ${waveCurrent}/${waveTotal}`
          : '精英封锁交战 · ELITE'
        : waveTotal > 1
          ? `封锁交战 · WAVE ${waveCurrent}/${waveTotal}`
          : '封锁交战 · LOCKDOWN';

  const pillH = 14;
  const pillY = (bossActive ? 32 : 8) + (trialActive ? 22 : 0);
  const fontPx = Math.max(8, 6.8 * scale);

  ctx.save();
  ctx.font = `800 ${fontPx}px ${FONT_STACK}`;
  const textW = Math.ceil(ctx.measureText(label).width);
  const dotSpace = 12 * sx;
  const hPad = 12 * sx;
  const maxW = (laneRight - laneLeft - 12) * sx;
  const pillW = Math.min(maxW, Math.max(106 * sx, textW + dotSpace + hPad * 2));
  const pillX = laneCenterX * sx - pillW * 0.5;
  const yPx = pillY * sy;
  const hPx = pillH * sy;

  const pulse = 0.65 + 0.35 * Math.sin(time * 9);
  const waveBoost = hud.lockdownWavePulseTimer > 0 ? 1 : 0;
  const baseCol = isTrial ? TRIAL_ACCENT : LOCKDOWN_CRIMSON;
  const borderCol = waveBoost > 0 ? PALETTE.WHITE : baseCol;

  ctx.fillStyle = 'rgba(20, 6, 14, 0.88)';
  ctx.fillRect(pillX, yPx, pillW, hPx);

  ctx.strokeStyle = borderCol;
  ctx.globalAlpha = 0.72 + 0.28 * pulse;
  ctx.lineWidth = Math.max(1, 0.65 * scale);
  ctx.strokeRect(pillX + 0.5, yPx + 0.5, pillW - 1, hPx - 1);

  ctx.globalAlpha = 1;
  ctx.fillStyle = baseCol;
  ctx.fillRect(pillX, yPx, Math.max(2.5, 2.8 * sx), hPx);
  ctx.fillRect(pillX + pillW - Math.max(2.5, 2.8 * sx), yPx, Math.max(2.5, 2.8 * sx), hPx);

  const ledR = Math.max(2.1, 2.2 * scale);
  const ledX = pillX + hPad * 0.85;
  const ledY = yPx + hPx * 0.5;
  ctx.save();
  ctx.shadowColor = baseCol;
  ctx.shadowBlur = Math.max(4, 5 * scale) * pulse;
  ctx.fillStyle = pulse > 0.78 ? '#FF8BA7' : baseCol;
  ctx.beginPath();
  ctx.arc(ledX, ledY, ledR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = isElite ? '#FFD0DC' : '#FFE4EB';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, pillX + pillW * 0.5 + 3.5 * sx, ledY + 0.5, pillW - dotSpace - hPad);
  ctx.restore();
}

export function renderBossBar(
  hud: HudOverlayState,
  ctx: CanvasRenderingContext2D,
  boss: EnemySnapshot,
  time: number,
  transform: ViewportTransform,
  activeDevice: InputDeviceKind = 'keyboard',
): void {
  const sx = transform.scaleX;
  const sy = transform.scaleY;
  const scale = Math.min(sx, sy);

  const isP2 = boss.bossPhase === 2;
  const staggerTimer = boss.staggerTimer ?? 0;
  const isStaggered = staggerTimer > 0;
  const staggerMax = boss.staggerMax ?? 0;
  const hasStaggerBar = staggerMax > 0;

  // Top-center compact Boss bar strictly inside safe clear lane [214, MINIMAP_PANEL_X - 4]:
  // On touch mode, trim right edge to x=436 so top-center-right pause button (x~440..470) never overlaps.
  const panelX = activeDevice === 'touch' ? 218 : 224;
  const panelY = 8;
  const panelW = activeDevice === 'touch' ? 218 : 236;
  const panelH = 21.5;

  const padX = 4.5;
  const barX = panelX + padX;
  const barW = panelW - padX * 2;
  const barY = panelY + 9.2;
  const barH = 7.5;

  const maxHp = Math.max(1, boss.maxHp);
  const curHp = clamp(boss.hp, 0, maxHp);
  const hpRatio = curHp / maxHp;
  const lagRatio = clamp(hud.bossLagHp, curHp, maxHp) / maxHp;

  const p1Start =
    boss.type === 'boss_chimera'
      ? PALETTE.REFINERY_PURPLE
      : boss.type === 'boss_seraph'
        ? PALETTE.SPIRE_CRIMSON
        : PALETTE.NEON_MAGENTA;
  const p1End =
    boss.type === 'boss_chimera'
      ? PALETTE.ACID_GREEN
      : boss.type === 'boss_seraph'
        ? PALETTE.SPIRE_GOLD
        : PALETTE.NEON_AMBER;

  const pulse = isP2 ? 0.68 + 0.32 * Math.sin(time * 12) : 1;
  const staggerFlash = Math.sin(time * 22) > 0;
  const borderColor = isStaggered
    ? staggerFlash
      ? PALETTE.WHITE
      : PALETTE.NEON_AMBER
    : isP2
      ? PALETTE.NEON_MAGENTA
      : p1End;

  // Backing plate
  const platePos = transform.logicalToScreen(panelX, panelY);
  const plateW = panelW * sx;
  const plateH = panelH * sy;

  ctx.save();
  ctx.fillStyle = 'rgba(5, 7, 12, 0.91)';
  ctx.fillRect(platePos.x, platePos.y, plateW, plateH);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = Math.max(1, 0.65 * scale);
  ctx.strokeRect(platePos.x + 0.5, platePos.y + 0.5, plateW - 1, plateH - 1);

  // Subtle corner highlights on boss bar plate
  ctx.fillStyle = borderColor;
  const cLen = 5 * sx;
  const cThick = Math.max(1.5, 1.4 * sy);
  ctx.fillRect(platePos.x, platePos.y, cLen, cThick);
  ctx.fillRect(platePos.x + plateW - cLen, platePos.y, cLen, cThick);

  // Header Row: Boss Name (left) + Phase/Stagger Badge & HP (right)
  const headerY = transform.logicalToScreen(0, panelY + 4.8).y;
  const leftX = transform.logicalToScreen(barX, 0).x;
  const rightX = transform.logicalToScreen(barX + barW, 0).x;

  ctx.textBaseline = 'middle';

  // Numeric HP readout (right-aligned)
  const hpText = `${Math.ceil(curHp)}/${Math.round(maxHp)}`;
  const hpFontPx = Math.max(7.5, 5.8 * scale);
  ctx.font = `700 ${hpFontPx}px ${FONT_STACK}`;
  const hpTextW = ctx.measureText(hpText).width;
  ctx.textAlign = 'right';
  ctx.fillStyle = isStaggered
    ? PALETTE.WHITE
    : isP2
      ? '#FF85BC'
      : '#D3E1F5';
  ctx.fillText(hpText, rightX, headerY + 0.5);

  // Phase or Overload Stagger badge pill immediately to the left of HP readout
  const badgeText = isStaggered
    ? 'OVERLOAD STAGGER'
    : isP2
      ? 'PHASE II // OVERDRIVE'
      : 'PHASE I';
  const badgeFontPx = Math.max(7, 5.2 * scale);
  ctx.font = `800 ${badgeFontPx}px ${FONT_STACK}`;
  const badgeTextW = ctx.measureText(badgeText).width;
  const badgePadX = Math.max(3, 3.2 * sx);
  const badgeW = badgeTextW + badgePadX * 2;
  const badgeH = Math.max(8, 6.8 * sy);
  const badgeX = rightX - hpTextW - 4 * sx - badgeW;
  const badgeY = headerY - badgeH * 0.5;

  if (isStaggered) {
    ctx.save();
    ctx.shadowColor = PALETTE.NEON_AMBER;
    ctx.shadowBlur = Math.max(4, 4.5 * scale);
    ctx.fillStyle = staggerFlash ? PALETTE.WHITE : PALETTE.NEON_AMBER;
    ctx.fillRect(badgeX, badgeY, badgeW, badgeH);
    ctx.restore();
    ctx.fillStyle = PALETTE.BLACK;
    ctx.textAlign = 'center';
    ctx.fillText(badgeText, badgeX + badgeW * 0.5, headerY + 0.5);
  } else {
    ctx.fillStyle = isP2
      ? 'rgba(255, 42, 133, 0.22)'
      : 'rgba(255, 174, 0, 0.16)';
    ctx.fillRect(badgeX, badgeY, badgeW, badgeH);
    ctx.strokeStyle = isP2
      ? 'rgba(255, 42, 133, 0.65)'
      : 'rgba(255, 174, 0, 0.55)';
    ctx.lineWidth = Math.max(0.8, 0.45 * scale);
    ctx.strokeRect(badgeX + 0.5, badgeY + 0.5, badgeW - 1, badgeH - 1);
    ctx.fillStyle = isP2 ? PALETTE.NEON_MAGENTA : PALETTE.NEON_AMBER;
    ctx.textAlign = 'center';
    ctx.fillText(badgeText, badgeX + badgeW * 0.5, headerY + 0.5);
  }

  // Razor-sharp Boss Name (left-aligned, guarded against colliding with badge)
  const nameFontPx = Math.max(8, 6.4 * scale);
  ctx.font = `800 ${nameFontPx}px ${FONT_STACK}`;
  ctx.fillStyle = isStaggered
    ? '#FFF2B2'
    : isP2
      ? PALETTE.NEON_MAGENTA
      : PALETTE.TEXT_LIGHT;
  ctx.textAlign = 'left';
  const nameMaxW = Math.max(36 * sx, badgeX - leftX - 4 * sx);
  const bossLabel = truncateText(ctx, `◆ ${boss.name}`, nameMaxW);
  ctx.fillText(bossLabel, leftX, headerY + 0.5);

  // HP Bar track (7.5px logical height)
  const bPos = transform.logicalToScreen(barX, barY);
  const bW = barW * sx;
  const bH = barH * sy;

  ctx.fillStyle = PALETTE.BG_DEEP;
  ctx.fillRect(bPos.x, bPos.y, bW, bH);

  // White delayed damage-lag trail
  if (lagRatio > hpRatio) {
    ctx.fillStyle = PALETTE.WHITE;
    ctx.fillRect(bPos.x, bPos.y, bW * lagRatio, bH);
  }

  // Active HP fill
  const fillW = bW * hpRatio;
  if (fillW > 0.5) {
    if (isP2) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(bPos.x, bPos.y, fillW, bH);
      ctx.clip();

      ctx.globalAlpha = pulse;
      ctx.fillStyle = PALETTE.NEON_MAGENTA;
      ctx.fillRect(bPos.x, bPos.y, fillW, bH);

      // Phase II flowing shimmer pulse
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      const step = 14 * sx;
      const offset = ((time * 52) % 14) * sx;
      for (let px = bPos.x - step + offset; px < bPos.x + fillW; px += step) {
        ctx.fillRect(px, bPos.y, 4.5 * sx, bH);
      }
      ctx.restore();
    } else {
      const grad = ctx.createLinearGradient(bPos.x, bPos.y, bPos.x + bW, bPos.y);
      grad.addColorStop(0, p1Start);
      grad.addColorStop(1, p1End);
      ctx.fillStyle = grad;
      ctx.fillRect(bPos.x, bPos.y, fillW, bH);
    }

    // Crisp specular highlight along upper edge
    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.fillRect(bPos.x, bPos.y, fillW, Math.max(1.2, 1.5 * sy));
  }

  // 50% Phase II divider line
  const midX = bPos.x + bW * 0.5;
  ctx.fillStyle = PALETTE.WHITE;
  ctx.fillRect(midX - 0.5, bPos.y - 0.8 * sy, Math.max(1.2, 1.1 * sx), bH + 1.6 * sy);

  ctx.strokeStyle = isStaggered ? borderColor : PALETTE.STEEL_LIGHT;
  ctx.lineWidth = Math.max(1, 0.55 * scale);
  ctx.strokeRect(bPos.x + 0.5, bPos.y + 0.5, bW - 1, bH - 1);

  // Ultra-slim 2px amber stagger posture meter tucked neatly inside bottom edge
  if (hasStaggerBar) {
    const stPos = transform.logicalToScreen(barX, panelY + 18.2);
    const stH = Math.max(2, 2.0 * sy);
    ctx.fillStyle = 'rgba(17, 22, 38, 0.96)';
    ctx.fillRect(stPos.x, stPos.y, bW, stH);

    const stRatio = isStaggered
      ? clamp(staggerTimer / Math.max(0.1, COMBAT.BOSS_STAGGER_DURATION_SEC), 0, 1)
      : clamp((boss.staggerGauge ?? 0) / staggerMax, 0, 1);

    if (stRatio > 0.004) {
      const stFillW = bW * stRatio;
      ctx.save();
      ctx.shadowColor = PALETTE.NEON_AMBER;
      ctx.shadowBlur = Math.max(2.5, 3 * scale);
      ctx.fillStyle = isStaggered
        ? staggerFlash
          ? PALETTE.WHITE
          : PALETTE.NEON_AMBER
        : PALETTE.NEON_AMBER;
      ctx.fillRect(stPos.x, stPos.y, stFillW, stH);

      if (!isStaggered && stRatio < 0.995) {
        const tipW = Math.max(1.5, 1.4 * sx);
        ctx.shadowBlur = 0;
        ctx.fillStyle = PALETTE.WHITE;
        ctx.fillRect(Math.max(stPos.x, stPos.x + stFillW - tipW), stPos.y, tipW, stH);
      }
      ctx.restore();
    }
  }

  ctx.restore();
}

export function renderActionComboGauge(
  hud: HudOverlayState,
  ctx: CanvasRenderingContext2D,
  player: PlayerSnapshot,
  time: number,
  transform: ViewportTransform,
  activeDevice: InputDeviceKind,
): void {
  const liveCombo = Math.max(0, Math.floor(player.actionCombo ?? 0));
  const isShattering = hud.comboShatterTimer > 0;
  if (liveCombo <= 0 && !isShattering) return;

  const shatterRatio = isShattering
    ? clamp(hud.comboShatterTimer / Math.max(0.01, hud.comboShatterMax), 0, 1)
    : 0;
  const displayCombo = liveCombo > 0 ? liveCombo : hud.shatterPrevCombo;
  if (displayCombo <= 0) return;

  const sx = transform.scaleX;
  const sy = transform.scaleY;
  const scale = Math.min(sx, sy);

  const liveRank: ComboRank = player.comboRank ?? getComboRank(liveCombo);
  const displayRank: ComboRank = liveRank || hud.shatterPrevRank || getComboRank(displayCombo);
  const tierDef =
    getComboRankTierDef(displayRank) ?? COMBO_RANK_TIERS[0];
  const dmgMult =
    liveCombo > 0
      ? (player.comboDamageMult ?? getComboDamageMult(liveCombo))
      : getComboDamageMult(displayCombo);
  const bonusPct = Math.max(0, (dmgMult - 1) * 100);

  const holdMax = Math.max(0.1, player.comboHoldMax ?? ACTION_COMBO.HOLD_DURATION_SEC);
  const holdTimer = clamp(player.comboHoldTimer ?? 0, 0, holdMax);
  const holdRatio = holdTimer / holdMax;
  const isDecaying = liveCombo > 0 && holdTimer <= 0.01;

  // Compact, 100% backdrop-free floating layout tucked tightly below expanded top-right Minimap (y:8..108)
  // (Pause button moved to top-center-right safe slot, so combo gauge aligns cleanly with Minimap on all devices!)
  const gaugeW = 90;
  const rightEdgeLogical = LOGICAL_WIDTH - MINIMAP_MARGIN;
  const baseX = rightEdgeLogical - gaugeW;
  const baseY = MINIMAP_PANEL_Y + MINIMAP_PANEL_H + 4;

  const shakeX = isShattering ? Math.sin(time * 92) * 3.4 * shatterRatio : 0;
  const shakeY = isShattering ? Math.cos(time * 78) * 1.5 * shatterRatio : 0;
  const fadeAlpha =
    liveCombo <= 0 && isShattering ? clamp(shatterRatio * 1.4, 0, 1) : 1;

  const accent = isShattering && shatterRatio > 0.32
    ? '#FF2A5F'
    : tierDef.accentColor;
  const sPulse = displayRank === 'S' && !isShattering ? 0.5 + 0.5 * Math.sin(time * 8.5) : 0;

  const pos = transform.logicalToScreen(baseX + shakeX, baseY + shakeY);
  const wPx = gaugeW * sx;

  const drawOutlinedText = (
    text: string,
    x: number,
    y: number,
    fillStyle: string | CanvasGradient,
    strokeWidth: number,
    glowColor = '',
    glowBlur = 0,
    maxWidth?: number,
  ): void => {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    // Pass 1: Dark #060910 outer outline + subtle drop shadow for legibility over bright VFX
    ctx.shadowColor = 'rgba(3, 5, 10, 0.88)';
    ctx.shadowBlur = Math.max(2, 2.5 * scale);
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = Math.max(0.8, 1.0 * sy);
    ctx.strokeStyle = '#060910';
    ctx.lineWidth = strokeWidth;
    if (maxWidth !== undefined) {
      ctx.strokeText(text, x, y, maxWidth);
    } else {
      ctx.strokeText(text, x, y);
    }
    // Pass 2: Crisp bright fill + optional subtle neon glow
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    if (glowColor && glowBlur > 0) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = glowBlur;
    } else {
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
    }
    ctx.fillStyle = fillStyle;
    if (maxWidth !== undefined) {
      ctx.fillText(text, x, y, maxWidth);
    } else {
      ctx.fillText(text, x, y);
    }
    ctx.restore();
  };

  ctx.save();
  ctx.globalAlpha = fadeAlpha;

  // ---- 1. Floating Stylized Rank Letter (D / C / B / A / S) ----
  const popProgress =
    hud.comboRankPopTimer > 0
      ? clamp(hud.comboRankPopTimer / Math.max(0.01, hud.comboRankPopMax), 0, 1)
      : 0;
  const rankScale = 1 + 0.46 * Math.sin(popProgress * Math.PI);
  const rankCx = pos.x + 13 * sx;
  const rankCy = pos.y + 12.2 * sy;

  // Hollow expanding neon diamond ring on rank-up (zero fill, pure stroke, stays below minimap)
  if (popProgress > 0.08 && !isShattering) {
    const expand = 1 - popProgress;
    const ringR = (7 + expand * 7) * scale;
    ctx.save();
    ctx.globalAlpha = fadeAlpha * popProgress * 0.78;
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(1.1, 1.3 * scale);
    ctx.shadowColor = accent;
    ctx.shadowBlur = Math.max(3, 5 * scale);
    ctx.beginPath();
    ctx.moveTo(rankCx, rankCy - ringR);
    ctx.lineTo(rankCx + ringR * 0.86, rankCy);
    ctx.lineTo(rankCx, rankCy + ringR);
    ctx.lineTo(rankCx - ringR * 0.86, rankCy);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(rankCx, rankCy);
  if (Math.abs(rankScale - 1) > 0.005) {
    ctx.scale(rankScale, rankScale);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const rankFontPx = Math.max(15, 20.5 * scale);
  ctx.font = `italic 900 ${rankFontPx}px ${FONT_STACK}`;
  const rankChar = displayRank || 'D';

  // Chromatic glitch split ghosts during shatter
  if (isShattering && shatterRatio > 0.14) {
    ctx.save();
    ctx.globalAlpha = fadeAlpha * 0.62 * shatterRatio;
    ctx.fillStyle = PALETTE.NEON_CYAN;
    ctx.fillText(rankChar, -2.5 * sx * shatterRatio, -0.4 * sy);
    ctx.fillStyle = '#FF2A5F';
    ctx.fillText(rankChar, 2.5 * sx * shatterRatio, 0.4 * sy);
    ctx.restore();
  }

  let rankFill: string | CanvasGradient = popProgress > 0.52 ? PALETTE.WHITE : accent;
  if (popProgress <= 0.52 && !isShattering && (displayRank === 'S' || displayRank === 'A')) {
    const grad = ctx.createLinearGradient(0, -rankFontPx * 0.5, 0, rankFontPx * 0.5);
    grad.addColorStop(0, PALETTE.WHITE);
    grad.addColorStop(0.32, displayRank === 'S' ? '#FF75B5' : PALETTE.SPIRE_GOLD);
    grad.addColorStop(1, accent);
    rankFill = grad;
  }

  drawOutlinedText(
    rankChar,
    0,
    0,
    rankFill,
    Math.max(2.8, 3.2 * scale),
    accent,
    Math.max(4, (displayRank === 'S' ? 7.5 + 3.5 * sPulse : 5.2) * scale),
  );
  ctx.restore();

  // ---- 2. Minimal Kinetic Slash Divider (hairline accent, no panel) ----
  const slashTopX = pos.x + 27.5 * sx;
  const slashTopY = pos.y + 4 * sy;
  const slashBotX = pos.x + 23.5 * sx;
  const slashBotY = pos.y + 21 * sy;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#060910';
  ctx.lineWidth = Math.max(2.4, 2.7 * scale);
  ctx.beginPath();
  ctx.moveTo(slashTopX, slashTopY);
  ctx.lineTo(slashBotX, slashBotY);
  ctx.stroke();

  ctx.strokeStyle = accent;
  ctx.globalAlpha = fadeAlpha * 0.92;
  ctx.lineWidth = Math.max(1.0, 1.1 * scale);
  ctx.shadowColor = accent;
  ctx.shadowBlur = Math.max(2, 3.5 * scale);
  ctx.beginPath();
  ctx.moveTo(slashTopX, slashTopY);
  ctx.lineTo(slashBotX, slashBotY);
  ctx.stroke();
  ctx.restore();

  // ---- 3. Compact Right-Aligned Stack: Hit Count + Damage Bonus ----
  const hitBump =
    hud.comboHitBumpTimer > 0
      ? 1 + 0.16 * clamp(hud.comboHitBumpTimer / Math.max(0.01, hud.comboHitBumpMax), 0, 1)
      : 1;
  const rightAnchorX = pos.x + wPx - 1 * sx;
  const hitGlitchX =
    isShattering && shatterRatio > 0.25 ? Math.sin(time * 140) * 1.4 * sx * shatterRatio : 0;

  // Top line: bold combo digits + tight "HIT" suffix
  ctx.save();
  ctx.translate(rightAnchorX + hitGlitchX, pos.y + 8.8 * sy);
  if (Math.abs(hitBump - 1) > 0.004) {
    ctx.scale(hitBump, hitBump);
  }
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';

  const hitSuffixFontPx = Math.max(7, 6.4 * scale);
  ctx.font = `800 ${hitSuffixFontPx}px ${FONT_STACK}`;
  const hitSuffixW = ctx.measureText('HIT').width;
  drawOutlinedText(
    'HIT',
    0,
    1.2 * sy,
    isShattering && shatterRatio > 0.32 ? '#FF9EB8' : 'rgba(218, 234, 255, 0.94)',
    Math.max(2.2, 2.3 * scale),
  );

  const countFontPx = Math.max(11, 12.2 * scale);
  ctx.font = `italic 900 ${countFontPx}px ${FONT_STACK}`;
  drawOutlinedText(
    `${displayCombo}`,
    -(hitSuffixW + 2.4 * sx),
    0,
    isShattering && shatterRatio > 0.32 ? '#FFB0C6' : PALETTE.WHITE,
    Math.max(2.6, 2.9 * scale),
    displayRank === 'S' || popProgress > 0.2 ? accent : '',
    Math.max(3, 4.5 * scale),
  );
  ctx.restore();

  // Bottom line: Damage Bonus % (or crimson SHATTER tag on damage loss)
  const bonusY = pos.y + 18.6 * sy;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const subFontPx = Math.max(7.5, 6.5 * scale);
  ctx.font = `800 ${subFontPx}px ${FONT_STACK}`;
  if (isShattering && hud.shatterLostStacks > 0 && shatterRatio > 0.22) {
    drawOutlinedText(
      `SHATTER -${hud.shatterLostStacks}`,
      rightAnchorX,
      bonusY,
      '#FF527E',
      Math.max(2.2, 2.4 * scale),
      '#FF2A5F',
      Math.max(3, 4 * scale),
      58 * sx,
    );
  } else {
    const dmgColor =
      displayRank === 'S' || displayRank === 'A' ? PALETTE.SPIRE_GOLD : accent;
    drawOutlinedText(
      `+${bonusPct.toFixed(1)}% DMG`,
      rightAnchorX,
      bonusY,
      dmgColor,
      Math.max(2.2, 2.4 * scale),
      dmgColor,
      Math.max(2, 3.2 * scale),
      58 * sx,
    );
  }

  // ---- 4. Ultra-Slim Floating Hold-Timer Decay Bar (2.5px hairline + 1px dark casing) ----
  const barX = pos.x + 1 * sx;
  const barY = pos.y + 24.5 * sy;
  const barW = wPx - 2 * sx;
  const barH = Math.max(2, 2.5 * sy);
  const barSkew = 2.0 * sx;

  // Subtle dark shadow track & 1px dark outer casing strictly around the hairline bar (no panel)
  ctx.save();
  ctx.shadowColor = 'rgba(3, 5, 10, 0.85)';
  ctx.shadowBlur = Math.max(1.5, 2.2 * scale);
  ctx.shadowOffsetY = Math.max(0.6, 0.8 * sy);
  traceSlantedBar(ctx, barX, barY, barW, barH, barSkew);
  ctx.fillStyle = 'rgba(5, 8, 15, 0.62)';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = 'rgba(5, 8, 15, 0.88)';
  ctx.lineWidth = Math.max(1, 1.0 * scale);
  ctx.stroke();
  ctx.restore();

  if (liveCombo > 0) {
    if (isDecaying) {
      const decayPulse = 0.52 + 0.48 * Math.sin(time * 18);
      const decayFillW = Math.max(
        barH * 1.4,
        barW * clamp(liveCombo / ACTION_COMBO.MAX_STACKS, 0.08, 1),
      );
      ctx.save();
      ctx.shadowColor = '#FF3366';
      ctx.shadowBlur = Math.max(3, 4.5 * scale);
      traceSlantedBar(
        ctx,
        barX,
        barY,
        decayFillW,
        barH,
        Math.min(barSkew, decayFillW * 0.45),
      );
      ctx.fillStyle = `rgba(255, 62, 114, ${decayPulse})`;
      ctx.fill();
      ctx.restore();
    } else if (holdRatio > 0.004) {
      const fillW = Math.max(Math.min(barW, 2 * sx), barW * holdRatio);
      const fillSkew = Math.min(barSkew, fillW * 0.45);
      ctx.save();
      ctx.shadowColor = accent;
      ctx.shadowBlur = Math.max(3, (displayRank === 'S' ? 6.5 + 2.5 * sPulse : 4.2) * scale);
      traceSlantedBar(ctx, barX, barY, fillW, barH, fillSkew);
      ctx.fillStyle = accent;
      ctx.fill();

      // Crisp white-hot leading tip aligned flush with the slanted right edge
      const tipW = Math.min(fillW, Math.max(1.5, 2.0 * sx));
      const tipTopLeft = Math.max(barX + fillSkew, barX + fillW - tipW);
      const tipBotLeft = Math.max(barX, barX + fillW - fillSkew - tipW);
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.moveTo(tipTopLeft, barY);
      ctx.lineTo(barX + fillW, barY);
      ctx.lineTo(barX + fillW - fillSkew, barY + barH);
      ctx.lineTo(tipBotLeft, barY + barH);
      ctx.closePath();
      ctx.fillStyle = PALETTE.WHITE;
      ctx.fill();
      ctx.restore();
    }
  }

  // ---- 5. Crimson Shatter Fracture Slashes across floating typography & bar ----
  if (isShattering && shatterRatio > 0.08) {
    ctx.save();
    ctx.globalAlpha = fadeAlpha * shatterRatio * 0.94;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const traceFracture = (): void => {
      ctx.beginPath();
      ctx.moveTo(pos.x + 5 * sx, pos.y + 3 * sy);
      ctx.lineTo(pos.x + 16 * sx, pos.y + 12 * sy);
      ctx.lineTo(pos.x + 11 * sx, pos.y + 19 * sy);
      ctx.lineTo(pos.x + 24 * sx, pos.y + 27 * sy);
      ctx.moveTo(pos.x + 16 * sx, pos.y + 12 * sy);
      ctx.lineTo(pos.x + 30 * sx, pos.y + 8 * sy);
    };

    // Dark outer rim so crimson cracks stay vivid even over bright backgrounds
    ctx.strokeStyle = '#060910';
    ctx.lineWidth = Math.max(2.4, 2.6 * scale);
    traceFracture();
    ctx.stroke();

    ctx.strokeStyle = '#FF3366';
    ctx.shadowColor = '#FF2A5F';
    ctx.shadowBlur = Math.max(3, 5 * scale);
    ctx.lineWidth = Math.max(1.1, 1.15 * scale);
    traceFracture();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}
