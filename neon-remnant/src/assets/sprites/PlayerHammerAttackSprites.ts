import { bakePlayerSpriteSet, px, type PlayerSpriteSet } from '../PixelUtils';
import {
  W,
  H,
  OUT,
  COAT_D,
  COAT_M,
  RIM,
  RUST_M,
  RUST_L,
  CYAN,
  CYAN_B,
  CYAN_D,
  AMBER,
  AMBER_D,
  ORANGE,
  MAG,
  STEAM,
  WHT,
  drawPixelLine,
  drawRailHammer,
  drawSlashArcPixels,
  drawCrossGlint,
  drawSamuraiHead,
  drawPauldron,
  drawSpineThruster,
  drawWaistScabbard,
  drawTrenchcoatTail,
  drawSamuraiTorso,
  drawSamuraiLeg,
  drawSamuraiArm,
} from './PlayerAnatomyPrimitives';

// 9. HAMMER WINDUP (1 frame): two hands hoisting blazing charging Rail Hammer high overhead-back!
export function bakeHammerWindup(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const tx = 30;
    const ty = 26;
    const hx = 32;
    const hy = 17;

    drawTrenchcoatTail(ctx, tx, ty, 'idle', 0);
    drawSamuraiLeg(ctx, tx, 36, 24, 47, false, { kneeOffsetX: -1, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 6, 36, 39, 47, true, { kneeOffsetX: 2, bootExtend: 2 });

    // Rear arm hoisted overhead supporting shaft
    drawSamuraiArm(ctx, tx + 1, ty + 1, 29, 20, false, AMBER);

    // MASSIVE blazing charging Rail Hammer hoisted high overhead-back (head centered at (16, 11))
    drawRailHammer(ctx, 34, 24, 16, 11, {
      halfThick: 5.5,
      halfSpan: 7.8,
      chargeLevel: 'charged',
      sparkPhase: 0,
    });
    // Extra centripetal charge spark motes swirling into coils
    px(ctx, 5, 14, 2, 1, AMBER);
    px(ctx, 26, 6, 2, 2, WHT);
    px(ctx, 15, 1, 2, 2, AMBER);

    drawSamuraiTorso(ctx, tx, ty, { chestExpand: true });
    drawSamuraiHead(ctx, hx, hy, { tiltUp: true, glintBright: true });

    // Katana sheathed cleanly at hip
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 10, ty + 16, { sheathed: true });

    // Front armored arm hoisted overhead-back gripping shaft
    drawSamuraiArm(ctx, tx + 4, ty + 1, 31, 22, true, AMBER);
  });
}

// 10. HAMMER ACTIVE (1 frame): full-force overhead-to-ground slam (`hammerSwing` impact pose!)
export function bakeHammerActive(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const tx = 22;
    const ty = 29;
    const hx = 26;
    const hy = 20;

    drawSpineThruster(ctx, tx - 3, ty + 1, 'flame');
    drawTrenchcoatTail(ctx, tx, ty - 1, 'wideWhip', 1);
    drawSamuraiLeg(ctx, tx, 38, 17, 47, false, { kneeOffsetX: -2, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 7, 37, 34, 47, true, { kneeOffsetX: 3, bootExtend: 2 });

    // Heavy downward kinetic amber-white slam arc above hammer head
    drawSlashArcPixels(ctx, 36, 29, 23, 22, -1.55, 0.15, AMBER, WHT, AMBER_D);

    drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintBright: true, glintShift: 2 });

    // Katana cleanly tucked inside hip scabbard
    drawWaistScabbard(ctx, tx, ty + 8, tx - 11, ty + 14, { sheathed: true });

    // Rear arm driving shaft forward-down
    drawSamuraiArm(ctx, tx + 3, ty + 3, 33, 34, false, AMBER);

    // Superheated blazing Rail Hammer head smashing flat onto ground (y = 29..47)!
    drawRailHammer(ctx, 31, 34, 52, 38, {
      halfThick: 6.5,
      halfSpan: 8.2,
      chargeLevel: 'impact',
      sparkPhase: 1,
    });

    // Front arm locked fully into impact follow-through
    drawSamuraiArm(ctx, tx + 6, ty + 3, 38, 35, true, AMBER);

    // Floor impact shock sparks erupting at base
    px(ctx, 41, 45, 3, 2, AMBER);
    px(ctx, 61, 43, 2, 3, WHT);
    px(ctx, 45, 46, 14, 1, WHT);
  });
}

