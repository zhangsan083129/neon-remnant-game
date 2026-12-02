import { bakePlayerSpriteSet, px, type PlayerSpriteSet } from '../PixelUtils';
import {
  W,
  H,
  OUT,
  COAT_D,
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
  drawSamuraiArm,
} from './PlayerAnatomyPrimitives';

// ============================================================================
// PART 3: NEON BLADE ATTACKS, VERTICAL SLASHES & SHEATHE
// ============================================================================

// --- v8.0 NEON BLADE HIT 1 (拔刀·斜月斩): High Jodan / Draw Coil -> 2f Flash-Cut & Extended Diagonal Slash -> Low Follow-Through ---

export function bakeBlade1Windup(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const tx = 26;
    const ty = 26;
    const hx = 28;
    const hy = 17;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'idle');
    drawTrenchcoatTail(ctx, tx, ty, 'idle', 1);
    drawSamuraiLeg(ctx, tx + 1, 36, 23, 47, false, { kneeOffsetX: -1, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 6, 36, 36, 47, true, { kneeOffsetX: 2, bootExtend: 2 });
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 11, ty + 16, { sheathed: false });

    drawPlasmaKatana(ctx, tx + 3, ty - 7, 9, 4, {
      curve: -1.4,
      thickness: 3,
      tipSparks: true,
      sparkPhase: 0,
    });

    drawSamuraiTorso(ctx, tx, ty, { chestExpand: true });
    drawSamuraiHead(ctx, hx, hy, { glintBright: true, glintShift: 1 });
    drawSamuraiArm(ctx, tx + 5, ty + 2, tx + 3, ty - 6, true);
    // Subtle simmering waist guard flash preparing the slash
    drawCrossGlint(ctx, tx + 1, ty + 9, 4, 3, CYAN);
  });
}

export function bakeBlade1ActiveFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;

    if (f === 0) {
      // Frame 0 (Flash-Cut Onset): waist guard bursts blazing cross-star ✦, high diagonal downward slash cutting forward!
      const tx = 25;
      const ty = 26;
      const hx = 29;
      const hy = 17;

      drawSpineThruster(ctx, tx - 3, ty + 2, 'flame');
      drawTrenchcoatTail(ctx, tx, ty, 'wideWhip', 2);
      drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 12, ty + 14, { sheathed: false });

      drawSamuraiLeg(ctx, tx, 36, 18, 47, false, { kneeOffsetX: -2, bootExtend: 2 });
      drawSamuraiLeg(ctx, tx + 7, 36, 39, 47, true, {
        kneeOffsetX: 3,
        bootExtend: 2,
        bootSpark: true,
      });

      // Blistering upper-to-mid high diagonal downward flash-cut crescent
      drawSlashArcPixels(ctx, 35, 27, 26, 23, -1.92, 0.28, CYAN, WHT, MAG);
      drawSlashArcPixels(ctx, 35, 27, 22, 19, -1.78, 0.18, CYAN_B, WHT);

      drawSamuraiTorso(ctx, tx, ty, { chestExpand: true, leanForward: true });
      drawSamuraiHead(ctx, hx, hy, { glintBright: true, glintShift: 2, speedStreak: true });

      // Extended leading katana mid-diagonal cleave (high-forward strike peak)
      const gx = 39;
      const gy = 25;
      drawPlasmaKatana(ctx, gx, gy, 63, 30, {
        curve: 1.6,
        thickness: 3,
        chromaticEdge: true,
        tipSparks: true,
        sparkPhase: 0,
      });
      drawSamuraiArm(ctx, tx + 6, ty + 2, gx, gy, true, WHT);

      // Iconic waist guard bursting cross-star ✦ right at the hip draw point!
      drawCrossGlint(ctx, tx + 2, ty + 9, 8, 6, CYAN);
      px(ctx, tx + 1, ty + 8, 3, 3, AMBER);
      px(ctx, tx + 2, ty + 9, 1, 1, WHT);
      return;
    }

    // Frame 1 (Extended Blade Follow-Through): deep diagonal lunge driving blade down-forward!
    const tx = 26;
    const ty = 28;
    const hx = 30;
    const hy = 19;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'run');
    drawTrenchcoatTail(ctx, tx, ty, 'wideWhip', 1);
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 12, ty + 14, { sheathed: false });

    drawSamuraiLeg(ctx, tx, 37, 19, 47, false, { kneeOffsetX: -2, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 7, 36, 41, 47, true, { kneeOffsetX: 3, bootExtend: 2, bootSpark: true });

    // Wide trailing diagonal slash smear fading gracefully toward low follow-through
    drawSlashArcPixels(ctx, 36, 29, 25, 22, -1.25, 0.84, CYAN, WHT, CYAN_D);

    drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintBright: true, glintShift: 2, speedStreak: true });

    const gx = 41;
    const gy = 31;
    drawPlasmaKatana(ctx, gx, gy, 63, 46, {
      curve: 1.5,
      thickness: 3,
      tipSparks: true,
      sparkPhase: 1,
    });
    drawSamuraiArm(ctx, tx + 6, ty + 3, gx, gy, true, CYAN);
    // Residual glint fading at waist guard
    drawCrossGlint(ctx, tx + 2, ty + 9, 4, 3, CYAN_B);
  });
}

