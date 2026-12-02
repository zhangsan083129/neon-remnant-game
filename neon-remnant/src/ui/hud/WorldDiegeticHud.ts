import {
  CHEST_TIER_DEFS,
  COMBAT,
  PALETTE,
} from '../../core/Config';
import type {
  ChargeEvolutionLevel,
  ControlSettingsController,
  InputDeviceKind,
  InteractableEntity,
  PlayerSnapshot,
  ViewportTransform,
  WeaponId,
} from '../../types/game';
import {
  CHARGE_BAR_LOGICAL_H,
  CHARGE_BAR_LOGICAL_W,
  CHARGE_CD_BAR_LOGICAL_H,
  CHARGE_CD_BAR_LOGICAL_W,
  CHARGE_CD_READY_FLASH_SEC,
  CHARGE_FULL_FLASH_SEC,
  DASH_BAR_LOGICAL_H,
  DASH_BAR_LOGICAL_W,
  DASH_FADE_OUT_SEC,
  DASH_IDLE_HOLD_SEC,
  DASH_READY_FLASH_SEC,
  FONT_STACK,
  clamp,
  getInteractableAccent,
  traceRoundedRect,
  traceSlantedBar,
  type HudOverlayState,
} from './HudDrawUtils';

export function renderOverheadDashBar(
  hud: HudOverlayState,
  ctx: CanvasRenderingContext2D,
  player: PlayerSnapshot,
  transform: ViewportTransform,
  stepDt: number,
): boolean {
  const hasDash =
    player.unlockedAbilities.includes('phase_dash') &&
    player.hp > 0 &&
    player.animState !== 'dead';

  if (!hasDash) {
    hud.dashBarAlpha = 0;
    hud.dashIdleFullTimer = 999;
    hud.dashReadyFlashTimer = 0;
    hud.prevDashOnCooldown = false;
    hud.dashEventTriggered = false;
    return false;
  }

  const cdMax = Math.max(0.001, player.dashCooldownMax);
  const cd = Math.max(0, player.dashCooldown);
  const isRecharging = cd > 0.0005;
  const isActive = isRecharging || player.isDashing || hud.dashEventTriggered;

  if (isActive) {
    hud.dashIdleFullTimer = 0;
    hud.dashReadyFlashTimer = 0;
    hud.dashBarAlpha = Math.min(1, Math.max(0.75, hud.dashBarAlpha) + stepDt / 0.06);
    if (isRecharging) {
      hud.prevDashOnCooldown = true;
    }
    hud.dashEventTriggered = false;
  } else {
    // The exact instant cooldown hits 0 from > 0: trigger pure-white expanding flash pulse!
    if (hud.prevDashOnCooldown) {
      hud.prevDashOnCooldown = false;
      hud.dashReadyFlashTimer = DASH_READY_FLASH_SEC;
      hud.dashIdleFullTimer = 0;
      hud.dashBarAlpha = 1;
    }

    if (hud.dashReadyFlashTimer > 0) {
      hud.dashReadyFlashTimer = Math.max(0, hud.dashReadyFlashTimer - stepDt);
    }

    hud.dashIdleFullTimer += stepDt;

    if (hud.dashIdleFullTimer <= DASH_IDLE_HOLD_SEC) {
      if (hud.dashBarAlpha > 0) {
        hud.dashBarAlpha = 1;
      }
    } else {
      const fadeProgress = clamp(
        (hud.dashIdleFullTimer - DASH_IDLE_HOLD_SEC) / DASH_FADE_OUT_SEC,
        0,
        1,
      );
      const inv = 1 - fadeProgress;
      hud.dashBarAlpha = inv * inv;
    }
  }

  if (hud.dashBarAlpha <= 0.005 && hud.dashReadyFlashTimer <= 0) {
    hud.dashBarAlpha = 0;
    return false;
  }

  const sx = transform.scaleX;
  const sy = transform.scaleY;
  const scale = Math.min(sx, sy);

  const anchor = transform.worldToScreen(player.x + player.w * 0.5, player.y - 10);
  const barW = DASH_BAR_LOGICAL_W * sx;
  const barH = Math.max(2.8, DASH_BAR_LOGICAL_H * sy);
  const skew = Math.min(barH * 0.72, 2.6 * sx);

  const bx = clamp(
    anchor.x - barW * 0.5,
    6 + skew,
    transform.displayWidth - barW - 6 - skew,
  );
  const by = clamp(
    anchor.y - barH * 0.5,
    4 * sy,
    transform.displayHeight - barH - 18 * sy,
  );

  const fillRatio = isRecharging
    ? clamp(1 - cd / cdMax, 0, 1)
    : player.isDashing
      ? 0
      : 1;

  ctx.save();
  ctx.globalAlpha = clamp(hud.dashBarAlpha, 0, 1);

  // 1. Recessed dark cyber groove
  traceSlantedBar(ctx, bx, by, barW, barH, skew);
  ctx.fillStyle = 'rgba(8, 12, 22, 0.76)';
  ctx.fill();

  // Subtle crisp cyber rim
  ctx.strokeStyle =
    fillRatio >= 0.999 ? 'rgba(0, 240, 255, 0.55)' : 'rgba(66, 80, 110, 0.65)';
  ctx.lineWidth = Math.max(0.9, 0.55 * scale);
  ctx.stroke();

  // 2. Crisp glowing cyber-cyan fill inside slanted groove
  if (fillRatio > 0.004) {
    const pad = Math.max(0.75, 0.45 * scale);
    const innerX = bx + pad;
    const innerY = by + pad;
    const innerW = Math.max(1, barW - pad * 2);
    const innerH = Math.max(1.2, barH - pad * 2);
    const innerSkew = Math.max(0, skew - pad * 0.6);
    const fillW = Math.max(innerSkew + 0.5, innerW * fillRatio);

    ctx.save();
    traceSlantedBar(ctx, innerX, innerY, innerW, innerH, innerSkew);
    ctx.clip();

    ctx.shadowColor = PALETTE.NEON_CYAN;
    ctx.shadowBlur = Math.max(3, 3.6 * scale);
    ctx.fillStyle = PALETTE.NEON_CYAN;
    traceSlantedBar(ctx, innerX, innerY, fillW, innerH, innerSkew);
    ctx.fill();

    // Razor specular highlight on top edge of energy bar
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.fillRect(innerX, innerY, fillW, Math.max(0.8, innerH * 0.34));

    // Hot leading recharge tip spark while filling
    if (fillRatio < 0.999) {
      const tipX = innerX + fillW - Math.max(1.5, 1.2 * sx);
      ctx.fillStyle = PALETTE.WHITE;
      ctx.fillRect(tipX, innerY, Math.max(1.5, 1.2 * sx), innerH);
    }
    ctx.restore();
  }

  // 3. Minimalist Pure-White Ready Flash Pulse (expands outward by 2 * scaleX on both ends over ~0.24s)
  if (hud.dashReadyFlashTimer > 0) {
    const p = 1 - hud.dashReadyFlashTimer / DASH_READY_FLASH_SEC; // 0 -> 1
    const easeOut = 1 - Math.pow(1 - p, 3);
    const expandX = easeOut * 2 * sx;
    const expandY = (1 - p) * 0.65 * sy;
    const flashAlpha = Math.pow(1 - p, 1.45);

    ctx.save();
    ctx.globalAlpha = clamp(flashAlpha, 0, 1);

    // Pure-white flash overlay on core bar
    traceSlantedBar(ctx, bx, by, barW, barH, skew);
    ctx.fillStyle = PALETTE.WHITE;
    ctx.fill();

    // Outward expanding pure-white pulse ring/bloom (2 * scaleX on both left & right ends)
    ctx.shadowColor = PALETTE.WHITE;
    ctx.shadowBlur = Math.max(4, 5.5 * scale) * flashAlpha;
    traceSlantedBar(
      ctx,
      bx - expandX,
      by - expandY,
      barW + expandX * 2,
      barH + expandY * 2,
      skew,
    );
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.WHITE;
    ctx.lineWidth = Math.max(1, 0.7 * scale);
    ctx.stroke();

    ctx.restore();
  }

  ctx.restore();
  return true;
}

