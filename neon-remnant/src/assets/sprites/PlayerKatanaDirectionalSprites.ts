import { bakePlayerSpriteSet, px, type PlayerSpriteSet } from '../PixelUtils';
import {
  W,
  H,
  CYAN,
  CYAN_B,
  CYAN_D,
  CYAN_DD,
  VIOLET,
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

// --- AIR SLASH (2 frames): mid-air spinning crescent moon slash ---
export function bakeAirSlashFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;

    if (f === 0) {
      drawSlashArcPixels(ctx, 34, 26, 25, 21, -Math.PI * 0.92, 0.28, CYAN, WHT, MAG);

      const tx = 26;
      const ty = 24;
      const hx = 29;
      const hy = 15;

      drawSpineThruster(ctx, tx - 3, ty + 2, 'flame');
      drawTrenchcoatTail(ctx, tx, ty, 'wideWhip', 0);
      drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 11, ty + 12, { sheathed: false });

      drawSamuraiLeg(ctx, tx + 1, 34, 22, 41, false, { kneeOffsetX: -2, bootExtend: 1 });
      drawSamuraiLeg(ctx, tx + 6, 33, 37, 40, true, { kneeOffsetX: 3, bootExtend: 2 });

      drawSamuraiTorso(ctx, tx, ty, { chestExpand: true });
      drawSamuraiHead(ctx, hx, hy, { tiltUp: true, glintBright: true, glintShift: 2, speedStreak: true });

      const gx = 39;
      const gy = 25;
      drawPlasmaKatana(ctx, gx, gy, 61, 16, {
        curve: 1.6,
        thickness: 3,
        tipSparks: true,
        sparkPhase: 0,
      });
      drawSamuraiArm(ctx, tx + 6, ty + 2, gx, gy, true);
      return;
    }

    drawSlashArcPixels(ctx, 35, 27, 24, 20, -0.58, Math.PI * 0.62, CYAN, WHT, CYAN_B);

    const tx = 27;
    const ty = 25;
    const hx = 30;
    const hy = 16;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'warm');
    drawTrenchcoatTail(ctx, tx, ty, 'float');
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 11, ty + 13, { sheathed: false });

    drawSamuraiLeg(ctx, tx + 1, 35, 24, 43, false, { kneeOffsetX: -1, bootExtend: 1 });
    drawSamuraiLeg(ctx, tx + 6, 34, 38, 42, true, { kneeOffsetX: 3, bootExtend: 2 });

    drawSamuraiTorso(ctx, tx, ty, { leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintBright: true, glintShift: 1 });

    const gx = 38;
    const gy = 33;
    drawPlasmaKatana(ctx, gx, gy, 57, 43, {
      curve: 1.5,
      thickness: 3,
      tipSparks: true,
      sparkPhase: 1,
    });
    drawSamuraiArm(ctx, tx + 5, ty + 4, gx, gy, true);
  });
}

// --- DASH SLASH (2 frames, polished v8.0): explosive horizontal dash-draw instant Iai cut ---
export function bakeDashSlashFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;

    if (f === 0) {
      px(ctx, 1, 25, 62, 7, CYAN_DD);
      px(ctx, 5, 26, 58, 5, CYAN);
      px(ctx, 9, 28, 54, 1, WHT);
      px(ctx, 6, 25, 44, 1, VIOLET);
      px(ctx, 10, 31, 42, 1, MAG);

      const tx = 20;
      const ty = 29;
      const hx = 25;
      const hy = 21;

      drawSpineThruster(ctx, tx - 3, ty + 1, 'flame');
      drawTrenchcoatTail(ctx, tx, ty - 1, 'wideWhip', 4);
      drawWaistScabbard(ctx, tx, ty + 8, tx - 13, ty + 11, { sheathed: false });

      drawSamuraiLeg(ctx, tx, 38, 10, 45, false, { kneeOffsetX: -2, bootExtend: 2 });
      drawSamuraiLeg(ctx, tx + 8, 37, 35, 47, true, {
        kneeOffsetX: 4,
        kneeOffsetY: -2,
        bootExtend: 2,
        bootSpark: true,
      });

      drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true });
      drawSamuraiHead(ctx, hx, hy, { glintBright: true, glintShift: 2, speedStreak: true });

      const gx = 35;
      const gy = 28;
      drawPlasmaKatana(ctx, gx, gy, 63, 28, {
        curve: 0.3,
        thickness: 3,
        chromaticEdge: true,
        tipSparks: true,
        sparkPhase: 0,
      });
      drawSamuraiArm(ctx, tx + 6, ty + 2, gx, gy, true, WHT);
      drawCrossGlint(ctx, gx, gy, 7, 5, CYAN);
      return;
    }

    px(ctx, 4, 28, 56, 2, CYAN_D);
    px(ctx, 12, 28, 48, 1, CYAN);
    px(ctx, 22, 28, 32, 1, WHT);
    px(ctx, 16, 26, 24, 1, VIOLET);

    const tx = 24;
    const ty = 28;
    const hx = 28;
    const hy = 19;

    drawSpineThruster(ctx, tx - 3, ty + 1, 'warm');
    drawTrenchcoatTail(ctx, tx, ty, 'wideWhip', 2);
    drawWaistScabbard(ctx, tx + 1, ty + 8, tx - 12, ty + 13, { sheathed: false });

    drawSamuraiLeg(ctx, tx, 37, 16, 47, false, { kneeOffsetX: -2, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 7, 36, 38, 47, true, { kneeOffsetX: 3, bootExtend: 2 });

    drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { glintBright: true, glintShift: 1, speedStreak: true });

    const gx = 39;
    const gy = 28;
    drawPlasmaKatana(ctx, gx, gy, 62, 23, {
      curve: 0.9,
      thickness: 2,
      chromaticEdge: true,
      tipSparks: true,
      sparkPhase: 1,
    });
    drawSamuraiArm(ctx, tx + 6, ty + 3, gx, gy, true, CYAN);
  });
}

