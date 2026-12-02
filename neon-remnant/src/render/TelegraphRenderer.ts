import {
  BOSS_CHIMERA_CANISTER_CONFIG,
  BOSS_V09_CANOPY_CONFIG,
  FROST_MATRIX_CONFIG,
  GRAVITY_WELL_CONFIG,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  PALETTE,
  TELEGRAPH_FLOORS,
} from '../core/Config';
import type {
  EnemySnapshot,
  EnemyTelegraphKind,
} from '../types/game';
import {
  px,
  type EnemySpriteSet,
} from '../assets/PixelUtils';
import type { CameraBoundsState, RenderTintCache } from './RenderCache';
import {
  renderCanopyDischargeDome,
  renderCountdownCircle,
  renderDashFloorTrajectory,
  renderFrostChargeRing,
  renderGravityCastPreview,
  renderLeapSlamLandingZone,
  renderVoltaicRollerBouncePreview,
} from './TelegraphWorldRenderer';

export { renderCountdownCircle } from './TelegraphWorldRenderer';

export class TelegraphRenderer {
  private readonly cameraBounds: CameraBoundsState;
  private readonly tintCache: RenderTintCache;

  constructor(cameraBounds: CameraBoundsState, tintCache: RenderTintCache) {
    this.cameraBounds = cameraBounds;
    this.tintCache = tintCache;
  }

