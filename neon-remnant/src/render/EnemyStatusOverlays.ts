import {
  ELITE_AFFIX_DEFS,
  PALETTE,
} from '../core/Config';
import type {
  EnemySnapshot,
  Vec2,
} from '../types/game';
import { renderCountdownCircle } from './TelegraphWorldRenderer';

export function renderAcidIndicator(
  ctx: CanvasRenderingContext2D,
  enemy: EnemySnapshot,
  time: number,
): void {
  ctx.save();
  // Subtle acid green flicker rim
  ctx.strokeStyle = PALETTE.ACID_GREEN;
  ctx.globalAlpha = 0.45 + 0.3 * Math.sin(time * 16);
  ctx.lineWidth = 1;
  ctx.strokeRect(
    Math.round(enemy.x) + 0.5,
    Math.round(enemy.y) + 0.5,
    Math.round(enemy.w) - 1,
    Math.round(enemy.h) - 1,
  );

  // Rising toxic acid bubbles
  ctx.fillStyle = PALETTE.ACID_GREEN;
  ctx.globalAlpha = 0.9;
  for (let i = 0; i < 4; i++) {
    const bx = Math.round(enemy.x + ((i * 7 + Math.sin(time * 6 + i) * 4 + enemy.w) % enemy.w));
    const by = Math.round(enemy.y + enemy.h - ((time * 28 + i * 9) % (enemy.h + 6)));
    ctx.fillRect(bx, by, 2, 2);
  }
  ctx.restore();
}

export function renderEnemyMiniHpBar(
  ctx: CanvasRenderingContext2D,
  enemy: EnemySnapshot,
  cx: number,
  time: number,
): void {
  const barW = Math.max(24, Math.min(36, Math.round(enemy.w + 6)));
  const barH = 4;
  const hasPoise = Boolean(enemy.showPoiseBar && enemy.maxPoise && enemy.maxPoise > 0);
  const bx = Math.round(cx - barW * 0.5);
  const by = Math.round(enemy.y) - (hasPoise ? 11 : 8);
  const ratio = Math.max(0, Math.min(1, enemy.hp / Math.max(1, enemy.maxHp)));

  ctx.save();
  ctx.fillStyle = PALETTE.BLACK;
  ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
  ctx.fillStyle = PALETTE.STEEL_DARK;
  ctx.fillRect(bx, by, barW, barH);
  ctx.fillStyle = enemy.eliteAffix
    ? ELITE_AFFIX_DEFS[enemy.eliteAffix].color
    : PALETTE.NEON_MAGENTA;
  ctx.fillRect(bx, by, Math.ceil(barW * ratio), barH);
  ctx.fillStyle = PALETTE.WHITE;
  ctx.globalAlpha = 0.35;
  ctx.fillRect(bx, by, Math.ceil(barW * ratio), 1);
  ctx.globalAlpha = 1;

  // Small cyan pip next to bar when riot shield or Aegis barrier is active
  if (enemy.shieldActive || enemy.aegisShielded) {
    ctx.fillStyle = enemy.aegisShielded ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN;
    ctx.fillRect(bx + barW + 2, by, 3, barH);
  }

  // v4.0 Crisp 2px white poise gauge directly underneath the HP bar
  if (hasPoise && enemy.maxPoise) {
    const poiseY = by + barH + 1;
    const poiseBroken = (enemy.poiseBrokenTimer ?? 0) > 0;
    const poiseRatio = Math.max(0, Math.min(1, (enemy.poise ?? enemy.maxPoise) / enemy.maxPoise));

    ctx.fillStyle = PALETTE.BLACK;
    ctx.fillRect(bx - 1, poiseY - 1, barW + 2, 4);
    ctx.fillStyle = PALETTE.STEEL_DARK;
    ctx.fillRect(bx, poiseY, barW, 2);

    if (poiseBroken) {
      const stunPulse = 0.5 + 0.5 * Math.sin(time * 28);
      ctx.fillStyle = stunPulse > 0.5 ? '#FF3838' : PALETTE.NEON_AMBER;
      ctx.fillRect(bx, poiseY, barW, 2);
    } else if ((enemy.poiseWakeupTimer ?? 0) > 0) {
      // v7.0 Amber-gold hyperarmor shimmer on poise bar during wakeup protection
      const armorPulse = 0.5 + 0.5 * Math.sin(time * 22);
      ctx.fillStyle = armorPulse > 0.55 ? PALETTE.SPIRE_GOLD : PALETTE.NEON_AMBER;
      ctx.fillRect(bx, poiseY, Math.max(1, Math.round(barW * poiseRatio)), 2);
    } else if (poiseRatio > 0) {
      const fillW = Math.max(1, Math.round(barW * poiseRatio));
      ctx.fillStyle = poiseRatio < 0.3 && Math.floor(time * 18) % 2 === 0 ? PALETTE.NEON_AMBER : PALETTE.WHITE;
      ctx.fillRect(bx, poiseY, fillW, 2);
    }
  }

  // v4.0 Small elite crown / diamond icon centered above the HP bar
  if (enemy.eliteAffix) {
    const affixColor = ELITE_AFFIX_DEFS[enemy.eliteAffix].color;
    const pulse = 0.5 + 0.5 * Math.sin(time * 10);
    const crownY = by - 7;
    ctx.fillStyle = PALETTE.BLACK;
    ctx.fillRect(cx - 5, crownY - 1, 10, 6);
    ctx.fillStyle = affixColor;
    ctx.fillRect(cx - 4, crownY + 2, 8, 2);
    ctx.fillRect(cx - 4, crownY, 2, 2);
    ctx.fillRect(cx - 1, crownY - 1, 2, 3);
    ctx.fillRect(cx + 2, crownY, 2, 2);
    ctx.fillStyle = pulse > 0.55 ? PALETTE.WHITE : PALETTE.NEON_AMBER;
    ctx.fillRect(cx - 1, crownY + 2, 2, 1);
  }

  ctx.restore();
}