// 11. HAMMER RECOVER (2 frames):
//     Frame 0: deeply embedded heavy hammer head planted in ground with amber heat vents
//     Frame 1: visibly straining/heaving back to pry the heavy Rail Hammer up off the floor!
export function bakeHammerRecoverFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;

    if (f === 0) {
      // Frame 0: Deeply embedded heavy hammer head planted flat on ground + glowing amber heat vents
      const tx = 24;
      const ty = 30;
      const hx = 27;
      const hy = 21;

      drawSpineThruster(ctx, tx - 3, ty + 2, 'warm');
      drawTrenchcoatTail(ctx, tx, ty, 'idle', 0);
      drawSamuraiLeg(ctx, tx, 38, 18, 47, false, { kneeOffsetX: -1, bootExtend: 2 });
      drawSamuraiLeg(ctx, tx + 7, 37, 35, 47, true, { kneeOffsetX: 2, bootExtend: 2 });

      drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true });
      drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintShift: 0 });
      drawWaistScabbard(ctx, tx + 1, ty + 8, tx - 10, ty + 14, { sheathed: true });

      drawSamuraiArm(ctx, tx + 3, ty + 4, 33, 37, false, AMBER);

      // Embedded massive hammer head planted solidly into floor (y = 33..47)
      drawRailHammer(ctx, 32, 37, 52, 40, {
        halfThick: 6.0,
        halfSpan: 6.8,
        chargeLevel: 'cooling',
      });

      drawSamuraiArm(ctx, tx + 5, ty + 4, 39, 38, true, AMBER);

      // Rising amber heat vent wisps & cracked floor debris chips around embedded head
      px(ctx, 49, 29, 1, 3, AMBER_D);
      px(ctx, 52, 27, 1, 4, AMBER);
      px(ctx, 55, 28, 1, 3, WHT);
      px(ctx, 43, 46, 2, 1, RUST_L);
      px(ctx, 59, 46, 2, 1, AMBER_D);
      return;
    }

    // Frame 1: Leaning back & visibly straining/heaving with both arms to pry the heavy hammer up!
    const tx = 26;
    const ty = 28;
    const hx = 28;
    const hy = 19;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'warm');
    drawTrenchcoatTail(ctx, tx, ty, 'idle', -1);

    // Rear heel braced firmly back, front boot pushing leverage off ground
    drawSamuraiLeg(ctx, tx, 37, 21, 47, false, { kneeOffsetX: -2, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 7, 37, 36, 47, true, { kneeOffsetX: 2, bootExtend: 2 });

    drawSamuraiTorso(ctx, tx, ty, { chestExpand: true });
    drawSamuraiHead(ctx, hx, hy, { glintBright: true, glintShift: 1 });
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 10, ty + 15, { sheathed: true });

    // Rear arm pulling hard up-back on shaft
    drawSamuraiArm(ctx, tx + 2, ty + 3, 31, 32, false, AMBER);

    // Heavy hammer head pried ~5px off the ground, angled upward under strain!
    drawRailHammer(ctx, 29, 32, 50, 34, {
      halfThick: 5.5,
      halfSpan: 6.8,
      chargeLevel: 'cooling',
    });

    // Front arm bent taut hauling heavy shaft back toward waist
    drawSamuraiArm(ctx, tx + 5, ty + 3, 37, 33, true, AMBER);

    // Falling rubble specks & fading amber exhaust beneath lifted hammer head
    px(ctx, 48, 43, 1, 2, RUST_L);
    px(ctx, 53, 45, 2, 1, RUST_M);
    px(ctx, 51, 24, 1, 2, AMBER_D);
  });
}

// --- v8.0 HAMMER HIT 2 (逆轨挑空崩): Low Back-Thruster Coil -> 2f Sweeping Rising Oblique Cleave -> 2f Vent-Steam Recover ---

export function bakeHammer2Windup(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const tx = 25;
    const ty = 29;
    const hx = 28;
    const hy = 20;

    // Back spine thruster flaring hot amber-orange exhaust as hammer coils low!
    drawSpineThruster(ctx, tx - 3, ty + 1, 'off');
    px(ctx, tx - 10, ty + 4, 8, 4, ORANGE);
    px(ctx, tx - 8, ty + 5, 6, 2, AMBER);
    px(ctx, tx - 5, ty + 5, 3, 1, WHT);

    drawTrenchcoatTail(ctx, tx, ty, 'sprint', 1);
    drawSamuraiLeg(ctx, tx, 38, 19, 47, false, { kneeOffsetX: -2, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 7, 38, 39, 47, true, { kneeOffsetX: 3, bootExtend: 2, bootSpark: true });

    drawSamuraiArm(ctx, tx + 2, ty + 4, 28, 37, false, AMBER);
    drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintBright: true, glintShift: 2 });
    drawWaistScabbard(ctx, tx + 1, ty + 8, tx - 11, ty + 14, { sheathed: true });

    // Massive charging Rail Hammer dropped low forward-down near boots, coiled to rip upward!
    drawRailHammer(ctx, 27, 36, 48, 41, {
      halfThick: 5.5,
      halfSpan: 7.4,
      chargeLevel: 'charged',
      sparkPhase: 0,
    });
    drawSamuraiArm(ctx, tx + 5, ty + 4, 34, 37, true, AMBER);

    // Molten pre-ignition sparks skimming ground beneath low hammer anvil
    px(ctx, 41, 46, 3, 1, ORANGE);
    px(ctx, 52, 46, 3, 1, AMBER);
    px(ctx, 56, 43, 2, 1, WHT);
  });
}

