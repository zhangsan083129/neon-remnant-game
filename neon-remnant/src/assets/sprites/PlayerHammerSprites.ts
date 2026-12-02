import { bakePlayerSpriteSet, px, type PlayerSpriteSet } from '../PixelUtils';
import {
  W,
  H,
  OUT,
  COAT_D,
  COAT_M,
  RIM,
  CYAN,
  CYAN_D,
  AMBER,
  AMBER_D,
  MAG,
  WHT,
  drawRailHammer,
  drawSlashArcPixels,
  drawSamuraiHead,
  drawPauldron,
  drawSpineThruster,
  drawWaistScabbard,
  drawTrenchcoatTail,
  drawSamuraiTorso,
  drawSamuraiLeg,
  drawRunLegs,
  drawSamuraiArm,
  drawDashChassis,
} from './PlayerAnatomyPrimitives';

// ============================================================================
// PART 4: COMPLETE RAIL HAMMER 64x48 SPRITE SUITE (11 INDEPENDENT POSES)
// ZERO katana in hand — katana always tucked cleanly inside waist scabbard (`sheathed: true`)!
// ============================================================================

// 1. HAMMER IDLE (4 frames): massive Rail Hammer resting squarely over back shoulder + breathing bob & amber coil pulse
export function bakeHammerIdleFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 4;
    const bodyY = f === 2 ? 1 : 0;
    const chestExpand = f === 1;
    const glintShift = [-1, 0, 1, 2][f];
    const glintBright = f === 3;
    const coatSway = [0, 1, 0, -1][f];
    const hammerBob = f === 1 ? -1 : f === 2 ? 1 : 0;

    const tx = 28;
    const ty = 26 + bodyY;
    const hx = 29;
    const hy = 17 + bodyY;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'idle');
    drawTrenchcoatTail(ctx, tx, ty, 'idle', coatSway);

    // Wide planted heavy-weapon stance
    drawSamuraiLeg(ctx, tx + 1, 36 + bodyY, 25, 47, false, { kneeOffsetX: -1, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 6, 36 + bodyY, 37, 47, true, { kneeOffsetX: 2, bootExtend: 2 });

    // Rear stabilizing hand reaching forward to lower shaft grip
    drawSamuraiArm(ctx, tx + 2, ty + 3, 39, 32 + bodyY + hammerBob, false, AMBER);

    drawSamuraiTorso(ctx, tx, ty, { chestExpand });
    drawSamuraiHead(ctx, hx, hy, { glintShift, glintBright });

    // Katana cleanly tucked inside hip scabbard
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 10, ty + 16, { sheathed: true });

    // Chunky scrap-iron Rail Hammer resting squarely over back shoulder with pulsing amber core!
    drawRailHammer(ctx, 41, 34 + bodyY + hammerBob, 17, 15 + bodyY + hammerBob, {
      halfThick: 4.8,
      halfSpan: 7.0,
      chargeLevel: f === 1 || f === 3 ? 'pulse' : 'idle',
    });
    if (f === 3) {
      px(ctx, 13, 8 + bodyY, 1, 1, AMBER);
      px(ctx, 21, 9 + bodyY, 1, 1, WHT);
    }

    // Front armored arm gripping steel shaft right across chest/shoulder
    drawSamuraiArm(ctx, tx + 5, ty + 3, 34, 29 + bodyY + hammerBob, true, AMBER);
  });
}

// 2. HAMMER RUN (6 frames): two-handed heavy grip hauling the massive Rail Hammer forward-low!
export function bakeHammerRunFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 6;
    const bob = [0, 1, -1, 0, 1, -1][f];
    const coatSway = [1, 0, 2, 1, 0, 2][f];
    const haulSwing = [1, 0, -1, 1, 0, -1][f];

    const tx = 27;
    const ty = 27 + bob;
    const hx = 31;
    const hy = 19 + bob;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'run');
    drawTrenchcoatTail(ctx, tx, ty, 'sprint', coatSway);

    drawRunLegs(ctx, tx, bob, f);

    drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { glintShift: f % 2 === 0 ? 1 : 0, speedStreak: f === 2 || f === 5 });

    // Katana cleanly tucked inside hip scabbard
    drawWaistScabbard(ctx, tx + 1, ty + 8, tx - 10, ty + 13, { sheathed: true });

    // Rear arm gripping lower shaft behind front grip
    drawSamuraiArm(ctx, tx + 2, ty + 3, 27 + haulSwing, 34 + bob, false, AMBER);

    // Massive Rail Hammer hauled forward-low by two hands!
    drawRailHammer(ctx, 15 + haulSwing, 33 + bob, 50 + haulSwing, 36 + bob, {
      halfThick: 4.8,
      halfSpan: 6.8,
      chargeLevel: f === 2 || f === 5 ? 'pulse' : 'idle',
    });

    // Front heavy arm locked solidly over forward shaft grip
    drawSamuraiArm(ctx, tx + 5, ty + 3, 37 + haulSwing, 35 + bob, true, AMBER);
  });
}

