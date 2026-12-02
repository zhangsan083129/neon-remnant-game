import { px } from '../PixelUtils';
import {
  OUT,
  SUIT_D,
  SUIT_M,
  COAT_D,
  COAT_M,
  COAT_L,
  COAT_TRIM,
  RIM,
  SASH_D,
  SASH_M,
  SCAB_D,
  SCAB_M,
  CYAN,
  CYAN_B,
  CYAN_D,
  CYAN_DD,
  AMBER,
  AMBER_D,
  MAG,
  WHT,
  drawPixelLine,
  drawCrossGlint,
} from './PlayerWeaponPrimitives';

export * from './PlayerWeaponPrimitives';

// ============================================================================
// CYBER-SAMURAI ANATOMY BUILDERS (64x48 PROPORTIONS)
// ============================================================================

export interface HeadOpts {
  visorColor?: string;
  glintShift?: number;
  glintBright?: boolean;
  tiltDown?: boolean;
  tiltUp?: boolean;
  inverted?: boolean;
  speedStreak?: boolean;
}

/**
 * Sleek ~10x9 Cyber-Samurai helmet-hood: layered indigo armor plates, swept rear crest,
 * sharp respirator menpo chin guard, and blazing cyan tactical visor (#00F0FF + white glint).
 */
export function drawSamuraiHead(
  ctx: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  opts: HeadOpts = {},
): void {
  const visorColor = opts.visorColor ?? CYAN;
  const glintShift = opts.glintShift ?? 0;

  if (opts.inverted) {
    // Upside-down tucked somersault head (180° flip)
    px(ctx, hx - 1, hy, 10, 8, OUT);
    px(ctx, hx, hy - 1, 8, 10, OUT);
    px(ctx, hx, hy, 8, 8, COAT_D);
    px(ctx, hx + 1, hy + 4, 6, 3, COAT_M);
    px(ctx, hx + 2, hy + 6, 5, 2, COAT_L);
    px(ctx, hx + 2, hy + 7, 4, 1, RIM); // crown now on bottom
    // Upside-down visor facing down-left
    px(ctx, hx, hy + 3, 6, 2, OUT);
    px(ctx, hx, hy + 3, 5, 2, visorColor);
    px(ctx, hx + 1, hy + 3, 2, 1, WHT);
    // Menpo chin guard on top
    px(ctx, hx + 1, hy, 5, 2, COAT_M);
    return;
  }

  // Outer crisp 1px silhouette
  px(ctx, hx - 1, hy, 11, 7, OUT);
  px(ctx, hx, hy - 1, 9, 9, OUT);

  // Swept-back cyber-ronin rear sensor fin & swept headband crest
  px(ctx, hx - 3, hy + 1, 3, 4, OUT);
  px(ctx, hx - 2, hy + 2, 2, 2, COAT_M);
  px(ctx, hx - 2, hy + 2, 1, 1, CYAN_D);
  px(ctx, hx - 3, hy + 4, 2, 1, COAT_L);

  // Dark cranium & layered samurai helmet plates
  px(ctx, hx, hy, 9, 7, COAT_D);
  px(ctx, hx + 1, hy, 7, 3, COAT_M);
  px(ctx, hx + 2, hy, 6, 2, COAT_L);
  // Crisp cool rim-lit brow & crown ridge
  px(ctx, hx + 2, hy, 5, 1, RIM);
  px(ctx, hx + 7, hy + 1, 1, 2, COAT_TRIM);

  // Glowing cyber-cyan tactical visor slit (6px wide x 2px tall)
  const vy = hy + (opts.tiltDown ? 4 : opts.tiltUp ? 2 : 3);
  px(ctx, hx + 2, vy, 7, 2, OUT);
  px(ctx, hx + 3, vy, 6, 2, visorColor);
  // Subtle lower cyan-bright optic reflection
  px(ctx, hx + 4, vy + 1, 4, 1, visorColor === MAG ? MAG : CYAN_B);
  // Animated sweeping pure-white hot glint
  const gx = Math.max(hx + 3, Math.min(hx + 7, hx + 5 + glintShift));
  px(ctx, gx, vy, opts.glintBright ? 3 : 2, 1, WHT);
  if (opts.glintBright) {
    px(ctx, Math.min(hx + 8, gx + 1), vy + 1, 1, 1, WHT);
  }

  // Optional leading optic speed gleam for dash / Iai lunge
  if (opts.speedStreak) {
    px(ctx, hx + 9, vy, 2, 1, visorColor);
    px(ctx, hx + 9, vy, 1, 1, WHT);
  }

  // Sharp armored cyber-menpo respirator jaw guard
  px(ctx, hx + 2, hy + 6, 6, 2, COAT_M);
  px(ctx, hx + 5, hy + 6, 3, 1, COAT_L);
  px(ctx, hx + 6, hy + 7, 1, 1, RIM);
}

