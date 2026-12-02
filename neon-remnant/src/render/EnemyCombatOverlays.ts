import {
  JUICE,
  PALETTE,
  PARRY_COUNTER_CONFIG,
  POISE_WAKEUP_DURATION,
} from '../core/Config';
import type {
  EnemySnapshot,
  EnemyType,
  Vec2,
} from '../types/game';

/**
 * v7.0 Poise Wakeup Hyperarmor (`poiseWakeupTimer > 0`):
 * Warm amber-gold armored aura shimmer behind enemy silhouette (paired with 1px amber silhouette outline).
 */
export function renderPoiseWakeupAura(
  ctx: CanvasRenderingContext2D,
  enemy: EnemySnapshot,
  cx: number,
  cy: number,
  time: number,
): void {
  const rem = enemy.poiseWakeupTimer ?? 0;
  if (rem <= 0) return;
  const maxDur = enemy.poiseWakeupMax || POISE_WAKEUP_DURATION;
  const ratio = Math.max(0, Math.min(1, rem / maxDur));
  const pulse = 0.5 + 0.5 * Math.sin(time * 18 + enemy.x * 0.05);
  const flicker = rem < 0.25 && Math.floor(time * 28) % 2 === 0 ? 0.45 : 1;
  const rx = enemy.w * 0.62 + 3.5 + pulse * 1.5;
  const ry = enemy.h * 0.56 + 3.5 + pulse * 1.2;

  ctx.save();

  // Soft amber-gold hyperarmor aura fill
  ctx.fillStyle = PALETTE.NEON_AMBER;
  ctx.globalAlpha = (0.12 + 0.08 * pulse) * flicker;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crisp armored amber-gold chamfered perimeter shimmer
  ctx.strokeStyle = PALETTE.SPIRE_GOLD;
  ctx.globalAlpha = (0.55 + 0.35 * pulse) * flicker;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let v = 0; v < 6; v++) {
    const ang = (Math.PI / 3) * v - Math.PI / 6;
    const vx = cx + Math.cos(ang) * (rx + 1);
    const vy = cy + Math.sin(ang) * (ry + 1);
    if (v === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
  ctx.stroke();

  // Orbiting gold-white armor sheen pips
  for (let k = 0; k < 3; k++) {
    const ang = time * 5.2 + (k * Math.PI * 2) / 3;
    const sx = Math.round(cx + Math.cos(ang) * (rx + 1));
    const sy = Math.round(cy + Math.sin(ang) * (ry * 0.78));
    ctx.fillStyle = k === 0 ? PALETTE.WHITE : PALETTE.NEON_AMBER;
    ctx.globalAlpha = (0.6 + 0.4 * ratio) * flicker;
    ctx.fillRect(sx - 1, sy - 1, 2, 2);
  }

  ctx.restore();
}

/**
 * v7.0 Cyber Ronin / Seraph-Prime 280ms `counter_windup` flash window:
 * Bright white-gold counter-charge flash arc + 4-point cross-star flash signaling the counter dodge window.
 */
export function renderCounterWindupFlash(
  ctx: CanvasRenderingContext2D,
  enemy: EnemySnapshot,
  cx: number,
  cy: number,
  time: number,
): void {
  const rem = enemy.counterWindupTimer ?? enemy.telegraphTimer ?? 0;
  const maxDur = enemy.counterWindupMax || PARRY_COUNTER_CONFIG.COUNTER_WINDUP_SEC;
  const p = maxDur > 0 ? Math.max(0, Math.min(1, 1 - rem / maxDur)) : 0.5;
  const isSeraph = enemy.type === 'boss_seraph';
  const rx = isSeraph ? 28 : 19;
  const ry = isSeraph ? 30 : 20;
  const flash = Math.floor(time * 42) % 2 === 0;
  const frontX = cx + enemy.facing * (isSeraph ? 10 : 7);

  ctx.save();
  ctx.translate(frontX, cy);
  ctx.scale(enemy.facing, 1);

  // 1. Wide radiant white-gold counter-charge crescent bloom
  ctx.strokeStyle = PALETTE.SPIRE_GOLD;
  ctx.globalAlpha = 0.42 + 0.38 * p;
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, -Math.PI * 0.48, Math.PI * 0.48);
  ctx.stroke();

  // 2. Blazing pure-white / gold counter flash arc
  ctx.strokeStyle = flash || p > 0.65 ? PALETTE.WHITE : PALETTE.SPIRE_GOLD;
  ctx.globalAlpha = 0.96;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx + 1, ry + 1, 0, -Math.PI * 0.46, Math.PI * 0.46);
  ctx.stroke();

  // 3. Contracting inner white-gold timing arc (visualizes exact 280ms dodge window!)
  const contractScale = 1 - p * 0.55;
  ctx.strokeStyle = PALETTE.WHITE;
  ctx.globalAlpha = 0.72 + 0.28 * p;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(
    0,
    0,
    Math.max(5, rx * contractScale),
    Math.max(6, ry * contractScale),
    0,
    -Math.PI * 0.42,
    Math.PI * 0.42,
  );
  ctx.stroke();

  // 4. Sharp 4-point white-gold counter glint cross at blade apex
  const armH = Math.round(10 + p * 14);
  const armV = Math.round(8 + p * 10);
  const gx = Math.round(rx * 0.85);
  ctx.fillStyle = PALETTE.SPIRE_GOLD;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(gx - armH, -2, armH * 2, 4);
  ctx.fillRect(gx - 2, -armV, 4, armV * 2);
  ctx.fillStyle = PALETTE.WHITE;
  ctx.globalAlpha = 1;
  ctx.fillRect(gx - armH + 2, -1, Math.max(4, armH * 2 - 4), 2);
  ctx.fillRect(gx - 1, -armV + 2, 2, Math.max(4, armV * 2 - 4));

  ctx.restore();
}