export function bakeHammer2ActiveFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;

    if (f === 0) {
      // Frame 0 (Sweeping Rising Oblique Cleave Onset): roaring back-thruster amber flame + rising molten sweep!
      const tx = 24;
      const ty = 26;
      const hx = 28;
      const hy = 17;

      // Blazing back-thruster amber-orange exhaust plume propelling the rising heavy swing!
      drawSpineThruster(ctx, tx - 3, ty + 1, 'off');
      px(ctx, tx - 16, ty + 3, 14, 7, ORANGE);
      px(ctx, tx - 13, ty + 4, 11, 5, AMBER);
      px(ctx, tx - 9, ty + 5, 7, 3, WHT);
      px(ctx, tx - 19, ty + 6, 4, 2, AMBER_D);

      drawTrenchcoatTail(ctx, tx, ty, 'updraft');
      drawSamuraiLeg(ctx, tx, 36, 17, 47, false, { kneeOffsetX: -2, bootExtend: 2 });
      drawSamuraiLeg(ctx, tx + 7, 35, 39, 47, true, { kneeOffsetX: 3, bootExtend: 2, bootSpark: true });

      // Sweeping rising oblique molten-amber arc surging up from ground!
      drawSlashArcPixels(ctx, 35, 29, 25, 22, 1.32, -0.58, ORANGE, WHT, AMBER);
      drawSlashArcPixels(ctx, 35, 29, 21, 18, 1.18, -0.45, AMBER, WHT);

      drawSamuraiTorso(ctx, tx, ty, { chestExpand: true, leanForward: true });
      drawSamuraiHead(ctx, hx, hy, { tiltUp: true, glintBright: true, glintShift: 2, speedStreak: true });
      drawWaistScabbard(ctx, tx + 1, ty + 8, tx - 11, ty + 15, { sheathed: true });

      drawSamuraiArm(ctx, tx + 3, ty + 3, 33, 29, false, AMBER);
      // Heavy Rail Hammer rocketing upward-forward mid-cleave!
      drawRailHammer(ctx, 31, 30, 54, 22, {
        halfThick: 6.2,
        halfSpan: 8.0,
        chargeLevel: 'impact',
        sparkPhase: 0,
      });
      drawSamuraiArm(ctx, tx + 6, ty + 3, 39, 27, true, WHT);

      // Molten iron sparks erupting diagonally upward off anvil face
      px(ctx, 59, 15, 2, 2, WHT);
      px(ctx, 61, 19, 2, 1, AMBER);
      px(ctx, 54, 34, 2, 2, ORANGE);
      px(ctx, 47, 41, 2, 1, AMBER);
      return;
    }

    // Frame 1 (High Rising Uppercut Follow-Through): towering overhead-front cleave peak with roaring molten arc!
    const tx = 26;
    const ty = 23;
    const hx = 29;
    const hy = 14;

    drawSpineThruster(ctx, tx - 3, ty + 1, 'off');
    px(ctx, tx - 13, ty + 4, 11, 5, ORANGE);
    px(ctx, tx - 10, ty + 5, 8, 3, AMBER);
    px(ctx, tx - 7, ty + 6, 4, 1, WHT);

    drawTrenchcoatTail(ctx, tx, ty, 'updraft');
    drawSamuraiLeg(ctx, tx + 1, 34, 20, 47, false, { kneeOffsetX: -1, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 7, 34, 40, 47, true, { kneeOffsetX: 3, bootExtend: 2, bootSpark: true });

    // Towering rising oblique uppercut molten-gold arc!
    drawSlashArcPixels(ctx, 36, 25, 26, 23, 0.72, -1.45, AMBER, WHT, ORANGE);

    drawSamuraiTorso(ctx, tx, ty, { chestExpand: true });
    drawSamuraiHead(ctx, hx, hy, { tiltUp: true, glintBright: true, glintShift: 2, speedStreak: true });
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 10, ty + 16, { sheathed: true });

    drawSamuraiArm(ctx, tx + 3, ty + 1, 35, 21, false, AMBER);
    // Superheated Rail Hammer hoisted diagonally skyward-forward at climax!
    drawRailHammer(ctx, 32, 24, 52, 9, {
      halfThick: 6.0,
      halfSpan: 7.8,
      chargeLevel: 'impact',
      sparkPhase: 1,
    });
    drawSamuraiArm(ctx, tx + 6, ty + 1, 40, 17, true, WHT);

    drawCrossGlint(ctx, 56, 7, 6, 5, AMBER);
    px(ctx, 60, 14, 2, 1, ORANGE);
    px(ctx, 43, 3, 2, 1, WHT);
  });
}