/**
 * Compact 2-tier Cyber-Samurai shoulder pauldron (sode) with glowing cyan trim accent.
 */
export function drawPauldron(
  ctx: CanvasRenderingContext2D,
  pxX: number,
  pxY: number,
  bright = true,
): void {
  px(ctx, pxX - 1, pxY - 1, 6, 6, OUT);
  px(ctx, pxX, pxY, 4, 4, bright ? COAT_M : COAT_D);
  px(ctx, pxX, pxY, 4, 2, bright ? COAT_L : COAT_M);
  px(ctx, pxX + 1, pxY, 3, 1, RIM);
  // Subtle glowing cyber-cyan pauldron accent line
  px(ctx, pxX, pxY + 2, 3, 1, bright ? CYAN : CYAN_D);
  if (bright) {
    px(ctx, pxX + 2, pxY + 2, 1, 1, CYAN_B);
  }
}

/**
 * Slim back cyber-thruster spine module tucked cleanly under trenchcoat shoulders.
 */
export function drawSpineThruster(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  mode: 'idle' | 'run' | 'flame' | 'warm' | 'off',
): void {
  px(ctx, x - 1, y - 1, 5, 8, OUT);
  px(ctx, x, y, 3, 6, COAT_D);
  px(ctx, x + 1, y, 2, 4, COAT_M);
  px(ctx, x + 1, y, 1, 2, RIM);
  px(ctx, x, y + 4, 2, 2, mode === 'off' ? COAT_M : CYAN_D);

  if (mode === 'flame') {
    px(ctx, x - 1, y + 6, 4, 5, CYAN);
    px(ctx, x, y + 6, 2, 4, WHT);
    px(ctx, x, y + 11, 2, 2, CYAN_B);
  } else if (mode === 'warm') {
    px(ctx, x, y + 6, 2, 2, CYAN);
    px(ctx, x, y + 6, 1, 1, WHT);
  } else if (mode === 'idle' || mode === 'run') {
    px(ctx, x, y + 2, 1, 2, CYAN);
    if (mode === 'run') {
      px(ctx, x - 1, y + 5, 2, 1, CYAN_D);
    }
  }
}

/**
 * Sleek waist-mounted cyber scabbard (saya) slung across left hip.
 * When `sheathed: true`, draws the wrapped katana hilt (tsuka), cyan kashira pommel,
 * and golden-amber tsuba flush at the scabbard mouth for crisp Katana ZERO readability.
 */
