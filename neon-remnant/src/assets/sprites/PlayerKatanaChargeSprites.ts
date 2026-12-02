import { bakePlayerSpriteSet, px, type PlayerSpriteSet } from '../PixelUtils';
import {
  W,
  H,
  OUT,
  COAT_M,
  CYAN,
  CYAN_B,
  CYAN_D,
  CYAN_DD,
  VIOLET,
  VIOLET_D,
  AMBER,
  MAG,
  WHT,
  drawPixelLine,
  drawPlasmaKatana,
  drawSlashArcPixels,
  drawCrossGlint,
  drawSamuraiHead,
  drawSpineThruster,
  drawWaistScabbard,
  drawTrenchcoatTail,
  drawSamuraiTorso,
  drawSamuraiLeg,
  drawRunLegs,
  drawSamuraiArm,
} from './PlayerAnatomyPrimitives';

// --- v3.0 BLADE MORPH SLASH (2 frames): quick-swap cyan-gold interwoven morph horizontal cleave ---
export function bakeBladeMorphSlashFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;

    if (f === 0) {
      // Frame 0: Explosive morph flash-draw horizontal cleave with cyan-gold interwoven plasma bands
      px(ctx, 1, 25, 62, 6, CYAN_DD);
      px(ctx, 4, 26, 59, 4, CYAN);
      px(ctx, 6, 29, 56, 2, AMBER);
      px(ctx, 10, 27, 53, 1, WHT);
      px(ctx, 12, 24, 44, 1, AMBER);

      const tx = 21;
      const ty = 28;
      const hx = 26;
      const hy = 19;

      drawSpineThruster(ctx, tx - 3, ty + 1, 'flame');
      drawTrenchcoatTail(ctx, tx, ty - 1, 'wideWhip', 4);
      drawWaistScabbard(ctx, tx + 1, ty + 8, tx - 13, ty + 12, { sheathed: false });

      drawSamuraiLeg(ctx, tx, 37, 11, 47, false, { kneeOffsetX: -2, bootExtend: 2 });
      drawSamuraiLeg(ctx, tx + 8, 37, 37, 47, true, { kneeOffsetX: 4, bootExtend: 2, bootSpark: true });

      drawSamuraiArm(ctx, tx + 1, ty + 3, tx + 1, ty + 8, false, AMBER);
      drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true });
      drawSamuraiHead(ctx, hx, hy, { glintBright: true, glintShift: 2, speedStreak: true });

      // Supercharged cyan-gold interwoven plasma katana snapped horizontally forward
      const gx = 36;
      const gy = 28;
      drawPlasmaKatana(ctx, gx, gy, 63, 26, {
        curve: 0.4,
        thickness: 3,
        amberTip: true,
        tipSparks: true,
        sparkPhase: 0,
      });
      // Interwoven gold-amber plasma edge ribbon hugging lower blade
      drawPixelLine(ctx, gx + 4, gy + 1, 61, 28, AMBER, 1);
      drawSamuraiArm(ctx, tx + 6, ty + 2, gx, gy, true, AMBER);

      drawCrossGlint(ctx, tx + 2, ty + 8, 6, 4, AMBER);
      drawCrossGlint(ctx, gx, gy, 7, 5, CYAN);
      return;
    }

    // Frame 1: Wide horizontal interwoven cyan + gold-amber twin crescent follow-through
    const tx = 25;
    const ty = 26;
    const hx = 29;
    const hy = 17;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'warm');
    drawTrenchcoatTail(ctx, tx, ty, 'wideWhip', 2);
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 12, ty + 14, { sheathed: false });

    drawSamuraiLeg(ctx, tx, 36, 17, 47, false, { kneeOffsetX: -2, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 7, 36, 39, 47, true, { kneeOffsetX: 3, bootExtend: 2 });

    // Interwoven twin-layer morph sweep (outer cyan + inner amber-gold + blazing white core)
    drawSlashArcPixels(ctx, 35, 27, 26, 19, 0.72, -0.82, CYAN, WHT, AMBER);
    drawSlashArcPixels(ctx, 35, 27, 21, 15, 0.55, -0.68, AMBER, WHT);

    drawSamuraiTorso(ctx, tx, ty, { chestExpand: true, leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { glintBright: true, glintShift: 2, speedStreak: true });

    const gx = 40;
    const gy = 25;
    drawPlasmaKatana(ctx, gx, gy, 62, 17, {
      curve: 1.0,
      thickness: 3,
      amberTip: true,
      tipSparks: true,
      sparkPhase: 1,
    });
    drawPixelLine(ctx, gx + 4, gy + 1, 60, 19, AMBER, 1);
    drawSamuraiArm(ctx, tx + 6, ty + 3, gx, gy, true, AMBER);

    px(ctx, 56, 13, 2, 1, AMBER);
    px(ctx, 59, 22, 2, 1, CYAN);
    px(ctx, 51, 31, 2, 1, WHT);
  });
}