// --- v8.0 8-WAY DASH-SLASH UP (2 frames): vertical upward supersonic pierce straight skyward ---
export function bakeDashSlashUpFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;

    if (f === 0) {
      // Frame 0: Blistering vertical skyward supersonic pierce wake (blade tip straight up at y=0!)
      px(ctx, 29, 0, 9, 46, CYAN_DD);
      px(ctx, 31, 0, 5, 45, CYAN);
      px(ctx, 33, 0, 1, 44, WHT);
      px(ctx, 28, 4, 1, 32, VIOLET);
      px(ctx, 38, 6, 1, 30, MAG);

      const tx = 28;
      const ty = 23;
      const hx = 29;
      const hy = 14;

      drawSpineThruster(ctx, tx - 3, ty + 3, 'flame');
      drawTrenchcoatTail(ctx, tx, ty + 1, 'compact');
      drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 7, ty + 19, { sheathed: false });

      // Stretched aerodynamic upward thrust legs
      drawSamuraiLeg(ctx, tx + 1, 34, 27, 47, false, { kneeOffsetX: -1, bootExtend: 1 });
      drawSamuraiLeg(ctx, tx + 6, 33, 35, 43, true, { kneeOffsetX: 3, kneeOffsetY: -2, bootExtend: 2, bootSpark: true });

      drawSamuraiTorso(ctx, tx, ty, { chestExpand: true });
      drawSamuraiHead(ctx, hx, hy, { tiltUp: true, glintBright: true, glintShift: 2, speedStreak: true });

      // Katana thrust straight vertically up toward sky apex (34, 20) -> (34, 0)
      const gx = 34;
      const gy = 20;
      drawPlasmaKatana(ctx, gx, gy, 34, 0, {
        curve: 0,
        thickness: 3,
        chromaticEdge: true,
        tipSparks: true,
        sparkPhase: 0,
      });
      drawSamuraiArm(ctx, tx + 6, ty + 2, gx, gy, true, WHT);
      drawCrossGlint(ctx, gx, gy - 2, 6, 8, CYAN);
      return;
    }

    // Frame 1: High-speed upward follow-through trailing vertical cyan-violet slipstream
    px(ctx, 31, 2, 4, 42, CYAN_D);
    px(ctx, 32, 0, 2, 40, CYAN);
    px(ctx, 33, 0, 1, 30, WHT);

    const tx = 28;
    const ty = 22;
    const hx = 29;
    const hy = 13;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'warm');
    drawTrenchcoatTail(ctx, tx, ty, 'compact');
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 8, ty + 18, { sheathed: false });

    drawSamuraiLeg(ctx, tx + 1, 33, 26, 46, false, { kneeOffsetX: -1, bootExtend: 1 });
    drawSamuraiLeg(ctx, tx + 6, 32, 36, 41, true, { kneeOffsetX: 3, bootExtend: 2 });

    drawSamuraiTorso(ctx, tx, ty, { chestExpand: true });
    drawSamuraiHead(ctx, hx, hy, { tiltUp: true, glintBright: true, glintShift: 1 });

    const gx = 35;
    const gy = 17;
    drawPlasmaKatana(ctx, gx, gy, 38, 0, {
      curve: -0.5,
      thickness: 2,
      chromaticEdge: true,
      tipSparks: true,
      sparkPhase: 1,
    });
    drawSamuraiArm(ctx, tx + 6, ty + 1, gx, gy, true, CYAN);
  });
}