export function drawWaistScabbard(
  ctx: CanvasRenderingContext2D,
  mouthX: number,
  mouthY: number,
  tailX: number,
  tailY: number,
  opts: { sheathed?: boolean; glint?: boolean; standbyPip?: boolean } = {},
): void {
  // Outer silhouette
  drawPixelLine(ctx, mouthX, mouthY, tailX, tailY, OUT, 4);
  // Matte dark scabbard body
  drawPixelLine(ctx, mouthX, mouthY, tailX, tailY, SCAB_D, 2);
  // Metallic upper ridge
  drawPixelLine(ctx, mouthX, mouthY - 1, tailX, tailY - 1, SCAB_M, 1);
  // Subtle glowing cyan emitter channel along mid sheath
  const mx1 = mouthX + (tailX - mouthX) * 0.2;
  const my1 = mouthY + (tailY - mouthY) * 0.2;
  const mx2 = mouthX + (tailX - mouthX) * 0.72;
  const my2 = mouthY + (tailY - mouthY) * 0.72;
  drawPixelLine(ctx, mx1, my1, mx2, my2, CYAN_D, 1);
  // Koiguchi (scabbard mouth collar)
  px(ctx, Math.round(mouthX) - 1, Math.round(mouthY) - 1, 3, 3, OUT);
  px(ctx, Math.round(mouthX), Math.round(mouthY), 2, 2, opts.sheathed ? AMBER : COAT_L);
  px(ctx, Math.round(mouthX), Math.round(mouthY), 1, 1, opts.sheathed ? WHT : CYAN_D);

  if (opts.sheathed) {
    // Protruding wrapped katana hilt (tsuka) & flush golden-amber tsuba extending forward-up from mouth
    const dx = mouthX - tailX;
    const dy = mouthY - tailY;
    const len = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;
    const endX = mouthX + ux * 5.8;
    const endY = mouthY + uy * 5.8;

    drawPixelLine(ctx, mouthX + ux * 0.8, mouthY + uy * 0.8, endX, endY, OUT, 4);
    drawPixelLine(ctx, mouthX + ux * 1.1, mouthY + uy * 1.1, endX, endY, COAT_M, 2);
    // Subtle diamond tsuka-ito wrap highlight along hilt spine
    drawPixelLine(ctx, mouthX + ux * 1.8, mouthY + uy * 1.8, mouthX + ux * 4.4, mouthY + uy * 4.4, RIM, 1);
    // Crisp cyan pommel cap (kashira)
    px(ctx, Math.round(endX), Math.round(endY), 1, 1, CYAN);

    // Perpendicular golden-amber tsuba guard flush at mouth
    const tgx = mouthX + ux * 0.6;
    const tgy = mouthY + uy * 0.6;
    drawPixelLine(ctx, tgx + nx * 1.8, tgy + ny * 1.8, tgx - nx * 1.8, tgy - ny * 1.8, OUT, 3);
    drawPixelLine(ctx, tgx + nx * 1.5, tgy + ny * 1.5, tgx - nx * 1.5, tgy - ny * 1.5, AMBER, 1);
    px(ctx, Math.round(tgx), Math.round(tgy), 1, 1, WHT);

    if (opts.standbyPip) {
      px(ctx, Math.round(tgx + ux * 0.5), Math.round(tgy - 1), 1, 1, CYAN_B);
    }
  }

  if (opts.glint) {
    drawCrossGlint(ctx, Math.round(mouthX + 1), Math.round(mouthY), 7, 5, CYAN);
  }
}

export type CoatTailMode = 'idle' | 'sprint' | 'wideWhip' | 'float' | 'updraft' | 'compact';

/**
 * Slim layered dark tactical trenchcoat tails with crisp rim lighting & cyan inner hem pip.
 */
export function drawTrenchcoatTail(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  mode: CoatTailMode,
  sway = 0,
): void {
  if (mode === 'updraft') {
    // Wind-blown split trenchcoat billowing UPWARD behind shoulders during fall / wallSlide
    px(ctx, tx - 10, ty - 6, 13, 10, OUT);
    px(ctx, tx - 9, ty - 5, 11, 8, COAT_D);
    px(ctx, tx - 8, ty - 5, 9, 4, COAT_M);
    px(ctx, tx - 9, ty - 5, 6, 1, RIM);
    px(ctx, tx - 8, ty + 2, 7, 1, CYAN_D);
    // Secondary whipped upper-left hem wisp
    px(ctx, tx - 14, ty - 8, 5, 5, OUT);
    px(ctx, tx - 13, ty - 7, 4, 3, COAT_M);
    px(ctx, tx - 13, ty - 7, 3, 1, COAT_L);
    px(ctx, tx - 13, ty - 5, 2, 1, CYAN);
    return;
  }

  if (mode === 'float') {
    // Weightless apex coat drifting gracefully out horizontally behind
    px(ctx, tx - 12, ty + 5, 15, 7, OUT);
    px(ctx, tx - 11, ty + 6, 13, 5, COAT_D);
    px(ctx, tx - 10, ty + 6, 10, 2, COAT_M);
    px(ctx, tx - 10, ty + 6, 5, 1, RIM);
    px(ctx, tx - 11, ty + 10, 9, 1, CYAN_D);
    px(ctx, tx - 10, ty + 10, 3, 1, CYAN);
    return;
  }

  if (mode === 'compact') {
    // Pulled taut down-back during upward jump launch
    px(ctx, tx - 5, ty + 7, 8, 12, OUT);
    px(ctx, tx - 4, ty + 8, 6, 10, COAT_D);
    px(ctx, tx - 3, ty + 8, 4, 5, COAT_M);
    px(ctx, tx - 4, ty + 17, 5, 1, CYAN_D);
    px(ctx, tx - 3, ty + 17, 2, 1, CYAN);
    return;
  }

  if (mode === 'sprint' || mode === 'wideWhip') {
    const reach = (mode === 'wideWhip' ? 14 : 11) + sway;
    const lift = mode === 'wideWhip' ? -1 : 0;
    // Upper long streaming coat tail
    px(ctx, tx - reach - 1, ty + 6 + lift, reach + 5, 7, OUT);
    px(ctx, tx - reach, ty + 7 + lift, reach + 4, 5, COAT_D);
    px(ctx, tx - reach + 1, ty + 7 + lift, reach + 2, 2, COAT_M);
    px(ctx, tx - reach + 1, ty + 7 + lift, Math.max(4, Math.floor(reach * 0.55)), 1, RIM);
    // Split lower hem trailing slightly below
    px(ctx, tx - reach + 2, ty + 11 + lift, reach + 2, 5, OUT);
    px(ctx, tx - reach + 3, ty + 12 + lift, reach, 3, COAT_D);
    px(ctx, tx - reach + 3, ty + 14 + lift, Math.max(4, reach - 2), 1, CYAN_D);
    px(ctx, tx - reach + 3, ty + 14 + lift, 3, 1, CYAN);
    return;
  }

  // 'idle': slim hanging asymmetric samurai trenchcoat tails with subtle rhythmic hem sway
  const flare = 3 + sway;
  px(ctx, tx - 2 - flare, ty + 8, 7 + flare, 11, OUT);
  px(ctx, tx - 1 - flare, ty + 9, 6 + flare, 9, COAT_D);
  px(ctx, tx - flare, ty + 9, 4 + flare, 5, COAT_M);
  px(ctx, tx - 1 - flare, ty + 9, 2 + Math.max(0, flare), 1, COAT_L);
  // Crisp front coat skirt flap
  px(ctx, tx + 4, ty + 9, 5, 8, OUT);
  px(ctx, tx + 5, ty + 10, 3, 6, COAT_D);
  px(ctx, tx + 6, ty + 10, 2, 4, COAT_M);
  // Glowing deep-cyan lower trenchcoat hem trim
  px(ctx, tx - 1 - flare, ty + 17, 5 + flare, 1, CYAN_D);
  px(ctx, tx - flare, ty + 17, 2, 1, CYAN);
}