export function bakeHammer2RecoverFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;

    if (f === 0) {
      // Frame 0: Momentum arrest at high diagonal hold + crisp white vent steam jets from back thruster & hammer!
      const tx = 27;
      const ty = 25;
      const hx = 29;
      const hy = 16;

      drawSpineThruster(ctx, tx - 3, ty + 2, 'warm');
      // Crisp white vent steam puffs hissing out of overheated spine exhaust
      px(ctx, tx - 9, ty + 2, 4, 3, STEAM);
      px(ctx, tx - 13, ty, 3, 2, WHT);
      px(ctx, tx - 11, ty + 6, 3, 2, STEAM);

      drawTrenchcoatTail(ctx, tx, ty, 'idle', 1);
      drawSamuraiLeg(ctx, tx + 1, 35, 22, 47, false, { kneeOffsetX: -1, bootExtend: 2 });
      drawSamuraiLeg(ctx, tx + 6, 35, 38, 47, true, { kneeOffsetX: 2, bootExtend: 2 });

      drawSamuraiTorso(ctx, tx, ty, { chestExpand: true });
      drawSamuraiHead(ctx, hx, hy, { tiltUp: true, glintShift: 1 });
      drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 10, ty + 15, { sheathed: true });

      drawSamuraiArm(ctx, tx + 3, ty + 2, 34, 23, false, AMBER);
      drawRailHammer(ctx, 31, 25, 49, 13, {
        halfThick: 5.4,
        halfSpan: 7.2,
        chargeLevel: 'cooling',
      });
      drawSamuraiArm(ctx, tx + 6, ty + 2, 39, 20, true, AMBER);

      // Venting white steam rising off cooling hammer coils
      px(ctx, 47, 4, 2, 3, STEAM);
      px(ctx, 51, 2, 3, 2, WHT);
      px(ctx, 55, 6, 2, 2, STEAM);
      return;
    }

    // Frame 1: Hauling cooling heavy Rail Hammer smoothly back toward shoulder carry
    const tx = 28;
    const ty = 26;
    const hx = 29;
    const hy = 17;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'idle');
    px(ctx, tx - 8, ty + 1, 3, 2, STEAM);
    drawTrenchcoatTail(ctx, tx, ty, 'idle', 0);

    drawSamuraiLeg(ctx, tx + 1, 36, 24, 47, false, { kneeOffsetX: -1, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 6, 36, 37, 47, true, { kneeOffsetX: 2, bootExtend: 2 });

    drawSamuraiArm(ctx, tx + 2, ty + 2, 32, 23, false, AMBER);
    drawRailHammer(ctx, 35, 28, 22, 14, {
      halfThick: 5.0,
      halfSpan: 6.8,
      chargeLevel: 'cooling',
    });

    drawSamuraiTorso(ctx, tx, ty, {});
    drawSamuraiHead(ctx, hx, hy, { glintShift: 0 });
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 10, ty + 16, { sheathed: true });
    drawSamuraiArm(ctx, tx + 5, ty + 2, 34, 26, true, AMBER);

    px(ctx, 21, 5, 2, 2, STEAM);
    px(ctx, 25, 3, 2, 1, WHT);
  });
}