// --- v8.0 8-WAY DASH-SLASH DOWN (2 frames): vertical downward meteor-needle plunge ---
export function bakeDashSlashDownFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;

    if (f === 0) {
      // Frame 0: Blazing vertical plunging needle cut pointing straight down to y=47!
      px(ctx, 29, 2, 9, 46, CYAN_DD);
      px(ctx, 31, 3, 5, 45, CYAN);
      px(ctx, 33, 5, 1, 43, WHT);
      px(ctx, 28, 10, 1, 34, VIOLET);
      px(ctx, 38, 10, 1, 34, MAG);

      const tx = 28;
      const ty = 19;
      const hx = 29;
      const hy = 11;

      drawTrenchcoatTail(ctx, tx, ty, 'updraft');
      drawSpineThruster(ctx, tx - 3, ty + 2, 'flame');
      drawWaistScabbard(ctx, tx + 1, ty + 8, tx - 10, ty + 4, { sheathed: false });

      drawSamuraiLeg(ctx, tx + 1, 29, 22, 33, false, { kneeOffsetX: -3, kneeOffsetY: -2, bootExtend: 1 });
      drawSamuraiLeg(ctx, tx + 6, 29, 40, 33, true, { kneeOffsetX: 3, kneeOffsetY: -2, bootExtend: 2, bootSpark: true });

      drawSamuraiTorso(ctx, tx, ty, { crouched: true });
      drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintBright: true, glintShift: 2, speedStreak: true });

      const gx = 33;
      const gy = 26;
      drawPlasmaKatana(ctx, gx, gy, 33, 47, {
        curve: 0,
        thickness: 3,
        chromaticEdge: true,
        tipSparks: true,
        sparkPhase: 0,
      });
      drawSamuraiArm(ctx, tx + 6, ty + 3, gx, gy, true, WHT);
      drawCrossGlint(ctx, gx, gy + 2, 6, 8, CYAN);
      return;
    }

    // Frame 1: Sustained downward plunge wake with sparkling rebound-ready blade point
    px(ctx, 31, 4, 4, 42, CYAN_D);
    px(ctx, 32, 8, 2, 39, CYAN);
    px(ctx, 33, 14, 1, 33, WHT);

    const tx = 28;
    const ty = 20;
    const hx = 29;
    const hy = 12;

    drawTrenchcoatTail(ctx, tx, ty, 'updraft');
    drawSpineThruster(ctx, tx - 3, ty + 2, 'warm');
    drawWaistScabbard(ctx, tx + 1, ty + 8, tx - 10, ty + 6, { sheathed: false });

    drawSamuraiLeg(ctx, tx + 1, 30, 23, 35, false, { kneeOffsetX: -2, bootExtend: 1 });
    drawSamuraiLeg(ctx, tx + 6, 30, 39, 35, true, { kneeOffsetX: 2, bootExtend: 2 });

    drawSamuraiTorso(ctx, tx, ty, { crouched: true });
    drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintBright: true, glintShift: 1 });

    const gx = 33;
    const gy = 27;
    drawPlasmaKatana(ctx, gx, gy, 35, 47, {
      curve: 0.4,
      thickness: 2,
      chromaticEdge: true,
      tipSparks: true,
      sparkPhase: 1,
    });
    drawSamuraiArm(ctx, tx + 6, ty + 3, gx, gy, true, CYAN);
  });
}

