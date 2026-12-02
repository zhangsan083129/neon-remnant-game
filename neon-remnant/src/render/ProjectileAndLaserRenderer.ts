import {
  BOSS_CHIMERA_CANISTER_CONFIG,
  ELITE_AFFIX_DEFS,
  PALETTE,
} from '../core/Config';
import type {
  LaserBeamState,
  ProjectileEntity,
  WaveBeacon,
} from '../types/game';
import { renderCoreProjectileKind } from './ProjectileKindRenderers';
import { renderSpecialProjectileKind } from './ProjectileSpecialRenderers';

export function renderProjectile(
  ctx: CanvasRenderingContext2D,
  proj: ProjectileEntity,
  time: number,
): void {
  ctx.imageSmoothingEnabled = false;
  const cx = proj.x + proj.w * 0.5;
  const cy = proj.y + proj.h * 0.5;

  ctx.save();

  // v2.0 Deflected katana counter-bolt: blazing supercharged cyber-cyan/white lance with sharp streaking tail
  if (proj.deflected) {
    const angle = Math.atan2(proj.vy, proj.vx);
    const pulse = 0.5 + 0.5 * Math.sin(time * 42);
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // Wide electric cyan outer slipstream bloom
    ctx.fillStyle = PALETTE.NEON_CYAN;
    ctx.globalAlpha = 0.24 + 0.14 * pulse;
    ctx.fillRect(-30, -5, 38, 10);

    // Sharp tapering streaking tail (chevron/lance wake)
    ctx.globalAlpha = 0.65;
    ctx.fillRect(-28, -2, 22, 4);
    ctx.globalAlpha = 0.9;
    ctx.fillRect(-20, -3, 24, 6);

    // Subtle magenta chromatic rim whiskers flanking supercharged bolt
    ctx.fillStyle = PALETTE.NEON_MAGENTA;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(-16, -4, 14, 1);
    ctx.fillRect(-16, 3, 14, 1);

    // Razor pointed cyber-cyan counter-bolt arrowhead
    ctx.fillStyle = PALETTE.NEON_CYAN;
    ctx.globalAlpha = 1;
    ctx.fillRect(-10, -3, 16, 6);
    ctx.fillRect(6, -2, 4, 4);
    ctx.fillRect(10, -1, 3, 2);

    // Blistering pure-white lance needle core
    ctx.fillStyle = PALETTE.WHITE;
    ctx.fillRect(-18, -1, 28, 2);
    ctx.fillRect(-6, -2, 11, 4);

    // Crackling kinetic spark chevrons zipping back along the tail
    const zip = Math.floor((time * 95) % 14);
    ctx.fillStyle = PALETTE.WHITE;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(-8 - zip, -3, 2, 1);
    ctx.fillRect(-12 - ((zip + 7) % 14), 2, 2, 1);

    // Dazzling 4-point counter-spark star at arrowhead nose
    ctx.globalAlpha = 0.9 + 0.1 * pulse;
    ctx.fillStyle = PALETTE.NEON_CYAN;
    ctx.fillRect(3, -5, 2, 10);
    ctx.fillStyle = PALETTE.WHITE;
    ctx.fillRect(3, -3, 2, 6);

    ctx.restore();
    return;
  }

  // v7.0 CHIMERA-04 Unparryable Dark-Red Bio-Core Nucleus Orb + jagged crimson warning barbs
  if (proj.bioCore) {
    renderBioCoreProjectile(ctx, proj, cx, cy, time);
    ctx.restore();
    return;
  }

  // v7.0 Unparryable Heavy Projectiles: unmistakable dark-crimson core + spiked magenta-crimson hazard ring
  // (Guard against non-bullet area/beam/ring hazards in case any set unparryable: true)
  if (
    proj.unparryable &&
    proj.kind !== 'gravity_well' &&
    proj.kind !== 'frost_ring' &&
    proj.kind !== 'acid_pool' &&
    proj.kind !== 'poison_geyser' &&
    proj.kind !== 'tremor_pillar' &&
    proj.kind !== 'flame_jet' &&
    proj.kind !== 'ion_trail' &&
    proj.kind !== 'orbital_pillar'
  ) {
    renderUnparryableProjectile(ctx, proj, cx, cy, time);
    ctx.restore();
    return;
  }


  if (!renderCoreProjectileKind(ctx, proj, cx, cy, time)) {
    renderSpecialProjectileKind(ctx, proj, cx, cy, time);
  }

  ctx.restore();
}

