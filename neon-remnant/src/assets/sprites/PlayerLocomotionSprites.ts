import { bakePlayerSpriteSet, px, type PlayerSpriteSet } from '../PixelUtils';
import {
  W,
  H,
  OUT,
  COAT_D,
  COAT_M,
  COAT_L,
  RIM,
  SASH_M,
  CYAN,
  CYAN_B,
  CYAN_D,
  CYAN_DD,
  AMBER,
  AMBER_D,
  MAG,
  WHT,
  drawPlasmaKatana,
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
// PART 1: SHEATHED KATANA BASE MOVEMENT POSES (Katana ZERO Default Stance)
// Katana tucked cleanly inside hip scabbard (`sheathed: true`), ZERO blade in hand!
// ============================================================================

// 1. IDLE (sheathed, 4 frames): cool low-ready stance, front hand resting lightly on katana hilt;
//    Frame 0 aligns pixel-for-pixel with `sheathe` Frame 3 so sheathe -> idle is 100% seamless!
export function bakeIdleSheathedFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 4;
    const bodyY = f === 2 ? 1 : 0;
    const chestExpand = f === 1;
    const glintShift = [1, 0, -1, 2][f];
    const glintBright = f === 3;
    const coatSway = [0, 1, 0, -1][f];

    const tx = 28;
    const ty = 26 + bodyY;
    const hx = 29;
    const hy = 17 + bodyY;

    const mouthX = tx + 1; // 29 (exact match to sheathe f3!)
    const mouthY = ty + 9; // 35 + bodyY
    const tailX = tx - 11; // 17
    const tailY = ty + 16; // 42 + bodyY

    drawSpineThruster(ctx, tx - 3, ty + 2, 'idle');
    drawTrenchcoatTail(ctx, tx, ty, 'idle', coatSway);

    // Wide low-ready samurai stance grounded firmly at y = 47
    drawSamuraiLeg(ctx, tx + 1, 36 + bodyY, 26, 47, false, { kneeOffsetX: -1, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 6, 36 + bodyY, 36, 47, true, { kneeOffsetX: 2, bootExtend: 2 });

    // Rear hand resting steadily by scabbard mouth
    drawSamuraiArm(ctx, tx + 1, ty + 3, mouthX, mouthY, false);

    drawSamuraiTorso(ctx, tx, ty, { chestExpand });
    drawSamuraiHead(ctx, hx, hy, { glintShift, glintBright });

    // Katana cleanly sheathed inside hip scabbard (exact alignment with sheathe f3!)
    drawWaistScabbard(ctx, mouthX, mouthY, tailX, tailY, {
      sheathed: true,
      standbyPip: f === 3,
    });

    // Front hand resting lightly on the protruding katana hilt (tsuka) ready for instant Iai draw!
    drawSamuraiArm(ctx, tx + 5, ty + 3, mouthX + 4, mouthY - 2, true);
  });
}

// 2. RUN (sheathed, 6 frames): forward-leaning cyber-shinobi sprint, front hand steadying hip scabbard,
//    rear arm trailing back for aerodynamic balance, ZERO dragging plasma blade or sparks!
export function bakeRunSheathedFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 6;
    const bob = [0, 1, -1, 0, 1, -1][f];
    const coatSway = [1, 0, 2, 1, 0, 2][f];

    const tx = 27;
    const ty = 27 + bob;
    const hx = 32;
    const hy = 19 + bob;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'run');
    drawTrenchcoatTail(ctx, tx, ty, 'sprint', coatSway);

    // Rear balance arm swept dynamically behind torso in classic shinobi sprint
    const rearHandX = [17, 18, 15, 17, 19, 16][f];
    const rearHandY = [34, 35, 33, 34, 35, 33][f];
    drawSamuraiArm(ctx, tx + 1, ty + 3, rearHandX, rearHandY + bob, false);

    drawRunLegs(ctx, tx, bob, f);

    drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { glintShift: f % 2 === 0 ? 1 : 0, speedStreak: f === 2 || f === 5 });

    // Sheathed katana tucked sleekly along sprinting hip
    const mouthX = tx + 2;
    const mouthY = ty + 8;
    drawWaistScabbard(ctx, mouthX, mouthY, tx - 11, ty + 13, { sheathed: true });

    // Front hand steadying the scabbard / hilt at hip while sprinting
    const gripShift = f % 3 === 1 ? 1 : 0;
    drawSamuraiArm(ctx, tx + 4, ty + 3, mouthX + 2 + gripShift, mouthY - 1, true);
  });
}

