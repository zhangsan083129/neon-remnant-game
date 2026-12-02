import {
  PALETTE,
} from '../core/Config';
import type {
  VoltaicRollerBouncePreview,
} from '../types/game';

/**
 * v7.0 Unified Circle Skill Countdown Renderer:
 * Crisp fixed outer boundary ring + smoothly contracting or expanding inner countdown ring
 * so exact detonation / activation timing is instantaneously readable across all circle hazards.
 */
export function renderCountdownCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerRadius: number,
  progress: number,
  mode: 'contract' | 'expand' | 'dual',
  primaryColor: string,
  accentColor: string,
  time: number,
  innerEndRadius = 4,
): void {
  const p = Math.max(0, Math.min(1, progress));
  const urgent = p > 0.74;
  const flash = Math.floor(time * (18 + p * 36)) % 2 === 0;

  ctx.save();

  // Subtle translucent area fill
  ctx.fillStyle = primaryColor;
  ctx.globalAlpha = 0.08 + 0.14 * p;
  ctx.beginPath();
  ctx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
  ctx.fill();

  // 1. Crisp fixed outer boundary ring (exact hitbox perimeter)
  ctx.strokeStyle = urgent && flash ? PALETTE.WHITE : primaryColor;
  ctx.globalAlpha = 0.65 + 0.35 * p;
  ctx.lineWidth = urgent ? 2 : 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
  ctx.stroke();

  // Secondary crisp dashed boundary cadence ticks on outer perimeter
  ctx.strokeStyle = accentColor;
  ctx.globalAlpha = 0.45 + 0.35 * p;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(4, outerRadius - 2), time * 1.4, time * 1.4 + Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // 2. Smoothly contracting or expanding countdown inner ring
  if (mode === 'contract' || mode === 'dual') {
    const innerR = Math.max(innerEndRadius, outerRadius - p * (outerRadius - innerEndRadius));
    ctx.strokeStyle = urgent ? (flash ? PALETTE.WHITE : accentColor) : accentColor;
    ctx.globalAlpha = 0.75 + 0.25 * p;
    ctx.lineWidth = urgent ? 2.2 : 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (mode === 'expand' || mode === 'dual') {
    const expandR = innerEndRadius + p * (outerRadius - innerEndRadius);
    ctx.fillStyle = primaryColor;
    ctx.globalAlpha = 0.12 + 0.22 * p;
    ctx.beginPath();
    ctx.arc(cx, cy, expandR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = urgent && flash ? PALETTE.WHITE : primaryColor;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, expandR, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

export function renderDashFloorTrajectory(
  ctx: CanvasRenderingContext2D,
  startX: number,
  floorY: number,
  dir: 1 | -1,
  range: number,
  tp: number,
  color: string,
  time: number,
): void {
  const endX = startX + dir * range;
  const urgent = tp > 0.72;
  const flash = Math.floor(time * (20 + tp * 34)) % 2 === 0;

  ctx.save();

  // Semi-transparent horizontal gradient floor ribbon
  const grad = ctx.createLinearGradient(startX, floorY, endX, floorY);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.18, color);
  grad.addColorStop(0.92, color);
  grad.addColorStop(1, 'rgba(255,255,255,0.9)');

  ctx.fillStyle = grad;
  ctx.globalAlpha = 0.16 + 0.18 * tp;
  const rectX = dir > 0 ? startX : endX;
  ctx.fillRect(Math.round(rectX), floorY - 5, Math.round(range), 6);

  // Crisp ground baseline trajectory rail
  ctx.strokeStyle = urgent && flash ? PALETTE.WHITE : color;
  ctx.globalAlpha = 0.55 + 0.4 * tp;
  ctx.lineWidth = urgent ? 1.8 : 1.2;
  ctx.beginPath();
  ctx.moveTo(startX, floorY);
  ctx.lineTo(endX, floorY);
  ctx.stroke();

  // Subtle upper dashed lane edge
  ctx.globalAlpha = 0.32 + 0.25 * tp;
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(startX, floorY - 5);
  ctx.lineTo(endX - dir * 6, floorY - 5);
  ctx.stroke();
  ctx.setLineDash([]);

  // Animated marching directional chevrons along floor trajectory
  const stride = 26;
  const offset = (time * (75 + tp * 70)) % stride;
  ctx.fillStyle = urgent && flash ? PALETTE.WHITE : color;
  for (let dist = 10 + offset; dist < range - 10; dist += stride) {
    const cxPos = Math.round(startX + dir * dist);
    const frac = dist / range;
    ctx.globalAlpha = (0.45 + 0.45 * frac) * (0.7 + 0.3 * tp);
    ctx.fillRect(cxPos, floorY - 5, 2, 1);
    ctx.fillRect(cxPos + dir * 2, floorY - 4, 2, 2);
    ctx.fillRect(cxPos, floorY - 2, 2, 1);
  }

  // Crisp pointed arrowhead anchored at exact destination (endX, floorY)
  ctx.globalAlpha = 0.85 + 0.15 * tp;
  ctx.fillStyle = urgent && flash ? PALETTE.WHITE : color;
  ctx.beginPath();
  ctx.moveTo(endX + dir * 4, floorY - 2.5);
  ctx.lineTo(endX - dir * 5, floorY - 7);
  ctx.lineTo(endX - dir * 3, floorY - 2.5);
  ctx.lineTo(endX - dir * 5, floorY + 2);
  ctx.closePath();
  ctx.fill();

  // Vertical end-stop tick on floor
  ctx.fillStyle = PALETTE.WHITE;
  ctx.fillRect(Math.round(endX), floorY - 7, 1, 8);

  ctx.restore();
}

/**
 * v8.0 Voltaic Roller 2-Stage Real Raycast + Wall-Bounce Trajectory Telegraph:
 * 1. Solid gradient yellow primary charge lane & chevrons 100% across `primaryDistance` up to `wallBouncePoint` (or roll end).
 * 2. When `hasWallBounce && wallBouncePoint && bounceDistance > 0`:
 *    - High-visibility ⚡ diamond rebound marker directly at `wallBouncePoint`
 *    - Second amber-orange dashed rebound lane with reverse marching arrows extending `bounceDistance` along `bounceDir`!
 */
export function renderVoltaicRollerBouncePreview(
  ctx: CanvasRenderingContext2D,
  preview: VoltaicRollerBouncePreview,
  tp: number,
  time: number,
): void {
  const startX = preview.startX;
  const floorY = Math.round(preview.floorY) - 1;
  const dir = preview.primaryDir;
  const primaryDist = Math.max(4, preview.primaryDistance);
  const primaryEndX = preview.hasWallBounce && preview.wallBouncePoint
    ? preview.wallBouncePoint.x
    : startX + dir * primaryDist;

  const urgent = tp > 0.72;
  const flash = Math.floor(time * (22 + tp * 34)) % 2 === 0;
  const primaryColor = '#FFE047';
  const reboundColor = '#FF6B00';

  ctx.save();

  // --- STAGE 1: Solid Gradient Yellow Primary Charge Lane (100% across primaryDistance) ---
  const grad = ctx.createLinearGradient(startX, floorY, primaryEndX, floorY);
  grad.addColorStop(0, 'rgba(255, 224, 71, 0.12)');
  grad.addColorStop(0.18, primaryColor);
  grad.addColorStop(0.92, PALETTE.NEON_AMBER);
  grad.addColorStop(1, 'rgba(255, 255, 255, 0.95)');

  const rectLeft = Math.min(startX, primaryEndX);
  const rectWidth = Math.max(2, Math.abs(primaryEndX - startX));
  ctx.fillStyle = grad;
  ctx.globalAlpha = 0.22 + 0.22 * tp;
  ctx.fillRect(Math.round(rectLeft), floorY - 6, Math.round(rectWidth), 7);

  // Crisp solid yellow primary ground rail
  ctx.strokeStyle = urgent && flash ? PALETTE.WHITE : primaryColor;
  ctx.globalAlpha = 0.75 + 0.25 * tp;
  ctx.lineWidth = urgent ? 2.0 : 1.5;
  ctx.beginPath();
  ctx.moveTo(startX, floorY);
  ctx.lineTo(primaryEndX, floorY);
  ctx.stroke();

  // Crisp upper boundary line
  ctx.strokeStyle = PALETTE.NEON_AMBER;
  ctx.globalAlpha = 0.42 + 0.26 * tp;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(startX, floorY - 6);
  ctx.lineTo(primaryEndX, floorY - 6);
  ctx.stroke();

  // Marching yellow-white primary chevrons across full primaryDistance
  const stride = 24;
  const offset = (time * (88 + tp * 80)) % stride;
  ctx.fillStyle = urgent && flash ? PALETTE.WHITE : primaryColor;
  for (let dist = 8 + offset; dist < rectWidth - 8; dist += stride) {
    const cxPos = Math.round(startX + dir * dist);
    const frac = dist / Math.max(1, rectWidth);
    ctx.globalAlpha = (0.52 + 0.44 * frac) * (0.72 + 0.28 * tp);
    ctx.fillRect(cxPos, floorY - 6, 2, 1);
    ctx.fillRect(cxPos + dir * 2, floorY - 5, 2, 3);
    ctx.fillRect(cxPos, floorY - 2, 2, 1);
  }

  if (!preview.hasWallBounce || !preview.wallBouncePoint) {
    // No wall hit: crisp arrowhead at roll end
    ctx.globalAlpha = 0.88 + 0.12 * tp;
    ctx.fillStyle = urgent && flash ? PALETTE.WHITE : primaryColor;
    ctx.beginPath();
    ctx.moveTo(primaryEndX + dir * 4, floorY - 3);
    ctx.lineTo(primaryEndX - dir * 5, floorY - 8);
    ctx.lineTo(primaryEndX - dir * 3, floorY - 3);
    ctx.lineTo(primaryEndX - dir * 5, floorY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.WHITE;
    ctx.fillRect(Math.round(primaryEndX), floorY - 8, 1, 9);
    ctx.restore();
    return;
  }

  // --- STAGE 2: Amber-Orange Dashed Rebound Lane + Reverse Marching Arrows ---
  const bounceDir = preview.bounceDir ?? (dir === 1 ? -1 : 1);
  const bounceDist = Math.max(0, preview.bounceDistance ?? 0);
  const wpX = preview.wallBouncePoint.x;
  const wpY = Math.round(preview.wallBouncePoint.y) - 1;

  if (bounceDist > 4) {
    const bounceEndX = wpX + bounceDir * bounceDist;
    const bounceFloorY = wpY - 9; // Elevated slightly above primary lane so overlap stays 100% legible!

    // Translucent amber-orange rebound lane ribbon
    const bGrad = ctx.createLinearGradient(wpX, bounceFloorY, bounceEndX, bounceFloorY);
    bGrad.addColorStop(0, 'rgba(255, 107, 0, 0.55)');
    bGrad.addColorStop(0.75, 'rgba(255, 174, 0, 0.28)');
    bGrad.addColorStop(1, 'rgba(255, 107, 0, 0.08)');
    const bLeft = Math.min(wpX, bounceEndX);
    ctx.fillStyle = bGrad;
    ctx.globalAlpha = 0.28 + 0.2 * tp;
    ctx.fillRect(Math.round(bLeft), bounceFloorY - 4, Math.round(bounceDist), 6);

    // Dashed amber-orange rebound trajectory line
    ctx.strokeStyle = urgent && flash ? PALETTE.WHITE : reboundColor;
    ctx.globalAlpha = 0.78 + 0.22 * tp;
    ctx.lineWidth = urgent ? 1.8 : 1.4;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(wpX, bounceFloorY);
    ctx.lineTo(bounceEndX, bounceFloorY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Reverse-direction marching rebound chevrons along bounceDir!
    const bStride = 22;
    const bOffset = (time * (78 + tp * 72)) % bStride;
    ctx.fillStyle = urgent && flash ? PALETTE.WHITE : PALETTE.NEON_AMBER;
    for (let dist = 10 + bOffset; dist < bounceDist - 8; dist += bStride) {
      const rxPos = Math.round(wpX + bounceDir * dist);
      const frac = 1 - dist / Math.max(1, bounceDist);
      ctx.globalAlpha = (0.45 + 0.5 * frac) * (0.72 + 0.28 * tp);
      ctx.fillRect(rxPos, bounceFloorY - 4, 2, 1);
      ctx.fillRect(rxPos + bounceDir * 2, bounceFloorY - 3, 2, 2);
      ctx.fillRect(rxPos, bounceFloorY - 1, 2, 1);
    }

    // Rebound terminal arrowhead & floor drop marker
    ctx.fillStyle = urgent && flash ? PALETTE.WHITE : reboundColor;
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    ctx.moveTo(bounceEndX + bounceDir * 4, bounceFloorY - 1);
    ctx.lineTo(bounceEndX - bounceDir * 5, bounceFloorY - 5);
    ctx.lineTo(bounceEndX - bounceDir * 3, bounceFloorY - 1);
    ctx.lineTo(bounceEndX - bounceDir * 5, bounceFloorY + 3);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = reboundColor;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 2]);
    ctx.beginPath();
    ctx.moveTo(bounceEndX, bounceFloorY + 2);
    ctx.lineTo(bounceEndX, wpY + 1);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // --- HIGH-VISIBILITY ⚡ DIAMOND REBOUND MARKER AT wallBouncePoint ---
  const markX = Math.round(wpX - dir * 1);
  const markY = wpY - 6;
  const pulse = 0.5 + 0.5 * Math.sin(time * (28 + tp * 32));
  const rad = 7 + Math.round(pulse * 2);

  // Pulsing outer amber-yellow halo
  ctx.fillStyle = PALETTE.NEON_AMBER;
  ctx.globalAlpha = 0.34 + 0.26 * pulse;
  ctx.beginPath();
  ctx.moveTo(markX, markY - rad - 3);
  ctx.lineTo(markX + rad + 3, markY);
  ctx.lineTo(markX, markY + rad + 3);
  ctx.lineTo(markX - rad - 3, markY);
  ctx.closePath();
  ctx.fill();

  // Crisp black-backed gold-trimmed diamond marker
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.BLACK;
  ctx.beginPath();
  ctx.moveTo(markX, markY - rad - 1);
  ctx.lineTo(markX + rad + 1, markY);
  ctx.lineTo(markX, markY + rad + 1);
  ctx.lineTo(markX - rad - 1, markY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#331A00';
  ctx.beginPath();
  ctx.moveTo(markX, markY - rad + 1);
  ctx.lineTo(markX + rad - 1, markY);
  ctx.lineTo(markX, markY + rad - 1);
  ctx.lineTo(markX - rad + 1, markY);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = flash ? PALETTE.WHITE : primaryColor;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Crisp pixel ⚡ lightning bolt icon centered right inside the diamond!
  ctx.fillStyle = flash ? PALETTE.WHITE : primaryColor;
  ctx.fillRect(markX, markY - 4, 2, 2);
  ctx.fillRect(markX - 2, markY - 2, 4, 2);
  ctx.fillRect(markX - 1, markY, 4, 1);
  ctx.fillRect(markX, markY + 1, 2, 2);
  ctx.fillRect(markX - 1, markY + 3, 2, 1);
  ctx.fillStyle = PALETTE.WHITE;
  ctx.fillRect(markX - 1, markY - 1, 2, 2);

  ctx.restore();
}

export function renderLeapSlamLandingZone(
  ctx: CanvasRenderingContext2D,
  srcX: number,
  srcY: number,
  tx: number,
  ty: number,
  halfW: number,
  tp: number,
  color: string,
  time: number,
  showShockwaveArrows = false,
  shockwaveArrowSpan?: number,
): void {
  const urgent = tp > 0.72;
  const flash = Math.floor(time * (18 + tp * 34)) % 2 === 0;
  const rx = Math.round(tx);
  const ry = Math.round(ty);
  const hw = Math.round(halfW);

  ctx.save();

  // Subtle parabolic dashed trajectory preview arc from enemy to locked landing target
  const midX = (srcX + tx) * 0.5;
  const apexY = Math.min(srcY, ty) - Math.max(36, Math.abs(tx - srcX) * 0.32);
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.22 + 0.18 * tp;
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.moveTo(srcX, srcY);
  ctx.quadraticCurveTo(midX, apexY, tx, ty - 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Translucent shockwave landing zone strip on locked floor
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.14 + 0.2 * tp;
  ctx.fillRect(rx - hw, ry - 4, hw * 2, 5);
  ctx.fillStyle = urgent && flash ? PALETTE.WHITE : color;
  ctx.globalAlpha = 0.75 + 0.25 * tp;
  ctx.fillRect(rx - hw, ry - 1, hw * 2, 2);

  // Outer fixed double-bracket shockwave markers [ ... ]
  const drawBracketPair = (span: number, h: number, col: string, alpha: number): void => {
    ctx.fillStyle = col;
    ctx.globalAlpha = alpha;
    // Left '[' bracket
    ctx.fillRect(rx - span, ry - h, 2, h + 1);
    ctx.fillRect(rx - span, ry - h, 6, 2);
    ctx.fillRect(rx - span, ry - 1, 6, 2);
    // Right ']' bracket
    ctx.fillRect(rx + span - 2, ry - h, 2, h + 1);
    ctx.fillRect(rx + span - 6, ry - h, 6, 2);
    ctx.fillRect(rx + span - 6, ry - 1, 6, 2);
  };

  // Fixed outer bracket marking full shockwave landing width
  drawBracketPair(hw, 11, urgent && flash ? PALETTE.WHITE : color, 0.9);

  // Smoothly converging inner bracket pair signaling exact impact moment!
  const innerSpan = Math.max(8, Math.round(hw - tp * (hw - 8)));
  drawBracketPair(innerSpan, 8, PALETTE.WHITE, 0.55 + 0.45 * tp);

  // v8.0 Boss Leap Slam Outward Shockwave Warning Arrows (`<<` and `>>`) spanning `shockwaveArrowSpan` beyond brackets!
  if (showShockwaveArrows) {
    const span = Math.max(18, Math.round(shockwaveArrowSpan ?? 49));
    const leftStart = rx - hw;
    const rightStart = rx + hw;
    const leftEnd = leftStart - span;
    const rightEnd = rightStart + span;
    const wavePulse = (time * (3.2 + tp * 2.2)) % 1;

    // Dashed outward floor shockwave rails on left & right wings
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.42 + 0.32 * tp;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(leftStart - 2, ry - 1);
    ctx.lineTo(leftEnd, ry - 1);
    ctx.moveTo(rightStart + 2, ry - 1);
    ctx.lineTo(rightEnd, ry - 1);
    ctx.stroke();
    ctx.setLineDash([]);

    // Subtle gradient warning floor wings
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.1 + 0.14 * tp;
    ctx.fillRect(leftEnd, ry - 4, span, 4);
    ctx.fillRect(rightStart, ry - 4, span, 4);

    // End-stop shockwave outer limit ticks
    ctx.fillStyle = urgent && flash ? PALETTE.WHITE : color;
    ctx.globalAlpha = 0.78 + 0.22 * tp;
    ctx.fillRect(leftEnd, ry - 7, 1, 8);
    ctx.fillRect(rightEnd - 1, ry - 7, 1, 8);

    // Outward-pulsing `<<` (left) and `>>` (right) chevron arrow pairs racing outward across `span`!
    const drawChevron = (ax: number, ay: number, dir: -1 | 1, col: string, alpha: number): void => {
      ctx.fillStyle = col;
      ctx.globalAlpha = alpha;
      ctx.fillRect(ax, ay - 3, 2, 1);
      ctx.fillRect(ax + dir * 2, ay - 2, 2, 1);
      ctx.fillRect(ax + dir * 3, ay - 1, 2, 2);
      ctx.fillRect(ax + dir * 2, ay + 1, 2, 1);
      ctx.fillRect(ax, ay + 2, 2, 1);
    };

    const arrowCount = 3;
    const step = Math.max(10, Math.floor((span - 8) / arrowCount));
    for (let a = 0; a < arrowCount; a++) {
      const shift = Math.round(wavePulse * step);
      const dist = 6 + a * step + shift;
      if (dist > span - 3) continue;
      const fade = Math.max(0.25, 1 - dist / span);
      const col = (urgent && flash) || a === 0 ? PALETTE.WHITE : color;
      const alpha = (0.55 + 0.45 * tp) * fade;
      // Left outward `<`
      drawChevron(leftStart - dist, ry - 6, -1, col, alpha);
      // Right outward `>`
      drawChevron(rightStart + dist, ry - 6, 1, col, alpha);
    }
  }

  // Downward landing chevron pulsing above landing target center
  const drop = Math.round(((time * 32) % 6) + tp * 3);
  const cyPos = ry - 18 + drop;
  ctx.fillStyle = urgent && flash ? PALETTE.WHITE : color;
  ctx.globalAlpha = 0.78 + 0.22 * tp;
  ctx.fillRect(rx - 5, cyPos, 10, 2);
  ctx.fillRect(rx - 3, cyPos + 2, 6, 2);
  ctx.fillRect(rx - 1, cyPos + 4, 2, 2);

  ctx.restore();
}

export function renderGravityCastPreview(
  ctx: CanvasRenderingContext2D,
  srcX: number,
  srcY: number,
  gx: number,
  gy: number,
  radius: number,
  progress: number,
  time: number,
): void {
  const p = Math.max(0, Math.min(1, progress));
  const dx = gx - srcX;
  const dy = gy - srcY;
  const dist = Math.hypot(dx, dy);

  ctx.save();

  // 1. Glowing purple energy tether line from Gravity Weaver to locked well center
  if (dist > 4) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = PALETTE.REFINERY_PURPLE;
    ctx.globalAlpha = 0.28 + 0.22 * p;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(srcX, srcY);
    ctx.lineTo(gx, gy);
    ctx.stroke();

    ctx.strokeStyle = p > 0.78 ? PALETTE.WHITE : '#D8A6FF';
    ctx.globalAlpha = 0.8 + 0.2 * p;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    ctx.moveTo(srcX, srcY);
    ctx.lineTo(gx, gy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Traveling violet-white charge pulse nodes racing down the tether
    for (let k = 0; k < 2; k++) {
      const frac = (time * 2.4 + k * 0.5) % 1;
      const pxPos = Math.round(srcX + dx * frac);
      const pyPos = Math.round(srcY + dy * frac);
      ctx.fillStyle = PALETTE.WHITE;
      ctx.globalAlpha = 0.92;
      ctx.fillRect(pxPos - 1, pyPos - 1, 3, 3);
    }
  }

  // 2. Unified Circle Visual Language: fixed outer circle + 0.85s contracting inner countdown ring
  renderCountdownCircle(
    ctx,
    gx,
    gy,
    radius,
    p,
    'contract',
    PALETTE.REFINERY_PURPLE,
    '#D8A6FF',
    time,
    4,
  );

  // Central lock diamond at (gx, gy)
  ctx.fillStyle = p > 0.75 ? PALETTE.WHITE : '#D8A6FF';
  ctx.globalAlpha = 0.85;
  ctx.fillRect(Math.round(gx) - 2, Math.round(gy) - 2, 4, 4);

  ctx.restore();
}

export function renderFrostChargeRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  startRadius: number,
  endRadius: number,
  progress: number,
  time: number,
): void {
  const p = Math.max(0, Math.min(1, progress));
  const curR = Math.max(endRadius, startRadius - p * (startRadius - endRadius));
  const urgent = p > 0.75;
  const flash = Math.floor(time * (20 + p * 32)) % 2 === 0;

  ctx.save();

  // Fixed outer rune boundary ring (54px)
  renderCountdownCircle(
    ctx,
    cx,
    cy,
    startRadius,
    p,
    'contract',
    PALETTE.FROST_BLUE,
    PALETTE.WHITE,
    time,
    endRadius,
  );

  // 6 rotating ice-blue crystalline rune facets contracting smoothly from 54px -> 14px
  const rot = time * (2.2 + p * 3.5);
  for (let i = 0; i < 6; i++) {
    const ang = rot + (i * Math.PI) / 3;
    const fx = Math.round(cx + Math.cos(ang) * curR);
    const fy = Math.round(cy + Math.sin(ang) * curR);
    ctx.fillStyle = urgent && flash ? PALETTE.WHITE : PALETTE.FROST_BLUE;
    ctx.globalAlpha = 0.85 + 0.15 * p;
    ctx.fillRect(fx - 2, fy - 1, 5, 3);
    ctx.fillRect(fx - 1, fy - 2, 3, 5);
    ctx.fillStyle = PALETTE.WHITE;
    ctx.fillRect(fx, fy, 1, 1);

    // Faint inward ice-crystal spokes linking outer ring -> contracting rune ring
    const ox = cx + Math.cos(ang) * startRadius;
    const oy = cy + Math.sin(ang) * startRadius;
    ctx.strokeStyle = PALETTE.FROST_BLUE;
    ctx.globalAlpha = 0.22 + 0.2 * p;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(fx, fy);
    ctx.stroke();
  }

  ctx.restore();
}

export function renderCanopyDischargeDome(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  radiusX: number,
  height: number,
  progress: number,
  isActive: boolean,
  time: number,
): void {
  const p = Math.max(0, Math.min(1, progress));
  const urgent = p > 0.7 || isActive;
  const flash = Math.floor(time * (22 + p * 34)) % 2 === 0;

  ctx.save();

  // 1. Semicircular translucent cyan-violet electric dome backdrop above V-09
  ctx.fillStyle = isActive ? PALETTE.NEON_CYAN : PALETTE.REFINERY_PURPLE;
  ctx.globalAlpha = isActive ? 0.28 + 0.14 * (flash ? 1 : 0) : 0.09 + 0.18 * p;
  ctx.beginPath();
  ctx.ellipse(cx, baseY, radiusX, height, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();

  // 2. Electric dome grid: 3 concentric semicircular arcs + 5 radial meridian grid struts
  const arcFracs = [1.0, 0.72, 0.44];
  for (let i = 0; i < arcFracs.length; i++) {
    const f = arcFracs[i];
    ctx.strokeStyle =
      i === 0
        ? urgent && flash
          ? PALETTE.WHITE
          : PALETTE.NEON_CYAN
        : PALETTE.REFINERY_PURPLE;
    ctx.globalAlpha = (i === 0 ? 0.75 + 0.25 * p : 0.3 + 0.28 * p) * (isActive ? 1 : 0.9);
    ctx.lineWidth = i === 0 ? (urgent ? 2.2 : 1.6) : 1;
    if (i > 0 && !isActive) {
      ctx.setLineDash([4, 3]);
    }
    ctx.beginPath();
    ctx.ellipse(cx, baseY, radiusX * f, height * f, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Radial dome grid meridians
  ctx.strokeStyle = PALETTE.NEON_CYAN;
  ctx.globalAlpha = 0.26 + 0.3 * p;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let m = 1; m <= 5; m++) {
    const ang = Math.PI + (m / 6) * Math.PI;
    ctx.moveTo(cx, baseY);
    ctx.lineTo(cx + Math.cos(ang) * radiusX, baseY + Math.sin(ang) * height);
  }
  ctx.stroke();

  // 3. Expanding charge timing dome arc matching exact discharge progress (0 -> 1)
  if (!isActive) {
    const waveFrac = Math.max(0.18, p);
    ctx.strokeStyle = urgent && flash ? PALETTE.WHITE : '#82F8FF';
    ctx.globalAlpha = 0.72 + 0.28 * p;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, baseY, radiusX * waveFrac, height * waveFrac, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }

  // 4. Crackling cyan-violet-white electric lightning arcs across dome rim as charge builds / discharges
  if (p > 0.42 || isActive) {
    const arcCount = isActive ? 5 : 3;
    ctx.strokeStyle = flash ? PALETTE.WHITE : PALETTE.NEON_CYAN;
    ctx.globalAlpha = isActive ? 0.95 : 0.55 + 0.45 * p;
    ctx.lineWidth = isActive ? 1.8 : 1.2;
    for (let k = 0; k < arcCount; k++) {
      const a1 = Math.PI + 0.14 + (k / arcCount) * (Math.PI - 0.28);
      const a2 = a1 + 0.42;
      const am = (a1 + a2) * 0.5;
      const jit = Math.sin(time * 68 + k * 4.3) * 6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a1) * radiusX, baseY + Math.sin(a1) * height);
      ctx.lineTo(
        cx + Math.cos(am) * (radiusX + jit),
        baseY + Math.sin(am) * (height + jit),
      );
      ctx.lineTo(cx + Math.cos(a2) * radiusX, baseY + Math.sin(a2) * height);
      ctx.stroke();
    }
  }

  // Base horizon containment bar
  ctx.fillStyle = urgent && flash ? PALETTE.WHITE : PALETTE.NEON_CYAN;
  ctx.globalAlpha = 0.65 + 0.3 * p;
  ctx.fillRect(Math.round(cx - radiusX), baseY - 1, Math.round(radiusX * 2), 2);

  ctx.restore();
}