// --- v8.0 8-WAY DASH-SLASH DIAG-UP (2 frames): crisp 45° upper-forward aerodynamic thrust ---
export function bakeDashSlashDiagUpFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;

    if (f === 0) {
      // Frame 0: Blistering 45° rising diagonal slipstream & katana piercing accurately toward upper-right (62, 2)!
      drawPixelLine(ctx, 6, 46, 62, 2, CYAN_DD, 7);
      drawPixelLine(ctx, 10, 44, 62, 2, CYAN, 4);
      drawPixelLine(ctx, 14, 41, 62, 2, WHT, 1);
      drawPixelLine(ctx, 8, 41, 52, 4, VIOLET, 1);
      drawPixelLine(ctx, 16, 46, 58, 9, MAG, 1);

      const tx = 24;
      const ty = 26;
      const hx = 28;
      const hy = 17;

      drawSpineThruster(ctx, tx - 4, ty + 3, 'flame');
      drawTrenchcoatTail(ctx, tx, ty, 'wideWhip', 3);
      drawWaistScabbard(ctx, tx, ty + 8, tx - 12, ty + 16, { sheathed: false });

      // Trailing stretched rear leg along -45° vector, tucked driving front knee
      drawSamuraiLeg(ctx, tx, 35, 13, 46, false, { kneeOffsetX: -2, bootExtend: 2 });
      drawSamuraiLeg(ctx, tx + 7, 34, 37, 42, true, { kneeOffsetX: 4, kneeOffsetY: -2, bootExtend: 2, bootSpark: true });

      drawSamuraiTorso(ctx, tx, ty, { chestExpand: true, leanForward: true });
      drawSamuraiHead(ctx, hx, hy, { tiltUp: true, glintBright: true, glintShift: 2, speedStreak: true });

      const gx = 37;
      const gy = 23;
      drawPlasmaKatana(ctx, gx, gy, 62, 2, {
        curve: -0.3,
        thickness: 3,
        chromaticEdge: true,
        tipSparks: true,
        sparkPhase: 0,
      });
      drawSamuraiArm(ctx, tx + 6, ty + 1, gx, gy, true, WHT);
      drawCrossGlint(ctx, gx, gy, 7, 6, CYAN);
      return;
    }

    // Frame 1: Extended 45° rising diagonal follow-through
    drawPixelLine(ctx, 12, 42, 61, 4, CYAN_D, 3);
    drawPixelLine(ctx, 20, 36, 61, 4, CYAN, 2);
    drawPixelLine(ctx, 28, 29, 61, 4, WHT, 1);

    const tx = 26;
    const ty = 25;
    const hx = 30;
    const hy = 16;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'warm');
    drawTrenchcoatTail(ctx, tx, ty, 'wideWhip', 1);
    drawWaistScabbard(ctx, tx + 1, ty + 8, tx - 11, ty + 15, { sheathed: false });

    drawSamuraiLeg(ctx, tx, 34, 17, 45, false, { kneeOffsetX: -1, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 7, 34, 38, 43, true, { kneeOffsetX: 3, bootExtend: 2 });

    drawSamuraiTorso(ctx, tx, ty, { chestExpand: true, leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { tiltUp: true, glintBright: true, glintShift: 1 });

    const gx = 39;
    const gy = 21;
    drawPlasmaKatana(ctx, gx, gy, 62, 3, {
      curve: -0.7,
      thickness: 2,
      chromaticEdge: true,
      tipSparks: true,
      sparkPhase: 1,
    });
    drawSamuraiArm(ctx, tx + 6, ty + 1, gx, gy, true, CYAN);
  });
}

// --- v8.0 8-WAY DASH-SLASH DIAG-DOWN (2 frames): crisp 45° lower-forward diving thrust ---
export function bakeDashSlashDiagDownFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;

    if (f === 0) {
      // Frame 0: Blistering 45° diving diagonal slipstream & katana piercing accurately toward lower-right (62, 46)!
      drawPixelLine(ctx, 4, 2, 62, 46, CYAN_DD, 7);
      drawPixelLine(ctx, 8, 5, 62, 46, CYAN, 4);
      drawPixelLine(ctx, 13, 9, 62, 46, WHT, 1);
      drawPixelLine(ctx, 12, 3, 56, 38, VIOLET, 1);
      drawPixelLine(ctx, 4, 9, 52, 45, MAG, 1);

      const tx = 24;
      const ty = 22;
      const hx = 29;
      const hy = 15;

      drawTrenchcoatTail(ctx, tx, ty, 'updraft');
      drawSpineThruster(ctx, tx - 3, ty + 1, 'flame');
      drawWaistScabbard(ctx, tx, ty + 7, tx - 13, ty + 3, { sheathed: false });

      // Diving legs tucked aerodynamically above the downward thrust axis
      drawSamuraiLeg(ctx, tx, 31, 14, 34, false, { kneeOffsetX: -3, kneeOffsetY: -2, bootExtend: 1 });
      drawSamuraiLeg(ctx, tx + 7, 32, 35, 42, true, { kneeOffsetX: 3, bootExtend: 2, bootSpark: true });

      drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true });
      drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintBright: true, glintShift: 2, speedStreak: true });

      const gx = 37;
      const gy = 27;
      drawPlasmaKatana(ctx, gx, gy, 62, 46, {
        curve: 0.3,
        thickness: 3,
        chromaticEdge: true,
        tipSparks: true,
        sparkPhase: 0,
      });
      drawSamuraiArm(ctx, tx + 6, ty + 3, gx, gy, true, WHT);
      drawCrossGlint(ctx, gx, gy, 7, 6, CYAN);
      return;
    }

    // Frame 1: Sustained 45° downward diagonal follow-through ready to pogo-bounce on hit!
    drawPixelLine(ctx, 10, 7, 61, 46, CYAN_D, 3);
    drawPixelLine(ctx, 19, 14, 61, 46, CYAN, 2);
    drawPixelLine(ctx, 29, 22, 61, 46, WHT, 1);

    const tx = 25;
    const ty = 24;
    const hx = 30;
    const hy = 16;

    drawTrenchcoatTail(ctx, tx, ty, 'updraft');
    drawSpineThruster(ctx, tx - 3, ty + 1, 'warm');
    drawWaistScabbard(ctx, tx, ty + 7, tx - 12, ty + 6, { sheathed: false });

    drawSamuraiLeg(ctx, tx, 33, 17, 39, false, { kneeOffsetX: -2, bootExtend: 1 });
    drawSamuraiLeg(ctx, tx + 7, 33, 37, 44, true, { kneeOffsetX: 2, bootExtend: 2 });

    drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintBright: true, glintShift: 1 });

    const gx = 38;
    const gy = 29;
    drawPlasmaKatana(ctx, gx, gy, 61, 46, {
      curve: 0.7,
      thickness: 2,
      chromaticEdge: true,
      tipSparks: true,
      sparkPhase: 1,
    });
    drawSamuraiArm(ctx, tx + 6, ty + 3, gx, gy, true, CYAN);
  });
}