export function bakeBlade1Recover(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const tx = 27;
    const ty = 27;
    const hx = 30;
    const hy = 18;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'idle');
    drawTrenchcoatTail(ctx, tx, ty, 'idle', 2);
    drawSamuraiLeg(ctx, tx + 1, 37, 23, 47, false, { kneeOffsetX: -1, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 7, 36, 38, 47, true, { kneeOffsetX: 2, bootExtend: 2 });
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 11, ty + 15, { sheathed: false });

    drawSamuraiTorso(ctx, tx, ty, { leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintShift: 1 });

    const gx = 39;
    const gy = 34;
    drawPlasmaKatana(ctx, gx, gy, 59, 45, { curve: 0.8, thickness: 2, tipSparks: true, sparkPhase: 0 });
    drawSamuraiArm(ctx, tx + 5, ty + 4, gx, gy, true);
  });
}

// --- v8.0 NEON BLADE HIT 2 (逆刃·升龙切): Low Coiled Back-Hip -> 2f Twisted Torso Reverse Upward Cut -> High Follow-Through ---

export function bakeBlade2Windup(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const tx = 28;
    const ty = 28;
    const hx = 29;
    const hy = 19;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'idle');
    drawTrenchcoatTail(ctx, tx, ty, 'idle', 0);
    drawSamuraiLeg(ctx, tx, 37, 23, 47, false, { kneeOffsetX: -1, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 6, 37, 37, 47, true, { kneeOffsetX: 2, bootExtend: 2 });
    drawWaistScabbard(ctx, tx + 1, ty + 8, tx - 10, ty + 14, { sheathed: false });

    drawPlasmaKatana(ctx, tx, ty + 8, 8, 45, { curve: -1.1, thickness: 3 });

    drawSamuraiTorso(ctx, tx, ty, { crouched: true });
    drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintBright: true });
    drawSamuraiArm(ctx, tx + 4, ty + 4, tx + 1, ty + 8, true);
  });
}