export function renderEliteAura(
  ctx: CanvasRenderingContext2D,
  enemy: EnemySnapshot,
  cx: number,
  cy: number,
  time: number,
): void {
  if (!enemy.eliteAffix) return;
  const color = ELITE_AFFIX_DEFS[enemy.eliteAffix].color;
  const pulse = 0.5 + 0.5 * Math.sin(time * 8.5 + enemy.x * 0.03);
  const rx = enemy.w * 0.62 + 3 + pulse * 2.5;
  const ry = enemy.h * 0.56 + 3 + pulse * 2;

  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.1 + 0.08 * pulse;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.42 + 0.34 * pulse;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx + 1, ry + 1, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Rising affix energy sparks
  for (let i = 0; i < 4; i++) {
    const ang = time * 3.8 + (i * Math.PI * 2) / 4;
    const sx = Math.round(cx + Math.cos(ang) * (rx - 1));
    const sy = Math.round(enemy.y + enemy.h - ((time * 26 + i * 8) % (enemy.h + 8)));
    ctx.fillStyle = i % 2 === 0 ? color : PALETTE.WHITE;
    ctx.globalAlpha = 0.72 + 0.25 * pulse;
    ctx.fillRect(sx, sy, 2, 2);
  }

  // v5.0 Vampiric affix crimson overhead halo & blood-siphon orbiting orbs
  if (enemy.eliteAffix === 'vampiric') {
    const haloY = Math.round(enemy.y) - 3;
    ctx.strokeStyle = '#FF2255';
    ctx.globalAlpha = 0.65 + 0.3 * pulse;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(cx, haloY, enemy.w * 0.45 + 3, 3.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    for (let v = 0; v < 2; v++) {
      const ang = time * 5.2 + v * Math.PI;
      const ox = Math.round(cx + Math.cos(ang) * (rx + 2));
      const oy = Math.round(cy + Math.sin(ang) * (ry * 0.5));
      ctx.fillStyle = '#FF2255';
      ctx.fillRect(ox - 2, oy - 2, 4, 4);
      ctx.fillStyle = PALETTE.WHITE;
      ctx.fillRect(ox - 1, oy - 1, 2, 2);
    }
  } else if (enemy.eliteAffix === 'frost_matrix') {
    // Subtle crystalline ice diamond ticks framing Frost Matrix elite
    ctx.fillStyle = PALETTE.FROST_BLUE;
    ctx.globalAlpha = 0.8 + 0.2 * pulse;
    ctx.fillRect(Math.round(cx - rx - 2), Math.round(cy - 1), 3, 3);
    ctx.fillRect(Math.round(cx + rx - 1), Math.round(cy - 1), 3, 3);
  }
  ctx.restore();
}

export function renderVolatileCountdown(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  progress: number,
  time: number,
): void {
  const vp = Math.max(0, Math.min(1, progress));
  const maxR = 64;
  const flash = Math.floor(time * (18 + vp * 36)) % 2 === 0;

  // v7.0 Unified Circle Visual Language: fixed 64px outer boundary + smoothly contracting & expanding countdown rings
  renderCountdownCircle(
    ctx,
    cx,
    cy,
    maxR,
    vp,
    'dual',
    PALETTE.NEON_MAGENTA,
    PALETTE.WHITE,
    time,
    8,
  );

  ctx.save();
  // Hot flashing unstable core crosshair
  ctx.fillStyle = flash ? PALETTE.WHITE : PALETTE.NEON_MAGENTA;
  ctx.globalAlpha = 0.9;
  const arm = Math.round(6 + vp * 10);
  ctx.fillRect(cx - arm, cy - 1, arm * 2, 2);
  ctx.fillRect(cx - 1, cy - arm, 2, arm * 2);
  ctx.restore();
}

export function renderAegisTethers(
  ctx: CanvasRenderingContext2D,
  srcX: number,
  srcY: number,
  targets: readonly Vec2[],
  time: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(time * 15);
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < targets.length; i++) {
    const t = targets[i];
    const dx = t.x - srcX;
    const dy = t.y - srcY;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) continue;

    // Subtle dark contrast backing so shield tether pops clearly across all biomes
    ctx.strokeStyle = 'rgba(5, 10, 20, 0.5)';
    ctx.globalAlpha = 0.62;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(srcX, srcY);
    ctx.lineTo(t.x, t.y);
    ctx.stroke();

    // Outer translucent cyan tether bloom
    ctx.strokeStyle = PALETTE.NEON_CYAN;
    ctx.globalAlpha = 0.3 + 0.2 * pulse;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(srcX, srcY);
    ctx.lineTo(t.x, t.y);
    ctx.stroke();

    // Core alternating cyan-gold energy conduit
    ctx.strokeStyle = i % 2 === 0 ? PALETTE.NEON_CYAN : PALETTE.NEON_AMBER;
    ctx.globalAlpha = 0.85 + 0.15 * pulse;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(srcX, srcY);
    ctx.lineTo(t.x, t.y);
    ctx.stroke();

    // Crisp animated white-cyan energy pulse dash streaming pylon -> ally
    ctx.strokeStyle = PALETTE.WHITE;
    ctx.globalAlpha = 0.55 + 0.35 * pulse;
    ctx.lineWidth = 0.9;
    ctx.setLineDash([5, 7]);
    ctx.lineDashOffset = -time * 48;
    ctx.beginPath();
    ctx.moveTo(srcX, srcY);
    ctx.lineTo(t.x, t.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Traveling white-gold shield pulse packets from pylon -> ally
    const packetCount = dist > 95 ? 2 : 1;
    for (let k = 0; k < packetCount; k++) {
      const frac = (time * 1.9 + i * 0.27 + k / packetCount) % 1;
      const pxPos = Math.round(srcX + dx * frac);
      const pyPos = Math.round(srcY + dy * frac);
      ctx.fillStyle = PALETTE.NEON_AMBER;
      ctx.globalAlpha = 0.92;
      ctx.fillRect(pxPos - 2, pyPos - 2, 5, 5);
      ctx.fillStyle = PALETTE.WHITE;
      ctx.fillRect(pxPos - 1, pyPos - 1, 3, 3);
    }

    // Target lock diamond + subtle pulse ring on shielded ally
    ctx.strokeStyle = PALETTE.NEON_CYAN;
    ctx.globalAlpha = 0.55 + 0.35 * pulse;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(t.x, t.y, 10 + pulse * 2.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.NEON_AMBER;
    ctx.globalAlpha = 0.95;
    ctx.fillRect(Math.round(t.x) - 2, Math.round(t.y) - 2, 4, 4);
  }
  ctx.restore();
}

export function renderAegisHexShield(
  ctx: CanvasRenderingContext2D,
  enemy: EnemySnapshot,
  cx: number,
  cy: number,
  time: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(time * 10 + enemy.x * 0.04);
  const rx = enemy.w * 0.68 + 4;
  const ry = enemy.h * 0.6 + 4;

  ctx.save();
  ctx.beginPath();
  for (let v = 0; v < 6; v++) {
    const ang = (Math.PI / 3) * v - Math.PI / 6;
    const vx = cx + Math.cos(ang) * rx;
    const vy = cy + Math.sin(ang) * ry;
    if (v === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();

  // Translucent cyan energy barrier fill
  ctx.fillStyle = PALETTE.NEON_CYAN;
  ctx.globalAlpha = 0.13 + 0.08 * pulse;
  ctx.fill();

  // Crisp outer cyan hex rim
  ctx.strokeStyle = PALETTE.NEON_CYAN;
  ctx.globalAlpha = 0.72 + 0.24 * pulse;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Gold vertex node accents & rotating hex spark
  ctx.fillStyle = PALETTE.NEON_AMBER;
  ctx.globalAlpha = 0.9;
  for (let v = 0; v < 6; v++) {
    const ang = (Math.PI / 3) * v - Math.PI / 6;
    const vx = Math.round(cx + Math.cos(ang) * rx);
    const vy = Math.round(cy + Math.sin(ang) * ry);
    ctx.fillRect(vx - 1, vy - 1, 2, 2);
  }

  const orbitAng = time * 4.5;
  ctx.fillStyle = PALETTE.WHITE;
  ctx.fillRect(
    Math.round(cx + Math.cos(orbitAng) * rx) - 1,
    Math.round(cy + Math.sin(orbitAng) * ry) - 1,
    2,
    2,
  );
  ctx.restore();
}

/**
 * v6.0 Renders a crackling crimson-amber super-armor shield outline, overhead anti-pogo crest,
 * and jagged electric sparks around an enemy with active `antiAirOverloadTimer > 0`.
 */
export function renderAntiAirOverloadShield(
  ctx: CanvasRenderingContext2D,
  enemy: EnemySnapshot,
  cx: number,
  cy: number,
  time: number,
): void {
  const rem = enemy.antiAirOverloadTimer ?? 0;
  if (rem <= 0) return;

  const pulse = 0.5 + 0.5 * Math.sin(time * 24 + enemy.x * 0.06);
  const flicker = rem < 0.28 && Math.floor(time * 32) % 2 === 0 ? 0.45 : 1;
  const rx = enemy.w * 0.64 + 4 + pulse * 1.5;
  const ry = enemy.h * 0.58 + 4 + pulse * 1.2;

  ctx.save();
  // Octagonal crimson-amber super-armor energy hull
  ctx.beginPath();
  for (let v = 0; v < 8; v++) {
    const ang = (Math.PI / 4) * v - Math.PI / 8;
    const vx = cx + Math.cos(ang) * rx;
    const vy = cy + Math.sin(ang) * ry;
    if (v === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();

  ctx.fillStyle = '#FF2942';
  ctx.globalAlpha = (0.14 + 0.1 * pulse) * flicker;
  ctx.fill();

  // Outer crimson super-armor barrier rim
  ctx.strokeStyle = '#FF2942';
  ctx.globalAlpha = (0.78 + 0.22 * pulse) * flicker;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Inner bright amber-gold electric trim
  ctx.strokeStyle = pulse > 0.65 ? PALETTE.WHITE : PALETTE.NEON_AMBER;
  ctx.globalAlpha = (0.68 + 0.28 * pulse) * flicker;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Reinforced spiky crimson-amber anti-pogo arc crowning the top of the enemy
  const crownY = Math.round(enemy.y - 4);
  ctx.fillStyle = PALETTE.NEON_AMBER;
  ctx.globalAlpha = 0.9 * flicker;
  ctx.fillRect(cx - 9, crownY, 18, 2);
  ctx.fillStyle = '#FF2942';
  ctx.fillRect(cx - 8, crownY - 2, 3, 2);
  ctx.fillRect(cx - 1, crownY - 3, 3, 3);
  ctx.fillRect(cx + 6, crownY - 2, 3, 2);

  // Crackling jagged crimson-amber sparks & micro-arcs around perimeter
  ctx.strokeStyle = pulse > 0.5 ? PALETTE.NEON_AMBER : '#FF2942';
  ctx.lineWidth = 1.1;
  ctx.globalAlpha = 0.85 * flicker;
  for (let k = 0; k < 4; k++) {
    const ang1 = time * 6.5 + (k * Math.PI) / 2;
    const ang2 = ang1 + 0.55;
    const x1 = cx + Math.cos(ang1) * rx;
    const y1 = cy + Math.sin(ang1) * ry;
    const x2 = cx + Math.cos(ang2) * rx;
    const y2 = cy + Math.sin(ang2) * ry;
    const midAng = (ang1 + ang2) * 0.5;
    const jitter = ((Math.floor(time * 36) + k * 5) % 2 === 0 ? 1 : -1) * 3.5;
    const mx = cx + Math.cos(midAng) * (rx + jitter);
    const my = cy + Math.sin(midAng) * (ry + jitter);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(mx, my);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.fillStyle = k % 2 === 0 ? PALETTE.WHITE : PALETTE.NEON_AMBER;
    ctx.fillRect(Math.round(mx) - 1, Math.round(my) - 1, 2, 2);
  }

  ctx.restore();
}

export function renderPoiseBrokenAlert(
  ctx: CanvasRenderingContext2D,
  enemy: EnemySnapshot,
  cx: number,
  time: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(time * 24);
  const starY = Math.round(enemy.y) - 18;

  ctx.save();
  // Orbiting amber-white stun star sparkles above stunned enemy
  for (let s = 0; s < 3; s++) {
    const ang = time * 8.5 + (s * Math.PI * 2) / 3;
    const sx = Math.round(cx + Math.cos(ang) * 11);
    const sy = Math.round(starY + Math.sin(ang) * 3);
    ctx.fillStyle = s % 2 === 0 ? PALETTE.NEON_AMBER : PALETTE.WHITE;
    ctx.globalAlpha = 0.85 + 0.15 * pulse;
    ctx.fillRect(sx - 1, sy, 3, 1);
    ctx.fillRect(sx, sy - 1, 1, 3);
  }

  // Crisp floating "破防!" tactical cue
  ctx.font = 'bold 8px "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  const labelY = starY - 3;
  ctx.fillStyle = PALETTE.BLACK;
  ctx.fillText('破防!', cx + 1, labelY + 1);
  ctx.fillStyle = pulse > 0.5 ? PALETTE.WHITE : PALETTE.NEON_AMBER;
  ctx.fillText('破防!', cx, labelY);
  ctx.restore();
}