// --- v8.0 HAMMER AIR 360° SPIN (4 frames): full 90° -> 180° -> 270° -> 360° mid-air tumbling windmill spin! ---
export function bakeHammerAirSpinFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 4;

    if (f === 0) {
      // Frame 0 (90°): forward-pitching airborne tumble, hammer whipping front-down (90°), amber-cyan windmill ring!
      drawSlashArcPixels(ctx, 32, 25, 26, 21, -Math.PI * 0.82, 0.42, AMBER, WHT, CYAN);
      drawSlashArcPixels(ctx, 32, 25, 22, 18, -Math.PI * 0.65, 0.35, ORANGE, WHT);

      // Trailing coat whipped back-up
      px(ctx, 13, 14, 13, 8, OUT);
      px(ctx, 14, 15, 11, 6, COAT_D);
      px(ctx, 15, 15, 9, 3, COAT_M);
      px(ctx, 14, 20, 7, 1, CYAN);

      // Forward-pitched tucked airborne torso
      px(ctx, 24, 19, 13, 10, OUT);
      px(ctx, 25, 20, 11, 8, COAT_D);
      px(ctx, 27, 20, 8, 4, COAT_M);
      px(ctx, 28, 20, 6, 2, RIM);
      px(ctx, 32, 22, 3, 2, CYAN);

      drawSamuraiLeg(ctx, 26, 26, 20, 32, false, { kneeOffsetX: -3, bootExtend: 1 });
      drawSamuraiLeg(ctx, 29, 27, 25, 34, true, { kneeOffsetX: -2, bootExtend: 2 });
      drawSamuraiHead(ctx, 34, 19, { tiltDown: true, glintBright: true, speedStreak: true });
      drawWaistScabbard(ctx, 28, 27, 18, 22, { sheathed: true });

      // Hammer at 90° (pointing right-down at full windmill reach!)
      drawRailHammer(ctx, 29, 24, 52, 34, {
        halfThick: 5.0,
        halfSpan: 7.0,
        chargeLevel: 'charged',
        sparkPhase: 0,
      });
      drawSamuraiArm(ctx, 32, 24, 39, 28, true, WHT);
      drawPixelLine(ctx, 48, 12, 57, 22, CYAN, 1);
      return;
    }

    if (f === 1) {
      // Frame 1 (180°): upside-down inverted tumble, hammer whipping low-back (180°), blazing lower windmill ring!
      drawSlashArcPixels(ctx, 32, 26, 26, 20, -0.05, Math.PI * 1.12, AMBER, WHT, CYAN);
      drawSlashArcPixels(ctx, 32, 26, 22, 17, 0.12, Math.PI * 1.0, ORANGE, WHT);

      // Inverted coat streaming upper-right
      px(ctx, 37, 17, 12, 9, OUT);
      px(ctx, 38, 18, 10, 7, COAT_D);
      px(ctx, 39, 18, 8, 3, COAT_M);
      px(ctx, 40, 24, 6, 1, CYAN);

      // Tucked legs inverted above torso
      drawSamuraiLeg(ctx, 33, 20, 25, 13, false, { kneeOffsetX: 3, bootExtend: 1 });
      drawSamuraiLeg(ctx, 31, 21, 29, 12, true, { kneeOffsetX: 4, bootExtend: 2, bootSpark: true });

      px(ctx, 26, 21, 11, 10, OUT);
      px(ctx, 27, 22, 9, 8, COAT_D);
      px(ctx, 28, 23, 7, 5, COAT_M);
      px(ctx, 28, 27, 7, 2, CYAN_D);
      px(ctx, 29, 28, 5, 1, CYAN);
      drawPauldron(ctx, 31, 25, true);

      drawSamuraiHead(ctx, 27, 29, { inverted: true, glintBright: true });
      drawWaistScabbard(ctx, 30, 24, 41, 19, { sheathed: true });

      // Hammer at 180° (whipping far left-down!)
      drawRailHammer(ctx, 35, 27, 12, 34, {
        halfThick: 5.0,
        halfSpan: 7.0,
        chargeLevel: 'impact',
        sparkPhase: 1,
      });
      drawSamuraiArm(ctx, 30, 26, 23, 29, true, AMBER);
      drawPixelLine(ctx, 22, 43, 39, 44, CYAN, 1);
      return;
    }

    if (f === 2) {
      // Frame 2 (270°): rolling up-back, hammer rocketing straight overhead-left (270°), scorching top-left plasma arc!
      drawSlashArcPixels(ctx, 32, 25, 26, 21, Math.PI * 0.62, Math.PI * 1.88, AMBER, WHT, CYAN);
      drawSlashArcPixels(ctx, 32, 25, 22, 18, Math.PI * 0.78, Math.PI * 1.78, ORANGE, WHT);

      // Trailing coat whipped lower-right
      px(ctx, 36, 28, 12, 8, OUT);
      px(ctx, 37, 29, 10, 6, COAT_D);
      px(ctx, 38, 29, 8, 3, COAT_M);
      px(ctx, 39, 34, 6, 1, CYAN);

      drawSamuraiLeg(ctx, 33, 27, 41, 34, false, { kneeOffsetX: 2, bootExtend: 1 });
      drawSamuraiLeg(ctx, 32, 28, 40, 38, true, { kneeOffsetX: 3, bootExtend: 2 });

      px(ctx, 26, 22, 11, 10, OUT);
      px(ctx, 27, 23, 9, 8, COAT_D);
      px(ctx, 28, 23, 7, 5, COAT_M);
      px(ctx, 28, 23, 5, 1, RIM);
      px(ctx, 27, 24, 3, 2, CYAN);

      drawSamuraiHead(ctx, 22, 19, { tiltUp: true, glintBright: true });
      drawWaistScabbard(ctx, 30, 26, 37, 36, { sheathed: true });

      // Hammer at 270° (rocketing high overhead!)
      drawRailHammer(ctx, 31, 28, 22, 7, {
        halfThick: 5.2,
        halfSpan: 7.2,
        chargeLevel: 'impact',
        sparkPhase: 0,
      });
      drawSamuraiArm(ctx, 29, 25, 26, 18, true, WHT);
      drawPixelLine(ctx, 7, 22, 13, 11, CYAN, 1);
      return;
    }

    // Frame 3 (360°): full windmill revolution lock-in overhead-front, completing scorching 360° ring before meteor dive!
    drawSlashArcPixels(ctx, 32, 25, 27, 21, -Math.PI * 0.96, 0.52, AMBER, WHT, CYAN);
    drawSlashArcPixels(ctx, 32, 25, 23, 17, -Math.PI * 0.72, 0.44, MAG, WHT);

    const tx = 27;
    const ty = 22;
    drawSpineThruster(ctx, tx - 3, ty + 2, 'flame');
    drawTrenchcoatTail(ctx, tx, ty, 'wideWhip', 2);

    drawSamuraiLeg(ctx, tx + 1, 32, 22, 41, false, { kneeOffsetX: -2, bootExtend: 1 });
    drawSamuraiLeg(ctx, tx + 6, 31, 39, 39, true, { kneeOffsetX: 3, bootExtend: 2, bootSpark: true });

    drawSamuraiTorso(ctx, tx, ty, { chestExpand: true });
    drawSamuraiHead(ctx, tx + 2, ty - 8, { glintBright: true, glintShift: 2, speedStreak: true });
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 10, ty + 14, { sheathed: true });

    // Hammer completing 360° arc high front-right, superheated to lock into vertical meteor plunge!
    drawRailHammer(ctx, 30, 26, 52, 12, {
      halfThick: 5.6,
      halfSpan: 7.6,
      chargeLevel: 'impact',
      sparkPhase: 1,
    });
    drawSamuraiArm(ctx, tx + 5, ty + 2, 40, 19, true, WHT);
    drawCrossGlint(ctx, 54, 11, 7, 6, CYAN);
  });
}

