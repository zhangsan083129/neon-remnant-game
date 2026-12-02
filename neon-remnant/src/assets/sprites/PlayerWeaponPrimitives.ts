import {
  PALETTE,
  PLAYER_SPRITE_HEIGHT,
  PLAYER_SPRITE_WIDTH,
} from '../../core/Config';
import { px } from '../PixelUtils';

// ============================================================================
// NEON REMNANT v8.0 — 64x48 Cyber-Samurai Procedural Pixel Sprite Baker
// Bottom-center feet pivot: (x = 32, y = 48), physical hitbox: 18x28 (x: 23..41, y: 20..48)
// Verlet scarf neck collar anchor: local (-2, -22) -> sprite (30, 26) standing,
//                                  local (-3, -17) -> sprite (29, 31) crouched/dash
// Full 73-pose roster: Katana Sheathed (9) / Katana Drawn (9) / 5-Hit Katana Combo, 8-Way Dash-Slash,
//                      Free-Move Charge, 180° Half-Moon Cleave, Alt, Morph & Sheathe (35) /
//                      Rail Hammer 2-Hit Combo, Air 360° Spin Slam, Morph & Charge (19) / Dead (1)
// ZERO placeholder reuse!
// ============================================================================

export const W = PLAYER_SPRITE_WIDTH; // 64
export const H = PLAYER_SPRITE_HEIGHT; // 48

// High-contrast Cyber-Samurai palette tuned for dark cyberpunk wasteland backgrounds
export const OUT = PALETTE.BLACK; // #05070C crisp 1px silhouette outline
export const SUIT_D = '#0E1320'; // deep stealth under-suit / rear limb shadow
export const SUIT_M = '#182034'; // charcoal-indigo under-suit mid
export const COAT_D = '#151B2E'; // deep indigo-charcoal trenchcoat shadow
export const COAT_M = '#24304C'; // indigo-slate trenchcoat midtone
export const COAT_L = '#3B4D74'; // lit trenchcoat lapel / armor highlight
export const COAT_TRIM = '#516796'; // crisp collar / shoulder ridge
export const RIM = '#7FA7DE'; // high-contrast cool metallic top/leading rim highlight
export const SASH_D = '#2B1F2E'; // dark samurai obi waist sash
export const SASH_M = '#4A344B'; // lit obi fold
export const SCAB_D = '#111624'; // matte cyber scabbard shadow
export const SCAB_M = '#29354F'; // scabbard metallic ridge
export const RUST_D = PALETTE.RUST_DARK;
export const RUST_M = PALETTE.RUST_BROWN;
export const RUST_L = PALETTE.RUST_LIGHT;
export const CYAN = PALETTE.NEON_CYAN; // #00F0FF visor / plasma katana / pauldron strip
export const CYAN_B = '#7BF8FF'; // bright cyan-white plasma core transition
export const CYAN_D = PALETTE.NEON_CYAN_DIM; // #008B99 deep cyan hem / scabbard groove
export const CYAN_DD = '#004B5A'; // subtle dark cyan aura shadow
export const VIOLET = PALETTE.CHARGE_ECHO_VIOLET; // #A855F7 v8.0 spin ring / phantom echo / combo violet
export const VIOLET_D = '#581C87'; // deep violet chromatic shadow
export const AMBER = PALETTE.NEON_AMBER; // #FFAE00 tsuba guard / rail hammer / Iai crit spark
export const AMBER_D = PALETTE.NEON_AMBER_DIM;
export const ORANGE = '#FF6B00'; // molten rail hammer flame exhaust
export const MAG = PALETTE.NEON_MAGENTA; // #FF2A85 hurt glitch visor / chromatic edge dispersion
export const STEAM = '#D4E6F8'; // crisp pneumatic vent steam
export const WHT = PALETTE.WHITE;

// ============================================================================
// PIXEL ART GEOMETRY PRIMITIVES
// ============================================================================

export function drawPixelLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  thickness = 1,
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
  const half = Math.floor(thickness * 0.5);
  ctx.fillStyle = color;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = Math.round(x0 + dx * t);
    const y = Math.round(y0 + dy * t);
    ctx.fillRect(x - half, y - half, thickness, thickness);
  }
}