// 3. HAMMER JUMP (1 frame): weighty ascending leap carrying Rail Hammer diagonally over shoulder
export function bakeHammerJump(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const tx = 28;
    const ty = 22;
    const hx = 30;
    const hy = 13;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'flame');
    drawTrenchcoatTail(ctx, tx, ty, 'compact');

    drawSamuraiLeg(ctx, tx + 1, 33, 25, 45, false, { kneeOffsetX: -1, bootExtend: 1 });
    drawSamuraiLeg(ctx, tx + 6, 32, 37, 40, true, {
      kneeOffsetX: 4,
      kneeOffsetY: -2,
      bootExtend: 2,
      bootSpark: true,
    });

    drawSamuraiArm(ctx, tx + 6, ty + 2, 39, 31, false, AMBER);

    drawSamuraiTorso(ctx, tx, ty, { leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { tiltUp: true, glintBright: true });

    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 9, ty + 17, { sheathed: true });

    // Massive Rail Hammer hoisted securely across shoulder during jump ascent
    drawRailHammer(ctx, 41, 34, 17, 13, {
      halfThick: 4.8,
      halfSpan: 7.0,
      chargeLevel: 'pulse',
    });

    drawSamuraiArm(ctx, tx + 5, ty + 3, 33, 27, true, AMBER);
  });
}

// 4. HAMMER FALL (1 frame): weighty airborne descent holding massive Rail Hammer angled forward-down
export function bakeHammerFall(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const tx = 28;
    const ty = 25;
    const hx = 29;
    const hy = 16;

    drawTrenchcoatTail(ctx, tx, ty, 'updraft');
    drawSpineThruster(ctx, tx - 3, ty + 3, 'off');

    drawSamuraiLeg(ctx, tx + 1, 35, 26, 47, false, { kneeOffsetX: 1, bootExtend: 1 });
    drawSamuraiLeg(ctx, tx + 6, 35, 36, 46, true, { kneeOffsetX: 2, bootExtend: 2 });

    drawSamuraiTorso(ctx, tx, ty, {});
    drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintShift: 1 });

    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 10, ty + 14, { sheathed: true });

    drawSamuraiArm(ctx, tx + 2, ty + 3, 27, 30, false, AMBER);

    // Gravity pulling the massive Rail Hammer head downward-front
    drawRailHammer(ctx, 19, 27, 49, 37, {
      halfThick: 4.8,
      halfSpan: 7.0,
      chargeLevel: 'idle',
    });

    drawSamuraiArm(ctx, tx + 5, ty + 3, 37, 33, true, AMBER);
  });
}

// 5. HAMMER WALL SLIDE (1 frame): upper hand bracing right wall, heavy Rail Hammer slung safely on back-left
export function bakeHammerWallSlide(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const tx = 28;
    const ty = 26;
    const hx = 29;
    const hy = 18;

    drawTrenchcoatTail(ctx, tx, ty, 'updraft');
    drawSpineThruster(ctx, tx - 3, ty + 2, 'warm');

    drawSamuraiLeg(ctx, tx + 1, 36, 26, 47, false, { kneeOffsetX: -1, bootExtend: 1 });
    drawSamuraiLeg(ctx, tx + 6, 35, 39, 41, true, {
      kneeOffsetX: 3,
      kneeOffsetY: -3,
      bootExtend: 1,
      bootSpark: true,
    });

    // Upper hand pressed firmly against right wall with sparks
    drawSamuraiArm(ctx, tx + 6, ty + 2, 40, ty - 4, false);
    px(ctx, 40, ty - 6, 2, 4, RIM);
    px(ctx, 41, ty - 6, 1, 2, AMBER);

    drawSamuraiTorso(ctx, tx, ty, {});
    drawSamuraiHead(ctx, hx, hy, { glintShift: 1 });

    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 10, ty + 14, { sheathed: true });

    // Heavy Rail Hammer counterbalanced down-left away from wall face
    drawRailHammer(ctx, 36, 29, 14, 38, {
      halfThick: 4.5,
      halfSpan: 6.5,
      chargeLevel: 'idle',
    });

    drawSamuraiArm(ctx, tx + 4, ty + 4, 29, 32, true, AMBER);
  });
}