// --- v8.0 HAMMER AIR METEOR DIVE (2 frames): vertical superheated meteor-anvil plunge! ---
export function bakeHammerAirDiveFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;

    if (f === 0) {
      // Frame 0: High-velocity vertical meteor dive — blazing upward amber-cyan comet wake tearing past shoulders!
      px(ctx, 22, 0, 20, 16, ORANGE);
      px(ctx, 26, 0, 12, 15, AMBER);
      px(ctx, 30, 0, 4, 13, WHT);
      px(ctx, 18, 2, 2, 15, CYAN);
      px(ctx, 44, 2, 2, 15, CYAN);

      const tx = 28;
      const ty = 16;
      const hx = 29;
      const hy = 8;

      drawTrenchcoatTail(ctx, tx, ty, 'updraft');
      drawSpineThruster(ctx, tx - 3, ty + 2, 'flame');
      drawWaistScabbard(ctx, tx + 1, ty + 8, tx - 11, ty + 8, { sheathed: true });

      // Tucked airborne meteor-plunge legs bracing behind massive downward hammer
      drawSamuraiLeg(ctx, tx + 1, 26, 20, 30, false, { kneeOffsetX: -3, kneeOffsetY: -2, bootExtend: 1 });
      drawSamuraiLeg(ctx, tx + 6, 26, 42, 30, true, { kneeOffsetX: 3, kneeOffsetY: -2, bootExtend: 2, bootSpark: true });

      drawSamuraiTorso(ctx, tx, ty, { crouched: true });
      drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintBright: true, glintShift: 2 });

      // Both hands driving massive superheated Rail Hammer straight DOWN vertically!
      drawSamuraiArm(ctx, tx + 1, ty + 3, 30, 26, false, AMBER);
      drawRailHammer(ctx, 32, 22, 32, 40, {
        halfThick: 5.8,
        halfSpan: 8.6,
        chargeLevel: 'impact',
        sparkPhase: 0,
      });
      drawSamuraiArm(ctx, tx + 6, ty + 3, 34, 26, true, WHT);

      // Crackling vertical cyan-amber plasma wind-shear arcs hugging the plunging hammer
      drawPixelLine(ctx, 20, 24, 23, 34, CYAN, 1);
      drawPixelLine(ctx, 23, 34, 19, 43, WHT, 1);
      drawPixelLine(ctx, 44, 24, 41, 34, AMBER, 1);
      drawPixelLine(ctx, 41, 34, 45, 43, CYAN, 1);
      return;
    }

    // Frame 1: Terminal-velocity molten meteor plunge with blazing inverted shock cone & cyan lightning!
    px(ctx, 20, 0, 24, 14, MAG);
    px(ctx, 24, 0, 16, 13, ORANGE);
    px(ctx, 28, 0, 8, 12, AMBER);
    px(ctx, 31, 0, 2, 10, WHT);

    const tx = 28;
    const ty = 17;
    const hx = 29;
    const hy = 9;

    drawTrenchcoatTail(ctx, tx, ty, 'updraft');
    drawSpineThruster(ctx, tx - 3, ty + 2, 'flame');
    drawWaistScabbard(ctx, tx + 1, ty + 8, tx - 11, ty + 9, { sheathed: true });

    drawSamuraiLeg(ctx, tx + 1, 27, 20, 31, false, { kneeOffsetX: -3, bootExtend: 1, bootSpark: true });
    drawSamuraiLeg(ctx, tx + 6, 27, 42, 31, true, { kneeOffsetX: 3, bootExtend: 2, bootSpark: true });

    // Blazing downward shock-pressure bow arc ahead of plunging anvil!
    drawSlashArcPixels(ctx, 32, 33, 27, 14, 0.08, Math.PI * 0.92, ORANGE, WHT, CYAN);

    drawSamuraiTorso(ctx, tx, ty, { crouched: true });
    drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintBright: true, glintShift: 2 });

    drawSamuraiArm(ctx, tx + 1, ty + 3, 30, 27, false, WHT);
    drawRailHammer(ctx, 32, 23, 32, 41, {
      halfThick: 6.2,
      halfSpan: 9.2,
      chargeLevel: 'impact',
      sparkPhase: 1,
    });
    drawSamuraiArm(ctx, tx + 6, ty + 3, 34, 27, true, WHT);

    // Forked cyan-gold lightning crackling across plunging hammer face
    drawPixelLine(ctx, 24, 42, 15, 39, CYAN, 1);
    drawPixelLine(ctx, 15, 39, 9, 44, WHT, 1);
    drawPixelLine(ctx, 40, 42, 49, 39, CYAN, 1);
    drawPixelLine(ctx, 49, 39, 55, 44, AMBER, 1);
    drawCrossGlint(ctx, 32, 44, 11, 4, AMBER);
  });
}