export interface KatanaOpts {
  hiltLen?: number;
  curve?: number;
  bladeColor?: string;
  coreColor?: string;
  glowColor?: string;
  amberTip?: boolean;
  chromaticEdge?: boolean;
  dim?: boolean;
  thickness?: number;
  tipSparks?: boolean;
  sparkPhase?: number;
}

/**
 * Draws an elongated glowing cyber-samurai plasma katana from tsuba/guard `(gx, gy)`
 * to razor tip `(tx, ty)` with wrapped hilt extending opposite the blade direction.
 */
export function drawPlasmaKatana(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  tx: number,
  ty: number,
  opts: KatanaOpts = {},
): void {
  const dx = tx - gx;
  const dy = ty - gy;
  const len = Math.hypot(dx, dy);
  if (len < 1) return;

  const ux = dx / len;
  const uy = dy / len;
  // Perpendicular vector for katana sori curve & tsuba crossguard
  const nx = -uy;
  const ny = ux;

  const hiltLen = opts.hiltLen ?? 4.5;
  const curve = opts.curve ?? 1.1;
  const bladeColor = opts.dim ? CYAN_D : (opts.bladeColor ?? CYAN);
  const coreColor = opts.dim ? CYAN_B : (opts.coreColor ?? WHT);
  const glowColor = opts.dim ? CYAN_DD : (opts.glowColor ?? CYAN_D);
  const baseThick = opts.thickness ?? 2;

  const steps = Math.max(2, Math.ceil(len * 1.35));

  // 1. Subtle outer plasma halo / shadow backing along blade spine
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const bend = Math.sin(t * Math.PI) * curve;
    const bx = Math.round(gx + dx * t + nx * bend);
    const by = Math.round(gy + dy * t + ny * bend);
    const halo = t > 0.82 ? 2 : baseThick + 1;
    const half = Math.floor(halo * 0.5);
    px(ctx, bx - half, by - half, halo, halo, opts.chromaticEdge && t > 0.35 ? MAG : glowColor);
  }

  // 2. Vibrant electric plasma blade body tapering sharply toward needle tip
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const bend = Math.sin(t * Math.PI) * curve;
    const bx = Math.round(gx + dx * t + nx * bend);
    const by = Math.round(gy + dy * t + ny * bend);
    const col = opts.amberTip && t > 0.65 ? AMBER : bladeColor;
    if (t > 0.84) {
      px(ctx, bx, by, 1, 1, col);
    } else {
      const th = t > 0.65 ? Math.max(1, baseThick - 1) : baseThick;
      const half = Math.floor(th * 0.5);
      px(ctx, bx - half, by - half, th, th, col);
    }
  }

  // 3. Blistering pure-white razor cutting edge core
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const bend = Math.sin(t * Math.PI) * curve;
    const bx = Math.round(gx + dx * t + nx * bend);
    const by = Math.round(gy + dy * t + ny * bend);
    px(ctx, bx, by, 1, 1, coreColor);
  }

  // 4. Wrapped cyber-katana hilt (tsuka) behind guard
  if (hiltLen > 0) {
    const hx1 = gx - ux * hiltLen;
    const hy1 = gy - uy * hiltLen;
    drawPixelLine(ctx, gx, gy, hx1, hy1, OUT, 3);
    drawPixelLine(ctx, gx - ux * 0.8, gy - uy * 0.8, hx1, hy1, COAT_M, 1);
    // Tiny cyan pommel cap (kashira)
    px(ctx, Math.round(hx1), Math.round(hy1), 1, 1, CYAN_D);
  }

  // 5. Crisp gold-amber tsuba (handguard)
  const t1x = Math.round(gx + nx * 1.8);
  const t1y = Math.round(gy + ny * 1.8);
  const t2x = Math.round(gx - nx * 1.8);
  const t2y = Math.round(gy - ny * 1.8);
  drawPixelLine(ctx, t1x, t1y, t2x, t2y, OUT, 3);
  drawPixelLine(ctx, t1x, t1y, t2x, t2y, AMBER, 1);
  px(ctx, Math.round(gx), Math.round(gy), 1, 1, WHT);

  // 6. Optional faint plasma sparks dancing near tip (e.g. sprint drag / finishers)
  if (opts.tipSparks) {
    const p = opts.sparkPhase ?? 0;
    const sx1 = Math.round(tx + ux * 1.5 + nx * (p % 2 === 0 ? 1.5 : -1.5));
    const sy1 = Math.round(ty + uy * 1.5 + ny * (p % 2 === 0 ? 1.5 : -1.5));
    px(ctx, sx1, sy1, 1, 1, CYAN);
    if (p % 2 === 0) {
      const sx2 = Math.round(tx - ux * 3 + nx * -2.2);
      const sy2 = Math.round(ty - uy * 3 + ny * -2.2);
      px(ctx, sx2, sy2, 1, 1, WHT);
    } else {
      const sx2 = Math.round(tx + ux * 2.8);
      const sy2 = Math.round(ty + uy * 2.8);
      px(ctx, sx2, sy2, 1, 1, CYAN_B);
    }
  }
}

