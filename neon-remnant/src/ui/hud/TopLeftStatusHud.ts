import {
  BIOME_DEFS,
  COMBAT,
  OVERCLOCK_HEAT_DEFS,
  PALETTE,
  PHASE_BARRIER_CONFIG,
  computeSoftCappedDamageMult,
} from '../../core/Config';
import type {
  ActNumber,
  BiomeId,
  ChargeEvolutionLevel,
  ControlSettingsController,
  HighDpiBuildReader,
  InputDeviceKind,
  OverclockHeatLevel,
  PlayerSnapshot,
  RelicDef,
  ViewportTransform,
} from '../../types/game';
import {
  CHARGE_CD_READY_FLASH_SEC,
  FONT_STACK,
  clamp,
  drawCyberBox,
  drawShardIcon,
  drawWeaponIcon,
  getActRoman,
  traceRoundedRect,
  type HudOverlayState,
} from './HudDrawUtils';
import {
  renderChargeEvolutionBadge,
  renderCheatAndFoldedBuildStrip,
  renderDeflectCapacitorStrip,
  renderNanoFlaskIndicator,
  renderPhaseBarrierMicroBadge,
} from './TopLeftWidgetsHud';

export {
  renderChargeEvolutionBadge,
  renderDeflectCapacitorStrip,
  renderNanoFlaskIndicator,
  renderPhaseBarrierMicroBadge,
} from './TopLeftWidgetsHud';