// 3. JUMP UP (sheathed, 1 frame): athletic tucked launch, katana cleanly sheathed at waist
export function bakeJumpUpSheathed(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const tx = 28;
    const ty = 22;
    const hx = 30;
    const hy = 13;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'flame');
    drawTrenchcoatTail(ctx, tx, ty, 'compact');

    drawSamuraiLeg(ctx, tx + 1, 33, 25, 45, false, { kneeOffsetX: -1, bootExtend: 1 });
    drawSamuraiLeg(ctx, tx + 6, 32, 37, 39, true, {
      kneeOffsetX: 4,
      kneeOffsetY: -2,
      bootExtend: 2,
      bootSpark: true,
    });

    // Raised forward balance arm
    drawSamuraiArm(ctx, tx + 6, ty + 2, tx + 12, ty - 2, false);

    drawSamuraiTorso(ctx, tx, ty, { leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { tiltUp: true, glintBright: true });

    const mouthX = tx + 2;
    const mouthY = ty + 9;
    drawWaistScabbard(ctx, mouthX, mouthY, tx - 10, ty + 16, { sheathed: true });
    // Front hand steadying hilt at hip
    drawSamuraiArm(ctx, tx + 4, ty + 3, mouthX + 3, mouthY - 1, true);
  });
}

// 4. JUMP APEX (sheathed, 1 frame): weightless hang-time poise, katana cleanly sheathed
export function bakeJumpApexSheathed(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const tx = 28;
    const ty = 24;
    const hx = 30;
    const hy = 15;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'warm');
    drawTrenchcoatTail(ctx, tx, ty, 'float');

    drawSamuraiLeg(ctx, tx + 1, 34, 24, 42, false, { kneeOffsetX: -2, bootExtend: 1 });
    drawSamuraiLeg(ctx, tx + 6, 33, 39, 41, true, { kneeOffsetX: 3, bootExtend: 2 });

    // Rear arm outstretched for graceful mid-air balance
    drawSamuraiArm(ctx, tx + 1, ty + 3, tx - 5, ty + 4, false);

    drawSamuraiTorso(ctx, tx, ty, {});
    drawSamuraiHead(ctx, hx, hy, { glintShift: 1 });

    const mouthX = tx + 2;
    const mouthY = ty + 9;
    drawWaistScabbard(ctx, mouthX, mouthY, tx - 11, ty + 13, { sheathed: true });
    // Front hand poised lightly on hilt
    drawSamuraiArm(ctx, tx + 5, ty + 3, mouthX + 3, mouthY - 2, true);
  });
}