export interface RailHammerOpts {
  /** Half-thickness along the shaft axis (default 4.6) */
  halfThick?: number;
  /** Half-span perpendicular to the shaft across the twin striking faces (default 6.8) */
  halfSpan?: number;
  /** Shaft inner pixel thickness (outline adds +2, default 2) */
  shaftThick?: number;
  /** Electromagnetic core glow state */
  chargeLevel?: 'idle' | 'pulse' | 'charged' | 'impact' | 'cooling';
  /** Optional charge/impact spark phase */
  sparkPhase?: number;
}

/**
 * Draws a chunky, rugged scrap-iron Rail Hammer from reinforced shaft butt `(buttX, buttY)`
 * to massive beveled industrial head centered at `(headX, headY)`.
 * Features dark scrap-iron plating, steel bevel rims, twin anvil faces, and a bright amber
 * electromagnetic energy core (#FFAE00 + #FFFFFF inner core).
 */
export function drawRailHammer(
  ctx: CanvasRenderingContext2D,
  buttX: number,
  buttY: number,
  headX: number,
  headY: number,
  opts: RailHammerOpts = {},
): void {
  const dx = headX - buttX;
  const dy = headY - buttY;
  const len = Math.hypot(dx, dy);
  if (len < 1) return;

  const ux = dx / len;
  const uy = dy / len;
  // Perpendicular vector spanning across the twin striking anvil faces
  const nx = -uy;
  const ny = ux;

  const halfThick = opts.halfThick ?? 4.6;
  const halfSpan = opts.halfSpan ?? 6.8;
  const shaftThick = opts.shaftThick ?? 2;
  const charge = opts.chargeLevel ?? 'idle';

  // 1. Thick reinforced steel shaft from butt to head center
  drawPixelLine(ctx, buttX, buttY, headX, headY, OUT, shaftThick + 2);
  drawPixelLine(ctx, buttX, buttY, headX, headY, COAT_M, shaftThick);
  drawPixelLine(
    ctx,
    buttX + nx * 0.45,
    buttY + ny * 0.45,
    headX + nx * 0.45,
    headY + ny * 0.45,
    COAT_L,
    1,
  );

  // Subtle ribbed leather/iron grip tape near butt end
  const g0x = buttX + dx * 0.14;
  const g0y = buttY + dy * 0.14;
  const g1x = buttX + dx * 0.34;
  const g1y = buttY + dy * 0.34;
  drawPixelLine(ctx, g0x, g0y, g1x, g1y, RUST_M, 1);

  // Chunky industrial butt pommel cap
  px(ctx, Math.round(buttX) - 1, Math.round(buttY) - 1, 3, 3, OUT);
  px(ctx, Math.round(buttX), Math.round(buttY), 1, 1, charge === 'cooling' ? RUST_L : AMBER_D);

  // Heavy bolted collar clamp right behind the hammer head
  const collarX = headX - ux * (halfThick + 1.2);
  const collarY = headY - uy * (halfThick + 1.2);
  drawPixelLine(
    ctx,
    collarX - nx * 2.1,
    collarY - ny * 2.1,
    collarX + nx * 2.1,
    collarY + ny * 2.1,
    OUT,
    3,
  );
  drawPixelLine(
    ctx,
    collarX - nx * 1.6,
    collarY - ny * 1.6,
    collarX + nx * 1.6,
    collarY + ny * 1.6,
    COAT_L,
    1,
  );
  px(ctx, Math.round(collarX), Math.round(collarY), 1, 1, AMBER);

  // Helper: dense 0.5px oriented stamping guarantees zero single-pixel gaps at any angle
  const stampBox = (
    aMin: number,
    aMax: number,
    sMin: number,
    sMax: number,
    color: string,
  ): void => {
    ctx.fillStyle = color;
    for (let a = aMin; a <= aMax + 0.01; a += 0.5) {
      for (let s = sMin; s <= sMax + 0.01; s += 0.5) {
        const ix = Math.round(headX + ux * a + nx * s);
        const iy = Math.round(headY + uy * a + ny * s);
        ctx.fillRect(ix, iy, 1, 1);
      }
    }
  };

  // 2. Beveled chunky industrial silhouette outline
  stampBox(-halfThick - 1, halfThick + 1, -halfSpan, halfSpan, OUT);
  stampBox(-halfThick, halfThick, -halfSpan - 1, halfSpan + 1, OUT);

  // 3. Rugged dark scrap-iron & weathered rust body
  stampBox(-halfThick, halfThick, -halfSpan, halfSpan, RUST_D);
  stampBox(-halfThick + 0.8, halfThick - 0.8, -halfSpan + 1.0, halfSpan - 1.0, RUST_M);

  // 4. Reinforced industrial gunmetal side armor jacket
  stampBox(-halfThick + 0.8, halfThick - 0.8, -halfSpan + 2.6, halfSpan - 2.6, COAT_M);
  // Crisp cool metallic edge highlight along top/leading chamfer
  stampBox(halfThick - 1.2, halfThick - 0.2, -halfSpan + 1.8, halfSpan - 1.8, COAT_L);
  stampBox(halfThick - 0.8, halfThick - 0.2, -halfSpan + 3.0, halfSpan - 3.0, RIM);

  // 5. Twin heavy forged anvil striking faces at both ends (+halfSpan / -halfSpan)
  const faceOuter = charge === 'impact' ? AMBER : charge === 'charged' ? AMBER : COAT_L;
  const faceRim = charge === 'impact' ? WHT : charge === 'charged' ? WHT : RIM;
  stampBox(-halfThick + 0.5, halfThick - 0.5, -halfSpan, -halfSpan + 1.4, faceOuter);
  stampBox(-halfThick + 0.5, halfThick - 0.5, halfSpan - 1.4, halfSpan, faceOuter);
  stampBox(-halfThick + 1.2, halfThick - 1.2, -halfSpan, -halfSpan + 0.5, faceRim);
  stampBox(-halfThick + 1.2, halfThick - 1.2, halfSpan - 0.5, halfSpan, faceRim);

  // Amber electromagnetic rail grooves linking faces to central core
  const railColor =
    charge === 'cooling' ? AMBER_D : charge === 'idle' ? AMBER_D : AMBER;
  stampBox(-0.6, 0.6, -halfSpan + 1.6, halfSpan - 1.6, railColor);

  // 6. Central Amber Electromagnetic Energy Core (#FFAE00 + #FFFFFF inner core)
  const coreA = Math.min(2.2, halfThick - 1.8);
  const coreS = Math.min(3.2, halfSpan - 2.4);
  stampBox(-coreA - 0.5, coreA + 0.5, -coreS - 0.5, coreS + 0.5, OUT);

  if (charge === 'cooling') {
    stampBox(-coreA, coreA, -coreS, coreS, AMBER_D);
    stampBox(-coreA * 0.55, coreA * 0.55, -coreS * 0.65, coreS * 0.65, AMBER);
  } else if (charge === 'idle') {
    stampBox(-coreA, coreA, -coreS, coreS, AMBER);
    stampBox(-0.55, 0.55, -1.0, 1.0, WHT);
  } else if (charge === 'pulse') {
    stampBox(-coreA - 0.2, coreA + 0.2, -coreS - 0.2, coreS + 0.2, AMBER);
    stampBox(-0.85, 0.85, -1.5, 1.5, WHT);
  } else if (charge === 'charged') {
    stampBox(-coreA - 0.4, coreA + 0.4, -halfSpan + 1.2, halfSpan - 1.2, AMBER);
    stampBox(-1.1, 1.1, -2.2, 2.2, WHT);
  } else {
    // 'impact': superheated white-hot core blazing into both anvil faces
    stampBox(-coreA - 0.6, coreA + 0.6, -halfSpan + 0.8, halfSpan - 0.8, AMBER);
    stampBox(-1.3, 1.3, -halfSpan + 2.0, halfSpan - 2.0, WHT);
  }

  // 7. Crisp industrial corner rivets
  px(ctx, Math.round(headX - ux * (halfThick - 1.4) + nx * (halfSpan - 2.8)), Math.round(headY - uy * (halfThick - 1.4) + ny * (halfSpan - 2.8)), 1, 1, RUST_L);
  px(ctx, Math.round(headX - ux * (halfThick - 1.4) - nx * (halfSpan - 2.8)), Math.round(headY - uy * (halfThick - 1.4) - ny * (halfSpan - 2.8)), 1, 1, RUST_L);

  // 8. Optional ambient/charge electromagnetic sparks around head
  if (charge === 'charged' || charge === 'impact') {
    const p = opts.sparkPhase ?? 0;
    const s1x = Math.round(headX + ux * (halfThick + 2.5) + nx * (p % 2 === 0 ? 3 : -3));
    const s1y = Math.round(headY + uy * (halfThick + 2.5) + ny * (p % 2 === 0 ? 3 : -3));
    const s2x = Math.round(headX + nx * (halfSpan + 2.5));
    const s2y = Math.round(headY + ny * (halfSpan + 2.5));
    const s3x = Math.round(headX - nx * (halfSpan + 2.5));
    const s3y = Math.round(headY - ny * (halfSpan + 2.5));
    px(ctx, s1x, s1y, 2, 1, AMBER);
    px(ctx, s2x, s2y, 1, 2, WHT);
    px(ctx, s3x, s3y, 2, 1, AMBER);
  }
}