export interface TorsoOpts {
  chestExpand?: boolean;
  crouched?: boolean;
  leanForward?: boolean;
  showPauldron?: boolean;
}

/**
 * Slim layered indigo/charcoal Cyber-Samurai trenchcoat torso + high upturned collar
 * aligned to Verlet scarf neck anchor (approx tx+2, ty -> (30, 26) standing).
 */
export function drawSamuraiTorso(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  opts: TorsoOpts = {},
): void {
  const h = opts.crouched ? 10 : 11;
  const w = opts.chestExpand ? 10 : 9;

  // Outer silhouette
  px(ctx, tx - 1, ty - 1, w + 2, h + 2, OUT);
  // Deep indigo trenchcoat base
  px(ctx, tx, ty, w, h, COAT_D);
  // Layered diagonal samurai haori/trenchcoat fold
  px(ctx, tx + 1, ty + 1, w - 2, h - 2, COAT_M);
  px(ctx, tx + 3, ty + 1, w - 4, 5, COAT_L);
  // Crisp leading lapel rim highlight
  px(ctx, tx + w - 2, ty + 1, 1, 6, RIM);
  px(ctx, tx + 4, ty + 2, 1, 5, COAT_TRIM);

  // Subtle vertical cyber-cyan tech seam on chest
  px(ctx, tx + 5, ty + 3, 2, 3, CYAN_DD);
  px(ctx, tx + 6, ty + 3, 1, 2, CYAN);

  // Samurai obi sash & tactical belt
  const beltY = ty + h - 3;
  px(ctx, tx, beltY, w, 3, SASH_D);
  px(ctx, tx + 1, beltY, w - 2, 1, SASH_M);
  px(ctx, tx + 4, beltY, 3, 2, AMBER);
  px(ctx, tx + 5, beltY, 1, 1, WHT);

  // High upturned tactical collar wrapping neck cleanly into Verlet neon scarf!
  px(ctx, tx - 2, ty - 2, w + 3, 4, OUT);
  px(ctx, tx - 1, ty - 1, w + 1, 3, COAT_D);
  px(ctx, tx - 1, ty - 1, 3, 2, COAT_M);
  px(ctx, tx - 1, ty - 1, 2, 1, RIM); // upturned rear collar rim
  px(ctx, tx + w - 2, ty - 1, 2, 2, COAT_L);
  // Glowing cyber-cyan inner collar channel right at scarf anchor (tx+2, ty)
  px(ctx, tx, ty, w - 1, 2, CYAN_D);
  px(ctx, tx + 1, ty, w - 3, 1, CYAN);
  px(ctx, tx + (opts.leanForward ? 4 : 3), ty, 2, 1, WHT);

  if (opts.showPauldron !== false) {
    drawPauldron(ctx, tx + 2, ty + 1, true);
  }
}