// --- v3.0 BLADE CHARGE HOLD (2 frames): crouched mobile iai stance, cracked-open pulsing scabbard ---
export function bakeBladeChargeHoldFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;
    const tx = 27;
    const ty = 29;
    const hx = 31;
    const hy = 20;

    drawSpineThruster(ctx, tx - 3, ty + 1, f === 1 ? 'flame' : 'warm');
    drawTrenchcoatTail(ctx, tx, ty - 1, 'sprint', f === 1 ? 2 : 0);

    // Agile wide mobile iai crouch legs
    drawSamuraiLeg(ctx, tx, 38, 21, 47, false, { kneeOffsetX: -2, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 7, 38, 39, 47, true, {
      kneeOffsetX: 3,
      bootExtend: 2,
      bootSpark: f === 1,
    });

    // Rear hand clamped steadily on scabbard collar
    drawSamuraiArm(ctx, tx + 1, ty + 3, tx + 1, ty + 8, false, CYAN);

    drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true, chestExpand: f === 1 });
    drawSamuraiHead(ctx, hx, hy, {
      tiltDown: true,
      glintBright: true,
      glintShift: f === 1 ? 2 : 1,
      speedStreak: f === 1,
    });

    // Hip scabbard with katana CRACKED SLIGHTLY OPEN emitting pulsing cyan-white plasma light!
    const mouthX = 29;
    const mouthY = 37;
    drawWaistScabbard(ctx, mouthX, mouthY, 15, 42, { sheathed: false });

    // Exposed glowing plasma blade sliver peeking ~5px out of scabbard mouth
    px(ctx, 29, 34, 6, 4, f === 1 ? CYAN : CYAN_D);
    drawPixelLine(ctx, mouthX, mouthY, 34, 35, CYAN, 2);
    drawPixelLine(ctx, mouthX + 1, mouthY - 1, 34, 35, WHT, 1);

    // Displaced wrapped katana hilt (tsuka) & amber tsuba held taut by front hand
    drawPixelLine(ctx, 34, 35, 39, 33, OUT, 4);
    drawPixelLine(ctx, 35, 35, 39, 33, COAT_M, 2);
    px(ctx, 39, 33, 1, 1, CYAN);
    drawPixelLine(ctx, 33, 33, 35, 37, OUT, 3);
    drawPixelLine(ctx, 33, 33, 35, 37, AMBER, 1);
    px(ctx, 34, 35, 1, 1, WHT);

    // Front hand clamped tightly on cracked-open katana hilt
    drawSamuraiArm(ctx, tx + 5, ty + 3, 37, 34, true, f === 1 ? WHT : CYAN);

    if (f === 0) {
      // Frame 0: Focused simmering plasma leak + subtle converging energy motes
      drawCrossGlint(ctx, 31, 36, 4, 3, CYAN);
      px(ctx, 24, 34, 1, 1, CYAN_B);
      px(ctx, 37, 30, 1, 1, CYAN);
      px(ctx, 22, 41, 2, 1, CYAN_D);
    } else {
      // Frame 1: High-intensity pulsing cyan-white iai energy surge + flaring cross glint
      drawCrossGlint(ctx, 32, 36, 8, 6, CYAN);
      px(ctx, 28, 34, 7, 1, WHT);
      px(ctx, 21, 31, 2, 1, CYAN);
      px(ctx, 41, 29, 2, 1, WHT);
      px(ctx, 43, 36, 2, 1, CYAN_B);
      px(ctx, 18, 37, 2, 1, CYAN);
    }
  });
}