  /**
   * v7.0 Master world-space enemy telegraph preview pass rendered cleanly behind enemy silhouettes:
   * 1. Horizontal dash/charge floor trajectory lines with directional chevrons & arrowhead
   * 2. Parabolic leap/slam double-bracket shockwave landing zone markers
   * 3. Gravity Weaver cast tether + unified 0.85s contracting circle
   * 4. Frost Matrix 0.75s contracting ice-blue rune ring (54px -> 14px)
   * 5. Spore Kamikaze 0.35s proximity lock-in 48px red ring
   * 6. Boss V-09 Overhead Canopy Discharge cyan-violet semicircular electric dome grid
   */
  public renderEnemyWorldTelegraphs(
    ctx: CanvasRenderingContext2D,
    enemy: EnemySnapshot,
    cx: number,
    cy: number,
    bottomY: number,
    time: number,
  ): void {
    const kind = enemy.telegraphKind ?? enemy.telegraphType;
    const tp = Math.max(0, Math.min(1, enemy.telegraphProgress ?? 0.5));
    const isBoss =
      enemy.type === 'boss_v09' ||
      enemy.type === 'boss_chimera' ||
      enemy.type === 'boss_seraph';

    // --- 1. Voltaic Roller Real Raycast + Wall-Bounce Preview OR Horizontal Dash/Charge Floor Trajectory ---
    if (enemy.rollerBouncePreview && (enemy.telegraphTimer > 0 || kind === 'roll')) {
      renderVoltaicRollerBouncePreview(ctx, enemy.rollerBouncePreview, tp, time);
    } else {
      const isDashEnemy =
        enemy.type === 'scrap_stalker' ||
        enemy.type === 'voltaic_roller' ||
        enemy.type === 'riot_enforcer' ||
        enemy.type === 'cyber_ronin' ||
        enemy.type === 'phase_assassin' ||
        enemy.type === 'flame_purifier' ||
        enemy.type === 'boss_v09' ||
        enemy.type === 'boss_chimera' ||
        enemy.type === 'boss_seraph';
      const isDashTelegraph =
        enemy.telegraphTimer > 0 &&
        (kind === 'charge' ||
          kind === 'roll' ||
          (kind === 'flame' && enemy.telegraphRange !== undefined && enemy.telegraphRange > 0) ||
          (isDashEnemy &&
            kind === 'exclaim' &&
            (enemy.telegraphRange !== undefined ||
              enemy.state === 'charge_telegraph' ||
              enemy.state === 'slash_telegraph' ||
              enemy.state === 'telegraph' ||
              enemy.state === 'dash_telegraph' ||
              enemy.state === 'lunge_telegraph' ||
              enemy.state === 'bash_telegraph')));

      if (isDashTelegraph) {
        const dir = enemy.telegraphDir ?? enemy.facing;
        const defaultRange =
          enemy.type === 'voltaic_roller'
            ? 168
            : enemy.type === 'riot_enforcer'
              ? 84
              : enemy.type === 'cyber_ronin'
                ? 124
                : enemy.type === 'boss_v09'
                  ? enemy.state === 'charge_telegraph' || kind === 'charge'
                    ? 235
                    : 98
                  : 104;
        // v8.0 Unclamped real raycast telegraph range (supports full wall-to-wall 450px+ Boss charge & short <40px wall lunges!)
        const range = Math.max(4, enemy.telegraphRange ?? defaultRange);
        const color =
          kind === 'roll' || enemy.type === 'riot_enforcer' || kind === 'flame'
            ? PALETTE.NEON_AMBER
            : enemy.type === 'cyber_ronin'
              ? PALETTE.NEON_CYAN
              : enemy.type === 'boss_chimera'
                ? PALETTE.ACID_GREEN
                : enemy.type === 'boss_seraph'
                  ? PALETTE.SPIRE_GOLD
                  : enemy.type === 'boss_v09' && enemy.bossPhase === 2
                    ? PALETTE.NEON_MAGENTA
                    : enemy.type === 'boss_v09'
                      ? PALETTE.NEON_AMBER
                      : PALETTE.NEON_MAGENTA;
        renderDashFloorTrajectory(
          ctx,
          cx + dir * Math.round(enemy.w * 0.25),
          bottomY - 1,
          dir,
          range,
          tp,
          color,
          time,
        );
      }
    }

    // --- 2. Parabolic Leap / Slam Double-Bracket Landing Zone Markers (+ v8.0 Outward Shockwave Arrows) ---
    const isLeapSlam =
      (kind === 'slam' && (enemy.telegraphTimer > 0 || enemy.state.includes('leap'))) ||
      (enemy.telegraphTargetX !== undefined &&
        enemy.telegraphTargetY !== undefined &&
        (enemy.state === 'leap_telegraph' ||
          enemy.state === 'leap_air' ||
          enemy.state.includes('slam')));

    if (isLeapSlam) {
      const tx = enemy.telegraphTargetX ?? cx + enemy.facing * (isBoss ? 72 : 48);
      const ty = enemy.telegraphTargetY ?? bottomY;
      const halfW = Math.max(
        22,
        enemy.telegraphWidth
          ? enemy.telegraphWidth * 0.5
          : (enemy.telegraphRadius ?? (isBoss ? 48 : 30)),
      );
      const slamColor =
        enemy.type === 'boss_chimera' ? PALETTE.ACID_GREEN : PALETTE.NEON_AMBER;
      renderLeapSlamLandingZone(
        ctx,
        cx,
        cy,
        tx,
        ty,
        halfW,
        tp,
        slamColor,
        time,
        Boolean(enemy.showShockwaveArrows),
        enemy.shockwaveArrowSpan,
      );
    }

    // --- 3. Gravity Weaver Cast Tether + Fixed Outer & 0.85s Contracting Inner Ring ---
    if ((enemy.gravityCastTimer ?? 0) > 0) {
      const gMax = enemy.gravityCastMax || GRAVITY_WELL_CONFIG.CAST_TELEGRAPH_SEC;
      const gp = Math.max(0, Math.min(1, 1 - (enemy.gravityCastTimer ?? 0) / gMax));
      const gx = enemy.gravityTargetX ?? enemy.telegraphTargetX ?? cx + enemy.facing * 54;
      const gy = enemy.gravityTargetY ?? enemy.telegraphTargetY ?? bottomY - 18;
      const gRad =
        kind === 'gravity'
          ? (enemy.telegraphRadius ?? GRAVITY_WELL_CONFIG.WELL_RADIUS_PX)
          : GRAVITY_WELL_CONFIG.WELL_RADIUS_PX;
      renderGravityCastPreview(ctx, cx, cy, gx, gy, gRad, gp, time);
    }

    // --- 4. Frost Matrix Charge Contracting Ice-Blue Rune Ring (54px -> 14px over 0.75s) ---
    // Frost Matrix is an independent affix, so always lock startR to CHARGE_RADIUS_START_PX (54px)
    // rather than inheriting an enemy's own telegraphRadius (e.g. aegis_pylon 215px).
    if ((enemy.frostChargeTimer ?? 0) > 0 || (kind === 'frost_charge' && enemy.telegraphTimer > 0)) {
      const fMax = enemy.frostChargeMax || FROST_MATRIX_CONFIG.CHARGE_TELEGRAPH_SEC;
      const fp =
        (enemy.frostChargeTimer ?? 0) > 0
          ? Math.max(0, Math.min(1, 1 - (enemy.frostChargeTimer ?? 0) / fMax))
          : tp;
      const startR = FROST_MATRIX_CONFIG.CHARGE_RADIUS_START_PX;
      const endR = FROST_MATRIX_CONFIG.CHARGE_RADIUS_END_PX;
      renderFrostChargeRing(ctx, cx, cy, startR, endR, fp, time);
    }

    // --- 5. Spore Kamikaze Proximity Lock-In 48px Red Countdown Ring ---
    if ((enemy.sporeLockTimer ?? 0) > 0 || (kind === 'spore_lock' && enemy.telegraphTimer > 0)) {
      const sMax = enemy.sporeLockMax || TELEGRAPH_FLOORS.SPORE_LOCKIN_WINDUP_SEC;
      const sp =
        (enemy.sporeLockTimer ?? 0) > 0
          ? Math.max(0, Math.min(1, 1 - (enemy.sporeLockTimer ?? 0) / sMax))
          : tp;
      const sRad =
        kind === 'spore_lock'
          ? (enemy.telegraphRadius ?? TELEGRAPH_FLOORS.SPORE_LOCKIN_RADIUS_PX)
          : TELEGRAPH_FLOORS.SPORE_LOCKIN_RADIUS_PX;
      renderCountdownCircle(ctx, cx, cy, sRad, sp, 'dual', '#FF2942', '#FF99A8', time, 6);
    }

    // --- 6. Boss V-09 Overhead Canopy Discharge Cyan-Violet Electric Dome Grid ---
    if (
      (enemy.canopyChargeTimer ?? 0) > 0 ||
      kind === 'canopy_discharge' ||
      enemy.state === 'canopy_telegraph' ||
      enemy.state === 'canopy_discharge'
    ) {
      const cMax = enemy.canopyChargeMax || BOSS_V09_CANOPY_CONFIG.TELEGRAPH_SEC;
      const isActive = enemy.state === 'canopy_discharge' && !(enemy.canopyChargeTimer && enemy.canopyChargeTimer > 0);
      const cp = isActive
        ? 1
        : (enemy.canopyChargeTimer ?? 0) > 0
          ? Math.max(0, Math.min(1, 1 - (enemy.canopyChargeTimer ?? 0) / cMax))
          : tp;
      const radX =
        enemy.telegraphRadius ??
        (enemy.telegraphWidth ? enemy.telegraphWidth * 0.5 : BOSS_V09_CANOPY_CONFIG.RADIUS_X_PX);
      const domeH = enemy.telegraphHeight ?? BOSS_V09_CANOPY_CONFIG.HEIGHT_PX;
      renderCanopyDischargeDome(ctx, cx, Math.round(enemy.y + 8), radX, domeH, cp, isActive, time);
    }
  }