// 5. DOUBLE JUMP FLIP (sheathed, 4 frames): sleek 360° cyber-shinobi thruster somersault, katana sheathed
export function bakeDoubleJumpFlipSheathedFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 4;

    if (f === 0) {
      // Frame 0: Explosive forward pitch-in tuck (~80° clockwise) + sleek thruster wind ring
      drawSlashArcPixels(ctx, 32, 30, 15, 13, -Math.PI * 0.9, 0.2, CYAN_D, CYAN_B);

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

      // Sheathed katana strapped tight across tucked waist
      drawWaistScabbard(ctx, 32, 32, 21, 27, { sheathed: true });
      drawSamuraiArm(ctx, 32, 29, 34, 33, true);
      return;
    }

    if (f === 1) {
      // Frame 1: Full 180° inverted somersault! Helmet at bottom, tucked boots at top
      drawSlashArcPixels(ctx, 32, 30, 16, 14, -0.1, Math.PI * 1.0, CYAN_D, CYAN_B);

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

      // Sheathed katana spinning tightly across inverted waist
      drawWaistScabbard(ctx, 27, 30, 38, 25, { sheathed: true });
      drawSamuraiArm(ctx, 30, 31, 27, 30, true);
      return;
    }

    if (f === 2) {
      // Frame 2: 270° rising roll — rolling upright on left
      drawSlashArcPixels(ctx, 32, 29, 16, 14, Math.PI * 0.65, Math.PI * 1.78, CYAN_D, CYAN_B);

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

      drawWaistScabbard(ctx, 29, 27, 35, 36, { sheathed: true });
      drawSamuraiArm(ctx, 29, 28, 29, 25, true);
      return;
    }

    // Frame 3: 345° snap-unfold upright — thruster burst + hand locked onto sheathed hilt
    drawSlashArcPixels(ctx, 32, 28, 17, 13, -Math.PI * 0.65, 0.25, CYAN_D, CYAN_B);

    const tx = 28;
    const ty = 24;
    drawSpineThruster(ctx, tx - 3, ty + 2, 'flame');
    drawTrenchcoatTail(ctx, tx, ty, 'wideWhip', 0);

    drawSamuraiLeg(ctx, tx + 1, 34, 25, 43, false, { kneeOffsetX: -1, bootExtend: 1 });
    drawSamuraiLeg(ctx, tx + 6, 33, 39, 41, true, { kneeOffsetX: 3, bootExtend: 2, bootSpark: true });

    drawSamuraiArm(ctx, tx + 1, ty + 3, tx - 4, ty + 4, false);
    drawSamuraiTorso(ctx, tx, ty, { chestExpand: true });
    drawSamuraiHead(ctx, tx + 2, ty - 8, { glintBright: true, speedStreak: true });

    const mouthX = tx + 2;
    const mouthY = ty + 9;
    drawWaistScabbard(ctx, mouthX, mouthY, tx - 10, ty + 14, { sheathed: true });
    drawSamuraiArm(ctx, tx + 5, ty + 3, mouthX + 3, mouthY - 2, true);
  });
}

// 6. FALL (sheathed, 1 frame): billowing updraft coat + braced landing legs + katana sheathed
export function bakeFallSheathed(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const tx = 28;
    const ty = 25;
    const hx = 29;
    const hy = 16;

    drawTrenchcoatTail(ctx, tx, ty, 'updraft');
    drawSpineThruster(ctx, tx - 3, ty + 3, 'off');

    drawSamuraiLeg(ctx, tx + 1, 35, 27, 47, false, { kneeOffsetX: 1, bootExtend: 1 });
    drawSamuraiLeg(ctx, tx + 6, 35, 35, 46, true, { kneeOffsetX: 2, bootExtend: 2 });

    // Rear hand lifted high for air stabilization
    drawSamuraiArm(ctx, tx + 1, ty + 2, tx - 5, ty - 3, false);

    drawSamuraiTorso(ctx, tx, ty, {});
    drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintShift: 1 });

    const mouthX = tx + 2;
    const mouthY = ty + 9;
    drawWaistScabbard(ctx, mouthX, mouthY, tx - 10, ty + 14, { sheathed: true });
    // Front hand steadying katana hilt at hip
    drawSamuraiArm(ctx, tx + 5, ty + 3, mouthX + 3, mouthY - 2, true);
  });
}