export function renderTopLeftCluster(
  hud: HudOverlayState,
  ctx: CanvasRenderingContext2D,
  player: PlayerSnapshot,
  build: HighDpiBuildReader,
  time: number,
  transform: ViewportTransform,
  activeDevice: InputDeviceKind,
  controls: ControlSettingsController | undefined,
  act: ActNumber,
  biome: BiomeId,
  heatLevel: OverclockHeatLevel,
): void {
  const sx = transform.scaleX;
  const sy = transform.scaleY;
  const scale = Math.min(sx, sy);

  const hpMax = Math.max(1, player.maxHp);
  const hpCur = clamp(player.hp, 0, hpMax);
  const hpRatio = hpCur / hpMax;
  const lagRatio = clamp(hud.playerLagHp, hpCur, hpMax) / hpMax;
  const lowHp = hpRatio < COMBAT.LOW_HP_THRESHOLD;
  const mods = build.getComputedModifiers(hpRatio, player.shards);
  const biomeDef = BIOME_DEFS[biome];

  // ---- 1. Vitality, 3-Slot Nano-Flask & Shards Panel (logical x:8..210, y:8..38) ----
  const panelX = 8;
  const panelY = 8;
  const panelW = 202;
  const panelH = 30;
  const hpFullFlash = clamp(hud.hpFullFlashTimer / 0.55, 0, 1);

  drawCyberBox(
    ctx,
    transform,
    panelX,
    panelY,
    panelW,
    panelH,
    'rgba(11, 14, 23, 0.86)',
    hpFullFlash > 0.12
      ? PALETTE.FLASK_EMERALD
      : lowHp && Math.sin(time * 12) > 0
        ? PALETTE.NEON_MAGENTA
        : PALETTE.STEEL_MID,
  );

  // Left neon accent strip (tinted by current Act biome or full-HP emerald flash)
  const pTop = transform.logicalToScreen(panelX, panelY);
  ctx.fillStyle =
    hpFullFlash > 0.15
      ? PALETTE.FLASK_EMERALD
      : lowHp
        ? PALETTE.NEON_MAGENTA
        : biomeDef.accentColor;
  ctx.fillRect(pTop.x, pTop.y, Math.max(2, 2 * sx), panelH * sy);

  // HP Bar (logical x:14, y:12, w:64, h:9)
  const barX = panelX + 6;
  const barY = panelY + 4;
  const barW = 64;
  const hpH = 9;
  const hpPos = transform.logicalToScreen(barX, barY);
  const hpWpx = barW * sx;
  const hpHpx = hpH * sy;

  ctx.fillStyle = PALETTE.BG_DEEP;
  ctx.fillRect(hpPos.x, hpPos.y, hpWpx, hpHpx);

  if (lagRatio > hpRatio) {
    const lagW = hpWpx * lagRatio;
    ctx.fillStyle = PALETTE.NEON_AMBER;
    ctx.fillRect(hpPos.x, hpPos.y, lagW, hpHpx);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fillRect(hpPos.x, hpPos.y, lagW, Math.max(1.5, 2 * sy));
  }

  const hpFillW = hpWpx * hpRatio;
  if (hpFillW > 0.5) {
    ctx.fillStyle = PALETTE.NEON_MAGENTA;
    ctx.fillRect(hpPos.x, hpPos.y, hpFillW, hpHpx);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.fillRect(hpPos.x, hpPos.y, hpFillW, Math.max(1.5, 2 * sy));
  }

  // Gentle emerald-white pulse over HP bar when player presses flask at full HP
  if (hpFullFlash > 0.02) {
    const flashPulse = hpFullFlash * (0.65 + 0.35 * Math.sin(time * 28));
    ctx.save();
    ctx.shadowColor = PALETTE.FLASK_EMERALD;
    ctx.shadowBlur = Math.max(3, 5 * scale) * flashPulse;
    ctx.fillStyle = `rgba(16, 245, 138, ${(0.38 * flashPulse).toFixed(2)})`;
    ctx.fillRect(hpPos.x, hpPos.y, hpWpx, hpHpx);
    ctx.shadowBlur = 0;
    ctx.fillStyle = `rgba(255, 255, 255, ${(0.48 * flashPulse).toFixed(2)})`;
    ctx.fillRect(hpPos.x, hpPos.y, hpWpx, Math.max(1.5, 2 * sy));
    ctx.restore();
  }

  ctx.strokeStyle =
    hpFullFlash > 0.1
      ? PALETTE.FLASK_EMERALD
      : lowHp
        ? PALETTE.NEON_MAGENTA
        : PALETTE.STEEL_LIGHT;
  ctx.lineWidth = Math.max(1, 0.6 * scale);
  ctx.strokeRect(hpPos.x + 0.5, hpPos.y + 0.5, hpWpx - 1, hpHpx - 1);

  // HP numeric text (logical x:80..110)
  const hpTextPos = transform.logicalToScreen(barX + barW + 2.5, barY + hpH * 0.5);
  ctx.font = `700 ${Math.max(8, 7.1 * scale)}px ${FONT_STACK}`;
  ctx.fillStyle = hpFullFlash > 0.15 ? '#B8FFE0' : PALETTE.TEXT_LIGHT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    `${Math.ceil(hpCur)}/${Math.round(hpMax)}`,
    hpTextPos.x,
    hpTextPos.y + 0.5,
    29.5 * sx,
  );

  // v8.0 Refined 3-Slot Nano-Flask Indicator right next to HP bar (logical x:112..166, y:10..23)
  renderNanoFlaskIndicator(
  hud,
    ctx,
    transform,
    player,
    hpRatio,
    time,
    activeDevice,
    controls,
    panelX + 104,
    panelY + 2,
    54,
    13,
  );

  // Shield Bar (logical x:14, y:26, w:104 or 54 when Phase Barrier micro-badge is active, h:5)
  const hasPhaseBarrier = mods.dashShieldGain > 0;
  const shY = barY + hpH + 5;
  const shH = 5;
  const shBarW = hasPhaseBarrier ? 54 : 104;
  const shWpx = shBarW * sx;
  const shMax = Math.max(1, player.maxShield);
  const shCur = clamp(player.shield, 0, shMax);
  const shRatio = shCur / shMax;
  const shPos = transform.logicalToScreen(barX, shY);
  const shHpx = shH * sy;

  ctx.fillStyle = PALETTE.BG_DEEP;
  ctx.fillRect(shPos.x, shPos.y, shWpx, shHpx);
  const shFillW = shWpx * shRatio;
  if (shFillW > 0.5) {
    ctx.fillStyle = PALETTE.NEON_CYAN;
    ctx.fillRect(shPos.x, shPos.y, shFillW, shHpx);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.fillRect(shPos.x, shPos.y, shFillW, Math.max(1, 1.2 * sy));
  }
  ctx.strokeStyle = PALETTE.STEEL_MID;
  ctx.lineWidth = Math.max(1, 0.55 * scale);
  ctx.strokeRect(shPos.x + 0.5, shPos.y + 0.5, shWpx - 1, shHpx - 1);

  const shTextPos = transform.logicalToScreen(barX + shBarW + 3, shY + shH * 0.5);
  ctx.font = `600 ${Math.max(7, 6.2 * scale)}px ${FONT_STACK}`;
  ctx.fillStyle = PALETTE.NEON_CYAN;
  ctx.fillText(
    `SH ${Math.floor(shCur)}`,
    shTextPos.x,
    shTextPos.y + 0.5,
    (hasPhaseBarrier ? 23 : 40) * sx,
  );

  // v6.0 Phase Barrier Cooldown & Room-Proc Micro-Badge right beside the Shield Bar
  if (hasPhaseBarrier) {
    const pbMaxProcs = Math.max(
      1,
      Math.round(player.phaseBarrierMaxProcs ?? PHASE_BARRIER_CONFIG.MAX_PROCS_PER_ROOM),
    );
    const pbProcsLeft = clamp(
      Math.round(player.phaseBarrierProcsLeft ?? pbMaxProcs),
      0,
      pbMaxProcs,
    );
    const pbCd = Math.max(0, player.phaseBarrierCooldown ?? 0);
    const pbCdMax = Math.max(
      0.1,
      player.phaseBarrierCooldownMax ?? PHASE_BARRIER_CONFIG.COOLDOWN_SEC,
    );
    const pbCooling = pbCd > 0.02;
    if (hud.prevPhaseBarrierCooling && !pbCooling && pbProcsLeft > 0) {
      hud.phaseBarrierFlashTimer = Math.max(hud.phaseBarrierFlashTimer, 0.48);
    }
    hud.prevPhaseBarrierCooling = pbCooling;

    renderPhaseBarrierMicroBadge(
  hud,
      ctx,
      transform,
      barX + shBarW + 28,
      shY - 2.4,
      69,
      9.8,
      pbProcsLeft,
      pbMaxProcs,
      pbCd,
      pbCdMax,
      time,
    );
  } else {
    hud.prevPhaseBarrierCooling = false;
  }

  // Shards Counter (logical x:168..207, y:12..34, w:39)
  const shardX = panelX + 160;
  const shardLogicalW = panelW - 163;
  const shardPos = transform.logicalToScreen(shardX, panelY + 4);
  const shardW = shardLogicalW * sx;
  const shardH = (panelH - 8) * sy;

  ctx.fillStyle = 'rgba(255, 174, 0, 0.14)';
  ctx.fillRect(shardPos.x, shardPos.y, shardW, shardH);
  ctx.strokeStyle = 'rgba(255, 174, 0, 0.6)';
  ctx.lineWidth = Math.max(1, 0.6 * scale);
  ctx.strokeRect(shardPos.x + 0.5, shardPos.y + 0.5, shardW - 1, shardH - 1);

  const shardIconPos = transform.logicalToScreen(shardX + 6.5, panelY + panelH * 0.5);
  drawShardIcon(ctx, shardIconPos.x, shardIconPos.y, scale);

  const shardValPos = transform.logicalToScreen(shardX + shardLogicalW - 3, panelY + panelH * 0.5);
  ctx.font = `800 ${Math.max(8.5, 8.2 * scale)}px ${FONT_STACK}`;
  ctx.fillStyle = PALETTE.NEON_AMBER;
  ctx.textAlign = 'right';
  ctx.fillText(
    `${Math.floor(player.shards)}`,
    shardValPos.x,
    shardValPos.y + 0.5,
    (shardLogicalW - 12) * sx,
  );
  ctx.textAlign = 'left';

  // ---- 2. Active Weapon Card + Charge Evolution Badge + Phase Dash Box (logical x:8..210, y:41..64) ----
  const row2Y = 41;
  const weaponW = 104;
  const row2H = 23;
  const weaponDef = build.getWeaponDef(player.activeWeapon);
  const weaponLv = build.getWeaponLevel(player.activeWeapon);
  const effectiveAtk = Math.round(
    weaponDef.baseDamage * computeSoftCappedDamageMult(mods.damageMult - 1),
  );
  const chargeLevel: ChargeEvolutionLevel =
    player.chargeLevel ?? build.getChargeLevel?.() ?? mods.chargeLevel ?? 1;

  drawCyberBox(
    ctx,
    transform,
    panelX,
    row2Y,
    weaponW,
    row2H,
    'rgba(11, 14, 23, 0.86)',
    weaponDef.color,
  );
  const wTop = transform.logicalToScreen(panelX, row2Y);
  const accentW = Math.max(2.5, 3 * sx);
  ctx.fillStyle = weaponDef.color;
  ctx.fillRect(wTop.x, wTop.y, accentW, row2H * sy);

  // Subtle sleek amber cooldown fill/bar inside weapon card during Rail Hammer swing cooldown
  const hammerCd = player.hammerCooldown ?? 0;
  if (player.activeWeapon === 'rail_hammer' && hammerCd > 0.01) {
    const cdRatio = clamp(hammerCd / Math.max(0.01, COMBAT.HAMMER_SWING_COOLDOWN_SEC), 0, 1);
    const innerX = wTop.x + accentW;
    const innerY = wTop.y + Math.max(1, 0.8 * sy);
    const innerFullW = Math.max(1, weaponW * sx - accentW - 1);
    const innerH = Math.max(2, row2H * sy - Math.max(2, 1.6 * sy));
    const fillW = innerFullW * cdRatio;

    ctx.save();
    const cdGrad = ctx.createLinearGradient(innerX, innerY, innerX + fillW, innerY);
    cdGrad.addColorStop(0, 'rgba(255, 174, 0, 0.22)');
    cdGrad.addColorStop(1, 'rgba(255, 174, 0, 0.07)');
    ctx.fillStyle = cdGrad;
    ctx.fillRect(innerX, innerY, fillW, innerH);
    ctx.restore();
  }

  // Legacy charge cooldown bar (suppressed under v8.0 0.22s free-charge reset)
  const chargeCd = Math.max(0, player.chargeCooldown ?? 0);
  const chargeCdMax = Math.max(0.05, player.chargeCooldownMax ?? COMBAT.CHARGE_RESET_COOLDOWN);
  const showLegacyChargeCd = chargeCd > 0.01 && chargeCdMax > 0.3;
  const chargeReadyFlash = Math.max(
    player.chargeCooldownReadyFlash ?? 0,
    hud.chargeCdReadyFlashTimer / CHARGE_CD_READY_FLASH_SEC,
  );
  if (showLegacyChargeCd || chargeReadyFlash > 0.01) {
    const innerX = wTop.x + accentW;
    const innerFullW = Math.max(1, weaponW * sx - accentW - 1);
    const railH = Math.max(2.2, 2.4 * sy);
    const railY = wTop.y + row2H * sy - railH - Math.max(0.6, 0.5 * sy);
    const progress = showLegacyChargeCd ? clamp(1 - chargeCd / chargeCdMax, 0, 1) : 1;
    const isHammer = player.activeWeapon === 'rail_hammer';
    const readyColor = isHammer ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN;
    const dimColor = isHammer ? 'rgba(180, 120, 10, 0.82)' : 'rgba(0, 146, 166, 0.82)';

    ctx.save();
    ctx.fillStyle = 'rgba(5, 7, 12, 0.72)';
    ctx.fillRect(innerX, railY, innerFullW, railH);

    if (showLegacyChargeCd) {
      const fillW = innerFullW * progress;
      ctx.fillStyle = dimColor;
      ctx.fillRect(innerX, railY, fillW, railH);
      const tipW = Math.max(1.5, 1.4 * sx);
      ctx.fillStyle = readyColor;
      ctx.fillRect(Math.max(innerX, innerX + fillW - tipW), railY, tipW, railH);
    } else {
      const alpha = clamp(chargeReadyFlash, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.shadowColor = readyColor;
      ctx.shadowBlur = Math.max(4, 5 * scale);
      ctx.fillStyle = alpha > 0.55 ? PALETTE.WHITE : readyColor;
      ctx.fillRect(innerX, railY, innerFullW, railH);
      ctx.strokeStyle = readyColor;
      ctx.lineWidth = Math.max(1.2, 0.9 * scale);
      ctx.strokeRect(wTop.x + 0.5, wTop.y + 0.5, weaponW * sx - 1, row2H * sy - 1);
    }
    ctx.restore();
  }

  // Weapon Icon
  const wIconPos = transform.logicalToScreen(panelX + 6, row2Y + 4.5);
  drawWeaponIcon(
    ctx,
    wIconPos.x,
    wIconPos.y,
    14 * sx,
    14 * sy,
    player.activeWeapon,
    weaponDef.color,
    scale,
  );

  // Weapon Name & Lv/ATK + Forged Mod count
  const activeWeaponMods = build.getActiveWeaponMods?.() ?? [];
  const weaponModCount = activeWeaponMods.filter((m) => m.weaponId === player.activeWeapon).length;
  const wNamePos = transform.logicalToScreen(panelX + 23, row2Y + 6.8);
  ctx.font = `700 ${Math.max(8, 7.2 * scale)}px ${FONT_STACK}`;
  ctx.fillStyle = PALETTE.TEXT_LIGHT;
  ctx.textAlign = 'left';
  const modSuffix = weaponModCount > 0 ? ` ⚒${weaponModCount}` : '';
  ctx.fillText(`${weaponDef.shortName}${modSuffix}`, wNamePos.x, wNamePos.y, 55 * sx);

  const wStatPos = transform.logicalToScreen(panelX + 23, row2Y + 15.6);
  ctx.font = `700 ${Math.max(7, 6.2 * scale)}px ${FONT_STACK}`;
  if (showLegacyChargeCd) {
    ctx.fillStyle = PALETTE.TEXT_DIM;
    ctx.fillText(`Lv.${weaponLv} CD ${chargeCd.toFixed(1)}s`, wStatPos.x, wStatPos.y, 60 * sx);
  } else {
    ctx.fillStyle = weaponDef.color;
    ctx.fillText(`Lv.${weaponLv} ATK ${effectiveAtk}`, wStatPos.x, wStatPos.y, 60 * sx);
  }

  // Dynamic swap hint pill + v1.1 asymmetric (1.2s / 2.5s) weapon swap cooldown overlay & top progress strip
  const swapCd = Math.max(0, player.weaponSwapCooldown ?? 0);
  const swapCdMax = Math.max(
    0.05,
    player.weaponSwapCooldownMax ?? COMBAT.WEAPON_SWAP_COOLDOWN_SEC,
  );
  const swapOnCd = swapCd > 0.01;
  const swapReadyRatio = swapOnCd ? clamp(1 - swapCd / swapCdMax, 0, 1) : 1;

  if (swapOnCd) {
    const stripX = wTop.x + accentW;
    const stripFullW = Math.max(1, weaponW * sx - accentW - 1);
    const stripH = Math.max(1.8, 1.8 * sy);
    ctx.fillStyle = 'rgba(5, 7, 12, 0.72)';
    ctx.fillRect(stripX, wTop.y + 0.5, stripFullW, stripH);
    ctx.fillStyle = weaponDef.color;
    ctx.fillRect(stripX, wTop.y + 0.5, stripFullW * swapReadyRatio, stripH);
  }

  const swapBadgeText = controls
    ? controls.getActionDisplayLabel('swap_weapon', activeDevice)
    : activeDevice === 'gamepad'
      ? 'Y'
      : activeDevice === 'touch'
        ? '切'
        : 'Q';
  const swapFontPx = Math.max(7, 6.2 * scale);
  ctx.font = `700 ${swapFontPx}px ${FONT_STACK}`;
  const swapDisplayText = swapOnCd ? swapCd.toFixed(1) : swapBadgeText;
  const swapTextLogicalW = ctx.measureText(swapDisplayText).width / Math.max(0.01, sx);
  const qLogicalW = clamp(swapTextLogicalW + 6, 15, 24);
  const qX = panelX + weaponW - qLogicalW - 3;
  const qPos = transform.logicalToScreen(qX, row2Y + 4.5);
  const qW = qLogicalW * sx;
  const qH = 11.2 * sy;
  traceRoundedRect(ctx, qPos.x, qPos.y, qW, qH, Math.max(2, 2 * scale));
  ctx.fillStyle = swapOnCd ? 'rgba(5, 7, 12, 0.92)' : PALETTE.STEEL_DARK;
  ctx.fill();
  if (swapOnCd) {
    ctx.save();
    ctx.clip();
    const fillH = qH * swapReadyRatio;
    ctx.fillStyle =
      player.activeWeapon === 'rail_hammer'
        ? 'rgba(255, 174, 0, 0.28)'
        : 'rgba(0, 240, 255, 0.28)';
    ctx.fillRect(qPos.x, qPos.y + qH - fillH, qW, fillH);
    ctx.restore();
    traceRoundedRect(ctx, qPos.x, qPos.y, qW, qH, Math.max(2, 2 * scale));
  }
  ctx.strokeStyle = swapOnCd ? PALETTE.STEEL_MID : PALETTE.STEEL_LIGHT;
  ctx.lineWidth = Math.max(1, 0.55 * scale);
  ctx.stroke();

  ctx.fillStyle = swapOnCd ? PALETTE.NEON_AMBER : PALETTE.TEXT_LIGHT;
  ctx.textAlign = 'center';
  ctx.fillText(swapDisplayText, qPos.x + qW * 0.5, qPos.y + qH * 0.5 + 0.5, qW - 3 * sx);
  ctx.textAlign = 'left';

  // Post-dash guaranteed crit indicator pip
  if (player.postDashCritReady) {
    const pipPos = transform.logicalToScreen(qX - 5.5, row2Y + 11);
    const r = Math.max(2.4, 2.8 * scale);
    ctx.save();
    ctx.shadowColor = PALETTE.NEON_AMBER;
    ctx.shadowBlur = Math.max(4, 4 * scale);
    ctx.fillStyle = PALETTE.NEON_AMBER;
    ctx.beginPath();
    ctx.moveTo(pipPos.x, pipPos.y - r);
    ctx.lineTo(pipPos.x + r, pipPos.y);
    ctx.lineTo(pipPos.x, pipPos.y + r);
    ctx.lineTo(pipPos.x - r, pipPos.y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // v8.0 Charge Evolution Tier Badge right next to weapon slot (logical x:115..161, y:41..64)
  const evoX = panelX + weaponW + 3;
  const evoW = 46;
  renderChargeEvolutionBadge(hud, ctx, transform, chargeLevel, time, evoX, row2Y, evoW, row2H);

  // Phase Dash Cooldown Box (logical x:164..210, y:41..64)
  const dashX = evoX + evoW + 3;
  const dashW = panelX + panelW - dashX;
  const hasDash = player.unlockedAbilities.includes('phase_dash');
  const dashCdMax = Math.max(0.001, player.dashCooldownMax);
  const dashReadyRatio = hasDash
    ? clamp(1 - player.dashCooldown / dashCdMax, 0, 1)
    : 0;

  drawCyberBox(
    ctx,
    transform,
    dashX,
    row2Y,
    dashW,
    row2H,
    'rgba(11, 14, 23, 0.86)',
    hasDash
      ? dashReadyRatio >= 0.999
        ? PALETTE.NEON_CYAN
        : PALETTE.STEEL_MID
      : PALETTE.STEEL_DARK,
  );

  const dashLabelPos = transform.logicalToScreen(dashX + 4, row2Y + 7);
  ctx.font = `700 ${Math.max(7, 6.1 * scale)}px ${FONT_STACK}`;
  ctx.fillStyle = hasDash
    ? dashReadyRatio >= 0.999
      ? PALETTE.NEON_CYAN
      : PALETTE.TEXT_LIGHT
    : PALETTE.TEXT_DIM;
  ctx.fillText(hasDash ? 'DASH' : 'LOCK', dashLabelPos.x, dashLabelPos.y, (dashW - 8) * sx);

  const dBarPos = transform.logicalToScreen(dashX + 4, row2Y + 13.5);
  const dBarW = (dashW - 8) * sx;
  const dBarH = 5 * sy;
  ctx.fillStyle = PALETTE.BG_DEEP;
  ctx.fillRect(dBarPos.x, dBarPos.y, dBarW, dBarH);
  if (hasDash && dashReadyRatio > 0.005) {
    ctx.fillStyle =
      dashReadyRatio >= 0.999 ? PALETTE.NEON_CYAN : PALETTE.NEON_CYAN_DIM;
    ctx.fillRect(dBarPos.x, dBarPos.y, dBarW * dashReadyRatio, dBarH);
    if (dashReadyRatio >= 0.999) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.fillRect(dBarPos.x, dBarPos.y, dBarW, Math.max(1, 1.2 * sy));
    }
  }
  ctx.strokeStyle = PALETTE.STEEL_MID;
  ctx.lineWidth = Math.max(1, 0.55 * scale);
  ctx.strokeRect(dBarPos.x + 0.5, dBarPos.y + 0.5, dBarW - 1, dBarH - 1);

  // ---- 3. Ability Badges + Act & Overclock Heat Row (logical y:67..80) ----
  const abY = 67;
  const hasDoubleJump = player.unlockedAbilities.includes('thruster_jump');
  drawAbilityBadge(
    ctx,
    transform,
    panelX,
    abY,
    48,
    13,
    '二段跳',
    hasDoubleJump,
    PALETTE.ACID_GREEN,
  );
  drawAbilityBadge(
    ctx,
    transform,
    panelX + 51,
    abY,
    54,
    13,
    '相位冲刺',
    hasDash,
    PALETTE.NEON_CYAN,
  );

  // Current Act / Biome tag pill
  const actPillX = panelX + 108;
  const actPillW = heatLevel > 0 ? 40 : 44;
  const actPos = transform.logicalToScreen(actPillX, abY);
  const actWpx = actPillW * sx;
  const abHpx = 13 * sy;
  ctx.fillStyle = 'rgba(11, 14, 23, 0.88)';
  ctx.fillRect(actPos.x, actPos.y, actWpx, abHpx);
  ctx.strokeStyle = biomeDef.accentColor;
  ctx.lineWidth = Math.max(1, 0.55 * scale);
  ctx.strokeRect(actPos.x + 0.5, actPos.y + 0.5, actWpx - 1, abHpx - 1);
  ctx.font = `800 ${Math.max(7, 6.4 * scale)}px ${FONT_STACK}`;
  ctx.fillStyle = biomeDef.accentColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(getActRoman(act), actPos.x + actWpx * 0.5, actPos.y + abHpx * 0.5 + 0.5, actWpx - 4 * sx);
  ctx.textAlign = 'left';

  // [HEAT N] pill (when heatLevel > 0) OR Low-HP overclock alert badge
  if (heatLevel > 0) {
    const heatDef = OVERCLOCK_HEAT_DEFS[heatLevel];
    const heatX = actPillX + actPillW + 3;
    const heatLogicalW = panelX + panelW - heatX;
    const heatPos = transform.logicalToScreen(heatX, abY);
    const heatWpx = heatLogicalW * sx;

    ctx.save();
    ctx.fillStyle = 'rgba(24, 10, 18, 0.92)';
    ctx.fillRect(heatPos.x, heatPos.y, heatWpx, abHpx);
    ctx.strokeStyle = heatDef.accentColor;
    ctx.lineWidth = Math.max(1, 0.6 * scale);
    ctx.strokeRect(heatPos.x + 0.5, heatPos.y + 0.5, heatWpx - 1, abHpx - 1);
    ctx.font = `800 ${Math.max(7, 6.4 * scale)}px ${FONT_STACK}`;
    ctx.fillStyle = heatDef.accentColor;
    ctx.textAlign = 'center';
    ctx.fillText(`HEAT ${heatLevel}`, heatPos.x + heatWpx * 0.5, heatPos.y + abHpx * 0.5 + 0.5, heatWpx - 3 * sx);
    ctx.restore();
    ctx.textAlign = 'left';
  } else if (lowHp && mods.lowHpOverclock > 0) {
    const pulse = 0.58 + 0.42 * Math.sin(time * 14);
    const ocX = actPillX + actPillW + 3;
    const ocPos = transform.logicalToScreen(ocX, abY);
    const ocW = (panelX + panelW - ocX) * sx;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = PALETTE.NEON_MAGENTA;
    ctx.fillRect(ocPos.x, ocPos.y, ocW, abHpx);
    ctx.font = `800 ${Math.max(7, 6.4 * scale)}px ${FONT_STACK}`;
    ctx.fillStyle = PALETTE.BLACK;
    ctx.textAlign = 'center';
    ctx.fillText('超频激活!', ocPos.x + ocW * 0.5, ocPos.y + abHpx * 0.5 + 0.5, ocW - 2 * sx);
    ctx.restore();
    ctx.textAlign = 'left';
  }

  // ---- 3.5 v7.0 3-Cell Deflect Capacitor Gauge (logical x:8..210, y:83..95) ----
  renderDeflectCapacitorStrip(hud, ctx, player, time, transform, panelX, 83, panelW, 12);

  // ---- 4. v1.0.0 Cheat Badge + Folded Relic Chip Bar + Compact Synergy/Forge Pills (logical y:98+) ----
  renderCheatAndFoldedBuildStrip(
    ctx,
    transform,
    time,
    panelX,
    panelW,
    98,
    activeDevice,
    Boolean(player.cheatUndying),
    build.getOwnedRelics(),
    build.getActiveSynergies?.() ?? [],
    build.getActiveWeaponMods?.() ?? [],
    drawRelicChipIcon,
  );
}

export function drawAbilityBadge(
  ctx: CanvasRenderingContext2D,
  transform: ViewportTransform,
  lx: number,
  ly: number,
  lw: number,
  lh: number,
  label: string,
  unlocked: boolean,
  color: string,
): void {
  const sx = transform.scaleX;
  const sy = transform.scaleY;
  const scale = Math.min(sx, sy);
  const pos = transform.logicalToScreen(lx, ly);
  const w = lw * sx;
  const h = lh * sy;

  ctx.fillStyle = unlocked
    ? 'rgba(11, 14, 23, 0.86)'
    : 'rgba(11, 14, 23, 0.48)';
  ctx.fillRect(pos.x, pos.y, w, h);
  ctx.strokeStyle = unlocked ? color : PALETTE.STEEL_DARK;
  ctx.lineWidth = Math.max(1, 0.55 * scale);
  ctx.strokeRect(pos.x + 0.5, pos.y + 0.5, w - 1, h - 1);

  // Glowing LED status dot
  ctx.fillStyle = unlocked ? color : PALETTE.STEEL_MID;
  ctx.fillRect(pos.x + 4 * sx, pos.y + 4 * sy, Math.max(2.5, 3.5 * sx), Math.max(3, 5 * sy));

  ctx.font = `700 ${Math.max(7, 6.8 * scale)}px ${FONT_STACK}`;
  ctx.fillStyle = unlocked ? PALETTE.TEXT_LIGHT : PALETTE.TEXT_DIM;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, pos.x + 11 * sx, pos.y + h * 0.5 + 0.5, (lw - 13) * sx);
}