export function bakeBlade2ActiveFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;

    if (f === 0) {
      // Frame 0 (Reverse Flash-Cut Onset): twisted rising torso whipping reverse blade upward, coat hem & cyan scarf sweeping up!
      const tx = 26;
      const ty = 25;
      const hx = 29;
      const hy = 16;

      drawSpineThruster(ctx, tx - 3, ty + 2, 'flame');
      // Coat hem & glowing cyan scarf ribbon sweeping dynamically UPWARD with rising dragon motion
      drawTrenchcoatTail(ctx, tx, ty, 'updraft');
      drawPixelLine(ctx, tx - 1, ty, tx - 11, ty - 7, CYAN, 2);
      drawPixelLine(ctx, tx - 3, ty - 1, tx - 13, ty - 9, WHT, 1);
      drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 11, ty + 15, { sheathed: false });

      drawSamuraiLeg(ctx, tx + 1, 36, 21, 47, false, { kneeOffsetX: -1, bootExtend: 2 });
      drawSamuraiLeg(ctx, tx + 7, 35, 39, 47, true, { kneeOffsetX: 3, bootExtend: 2, bootSpark: true });

      // Blazing reverse-rising dragon crescent flash
      drawSlashArcPixels(ctx, 35, 28, 25, 23, 1.38, -0.78, CYAN, WHT, VIOLET);
      drawSlashArcPixels(ctx, 35, 28, 21, 19, 1.24, -0.62, CYAN_B, WHT);

      // Twisted dynamic rising torso
      drawSamuraiTorso(ctx, tx, ty, { chestExpand: true, leanForward: true });
      drawSamuraiHead(ctx, hx, hy, { tiltUp: true, glintBright: true, glintShift: 2, speedStreak: true });

      const gx = 40;
      const gy = 26;
      drawPlasmaKatana(ctx, gx, gy, 62, 13, {
        curve: -1.6,
        thickness: 3,
        chromaticEdge: true,
        tipSparks: true,
        sparkPhase: 0,
      });
      drawSamuraiArm(ctx, tx + 6, ty + 3, gx, gy, true, WHT);
      drawCrossGlint(ctx, 42, 24, 6, 5, CYAN);
      return;
    }

    // Frame 1 (Extended Rising Follow-Through): towering uppercut release, blade slicing skyward, coat & cyan scarf whipping high!
    const tx = 26;
    const ty = 23;
    const hx = 29;
    const hy = 14;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'run');
    drawTrenchcoatTail(ctx, tx, ty, 'updraft');
    // Upward-sweeping cyan scarf streamer accent trailing behind rising shoulders
    drawPixelLine(ctx, tx, ty, tx - 10, ty - 9, CYAN, 2);
    drawPixelLine(ctx, tx - 10, ty - 9, tx - 15, ty - 11, CYAN_B, 1);
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 12, ty + 16, { sheathed: false });

    drawSamuraiLeg(ctx, tx + 1, 34, 22, 47, false, { kneeOffsetX: -1, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 7, 34, 40, 47, true, { kneeOffsetX: 3, bootExtend: 2 });

    drawSlashArcPixels(ctx, 36, 25, 25, 22, 0.72, -1.48, CYAN, WHT, CYAN_B);

    drawSamuraiTorso(ctx, tx, ty, { chestExpand: true });
    drawSamuraiHead(ctx, hx, hy, { tiltUp: true, glintBright: true, glintShift: 2, speedStreak: true });

    const gx = 41;
    const gy = 20;
    drawPlasmaKatana(ctx, gx, gy, 62, 2, {
      curve: -1.5,
      thickness: 3,
      tipSparks: true,
      sparkPhase: 2,
    });
    drawSamuraiArm(ctx, tx + 6, ty + 2, gx, gy, true, CYAN);
    px(ctx, 59, 4, 2, 2, WHT);
    px(ctx, 56, 8, 2, 1, CYAN);
  });
}

export function bakeBlade2Recover(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const tx = 27;
    const ty = 26;
    const hx = 29;
    const hy = 17;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'idle');
    drawTrenchcoatTail(ctx, tx, ty, 'idle', 1);
    drawSamuraiLeg(ctx, tx + 1, 36, 24, 47, false, { kneeOffsetX: -1, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 6, 36, 37, 47, true, { kneeOffsetX: 2, bootExtend: 2 });
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 11, ty + 15, { sheathed: false });

    drawSamuraiTorso(ctx, tx, ty, {});
    drawSamuraiHead(ctx, hx, hy, { glintShift: 1 });

    const gx = 38;
    const gy = 23;
    drawPlasmaKatana(ctx, gx, gy, 58, 10, { curve: -1.0, thickness: 2, tipSparks: true, sparkPhase: 1 });
    drawSamuraiArm(ctx, tx + 5, ty + 3, gx, gy, true);
  });
}

// --- v8.0 NEON BLADE HIT 3 (旋身·回天残影斩): Coiled Torsional Spin -> 2f 360° Horizontal Dual Cyan-Violet Ring Slash -> Spin Brake ---

export function bakeBlade3Windup(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const tx = 27;
    const ty = 29;
    const hx = 29;
    const hy = 20;

    drawSpineThruster(ctx, tx - 3, ty + 1, 'warm');
    drawTrenchcoatTail(ctx, tx, ty - 1, 'wideWhip', -1);

    drawSamuraiLeg(ctx, tx, 38, 21, 47, false, { kneeOffsetX: -2, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 7, 38, 38, 47, true, { kneeOffsetX: 3, bootExtend: 2 });

    // Coiled horizontal blade tucked behind back-left shoulder ready to unleash 360° spin!
    drawPlasmaKatana(ctx, tx - 1, ty + 3, 4, ty + 5, {
      curve: 0.6,
      thickness: 3,
      bladeColor: CYAN,
      glowColor: VIOLET,
      tipSparks: true,
      sparkPhase: 0,
    });

    drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintBright: true, glintShift: 2 });
    drawWaistScabbard(ctx, tx + 1, ty + 8, tx - 10, ty + 13, { sheathed: false });
    drawSamuraiArm(ctx, tx + 3, ty + 3, tx, ty + 3, true, VIOLET);
    drawCrossGlint(ctx, tx, ty + 3, 6, 4, VIOLET);
  });
}