// 7. WALL SLIDE (sheathed, 1 frame): both cyber-gloved hands bracing wall, katana sheathed at hip
export function bakeWallSlideSheathed(): PlayerSpriteSet {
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

    // Upper rear hand braced firmly against right wall
    drawSamuraiArm(ctx, tx + 6, ty + 2, 40, ty - 4, false);
    px(ctx, 40, ty - 6, 2, 4, RIM);
    px(ctx, 41, ty - 6, 1, 2, AMBER);

    drawSamuraiTorso(ctx, tx, ty, {});
    drawSamuraiHead(ctx, hx, hy, { glintShift: 1 });

    // Katana cleanly sheathed at waist (NO blade dug into wall)
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 10, ty + 14, { sheathed: true });

    // Front armored hand pressed flat against wall creating friction sparks
    drawSamuraiArm(ctx, tx + 5, ty + 4, 40, ty + 4, true);
    px(ctx, 41, ty + 2, 1, 3, WHT);
    px(ctx, 41, ty + 1, 1, 2, AMBER);
    px(ctx, 40, ty, 1, 1, CYAN);
  });
}

// 8. DASH (sheathed, 1 frame): ultra-low coiled Iai aerodynamic dart, hand locked on sheathed hilt!
export function bakeDashSheathed(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    drawDashChassis(ctx, false);

    // Katana tucked horizontally along low hip ready to flash-draw into dashSlash!
    drawWaistScabbard(ctx, 30, 36, 16, 38, { sheathed: true });
    // Front hand gripped tight on the katana hilt (tsuka)
    drawSamuraiArm(ctx, 33, 33, 35, 35, true);
  });
}

// 9. HURT (sheathed, 1 frame): knockback stagger + magenta glitch visor, katana sheathed at hip
export function bakeHurtSheathed(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const tx = 26;
    const ty = 26;
    const hx = 24;
    const hy = 18;

    drawTrenchcoatTail(ctx, tx, ty, 'wideWhip', 0);
    drawSpineThruster(ctx, tx - 3, ty + 3, 'off');

    drawSamuraiLeg(ctx, tx + 1, 36, 25, 47, false, { kneeOffsetX: -1, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 6, 35, 37, 44, true, { kneeOffsetX: 2, bootExtend: 2 });

    // Rear arm flung backward
    drawSamuraiArm(ctx, tx + 1, ty + 3, tx - 5, ty + 5, false);

    drawSamuraiTorso(ctx, tx, ty, {});
    drawSamuraiHead(ctx, hx, hy, { visorColor: MAG, glintBright: true });
    // Magenta visor glitch sparks popping beside helmet
    px(ctx, hx + 10, hy + 2, 3, 1, MAG);
    px(ctx, hx + 9, hy + 5, 2, 1, WHT);
    px(ctx, hx + 12, hy + 4, 1, 1, MAG);

    // Katana safely sheathed at hip
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 11, ty + 15, { sheathed: true });

    // Front forearm flung up defensively
    drawSamuraiArm(ctx, tx + 5, ty + 3, tx + 11, ty + 5, true, MAG);
  });
}

// ============================================================================
// PART 2: DRAWN KATANA COMBAT MOVEMENT POSES (`*Drawn`)
// Empty scabbard at waist (`sheathed: false`), glowing plasma katana held ready!
// ============================================================================