  /**
   * v7.0 Phase Assassin / Boss Seraph Blink Ambush Beacon:
   * Renders a semi-transparent silhouette ghost beacon at (blinkTargetX, blinkTargetY)
   * + subtle spatial rift line from origin so ambush destination is clearly telegraphed.
   */
  public renderBlinkAmbushBeacon(
    ctx: CanvasRenderingContext2D,
    enemy: EnemySnapshot,
    pair: EnemySpriteSet,
    srcX: number,
    srcY: number,
    centerVertically: boolean,
    time: number,
  ): void {
    if (enemy.blinkTargetX === undefined || enemy.blinkTargetY === undefined) return;
    const bx = Math.round(enemy.blinkTargetX);
    const by = Math.round(enemy.blinkTargetY);
    const isSeraph = enemy.type === 'boss_seraph';
    const primary = isSeraph ? PALETTE.SPIRE_GOLD : PALETTE.NEON_MAGENTA;
    const secondary = isSeraph ? PALETTE.SPIRE_CRIMSON : '#C84BFF';
    const pulse = 0.5 + 0.5 * Math.sin(time * 26);

    ctx.save();

    // 1. Subtle spatial rift line connecting enemy departure point -> ambush landing beacon
    const dx = bx - srcX;
    const dy = by - srcY;
    const dist = Math.hypot(dx, dy);
    if (dist > 8) {
      ctx.strokeStyle = secondary;
      ctx.globalAlpha = 0.34 + 0.2 * pulse;
      ctx.lineWidth = 2.6;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(srcX, srcY);
      ctx.lineTo(bx, by);
      ctx.stroke();

      ctx.strokeStyle = primary;
      ctx.globalAlpha = 0.72 + 0.2 * pulse;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(srcX, srcY);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 2. Semi-transparent silhouette ghost beacon using enemy's own baked sprite
    const ghostCanvas = this.tintCache.getGhostTint(pair.normal, primary);
    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(enemy.facing, 1);
    const gx = -Math.floor(ghostCanvas.width * 0.5);
    const gy = centerVertically
      ? -Math.floor(ghostCanvas.height * 0.5)
      : -Math.floor(ghostCanvas.height - enemy.h * 0.5);
    ctx.globalAlpha = 0.28 + 0.16 * pulse;
    ctx.drawImage(ghostCanvas, gx, gy);

    // Crisp flickering ghost silhouette rim
    ctx.globalAlpha = 0.52 + 0.28 * pulse;
    ctx.drawImage(this.tintCache.getGhostTint(pair.outline, secondary), gx - 1, gy - 1);
    ctx.restore();

    // 3. Spatial arrival rift ticks & contracting ambush corner brackets
    const hw = Math.round(enemy.w * 0.55 + 4);
    const hh = Math.round(enemy.h * 0.55 + 3);
    ctx.fillStyle = pulse > 0.6 ? PALETTE.WHITE : primary;
    ctx.globalAlpha = 0.78 + 0.2 * pulse;
    // Vertical arrival rift needle
    ctx.fillRect(bx, by - hh - 4, 1, hh * 2 + 8);
    // Corner target brackets around ghost landing zone
    ctx.fillRect(bx - hw, by - hh, 5, 1);
    ctx.fillRect(bx - hw, by - hh, 1, 5);
    ctx.fillRect(bx + hw - 5, by - hh, 5, 1);
    ctx.fillRect(bx + hw - 1, by - hh, 1, 5);
    ctx.fillRect(bx - hw, by + hh - 1, 5, 1);
    ctx.fillRect(bx - hw, by + hh - 5, 1, 5);
    ctx.fillRect(bx + hw - 5, by + hh - 1, 5, 1);
    ctx.fillRect(bx + hw - 1, by + hh - 5, 1, 5);

    ctx.restore();
  }

  public renderSniperAimIndicator(
    ctx: CanvasRenderingContext2D,
    enemy: EnemySnapshot,
    cx: number,
    cy: number,
    time: number,
  ): void {
    if (!enemy.aimTarget) return;
    const tp = Math.max(0, Math.min(1, enemy.telegraphProgress ?? 0.5));
    const blink = 0.5 + 0.5 * Math.sin(time * (24 + tp * 48));
    const tx = enemy.aimTarget.x;
    const ty = enemy.aimTarget.y;
    const mx = cx + enemy.facing * 9;
    const my = cy + 3;
    const isUnparryable = Boolean(enemy.telegraphUnparryable);
    const beamColor = isUnparryable
      ? BOSS_CHIMERA_CANISTER_CONFIG.BIOCORE_ACCENT
      : PALETTE.NEON_MAGENTA;

    ctx.save();
    // Sight line intensifies from dashed magenta (or dark-crimson if unparryable!) to solid lock line as tp -> 1
    if (isUnparryable) {
      ctx.strokeStyle = BOSS_CHIMERA_CANISTER_CONFIG.BIOCORE_COLOR;
      ctx.globalAlpha = 0.35 + 0.35 * tp;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    }
    ctx.strokeStyle = tp > 0.78 && blink > 0.45 ? PALETTE.WHITE : beamColor;
    ctx.globalAlpha = 0.45 + 0.45 * tp + 0.1 * blink;
    ctx.lineWidth = isUnparryable ? 1.8 : tp > 0.8 ? 1.5 : 1;
    if (tp < 0.75) {
      ctx.setLineDash([4, 3]);
    }
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);

    // Growing muzzle lens charge flare
    const flareR = (isUnparryable ? 3 : 2) + Math.round(tp * 4);
    ctx.fillStyle = beamColor;
    ctx.globalAlpha = 0.5 + 0.45 * tp;
    ctx.fillRect(Math.round(mx) - flareR, Math.round(my) - 1, flareR * 2, 2);
    ctx.fillRect(Math.round(mx) - 1, Math.round(my) - flareR, 2, flareR * 2);
    ctx.fillStyle = PALETTE.WHITE;
    ctx.globalAlpha = 0.92;
    ctx.fillRect(Math.round(mx) - 1, Math.round(my) - 1, 2, 2);

    // Contracting target lock reticle at aimTarget
    const rx = Math.round(tx);
    const ry = Math.round(ty);
    const half = Math.max(3, Math.round(8 - tp * 4.5));
    ctx.strokeStyle = tp > 0.7 || blink > 0.6 ? PALETTE.WHITE : beamColor;
    ctx.globalAlpha = 0.78 + 0.22 * tp;
    ctx.strokeRect(rx - half - 0.5, ry - half - 0.5, half * 2 + 1, half * 2 + 1);
    ctx.fillStyle = tp > 0.75 ? PALETTE.WHITE : beamColor;
    ctx.fillRect(rx - 1, ry - 1, 2, 2);
    ctx.restore();
  }

