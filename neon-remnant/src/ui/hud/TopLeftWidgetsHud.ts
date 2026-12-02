import {
  CHARGE_LEVEL_CONFIG,
  DEFLECT_CAPACITOR_MAX,
  FLASK_CONFIG,
  PALETTE,
} from '../../core/Config';
import type {
  ChargeEvolutionLevel,
  ControlSettingsController,
  InputDeviceKind,
  PlayerSnapshot,
  RelicDef,
  RelicSynergyDef,
  ViewportTransform,
  WeaponModDef,
} from '../../types/game';
import {
  FONT_STACK,
  clamp,
  traceRoundedRect,
  type HudOverlayState,
} from './HudDrawUtils';

export function renderNanoFlaskIndicator(
  hud: HudOverlayState,
  ctx: CanvasRenderingContext2D,
  transform: ViewportTransform,
  player: PlayerSnapshot,
  hpRatio: number,
  time: number,
  activeDevice: InputDeviceKind,
  controls: ControlSettingsController | undefined,
  lx: number,
  ly: number,
  lw: number,
  lh: number,
): void {
  const sx = transform.scaleX;
  const sy = transform.scaleY;
  const scale = Math.min(sx, sy);

  const maxCharges = Math.max(1, Math.round(player.flaskMaxCharges ?? FLASK_CONFIG.maxCharges));
  const charges = clamp(
    Math.round(player.flaskCharges ?? FLASK_CONFIG.startCharges),
    0,
    maxCharges,
  );
  const cd = Math.max(0, player.flaskCooldown ?? 0);
  const cdMax = Math.max(0.05, player.flaskCooldownMax ?? FLASK_CONFIG.cooldown);
  const isCooling = cd > 0.01;
  const cdRatio = isCooling ? clamp(cd / cdMax, 0, 1) : 0;
  const isEmpty = charges <= 0;
  const lowHpRemind = hpRatio <= 0.45 && charges > 0 && player.hp > 0;
  const breath = lowHpRemind ? 0.5 + 0.5 * Math.sin(time * 7.5) : 0;
  const useFlash = clamp(hud.flaskUseFlashTimer / 0.42, 0, 1);
  const refillFlash = clamp(hud.flaskRefillFlashTimer / 0.6, 0, 1);
  const emptyFlash = clamp(hud.flaskEmptyFlashTimer / 0.45, 0, 1);

  const pos = transform.logicalToScreen(lx, ly);
  const wPx = lw * sx;
  const hPx = lh * sy;
  const radius = Math.max(2, 2.2 * scale);

  ctx.save();

  // Backdrop box with emerald breathing aura when low HP
  traceRoundedRect(ctx, pos.x, pos.y, wPx, hPx, radius);
  ctx.fillStyle =
    emptyFlash > 0.15
      ? 'rgba(42, 10, 22, 0.92)'
      : lowHpRemind
        ? `rgba(8, ${Math.round(30 + breath * 28)}, ${Math.round(22 + breath * 14)}, 0.94)`
        : isEmpty
          ? 'rgba(10, 14, 22, 0.84)'
          : 'rgba(6, 22, 17, 0.9)';
  ctx.fill();

  if (lowHpRemind || useFlash > 0.08 || refillFlash > 0.08) {
    ctx.shadowColor = PALETTE.FLASK_EMERALD;
    ctx.shadowBlur = Math.max(3, (lowHpRemind ? 4.2 + breath * 4.8 : 6.2) * scale);
  }
  ctx.strokeStyle =
    emptyFlash > 0.15
      ? PALETTE.NEON_MAGENTA
      : useFlash > 0.25 || refillFlash > 0.25
        ? PALETTE.WHITE
        : lowHpRemind
          ? breath > 0.55
            ? '#B8FFE0'
            : PALETTE.FLASK_EMERALD
          : isEmpty
            ? PALETTE.STEEL_MID
            : isCooling
              ? PALETTE.FLASK_EMERALD_DIM
              : PALETTE.FLASK_EMERALD;
  ctx.lineWidth = Math.max(0.95, (lowHpRemind ? 0.85 : 0.6) * scale);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Left dynamic keybind prompt cap (e.g. R / LB / 瓶)
  const keyLabel = controls
    ? controls.getActionDisplayLabel('use_flask', activeDevice)
    : activeDevice === 'gamepad'
      ? 'LB'
      : activeDevice === 'touch'
        ? '瓶'
        : 'R';
  const keyFontPx = Math.max(7, 5.8 * scale);
  ctx.font = `800 ${keyFontPx}px ${FONT_STACK}`;
  const keyLogicalW = clamp(ctx.measureText(keyLabel).width / Math.max(0.01, sx) + 5.5, 13, 18.5);
  const keyX = pos.x + 2 * sx;
  const keyY = pos.y + 1.8 * sy;
  const keyW = keyLogicalW * sx;
  const keyH = hPx - 3.6 * sy;

  traceRoundedRect(ctx, keyX, keyY, keyW, keyH, Math.max(1.5, 1.8 * scale));
  ctx.fillStyle = lowHpRemind
    ? PALETTE.FLASK_EMERALD
    : isEmpty
      ? PALETTE.STEEL_DARK
      : 'rgba(16, 245, 138, 0.16)';
  ctx.fill();
  ctx.strokeStyle = isEmpty ? PALETTE.STEEL_MID : PALETTE.FLASK_EMERALD;
  ctx.lineWidth = Math.max(0.8, 0.5 * scale);
  ctx.stroke();

  ctx.fillStyle = lowHpRemind
    ? PALETTE.BLACK
    : isEmpty
      ? PALETTE.TEXT_DIM
      : PALETTE.FLASK_EMERALD;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(keyLabel, keyX + keyW * 0.5, keyY + keyH * 0.5 + 0.4, keyW - 2 * sx);

  // 3 refined Nano-Flask vials (emerald filled vs dimmed empty casings)
  const rackX = keyX + keyW + 2.8 * sx;
  const rackW = Math.max(16 * sx, pos.x + wPx - rackX - 2.2 * sx);
  const gap = Math.max(1.5, 2.0 * sx);
  const vialW = clamp((rackW - gap * (maxCharges - 1)) / maxCharges, 4.5 * sx, 8.5 * sx);
  const vialH = hPx - 3.6 * sy;
  const vialY = pos.y + 1.8 * sy;

  for (let i = 0; i < maxCharges; i += 1) {
    const vx = rackX + i * (vialW + gap);
    const filled = i < charges;
    const neckH = Math.max(1.5, 1.8 * sy);
    const neckW = Math.max(2.5, vialW * 0.54);
    const neckX = vx + (vialW - neckW) * 0.5;
    const bodyY = vialY + neckH;
    const bodyH = Math.max(2, vialH - neckH);

    // Metallic micro vial cap
    ctx.fillStyle = filled ? '#B8FFE0' : PALETTE.STEEL_MID;
    ctx.fillRect(neckX, vialY, neckW, neckH);

    // Vial glass casing
    traceRoundedRect(ctx, vx, bodyY, vialW, bodyH, Math.max(1.2, 1.4 * scale));
    ctx.fillStyle = 'rgba(5, 12, 14, 0.94)';
    ctx.fill();

    if (filled) {
      const pad = Math.max(0.8, 0.7 * scale);
      const fillColor =
        useFlash > 0.35 || refillFlash > 0.35
          ? '#C6FFE6'
          : isCooling
            ? PALETTE.FLASK_EMERALD_DIM
            : PALETTE.FLASK_EMERALD;
      ctx.save();
      if (!isCooling) {
        ctx.shadowColor = PALETTE.FLASK_EMERALD;
        ctx.shadowBlur = Math.max(2, (lowHpRemind ? 4.5 : 2.8) * scale);
      }
      ctx.fillStyle = fillColor;
      traceRoundedRect(
        ctx,
        vx + pad,
        bodyY + pad,
        Math.max(1, vialW - pad * 2),
        Math.max(1, bodyH - pad * 2),
        Math.max(0.8, 0.9 * scale),
      );
      ctx.fill();
      ctx.restore();

      // Crisp liquid specular highlight strip
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.fillRect(
        vx + pad + 0.5,
        bodyY + pad + 0.4,
        Math.max(0.9, 1.0 * sx),
        Math.max(1.5, bodyH - pad * 2 - 1.2),
      );
    }

    traceRoundedRect(ctx, vx, bodyY, vialW, bodyH, Math.max(1.2, 1.4 * scale));
    ctx.strokeStyle = filled
      ? lowHpRemind && breath > 0.6
        ? PALETTE.WHITE
        : PALETTE.FLASK_EMERALD
      : 'rgba(66, 80, 110, 0.75)';
    ctx.lineWidth = Math.max(0.75, 0.5 * scale);
    ctx.stroke();
  }

  // Cooldown wipe + crisp radial sweep during 0.45s post-use cooldown
  if (isCooling && !isEmpty) {
    ctx.save();
    traceRoundedRect(ctx, pos.x, pos.y, wPx, hPx, radius);
    ctx.clip();
    const wipeH = hPx * cdRatio;
    ctx.fillStyle = 'rgba(5, 10, 14, 0.58)';
    ctx.fillRect(pos.x, pos.y, wPx, wipeH);
    ctx.fillStyle = PALETTE.WHITE;
    ctx.fillRect(pos.x, pos.y + wipeH, wPx, Math.max(1, 0.9 * sy));
    ctx.restore();

    // Radial progress ring over keycap center
    const rcx = keyX + keyW * 0.5;
    const rcy = keyY + keyH * 0.5;
    const rad = Math.max(2.6, Math.min(keyW, keyH) * 0.36);
    ctx.beginPath();
    ctx.arc(rcx, rcy, rad, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * (1 - cdRatio));
    ctx.strokeStyle = PALETTE.WHITE;
    ctx.lineWidth = Math.max(1.1, 1.0 * scale);
    ctx.stroke();
  }

  ctx.textAlign = 'left';
  ctx.restore();
}