export function bakeBlade3ActiveFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;

    if (f === 0) {
      // Frame 0 (Front-Half 360° Spin Slash): high-speed horizontal spin, spinning coat hem & dual cyan-violet horizontal blade ring!
      const tx = 27;
      const ty = 28;
      const hx = 30;
      const hy = 19;

      // Back half of 360° horizontal dual cyan-violet ring sweeping BEHIND torso
      drawSlashArcPixels(ctx, 32, 31, 30, 8, Math.PI * 0.92, Math.PI * 2.08, VIOLET, CYAN_B, VIOLET_D);
      drawSlashArcPixels(ctx, 32, 29, 27, 6, Math.PI * 0.96, Math.PI * 2.02, CYAN_D, CYAN);

      // Symmetrical spinning coat hem flaring horizontally to both sides during 360° whirl!
      px(ctx, 14, 34, 36, 6, OUT);
      px(ctx, 15, 35, 34, 4, COAT_D);
      px(ctx, 17, 35, 30, 2, COAT_M);
      px(ctx, 15, 38, 12, 1, VIOLET);
      px(ctx, 37, 38, 12, 1, CYAN);

      drawSamuraiLeg(ctx, tx, 37, 20, 47, false, { kneeOffsetX: -2, bootExtend: 2 });
      drawSamuraiLeg(ctx, tx + 7, 37, 42, 47, true, { kneeOffsetX: 3, bootExtend: 2, bootSpark: true });
      drawWaistScabbard(ctx, tx, ty + 8, tx - 13, ty + 10, { sheathed: false });

      drawSamuraiTorso(ctx, tx, ty, { crouched: true, chestExpand: true });
      drawSamuraiHead(ctx, hx, hy, { glintBright: true, glintShift: 2, speedStreak: true });

      // Front half of 360° horizontal dual cyan-violet blade ring whipping across foreground!
      drawSlashArcPixels(ctx, 32, 31, 31, 9, -0.18, Math.PI + 0.18, CYAN, WHT, VIOLET);
      drawSlashArcPixels(ctx, 32, 33, 28, 7, 0.05, Math.PI - 0.05, VIOLET, CYAN_B);

      const gx = 38;
      const gy = 30;
      drawPlasmaKatana(ctx, gx, gy, 63, 29, {
        curve: 0.4,
        thickness: 3,
        chromaticEdge: true,
        tipSparks: true,
        sparkPhase: 0,
      });
      drawSamuraiArm(ctx, tx + 6, ty + 2, gx, gy, true, WHT);
      return;
    }

    // Frame 1 (Rear-to-Front 360° Completion): full-circle horizontal spin follow-through with reversed blade sweep & dual cyan-violet ring!
    const tx = 26;
    const ty = 28;
    const hx = 29;
    const hy = 19;

    // Full-circle spinning outer violet-cyan ring behind body
    drawSlashArcPixels(ctx, 32, 30, 30, 8, Math.PI * 0.88, Math.PI * 2.12, CYAN, WHT, VIOLET);

    // Whipped spinning coat hem trailing right-to-left
    px(ctx, 13, 33, 38, 6, OUT);
    px(ctx, 14, 34, 36, 4, COAT_D);
    px(ctx, 16, 34, 32, 2, COAT_M);
    px(ctx, 14, 37, 14, 1, CYAN);
    px(ctx, 36, 37, 14, 1, VIOLET);

    drawSamuraiLeg(ctx, tx + 1, 37, 22, 47, false, { kneeOffsetX: -1, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 7, 37, 40, 47, true, { kneeOffsetX: 2, bootExtend: 2, bootSpark: true });
    drawWaistScabbard(ctx, tx + 6, ty + 8, tx + 18, ty + 11, { sheathed: false });

    drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { glintBright: true, glintShift: 1, speedStreak: true });

    // Sweeping front-left completion katana + dual horizontal ring shimmer
    drawSlashArcPixels(ctx, 32, 32, 31, 8, -0.1, Math.PI + 0.14, VIOLET, WHT, CYAN);
    const gx = 25;
    const gy = 30;
    drawPlasmaKatana(ctx, gx, gy, 1, 29, {
      curve: -0.5,
      thickness: 3,
      bladeColor: CYAN,
      glowColor: VIOLET,
      chromaticEdge: true,
      tipSparks: true,
      sparkPhase: 1,
    });
    drawSamuraiArm(ctx, tx + 2, ty + 3, gx, gy, true, VIOLET);
    drawCrossGlint(ctx, 56, 31, 6, 3, CYAN);
    drawCrossGlint(ctx, 8, 29, 5, 3, VIOLET);
  });
}