// --- v8.0 BLADE CHARGE RUN (6 frames): full-speed forward-leaning sprint with glowing cracked-open hilt & scabbard sparks (ZERO foot sliding!) ---
export function bakeBladeChargeRunFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 6;
    const bob = [0, 1, -1, 0, 1, -1][f];
    const coatSway = [1, 0, 2, 1, 0, 2][f];
    const surge = f % 2 === 1;

    const tx = 27;
    const ty = 27 + bob;
    const hx = 32;
    const hy = 19 + bob;

    drawSpineThruster(ctx, tx - 3, ty + 2, surge ? 'flame' : 'warm');
    drawTrenchcoatTail(ctx, tx, ty, 'sprint', coatSway);

    // Full 6-frame articulated cyber-shinobi run legs (100% synced stride, ZERO foot sliding!)
    drawRunLegs(ctx, tx, bob, f);

    // Rear (left) hand reaching forward across hip gripping glowing slightly-unsheathed scabbard collar / hilt base
    const mouthX = tx + 2;
    const mouthY = ty + 8;
    drawSamuraiArm(ctx, tx + 1, ty + 3, mouthX, mouthY, false, CYAN);

    drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true, chestExpand: surge });
    drawSamuraiHead(ctx, hx, hy, {
      tiltDown: true,
      glintBright: true,
      glintShift: f % 3,
      speedStreak: f === 2 || f === 5 || surge,
    });

    // Hip scabbard angled tightly along sprinting waist with blade cracked slightly open (~4px plasma glow!)
    drawWaistScabbard(ctx, mouthX, mouthY, tx - 12, ty + 13, { sheathed: false });

    // Glowing slightly-unsheathed plasma sliver gleaming out of koiguchi mouth
    px(ctx, mouthX, mouthY - 2, 5, 3, surge ? CYAN : CYAN_D);
    drawPixelLine(ctx, mouthX, mouthY, mouthX + 5, mouthY - 2, CYAN, 2);
    drawPixelLine(ctx, mouthX + 1, mouthY - 1, mouthX + 5, mouthY - 2, WHT, 1);

    // Displaced wrapped katana hilt (tsuka) + amber tsuba gripped taut by front (right) hand
    const tsubaX = mouthX + 5;
    const tsubaY = mouthY - 2;
    drawPixelLine(ctx, tsubaX, tsubaY, tsubaX + 5, tsubaY - 2, OUT, 4);
    drawPixelLine(ctx, tsubaX + 1, tsubaY, tsubaX + 5, tsubaY - 2, COAT_M, 2);
    px(ctx, tsubaX + 5, tsubaY - 2, 1, 1, CYAN);
    drawPixelLine(ctx, tsubaX - 1, tsubaY - 2, tsubaX + 1, tsubaY + 2, OUT, 3);
    drawPixelLine(ctx, tsubaX - 1, tsubaY - 2, tsubaX + 1, tsubaY + 2, AMBER, 1);
    px(ctx, tsubaX, tsubaY, 1, 1, WHT);

    // Front (right) hand clamped taut onto tsuba/hilt ready to unleash 180° Half-Moon Cleave at any moment!
    drawSamuraiArm(ctx, tx + 5, ty + 3, tsubaX + 2, tsubaY - 1, true, surge ? WHT : CYAN);

    // Animated cyan electric sparks crackling off the scabbard & tsuba across all 6 frames
    drawCrossGlint(ctx, mouthX + 2, mouthY - 1, surge ? 6 : 4, surge ? 4 : 3, CYAN);
    const sparkOffsets: ReadonlyArray<[number, number, number, number]> = [
      [-8, 12, -13, 15],
      [-5, 11, -11, 16],
      [-10, 10, -14, 13],
      [-6, 13, -12, 11],
      [-9, 14, -15, 14],
      [-4, 12, -10, 15],
    ];
    const [s1x, s1y, s2x, s2y] = sparkOffsets[f];
    px(ctx, tx + s1x, ty + s1y, 2, 1, CYAN);
    px(ctx, tx + s2x, ty + s2y, 2, 1, surge ? WHT : CYAN_B);
    if (f % 3 === 0) {
      drawPixelLine(ctx, mouthX - 2, mouthY + 2, tx - 9, ty + 14, CYAN_B, 1);
    } else if (f % 3 === 1) {
      px(ctx, tsubaX + 4, tsubaY - 4, 2, 1, CYAN);
      px(ctx, tx - 7, ty + 9, 1, 2, WHT);
    } else {
      drawPixelLine(ctx, mouthX - 4, mouthY + 3, tx - 12, ty + 11, CYAN, 1);
    }
  });
}