  /**
   * v8.0 High-frequency pulsing Side-Mounted Dark-Red / Gold Spiked Diamond `!` Badge:
   * Drawn at the enemy's body side (`cx + facing * (w * 0.5 + 11), cy - 6`, clamped inside viewport edges)
   * whenever `enemy.telegraphUnparryable === true` — INCLUDING `aim_line`!
   * Creates an unmistakable instant contrast with regular overhead attack `!` marks.
   */
  private renderUnparryableSideBadge(
    ctx: CanvasRenderingContext2D,
    enemy: EnemySnapshot,
    cx: number,
    cy: number,
    tp: number,
    time: number,
  ): void {
    const rawX = cx + enemy.facing * (enemy.w * 0.5 + 11);
    const rawY = cy - 6;
    const margin = 13;
    const bx = this.cameraBounds.hasCameraBounds
      ? Math.round(
          Math.max(
            this.cameraBounds.lastCameraX + margin,
            Math.min(this.cameraBounds.lastCameraX + LOGICAL_WIDTH - margin, rawX),
          ),
        )
      : Math.round(rawX);
    const by = this.cameraBounds.hasCameraBounds
      ? Math.round(
          Math.max(
            this.cameraBounds.lastCameraY + margin,
            Math.min(this.cameraBounds.lastCameraY + LOGICAL_HEIGHT - margin, rawY),
          ),
        )
      : Math.round(rawY);

    // High-frequency urgent pulse scaling with telegraphProgress
    const freq = 26 + tp * 38;
    const pulse = 0.5 + 0.5 * Math.sin(time * freq);
    const flash = Math.floor(time * (22 + tp * 32)) % 2 === 0;
    const r = 8 + Math.round(pulse * 1.5);
    const spikeReach = r + 4 + (flash ? 1 : 0);

    const coreDark = '#4A0016';
    const coreCrimson = BOSS_CHIMERA_CANISTER_CONFIG.BIOCORE_COLOR; // #8B0028
    const rimCrimson = BOSS_CHIMERA_CANISTER_CONFIG.BIOCORE_ACCENT; // #FF1744
    const goldTrim = flash && tp > 0.65 ? PALETTE.WHITE : PALETTE.SPIRE_GOLD;

    ctx.save();

    // 1. High-frequency dark-red danger outer halo
    ctx.fillStyle = rimCrimson;
    ctx.globalAlpha = 0.24 + 0.32 * pulse + 0.14 * tp;
    ctx.beginPath();
    ctx.moveTo(bx, by - spikeReach - 2);
    ctx.lineTo(bx + spikeReach + 2, by);
    ctx.lineTo(bx, by + spikeReach + 2);
    ctx.lineTo(bx - spikeReach - 2, by);
    ctx.closePath();
    ctx.fill();

    // 2. 4 cardinal gold-trimmed outward warning spikes (N/E/S/W) + 4 diagonal crimson barbs
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = PALETTE.BLACK;
    // Cardinal spike outlines
    ctx.beginPath();
    ctx.moveTo(bx, by - spikeReach - 1);
    ctx.lineTo(bx + 3, by - r + 1);
    ctx.lineTo(bx - 3, by - r + 1);
    ctx.closePath();
    ctx.moveTo(bx + spikeReach + 1, by);
    ctx.lineTo(bx + r - 1, by - 3);
    ctx.lineTo(bx + r - 1, by + 3);
    ctx.closePath();
    ctx.moveTo(bx, by + spikeReach + 1);
    ctx.lineTo(bx + 3, by + r - 1);
    ctx.lineTo(bx - 3, by + r - 1);
    ctx.closePath();
    ctx.moveTo(bx - spikeReach - 1, by);
    ctx.lineTo(bx - r + 1, by - 3);
    ctx.lineTo(bx - r + 1, by + 3);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = goldTrim;
    ctx.beginPath();
    ctx.moveTo(bx, by - spikeReach);
    ctx.lineTo(bx + 2, by - r + 1);
    ctx.lineTo(bx - 2, by - r + 1);
    ctx.closePath();
    ctx.moveTo(bx + spikeReach, by);
    ctx.lineTo(bx + r - 1, by - 2);
    ctx.lineTo(bx + r - 1, by + 2);
    ctx.closePath();
    ctx.moveTo(bx, by + spikeReach);
    ctx.lineTo(bx + 2, by + r - 1);
    ctx.lineTo(bx - 2, by + r - 1);
    ctx.closePath();
    ctx.moveTo(bx - spikeReach, by);
    ctx.lineTo(bx - r + 1, by - 2);
    ctx.lineTo(bx - r + 1, by + 2);
    ctx.closePath();
    ctx.fill();

    // Subtle 45° diagonal crimson warning barbs
    const diag = Math.round(r * 0.72) + 2;
    ctx.fillStyle = rimCrimson;
    ctx.fillRect(bx - diag, by - diag, 2, 2);
    ctx.fillRect(bx + diag - 1, by - diag, 2, 2);
    ctx.fillRect(bx - diag, by + diag - 1, 2, 2);
    ctx.fillRect(bx + diag - 1, by + diag - 1, 2, 2);

    // 3. Crisp black silhouette diamond + dark-red core + bright gold trim border!
    ctx.fillStyle = PALETTE.BLACK;
    ctx.beginPath();
    ctx.moveTo(bx, by - r - 1);
    ctx.lineTo(bx + r + 1, by);
    ctx.lineTo(bx, by + r + 1);
    ctx.lineTo(bx - r - 1, by);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = flash ? coreCrimson : coreDark;
    ctx.beginPath();
    ctx.moveTo(bx, by - r + 1);
    ctx.lineTo(bx + r - 1, by);
    ctx.lineTo(bx, by + r - 1);
    ctx.lineTo(bx - r + 1, by);
    ctx.closePath();
    ctx.fill();

    // Inner crimson energy heart
    ctx.fillStyle = rimCrimson;
    ctx.globalAlpha = 0.55 + 0.35 * pulse;
    ctx.beginPath();
    ctx.moveTo(bx, by - r + 3);
    ctx.lineTo(bx + r - 3, by);
    ctx.lineTo(bx, by + r - 3);
    ctx.lineTo(bx - r + 3, by);
    ctx.closePath();
    ctx.fill();

    // Crisp gold diamond border
    ctx.globalAlpha = 1;
    ctx.strokeStyle = goldTrim;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(bx, by - r);
    ctx.lineTo(bx + r, by);
    ctx.lineTo(bx, by + r);
    ctx.lineTo(bx - r, by);
    ctx.closePath();
    ctx.stroke();

    // 4. Razor-crisp `!` exclamation bar + dot right inside the dark-red diamond!
    const exCol = flash || tp > 0.72 ? PALETTE.WHITE : PALETTE.SPIRE_GOLD;
    px(ctx, bx - 1, by - 5, 2, 6, exCol);
    px(ctx, bx - 1, by + 2, 2, 2, exCol);

    // 5. Compact dark-red/gold charge progress bar tucked neatly beneath the side badge
    if (enemy.telegraphProgress !== undefined) {
      const barW = 14;
      const barX = bx - Math.floor(barW * 0.5);
      const barY = by + r + 3;
      px(ctx, barX - 1, barY - 1, barW + 2, 4, PALETTE.BLACK);
      px(ctx, barX, barY, barW, 2, coreDark);
      px(
        ctx,
        barX,
        barY,
        Math.max(1, Math.round(barW * tp)),
        2,
        tp > 0.76 && flash ? PALETTE.WHITE : PALETTE.SPIRE_GOLD,
      );
    }

    ctx.restore();
  }