export function bakeBlade3Recover(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const tx = 26;
    const ty = 27;
    const hx = 29;
    const hy = 18;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'idle');
    drawTrenchcoatTail(ctx, tx, ty, 'wideWhip', -2);
    drawSamuraiLeg(ctx, tx + 1, 36, 22, 47, false, { kneeOffsetX: -1, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 7, 36, 38, 47, true, { kneeOffsetX: 2, bootExtend: 2 });
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 11, ty + 14, { sheathed: false });

    drawSamuraiTorso(ctx, tx, ty, { leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { glintShift: 1 });

    const gx = 39;
    const gy = 30;
    drawPlasmaKatana(ctx, gx, gy, 59, 34, {
      curve: 0.6,
      thickness: 2,
      glowColor: VIOLET,
      tipSparks: true,
      sparkPhase: 1,
    });
    px(ctx, 58, 32, 2, 1, VIOLET);
    drawSamuraiArm(ctx, tx + 5, ty + 3, gx, gy, true, CYAN);
  });
}

// --- v8.0 NEON BLADE HIT 4 (疾影·十字双闪): Swift Coil -> 2f X-Cross Twin Flash Slashes -> Braking Cross Recover ---

export function bakeBlade4Windup(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const tx = 24;
    const ty = 28;
    const hx = 28;
    const hy = 19;

    drawSpineThruster(ctx, tx - 3, ty + 1, 'flame');
    drawTrenchcoatTail(ctx, tx, ty - 1, 'sprint', 2);
    drawSamuraiLeg(ctx, tx, 37, 17, 47, false, { kneeOffsetX: -2, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 7, 37, 38, 47, true, { kneeOffsetX: 3, bootExtend: 2, bootSpark: true });
    drawWaistScabbard(ctx, tx + 1, ty + 8, tx - 12, ty + 13, { sheathed: false });

    // Blade pulled high-back diagonally across right shoulder ready for twin X-cross blitz
    drawPlasmaKatana(ctx, tx + 2, ty - 4, 8, 8, {
      curve: -1.1,
      thickness: 3,
      chromaticEdge: true,
      tipSparks: true,
      sparkPhase: 0,
    });

    drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintBright: true, glintShift: 2, speedStreak: true });
    drawSamuraiArm(ctx, tx + 5, ty + 2, tx + 2, ty - 3, true, MAG);
    drawCrossGlint(ctx, tx + 2, ty - 3, 5, 5, CYAN);
  });
}