// --- v8.0 BLADE CHARGE AIR (2 frames): airborne knee-tucked sheathed charge pose ---
export function bakeBladeChargeAirFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;
    const tx = 27;
    const ty = 22 + f;
    const hx = 30;
    const hy = 13 + f;

    drawSpineThruster(ctx, tx - 3, ty + 2, f === 1 ? 'flame' : 'warm');
    drawTrenchcoatTail(ctx, tx, ty, f === 0 ? 'float' : 'updraft');

    // Athletically tucked airborne knees — crisp silhouette with high mobility readability
    drawSamuraiLeg(ctx, tx + 1, 32 + f, 21, 39 + f, false, {
      kneeOffsetX: -3,
      kneeOffsetY: -2,
      bootExtend: 1,
    });
    drawSamuraiLeg(ctx, tx + 6, 31 + f, 36, 37 + f, true, {
      kneeOffsetX: 4,
      kneeOffsetY: -3,
      bootExtend: 2,
      bootSpark: f === 1,
    });

    const mouthX = tx + 2;
    const mouthY = ty + 8;
    drawSamuraiArm(ctx, tx + 1, ty + 3, mouthX, mouthY, false, CYAN);

    drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true, chestExpand: f === 1 });
    drawSamuraiHead(ctx, hx, hy, {
      tiltDown: true,
      glintBright: true,
      glintShift: f === 1 ? 2 : 1,
      speedStreak: f === 1,
    });

    // Cracked-open hip scabbard glowing brightly mid-air
    drawWaistScabbard(ctx, mouthX, mouthY, tx - 11, ty + 12, { sheathed: false });
    px(ctx, mouthX, mouthY - 2, 6, 3, f === 1 ? CYAN : CYAN_D);
    drawPixelLine(ctx, mouthX, mouthY, mouthX + 5, mouthY - 2, CYAN, 2);
    drawPixelLine(ctx, mouthX + 1, mouthY - 1, mouthX + 5, mouthY - 2, WHT, 1);

    const tsubaX = mouthX + 5;
    const tsubaY = mouthY - 2;
    drawPixelLine(ctx, tsubaX, tsubaY, tsubaX + 5, tsubaY - 2, OUT, 4);
    drawPixelLine(ctx, tsubaX + 1, tsubaY, tsubaX + 5, tsubaY - 2, COAT_M, 2);
    px(ctx, tsubaX + 5, tsubaY - 2, 1, 1, CYAN);
    drawPixelLine(ctx, tsubaX - 1, tsubaY - 2, tsubaX + 1, tsubaY + 2, OUT, 3);
    drawPixelLine(ctx, tsubaX - 1, tsubaY - 2, tsubaX + 1, tsubaY + 2, AMBER, 1);
    px(ctx, tsubaX, tsubaY, 1, 1, WHT);

    drawSamuraiArm(ctx, tx + 5, ty + 3, tsubaX + 2, tsubaY - 1, true, f === 1 ? WHT : CYAN);

    // Mid-air converging charge sparks & glowing koiguchi cross-glint
    drawCrossGlint(ctx, mouthX + 2, mouthY - 1, f === 1 ? 8 : 5, f === 1 ? 5 : 4, CYAN);
    if (f === 0) {
      px(ctx, 18, 28, 2, 1, CYAN);
      px(ctx, 41, 24, 2, 1, CYAN_B);
      px(ctx, 24, 38, 1, 2, WHT);
    } else {
      drawPixelLine(ctx, 16, 26, 23, 30, CYAN, 1);
      drawPixelLine(ctx, 44, 22, 38, 27, WHT, 1);
      px(ctx, 19, 36, 2, 1, VIOLET);
      px(ctx, 42, 33, 2, 1, CYAN);
    }
  });
}