// --- BLADE UP-SLASH (2 frames): coiled upward snap -> blazing wide overhead semi-circular crescent! ---
export function bakeBladeUpSlashFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;

    if (f === 0) {
      // Frame 0: Coiled upward slash snap ripping from low-front up overhead!
      const tx = 27;
      const ty = 27;
      const hx = 30;
      const hy = 18;

      drawSpineThruster(ctx, tx - 3, ty + 2, 'warm');
      drawTrenchcoatTail(ctx, tx, ty, 'wideWhip', 1);
      drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 11, ty + 14, { sheathed: false });

      drawSamuraiLeg(ctx, tx + 1, 36, 23, 47, false, { kneeOffsetX: -1, bootExtend: 2 });
      drawSamuraiLeg(ctx, tx + 7, 36, 38, 47, true, { kneeOffsetX: 3, bootExtend: 2 });

      // Rising initial front-to-crown cyan-white crescent arc
      drawSlashArcPixels(ctx, 32, 23, 24, 20, 0.3, -Math.PI * 0.62, CYAN, WHT, CYAN_B);

      drawSamuraiTorso(ctx, tx, ty, { chestExpand: true });
      drawSamuraiHead(ctx, hx, hy, { tiltUp: true, glintBright: true, glintShift: 2, speedStreak: true });

      // Arm snapping straight up-front with elongated plasma katana cutting skyward!
      const gx = 40;
      const gy = 19;
      drawPlasmaKatana(ctx, gx, gy, 53, 2, {
        curve: -1.4,
        thickness: 3,
        tipSparks: true,
        sparkPhase: 0,
      });
      drawSamuraiArm(ctx, tx + 6, ty + 2, gx, gy, true);
      return;
    }

    // Frame 1: Full wide semi-circular overhead cyan-white crescent dome blazing above helmet!
    const tx = 27;
    const ty = 25;
    const hx = 29;
    const hy = 16;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'flame');
    drawTrenchcoatTail(ctx, tx, ty, 'wideWhip', 0);
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 11, ty + 15, { sheathed: false });

    drawSamuraiLeg(ctx, tx + 1, 35, 24, 47, false, { kneeOffsetX: -1, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 6, 35, 37, 47, true, { kneeOffsetX: 2, bootExtend: 2 });

    // Wide blazing overhead semi-circular crescent arc directly above helmet (y = 2..20)
    drawSlashArcPixels(ctx, 32, 20, 25, 18, 0.08, -Math.PI * 0.94, CYAN, WHT, MAG);
    // Secondary crisp upper-front highlight flare
    px(ctx, 29, 1, 6, 1, WHT);
    px(ctx, 46, 5, 2, 1, CYAN);
    px(ctx, 16, 4, 2, 1, CYAN_B);

    drawSamuraiTorso(ctx, tx, ty, { chestExpand: true });
    drawSamuraiHead(ctx, hx, hy, { tiltUp: true, glintBright: true, glintShift: 2 });

    // Katana swept boldly overhead-back completing the semi-circular skyward cleave!
    const gx = 25;
    const gy = 15;
    drawPlasmaKatana(ctx, gx, gy, 8, 5, {
      curve: 1.3,
      thickness: 3,
      chromaticEdge: true,
      tipSparks: true,
      sparkPhase: 1,
    });
    drawSamuraiArm(ctx, tx + 4, ty + 1, gx, gy, true);
  });
}