// 10. IDLE DRAWN (4 frames): poised low-ready combat stance holding glowing cyan-white katana
export function bakeIdleDrawnFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 4;
    const bodyY = f === 2 ? 1 : 0;
    const chestExpand = f === 1;
    const glintShift = [-1, 0, 1, 2][f];
    const glintBright = f === 3;
    const coatSway = [0, 1, 0, -1][f];
    const bladeLift = f === 1 ? -1 : f === 2 ? 1 : 0;

    const tx = 28;
    const ty = 26 + bodyY;
    const hx = 29;
    const hy = 17 + bodyY;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'idle');
    drawTrenchcoatTail(ctx, tx, ty, 'idle', coatSway);

    drawSamuraiLeg(ctx, tx + 1, 36 + bodyY, 26, 47, false, { kneeOffsetX: -1, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 6, 36 + bodyY, 36, 47, true, { kneeOffsetX: 2, bootExtend: 2 });

    // Rear balancing hand near scabbard hip
    drawSamuraiArm(ctx, tx + 1, ty + 3, tx - 1, ty + 8, false);

    drawSamuraiTorso(ctx, tx, ty, { chestExpand });
    drawSamuraiHead(ctx, hx, hy, { glintShift, glintBright });

    // Empty cyber scabbard slung diagonally at waist
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 11, ty + 16, { sheathed: false });

    // Front sword arm holding elongated glowing plasma katana in poised low-ready guard
    const handX = tx + 9;
    const handY = ty + 7 + bladeLift;
    drawPlasmaKatana(ctx, handX + 1, handY, 54, 40 + bladeLift, {
      curve: 0.9,
      thickness: 2,
      tipSparks: f === 3,
      sparkPhase: f,
    });
    drawSamuraiArm(ctx, tx + 5, ty + 3, handX, handY, true);
  });
}

// 11. RUN DRAWN (6 frames): low-center-of-gravity sprint dragging glowing katana behind w/ cyan sparks
export function bakeRunDrawnFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 6;
    const bob = [0, 1, -1, 0, 1, -1][f];
    const coatSway = [1, 0, 2, 1, 0, 2][f];

    const tx = 27;
    const ty = 27 + bob;
    const hx = 32;
    const hy = 19 + bob;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'run');
    drawTrenchcoatTail(ctx, tx, ty, 'sprint', coatSway);

    // Rear balance arm pumping forward-opposite stride
    const leadArmX = [39, 37, 35, 34, 37, 40][f];
    const leadArmY = [31, 32, 30, 31, 32, 30][f];
    drawSamuraiArm(ctx, tx + 6, ty + 3, leadArmX, leadArmY + bob, false);

    drawRunLegs(ctx, tx, bob, f);

    drawSamuraiTorso(ctx, tx, ty, { crouched: true, leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { glintShift: f % 2 === 0 ? 1 : 0, speedStreak: f === 2 || f === 5 });

    // Empty hip scabbard tilted cleanly along sprinting waist
    drawWaistScabbard(ctx, tx + 1, ty + 8, tx - 10, ty + 13, { sheathed: false });

    // Sword arm extended back-down dragging elongated plasma katana behind!
    const gripX = tx - 3 + (f % 3 === 1 ? 1 : 0);
    const gripY = ty + 7;
    const tipX = 4 + (f % 2);
    const tipY = 40 + bob + (f % 3 === 2 ? -1 : 0);
    drawPlasmaKatana(ctx, gripX - 1, gripY + 1, tipX, tipY, {
      curve: -0.9,
      thickness: 2,
      tipSparks: true,
      sparkPhase: f,
    });
    drawSamuraiArm(ctx, tx + 3, ty + 3, gripX, gripY, true);

    // Delicate cyan-white electric sprint sparks trailing behind dragging katana tip
    px(ctx, Math.max(1, tipX - 3), tipY - 1 + (f % 2), 2, 1, CYAN);
    if (f % 2 === 0) {
      px(ctx, Math.max(0, tipX - 1), tipY + 2, 1, 1, WHT);
    } else {
      px(ctx, Math.max(1, tipX + 2), tipY + 2, 1, 1, CYAN_D);
    }
  });
}