// --- v8.0 BLADE 180° HALF-MOON CLEAVE (3 frames): bold turning grand-arc half-moon slash curtain! ---
export function bakeBladeChargeCleaveFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 3;

    if (f === 0) {
      // Frame 0: Explosive turning wind-snap unleashing upper-to-forward half-moon curtain!
      const tx = 24;
      const ty = 26;
      const hx = 28;
      const hy = 17;

      // Upper 100° grand crescent curtain opening from overhead
      drawSlashArcPixels(ctx, 32, 26, 29, 24, -Math.PI * 0.92, -0.1, VIOLET, CYAN_B, VIOLET_D);
      drawSlashArcPixels(ctx, 32, 26, 26, 21, -Math.PI * 0.86, -0.05, CYAN, WHT, CYAN_B);

      drawSpineThruster(ctx, tx - 3, ty + 2, 'flame');
      drawTrenchcoatTail(ctx, tx, ty, 'wideWhip', 4);
      drawWaistScabbard(ctx, tx, ty + 8, tx - 13, ty + 13, { sheathed: false });

      drawSamuraiLeg(ctx, tx, 36, 15, 47, false, { kneeOffsetX: -2, bootExtend: 2 });
      drawSamuraiLeg(ctx, tx + 7, 36, 39, 47, true, { kneeOffsetX: 3, bootExtend: 2, bootSpark: true });

      drawSamuraiTorso(ctx, tx, ty, { chestExpand: true, leanForward: true });
      drawSamuraiHead(ctx, hx, hy, { tiltUp: true, glintBright: true, glintShift: 2, speedStreak: true });

      const gx = 37;
      const gy = 21;
      drawPlasmaKatana(ctx, gx, gy, 62, 6, {
        curve: 1.8,
        thickness: 3,
        chromaticEdge: true,
        tipSparks: true,
        sparkPhase: 0,
      });
      drawSamuraiArm(ctx, tx + 6, ty + 2, gx, gy, true, WHT);
      drawCrossGlint(ctx, tx + 1, ty + 8, 7, 5, CYAN);
      return;
    }

    if (f === 1) {
      // Frame 1: Peak 180° Half-Moon Cleave — colossal full front 180° blade curtain + grand stretched samurai posture!
      const tx = 21;
      const ty = 27;
      const hx = 26;
      const hy = 18;

      // Full 180° three-band pixel half-moon curtain spanning top-to-bottom across front hemisphere!
      drawSlashArcPixels(ctx, 31, 25, 31, 23, -Math.PI * 0.56, Math.PI * 0.56, VIOLET, CYAN_B, MAG);
      drawSlashArcPixels(ctx, 31, 25, 28, 21, -Math.PI * 0.54, Math.PI * 0.54, CYAN, WHT, CYAN_B);
      drawSlashArcPixels(ctx, 31, 25, 24, 18, -Math.PI * 0.48, Math.PI * 0.48, CYAN_B, WHT);

      drawSpineThruster(ctx, tx - 3, ty + 1, 'flame');
      drawTrenchcoatTail(ctx, tx, ty - 1, 'wideWhip', 5);
      drawWaistScabbard(ctx, tx, ty + 8, tx - 14, ty + 11, { sheathed: false });

      drawSamuraiLeg(ctx, tx, 36, 11, 47, false, { kneeOffsetX: -3, bootExtend: 2 });
      drawSamuraiLeg(ctx, tx + 8, 36, 38, 47, true, { kneeOffsetX: 4, bootExtend: 2, bootSpark: true });

      drawSamuraiTorso(ctx, tx, ty, { chestExpand: true, leanForward: true });
      drawSamuraiHead(ctx, hx, hy, { glintBright: true, glintShift: 2, speedStreak: true });

      const gx = 36;
      const gy = 26;
      drawPlasmaKatana(ctx, gx, gy, 63, 25, {
        curve: 1.2,
        thickness: 3,
        chromaticEdge: true,
        amberTip: true,
        tipSparks: true,
        sparkPhase: 1,
      });
      drawSamuraiArm(ctx, tx + 6, ty + 2, gx, gy, true, WHT);
      drawCrossGlint(ctx, 56, 25, 9, 7, WHT);
      return;
    }

    // Frame 2: Deep low-forward grand turning follow-through with lingering lower half-moon wake!
    const tx = 25;
    const ty = 28;
    const hx = 29;
    const hy = 19;

    drawSlashArcPixels(ctx, 33, 26, 28, 22, -0.35, Math.PI * 0.68, CYAN, WHT, VIOLET);

    drawSpineThruster(ctx, tx - 3, ty + 2, 'warm');
    drawTrenchcoatTail(ctx, tx, ty, 'wideWhip', 2);
    drawWaistScabbard(ctx, tx + 1, ty + 8, tx - 12, ty + 13, { sheathed: false });

    drawSamuraiLeg(ctx, tx, 37, 17, 47, false, { kneeOffsetX: -2, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 7, 36, 40, 47, true, { kneeOffsetX: 3, bootExtend: 2 });

    drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintBright: true, glintShift: 1 });

    const gx = 39;
    const gy = 33;
    drawPlasmaKatana(ctx, gx, gy, 62, 46, {
      curve: 1.3,
      thickness: 3,
      chromaticEdge: true,
      tipSparks: true,
      sparkPhase: 1,
    });
    drawSamuraiArm(ctx, tx + 6, ty + 3, gx, gy, true, CYAN);
    px(ctx, 57, 41, 2, 1, VIOLET);
    px(ctx, 53, 45, 2, 1, CYAN_B);
  });
}

// --- v3.0 BLADE CHARGE RELEASE (2 frames): hyper-extended horizontal dimensional iai break-through ---
export function bakeBladeChargeReleaseFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;

    if (f === 0) {
      // Frame 0: Blistering full-span 64px white-cyan dimensional break-through flash!
      px(ctx, 0, 23, 64, 9, CYAN_DD);
      px(ctx, 0, 25, 64, 5, CYAN);
      px(ctx, 0, 24, 58, 1, MAG);
      px(ctx, 6, 31, 58, 1, MAG);
      px(ctx, 0, 26, 64, 3, CYAN_B);
      px(ctx, 0, 27, 64, 1, WHT);
      drawPixelLine(ctx, 4, 19, 28, 25, CYAN, 1);
      drawPixelLine(ctx, 38, 18, 62, 24, WHT, 1);
      drawPixelLine(ctx, 8, 35, 34, 31, CYAN_B, 1);

      const tx = 18;
      const ty = 29;
      const hx = 24;
      const hy = 20;

      drawSpineThruster(ctx, tx - 3, ty + 1, 'flame');
      drawTrenchcoatTail(ctx, tx, ty - 1, 'wideWhip', 5);
      drawWaistScabbard(ctx, tx, ty + 8, tx - 14, ty + 10, { sheathed: false });

      drawSamuraiLeg(ctx, tx, 38, 7, 45, false, { kneeOffsetX: -3, bootExtend: 2 });
      drawSamuraiLeg(ctx, tx + 8, 37, 35, 47, true, {
        kneeOffsetX: 4,
        kneeOffsetY: -2,
        bootExtend: 2,
        bootSpark: true,
      });

      drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true });
      drawSamuraiHead(ctx, hx, hy, { glintBright: true, glintShift: 2, speedStreak: true });

      const gx = 35;
      const gy = 27;
      drawPlasmaKatana(ctx, gx, gy, 63, 27, {
        curve: 0,
        thickness: 3,
        chromaticEdge: true,
        tipSparks: true,
        sparkPhase: 0,
      });
      drawSamuraiArm(ctx, tx + 6, ty + 2, gx, gy, true, WHT);
      drawCrossGlint(ctx, gx, gy, 9, 6, CYAN);
      return;
    }

    // Frame 1: High-speed dimensional follow-through brake with lingering spatial crackle lines
    px(ctx, 0, 27, 64, 2, CYAN_D);
    px(ctx, 4, 27, 58, 1, CYAN);
    px(ctx, 14, 27, 42, 1, WHT);
    px(ctx, 2, 22, 18, 1, CYAN);
    px(ctx, 44, 21, 18, 1, WHT);
    px(ctx, 10, 34, 22, 1, MAG);

    const tx = 23;
    const ty = 27;
    const hx = 28;
    const hy = 18;

    drawSpineThruster(ctx, tx - 3, ty + 1, 'flame');
    drawTrenchcoatTail(ctx, tx, ty, 'wideWhip', 3);
    drawWaistScabbard(ctx, tx + 1, ty + 8, tx - 12, ty + 13, { sheathed: false });

    drawSamuraiLeg(ctx, tx, 36, 15, 47, false, { kneeOffsetX: -2, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 7, 36, 39, 47, true, { kneeOffsetX: 3, bootExtend: 2, bootSpark: true });

    drawSamuraiTorso(ctx, tx, ty, { chestExpand: true, leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { glintBright: true, glintShift: 2, speedStreak: true });

    const gx = 39;
    const gy = 26;
    drawPlasmaKatana(ctx, gx, gy, 63, 15, {
      curve: 1.1,
      thickness: 3,
      chromaticEdge: true,
      amberTip: true,
      tipSparks: true,
      sparkPhase: 1,
    });
    drawSamuraiArm(ctx, tx + 6, ty + 2, gx, gy, true, WHT);
    drawCrossGlint(ctx, 56, 18, 6, 6, WHT);
  });
}