// --- BLADE DOWN-SLASH (2 frames): airborne plunge-cut tuck -> inverted crescent arc beneath boots (Pogo)! ---
export function bakeBladeDownSlashFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;

    if (f === 0) {
      // Frame 0: Compact airborne plunge-cut tuck driving blade straight beneath boots
      const tx = 28;
      const ty = 23;
      const hx = 30;
      const hy = 14;

      drawTrenchcoatTail(ctx, tx, ty, 'updraft');
      drawSpineThruster(ctx, tx - 3, ty + 2, 'warm');
      drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 10, ty + 13, { sheathed: false });

      // Compact tucked aerial legs framing the downward plunge arc beneath boots
      drawSamuraiLeg(ctx, tx + 1, 32, 24, 37, false, { kneeOffsetX: -2, bootExtend: 1 });
      drawSamuraiLeg(ctx, tx + 6, 31, 37, 36, true, { kneeOffsetX: 3, kneeOffsetY: -2, bootExtend: 2 });

      // Leading downward plunge crescent arc carving down underneath
      drawSlashArcPixels(ctx, 32, 30, 24, 16, -0.1, Math.PI * 0.65, CYAN, WHT, CYAN_B);

      drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true });
      drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintBright: true, glintShift: 2, speedStreak: true });

      // Arm driving blade sharply downward-front beneath boots
      const gx = 39;
      const gy = 30;
      drawPlasmaKatana(ctx, gx, gy, 47, 46, {
        curve: 1.4,
        thickness: 3,
        tipSparks: true,
        sparkPhase: 0,
      });
      drawSamuraiArm(ctx, tx + 6, ty + 4, gx, gy, true);
      return;
    }

    // Frame 1: Full blazing inverted semi-circular crescent arc directly beneath the boots (Pogo cut!)
    const tx = 28;
    const ty = 22;
    const hx = 29;
    const hy = 13;

    drawTrenchcoatTail(ctx, tx, ty, 'updraft');
    drawSpineThruster(ctx, tx - 3, ty + 2, 'flame');
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 10, ty + 13, { sheathed: false });

    // Compact tucked pogo-recoil boots hovering squarely above the inverted crescent!
    drawSamuraiLeg(ctx, tx + 1, 31, 25, 36, false, { kneeOffsetX: -2, bootExtend: 1 });
    drawSamuraiLeg(ctx, tx + 6, 30, 36, 35, true, {
      kneeOffsetX: 3,
      kneeOffsetY: -2,
      bootExtend: 2,
      bootSpark: true,
    });

    // Huge blazing inverted crescent arc sweeping beneath the cyber-samurai's boots (y = 31..46)!
    drawSlashArcPixels(ctx, 32, 30, 26, 16, 0.08, Math.PI * 0.94, CYAN, WHT, MAG);
    px(ctx, 29, 46, 6, 1, WHT);
    px(ctx, 18, 43, 2, 1, CYAN);
    px(ctx, 44, 43, 2, 1, CYAN_B);

    drawSamuraiTorso(ctx, tx, ty, { crouched: true });
    drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintBright: true, glintShift: 2 });

    // Sword arm swept down-back finishing the inverted under-boot arc!
    const gx = 24;
    const gy = 32;
    drawPlasmaKatana(ctx, gx, gy, 9, 42, {
      curve: -1.4,
      thickness: 3,
      chromaticEdge: true,
      tipSparks: true,
      sparkPhase: 1,
    });
    drawSamuraiArm(ctx, tx + 4, ty + 4, gx, gy, true);
  });
}