export function renderRiotShield(
  ctx: CanvasRenderingContext2D,
  enemy: EnemySnapshot,
  time: number,
  jitterX: number,
  jitterY: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(time * 9);
  const blockDuration = JUICE.RIOT_SHIELD_BLOCK_MS / 1000;
  const blockPulse =
    enemy.shieldBlockTimer && enemy.shieldBlockTimer > 0
      ? Math.max(0, Math.min(1, enemy.shieldBlockTimer / blockDuration))
      : 0;

  const frontX =
    enemy.facing > 0
      ? Math.round(enemy.x + enemy.w + 1 + jitterX)
      : Math.round(enemy.x - 6 + jitterX);
  const topY = Math.round(enemy.y - 2 + jitterY);
  const shieldH = Math.round(enemy.h + 2);
  const midY = topY + Math.floor(shieldH * 0.5);

  ctx.save();

  // Vivid electric blue/cyan impact flash pulse when shield absorbs a strike!
  if (blockPulse > 0) {
    const expand = Math.round((1 - blockPulse) * 6);
    // Wide electric blue energy flash halo
    ctx.fillStyle = '#29A8FF';
    ctx.globalAlpha = 0.35 + 0.45 * blockPulse;
    ctx.fillRect(
      frontX - 4 - expand,
      topY - 3 - Math.floor(expand * 0.5),
      13 + expand * 2,
      shieldH + 6 + expand,
    );

    // Expanding vertical cyan/white shock ripple bands along barrier
    const rippleY = Math.round((1 - blockPulse) * (shieldH * 0.52));
    ctx.fillStyle = PALETTE.NEON_CYAN;
    ctx.globalAlpha = 0.9 * blockPulse;
    ctx.fillRect(frontX - 2, midY - rippleY - 1, 9, 3);
    ctx.fillRect(frontX - 2, midY + rippleY - 1, 9, 3);

    // Crisp pixel hex-bracket sparks framing shield face
    const leadX = enemy.facing > 0 ? frontX + 6 + Math.round((1 - blockPulse) * 3) : frontX - 3 - Math.round((1 - blockPulse) * 3);
    ctx.fillStyle = PALETTE.WHITE;
    ctx.globalAlpha = 0.95 * blockPulse;
    ctx.fillRect(leadX, midY - 6, 2, 12);
    ctx.fillStyle = PALETTE.NEON_CYAN;
    ctx.fillRect(leadX + enemy.facing * 2, midY - 4, 2, 8);
  }

  // Translucent outer energy aura
  ctx.fillStyle = blockPulse > 0 ? '#48C8FF' : PALETTE.NEON_CYAN;
  ctx.globalAlpha = 0.24 + 0.14 * pulse + 0.32 * blockPulse;
  ctx.fillRect(frontX - 2, topY - 1, 9, shieldH + 2);

  // Core plasma barrier wall (flares blazing cyan-white on block!)
  ctx.globalAlpha = 0.85 + 0.15 * blockPulse;
  ctx.fillStyle = blockPulse > 0.55 ? PALETTE.WHITE : PALETTE.NEON_CYAN;
  ctx.fillRect(frontX, topY, 5, shieldH);

  // Leading specular white edge
  const specX = enemy.facing > 0 ? frontX + 3 : frontX;
  ctx.fillStyle = PALETTE.WHITE;
  ctx.globalAlpha = 0.92;
  ctx.fillRect(specX, topY + 2, 2, shieldH - 4);

  // Animated horizontal energy scanlines across the shield
  const scanOffset = Math.floor((time * (blockPulse > 0 ? 75 : 42)) % 8);
  ctx.fillStyle = blockPulse > 0 ? '#29A8FF' : PALETTE.WHITE;
  ctx.globalAlpha = 0.65;
  for (let sy = topY + scanOffset; sy < topY + shieldH - 2; sy += 8) {
    ctx.fillRect(frontX, sy, 5, 1);
  }

  // Emitter top/bottom metallic caps
  ctx.globalAlpha = 1;
  ctx.fillStyle = blockPulse > 0.4 ? PALETTE.WHITE : PALETTE.STEEL_LIGHT;
  ctx.fillRect(frontX - 1, topY - 1, 7, 3);
  ctx.fillRect(frontX - 1, topY + shieldH - 2, 7, 3);
  ctx.restore();
}