/**
 * Draws a crisp pixelated crescent slash smear arc directly into high-energy active frames.
 */
export function drawSlashArcPixels(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  startRad: number,
  endRad: number,
  outerColor: string,
  coreColor: string,
  accentColor?: string,
): void {
  const steps = Math.max(16, Math.ceil(Math.abs(endRad - startRad) * Math.max(rx, ry) * 1.35));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = startRad + (endRad - startRad) * t;
    // Taper thickness: razor thin at tail (t=0), bold blazing crescent toward leading edge (t=0.8..1)
    const widthFactor = Math.sin(Math.pow(t, 0.72) * Math.PI);
    const x = Math.round(cx + Math.cos(ang) * rx);
    const y = Math.round(cy + Math.sin(ang) * ry);

    if (accentColor && widthFactor > 0.35) {
      const ax = Math.round(cx + Math.cos(ang) * (rx + 1.5));
      const ay = Math.round(cy + Math.sin(ang) * (ry + 1.5));
      px(ctx, ax, ay, 1, 1, accentColor);
    }

    const outerSz = widthFactor > 0.72 ? 3 : widthFactor > 0.25 ? 2 : 1;
    const half = Math.floor(outerSz * 0.5);
    px(ctx, x - half, y - half, outerSz, outerSz, outerColor);

    if (widthFactor > 0.32) {
      const ix = Math.round(cx + Math.cos(ang) * (rx - 0.6));
      const iy = Math.round(cy + Math.sin(ang) * (ry - 0.6));
      px(ctx, ix, iy, 1, 1, coreColor);
    }
  }
}

export function drawCrossGlint(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  hLen: number,
  vLen: number,
  outerColor: string,
): void {
  px(ctx, cx - hLen, cy, hLen * 2 + 1, 1, outerColor);
  px(ctx, cx, cy - vLen, 1, vLen * 2 + 1, outerColor);
  const hCore = Math.max(1, Math.floor(hLen * 0.55));
  const vCore = Math.max(1, Math.floor(vLen * 0.55));
  px(ctx, cx - hCore, cy, hCore * 2 + 1, 1, WHT);
  px(ctx, cx, cy - vCore, 1, vCore * 2 + 1, WHT);
  px(ctx, cx - 1, cy - 1, 3, 3, outerColor);
  px(ctx, cx, cy, 1, 1, WHT);
}