// 12. v3.0 HAMMER MORPH SLAM (2 frames): compact lunging leap-slam swinging amber-core rail hammer forward
export function bakeHammerMorphSlamFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;

    if (f === 0) {
      // Frame 0: Compact airborne forward leap-charge with cyan-amber morph speed streaks
      px(ctx, 1, 20, 16, 1, CYAN);
      px(ctx, 3, 24, 18, 2, AMBER);
      px(ctx, 0, 29, 15, 1, CYAN_B);
      px(ctx, 5, 34, 14, 1, AMBER_D);

      const tx = 25;
      const ty = 23;
      const hx = 29;
      const hy = 14;

      drawSpineThruster(ctx, tx - 3, ty + 2, 'flame');
      drawTrenchcoatTail(ctx, tx, ty, 'wideWhip', 3);

      // Compact airborne forward-lunging leap legs
      drawSamuraiLeg(ctx, tx, 33, 17, 42, false, { kneeOffsetX: -2, bootExtend: 1 });
      drawSamuraiLeg(ctx, tx + 7, 32, 37, 39, true, {
        kneeOffsetX: 4,
        kneeOffsetY: -2,
        bootExtend: 2,
        bootSpark: true,
      });

      // Overhead-forward amber-cyan morph smash smear
      drawSlashArcPixels(ctx, 34, 24, 24, 20, -2.25, -0.35, AMBER, WHT, CYAN);

      drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true });
      drawSamuraiHead(ctx, hx, hy, { glintBright: true, glintShift: 2, speedStreak: true });
      drawWaistScabbard(ctx, tx + 1, ty + 8, tx - 10, ty + 14, { sheathed: true });

      drawSamuraiArm(ctx, tx + 3, ty + 2, 31, 22, false, AMBER);
      drawRailHammer(ctx, 25, 25, 45, 13, {
        halfThick: 5.2,
        halfSpan: 7.4,
        chargeLevel: 'charged',
        sparkPhase: 0,
      });
      drawSamuraiArm(ctx, tx + 6, ty + 2, 36, 19, true, CYAN);
      return;
    }

    // Frame 1: Explosive forward leaping smash impact with blazing speed streak
    px(ctx, 0, 27, 17, 1, AMBER);
    px(ctx, 2, 31, 15, 2, CYAN);
    px(ctx, 1, 36, 18, 1, WHT);

    const tx = 21;
    const ty = 27;
    const hx = 26;
    const hy = 18;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'flame');
    drawTrenchcoatTail(ctx, tx, ty, 'wideWhip', 4);

    drawSamuraiLeg(ctx, tx, 36, 11, 46, false, { kneeOffsetX: -2, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 8, 36, 36, 47, true, { kneeOffsetX: 4, bootExtend: 2, bootSpark: true });

    drawSlashArcPixels(ctx, 35, 27, 25, 21, -1.45, 0.58, AMBER, WHT, CYAN);

    drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintBright: true, glintShift: 2, speedStreak: true });
    drawWaistScabbard(ctx, tx, ty + 8, tx - 11, ty + 13, { sheathed: true });

    drawSamuraiArm(ctx, tx + 3, ty + 3, 33, 32, false, AMBER);
    drawRailHammer(ctx, 28, 31, 53, 34, {
      halfThick: 6.0,
      halfSpan: 7.8,
      chargeLevel: 'impact',
      sparkPhase: 1,
    });
    drawSamuraiArm(ctx, tx + 6, ty + 3, 39, 32, true, CYAN);

    px(ctx, 60, 29, 3, 2, CYAN);
    px(ctx, 61, 34, 3, 2, WHT);
    px(ctx, 59, 40, 3, 2, AMBER);
  });
}

// 13. v3.0 HAMMER CHARGE HOLD (2 frames): mobile two-handed overcharged raised rail-hammer stance
export function bakeHammerChargeHoldFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;
    const tx = 29;
    const ty = 26 + f;
    const hx = 31;
    const hy = 17 + f;

    drawSpineThruster(ctx, tx - 3, ty + 2, f === 1 ? 'flame' : 'warm');
    drawTrenchcoatTail(ctx, tx, ty, 'sprint', f === 1 ? 1 : -1);

    // Agile planted mobile charge legs
    drawSamuraiLeg(ctx, tx, 36 + f, 23, 47, false, { kneeOffsetX: -1, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 6, 36 + f, 39, 47, true, {
      kneeOffsetX: 2,
      bootExtend: 2,
      bootSpark: f === 1,
    });

    // Rear arm hoisted high supporting shaft
    drawSamuraiArm(ctx, tx + 2, ty + 1, 31, 20 + f, false, AMBER);

    // Massive overcharged Rail Hammer hoisted overhead-back
    drawRailHammer(ctx, 36, 25 + f, 17, 10 + f, {
      halfThick: 5.6,
      halfSpan: 8.0,
      chargeLevel: f === 1 ? 'impact' : 'charged',
      sparkPhase: f,
    });

    if (f === 0) {
      // Frame 0: Pulsing cyan-amber plasma coil arc encircling hammer head
      drawSlashArcPixels(ctx, 17, 10, 12, 9, -Math.PI * 0.9, -0.1, CYAN, WHT, AMBER);
      px(ctx, 5, 13, 2, 1, CYAN);
      px(ctx, 27, 4, 2, 2, AMBER);
      px(ctx, 14, 1, 2, 1, WHT);
    } else {
      // Frame 1: Peak white-hot overcharge coil arcs crackling onto shoulder + core cross glint
      drawPixelLine(ctx, 11, 5, 18, 2, CYAN, 1);
      drawPixelLine(ctx, 18, 2, 26, 7, WHT, 1);
      drawPixelLine(ctx, 8, 16, 15, 21, AMBER, 1);
      drawPixelLine(ctx, 15, 21, 25, 23, CYAN, 1);
      drawCrossGlint(ctx, 17, 11, 7, 7, AMBER);
      px(ctx, 4, 10, 2, 2, WHT);
      px(ctx, 28, 3, 2, 1, CYAN_B);
    }

    drawSamuraiTorso(ctx, tx, ty, { chestExpand: true });
    drawSamuraiHead(ctx, hx, hy, {
      tiltUp: true,
      glintBright: true,
      glintShift: f === 1 ? 2 : 1,
      speedStreak: f === 1,
    });

    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 10, ty + 16, { sheathed: true });
    drawSamuraiArm(ctx, tx + 5, ty + 1, 34, 23 + f, true, f === 1 ? WHT : AMBER);
  });
}