export function renderBossOverdriveAura(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  time: number,
  bossType: EnemyType = 'boss_v09',
): void {
  const pulse = 0.5 + 0.5 * Math.sin(time * 10);
  const primary =
    bossType === 'boss_chimera'
      ? PALETTE.ACID_GREEN
      : bossType === 'boss_seraph'
        ? PALETTE.SPIRE_GOLD
        : PALETTE.NEON_MAGENTA;
  const secondary =
    bossType === 'boss_chimera'
      ? PALETTE.REFINERY_PURPLE
      : bossType === 'boss_seraph'
        ? PALETTE.SPIRE_CRIMSON
        : PALETTE.WHITE;

  ctx.save();
  ctx.strokeStyle = primary;
  ctx.globalAlpha = 0.24 + 0.22 * pulse;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 31 + pulse * 5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = primary;
  ctx.globalAlpha = 0.1 + 0.08 * pulse;
  ctx.beginPath();
  ctx.arc(cx, cy, 29, 0, Math.PI * 2);
  ctx.fill();

  // Crackling overdrive sparks around Act Boss
  for (let i = 0; i < 6; i++) {
    const ang = time * 4.2 + (i * Math.PI * 2) / 6;
    const dist = 26 + Math.sin(time * 12 + i * 2) * 5;
    const sx = Math.round(cx + Math.cos(ang) * dist);
    const sy = Math.round(cy + Math.sin(ang) * dist);
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = i % 2 === 0 ? primary : secondary;
    ctx.fillRect(sx - 1, sy - 1, 3, 3);
  }
  ctx.restore();
}