export function renderChargeEvolutionBadge(
  hud: HudOverlayState,
  ctx: CanvasRenderingContext2D,
  transform: ViewportTransform,
  chargeLevel: ChargeEvolutionLevel,
  time: number,
  lx: number,
  ly: number,
  lw: number,
  lh: number,
): void {
  const sx = transform.scaleX;
  const sy = transform.scaleY;
  const scale = Math.min(sx, sy);

  const tierCfg = CHARGE_LEVEL_CONFIG[chargeLevel];
  const isLv3 = chargeLevel === 3;
  const isLv2 = chargeLevel === 2;
  const evoFlash = clamp(hud.chargeEvoFlashTimer / 0.9, 0, 1);
  const pulse = isLv3 ? 0.5 + 0.5 * Math.sin(time * 7.5) : 0;

  const primaryAccent = tierCfg.accentColor;
  const secondaryAccent = isLv3 ? PALETTE.NEON_CYAN : primaryAccent;
  const shortTierName = isLv3 ? '满月' : isLv2 ? '残月' : '初式';

  const pos = transform.logicalToScreen(lx, ly);
  const wPx = lw * sx;
  const hPx = lh * sy;

  ctx.save();

  // Tinted cyber backdrop
  ctx.fillStyle =
    evoFlash > 0.2
      ? 'rgba(255, 255, 255, 0.24)'
      : isLv3
        ? 'rgba(28, 10, 24, 0.92)'
        : isLv2
          ? 'rgba(20, 12, 34, 0.9)'
          : 'rgba(11, 14, 23, 0.86)';
  ctx.fillRect(pos.x, pos.y, wPx, hPx);

  // Subtle tier glow for Lv.2 / Lv.3 or upgrade flash
  if (evoFlash > 0.08 || isLv3 || isLv2) {
    ctx.shadowColor = isLv3 && pulse > 0.5 ? PALETTE.NEON_CYAN : primaryAccent;
    ctx.shadowBlur = Math.max(2.5, (evoFlash > 0.08 ? 7 : isLv3 ? 4.5 + pulse * 2.5 : 3) * scale);
  }

  if (isLv3) {
    const grad = ctx.createLinearGradient(pos.x, pos.y, pos.x + wPx, pos.y + hPx);
    grad.addColorStop(0, PALETTE.SPIRE_CRIMSON);
    grad.addColorStop(1, PALETTE.NEON_CYAN);
    ctx.strokeStyle = evoFlash > 0.25 ? PALETTE.WHITE : grad;
  } else {
    ctx.strokeStyle = evoFlash > 0.25 ? PALETTE.WHITE : primaryAccent;
  }
  ctx.lineWidth = Math.max(1, (evoFlash > 0.25 || isLv3 ? 0.85 : 0.6) * scale);
  ctx.strokeRect(pos.x + 0.5, pos.y + 0.5, wPx - 1, hPx - 1);
  ctx.shadowBlur = 0;

  // Left accent strip (dual crimson-cyan for Lv.3)
  const stripW = Math.max(2, 2.2 * sx);
  if (isLv3) {
    ctx.fillStyle = PALETTE.SPIRE_CRIMSON;
    ctx.fillRect(pos.x, pos.y, stripW, hPx * 0.5);
    ctx.fillStyle = PALETTE.NEON_CYAN;
    ctx.fillRect(pos.x, pos.y + hPx * 0.5, stripW, hPx * 0.5);
  } else {
    ctx.fillStyle = primaryAccent;
    ctx.fillRect(pos.x, pos.y, stripW, hPx);
  }

  const cx = pos.x + wPx * 0.5 + 1 * sx;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Top row: 奥义 Lv.X
  ctx.font = `800 ${Math.max(7.2, 6.2 * scale)}px ${FONT_STACK}`;
  ctx.fillStyle = evoFlash > 0.3 ? PALETTE.WHITE : PALETTE.TEXT_LIGHT;
  ctx.fillText(`奥义 Lv.${chargeLevel}`, cx, pos.y + 7.2 * sy, wPx - 5 * sx);

  // Bottom row: tier badge name (初式 / 残月 / 满月)
  ctx.font = `700 ${Math.max(6.8, 5.8 * scale)}px ${FONT_STACK}`;
  ctx.fillStyle = isLv3
    ? pulse > 0.5
      ? secondaryAccent
      : '#FF6B8B'
    : primaryAccent;
  ctx.fillText(shortTierName, cx, pos.y + 15.8 * sy, wPx - 6 * sx);

  // 3 tiny tier progression pips along bottom edge
  const pipW = 6 * sx;
  const pipH = Math.max(1.2, 1.3 * sy);
  const pipGap = 2.5 * sx;
  const totalPipW = pipW * 3 + pipGap * 2;
  const pipStartX = pos.x + (wPx - totalPipW) * 0.5 + 0.8 * sx;
  const pipY = pos.y + hPx - pipH - 1.2 * sy;
  for (let t = 1; t <= 3; t += 1) {
    const lit = t <= chargeLevel;
    ctx.fillStyle = !lit
      ? 'rgba(66, 80, 110, 0.45)'
      : t === 3
        ? PALETTE.SPIRE_CRIMSON
        : t === 2
          ? PALETTE.CHARGE_ECHO_VIOLET
          : PALETTE.NEON_CYAN;
    ctx.fillRect(pipStartX + (t - 1) * (pipW + pipGap), pipY, pipW, pipH);
  }

  ctx.textAlign = 'left';
  ctx.restore();
}