  public renderEnemyTelegraph(
    ctx: CanvasRenderingContext2D,
    enemy: EnemySnapshot,
    cx: number,
    cy: number,
    time: number,
  ): void {
    const kind: EnemyTelegraphKind =
      enemy.telegraphKind ??
      enemy.telegraphType ??
      (enemy.state === 'anti_air_telegraph' ? 'anti_air' : 'exclaim');
    const tp = Math.max(0, Math.min(1, enemy.telegraphProgress ?? 0.45));
    const freq = 18 + tp * 36;
    const flash = Math.floor(time * freq) % 2 === 0;
    const bounce = Math.round(Math.sin(tp * Math.PI) * 2);
    const headY = Math.round(enemy.y) - 17 - bounce;
    const isUnparryable = Boolean(enemy.telegraphUnparryable);

    // v8.0 Side-Mounted Dark-Red/Gold Spiked Diamond `!` Badge:
    // ALWAYS draws when `enemy.telegraphUnparryable === true` (INCLUDING `aim_line`!)
    if (isUnparryable) {
      this.renderUnparryableSideBadge(ctx, enemy, cx, cy, tp, time);
    }

    // World-space telegraphs that render their own crisp arcs/rings cleanly without duplicate overhead '!' clutter
    if (
      kind === 'frost_charge' ||
      kind === 'counter_windup' ||
      kind === 'canopy_discharge'
    ) {
      return;
    }

    ctx.save();

    if (kind !== 'aim_line') {
      const dangerColor =
        kind === 'anti_air'
          ? '#FF3B1F'
          : kind === 'bio_core' || kind === 'spore_lock'
            ? BOSS_CHIMERA_CANISTER_CONFIG.BIOCORE_ACCENT
            : kind === 'acid' || kind === 'explode'
              ? PALETTE.ACID_GREEN
              : kind === 'slam' || kind === 'roll' || kind === 'flame'
                ? PALETTE.NEON_AMBER
                : kind === 'pulse' || kind === 'parry'
                  ? PALETTE.NEON_CYAN
                  : kind === 'teleport' || kind === 'gravity' || kind === 'blink_ambush'
                    ? PALETTE.REFINERY_PURPLE
                    : kind === 'heal'
                      ? '#18FF8A'
                      : kind === 'judgment'
                        ? PALETTE.SPIRE_GOLD
                        : PALETTE.NEON_MAGENTA;
      const mainColor = tp > 0.78 || flash ? PALETTE.WHITE : dangerColor;

      // Regular overhead `!` badge (omitted when side-mounted unparryable spiked diamond `!` is active for instant contrast!)
      if (!isUnparryable) {
        // Intensifying outer glow halo scaling with telegraphProgress
        const haloPad = tp > 0.65 ? 3 : 2;
        ctx.fillStyle = dangerColor;
        ctx.globalAlpha = 0.28 + 0.48 * tp;
        ctx.fillRect(cx - 3 - haloPad, headY - 1 - haloPad, 6 + haloPad * 2, 12 + haloPad * 2);

        // Dark backing outline
        ctx.globalAlpha = 1;
        px(ctx, cx - 3, headY - 2, 6, 14, PALETTE.BLACK);
        // Exclamation bar + dot
        px(ctx, cx - 1, headY, 2, 7, mainColor);
        px(ctx, cx - 1, headY + 9, 2, 2, mainColor);

        // High-urgency horizontal flash wings near strike peak (tp > 0.65)
        if (tp > 0.65) {
          const wingLen = 2 + Math.round((tp - 0.65) * 14);
          ctx.fillStyle = flash ? PALETTE.WHITE : dangerColor;
          ctx.fillRect(cx - 4 - wingLen, headY + 3, wingLen, 2);
          ctx.fillRect(cx + 4, headY + 3, wingLen, 2);
        }

        // Compact pixel charge-progress bar directly below the '!'
        if (enemy.telegraphProgress !== undefined) {
          const barW = 14;
          const bx = cx - Math.floor(barW * 0.5);
          const by = headY + 13;
          px(ctx, bx - 1, by - 1, barW + 2, 4, PALETTE.BLACK);
          px(ctx, bx, by, barW, 2, PALETTE.STEEL_DARK);
          px(ctx, bx, by, Math.max(1, Math.round(barW * tp)), 2, tp > 0.78 ? PALETTE.WHITE : dangerColor);
        }
      }

      // Extra directional cues scaled by telegraphProgress
      if (kind === 'charge' || kind === 'roll') {
        const slide = Math.round(tp * 6);
        const chevronY = Math.round(enemy.y + enemy.h * 0.42);
        const count = tp > 0.55 ? 2 : 1;
        for (let c = 0; c < count; c++) {
          const chevronX = cx + enemy.facing * (12 + slide + c * 6);
          ctx.fillStyle = flash || c === count - 1 ? PALETTE.WHITE : dangerColor;
          ctx.fillRect(chevronX, chevronY - 4, 2, 2);
          ctx.fillRect(chevronX + enemy.facing * 2, chevronY - 2, 2, 4);
          ctx.fillRect(chevronX, chevronY + 2, 2, 2);
        }
      } else if (kind === 'slam') {
        const drop = Math.round(tp * 4);
        ctx.fillStyle = flash ? PALETTE.WHITE : PALETTE.NEON_AMBER;
        ctx.fillRect(cx - 8, headY + 15 + drop, 16, 2);
        ctx.fillRect(cx - 4, headY + 17 + drop, 8, 2);
      } else if (kind === 'laser') {
        // Converging shoulder/core charge cross-flare on Boss V-09
        const coreY = Math.round(enemy.y + enemy.h * 0.46);
        const armLen = Math.round(4 + tp * 14);
        ctx.globalAlpha = 0.55 + 0.45 * tp;
        ctx.fillStyle = flash ? PALETTE.WHITE : PALETTE.NEON_MAGENTA;
        ctx.fillRect(cx - armLen, coreY - 1, armLen * 2, 2);
        ctx.fillRect(cx - 1, coreY - Math.floor(armLen * 0.6), 2, Math.floor(armLen * 1.2));
      } else if (kind === 'acid' || kind === 'bio_core') {
        // Bubbling acid / dark-crimson bio-core glint above thrower
        const ay = Math.round(enemy.y) - 2;
        ctx.fillStyle =
          kind === 'bio_core'
            ? flash
              ? '#FF99B0'
              : BOSS_CHIMERA_CANISTER_CONFIG.BIOCORE_ACCENT
            : flash
              ? PALETTE.WHITE
              : PALETTE.ACID_GREEN;
        ctx.globalAlpha = 0.8 + 0.2 * tp;
        ctx.fillRect(cx + enemy.facing * 6, ay - Math.round(tp * 4), 4, 4);
      } else if (kind === 'teleport' || kind === 'blink_ambush') {
        // Phase Assassin flickering dimensional target brackets
        const halfW = Math.round(enemy.w * 0.5 + 4 - tp * 3);
        const midY = Math.round(enemy.y + enemy.h * 0.5);
        ctx.fillStyle = flash ? PALETTE.WHITE : PALETTE.NEON_MAGENTA;
        ctx.globalAlpha = 0.7 + 0.3 * tp;
        ctx.fillRect(cx - halfW, midY - 6, 2, 12);
        ctx.fillRect(cx + halfW - 2, midY - 6, 2, 12);
      } else if (kind === 'pulse') {
        // Aegis Pylon expanding broadcast ring
        const py = Math.round(enemy.y + enemy.h * 0.5);
        const rad = 10 + tp * 24;
        ctx.strokeStyle = tp > 0.7 ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN;
        ctx.globalAlpha = (1 - tp * 0.55) * 0.85;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, py, rad, 0, Math.PI * 2);
        ctx.stroke();
      } else if (kind === 'explode' && !(enemy.sporeLockTimer && enemy.sporeLockTimer > 0)) {
        // Spore Kamikaze unified bio-blast warning ring (fallback when sporeLockTimer isn't set)
        const py = Math.round(enemy.y + enemy.h * 0.5);
        const maxR = enemy.telegraphRadius ?? TELEGRAPH_FLOORS.SPORE_LOCKIN_RADIUS_PX;
        renderCountdownCircle(ctx, cx, py, maxR, tp, 'dual', '#FF2942', PALETTE.ACID_GREEN, time, 6);
      } else if (kind === 'judgment') {
        // Seraph-Prime radiant dimensional judgment cross flare
        const py = Math.round(enemy.y + enemy.h * 0.42);
        const arm = Math.round(10 + tp * 22);
        ctx.fillStyle = flash ? PALETTE.WHITE : PALETTE.SPIRE_GOLD;
        ctx.globalAlpha = 0.7 + 0.3 * tp;
        ctx.fillRect(cx - arm, py - 1, arm * 2, 2);
        ctx.fillRect(cx - 1, py - arm, 2, arm * 2);
      } else if (
        (kind === 'anti_air' && (enemy.telegraphTimer > 0 || enemy.state === 'anti_air_telegraph')) ||
        enemy.state === 'anti_air'
      ) {
        // v7.0 Bright pulsing upward crescent danger arc directly above the enemy's head!
        const arcCenterY = Math.round(enemy.y + 4);
        const baseRad = enemy.telegraphRadius
          ? Math.max(20, Math.min(44, enemy.telegraphRadius))
          : Math.max(20, Math.round(enemy.w * 0.7 + 10));
        const arcRadius = Math.round(baseRad + tp * 5);
        const innerRadius = Math.max(11, arcRadius - Math.round(7 + tp * 3));
        const arcStart = Math.PI * 1.14;
        const arcEnd = Math.PI * 1.86;

        // Tapered translucent crimson-orange upward crescent danger band
        ctx.fillStyle = '#FF2942';
        ctx.globalAlpha = 0.24 + 0.28 * tp;
        ctx.beginPath();
        ctx.arc(cx, arcCenterY, arcRadius, arcStart, arcEnd);
        ctx.arc(cx, arcCenterY + 3, innerRadius, arcEnd, arcStart, true);
        ctx.closePath();
        ctx.fill();

        // Outer bright pulsing crimson-white crescent cutting rim
        ctx.strokeStyle = flash || tp > 0.76 ? PALETTE.WHITE : '#FF3B1F';
        ctx.globalAlpha = 0.85 + 0.15 * tp;
        ctx.lineWidth = tp > 0.65 ? 2.6 : 2.0;
        ctx.beginPath();
        ctx.arc(cx, arcCenterY, arcRadius, arcStart, arcEnd);
        ctx.stroke();

        // Inner bright amber harmonic crescent arc
        ctx.strokeStyle = PALETTE.NEON_AMBER;
        ctx.globalAlpha = 0.7 + 0.28 * tp;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(cx, arcCenterY + 3, innerRadius, arcStart + 0.08, arcEnd - 0.08);
        ctx.stroke();

        // Stacked rising upward pixel chevrons (^^) surging directly over the enemy's head
        const riseOffset = Math.round(((time * 28) % 6) + tp * 4);
        for (let c = 0; c < 2; c++) {
          const cyPos = Math.round(enemy.y - 6 - c * 7 - riseOffset);
          const col =
            c === 1 && (flash || tp > 0.72)
              ? PALETTE.WHITE
              : c === 0
                ? PALETTE.NEON_AMBER
                : '#FF2942';
          ctx.fillStyle = col;
          ctx.globalAlpha = 0.84 + 0.16 * tp;
          ctx.fillRect(cx - 2, cyPos, 4, 2);
          ctx.fillRect(cx - 5, cyPos + 2, 3, 2);
          ctx.fillRect(cx + 2, cyPos + 2, 3, 2);
          ctx.fillRect(cx - 8, cyPos + 4, 3, 2);
          ctx.fillRect(cx + 5, cyPos + 4, 3, 2);
        }
      }
    }

    ctx.restore();
  }
}