export interface LegOpts {
  kneeOffsetX?: number;
  kneeOffsetY?: number;
  bootExtend?: number;
  bootSpark?: boolean;
}

/**
 * Articulated 2-segment cyber-shinobi leg (hip -> knee -> ankle -> tabi boot)
 * with distinct front/rear shading and glowing cyan boot sole accent.
 */
export function drawSamuraiLeg(
  ctx: CanvasRenderingContext2D,
  hipX: number,
  hipY: number,
  footX: number,
  footY: number,
  isFront: boolean,
  opts: LegOpts = {},
): void {
  const kneeX = Math.round((hipX + footX) * 0.5 + (opts.kneeOffsetX ?? (isFront ? 1.5 : 0.5)));
  const kneeY = Math.round((hipY + footY) * 0.5 + (opts.kneeOffsetY ?? -0.5));
  const bootExt = opts.bootExtend ?? 2;

  const thighColor = isFront ? COAT_M : SUIT_D;
  const shinColor = isFront ? COAT_L : SUIT_M;

  // Crisp silhouette outline along thigh & shin
  drawPixelLine(ctx, hipX, hipY, kneeX, kneeY, OUT, 5);
  drawPixelLine(ctx, kneeX, kneeY, footX, footY - 1, OUT, 5);
  // Boot silhouette
  px(ctx, footX - 2, footY - 3, 5 + bootExt, 4, OUT);

  // Tapered thigh & armored greave shin
  drawPixelLine(ctx, hipX, hipY, kneeX, kneeY, thighColor, 3);
  drawPixelLine(ctx, kneeX, kneeY, footX, footY - 1, isFront ? COAT_M : SUIT_D, 3);

  if (isFront) {
    // Crisp knee guard plate + shin highlight ridge
    px(ctx, kneeX, kneeY - 1, 2, 2, RIM);
    drawPixelLine(ctx, kneeX + 1, kneeY, footX + 1, footY - 2, shinColor, 1);
  }

  // Sleek cyber-tabi armored boot
  px(ctx, footX - 1, footY - 2, 3 + bootExt, 2, isFront ? COAT_L : COAT_M);
  if (isFront) {
    px(ctx, footX + 1, footY - 2, 1 + bootExt, 1, RIM);
    px(ctx, footX + bootExt, footY - 1, 2, 1, CYAN_D);
  }
  if (opts.bootSpark) {
    px(ctx, footX + bootExt + 1, footY - 2, 1, 3, CYAN);
    px(ctx, footX + bootExt + 1, footY - 1, 1, 1, WHT);
  }
}

/** Shared 6-frame cyber-shinobi stride legs for seamless transitions across stances/weapons. */
export function drawRunLegs(
  ctx: CanvasRenderingContext2D,
  tx: number,
  bob: number,
  frame: number,
): void {
  switch (frame % 6) {
    case 0: // Wide Contact A
      drawSamuraiLeg(ctx, tx + 2, 36 + bob, 20, 45, false, { kneeOffsetX: -1, bootExtend: 1 });
      drawSamuraiLeg(ctx, tx + 6, 36 + bob, 40, 47, true, { kneeOffsetX: 2, bootExtend: 2 });
      break;
    case 1: // Down A (compressed passing)
      drawSamuraiLeg(ctx, tx + 3, 37 + bob, 27, 46, false, { kneeOffsetX: 2, bootExtend: 1 });
      drawSamuraiLeg(ctx, tx + 5, 37 + bob, 34, 47, true, { kneeOffsetX: 2, bootExtend: 2 });
      break;
    case 2: // High Drive A (push-off + high knee drive)
      drawSamuraiLeg(ctx, tx + 2, 35 + bob, 19, 47, false, { kneeOffsetX: -1, bootExtend: 1 });
      drawSamuraiLeg(ctx, tx + 6, 35 + bob, 39, 42, true, {
        kneeOffsetX: 3,
        kneeOffsetY: -2,
        bootExtend: 2,
      });
      break;
    case 3: // Wide Contact B
      drawSamuraiLeg(ctx, tx + 6, 36 + bob, 40, 47, false, { kneeOffsetX: 2, bootExtend: 2 });
      drawSamuraiLeg(ctx, tx + 2, 36 + bob, 20, 45, true, { kneeOffsetX: -1, bootExtend: 1 });
      break;
    case 4: // Down B (compressed passing)
      drawSamuraiLeg(ctx, tx + 5, 37 + bob, 34, 47, false, { kneeOffsetX: 2, bootExtend: 2 });
      drawSamuraiLeg(ctx, tx + 3, 37 + bob, 27, 46, true, { kneeOffsetX: 2, bootExtend: 1 });
      break;
    case 5: // High Drive B
      drawSamuraiLeg(ctx, tx + 6, 35 + bob, 39, 42, false, {
        kneeOffsetX: 3,
        kneeOffsetY: -2,
        bootExtend: 2,
      });
      drawSamuraiLeg(ctx, tx + 2, 35 + bob, 19, 47, true, { kneeOffsetX: -1, bootExtend: 1 });
      break;
  }
}