export function renderOverheadChargeCooldownBar(
  hud: HudOverlayState,
  ctx: CanvasRenderingContext2D,
  player: PlayerSnapshot,
  transform: ViewportTransform,
  time: number,
  dashBarVisible: boolean,
): void {
  if (player.hp <= 0 || player.animState === 'dead' || player.isCharging) return;

  const cd = Math.max(0, player.chargeCooldown ?? 0);
  const cdMax = Math.max(0.05, player.chargeCooldownMax ?? COMBAT.CHARGE_RESET_COOLDOWN);
  // v8.0 Free-Charge: ignore short 0.22s post-release reset cooldown so overhead bar never flickers
  if (cdMax <= 0.3) return;
  const readyFlash = Math.max(
    player.chargeCooldownReadyFlash ?? 0,
    hud.chargeCdReadyFlashTimer / CHARGE_CD_READY_FLASH_SEC,
  );

  const isCooling = cd > 0.01;
  const isFlashing = !isCooling && readyFlash > 0.01;
  if (!isCooling && !isFlashing) return;

  const sx = transform.scaleX;
  const sy = transform.scaleY;
  const scale = Math.min(sx, sy);

  // Cleanly stacked BELOW the overhead dash bar when dash bar is visible
  const headOffsetY = dashBarVisible ? 5.6 : 9.4;
  const anchor = transform.worldToScreen(player.x + player.w * 0.5, player.y - headOffsetY);
  const barW = CHARGE_CD_BAR_LOGICAL_W * sx;
  const barH = Math.max(2.3, CHARGE_CD_BAR_LOGICAL_H * sy);
  const skew = Math.min(barH * 0.65, 2.0 * sx);

  const bx = clamp(
    anchor.x - barW * 0.5,
    6 + skew,
    transform.displayWidth - barW - 6 - skew,
  );
  const by = clamp(
    anchor.y - barH * 0.5,
    4 * sy,
    transform.displayHeight - barH - 18 * sy,
  );

  const weapon: WeaponId = isFlashing ? hud.chargeCdReadyWeapon : player.activeWeapon;
  const brightColor = weapon === 'rail_hammer' ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN;
  const dimColor =
    weapon === 'rail_hammer' ? 'rgba(180, 120, 10, 0.82)' : 'rgba(0, 146, 166, 0.82)';
  const fillRatio = isCooling ? clamp(1 - cd / cdMax, 0, 1) : 1;

  ctx.save();
  ctx.globalAlpha = isFlashing ? clamp(readyFlash * 1.15, 0, 1) : 0.88;

  // Dark recessed groove
  traceSlantedBar(ctx, bx, by, barW, barH, skew);
  ctx.fillStyle = 'rgba(6, 10, 18, 0.78)';
  ctx.fill();
  ctx.strokeStyle = isFlashing ? brightColor : 'rgba(66, 80, 110, 0.68)';
  ctx.lineWidth = Math.max(0.8, 0.5 * scale);
  ctx.stroke();

  // Recharging fill (0 -> 100% over 2.5s) or luminous ready flash
  if (fillRatio > 0.005) {
    const pad = Math.max(0.6, 0.4 * scale);
    const innerX = bx + pad;
    const innerY = by + pad;
    const innerW = Math.max(1, barW - pad * 2);
    const innerH = Math.max(1, barH - pad * 2);
    const innerSkew = Math.max(0, skew - pad * 0.6);
    const fillW = Math.max(innerSkew + 0.5, innerW * fillRatio);

    ctx.save();
    traceSlantedBar(ctx, innerX, innerY, innerW, innerH, innerSkew);
    ctx.clip();

    if (isFlashing) {
      const pulse = 0.6 + 0.4 * Math.sin(time * 32);
      ctx.shadowColor = brightColor;
      ctx.shadowBlur = Math.max(4, 5.5 * scale);
      ctx.fillStyle = pulse > 0.65 ? PALETTE.WHITE : brightColor;
      traceSlantedBar(ctx, innerX, innerY, innerW, innerH, innerSkew);
      ctx.fill();
    } else {
      ctx.fillStyle = dimColor;
      traceSlantedBar(ctx, innerX, innerY, fillW, innerH, innerSkew);
      ctx.fill();

      const tipW = Math.max(1.2, 1.0 * sx);
      ctx.fillStyle = brightColor;
      ctx.fillRect(innerX + fillW - tipW, innerY, tipW, innerH);
    }
    ctx.restore();
  }

  if (isFlashing) {
    const expand = (1 - clamp(readyFlash, 0, 1)) * 2.4 * sx;
    ctx.save();
    ctx.globalAlpha = clamp(readyFlash * 0.75, 0, 1);
    ctx.shadowColor = brightColor;
    ctx.shadowBlur = Math.max(4, 5 * scale);
    traceSlantedBar(ctx, bx - expand, by - 0.6 * sy, barW + expand * 2, barH + 1.2 * sy, skew);
    ctx.strokeStyle = brightColor;
    ctx.lineWidth = Math.max(1, 0.75 * scale);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

export function renderDiegeticChargeGauge(
  hud: HudOverlayState,
  ctx: CanvasRenderingContext2D,
  player: PlayerSnapshot,
  transform: ViewportTransform,
  time: number,
  stepDt: number,
  dashBarVisible: boolean,
): void {
  const active =
    Boolean(player.isCharging) &&
    player.hp > 0 &&
    player.animState !== 'dead';

  if (!active) {
    hud.prevChargeFull = false;
    hud.chargeFullFlashTimer = 0;
    return;
  }

  const isFull = Boolean(player.chargeFull);
  if (isFull && !hud.prevChargeFull) {
    hud.chargeFullFlashTimer = CHARGE_FULL_FLASH_SEC;
  }
  hud.prevChargeFull = isFull;
  if (hud.chargeFullFlashTimer > 0) {
    hud.chargeFullFlashTimer = Math.max(0, hud.chargeFullFlashTimer - stepDt);
  }

  const sx = transform.scaleX;
  const sy = transform.scaleY;
  const scale = Math.min(sx, sy);

  const weapon: WeaponId = player.chargeWeapon ?? player.activeWeapon;
  const chargeLevel: ChargeEvolutionLevel = player.chargeLevel ?? 1;
  const baseColor =
    chargeLevel === 3
      ? PALETTE.SPIRE_CRIMSON
      : chargeLevel === 2
        ? PALETTE.CHARGE_ECHO_VIOLET
        : weapon === 'rail_hammer'
          ? PALETTE.NEON_AMBER
          : PALETTE.NEON_CYAN;
  const ratio = isFull ? 1 : clamp(player.chargeRatio ?? 0, 0, 1);

  // Coordinate cleanly with the overhead dash bar so they never overlap
  const headOffsetY = dashBarVisible ? 16.5 : 10;
  const anchor = transform.worldToScreen(
    player.x + player.w * 0.5,
    player.y - headOffsetY,
  );

  const barW = CHARGE_BAR_LOGICAL_W * sx;
  const barH = Math.max(3.2, CHARGE_BAR_LOGICAL_H * sy);
  const skew = Math.min(barH * 0.65, 2.5 * sx);

  const bx = clamp(
    anchor.x - barW * 0.5,
    8 + skew,
    transform.displayWidth - barW - 8 - skew,
  );
  const by = clamp(
    anchor.y - barH * 0.5,
    4 * sy,
    transform.displayHeight - barH - 20 * sy,
  );

  const fullPulse = 0.5 + 0.5 * Math.sin(time * 28);
  const goldWhite = fullPulse > 0.45 ? PALETTE.WHITE : '#FFE066';

  ctx.save();

  // 1. Recessed dark cyber track
  traceSlantedBar(ctx, bx, by, barW, barH, skew);
  ctx.fillStyle = 'rgba(6, 10, 18, 0.86)';
  ctx.fill();

  // Rim stroke
  ctx.strokeStyle = isFull
    ? goldWhite
    : weapon === 'rail_hammer'
      ? 'rgba(255, 174, 0, 0.68)'
      : 'rgba(0, 240, 255, 0.68)';
  ctx.lineWidth = Math.max(0.95, 0.6 * scale);
  ctx.stroke();

  // 2. Razor-sharp charge energy fill
  if (ratio > 0.004) {
    const pad = Math.max(0.75, 0.45 * scale);
    const innerX = bx + pad;
    const innerY = by + pad;
    const innerW = Math.max(1, barW - pad * 2);
    const innerH = Math.max(1.4, barH - pad * 2);
    const innerSkew = Math.max(0, skew - pad * 0.6);
    const fillW = Math.max(innerSkew + 0.5, innerW * ratio);

    ctx.save();
    traceSlantedBar(ctx, innerX, innerY, innerW, innerH, innerSkew);
    ctx.clip();

    if (isFull) {
      const grad = ctx.createLinearGradient(innerX, innerY, innerX + innerW, innerY);
      grad.addColorStop(0, '#FFE066');
      grad.addColorStop(0.5, PALETTE.WHITE);
      grad.addColorStop(1, '#FFE066');
      ctx.shadowColor = '#FFE066';
      ctx.shadowBlur = Math.max(4, 5 * scale);
      ctx.fillStyle = grad;
      traceSlantedBar(ctx, innerX, innerY, innerW, innerH, innerSkew);
      ctx.fill();
    } else {
      ctx.shadowColor = baseColor;
      ctx.shadowBlur = Math.max(3, 4 * scale);
      ctx.fillStyle = baseColor;
      traceSlantedBar(ctx, innerX, innerY, fillW, innerH, innerSkew);
      ctx.fill();

      // Top specular sheen
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.fillRect(innerX, innerY, fillW, Math.max(0.8, innerH * 0.34));

      // Hot leading charge spark tip
      const tipW = Math.max(1.6, 1.4 * sx);
      ctx.fillStyle = PALETTE.WHITE;
      ctx.fillRect(innerX + fillW - tipW, innerY, tipW, innerH);
    }

    ctx.restore();
  }

  // Subtle 50% midpoint notch while charging
  if (!isFull) {
    const midX = bx + barW * 0.5;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(midX - 0.5, by + 0.5, Math.max(0.8, 0.7 * sx), barH - 1);
  }

  // 3. Full-charge white-gold lock-on corner ticks & center pip
  if (isFull) {
    const breath = (1 - fullPulse) * 1.1 * scale;
    const mX = 2.6 * sx + breath;
    const mY = 2.0 * sy + breath * 0.6;
    const tickW = Math.max(3.2, 3.4 * sx);
    const tickH = Math.max(2.2, 2.2 * sy);

    const left = bx - mX;
    const right = bx + barW + mX;
    const top = by - mY;
    const bottom = by + barH + mY;

    ctx.save();
    ctx.strokeStyle = goldWhite;
    ctx.lineWidth = Math.max(1.1, 0.85 * scale);
    ctx.shadowColor = '#FFD447';
    ctx.shadowBlur = Math.max(4, 5 * scale);

    ctx.beginPath();
    // Top-left lock tick
    ctx.moveTo(left, top + tickH);
    ctx.lineTo(left, top);
    ctx.lineTo(left + tickW, top);
    // Top-right lock tick
    ctx.moveTo(right - tickW, top);
    ctx.lineTo(right, top);
    ctx.lineTo(right, top + tickH);
    // Bottom-left lock tick
    ctx.moveTo(left, bottom - tickH);
    ctx.lineTo(left, bottom);
    ctx.lineTo(left + tickW, bottom);
    // Bottom-right lock tick
    ctx.moveTo(right - tickW, bottom);
    ctx.lineTo(right, bottom);
    ctx.lineTo(right, bottom - tickH);
    ctx.stroke();

    // Tiny bright diamond lock-on glint centered above bar + crisp "满蓄释放" callout
    const cx = bx + barW * 0.5;
    const cy = top - 1.2 * sy;
    const dr = Math.max(1.6, 1.5 * scale);
    ctx.fillStyle = PALETTE.WHITE;
    ctx.beginPath();
    ctx.moveTo(cx, cy - dr);
    ctx.lineTo(cx + dr, cy);
    ctx.lineTo(cx, cy + dr);
    ctx.lineTo(cx - dr, cy);
    ctx.closePath();
    ctx.fill();

    const tagFontPx = clamp(Math.round(5.8 * scale), 9, 14);
    ctx.font = `800 ${tagFontPx}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineWidth = Math.max(2, tagFontPx * 0.22);
    ctx.strokeStyle = 'rgba(5, 7, 12, 0.92)';
    const tagY = Math.max(tagFontPx + 2, cy - dr - 1.8 * sy);
    const releaseLabel =
      chargeLevel === 3
        ? '满月奥义!'
        : chargeLevel === 2
          ? '残月满蓄'
          : '满蓄释放';
    ctx.strokeText(releaseLabel, cx, tagY);
    ctx.fillStyle =
      chargeLevel === 3
        ? fullPulse > 0.5
          ? PALETTE.WHITE
          : PALETTE.NEON_CYAN
        : chargeLevel === 2
          ? '#E9D5FF'
          : goldWhite;
    ctx.fillText(releaseLabel, cx, tagY);
    ctx.restore();
  }

  // 4. Initial white-gold flare ring the moment charge hits 100%
  if (hud.chargeFullFlashTimer > 0) {
    const p = 1 - hud.chargeFullFlashTimer / CHARGE_FULL_FLASH_SEC;
    const easeOut = 1 - Math.pow(1 - p, 3);
    const expandX = easeOut * 3.4 * sx;
    const expandY = easeOut * 1.4 * sy;
    const flashAlpha = Math.pow(1 - p, 1.4);

    ctx.save();
    ctx.globalAlpha = clamp(flashAlpha, 0, 1);
    ctx.shadowColor = '#FFE066';
    ctx.shadowBlur = Math.max(5, 6 * scale) * flashAlpha;
    traceSlantedBar(
      ctx,
      bx - expandX,
      by - expandY,
      barW + expandX * 2,
      barH + expandY * 2,
      skew,
    );
    ctx.strokeStyle = PALETTE.WHITE;
    ctx.lineWidth = Math.max(1.2, 0.9 * scale);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

export function renderWorldInteractionCapsule(
  hud: HudOverlayState,
  ctx: CanvasRenderingContext2D,
  nearestInteractable: InteractableEntity | null,
  transform: ViewportTransform,
  time: number,
  activeDevice: InputDeviceKind,
  controls?: ControlSettingsController,
): void {
  let worldX = 0;
  let worldY = 0;
  let promptKey = 'E';
  let label = '';
  let cost: number | undefined;
  let accent: string = PALETTE.NEON_CYAN;
  let glowAccent: string | undefined;

  const usableItem =
    nearestInteractable !== null &&
    (!nearestInteractable.used ||
      nearestInteractable.type === 'terminal' ||
      nearestInteractable.type === 'portal' ||
      nearestInteractable.type === 'shop_item' ||
      nearestInteractable.type === 'weapon_anvil' ||
      nearestInteractable.type === 'stage_portal')
      ? nearestInteractable
      : null;

  if (usableItem) {
    worldX = usableItem.x + usableItem.w * 0.5;
    worldY = usableItem.y - (usableItem.type === 'altar' ? 22 : 10);
    promptKey = (usableItem.promptKey || 'E').toUpperCase();
    label = usableItem.label;
    cost = usableItem.cost;
    accent = getInteractableAccent(usableItem);
    if (usableItem.type === 'chest' && usableItem.chestTier) {
      const tierDef = CHEST_TIER_DEFS[usableItem.chestTier];
      if (tierDef) {
        accent = tierDef.accentColor;
        glowAccent = tierDef.glowColor;
        const roman =
          tierDef.level === 1
            ? 'Ⅰ'
            : tierDef.level === 2
              ? 'Ⅱ'
              : tierDef.level === 3
                ? 'Ⅲ'
                : 'Ⅳ';
        label = usableItem.label.includes(tierDef.name)
          ? usableItem.label
          : `${roman}级 · ${tierDef.name}`;
      }
    }
  } else if (hud.worldPromptOverride && hud.worldPromptOverride.visible) {
    worldX = hud.worldPromptOverride.worldX;
    worldY = hud.worldPromptOverride.worldY;
    promptKey = (hud.worldPromptOverride.key || 'E').toUpperCase();
    label = hud.worldPromptOverride.label;
    cost = hud.worldPromptOverride.cost;
    accent = hud.worldPromptOverride.accentColor ?? PALETTE.NEON_CYAN;
  } else {
    return;
  }

  // Dynamically adapt prompt key badge & hint text to active device & custom keybindings
  if (activeDevice === 'touch') {
    promptKey = '交互';
    if (!label.includes('点按交互')) {
      label = `点按交互 · ${label}`;
    }
  } else if (controls) {
    promptKey = controls.getActionDisplayLabel('interact', activeDevice);
  } else if (activeDevice === 'gamepad') {
    promptKey = 'B';
  }

  const sx = transform.scaleX;
  const sy = transform.scaleY;
  const scale = Math.min(sx, sy);

  const anchor = transform.worldToScreen(worldX, worldY);
  const bobOffset = Math.sin(time * 4.5) * 2.1 * sy;

  const fontSize = clamp(Math.round(7.4 * scale), 11, 20);
  const keyFontSize = Math.max(10, fontSize - 1);
  const keyText = `[${promptKey}]`;
  const hasCost = cost !== undefined && cost > 0;
  const costText = hasCost ? `◆ ${Math.round(cost!)}` : '';

  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  // Measure components
  ctx.font = `800 ${keyFontSize}px ${FONT_STACK}`;
  const keyTextW = ctx.measureText(keyText).width;
  const keyPadX = Math.max(5, Math.round(fontSize * 0.36));
  const keyBadgeW = Math.ceil(keyTextW + keyPadX * 2);
  const keyBadgeH = Math.ceil(fontSize * 1.38);

  ctx.font = `600 ${fontSize}px ${FONT_STACK}`;
  const labelW = Math.ceil(ctx.measureText(label).width);

  let costW = 0;
  const costGap = Math.max(7, Math.round(fontSize * 0.55));
  if (hasCost) {
    ctx.font = `700 ${Math.max(10, fontSize - 1)}px ${FONT_STACK}`;
    costW = Math.ceil(ctx.measureText(costText).width);
  }

  const padLeft = Math.max(6, Math.round(fontSize * 0.42));
  const padRight = Math.max(9, Math.round(fontSize * 0.65));
  const keyLabelGap = Math.max(6, Math.round(fontSize * 0.46));
  const capH = Math.ceil(keyBadgeH + Math.max(6, Math.round(fontSize * 0.48)));
  const capW =
    padLeft +
    keyBadgeW +
    keyLabelGap +
    labelW +
    (hasCost ? costGap * 2 + 1 + costW : 0) +
    padRight;

  const radius = Math.min(capH * 0.5, Math.max(6, fontSize * 0.55));
  const pointerH = Math.max(4, Math.round(3.5 * sy));

  // Clamp capsule neatly inside [8, displayWidth - 8] so it never clips offscreen
  const capX = clamp(
    anchor.x - capW * 0.5,
    8,
    Math.max(8, transform.displayWidth - capW - 8),
  );
  const capY = clamp(
    anchor.y + bobOffset - capH - pointerH,
    8,
    Math.max(8, transform.displayHeight - capH - pointerH - 18 * sy),
  );

  const pulse = 0.72 + 0.28 * Math.sin(time * 5.2);

  // 1. Sleek dark semi-transparent rounded capsule + 1px glowing border
  ctx.save();
  ctx.shadowColor = glowAccent ?? accent;
  ctx.shadowBlur = Math.max(5, (glowAccent ? 7.2 : 5.5) * scale) * pulse;
  traceRoundedRect(ctx, capX, capY, capW, capH, radius);
  ctx.fillStyle = 'rgba(10, 14, 24, 0.86)';
  ctx.fill();
  ctx.lineWidth = glowAccent ? Math.max(1.2, 0.85 * scale) : 1;
  ctx.strokeStyle = accent;
  ctx.stroke();
  ctx.restore();

  // Subtle inner top highlight line
  ctx.save();
  traceRoundedRect(ctx, capX + 1, capY + 1, capW - 2, capH - 2, Math.max(2, radius - 1));
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.fillRect(capX, capY, capW, capH * 0.42);
  ctx.restore();

  // Small downward pointer caret aligned toward unclamped world anchor
  const tipX = clamp(anchor.x, capX + radius + 4, capX + capW - radius - 4);
  const baseHalf = Math.max(3.5, 3 * scale);
  ctx.beginPath();
  ctx.moveTo(tipX - baseHalf, capY + capH - 0.5);
  ctx.lineTo(tipX + baseHalf, capY + capH - 0.5);
  ctx.lineTo(tipX, capY + capH + pointerH);
  ctx.closePath();
  ctx.fillStyle = 'rgba(10, 14, 24, 0.9)';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(tipX - baseHalf, capY + capH);
  ctx.lineTo(tipX, capY + capH + pointerH);
  ctx.lineTo(tipX + baseHalf, capY + capH);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1;
  ctx.stroke();

  // 2. Distinct bright keycap badge [E]
  const centerY = capY + capH * 0.5;
  const keyX = capX + padLeft;
  const keyY = centerY - keyBadgeH * 0.5;

  ctx.save();
  ctx.shadowColor = accent;
  ctx.shadowBlur = Math.max(4, 4 * scale);
  traceRoundedRect(ctx, keyX, keyY, keyBadgeW, keyBadgeH, Math.max(3, radius * 0.48));
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.restore();

  // Subtle top sheen on keycap
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillRect(keyX + 2, keyY + 1, Math.max(2, keyBadgeW - 4), 1.5);

  ctx.font = `800 ${keyFontSize}px ${FONT_STACK}`;
  ctx.fillStyle = PALETTE.BLACK;
  ctx.textAlign = 'center';
  ctx.fillText(keyText, keyX + keyBadgeW * 0.5, centerY + 0.5);

  // 3. Razor-sharp Chinese interactable label
  const labelX = keyX + keyBadgeW + keyLabelGap;
  ctx.font = `600 ${fontSize}px ${FONT_STACK}`;
  ctx.fillStyle = PALETTE.TEXT_LIGHT;
  ctx.textAlign = 'left';
  ctx.fillText(label, labelX, centerY + 0.5);

  // 4. Optional shard cost tag
  if (hasCost) {
    const divX = labelX + labelW + costGap;
    ctx.fillStyle = 'rgba(255, 174, 0, 0.42)';
    ctx.fillRect(divX, capY + 4, 1, capH - 8);

    ctx.font = `700 ${Math.max(10, fontSize - 1)}px ${FONT_STACK}`;
    ctx.fillStyle = PALETTE.NEON_AMBER;
    ctx.fillText(costText, divX + 1 + costGap, centerY + 0.5);
  }

  ctx.restore();
}

export function renderFloatingTexts(
  hud: HudOverlayState,
  ctx: CanvasRenderingContext2D,
  transform: ViewportTransform,
): void {
  const scale = Math.min(transform.scaleX, transform.scaleY);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  for (let i = 0; i < hud.floatingTexts.length; i += 1) {
    const t = hud.floatingTexts[i];
    if (!t.active) continue;

    const screen = transform.worldToScreen(t.x, t.y);
    if (
      screen.x < -120 ||
      screen.x > transform.displayWidth + 120 ||
      screen.y < -80 ||
      screen.y > transform.displayHeight + 80
    ) {
      continue;
    }

    const age = t.maxLife - t.life;
    const lifeRatio = clamp(t.life / Math.max(0.001, t.maxLife), 0, 1);

    // Quick punchy pop-in scale: 0.72 -> popScale -> 1.0
    let animScale = 1;
    if (age < 0.045) {
      const p = age / 0.045;
      animScale = 0.72 + (t.popScale - 0.72) * p;
    } else if (age < 0.145) {
      const p = (age - 0.045) / 0.1;
      const ease = 1 - Math.pow(1 - p, 2);
      animScale = t.popScale + (1 - t.popScale) * ease;
    }

    // Clean ease-out fade during final 35% of lifetime
    const alpha = lifeRatio < 0.35 ? clamp(lifeRatio / 0.35, 0, 1) : 1;
    const fontPx = clamp(Math.round(t.baseFontPx * scale), 9, 42);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(screen.x, screen.y);
    if (Math.abs(animScale - 1) > 0.005) {
      ctx.scale(animScale, animScale);
    }

    ctx.font = `${t.bold ? '800' : '600'} ${fontPx}px ${FONT_STACK}`;

    // Crisp dark outline stroke for maximum legibility over bright VFX
    ctx.strokeStyle = 'rgba(5, 7, 12, 0.94)';
    ctx.lineWidth = Math.max(2.4, fontPx * 0.22);
    ctx.strokeText(t.text, 0, 0);

    // Optional subtle neon glow for crits, backstabs, shield breaks, & bullet deflects
    if (t.glowColor) {
      ctx.shadowColor = t.glowColor;
      ctx.shadowBlur = Math.max(4, fontPx * 0.45);
    }

    ctx.fillStyle = t.color;
    ctx.fillText(t.text, 0, 0);
    ctx.restore();
  }

  ctx.restore();
}