export function renderParryStance(
  ctx: CanvasRenderingContext2D,
  enemy: EnemySnapshot,
  cx: number,
  cy: number,
  time: number,
): void {
  const isSeraph = enemy.type === 'boss_seraph';
  const primary = isSeraph ? PALETTE.SPIRE_GOLD : PALETTE.NEON_CYAN;
  const secondary = isSeraph ? PALETTE.SPIRE_CRIMSON : PALETTE.SPIRE_GOLD;
  const pulse = 0.5 + 0.5 * Math.sin(time * 18);
  const rx = isSeraph ? 24 : 15;
  const ry = isSeraph ? 26 : 16;
  const frontX = cx + enemy.facing * (isSeraph ? 10 : 6);

  ctx.save();
  ctx.translate(frontX, cy);
  ctx.scale(enemy.facing, 1);

  // Outer translucent crescent parry energy arc
  ctx.strokeStyle = primary;
  ctx.globalAlpha = 0.35 + 0.25 * pulse;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, -Math.PI * 0.44, Math.PI * 0.44);
  ctx.stroke();

  // Razor bright parry guard arc
  ctx.strokeStyle = pulse > 0.55 ? PALETTE.WHITE : primary;
  ctx.globalAlpha = 0.95;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, -Math.PI * 0.42, Math.PI * 0.42);
  ctx.stroke();

  // Sweeping specular gleam glint traveling along crescent edge
  const glintAng = Math.sin(time * 9) * 0.9;
  const gx = Math.round(Math.cos(glintAng) * rx);
  const gy = Math.round(Math.sin(glintAng) * ry);
  ctx.fillStyle = secondary;
  ctx.fillRect(gx - 3, gy - 1, 6, 2);
  ctx.fillRect(gx - 1, gy - 3, 2, 6);
  ctx.fillStyle = PALETTE.WHITE;
  ctx.fillRect(gx - 1, gy - 1, 2, 2);

  // v7.0 Sharp cross-glint blade flash right at parry guard focal point
  const crossPulse = 0.6 + 0.4 * Math.sin(time * 24);
  const cxGlint = Math.round(rx * 0.72);
  const armH = Math.round(7 + crossPulse * 5);
  const armV = Math.round(6 + crossPulse * 4);
  ctx.fillStyle = secondary;
  ctx.globalAlpha = 0.65 * crossPulse;
  ctx.fillRect(cxGlint - armH, -1, armH * 2, 3);
  ctx.fillRect(cxGlint - 1, -armV, 3, armV * 2);
  ctx.fillStyle = PALETTE.WHITE;
  ctx.globalAlpha = 0.96;
  ctx.fillRect(cxGlint - armH + 1, 0, Math.max(2, armH * 2 - 2), 1);
  ctx.fillRect(cxGlint, -armV + 1, 1, Math.max(2, armV * 2 - 2));
  // Crisp diagonal glint slash across blade guard
  ctx.strokeStyle = PALETTE.WHITE;
  ctx.globalAlpha = 0.55 * crossPulse;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cxGlint - 4, -4);
  ctx.lineTo(cxGlint + 4, 4);
  ctx.moveTo(cxGlint + 4, -4);
  ctx.lineTo(cxGlint - 4, 4);
  ctx.stroke();
  ctx.restore();
}

export function renderHealTether(
  ctx: CanvasRenderingContext2D,
  srcX: number,
  srcY: number,
  target: Vec2,
  time: number,
): void {
  const dx = target.x - srcX;
  const dy = target.y - srcY;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return;
  const pulse = 0.5 + 0.5 * Math.sin(time * 14);

  ctx.save();
  ctx.lineCap = 'round';

  // Subtle dark contrast backing so green healing beam pops cleanly on bright Spire tiles
  ctx.strokeStyle = 'rgba(5, 16, 12, 0.55)';
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(srcX, srcY);
  ctx.lineTo(target.x, target.y);
  ctx.stroke();

  // Outer emerald healing aura bloom
  ctx.strokeStyle = '#18FF8A';
  ctx.globalAlpha = 0.34 + 0.22 * pulse;
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(srcX, srcY);
  ctx.lineTo(target.x, target.y);
  ctx.stroke();

  // Crisp bright acid-emerald primary tether conduit
  ctx.strokeStyle = PALETTE.ACID_GREEN;
  ctx.globalAlpha = 0.92;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(srcX, srcY);
  ctx.lineTo(target.x, target.y);
  ctx.stroke();

  // Hot white-emerald pulsing inner filament
  ctx.strokeStyle = PALETTE.WHITE;
  ctx.globalAlpha = 0.45 + 0.4 * pulse;
  ctx.lineWidth = 0.9;
  ctx.setLineDash([6, 6]);
  ctx.lineDashOffset = -time * 42;
  ctx.beginPath();
  ctx.moveTo(srcX, srcY);
  ctx.lineTo(target.x, target.y);
  ctx.stroke();
  ctx.setLineDash([]);

  // Traveling high-contrast emerald-white healing '+' packets along tether
  const packetCount = dist > 90 ? 3 : 2;
  for (let k = 0; k < packetCount; k++) {
    const frac = (time * 1.55 + k / packetCount) % 1;
    const pxPos = Math.round(srcX + dx * frac);
    const pyPos = Math.round(srcY + dy * frac);
    ctx.fillStyle = PALETTE.BLACK;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(pxPos - 3, pyPos - 1, 7, 3);
    ctx.fillRect(pxPos - 1, pyPos - 3, 3, 7);
    ctx.fillStyle = '#18FF8A';
    ctx.globalAlpha = 0.95;
    ctx.fillRect(pxPos - 2, pyPos, 5, 1);
    ctx.fillRect(pxPos, pyPos - 2, 1, 5);
    ctx.fillStyle = PALETTE.WHITE;
    ctx.fillRect(pxPos, pyPos, 1, 1);
  }

  // Emitter & target pulsing emerald medical lock rings
  ctx.strokeStyle = '#18FF8A';
  ctx.globalAlpha = 0.65 + 0.3 * pulse;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(target.x, target.y, 12 + pulse * 3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.WHITE;
  ctx.globalAlpha = 0.9;
  ctx.fillRect(Math.round(target.x) - 2, Math.round(target.y) - 1, 5, 2);
  ctx.fillRect(Math.round(target.x) - 1, Math.round(target.y) - 2, 2, 5);
  ctx.restore();
}

export function renderFrostPulse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  progress: number,
  time: number,
): void {
  const p = Math.max(0, Math.min(1, progress));
  const radius = 12 + p * 76;
  const alpha = Math.max(0.1, (1 - p * 0.72) * 0.9);

  ctx.save();
  ctx.fillStyle = PALETTE.FROST_BLUE;
  ctx.globalAlpha = 0.12 * (1 - p);
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = PALETTE.FROST_BLUE;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = PALETTE.WHITE;
  ctx.globalAlpha = alpha * 0.85;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(4, radius - 3), 0, Math.PI * 2);
  ctx.stroke();

  // 6 frost diamond ticks on ring
  ctx.fillStyle = PALETTE.WHITE;
  for (let i = 0; i < 6; i++) {
    const ang = time * 1.8 + (i * Math.PI) / 3;
    ctx.fillRect(Math.round(cx + Math.cos(ang) * radius) - 1, Math.round(cy + Math.sin(ang) * radius) - 1, 3, 3);
  }
  ctx.restore();
}