// 6. HAMMER DASH (1 frame): ultra-low aerodynamic heavy dash ramming the charged Rail Hammer straight ahead!
export function bakeHammerDash(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    drawDashChassis(ctx, true);

    drawWaistScabbard(ctx, 27, 37, 14, 39, { sheathed: true });

    // Blazing charged Rail Hammer thrust forward horizontally like a kinetic battering ram!
    drawRailHammer(ctx, 18, 35, 53, 35, {
      halfThick: 5.0,
      halfSpan: 6.8,
      chargeLevel: 'charged',
      sparkPhase: 1,
    });
    drawSamuraiArm(ctx, 33, 33, 40, 35, true, AMBER);
  });
}

// 7. HAMMER DOUBLE JUMP FLIP (4 frames): full 360° heavy spinning flip swinging amber Rail Hammer ring!
export function bakeHammerDoubleJumpFlipFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 4;

    if (f === 0) {
      drawSlashArcPixels(ctx, 32, 30, 17, 15, -Math.PI * 0.92, 0.25, AMBER, WHT, AMBER_D);

      px(ctx, 14, 18, 12, 8, OUT);
      px(ctx, 15, 19, 10, 6, COAT_D);
      px(ctx, 16, 19, 8, 3, COAT_M);
      px(ctx, 15, 24, 6, 1, CYAN);

      px(ctx, 24, 24, 12, 10, OUT);
      px(ctx, 25, 25, 10, 8, COAT_D);
      px(ctx, 27, 25, 7, 4, COAT_M);
      px(ctx, 28, 25, 5, 2, RIM);
      px(ctx, 31, 27, 3, 2, CYAN);

      drawSamuraiLeg(ctx, 26, 31, 22, 37, false, { kneeOffsetX: -3, bootExtend: 1 });
      drawSamuraiLeg(ctx, 29, 32, 27, 39, true, { kneeOffsetX: -2, bootExtend: 2 });
      drawSamuraiHead(ctx, 34, 24, { tiltDown: true, glintBright: true, speedStreak: true });
      drawWaistScabbard(ctx, 29, 32, 19, 27, { sheathed: true });

      drawRailHammer(ctx, 28, 29, 49, 39, { halfThick: 4.2, halfSpan: 6.0, chargeLevel: 'pulse' });
      drawSamuraiArm(ctx, 32, 29, 37, 33, true, AMBER);
      return;
    }

    if (f === 1) {
      drawSlashArcPixels(ctx, 32, 30, 18, 15, -0.1, Math.PI * 1.05, AMBER, WHT, AMBER_D);

      px(ctx, 37, 22, 11, 9, OUT);
      px(ctx, 38, 23, 9, 7, COAT_D);
      px(ctx, 39, 23, 7, 3, COAT_M);
      px(ctx, 40, 29, 6, 1, CYAN);

      drawSamuraiLeg(ctx, 33, 25, 26, 19, false, { kneeOffsetX: 3, bootExtend: 1 });
      drawSamuraiLeg(ctx, 31, 26, 29, 18, true, { kneeOffsetX: 4, bootExtend: 2, bootSpark: true });

      px(ctx, 26, 26, 11, 10, OUT);
      px(ctx, 27, 27, 9, 8, COAT_D);
      px(ctx, 28, 28, 7, 5, COAT_M);
      px(ctx, 28, 32, 7, 2, CYAN_D);
      px(ctx, 29, 33, 5, 1, CYAN);
      drawPauldron(ctx, 31, 30, true);

      drawSamuraiHead(ctx, 27, 34, { inverted: true, glintBright: true });
      drawWaistScabbard(ctx, 30, 29, 40, 24, { sheathed: true });

      drawRailHammer(ctx, 35, 32, 15, 27, { halfThick: 4.2, halfSpan: 6.0, chargeLevel: 'pulse' });
      drawSamuraiArm(ctx, 30, 31, 26, 30, true, AMBER);
      return;
    }

    if (f === 2) {
      drawSlashArcPixels(ctx, 32, 29, 17, 16, Math.PI * 0.65, Math.PI * 1.82, AMBER, WHT, AMBER_D);

      px(ctx, 35, 32, 12, 8, OUT);
      px(ctx, 36, 33, 10, 6, COAT_D);
      px(ctx, 37, 33, 8, 3, COAT_M);
      px(ctx, 38, 38, 6, 1, CYAN);

      drawSamuraiLeg(ctx, 33, 30, 40, 36, false, { kneeOffsetX: 2, bootExtend: 1 });
      drawSamuraiLeg(ctx, 32, 31, 39, 39, true, { kneeOffsetX: 3, bootExtend: 2 });

      px(ctx, 26, 25, 11, 10, OUT);
      px(ctx, 27, 26, 9, 8, COAT_D);
      px(ctx, 28, 26, 7, 5, COAT_M);
      px(ctx, 28, 26, 5, 1, RIM);
      px(ctx, 27, 27, 3, 2, CYAN);

      drawSamuraiHead(ctx, 22, 22, { tiltUp: true, glintBright: true });
      drawWaistScabbard(ctx, 30, 29, 36, 38, { sheathed: true });

      drawRailHammer(ctx, 31, 31, 24, 10, { halfThick: 4.2, halfSpan: 6.0, chargeLevel: 'pulse' });
      drawSamuraiArm(ctx, 29, 28, 28, 22, true, AMBER);
      return;
    }

    drawSlashArcPixels(ctx, 32, 28, 19, 15, -Math.PI * 0.68, 0.32, AMBER, WHT, AMBER_D);

    const tx = 28;
    const ty = 24;
    drawSpineThruster(ctx, tx - 3, ty + 2, 'flame');
    drawTrenchcoatTail(ctx, tx, ty, 'wideWhip', 0);

    drawSamuraiLeg(ctx, tx + 1, 34, 25, 43, false, { kneeOffsetX: -1, bootExtend: 1 });
    drawSamuraiLeg(ctx, tx + 6, 33, 39, 41, true, { kneeOffsetX: 3, bootExtend: 2, bootSpark: true });

    drawSamuraiTorso(ctx, tx, ty, { chestExpand: true });
    drawSamuraiHead(ctx, tx + 2, ty - 8, { glintBright: true, speedStreak: true });
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 10, ty + 14, { sheathed: true });

    drawRailHammer(ctx, 31, 29, 51, 16, { halfThick: 4.4, halfSpan: 6.2, chargeLevel: 'pulse' });
    drawSamuraiArm(ctx, tx + 5, ty + 3, 39, 24, true, AMBER);
  });
}