// 12. JUMP UP DRAWN (1 frame): athletic tucked launch + glowing thruster jet + poised katana
export function bakeJumpUpDrawn(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const tx = 28;
    const ty = 22;
    const hx = 30;
    const hy = 13;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'flame');
    drawTrenchcoatTail(ctx, tx, ty, 'compact');
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 9, ty + 17, { sheathed: false });

    drawSamuraiLeg(ctx, tx + 1, 33, 25, 45, false, { kneeOffsetX: -1, bootExtend: 1 });
    drawSamuraiLeg(ctx, tx + 6, 32, 37, 39, true, {
      kneeOffsetX: 4,
      kneeOffsetY: -2,
      bootExtend: 2,
      bootSpark: true,
    });

    drawSamuraiArm(ctx, tx + 6, ty + 2, tx + 11, ty - 2, false);

    drawSamuraiTorso(ctx, tx, ty, { leanForward: true });
    drawSamuraiHead(ctx, hx, hy, { tiltUp: true, glintBright: true });

    const gx = tx + 5;
    const gy = ty + 7;
    drawPlasmaKatana(ctx, gx, gy, 13, 18, { curve: -1.1, thickness: 2, tipSparks: true });
    drawSamuraiArm(ctx, tx + 4, ty + 3, gx, gy, true);
  });
}

// 13. JUMP APEX DRAWN (1 frame): weightless hang-time poise + horizontally poised katana
export function bakeJumpApexDrawn(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const tx = 28;
    const ty = 24;
    const hx = 30;
    const hy = 15;

    drawSpineThruster(ctx, tx - 3, ty + 2, 'warm');
    drawTrenchcoatTail(ctx, tx, ty, 'float');
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 11, ty + 13, { sheathed: false });

    drawSamuraiLeg(ctx, tx + 1, 34, 24, 42, false, { kneeOffsetX: -2, bootExtend: 1 });
    drawSamuraiLeg(ctx, tx + 6, 33, 39, 41, true, { kneeOffsetX: 3, bootExtend: 2 });

    drawSamuraiArm(ctx, tx + 1, ty + 3, tx - 4, ty + 4, false);

    drawSamuraiTorso(ctx, tx, ty, {});
    drawSamuraiHead(ctx, hx, hy, { glintShift: 1 });

    const gx = tx + 8;
    const gy = ty + 5;
    drawPlasmaKatana(ctx, gx + 1, gy, 53, 22, { curve: 1.0, thickness: 2 });
    drawSamuraiArm(ctx, tx + 5, ty + 3, gx, gy, true);
  });
}

// 14. DOUBLE JUMP FLIP DRAWN (4 frames): full stylish mid-air front-flip / tucked plasma katana spin!
export function bakeDoubleJumpFlipDrawnFrame(frame: number): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const f = frame % 4;

    if (f === 0) {
      drawSlashArcPixels(ctx, 32, 30, 17, 15, -Math.PI * 0.92, 0.25, CYAN, WHT, CYAN_D);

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

      drawPlasmaKatana(ctx, 36, 32, 50, 41, { curve: 1.5, thickness: 2, tipSparks: true, sparkPhase: 0 });
      drawSamuraiArm(ctx, 32, 29, 36, 32, true);
      return;
    }

    if (f === 1) {
      drawSlashArcPixels(ctx, 32, 30, 18, 15, -0.1, Math.PI * 1.05, CYAN, WHT, MAG);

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

      drawPlasmaKatana(ctx, 27, 33, 12, 26, { curve: 1.6, thickness: 2, tipSparks: true, sparkPhase: 1 });
      drawSamuraiArm(ctx, 30, 31, 27, 33, true);
      return;
    }

    if (f === 2) {
      drawSlashArcPixels(ctx, 32, 29, 17, 16, Math.PI * 0.65, Math.PI * 1.82, CYAN, WHT, CYAN_B);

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

      drawPlasmaKatana(ctx, 28, 24, 24, 8, { curve: 1.4, thickness: 2, tipSparks: true, sparkPhase: 2 });
      drawSamuraiArm(ctx, 29, 28, 28, 24, true);
      return;
    }

    drawSlashArcPixels(ctx, 32, 28, 19, 15, -Math.PI * 0.68, 0.32, CYAN, WHT, CYAN_D);

    const tx = 28;
    const ty = 24;
    drawSpineThruster(ctx, tx - 3, ty + 2, 'flame');
    drawTrenchcoatTail(ctx, tx, ty, 'wideWhip', 0);

    drawSamuraiLeg(ctx, tx + 1, 34, 25, 43, false, { kneeOffsetX: -1, bootExtend: 1 });
    drawSamuraiLeg(ctx, tx + 6, 33, 39, 41, true, { kneeOffsetX: 3, bootExtend: 2, bootSpark: true });

    drawSamuraiTorso(ctx, tx, ty, { chestExpand: true });
    drawSamuraiHead(ctx, tx + 2, ty - 8, { glintBright: true, speedStreak: true });

    const gx = tx + 8;
    const gy = ty + 1;
    drawPlasmaKatana(ctx, gx, gy, 54, 15, { curve: 1.2, thickness: 2, tipSparks: true, sparkPhase: 3 });
    drawSamuraiArm(ctx, tx + 5, ty + 3, gx, gy, true);
  });
}