// --- v3.0 AIR SLASH ALT (2 frames): reverse-hand aerial upward-diagonal slash ---
export function bakeAirSlashAltFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;

    if (f === 0) {
      // Frame 0: Compact low-tucked reverse-hand scoop cutting upward-diagonal from low-front
      const tx = 26;
      const ty = 26;
      const hx = 29;
      const hy = 17;

      drawSpineThruster(ctx, tx - 3, ty + 2, 'warm');
      drawTrenchcoatTail(ctx, tx, ty, 'updraft');
      drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 11, ty + 14, { sheathed: false });

      drawSamuraiLeg(ctx, tx + 1, 35, 22, 44, false, { kneeOffsetX: -2, bootExtend: 1 });
      drawSamuraiLeg(ctx, tx + 6, 35, 36, 41, true, { kneeOffsetX: 3, kneeOffsetY: -2, bootExtend: 2 });

      // Rising lower-front reverse scoop crescent
      drawSlashArcPixels(ctx, 34, 27, 24, 20, Math.PI * 0.78, -0.25, CYAN, WHT, CYAN_B);

      drawSamuraiArm(ctx, tx + 1, ty + 2, tx - 6, ty - 2, false);
      drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true });
      drawSamuraiHead(ctx, hx, hy, { glintBright: true, glintShift: 1 });

      // Inverted reverse-hand blade whipping upward from low-front
      const gx = 37;
      const gy = 34;
      drawPlasmaKatana(ctx, gx, gy, 58, 39, {
        curve: -1.4,
        thickness: 3,
        tipSparks: true,
        sparkPhase: 0,
      });
      drawSamuraiArm(ctx, tx + 5, ty + 4, gx, gy, true);
      return;
    }

    // Frame 1: Soaring reverse-hand upward-diagonal uppercut cleave!
    const tx = 27;
    const ty = 22;
    const hx = 30;
    const hy = 13;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'flame');
    drawTrenchcoatTail(ctx, tx, ty, 'wideWhip', 1);
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 11, ty + 13, { sheathed: false });

    drawSamuraiLeg(ctx, tx + 1, 33, 24, 43, false, { kneeOffsetX: -1, bootExtend: 1 });
    drawSamuraiLeg(ctx, tx + 6, 32, 38, 38, true, {
      kneeOffsetX: 4,
      kneeOffsetY: -3,
      bootExtend: 2,
      bootSpark: true,
    });

    // Sweeping rising upward-diagonal crescent
    drawSlashArcPixels(ctx, 34, 24, 25, 21, 0.55, -Math.PI * 0.78, CYAN, WHT, MAG);
    px(ctx, 56, 7, 2, 1, WHT);
    px(ctx, 48, 3, 2, 1, CYAN_B);

    drawSamuraiArm(ctx, tx + 1, ty + 3, tx - 5, ty + 7, false);
    drawSamuraiTorso(ctx, tx, ty, { chestExpand: true });
    drawSamuraiHead(ctx, hx, hy, { tiltUp: true, glintBright: true, glintShift: 2, speedStreak: true });

    const gx = 40;
    const gy = 18;
    drawPlasmaKatana(ctx, gx, gy, 61, 4, {
      curve: -1.5,
      thickness: 3,
      chromaticEdge: true,
      tipSparks: true,
      sparkPhase: 1,
    });
    drawSamuraiArm(ctx, tx + 6, ty + 2, gx, gy, true);
  });
}

// --- v3.0 BLADE UP-SLASH ALT (2 frames): reverse-hand anti-air slash (back-high -> front-high) ---
export function bakeBladeUpSlashAltFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;

    if (f === 0) {
      // Frame 0: Coiled reverse-grip back-high setup twisting torso open to sweep back -> front!
      const tx = 29;
      const ty = 27;
      const hx = 30;
      const hy = 18;

      drawSpineThruster(ctx, tx - 3, ty + 2, 'warm');
      drawTrenchcoatTail(ctx, tx, ty, 'idle', -2);
      drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 10, ty + 16, { sheathed: false });

      drawSamuraiLeg(ctx, tx, 36, 22, 47, false, { kneeOffsetX: -2, bootExtend: 2 });
      drawSamuraiLeg(ctx, tx + 6, 36, 39, 47, true, { kneeOffsetX: 2, bootExtend: 2 });

      // Counter-torque balancing rear arm outstretched front-low
      drawSamuraiArm(ctx, tx + 6, ty + 4, 42, ty + 8, false);

      // Rising reverse-direction overhead crescent sweeping clockwise back-high -> crown
      drawSlashArcPixels(ctx, 32, 22, 24, 19, -Math.PI * 0.96, -Math.PI * 0.34, CYAN, WHT, CYAN_B);

      drawSamuraiTorso(ctx, tx, ty, { crouched: true });
      drawSamuraiHead(ctx, hx, hy, { tiltUp: true, glintBright: true, glintShift: -1 });

      // Reverse-hand inverted grip coiled back-high behind crown
      const gx = 24;
      const gy = 17;
      drawPlasmaKatana(ctx, gx, gy, 7, 3, {
        curve: -1.4,
        thickness: 3,
        tipSparks: true,
        sparkPhase: 0,
      });
      drawSamuraiArm(ctx, tx + 3, ty + 2, gx, gy, true);
      return;
    }

    // Frame 1: Explosive reverse-hand follow-through sweeping back-top -> front-top!
    const tx = 25;
    const ty = 24;
    const hx = 29;
    const hy = 15;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'flame');
    drawTrenchcoatTail(ctx, tx, ty, 'wideWhip', 2);
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 12, ty + 14, { sheathed: false });

    drawSamuraiLeg(ctx, tx, 35, 20, 47, false, { kneeOffsetX: -2, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 7, 35, 40, 47, true, { kneeOffsetX: 3, bootExtend: 2, bootSpark: true });

    drawSamuraiArm(ctx, tx + 1, ty + 4, tx - 6, ty + 9, false);

    // Full blazing reverse overhead crescent sweeping clockwise back-top -> front-top
    drawSlashArcPixels(ctx, 33, 21, 26, 19, -Math.PI * 0.92, 0.14, CYAN, WHT, MAG);
    px(ctx, 33, 1, 6, 1, WHT);
    px(ctx, 51, 5, 2, 2, CYAN);
    px(ctx, 18, 4, 2, 1, MAG);

    drawSamuraiTorso(ctx, tx, ty, { chestExpand: true, leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { tiltUp: true, glintBright: true, glintShift: 2, speedStreak: true });

    // Reverse-hand arm whipped boldly front-high
    const gx = 42;
    const gy = 16;
    drawPlasmaKatana(ctx, gx, gy, 61, 5, {
      curve: 1.5,
      thickness: 3,
      chromaticEdge: true,
      tipSparks: true,
      sparkPhase: 1,
    });
    drawSamuraiArm(ctx, tx + 6, ty + 2, gx, gy, true);
    px(ctx, 60, 4, 2, 2, WHT);
  });
}