// 8. HAMMER HURT (1 frame): knockback stagger with magenta glitch visor gripping Rail Hammer defensively
export function bakeHammerHurt(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const tx = 26;
    const ty = 26;
    const hx = 24;
    const hy = 18;

    drawTrenchcoatTail(ctx, tx, ty, 'wideWhip', 0);
    drawSpineThruster(ctx, tx - 3, ty + 3, 'off');

    drawSamuraiLeg(ctx, tx + 1, 36, 25, 47, false, { kneeOffsetX: -1, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 6, 35, 37, 44, true, { kneeOffsetX: 2, bootExtend: 2 });

    drawSamuraiArm(ctx, tx + 2, ty + 3, 29, 34, false, MAG);

    drawSamuraiTorso(ctx, tx, ty, {});
    drawSamuraiHead(ctx, hx, hy, { visorColor: MAG, glintBright: true });
    px(ctx, hx + 10, hy + 2, 3, 1, MAG);
    px(ctx, hx + 9, hy + 5, 2, 1, WHT);
    px(ctx, hx + 12, hy + 4, 1, 1, MAG);

    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 11, ty + 15, { sheathed: true });

    drawRailHammer(ctx, 22, 32, 47, 39, {
      halfThick: 4.5,
      halfSpan: 6.5,
      chargeLevel: 'cooling',
    });

    drawSamuraiArm(ctx, tx + 5, ty + 3, 36, 35, true, MAG);
  });
}

export * from './PlayerHammerAttackSprites';