export function renderLaserBeam(
  ctx: CanvasRenderingContext2D,
  beam: LaserBeamState,
  time: number,
): void {
  ctx.imageSmoothingEnabled = false;
  const color = beam.color || PALETTE.NEON_MAGENTA;
  const dx = beam.x2 - beam.x1;
  const dy = beam.y2 - beam.y1;
  const len = Math.hypot(dx, dy);
  if (len < 1) return;

  const angle = Math.atan2(dy, dx);

  ctx.save();
  ctx.translate(beam.x1, beam.y1);
  ctx.rotate(angle);

  if (beam.phase === 'telegraph') {
    const p = Math.max(0, Math.min(1, beam.progress));
    const blink = 0.55 + 0.45 * Math.sin(time * (22 + p * 35));

    // Converging danger rails
    const spread = (1 - p) * (beam.thickness * 0.65 + 4);
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.35 + 0.45 * p;
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(0, -spread);
    ctx.lineTo(len, -spread);
    ctx.moveTo(0, spread);
    ctx.lineTo(len, spread);
    ctx.stroke();
    ctx.setLineDash([]);

    // Central lock-on sight line
    ctx.fillStyle = p > 0.78 ? PALETTE.WHITE : color;
    ctx.globalAlpha = blink;
    ctx.fillRect(0, -1, len, 2);

    // Muzzle charge orb
    const r = 3 + p * 7;
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.6 + 0.35 * p;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.WHITE;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  } else if (beam.phase === 'active') {
    const th = Math.max(4, beam.thickness);
    const jitter = Math.sin(time * 65) * 1.5;

    // Outer atmospheric bloom
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.28;
    ctx.fillRect(0, -(th * 0.95 + 4), len, th * 1.9 + 8);

    // Vibrant laser plasma body
    ctx.globalAlpha = 0.92;
    ctx.fillRect(0, -(th * 0.5 + jitter * 0.3), len, th + jitter * 0.6);

    // Blistering white core
    const coreTh = Math.max(2, th * 0.42);
    ctx.fillStyle = PALETTE.WHITE;
    ctx.globalAlpha = 1;
    ctx.fillRect(0, -coreTh * 0.5, len, coreTh);

    // Traveling plasma pulse bands along beam
    const stride = 28;
    const shift = (time * 360) % stride;
    ctx.fillStyle = PALETTE.WHITE;
    ctx.globalAlpha = 0.55;
    for (let x = shift; x < len; x += stride) {
      ctx.fillRect(Math.round(x), -th * 0.55, 5, th * 1.1);
    }

    // Muzzle flare & end impact flare
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, th * 0.75 + 2, 0, Math.PI * 2);
    ctx.arc(len, 0, th * 0.65 + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.WHITE;
    ctx.beginPath();
    ctx.arc(0, 0, th * 0.38 + 1, 0, Math.PI * 2);
    ctx.arc(len, 0, th * 0.35 + 1, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Fade phase
    const remain = Math.max(0, 1 - beam.progress);
    const th = Math.max(1, beam.thickness * remain);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.55 * remain;
    ctx.fillRect(0, -th * 0.5, len, th);
    ctx.fillStyle = PALETTE.WHITE;
    ctx.globalAlpha = 0.7 * remain;
    ctx.fillRect(0, -th * 0.22, len, Math.max(1, th * 0.44));
  }

  ctx.restore();
}

/**
 * v4.0 Renders dramatic neon vertical teleport beams and contracting ground warning rings
 * during the 0.9s multi-wave reinforcement spawn telegraph.
 */
export function renderWaveBeacons(
  ctx: CanvasRenderingContext2D,
  beacons: readonly WaveBeacon[],
  time: number,
): void {
  if (!beacons || beacons.length === 0) return;
  ctx.imageSmoothingEnabled = false;

  for (let i = 0; i < beacons.length; i++) {
    const b = beacons[i];
    const p = Math.max(0, Math.min(1, b.progress));
    const bx = Math.round(b.x);
    const by = Math.round(b.y);
    const isElite = Boolean(b.eliteAffix);
    const primaryColor = b.eliteAffix
      ? ELITE_AFFIX_DEFS[b.eliteAffix].color
      : b.enemyType === 'aegis_pylon'
        ? PALETTE.NEON_CYAN
        : PALETTE.NEON_MAGENTA;
    const pulse = 0.5 + 0.5 * Math.sin(time * (18 + p * 34) + i * 1.9);
    const beamHeight = 165;
    const topY = by - beamHeight;

    ctx.save();

    // 1. Wide atmospheric outer teleport column narrowing intensely as p -> 1
    const outerW = Math.max(8, Math.round(28 - p * 14));
    ctx.fillStyle = primaryColor;
    ctx.globalAlpha = 0.14 + 0.18 * p + 0.08 * pulse;
    ctx.fillRect(bx - Math.floor(outerW * 0.5), topY, outerW, beamHeight);

    // 2. Crisp converging twin side laser rails
    const railOffset = Math.max(3, Math.round((1 - p) * 14 + 3));
    ctx.globalAlpha = 0.55 + 0.4 * p;
    ctx.fillStyle = primaryColor;
    ctx.fillRect(bx - railOffset, topY, 1, beamHeight);
    ctx.fillRect(bx + railOffset, topY, 1, beamHeight);

    // 3. Blazing central teleport core beam
    const coreW = p > 0.78 ? 6 : Math.max(2, Math.round(2 + p * 3));
    ctx.fillStyle = primaryColor;
    ctx.globalAlpha = 0.65 + 0.35 * p;
    ctx.fillRect(bx - Math.floor(coreW * 0.5) - 1, topY, coreW + 2, beamHeight);
    ctx.fillStyle = PALETTE.WHITE;
    ctx.globalAlpha = 0.7 + 0.3 * pulse;
    ctx.fillRect(bx - Math.floor(coreW * 0.5), topY, coreW, beamHeight);

    // 4. Ascending materialization scanlines & coalescing pixel motes
    for (let s = 0; s < 5; s++) {
      const sy = Math.round(by - ((time * 130 + s * 31 + i * 17) % beamHeight));
      const sw = Math.max(4, Math.round(outerW * (0.65 + 0.35 * (1 - p))));
      ctx.fillStyle = s % 2 === 0 ? PALETTE.WHITE : primaryColor;
      ctx.globalAlpha = (0.45 + 0.4 * p) * (1 - (by - sy) / beamHeight);
      ctx.fillRect(bx - Math.floor(sw * 0.5), sy, sw, 2);
    }

    // 5. Outer target perimeter ellipse & rapidly contracting ground warning ring
    const outerRx = 20;
    const outerRy = 5.5;
    ctx.strokeStyle = primaryColor;
    ctx.globalAlpha = 0.45 + 0.35 * pulse;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(bx, by - 1, outerRx, outerRy, 0, 0, Math.PI * 2);
    ctx.stroke();

    const innerRx = Math.max(3, (1 - p) * 20 + 3);
    const innerRy = Math.max(1.2, (1 - p) * 5.5 + 1.2);
    ctx.strokeStyle = p > 0.75 ? PALETTE.WHITE : primaryColor;
    ctx.globalAlpha = 0.78 + 0.22 * p;
    ctx.lineWidth = p > 0.75 ? 1.8 : 1.2;
    ctx.beginPath();
    ctx.ellipse(bx, by - 1, innerRx, innerRy, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Ground impact flash flare
    ctx.fillStyle = p > 0.75 ? PALETTE.WHITE : primaryColor;
    ctx.globalAlpha = 0.4 + 0.55 * p;
    ctx.fillRect(bx - Math.round(innerRx), by - 2, Math.round(innerRx * 2), 2);

    // 6. Elite warning crown sigil floating above beacon if an Elite is materializing
    if (isElite) {
      const cy = by - 36 - Math.round(Math.sin(time * 12 + i) * 2);
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = PALETTE.BLACK;
      ctx.fillRect(bx - 5, cy - 4, 10, 7);
      ctx.fillStyle = primaryColor;
      ctx.fillRect(bx - 4, cy - 1, 8, 3);
      ctx.fillRect(bx - 4, cy - 3, 2, 2);
      ctx.fillRect(bx - 1, cy - 4, 2, 3);
      ctx.fillRect(bx + 2, cy - 3, 2, 2);
      ctx.fillStyle = PALETTE.WHITE;
      ctx.fillRect(bx - 1, cy - 1, 2, 2);
    }

    ctx.restore();
  }
}

/**
 * v7.0 Spiked rotating magenta-crimson hazard ring denoting an unparryable projectile.
 */
function renderUnparryableHazardRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  time: number,
  spikeCount = 6,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(time * 28);
  const spin = time * 4.8;
  const coreDark = BOSS_CHIMERA_CANISTER_CONFIG.BIOCORE_COLOR;
  const accentRed = BOSS_CHIMERA_CANISTER_CONFIG.BIOCORE_ACCENT;

  ctx.save();
  ctx.translate(cx, cy);

  // Outer dark-crimson danger aura
  ctx.strokeStyle = coreDark;
  ctx.globalAlpha = 0.55 + 0.25 * pulse;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp magenta-crimson dashed warning ring
  ctx.strokeStyle = pulse > 0.65 ? accentRed : PALETTE.NEON_MAGENTA;
  ctx.globalAlpha = 0.92;
  ctx.lineWidth = 1.4;
  ctx.setLineDash([3, 2]);
  ctx.beginPath();
  ctx.arc(0, 0, radius, spin, spin + Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Sharp rotating crimson-magenta hazard spikes pointing outward
  const spikeLen = Math.max(3, Math.round(radius * 0.42));
  for (let i = 0; i < spikeCount; i++) {
    const ang = spin + (i * Math.PI * 2) / spikeCount;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const perpX = -sinA;
    const perpY = cosA;

    const baseR = radius - 0.5;
    const tipR = radius + spikeLen;
    ctx.fillStyle = i % 2 === 0 ? accentRed : PALETTE.NEON_MAGENTA;
    ctx.globalAlpha = 0.95;
    ctx.beginPath();
    ctx.moveTo(cosA * tipR, sinA * tipR);
    ctx.lineTo(cosA * baseR + perpX * 2.1, sinA * baseR + perpY * 2.1);
    ctx.lineTo(cosA * baseR - perpX * 2.1, sinA * baseR - perpY * 2.1);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

/**
 * v7.0 CHIMERA-04 Unparryable Dark-Red Bio-Core Nucleus Orb:
 * Pulsing dark-crimson bio-nucleus with jagged rotating crimson warning barbs & toxic-red droplets.
 */
function renderBioCoreProjectile(
  ctx: CanvasRenderingContext2D,
  proj: ProjectileEntity,
  cx: number,
  cy: number,
  time: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(time * 32);
  const speed = Math.hypot(proj.vx, proj.vy);
  const baseR = Math.max(7, Math.min(proj.w, proj.h) * 0.52);
  const coreDark = BOSS_CHIMERA_CANISTER_CONFIG.BIOCORE_COLOR;
  const accentRed = BOSS_CHIMERA_CANISTER_CONFIG.BIOCORE_ACCENT;

  // Dark-crimson bio-sludge trailing droplets behind flight path
  if (speed > 10) {
    const ux = proj.vx / speed;
    const uy = proj.vy / speed;
    for (let i = 1; i <= 3; i++) {
      ctx.fillStyle = i === 1 ? accentRed : coreDark;
      ctx.globalAlpha = 0.72 - i * 0.18;
      ctx.fillRect(
        Math.round(cx - ux * (5 + i * 5)) - 1,
        Math.round(cy - uy * (5 + i * 5)) - 1,
        Math.max(2, 4 - i),
        Math.max(2, 4 - i),
      );
    }
  }

  // Spiked rotating magenta-crimson hazard ring with 8 jagged warning barbs
  renderUnparryableHazardRing(ctx, cx, cy, baseR + 3.5 + pulse * 1.1, time, 8);

  // Outer deep-black silhouette rim for razor contrast against green acid refinery backgrounds
  ctx.fillStyle = PALETTE.BLACK;
  ctx.globalAlpha = 0.95;
  ctx.beginPath();
  ctx.arc(cx, cy, baseR + 1.2, 0, Math.PI * 2);
  ctx.fill();

  // Menacing dark-crimson bio-nucleus sphere
  ctx.fillStyle = '#3B0014';
  ctx.beginPath();
  ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = coreDark;
  ctx.beginPath();
  ctx.arc(cx, cy, baseR * 0.78, 0, Math.PI * 2);
  ctx.fill();

  // Pulsing crimson-magenta bio-membrane veins
  ctx.strokeStyle = accentRed;
  ctx.globalAlpha = 0.78 + 0.22 * pulse;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(cx, cy, baseR * 0.74, time * 5, time * 5 + Math.PI * 1.35);
  ctx.stroke();

  // Throbbing crimson-pink bio-nucleus heart
  const heartR = Math.max(2, baseR * (0.34 + 0.14 * pulse));
  ctx.fillStyle = accentRed;
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, heartR + 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pulse > 0.55 ? '#FFD4DE' : '#FF5C85';
  ctx.fillRect(Math.round(cx - 1), Math.round(cy - 1), 3, 3);
}

/**
 * v7.0 Unparryable Heavy Projectile renderer (Sniper Drone heavy bolt, Rail Turret 3rd overload shot,
 * Boss heavy core shots): dark-crimson core + high-contrast magenta-crimson spiked hazard ring.
 */
function renderUnparryableProjectile(
  ctx: CanvasRenderingContext2D,
  proj: ProjectileEntity,
  cx: number,
  cy: number,
  time: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(time * 34);
  const angle = Math.atan2(proj.vy, proj.vx);
  const coreDark = BOSS_CHIMERA_CANISTER_CONFIG.BIOCORE_COLOR;
  const accentRed = BOSS_CHIMERA_CANISTER_CONFIG.BIOCORE_ACCENT;
  const ringR = Math.max(7, Math.min(13, Math.max(proj.w, proj.h) * 0.52 + 2));

  // Spiked magenta-crimson hazard ring around projectile
  renderUnparryableHazardRing(ctx, cx, cy, ringR, time, 6);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  if (proj.kind === 'sniper_bolt' || proj.kind === 'turret_plasma') {
    // Heavy overloaded dark-crimson rail bolt with jagged crimson outer edge
    ctx.fillStyle = coreDark;
    ctx.globalAlpha = 0.45 + 0.2 * pulse;
    ctx.fillRect(-18, -5, 28, 10);

    // Dark-black & crimson armored bolt shell
    ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTE.BLACK;
    ctx.fillRect(-11, -4, 21, 8);
    ctx.fillStyle = accentRed;
    ctx.fillRect(-10, -3, 19, 6);
    // Dark-crimson unmistakable core
    ctx.fillStyle = '#380012';
    ctx.fillRect(-7, -2, 13, 4);
    // Razor magenta-crimson warning stripe & bright red-white tip pip
    ctx.fillStyle = pulse > 0.5 ? '#FF9EB5' : PALETTE.NEON_MAGENTA;
    ctx.fillRect(-5, -1, 10, 2);
    ctx.fillStyle = accentRed;
    ctx.fillRect(8, -2, 4, 4);
    ctx.fillStyle = PALETTE.WHITE;
    ctx.fillRect(9, -1, 2, 2);
  } else {
    // Heavy dark-crimson unparryable orb / core shot
    const r = Math.max(5, Math.min(proj.w, proj.h) * 0.5);
    ctx.fillStyle = PALETTE.BLACK;
    ctx.globalAlpha = 0.95;
    ctx.beginPath();
    ctx.arc(0, 0, r + 1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = accentRed;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#380012';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pulse > 0.5 ? '#FFB3C6' : accentRed;
    ctx.fillRect(-2, -2, 4, 4);
  }

  ctx.restore();
}