// --- v3.0 BLADE CHARGE UP RELEASE (2 frames): soaring rising-dragon upward spiral cut ---
export function bakeBladeChargeUpReleaseFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;

    if (f === 0) {
      // Frame 0: Soaring rising-dragon launch with electric spiral plasma ribbons coiling skyward
      drawPixelLine(ctx, 19, 45, 43, 35, CYAN_D, 2);
      drawPixelLine(ctx, 43, 35, 18, 22, CYAN, 2);
      drawPixelLine(ctx, 18, 22, 46, 8, CYAN_B, 2);
      drawPixelLine(ctx, 20, 44, 42, 34, WHT, 1);
      drawPixelLine(ctx, 42, 34, 19, 22, WHT, 1);
      drawPixelLine(ctx, 45, 44, 21, 31, MAG, 1);
      drawPixelLine(ctx, 21, 31, 45, 16, CYAN, 1);

      const tx = 28;
      const ty = 21;
      const hx = 30;
      const hy = 12;

      drawSpineThruster(ctx, tx - 3, ty + 2, 'flame');
      drawTrenchcoatTail(ctx, tx, ty, 'compact');
      drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 9, ty + 18, { sheathed: false });

      drawSamuraiLeg(ctx, tx + 1, 32, 26, 46, false, { kneeOffsetX: -1, bootExtend: 1 });
      drawSamuraiLeg(ctx, tx + 6, 31, 36, 40, true, {
        kneeOffsetX: 3,
        kneeOffsetY: -2,
        bootExtend: 2,
        bootSpark: true,
      });

      drawSamuraiTorso(ctx, tx, ty, { chestExpand: true });
      drawSamuraiHead(ctx, hx, hy, { tiltUp: true, glintBright: true, glintShift: 2, speedStreak: true });

      // Katana thrust straight skyward piercing upward
      const gx = 36;
      const gy = 17;
      drawPlasmaKatana(ctx, gx, gy, 46, 0, {
        curve: -0.9,
        thickness: 3,
        chromaticEdge: true,
        tipSparks: true,
        sparkPhase: 0,
      });
      drawSamuraiArm(ctx, tx + 6, ty + 1, gx, gy, true, WHT);

      // Foreground coiling plasma spiral band
      drawSlashArcPixels(ctx, 32, 26, 18, 10, -0.35, Math.PI * 1.12, CYAN, WHT);
      px(ctx, 18, 12, 2, 3, CYAN);
      px(ctx, 46, 18, 2, 3, WHT);
      return;
    }

    // Frame 1: Apex rising-dragon spiral cleave peak!
    drawSlashArcPixels(ctx, 32, 18, 26, 16, 0.15, -Math.PI * 1.05, CYAN, WHT, MAG);
    drawSlashArcPixels(ctx, 32, 33, 20, 10, -Math.PI * 0.15, Math.PI * 0.92, CYAN_B, WHT, CYAN_D);
    drawPixelLine(ctx, 13, 38, 17, 22, CYAN, 1);
    drawPixelLine(ctx, 17, 22, 12, 9, WHT, 1);
    drawPixelLine(ctx, 51, 36, 47, 21, CYAN, 1);
    drawPixelLine(ctx, 47, 21, 53, 8, MAG, 1);

    const tx = 27;
    const ty = 20;
    const hx = 29;
    const hy = 11;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'flame');
    drawTrenchcoatTail(ctx, tx, ty, 'wideWhip', 1);
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 10, ty + 16, { sheathed: false });

    drawSamuraiLeg(ctx, tx + 1, 31, 24, 43, false, { kneeOffsetX: -2, bootExtend: 1 });
    drawSamuraiLeg(ctx, tx + 6, 30, 38, 39, true, { kneeOffsetX: 3, bootExtend: 2, bootSpark: true });

    drawSamuraiTorso(ctx, tx, ty, { chestExpand: true });
    drawSamuraiHead(ctx, hx, hy, { tiltUp: true, glintBright: true, glintShift: 2 });

    const gx = 34;
    const gy = 13;
    drawPlasmaKatana(ctx, gx, gy, 58, 2, {
      curve: -1.4,
      thickness: 3,
      chromaticEdge: true,
      tipSparks: true,
      sparkPhase: 1,
    });
    drawSamuraiArm(ctx, tx + 5, ty + 1, gx, gy, true, WHT);
    drawCrossGlint(ctx, 56, 3, 6, 5, CYAN);
  });
}