// 15. FALL DRAWN (1 frame): updraft coat + downward braced legs + raised ready katana
export function bakeFallDrawn(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const tx = 28;
    const ty = 25;
    const hx = 29;
    const hy = 16;

    drawTrenchcoatTail(ctx, tx, ty, 'updraft');
    drawSpineThruster(ctx, tx - 3, ty + 3, 'off');
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 10, ty + 13, { sheathed: false });

    drawSamuraiLeg(ctx, tx + 1, 35, 27, 47, false, { kneeOffsetX: 1, bootExtend: 1 });
    drawSamuraiLeg(ctx, tx + 6, 35, 35, 46, true, { kneeOffsetX: 2, bootExtend: 2 });

    drawSamuraiArm(ctx, tx + 1, ty + 2, tx - 4, ty - 3, false);

    drawSamuraiTorso(ctx, tx, ty, {});
    drawSamuraiHead(ctx, hx, hy, { tiltDown: true, glintShift: 1 });

    const gx = tx + 8;
    const gy = ty + 2;
    drawPlasmaKatana(ctx, gx, gy, 51, 12, { curve: 1.0, thickness: 2 });
    drawSamuraiArm(ctx, tx + 5, ty + 3, gx, gy, true);
  });
}

// 16. WALL SLIDE DRAWN (1 frame): bracing right wall + plasma katana gouging sparks down the wall!
export function bakeWallSlideDrawn(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const tx = 28;
    const ty = 26;
    const hx = 29;
    const hy = 18;

    drawTrenchcoatTail(ctx, tx, ty, 'updraft');
    drawSpineThruster(ctx, tx - 3, ty + 2, 'warm');
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 10, ty + 14, { sheathed: false });

    drawSamuraiLeg(ctx, tx + 1, 36, 26, 47, false, { kneeOffsetX: -1, bootExtend: 1 });
    drawSamuraiLeg(ctx, tx + 6, 35, 39, 41, true, {
      kneeOffsetX: 3,
      kneeOffsetY: -3,
      bootExtend: 1,
      bootSpark: true,
    });

    drawSamuraiArm(ctx, tx + 6, ty + 2, 40, ty - 4, false);
    px(ctx, 40, ty - 6, 2, 4, RIM);
    px(ctx, 41, ty - 6, 1, 2, AMBER);

    drawSamuraiTorso(ctx, tx, ty, {});
    drawSamuraiHead(ctx, hx, hy, { glintShift: 1 });

    // Plasma katana driven diagonally DOWN-RIGHT straight INTO the wall
    const gx = tx + 6;
    const gy = ty + 5;
    drawPlasmaKatana(ctx, gx, gy, 44, 37, { curve: 0.2, thickness: 2 });
    drawSamuraiArm(ctx, tx + 4, ty + 4, gx, gy, true);

    px(ctx, 41, 34, 2, 3, WHT);
    px(ctx, 41, 32, 2, 2, AMBER);
    px(ctx, 40, 30, 1, 2, CYAN);
    px(ctx, 42, 30, 1, 1, WHT);
    px(ctx, 39, 32, 1, 1, AMBER);
  });
}