export function renderPhaseBarrierMicroBadge(
  hud: HudOverlayState,
  ctx: CanvasRenderingContext2D,
  transform: ViewportTransform,
  lx: number,
  ly: number,
  lw: number,
  lh: number,
  procsLeft: number,
  maxProcs: number,
  cooldown: number,
  cooldownMax: number,
  time: number,
): void {
  const sx = transform.scaleX;
  const sy = transform.scaleY;
  const scale = Math.min(sx, sy);

  const pos = transform.logicalToScreen(lx, ly);
  const wPx = lw * sx;
  const hPx = lh * sy;
  const cooling = cooldown > 0.02;
  const exhausted = procsLeft <= 0;
  const ready = !cooling && !exhausted;
  const flash = clamp(hud.phaseBarrierFlashTimer / 0.55, 0, 1);
  const progress = cooling ? clamp(1 - cooldown / Math.max(0.1, cooldownMax), 0, 1) : 1;

  const borderColor =
    flash > 0.12
      ? PALETTE.WHITE
      : ready
        ? PALETTE.NEON_CYAN
        : cooling
          ? PALETTE.NEON_CYAN_DIM
          : PALETTE.STEEL_MID;

  ctx.save();
  traceRoundedRect(ctx, pos.x, pos.y, wPx, hPx, Math.max(2, 2.2 * scale));
  ctx.fillStyle =
    flash > 0.15
      ? `rgba(0, 240, 255, ${(0.18 + flash * 0.28).toFixed(2)})`
      : ready
        ? 'rgba(6, 22, 32, 0.9)'
        : 'rgba(10, 14, 24, 0.86)';
  ctx.fill();

  if (flash > 0.08 || ready) {
    ctx.shadowColor = PALETTE.NEON_CYAN;
    ctx.shadowBlur = Math.max(2.5, (flash > 0.08 ? 6.5 : 3.2) * scale);
  }
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = Math.max(0.9, (flash > 0.15 ? 0.9 : 0.6) * scale);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // 1. Left micro circular cooldown progress ring
  const ringCx = pos.x + 6.2 * sx;
  const ringCy = pos.y + hPx * 0.5;
  const ringR = Math.max(2.6, 3.0 * scale);
  const ringLW = Math.max(1.1, 1.05 * scale);

  ctx.beginPath();
  ctx.arc(ringCx, ringCy, ringR, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(66, 80, 110, 0.55)';
  ctx.lineWidth = ringLW;
  ctx.stroke();

  if (!exhausted) {
    const startAngle = -Math.PI * 0.5;
    const endAngle = startAngle + Math.PI * 2 * progress;
    ctx.beginPath();
    ctx.arc(ringCx, ringCy, ringR, startAngle, endAngle);
    ctx.strokeStyle =
      flash > 0.2
        ? PALETTE.WHITE
        : ready
          ? PALETTE.NEON_CYAN
          : '#4BBFD0';
    ctx.lineWidth = ringLW;
    ctx.stroke();

    // Tiny inner core dot when ready
    if (ready) {
      const pulse = 0.65 + 0.35 * Math.sin(time * 8);
      ctx.fillStyle = flash > 0.2 ? PALETTE.WHITE : PALETTE.NEON_CYAN;
      ctx.globalAlpha = pulse;
      ctx.beginPath();
      ctx.arc(ringCx, ringCy, Math.max(1.1, 1.2 * scale), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  // 2. Center remaining room procs pips (default 3 tiny neon-cyan pips)
  const pipsStartX = pos.x + 12.2 * sx;
  const pipsMaxW = 19.5 * sx;
  const pipGap = Math.max(1.5, 1.8 * sx);
  const pipW = clamp((pipsMaxW - pipGap * Math.max(0, maxProcs - 1)) / maxProcs, 2.2 * sx, 4.4 * sx);
  const pipH = Math.max(2.6, 3.8 * sy);
  const pipY = pos.y + (hPx - pipH) * 0.5 - (cooling ? 0.5 * sy : 0);

  for (let i = 0; i < maxProcs; i += 1) {
    const px = pipsStartX + i * (pipW + pipGap);
    const lit = i < procsLeft;
    if (lit) {
      ctx.fillStyle =
        flash > 0.2
          ? PALETTE.WHITE
          : cooling
            ? '#3AA7B8'
            : PALETTE.NEON_CYAN;
      ctx.fillRect(px, pipY, pipW, pipH);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.fillRect(px, pipY, pipW, Math.max(0.8, 0.9 * sy));
    } else {
      ctx.fillStyle = 'rgba(24, 34, 52, 0.9)';
      ctx.fillRect(px, pipY, pipW, pipH);
      ctx.strokeStyle = 'rgba(66, 80, 110, 0.72)';
      ctx.lineWidth = Math.max(0.7, 0.45 * scale);
      ctx.strokeRect(px + 0.4, pipY + 0.4, Math.max(1, pipW - 0.8), Math.max(1, pipH - 0.8));
    }
  }

  // 3. Right countdown ('3.2s') in dimmed cyan or ready / exhausted label
  const textRightX = pos.x + wPx - 2.6 * sx;
  const textCy = pos.y + hPx * 0.5 + 0.3;
  ctx.font = `700 ${Math.max(6.8, 5.5 * scale)}px ${FONT_STACK}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  if (cooling) {
    ctx.fillStyle = '#6CCAD9';
    ctx.fillText(`${cooldown.toFixed(1)}s`, textRightX, textCy, 24 * sx);
  } else if (exhausted) {
    ctx.fillStyle = PALETTE.TEXT_DIM;
    ctx.fillText(`0/${maxProcs}`, textRightX, textCy, 24 * sx);
  } else {
    ctx.fillStyle = flash > 0.2 ? PALETTE.WHITE : PALETTE.NEON_CYAN;
    ctx.fillText('护膜', textRightX, textCy, 24 * sx);
  }
  ctx.textAlign = 'left';

  // 4. Crisp bottom micro cooldown bar while cooling down
  if (cooling) {
    const barPad = 2 * sx;
    const barW = Math.max(2, wPx - barPad * 2);
    const barH = Math.max(1.2, 1.3 * sy);
    const barY = pos.y + hPx - barH - 0.6 * sy;
    ctx.fillStyle = 'rgba(5, 7, 12, 0.75)';
    ctx.fillRect(pos.x + barPad, barY, barW, barH);
    ctx.fillStyle = '#48BFD1';
    ctx.fillRect(pos.x + barPad, barY, barW * progress, barH);
  }

  ctx.restore();
}

export function renderDeflectCapacitorStrip(
  hud: HudOverlayState,
  ctx: CanvasRenderingContext2D,
  player: PlayerSnapshot,
  time: number,
  transform: ViewportTransform,
  lx: number,
  ly: number,
  lw: number,
  lh: number,
): void {
  const sx = transform.scaleX;
  const sy = transform.scaleY;
  const scale = Math.min(sx, sy);

  const maxCells = Math.max(1, Math.round(player.deflectCapacitorMax ?? DEFLECT_CAPACITOR_MAX));
  const capVal = clamp(player.deflectCapacitor ?? maxCells, 0, maxCells);
  const fullCells = Math.floor(capVal + 1e-6);
  const depleted = fullCells <= 0;
  const inParry = Boolean(player.inParryWindow);
  const depletedFlash = clamp(hud.capDepletedFlashTimer / 0.6, 0, 1);
  const rechargeFlash = clamp(hud.capRechargeFlashTimer / 0.36, 0, 1);
  const warnPulse = depleted ? 0.55 + 0.45 * Math.sin(time * 10) : 0;

  const pos = transform.logicalToScreen(lx, ly);
  const wPx = lw * sx;
  const hPx = lh * sy;

  const borderColor =
    inParry
      ? PALETTE.WHITE
      : depleted
        ? depletedFlash > 0.25 || warnPulse > 0.72
          ? PALETTE.NEON_MAGENTA
          : 'rgba(255, 92, 138, 0.62)'
        : rechargeFlash > 0.2
          ? PALETTE.WHITE
          : fullCells >= maxCells
            ? 'rgba(0, 240, 255, 0.7)'
            : PALETTE.STEEL_MID;

  ctx.save();
  ctx.fillStyle = depleted
    ? `rgba(28, 10, 20, ${0.84 + 0.1 * warnPulse})`
    : 'rgba(11, 14, 23, 0.84)';
  ctx.fillRect(pos.x, pos.y, wPx, hPx);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = Math.max(1, 0.6 * scale);
  ctx.strokeRect(pos.x + 0.5, pos.y + 0.5, wPx - 1, hPx - 1);

  // Left status accent bar
  ctx.fillStyle = depleted ? PALETTE.NEON_MAGENTA : PALETTE.NEON_CYAN;
  ctx.fillRect(pos.x, pos.y, Math.max(2, 2 * sx), hPx);

  const midY = pos.y + hPx * 0.5;
  ctx.textBaseline = 'middle';

  // Compact label on left
  ctx.font = `700 ${Math.max(7, 5.8 * scale)}px ${FONT_STACK}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = depleted
    ? `rgba(255, 130, 165, ${0.72 + 0.28 * warnPulse})`
    : PALETTE.NEON_CYAN;
  ctx.fillText('弹反电容', pos.x + 5.5 * sx, midY + 0.5, 46 * sx);

  // 3 Crisp Neon Cyan Diamond Cells
  const diamondStartX = lx + 64;
  const diamondSpacing = 17;
  const rx = 5.4 * sx;
  const ry = 4.3 * sy;

  for (let i = 0; i < maxCells; i += 1) {
    const cellFill = clamp(capVal - i, 0, 1);
    const isFull = cellFill >= 0.999;
    const isPartial = !isFull && cellFill > 0.005;
    const cPos = transform.logicalToScreen(diamondStartX + i * diamondSpacing, ly + lh * 0.5);

    const traceDiamond = (cx: number, cy: number, dx: number, dy: number): void => {
      ctx.beginPath();
      ctx.moveTo(cx, cy - dy);
      ctx.lineTo(cx + dx, cy);
      ctx.lineTo(cx, cy + dy);
      ctx.lineTo(cx - dx, cy);
      ctx.closePath();
    };

    // Recessed socket background
    traceDiamond(cPos.x, cPos.y, rx, ry);
    ctx.fillStyle = depleted ? 'rgba(20, 8, 16, 0.92)' : 'rgba(6, 10, 18, 0.92)';
    ctx.fill();

    if (isFull) {
      ctx.save();
      ctx.shadowColor = inParry ? PALETTE.WHITE : PALETTE.NEON_CYAN;
      ctx.shadowBlur = Math.max(4, (inParry ? 7.5 : 5.2) * scale);
      traceDiamond(cPos.x, cPos.y, rx * 0.92, ry * 0.92);
      ctx.fillStyle = inParry || rechargeFlash > 0.45 ? PALETTE.WHITE : PALETTE.NEON_CYAN;
      ctx.fill();
      ctx.restore();

      // Crisp inner bright specular core
      traceDiamond(cPos.x, cPos.y - ry * 0.14, rx * 0.42, ry * 0.36);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.fill();
    } else if (isPartial) {
      // Smooth clipped recharge progress inside diamond (bottom -> top)
      ctx.save();
      traceDiamond(cPos.x, cPos.y, rx * 0.92, ry * 0.92);
      ctx.clip();
      const totalH = ry * 1.84;
      const fillH = totalH * cellFill;
      const fillTop = cPos.y + ry * 0.92 - fillH;
      ctx.fillStyle = depleted
        ? 'rgba(0, 185, 212, 0.72)'
        : 'rgba(0, 224, 245, 0.78)';
      ctx.fillRect(cPos.x - rx, fillTop, rx * 2, fillH);
      // Bright recharge waterline
      ctx.fillStyle = PALETTE.WHITE;
      ctx.fillRect(cPos.x - rx, fillTop, rx * 2, Math.max(1, 0.9 * sy));
      ctx.restore();
    }

    // Crisp diamond outline
    traceDiamond(cPos.x, cPos.y, rx, ry);
    ctx.strokeStyle = isFull
      ? inParry
        ? PALETTE.WHITE
        : '#A8FBFF'
      : isPartial
        ? PALETTE.NEON_CYAN_DIM
        : depleted
          ? `rgba(255, 74, 122, ${0.42 + 0.4 * warnPulse})`
          : PALETTE.STEEL_MID;
    ctx.lineWidth = Math.max(1, 0.75 * scale);
    ctx.stroke();
  }

  // Compact right status readout
  ctx.font = `800 ${Math.max(7, 5.7 * scale)}px ${FONT_STACK}`;
  ctx.textAlign = 'right';
  if (depleted) {
    const pct = Math.round(clamp(capVal, 0, 1) * 100);
    ctx.fillStyle = `rgba(255, 110, 148, ${0.65 + 0.35 * warnPulse})`;
    ctx.fillText(`充能 ${pct}%`, pos.x + wPx - 5 * sx, midY + 0.5, 58 * sx);
  } else {
    ctx.fillStyle = fullCells >= maxCells ? PALETTE.NEON_CYAN : '#9CEEFF';
    const statusText = inParry
      ? 'PARRY!'
      : fullCells >= maxCells
        ? `${fullCells}/${maxCells} READY`
        : `${fullCells}/${maxCells} 充能`;
    ctx.fillText(statusText, pos.x + wPx - 5 * sx, midY + 0.5, 62 * sx);
  }

  ctx.restore();
}

/**
 * v1.0.0 Compact Top-Left Cheat Mode Badge (`[作弊·锁血]`) & Folded Relic / Synergy / Forge Bar.
 * Strictly caps vertical height so 28 cheat relics never stack down onto the left mobile joystick:
 * - Touch: max 1 row of relics (first 7 + `+N` capsule) + 1 compact badge row
 * - Desktop: max 2 rows of relics (first 15 + `+N` capsule) + 1 compact badge row
 */
export function renderCheatAndFoldedBuildStrip(
  ctx: CanvasRenderingContext2D,
  transform: ViewportTransform,
  time: number,
  panelX: number,
  panelW: number,
  startY: number,
  activeDevice: InputDeviceKind,
  cheatUndying: boolean,
  relics: ReadonlyArray<{ relic: RelicDef; stacks: number }>,
  activeSynergies: ReadonlyArray<RelicSynergyDef>,
  activeWeaponMods: ReadonlyArray<WeaponModDef>,
  drawChipIcon: (
    ctx: CanvasRenderingContext2D,
    transform: ViewportTransform,
    lx: number,
    ly: number,
    lSize: number,
    relic: RelicDef,
    stacks: number,
  ) => void,
): void {
  const sx = transform.scaleX;
  const sy = transform.scaleY;
  const scale = Math.min(sx, sy);
  const isTouch = activeDevice === 'touch';
  const pillH = 12.5;
  let curY = startY;

  // 1. Built-in Cheat Mode status tag (`[作弊·锁血]`) + compact folded synergy/mod count pills
  if (cheatUndying) {
    const pulse = 0.72 + 0.28 * Math.sin(time * 6.5);
    const bPos = transform.logicalToScreen(panelX, curY);
    const wPx = 62 * sx;
    const hPx = pillH * sy;
    ctx.save();
    ctx.shadowColor = PALETTE.NEON_AMBER;
    ctx.shadowBlur = Math.max(3, 4.5 * scale) * pulse;
    traceRoundedRect(ctx, bPos.x, bPos.y, wPx, hPx, Math.max(2, 2.2 * scale));
    ctx.fillStyle = 'rgba(46, 18, 28, 0.94)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.NEON_AMBER;
    ctx.lineWidth = Math.max(1, 0.75 * scale);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.font = `800 ${Math.max(7.5, 6.4 * scale)}px ${FONT_STACK}`;
    ctx.fillStyle = '#FFE484';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('[作弊·锁血]', bPos.x + wPx * 0.5, bPos.y + hPx * 0.5 + 0.5, wPx - 4 * sx);
    ctx.restore();

    let rx = panelX + 66;
    if (activeSynergies.length > 0) {
      rx = drawCompactCountPill(ctx, transform, rx, curY, pillH, `★ 共鸣×${activeSynergies.length}`, PALETTE.SPIRE_GOLD, 'rgba(42, 31, 8, 0.92)', '#FFF4C2');
    }
    if (activeWeaponMods.length > 0 && rx < panelX + panelW - 36) {
      drawCompactCountPill(ctx, transform, rx, curY, pillH, `⚒ 锻造×${activeWeaponMods.length}`, PALETTE.NEON_CYAN, 'rgba(10, 26, 38, 0.92)', '#C8FBFF');
    }
    curY += pillH + 3;
  }

  // 2. Folded Relic Chip Icon Bar (Touch: max 1 row [7 + `+N`], Desktop: max 2 rows [15 + `+N`])
  if (relics.length > 0) {
    const chipSize = 16;
    const step = 19;
    const perRow = 8;
    const maxSlots = isTouch ? 8 : 16;
    const overflow = relics.length > maxSlots;
    const visibleCount = overflow ? maxSlots - 1 : relics.length;
    for (let i = 0; i < visibleCount; i += 1) {
      const entry = relics[i];
      drawChipIcon(ctx, transform, panelX + (i % perRow) * step, curY + Math.floor(i / perRow) * step, chipSize, entry.relic, entry.stacks);
    }
    if (overflow) {
      const cx = panelX + (visibleCount % perRow) * step;
      const cy = curY + Math.floor(visibleCount / perRow) * step;
      const pillW = Math.min(34, panelX + panelW - cx);
      const pos = transform.logicalToScreen(cx, cy);
      ctx.save();
      traceRoundedRect(ctx, pos.x, pos.y, pillW * sx, chipSize * sy, Math.max(2, 2.2 * scale));
      ctx.fillStyle = 'rgba(15, 24, 40, 0.94)';
      ctx.fill();
      ctx.strokeStyle = PALETTE.NEON_CYAN;
      ctx.lineWidth = Math.max(1, 0.7 * scale);
      ctx.stroke();
      ctx.font = `800 ${Math.max(7.5, 6.8 * scale)}px ${FONT_STACK}`;
      ctx.fillStyle = PALETTE.NEON_CYAN;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`+${relics.length - visibleCount}`, pos.x + pillW * sx * 0.5, pos.y + chipSize * sy * 0.5 + 0.5, (pillW - 3) * sx);
      ctx.restore();
    }
    curY += Math.ceil((overflow ? maxSlots : relics.length) / perRow) * step + 2;
  }

  // 3. Synergies & Forge Mods row (single-row folded when touch or count > 2)
  if (!cheatUndying && (activeSynergies.length > 0 || activeWeaponMods.length > 0)) {
    const maxRight = panelX + panelW;
    if (isTouch || activeSynergies.length > 2 || activeWeaponMods.length > 2) {
      let cx = panelX;
      if (activeSynergies.length > 0) {
        cx = drawCompactCountPill(ctx, transform, cx, curY, pillH, `★ 共鸣×${activeSynergies.length}`, PALETTE.SPIRE_GOLD, 'rgba(42, 31, 8, 0.92)', '#FFF4C2');
      }
      if (activeWeaponMods.length > 0 && cx < maxRight - 36) {
        drawCompactCountPill(ctx, transform, cx, curY, pillH, `⚒ 锻造×${activeWeaponMods.length}`, PALETTE.NEON_CYAN, 'rgba(10, 26, 38, 0.92)', '#C8FBFF');
      }
    } else if (activeSynergies.length > 0) {
      let cx = panelX;
      const shimmer = 0.72 + 0.28 * Math.sin(time * 5.2);
      ctx.save();
      ctx.font = `800 ${Math.max(7.5, 6.4 * scale)}px ${FONT_STACK}`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      for (let i = 0; i < activeSynergies.length; i += 1) {
        const label = `★ ${activeSynergies[i].name}`;
        const bw = Math.min(96, Math.ceil(ctx.measureText(label).width / Math.max(0.01, sx)) + 9);
        if (cx + bw > maxRight && cx > panelX) break;
        const bPos = transform.logicalToScreen(cx, curY);
        ctx.save();
        ctx.shadowColor = PALETTE.SPIRE_GOLD;
        ctx.shadowBlur = Math.max(3, 4 * scale) * shimmer;
        traceRoundedRect(ctx, bPos.x, bPos.y, bw * sx, pillH * sy, Math.max(2, 2.2 * scale));
        ctx.fillStyle = 'rgba(42, 31, 8, 0.92)';
        ctx.fill();
        ctx.strokeStyle = PALETTE.SPIRE_GOLD;
        ctx.lineWidth = Math.max(1, 0.65 * scale);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = '#FFF4C2';
        ctx.fillText(label, bPos.x + 4.5 * sx, bPos.y + pillH * sy * 0.5 + 0.5, (bw - 7) * sx);
        cx += bw + 3;
      }
      ctx.restore();
    }
  }
}

function drawCompactCountPill(
  ctx: CanvasRenderingContext2D,
  transform: ViewportTransform,
  lx: number,
  ly: number,
  lh: number,
  label: string,
  strokeColor: string,
  fillColor: string,
  textColor: string,
): number {
  const sx = transform.scaleX;
  const sy = transform.scaleY;
  const scale = Math.min(sx, sy);
  ctx.save();
  ctx.font = `800 ${Math.max(7.2, 6.2 * scale)}px ${FONT_STACK}`;
  const bw = Math.min(72, Math.ceil(ctx.measureText(label).width / Math.max(0.01, sx)) + 10);
  const bPos = transform.logicalToScreen(lx, ly);
  traceRoundedRect(ctx, bPos.x, bPos.y, bw * sx, lh * sy, Math.max(2, 2.2 * scale));
  ctx.fillStyle = fillColor;
  ctx.fill();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = Math.max(1, 0.65 * scale);
  ctx.stroke();
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, bPos.x + bw * sx * 0.5, bPos.y + lh * sy * 0.5 + 0.5, (bw - 5) * sx);
  ctx.restore();
  return lx + bw + 3;
}