export function drawRelicChipIcon(
  ctx: CanvasRenderingContext2D,
  transform: ViewportTransform,
  lx: number,
  ly: number,
  lSize: number,
  relic: RelicDef,
  stacks: number,
): void {
  const sx = transform.scaleX;
  const sy = transform.scaleY;
  const scale = Math.min(sx, sy);
  const pos = transform.logicalToScreen(lx, ly);
  const sizeW = lSize * sx;
  const sizeH = lSize * sy;

  // Chip body
  ctx.fillStyle = 'rgba(11, 14, 23, 0.92)';
  ctx.fillRect(pos.x, pos.y, sizeW, sizeH);
  ctx.strokeStyle = relic.accentColor;
  ctx.lineWidth = Math.max(1, 0.6 * scale);
  ctx.strokeRect(pos.x + 0.5, pos.y + 0.5, sizeW - 1, sizeH - 1);

  // Chip pins
  const pinW = Math.max(1.5, 2 * sx);
  const pinH = Math.max(1, 1.2 * sy);
  ctx.fillStyle = PALETTE.STEEL_LIGHT;
  ctx.fillRect(pos.x + 3 * sx, pos.y - pinH, pinW, pinH);
  ctx.fillRect(pos.x + sizeW - 5 * sx, pos.y - pinH, pinW, pinH);
  ctx.fillRect(pos.x + 3 * sx, pos.y + sizeH, pinW, pinH);
  ctx.fillRect(pos.x + sizeW - 5 * sx, pos.y + sizeH, pinW, pinH);

  // Crisp scaled glyph inside chip (mapped onto 16x16 logical chip grid)
  const u = (gx: number, gy: number, gw: number, gh: number): void => {
    ctx.fillRect(pos.x + gx * sx, pos.y + gy * sy, gw * sx, gh * sy);
  };

  ctx.fillStyle = relic.accentColor;
  switch (relic.iconKey) {
    case 'bolt':
    case 'lightning':
      u(8, 3, 3, 4);
      u(6, 6, 5, 2);
      u(5, 8, 3, 5);
      break;
    case 'chain':
      u(3, 4, 4, 3);
      u(6, 7, 4, 2);
      u(9, 9, 4, 3);
      break;
    case 'dagger':
    case 'blade':
      u(10, 3, 3, 3);
      u(7, 6, 4, 3);
      u(4, 9, 4, 3);
      break;
    case 'shield':
    case 'armor':
      u(4, 3, 8, 6);
      u(5, 9, 6, 2);
      u(7, 11, 2, 2);
      break;
    case 'wave':
    case 'crescent':
      u(3, 10, 10, 2);
      u(5, 7, 6, 2);
      u(7, 4, 2, 2);
      break;
    case 'heart':
    case 'heal':
      u(4, 4, 3, 3);
      u(9, 4, 3, 3);
      u(4, 7, 8, 3);
      u(6, 10, 4, 2);
      break;
    case 'hammer':
    case 'poise':
      u(4, 3, 8, 4);
      u(7, 7, 2, 6);
      break;
    case 'shard':
    case 'greed':
      u(7, 3, 2, 10);
      u(5, 5, 6, 6);
      break;
    case 'phase':
    case 'air':
      u(3, 5, 3, 6);
      u(7, 4, 3, 8);
      u(11, 6, 2, 4);
      break;
    case 'acid':
      u(7, 3, 2, 3);
      u(5, 6, 6, 5);
      u(6, 11, 4, 2);
      break;
    case 'charge':
    case 'nova':
      u(7, 2, 2, 3);
      u(7, 11, 2, 3);
      u(2, 7, 3, 2);
      u(11, 7, 3, 2);
      u(6, 6, 4, 4);
      break;
    case 'pogo':
      u(7, 2, 2, 7);
      u(5, 6, 6, 2);
      u(6, 8, 4, 2);
      u(4, 10, 2, 2);
      u(10, 10, 2, 2);
      u(3, 12, 10, 2);
      break;
    case 'morph':
    case 'deflect':
      u(3, 4, 8, 2);
      u(9, 2, 2, 2);
      u(11, 4, 2, 2);
      u(9, 6, 2, 2);
      u(5, 10, 8, 2);
      u(5, 8, 2, 2);
      u(3, 10, 2, 2);
      u(5, 12, 2, 2);
      break;
    default:
      u(5, 5, 6, 6);
      break;
  }

  // Crisp HiDPI stack badge
  if (stacks > 1) {
    const badgeW = Math.max(8, 7.5 * sx);
    const badgeH = Math.max(8, 7.5 * sy);
    ctx.fillStyle = 'rgba(5, 7, 12, 0.94)';
    ctx.fillRect(pos.x + sizeW - badgeW, pos.y + sizeH - badgeH, badgeW, badgeH);
    ctx.font = `800 ${Math.max(7, 6.4 * scale)}px ${FONT_STACK}`;
    ctx.fillStyle = PALETTE.WHITE;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `${stacks}`,
      pos.x + sizeW - badgeW * 0.5,
      pos.y + sizeH - badgeH * 0.5 + 0.5,
    );
    ctx.textAlign = 'left';
  }
}