// --- v3.0 BLADE CHARGE DOWN RELEASE (2 frames): vertical meteor-thunder plunge ---
export function bakeBladeChargeDownReleaseFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;

    if (f === 0) {
      // Frame 0: Vertical meteor-thunder dive with blazing upward comet wake
      px(ctx, 25, 0, 14, 15, CYAN_DD);
      px(ctx, 28, 0, 8, 14, CYAN);
      px(ctx, 31, 0, 2, 12, WHT);
      px(ctx, 22, 3, 2, 12, CYAN_B);
      px(ctx, 40, 2, 2, 13, AMBER);

      const tx = 28;
      const ty = 19;
      const hx = 29;
      const hy = 10;

      drawTrenchcoatTail(ctx, tx, ty, 'updraft');
      drawSpineThruster(ctx, tx - 3, ty + 2, 'flame');
      drawWaistScabbard(ctx, tx + 1, ty + 8, tx - 11, ty + 10, { sheathed: false });

      // Symmetrical tucked meteor plunge knees flanking vertical katana
      drawSamuraiLeg(ctx, tx + 1, 29, 21, 34, false, { kneeOffsetX: -3, kneeOffsetY: -2, bootExtend: 1 });
      drawSamuraiLeg(ctx, tx + 6, 29, 41, 34, true, { kneeOffsetX: 3, kneeOffsetY: -2, bootExtend: 2 });

      drawSamuraiTorso(ctx, tx, ty, { crouched: true });
      drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintBright: true, glintShift: 2 });

      // Two-handed vertical plunge driving katana straight downward
      drawSamuraiArm(ctx, tx + 1, ty + 3, 31, 26, false, CYAN);
      drawPlasmaKatana(ctx, 32, 26, 32, 47, {
        hiltLen: 4,
        curve: 0,
        thickness: 3,
        chromaticEdge: true,
        amberTip: true,
        tipSparks: true,
        sparkPhase: 0,
      });
      drawSamuraiArm(ctx, tx + 6, ty + 3, 33, 26, true, WHT);

      // Crackling vertical plasma thunder bolts hugging the plunge shaft
      drawPixelLine(ctx, 24, 24, 27, 33, CYAN, 1);
      drawPixelLine(ctx, 27, 33, 23, 42, WHT, 1);
      drawPixelLine(ctx, 40, 23, 37, 34, AMBER, 1);
      drawPixelLine(ctx, 37, 34, 41, 43, CYAN_B, 1);
      return;
    }

    // Frame 1: Meteor-thunder discharge surge with blazing inverted crescent & forked lightning!
    px(ctx, 26, 0, 12, 12, CYAN_DD);
    px(ctx, 29, 0, 6, 11, CYAN);
    px(ctx, 31, 0, 2, 9, WHT);

    const tx = 28;
    const ty = 20;
    const hx = 29;
    const hy = 11;

    drawTrenchcoatTail(ctx, tx, ty, 'updraft');
    drawSpineThruster(ctx, tx - 3, ty + 2, 'flame');
    drawWaistScabbard(ctx, tx + 1, ty + 8, tx - 11, ty + 11, { sheathed: false });

    drawSamuraiLeg(ctx, tx + 1, 30, 22, 34, false, { kneeOffsetX: -3, bootExtend: 1, bootSpark: true });
    drawSamuraiLeg(ctx, tx + 6, 30, 40, 34, true, { kneeOffsetX: 3, bootExtend: 2, bootSpark: true });

    // Blazing inverted meteor-thunder crescent aura + crackling horizontal thunder forks
    drawSlashArcPixels(ctx, 32, 31, 26, 15, 0.06, Math.PI * 0.94, CYAN, WHT, AMBER);
    drawPixelLine(ctx, 30, 43, 22, 40, CYAN, 1);
    drawPixelLine(ctx, 22, 40, 15, 44, WHT, 1);
    drawPixelLine(ctx, 15, 44, 8, 41, CYAN_B, 1);
    drawPixelLine(ctx, 34, 43, 42, 39, CYAN, 1);
    drawPixelLine(ctx, 42, 39, 49, 44, WHT, 1);
    drawPixelLine(ctx, 49, 44, 56, 40, AMBER, 1);

    drawSamuraiTorso(ctx, tx, ty, { crouched: true });
    drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintBright: true, glintShift: 2 });

    drawSamuraiArm(ctx, tx + 1, ty + 3, 31, 27, false, AMBER);
    drawPlasmaKatana(ctx, 32, 27, 32, 47, {
      hiltLen: 4,
      curve: 0,
      thickness: 3,
      chromaticEdge: true,
      amberTip: true,
      tipSparks: true,
      sparkPhase: 1,
    });
    drawSamuraiArm(ctx, tx + 6, ty + 3, 33, 27, true, WHT);
    drawCrossGlint(ctx, 32, 45, 9, 4, CYAN);
  });
}