export function bakeBlade4ActiveFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;

    if (f === 0) {
      // Frame 0 (First Diagonal '\' Flash): blistering cyan-white high-to-low diagonal cut!
      const tx = 22;
      const ty = 28;
      const hx = 27;
      const hy = 19;

      drawSpineThruster(ctx, tx - 3, ty + 1, 'flame');
      drawTrenchcoatTail(ctx, tx, ty - 1, 'wideWhip', 3);
      drawWaistScabbard(ctx, tx, ty + 8, tx - 13, ty + 12, { sheathed: false });

      drawSamuraiLeg(ctx, tx, 37, 14, 47, false, { kneeOffsetX: -2, bootExtend: 2 });
      drawSamuraiLeg(ctx, tx + 8, 36, 39, 47, true, { kneeOffsetX: 4, bootExtend: 2, bootSpark: true });

      // Razor '\' diagonal neon cyan-white flash stroke across front right
      drawPixelLine(ctx, 31, 8, 62, 42, CYAN_D, 5);
      drawPixelLine(ctx, 32, 9, 62, 41, CYAN, 3);
      drawPixelLine(ctx, 33, 10, 62, 40, WHT, 1);
      drawPixelLine(ctx, 30, 11, 58, 43, MAG, 1);

      drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true });
      drawSamuraiHead(ctx, hx, hy, { glintBright: true, glintShift: 2, speedStreak: true });

      const gx = 39;
      const gy = 31;
      drawPlasmaKatana(ctx, gx, gy, 62, 45, {
        curve: 1.0,
        thickness: 3,
        chromaticEdge: true,
        tipSparks: true,
        sparkPhase: 0,
      });
      drawSamuraiArm(ctx, tx + 6, ty + 3, gx, gy, true, WHT);
      drawCrossGlint(ctx, 47, 25, 7, 7, CYAN);
      return;
    }

    // Frame 1 (Second Reverse '/' Flash forming blazing X-Cross!): neon cyan '\' + magenta '/' twin crossed X!
    const tx = 23;
    const ty = 26;
    const hx = 28;
    const hy = 17;

    drawSpineThruster(ctx, tx - 3, ty + 1, 'flame');
    drawTrenchcoatTail(ctx, tx, ty, 'wideWhip', 3);
    drawWaistScabbard(ctx, tx, ty + 8, tx - 13, ty + 13, { sheathed: false });

    drawSamuraiLeg(ctx, tx, 36, 16, 47, false, { kneeOffsetX: -2, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 8, 35, 41, 47, true, { kneeOffsetX: 3, bootExtend: 2, bootSpark: true });

    // Lingering '\' neon cyan stroke + blistering new '/' magenta-white stroke forming crisp X-cross!
    drawPixelLine(ctx, 33, 9, 61, 41, CYAN, 2);
    drawPixelLine(ctx, 34, 10, 60, 40, WHT, 1);
    drawPixelLine(ctx, 33, 41, 62, 8, MAG, 5);
    drawPixelLine(ctx, 34, 40, 62, 9, VIOLET, 3);
    drawPixelLine(ctx, 35, 39, 62, 10, WHT, 1);

    drawSamuraiTorso(ctx, tx, ty, { chestExpand: true, leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { tiltUp: true, glintBright: true, glintShift: 2, speedStreak: true });

    const gx = 40;
    const gy = 23;
    drawPlasmaKatana(ctx, gx, gy, 63, 5, {
      curve: -1.1,
      thickness: 3,
      bladeColor: MAG,
      glowColor: VIOLET,
      chromaticEdge: true,
      tipSparks: true,
      sparkPhase: 1,
    });
    drawSamuraiArm(ctx, tx + 6, ty + 2, gx, gy, true, MAG);
    // Dazzling X-intersection cross-star burst!
    drawCrossGlint(ctx, 48, 25, 9, 9, MAG);
    drawCrossGlint(ctx, 48, 25, 5, 5, CYAN);
  });
}

export function bakeBlade4Recover(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const tx = 26;
    const ty = 27;
    const hx = 29;
    const hy = 18;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'warm');
    drawTrenchcoatTail(ctx, tx, ty, 'sprint', 0);
    drawSamuraiLeg(ctx, tx + 1, 36, 21, 47, false, { kneeOffsetX: -1, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 7, 36, 39, 47, true, { kneeOffsetX: 2, bootExtend: 2 });
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 11, ty + 15, { sheathed: false });

    drawSamuraiTorso(ctx, tx, ty, { leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { glintBright: true, glintShift: 1 });

    // Crossed braking hold with residual cyan/magenta X spark pips
    const gx = 38;
    const gy = 25;
    drawPlasmaKatana(ctx, gx, gy, 58, 13, {
      curve: -0.7,
      thickness: 2,
      chromaticEdge: true,
      tipSparks: true,
      sparkPhase: 1,
    });
    drawSamuraiArm(ctx, tx + 5, ty + 3, gx, gy, true, CYAN);
    px(ctx, 48, 22, 2, 1, MAG);
    px(ctx, 51, 27, 2, 1, CYAN);
  });
}

// --- v8.0 NEON BLADE HIT 5 (终式·超频断空绝闪): Low Visor-Streak Coil -> 2f Overclocked Dimensional Pierce -> 3f Stylish Chiburi ---