export function drawSamuraiArm(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  hx: number,
  hy: number,
  isFront = true,
  wristAccent: string = CYAN,
): void {
  drawPixelLine(ctx, sx, sy, hx, hy, OUT, 4);
  drawPixelLine(ctx, sx, sy, hx, hy, isFront ? COAT_M : SUIT_M, 2);
  if (isFront) {
    const mx = Math.round((sx + hx) * 0.5);
    const my = Math.round((sy + hy) * 0.5);
    px(ctx, mx, my - 1, 2, 1, RIM);
    // Cyber glove wrist pip
    px(ctx, Math.round(hx), Math.round(hy), 1, 1, wristAccent);
  }
}

/** Shared ultra-low aerodynamic dash body chassis (collar aligned at (29, 31)). */
export function drawDashChassis(
  ctx: CanvasRenderingContext2D,
  amberAccent = false,
): void {
  // Blazing multi-layered horizontal energy dart wake (left half)
  px(ctx, 2, 30, 22, 7, amberAccent ? AMBER_D : CYAN_DD);
  px(ctx, 5, 31, 20, 5, CYAN);
  px(ctx, 9, 32, 16, 3, amberAccent ? AMBER : CYAN_B);
  px(ctx, 13, 33, 12, 1, WHT);
  // Razor supersonic speed lines flanking dart
  px(ctx, 0, 27, 14, 1, amberAccent ? AMBER : CYAN);
  px(ctx, 3, 29, 10, 1, WHT);
  px(ctx, 1, 38, 16, 1, CYAN);
  px(ctx, 6, 40, 11, 1, amberAccent ? AMBER_D : CYAN_D);

  // Stretched trailing rear leg
  drawSamuraiLeg(ctx, 24, 36, 14, 43, false, { kneeOffsetX: -2, bootExtend: 2 });

  // Ultra-low horizontal aerodynamic trenchcoat body (collar near (29, 31) = local (-3, -17)!)
  px(ctx, 19, 29, 19, 10, OUT);
  px(ctx, 20, 30, 17, 8, COAT_D);
  px(ctx, 22, 30, 15, 4, COAT_M);
  px(ctx, 24, 30, 12, 2, COAT_L);
  px(ctx, 25, 30, 10, 1, RIM);
  px(ctx, 20, 37, 13, 1, CYAN);
  // Sleek glowing cyan collar aligned right at (29, 31)
  px(ctx, 27, 30, 7, 2, CYAN_D);
  px(ctx, 28, 30, 5, 1, CYAN);
  px(ctx, 30, 30, 2, 1, WHT);
  // Tucked aerodynamic pauldron
  drawPauldron(ctx, 31, 30, true);

  // Forward-driving front knee & cyber boot
  drawSamuraiLeg(ctx, 32, 36, 43, 44, true, {
    kneeOffsetX: 3,
    kneeOffsetY: -2,
    bootExtend: 2,
    bootSpark: true,
  });

  // Forward-lunging helmet + blazing phase visor streak
  drawSamuraiHead(ctx, 35, 25, { glintBright: true, glintShift: 2, speedStreak: true });
  // Extended visor energy streak ahead of helmet
  px(ctx, 44, 28, 5, 2, CYAN);
  px(ctx, 44, 28, 4, 1, WHT);
}