export function renderSeraphWings(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  facing: 1 | -1,
  time: number,
): void {
  const flap = Math.sin(time * 5.2) * 4;
  const pulse = 0.5 + 0.5 * Math.sin(time * 12);

  ctx.save();
  ctx.translate(cx, cy - 6);
  for (const side of [-1, 1] as const) {
    ctx.save();
    ctx.scale(side * facing, 1);

    // 3 sweeping cyber-seraph light feathers per wing
    const feathers: ReadonlyArray<[number, number, number, number]> = [
      [10, -14, 38, -26 + flap],
      [12, -4, 44, -8 + flap * 0.7],
      [10, 6, 34, 10 + flap * 0.4],
    ];
    for (let i = 0; i < feathers.length; i++) {
      const [x0, y0, x1, y1] = feathers[i];
      ctx.fillStyle = PALETTE.SPIRE_CRIMSON;
      ctx.globalAlpha = 0.28 + 0.14 * pulse;
      ctx.beginPath();
      ctx.moveTo(x0, y0 - 4);
      ctx.lineTo(x1 + 4, y1);
      ctx.lineTo(x0 + 4, y0 + 6);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = PALETTE.SPIRE_GOLD;
      ctx.globalAlpha = 0.8 + 0.18 * pulse;
      ctx.beginPath();
      ctx.moveTo(x0, y0 - 2);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x0 + 3, y0 + 3);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = PALETTE.WHITE;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.moveTo(x0 + 2, y0 - 1);
      ctx.lineTo(x1 - 4, y1);
      ctx.lineTo(x0 + 3, y0 + 1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

export function renderPrismNodes(
  ctx: CanvasRenderingContext2D,
  nodes: readonly Vec2[],
  time: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(time * 14);
  ctx.save();
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const nx = Math.round(n.x);
    const ny = Math.round(n.y + Math.sin(time * 5 + i * 1.9) * 2);

    // Outer crimson-gold laser prism glow
    ctx.fillStyle = PALETTE.SPIRE_CRIMSON;
    ctx.globalAlpha = 0.26 + 0.2 * pulse;
    ctx.beginPath();
    ctx.arc(nx, ny, 9 + pulse * 2, 0, Math.PI * 2);
    ctx.fill();

    // Faceted glowing diamond crystal prism
    ctx.globalAlpha = 0.96;
    ctx.fillStyle = PALETTE.BLACK;
    ctx.beginPath();
    ctx.moveTo(nx, ny - 7);
    ctx.lineTo(nx + 6, ny);
    ctx.lineTo(nx, ny + 7);
    ctx.lineTo(nx - 6, ny);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = PALETTE.SPIRE_GOLD;
    ctx.beginPath();
    ctx.moveTo(nx, ny - 5);
    ctx.lineTo(nx + 4, ny);
    ctx.lineTo(nx, ny + 5);
    ctx.lineTo(nx - 4, ny);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = PALETTE.WHITE;
    ctx.fillRect(nx - 1, ny - 2, 2, 4);
  }
  ctx.restore();
}

export function renderBossStaggerOverload(
  ctx: CanvasRenderingContext2D,
  enemy: EnemySnapshot,
  cx: number,
  cy: number,
  bottomY: number,
  time: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(time * 28);
  const flicker = Math.floor(time * 30) % 3 !== 0;

  ctx.save();

  // 1. Pulsing white-gold overload vulnerability halo around kneeling Boss V-09
  ctx.strokeStyle = pulse > 0.5 ? PALETTE.WHITE : PALETTE.NEON_AMBER;
  ctx.globalAlpha = 0.35 + 0.35 * pulse;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 2, enemy.w * 0.62 + pulse * 3, enemy.h * 0.52 + pulse * 2, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 2. Jagged white-gold overload arcs crackling across shoulders & core
  for (let a = 0; a < 3; a++) {
    const baseAngle = time * 5.2 + a * 2.15;
    const x1 = cx + Math.cos(baseAngle) * 18;
    const y1 = cy - 10 + Math.sin(baseAngle * 1.3) * 14;
    const x2 = cx - Math.cos(baseAngle + 0.7) * 20;
    const y2 = cy + 6 + Math.cos(baseAngle * 1.7) * 14;
    const mx = (x1 + x2) * 0.5 + Math.sin(time * 65 + a * 4) * 7;
    const my = (y1 + y2) * 0.5 + Math.cos(time * 55 + a * 3) * 7;

    ctx.strokeStyle = PALETTE.NEON_AMBER;
    ctx.globalAlpha = 0.55 + 0.35 * pulse;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(mx, my);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.strokeStyle = PALETTE.WHITE;
    ctx.globalAlpha = 0.95;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // 3. Crisp horizontal mecha glitch-flicker scan slices across Boss chassis
  if (flicker) {
    for (let g = 0; g < 3; g++) {
      const gy = Math.round(enemy.y + 8 + ((Math.floor(time * 42) * 11 + g * 17) % Math.max(12, enemy.h - 14)));
      const gw = 14 + ((g * 9 + Math.floor(time * 32)) % 22);
      const gx = Math.round(cx - gw * 0.5 + Math.sin(time * 74 + g * 3) * 10);
      ctx.fillStyle = g === 0 ? PALETTE.WHITE : g === 1 ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN;
      ctx.globalAlpha = 0.65;
      ctx.fillRect(gx, gy, gw, 1);
    }
  }

  // 4. Knee-impact ground overload sparks + flashing white-gold stagger corner brackets
  ctx.globalAlpha = 0.85;
  for (let s = 0; s < 5; s++) {
    const sx = Math.round(cx + Math.sin(time * 24 + s * 1.9) * (enemy.w * 0.55));
    const sy = Math.round(bottomY - 2 - ((Math.floor(time * 48) + s * 7) % 18));
    ctx.fillStyle = s % 2 === 0 ? PALETTE.WHITE : PALETTE.NEON_AMBER;
    ctx.fillRect(sx, sy, 2, 2);
  }

  const bx = Math.round(enemy.x) - 5;
  const by = Math.round(enemy.y) - 2;
  const bw = Math.round(enemy.w) + 10;
  const bh = Math.round(enemy.h) + 6;
  ctx.fillStyle = pulse > 0.45 ? PALETTE.NEON_AMBER : PALETTE.WHITE;
  ctx.globalAlpha = 0.72 + 0.25 * pulse;
  // Top-left & top-right stagger target brackets
  ctx.fillRect(bx, by, 7, 2);
  ctx.fillRect(bx, by, 2, 7);
  ctx.fillRect(bx + bw - 7, by, 7, 2);
  ctx.fillRect(bx + bw - 2, by, 2, 7);
  // Bottom-left & bottom-right brackets
  ctx.fillRect(bx, by + bh - 2, 7, 2);
  ctx.fillRect(bx, by + bh - 7, 2, 7);
  ctx.fillRect(bx + bw - 7, by + bh - 2, 7, 2);
  ctx.fillRect(bx + bw - 2, by + bh - 7, 2, 7);

  ctx.restore();
}