export function bakeBlade5Windup(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const tx = 27;
    const ty = 31;
    const hx = 30;
    const hy = 22;

    drawSpineThruster(ctx, tx - 3, ty + 1, 'flame');
    drawTrenchcoatTail(ctx, tx, ty - 1, 'compact');

    drawSamuraiLeg(ctx, tx, 39, 19, 47, false, { kneeOffsetX: -2, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 7, 39, 40, 47, true, { kneeOffsetX: 3, bootExtend: 2, bootSpark: true });

    // Low overclocked iai horizontal draw coil behind left hip
    drawPlasmaKatana(ctx, tx + 1, ty + 6, 3, ty + 6, {
      curve: 0,
      thickness: 3,
      amberTip: true,
      chromaticEdge: true,
    });

    drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintBright: true, glintShift: 2, speedStreak: true });
    // Blazing elongated cyber visor streak pre-ignition!
    px(ctx, hx + 9, hy + 4, 9, 2, CYAN);
    px(ctx, hx + 9, hy + 4, 7, 1, WHT);
    px(ctx, hx + 11, hy + 5, 5, 1, MAG);

    drawSamuraiArm(ctx, tx + 4, ty + 4, tx + 2, ty + 6, true, WHT);
    drawCrossGlint(ctx, tx + 2, ty + 6, 8, 6, AMBER);
    drawCrossGlint(ctx, tx + 2, ty + 6, 5, 4, CYAN);
  });
}

export function bakeBlade5ActiveFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;

    if (f === 0) {
      // Frame 0 (Overclocked Piercing Flash): low-stance blinding full-span horizontal dimensional thrust + visor streak!
      const tx = 19;
      const ty = 29;
      const hx = 25;
      const hy = 20;

      // Full-frame overclocked piercing light-needle wake
      px(ctx, 0, 26, 64, 7, CYAN_DD);
      px(ctx, 0, 28, 64, 3, CYAN);
      px(ctx, 0, 27, 56, 1, VIOLET);
      px(ctx, 8, 31, 56, 1, MAG);
      px(ctx, 0, 29, 64, 1, WHT);

      drawSpineThruster(ctx, tx - 3, ty + 1, 'flame');
      drawTrenchcoatTail(ctx, tx, ty - 1, 'wideWhip', 5);
      drawWaistScabbard(ctx, tx, ty + 8, tx - 14, ty + 10, { sheathed: false });

      drawSamuraiLeg(ctx, tx, 38, 9, 46, false, { kneeOffsetX: -3, bootExtend: 2 });
      drawSamuraiLeg(ctx, tx + 8, 37, 36, 47, true, { kneeOffsetX: 4, bootExtend: 2, bootSpark: true });

      drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true });
      drawSamuraiHead(ctx, hx, hy, { glintBright: true, glintShift: 2, speedStreak: true });
      // Razor visor trail streaming back behind helmet
      drawPixelLine(ctx, hx + 2, hy + 3, 2, hy + 1, CYAN, 2);
      drawPixelLine(ctx, hx + 1, hy + 3, 4, hy + 1, WHT, 1);

      const gx = 36;
      const gy = 29;
      drawPlasmaKatana(ctx, gx, gy, 63, gy, {
        curve: 0,
        thickness: 3,
        amberTip: true,
        chromaticEdge: true,
        tipSparks: true,
        sparkPhase: 0,
      });
      drawSamuraiArm(ctx, tx + 6, ty + 2, gx, gy, true, WHT);
      drawCrossGlint(ctx, gx + 1, gy, 8, 6, CYAN);
      return;
    }

    // Frame 1 (Dimensional Cleave Follow-Through): sustained low piercing finish + crisscrossing diagonal dimensional slash lines!
    const tx = 22;
    const ty = 28;
    const hx = 27;
    const hy = 19;

    // Diagonal dimensional cut shear hairlines erupting across forward zone!
    drawPixelLine(ctx, 38, 10, 62, 34, VIOLET, 2);
    drawPixelLine(ctx, 39, 11, 61, 33, WHT, 1);
    drawPixelLine(ctx, 42, 42, 63, 16, CYAN, 2);
    drawPixelLine(ctx, 43, 41, 62, 17, WHT, 1);
    drawPixelLine(ctx, 4, 29, 63, 29, CYAN_B, 1);

    drawSpineThruster(ctx, tx - 3, ty + 1, 'flame');
    drawTrenchcoatTail(ctx, tx, ty - 1, 'wideWhip', 3);
    drawWaistScabbard(ctx, tx, ty + 8, tx - 13, ty + 12, { sheathed: false });

    drawSamuraiLeg(ctx, tx, 37, 13, 47, false, { kneeOffsetX: -2, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 8, 37, 38, 47, true, { kneeOffsetX: 3, bootExtend: 2, bootSpark: true });

    drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { glintBright: true, glintShift: 2, speedStreak: true });
    drawPixelLine(ctx, hx + 2, hy + 3, 9, hy + 2, CYAN, 1);

    const gx = 38;
    const gy = 29;
    drawPlasmaKatana(ctx, gx, gy, 63, 27, {
      curve: 0.4,
      thickness: 3,
      amberTip: true,
      chromaticEdge: true,
      tipSparks: true,
      sparkPhase: 1,
    });
    drawSamuraiArm(ctx, tx + 6, ty + 2, gx, gy, true, WHT);
    drawCrossGlint(ctx, 54, 24, 7, 7, WHT);
  });
}