// --- v3.0 BLADE DOWN-SLASH ALT (2 frames): reverse-hand twisting/cross aerial pogo slash ---
export function bakeBladeDownSlashAltFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;

    if (f === 0) {
      // Frame 0: Mid-air twisting reverse-hand setup cutting from back-down across underneath
      const tx = 28;
      const ty = 22;
      const hx = 29;
      const hy = 13;

      drawTrenchcoatTail(ctx, tx, ty, 'updraft');
      drawSpineThruster(ctx, tx - 3, ty + 2, 'warm');
      drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 10, ty + 13, { sheathed: false });

      // Opposite aerial scissor tuck framing back-to-front plunge arc
      drawSamuraiLeg(ctx, tx + 1, 31, 21, 35, false, { kneeOffsetX: -3, kneeOffsetY: -2, bootExtend: 1 });
      drawSamuraiLeg(ctx, tx + 6, 30, 39, 34, true, { kneeOffsetX: 3, kneeOffsetY: -3, bootExtend: 2 });

      drawSamuraiArm(ctx, tx + 6, ty + 1, tx + 12, ty - 4, false);

      // Leading reverse-side under-boot crescent carving from back-down toward bottom center
      drawSlashArcPixels(ctx, 32, 30, 24, 16, Math.PI * 0.96, Math.PI * 0.34, CYAN, WHT, MAG);

      drawSamuraiTorso(ctx, tx, ty, { crouched: true });
      drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintBright: true, glintShift: -1 });

      // Reverse-hand arm driving katana sharply down-back beneath heels
      const gx = 24;
      const gy = 30;
      drawPlasmaKatana(ctx, gx, gy, 12, 46, {
        curve: -1.4,
        thickness: 3,
        tipSparks: true,
        sparkPhase: 0,
      });
      drawSamuraiArm(ctx, tx + 4, ty + 4, gx, gy, true);
      return;
    }

    // Frame 1: Full blazing twin-cross inverted aerial pogo cleave sweeping back -> front-down!
    const tx = 27;
    const ty = 21;
    const hx = 29;
    const hy = 12;

    drawTrenchcoatTail(ctx, tx, ty, 'updraft');
    drawSpineThruster(ctx, tx - 3, ty + 2, 'flame');
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 11, ty + 13, { sheathed: false });

    drawSamuraiLeg(ctx, tx + 1, 30, 22, 34, false, { kneeOffsetX: -3, bootExtend: 1, bootSpark: true });
    drawSamuraiLeg(ctx, tx + 6, 30, 37, 34, true, {
      kneeOffsetX: 2,
      kneeOffsetY: -2,
      bootExtend: 2,
      bootSpark: true,
    });

    drawSamuraiArm(ctx, tx + 1, ty + 2, tx - 6, ty - 3, false);

    // Primary reversed inverted crescent + twin-cross razor slash rays beneath boots
    drawSlashArcPixels(ctx, 32, 29, 26, 17, Math.PI * 0.95, 0.04, CYAN, WHT, MAG);
    drawPixelLine(ctx, 14, 38, 50, 45, CYAN_B, 1);
    drawPixelLine(ctx, 50, 37, 15, 45, WHT, 1);
    drawCrossGlint(ctx, 32, 44, 7, 4, CYAN);

    drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintBright: true, glintShift: 2, speedStreak: true });

    // Reverse-hand arm whipped across forward-down
    const gx = 40;
    const gy = 30;
    drawPlasmaKatana(ctx, gx, gy, 57, 44, {
      curve: 1.5,
      thickness: 3,
      chromaticEdge: true,
      tipSparks: true,
      sparkPhase: 1,
    });
    drawSamuraiArm(ctx, tx + 6, ty + 4, gx, gy, true);
  });
}