// 14. v3.0 HAMMER CHARGE RELEASE (2 frames): earth-shattering white-hot magnetic slam impact pose
export function bakeHammerChargeReleaseFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 2;

    if (f === 0) {
      // Frame 0: Cataclysmic white-hot overcharged magnetic slam impact + intense downward energy flare
      const tx = 20;
      const ty = 30;
      const hx = 24;
      const hy = 21;

      drawSpineThruster(ctx, tx - 3, ty + 1, 'flame');
      drawTrenchcoatTail(ctx, tx, ty - 1, 'wideWhip', 4);

      // Colossal amber-magenta-white overcharged slam arc
      drawSlashArcPixels(ctx, 35, 28, 27, 25, -1.7, 0.28, MAG, AMBER);
      drawSlashArcPixels(ctx, 36, 28, 24, 22, -1.62, 0.22, AMBER, WHT, MAG);

      drawSamuraiLeg(ctx, tx, 38, 12, 47, false, { kneeOffsetX: -2, bootExtend: 2 });
      drawSamuraiLeg(ctx, tx + 8, 37, 33, 47, true, { kneeOffsetX: 3, bootExtend: 2, bootSpark: true });

      drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true });
      drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintBright: true, glintShift: 2, speedStreak: true });
      drawWaistScabbard(ctx, tx, ty + 8, tx - 11, ty + 14, { sheathed: true });

      drawSamuraiArm(ctx, tx + 3, ty + 3, 31, 34, false, WHT);
      drawRailHammer(ctx, 29, 34, 52, 37, {
        halfThick: 6.8,
        halfSpan: 8.6,
        chargeLevel: 'impact',
        sparkPhase: 0,
      });
      drawSamuraiArm(ctx, tx + 6, ty + 3, 38, 35, true, WHT);

      // Intense downward white-hot amber-magenta magnetic impact flare
      px(ctx, 36, 44, 28, 4, MAG);
      px(ctx, 39, 45, 25, 3, AMBER);
      px(ctx, 43, 46, 19, 2, WHT);
      drawCrossGlint(ctx, 52, 44, 11, 7, AMBER);
      return;
    }

    // Frame 1: Sustained electromagnetic quake discharge pillar erupting from impact crater
    const tx = 22;
    const ty = 30;
    const hx = 26;
    const hy = 21;

    drawSpineThruster(ctx, tx - 3, ty + 1, 'flame');
    drawTrenchcoatTail(ctx, tx, ty - 1, 'wideWhip', 2);

    // Towering white-core amber-magenta electromagnetic eruption column behind hammer head
    px(ctx, 46, 14, 13, 33, MAG);
    px(ctx, 48, 12, 9, 35, AMBER);
    px(ctx, 51, 10, 3, 37, WHT);
    px(ctx, 43, 21, 19, 2, WHT);
    px(ctx, 44, 30, 17, 2, AMBER);
    drawPixelLine(ctx, 45, 36, 41, 24, WHT, 1);
    drawPixelLine(ctx, 41, 24, 44, 14, MAG, 1);
    drawPixelLine(ctx, 60, 35, 62, 22, AMBER, 1);

    drawSamuraiLeg(ctx, tx, 38, 15, 47, false, { kneeOffsetX: -2, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 7, 37, 34, 47, true, { kneeOffsetX: 3, bootExtend: 2 });

    drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintBright: true, glintShift: 2 });
    drawWaistScabbard(ctx, tx, ty + 8, tx - 11, ty + 14, { sheathed: true });

    drawSamuraiArm(ctx, tx + 3, ty + 3, 32, 36, false, AMBER);
    drawRailHammer(ctx, 30, 36, 52, 39, {
      halfThick: 6.4,
      halfSpan: 8.0,
      chargeLevel: 'impact',
      sparkPhase: 1,
    });
    drawSamuraiArm(ctx, tx + 6, ty + 3, 39, 37, true, WHT);

    px(ctx, 37, 46, 26, 2, AMBER);
    px(ctx, 44, 46, 15, 1, WHT);
    px(ctx, 39, 41, 2, 2, RUST_L);
    px(ctx, 61, 39, 2, 2, WHT);
  });
}