// --- SHEATHE (4 frames): chiburi flick -> tip align -> slide in -> tsuba snap shut + glint ✦ ---
// Frame 3 aligns 100% pixel-for-pixel with sheathed `idle` Frame 0!
export function bakeSheatheFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 4;
    const tx = 28;
    const ty = 26;
    const hx = 29;
    const hy = 17;

    const mouthX = tx + 1; // 29
    const mouthY = ty + 9; // 35
    const tailX = tx - 11; // 17
    const tailY = ty + 16; // 42

    drawSpineThruster(ctx, tx - 3, ty + 2, 'idle');
    drawTrenchcoatTail(ctx, tx, ty, 'idle', f === 0 ? 1 : 0);

    drawSamuraiLeg(ctx, tx + 1, 36, 26, 47, false, { kneeOffsetX: -1, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 6, 36, 36, 47, true, { kneeOffsetX: 2, bootExtend: 2 });

    // Rear hand steadying the scabbard mouth at hip
    drawSamuraiArm(ctx, tx + 1, ty + 3, mouthX, mouthY, false);

    drawSamuraiTorso(ctx, tx, ty, {});
    drawSamuraiHead(ctx, hx, hy, {
      tiltDown: f === 1 || f === 2,
      glintShift: f === 3 ? 2 : f - 1,
      glintBright: f === 3,
    });

    // Scabbard layered cleanly over obi waist so blade tip entry & final snap are crystal clear
    drawWaistScabbard(ctx, mouthX, mouthY, tailX, tailY, {
      sheathed: f === 3,
      glint: false,
    });

    if (f === 0) {
      // f0: Chiburi flick clearing plasma residue before sheathing
      const gx = 39;
      const gy = 29;
      drawPlasmaKatana(ctx, gx, gy, 56, 19, { curve: -1.1, thickness: 2, tipSparks: true, sparkPhase: 0 });
      px(ctx, 56, 16, 2, 1, WHT);
      px(ctx, 58, 18, 1, 2, CYAN);
      px(ctx, 59, 21, 1, 1, CYAN_B);
      drawSamuraiArm(ctx, tx + 5, ty + 3, gx, gy, true);
    } else if (f === 1) {
      // f1: Blade rotated back with tip aligned directly into the scabbard koiguchi mouth (30, 35)
      const gx = 45;
      const gy = 26;
      drawPlasmaKatana(ctx, gx, gy, mouthX + 1, mouthY, { curve: 0.35, thickness: 2, dim: false });
      px(ctx, mouthX + 1, mouthY - 1, 1, 1, WHT);
      drawSamuraiArm(ctx, tx + 5, ty + 3, gx, gy, true);
    } else if (f === 2) {
      // f2: Blade sliding smoothly halfway into the scabbard (plasma calming to dim cyan)
      const gx = 37;
      const gy = 31;
      drawPlasmaKatana(ctx, gx, gy, mouthX + 1, mouthY, { curve: 0.15, thickness: 2, dim: true });
      drawSamuraiArm(ctx, tx + 5, ty + 3, gx, gy, true);
    } else {
      // f3: Tsuba snapped flush shut! Front hand rests at exact `idle` f0 position (mouthX + 4, mouthY - 2)
      drawSamuraiArm(ctx, tx + 5, ty + 3, mouthX + 4, mouthY - 2, true);
      // Iconic crisp Katana ZERO cross-star glint ✦ right at the locked tsuba!
      drawCrossGlint(ctx, mouthX + 1, mouthY, 7, 5, CYAN);
    }
  });
}