export function bakeBlade5ChiburiFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 3;
    const tx = 27;
    const ty = f === 0 ? 27 : 26;
    const hx = 29;
    const hy = ty - 9;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'idle');
    drawTrenchcoatTail(ctx, tx, ty, 'idle', f === 1 ? 2 : f === 0 ? 1 : 0);

    drawSamuraiLeg(ctx, tx + 1, 36 + (f === 0 ? 1 : 0), 24, 47, false, { kneeOffsetX: -1, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 6, 36 + (f === 0 ? 1 : 0), 37, 47, true, { kneeOffsetX: 2, bootExtend: 2 });
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 11, ty + 16, { sheathed: false });

    // Rear hand poised calmly near hip scabbard
    drawSamuraiArm(ctx, tx + 1, ty + 3, tx + 1, ty + 9, false);

    drawSamuraiTorso(ctx, tx, ty, { chestExpand: f === 1 });
    drawSamuraiHead(ctx, hx, hy, {
      tiltUp: f === 0,
      tiltDown: f === 2,
      glintShift: f,
      glintBright: f >= 1,
    });

    if (f === 0) {
      // Frame 0: Composed deceleration lifting katana to shoulder-right ready to flick plasma off blade
      const gx = 37;
      const gy = 25;
      drawPlasmaKatana(ctx, gx, gy, 53, 10, {
        curve: -1.1,
        thickness: 2,
        chromaticEdge: true,
        tipSparks: true,
        sparkPhase: 0,
      });
      drawSamuraiArm(ctx, tx + 5, ty + 3, gx, gy, true, CYAN);
      px(ctx, 51, 9, 2, 1, VIOLET);
      px(ctx, 55, 12, 1, 2, CYAN_B);
    } else if (f === 1) {
      // Frame 1: Crisp Chiburi snap-flick downward-forward, spraying arching electric cyan-white-amber plasma sparks!
      const gx = 38;
      const gy = 29;
      drawSlashArcPixels(ctx, 41, 27, 17, 15, -0.88, 0.72, CYAN, WHT, AMBER);
      drawPlasmaKatana(ctx, gx, gy, 59, 39, {
        curve: 0.9,
        thickness: 2,
        amberTip: true,
        tipSparks: true,
        sparkPhase: 1,
      });
      drawSamuraiArm(ctx, tx + 5, ty + 3, gx, gy, true, WHT);
      // Whipped Chiburi electric plasma droplets arcing off tip!
      px(ctx, 60, 41, 2, 1, WHT);
      px(ctx, 62, 43, 2, 1, CYAN);
      px(ctx, 58, 44, 2, 1, AMBER);
      px(ctx, 55, 45, 1, 2, CYAN_B);
      drawCrossGlint(ctx, 58, 38, 5, 5, CYAN);
    } else {
      // Frame 2: Stylish settled samurai poise — blade held clean at crisp 35° low-guard + iconic blade glint ✦
      const gx = 38;
      const gy = 31;
      drawPlasmaKatana(ctx, gx, gy, 57, 42, {
        curve: 0.7,
        thickness: 2,
        tipSparks: false,
      });
      drawSamuraiArm(ctx, tx + 5, ty + 3, gx, gy, true, CYAN);
      drawCrossGlint(ctx, 50, 38, 6, 4, CYAN);
      px(ctx, 59, 44, 1, 1, CYAN_B);
    }
  });
}