// 17. DASH DRAWN (1 frame): ultra-low crouched aerodynamic cyan-white dart with drawn katana!
export function bakeDashDrawn(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    drawDashChassis(ctx, false);

    // Coiled horizontal plasma katana gleaming forward ready to explode into dashSlash!
    drawPlasmaKatana(ctx, 37, 35, 59, 34, {
      curve: 0.4,
      thickness: 2,
      tipSparks: true,
      sparkPhase: 1,
    });
    drawSamuraiArm(ctx, 33, 33, 36, 35, true);
  });
}

// 18. HURT DRAWN (1 frame): knockback stagger + magenta glitch visor holding flickering katana
export function bakeHurtDrawn(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    const tx = 26;
    const ty = 26;
    const hx = 24;
    const hy = 18;

    drawTrenchcoatTail(ctx, tx, ty, 'wideWhip', 0);
    drawSpineThruster(ctx, tx - 3, ty + 3, 'off');
    drawWaistScabbard(ctx, tx + 1, ty + 9, tx - 11, ty + 15, { sheathed: false });

    drawSamuraiLeg(ctx, tx + 1, 36, 25, 47, false, { kneeOffsetX: -1, bootExtend: 2 });
    drawSamuraiLeg(ctx, tx + 6, 35, 37, 44, true, { kneeOffsetX: 2, bootExtend: 2 });

    drawSamuraiArm(ctx, tx + 1, ty + 3, tx - 5, ty + 5, false);

    drawSamuraiTorso(ctx, tx, ty, {});
    drawSamuraiHead(ctx, hx, hy, { visorColor: MAG, glintBright: true });
    px(ctx, hx + 10, hy + 2, 3, 1, MAG);
    px(ctx, hx + 9, hy + 5, 2, 1, WHT);
    px(ctx, hx + 12, hy + 4, 1, 1, MAG);

    const gx = 37;
    const gy = 30;
    drawPlasmaKatana(ctx, gx, gy, 51, 39, { bladeColor: CYAN_D, curve: 0.7, thickness: 2 });
    drawSamuraiArm(ctx, tx + 5, ty + 3, gx, gy, true);
  });
}

// ============================================================================
// PART 5: DEAD POSE
// ============================================================================

export function bakeDead(): PlayerSpriteSet {
  return bakePlayerSpriteSet(W, H, (ctx) => {
    // Collapsed cyber-samurai resting flat on ground (y = 38..47) + dropped flickering katana
    px(ctx, 13, 39, 34, 9, OUT);
    px(ctx, 14, 41, 8, 5, COAT_M);
    px(ctx, 14, 41, 5, 1, COAT_L);
    px(ctx, 15, 45, 4, 1, CYAN_D);
    px(ctx, 21, 40, 16, 6, COAT_D);
    px(ctx, 22, 40, 14, 3, COAT_M);
    px(ctx, 24, 40, 9, 1, COAT_L);
    px(ctx, 21, 45, 12, 1, CYAN_D);
    px(ctx, 27, 42, 3, 3, SASH_M);
    px(ctx, 28, 43, 2, 1, AMBER_D);
    px(ctx, 34, 40, 4, 4, CYAN_DD);
    px(ctx, 35, 41, 2, 2, CYAN_D);
    px(ctx, 38, 40, 8, 6, COAT_M);
    px(ctx, 39, 40, 6, 2, COAT_L);
    px(ctx, 40, 40, 4, 1, RIM);
    px(ctx, 42, 43, 4, 2, CYAN_D);

    drawPlasmaKatana(ctx, 49, 45, 61, 46, {
      hiltLen: 3.5,
      curve: 0,
      dim: true,
      thickness: 1,
    });
  });
}
