import { PLAYER_POSE_FRAME_COUNTS } from '../core/Config';
import type { PlayerPoseKey } from '../types/game';
import type { PlayerSpriteSet } from './PixelUtils';
import {
  bakeIdleSheathedFrame,
  bakeRunSheathedFrame,
  bakeJumpUpSheathed,
  bakeJumpApexSheathed,
  bakeDoubleJumpFlipSheathedFrame,
  bakeFallSheathed,
  bakeWallSlideSheathed,
  bakeDashSheathed,
  bakeHurtSheathed,
  bakeIdleDrawnFrame,
  bakeRunDrawnFrame,
  bakeJumpUpDrawn,
  bakeJumpApexDrawn,
  bakeDoubleJumpFlipDrawnFrame,
  bakeFallDrawn,
  bakeWallSlideDrawn,
  bakeDashDrawn,
  bakeHurtDrawn,
  bakeDead,
} from './sprites/PlayerLocomotionSprites';
import {
  bakeBlade1Windup,
  bakeBlade1ActiveFrame,
  bakeBlade1Recover,
  bakeBlade2Windup,
  bakeBlade2ActiveFrame,
  bakeBlade2Recover,
  bakeBlade3Windup,
  bakeBlade3ActiveFrame,
  bakeBlade3Recover,
  bakeBlade4Windup,
  bakeBlade4ActiveFrame,
  bakeBlade4Recover,
  bakeBlade5Windup,
  bakeBlade5ActiveFrame,
  bakeBlade5ChiburiFrame,
  bakeAirSlashFrame,
  bakeDashSlashFrame,
  bakeDashSlashUpFrame,
  bakeDashSlashDownFrame,
  bakeDashSlashDiagUpFrame,
  bakeDashSlashDiagDownFrame,
  bakeBladeUpSlashFrame,
  bakeBladeDownSlashFrame,
  bakeAirSlashAltFrame,
  bakeBladeUpSlashAltFrame,
  bakeBladeDownSlashAltFrame,
  bakeBladeMorphSlashFrame,
  bakeBladeChargeHoldFrame,
  bakeBladeChargeRunFrame,
  bakeBladeChargeAirFrame,
  bakeBladeChargeCleaveFrame,
  bakeBladeChargeReleaseFrame,
  bakeBladeChargeUpReleaseFrame,
  bakeBladeChargeDownReleaseFrame,
  bakeSheatheFrame,
} from './sprites/PlayerKatanaAttackSprites';
import {
  bakeHammerIdleFrame,
  bakeHammerRunFrame,
  bakeHammerJump,
  bakeHammerFall,
  bakeHammerWallSlide,
  bakeHammerDash,
  bakeHammerDoubleJumpFlipFrame,
  bakeHammerHurt,
  bakeHammerWindup,
  bakeHammerActive,
  bakeHammerRecoverFrame,
  bakeHammer2Windup,
  bakeHammer2ActiveFrame,
  bakeHammer2RecoverFrame,
  bakeHammerAirSpinFrame,
  bakeHammerAirDiveFrame,
  bakeHammerMorphSlamFrame,
  bakeHammerChargeHoldFrame,
  bakeHammerChargeReleaseFrame,
} from './sprites/PlayerHammerSprites';

/**
 * Bakes all 73 v8.0 `PlayerPoseKey` pose frame lists at 64x48 (bottom-center aligned),
 * matching canonical frame counts in `PLAYER_POSE_FRAME_COUNTS` with zero-GC flash & tinted silhouettes.
 * Every single pose has dedicated, distinct pixel art frames (ZERO placeholder aliases!).
 */
export function bakeAllPlayerPoses(): Record<PlayerPoseKey, PlayerSpriteSet[]> {
  const poses: Record<PlayerPoseKey, PlayerSpriteSet[]> = {
    // Default Katana Sheathed Locomotion (9 poses)
    idle: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.idle }, (_, i) =>
      bakeIdleSheathedFrame(i),
    ),
    run: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.run }, (_, i) =>
      bakeRunSheathedFrame(i),
    ),
    jumpUp: [bakeJumpUpSheathed()],
    jumpApex: [bakeJumpApexSheathed()],
    doubleJumpFlip: Array.from(
      { length: PLAYER_POSE_FRAME_COUNTS.doubleJumpFlip },
      (_, i) => bakeDoubleJumpFlipSheathedFrame(i),
    ),
    fall: [bakeFallSheathed()],
    wallSlide: [bakeWallSlideSheathed()],
    dash: [bakeDashSheathed()],
    hurt: [bakeHurtSheathed()],

    // Drawn Plasma Katana Combat Locomotion (9 poses)
    idleDrawn: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.idleDrawn }, (_, i) =>
      bakeIdleDrawnFrame(i),
    ),
    runDrawn: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.runDrawn }, (_, i) =>
      bakeRunDrawnFrame(i),
    ),
    jumpUpDrawn: [bakeJumpUpDrawn()],
    jumpApexDrawn: [bakeJumpApexDrawn()],
    doubleJumpFlipDrawn: Array.from(
      { length: PLAYER_POSE_FRAME_COUNTS.doubleJumpFlipDrawn },
      (_, i) => bakeDoubleJumpFlipDrawnFrame(i),
    ),
    fallDrawn: [bakeFallDrawn()],
    wallSlideDrawn: [bakeWallSlideDrawn()],
    dashDrawn: [bakeDashDrawn()],
    hurtDrawn: [bakeHurtDrawn()],

    // Neon Blade 5-Hit Combo, 8-Way Dash-Slash, Free Charge, 180° Cleave, Alt, Morph & Sheathe (35 poses)
    blade1Windup: [bakeBlade1Windup()],
    blade1Active: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.blade1Active }, (_, i) =>
      bakeBlade1ActiveFrame(i),
    ),
    blade1Recover: [bakeBlade1Recover()],
    blade2Windup: [bakeBlade2Windup()],
    blade2Active: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.blade2Active }, (_, i) =>
      bakeBlade2ActiveFrame(i),
    ),
    blade2Recover: [bakeBlade2Recover()],
    blade3Windup: [bakeBlade3Windup()],
    blade3Active: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.blade3Active }, (_, i) =>
      bakeBlade3ActiveFrame(i),
    ),
    blade3Recover: [bakeBlade3Recover()],
    blade4Windup: [bakeBlade4Windup()],
    blade4Active: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.blade4Active }, (_, i) =>
      bakeBlade4ActiveFrame(i),
    ),
    blade4Recover: [bakeBlade4Recover()],
    blade5Windup: [bakeBlade5Windup()],
    blade5Active: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.blade5Active }, (_, i) =>
      bakeBlade5ActiveFrame(i),
    ),
    blade5Chiburi: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.blade5Chiburi }, (_, i) =>
      bakeBlade5ChiburiFrame(i),
    ),
    airSlash: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.airSlash }, (_, i) =>
      bakeAirSlashFrame(i),
    ),
    airSlashAlt: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.airSlashAlt }, (_, i) =>
      bakeAirSlashAltFrame(i),
    ),
    dashSlash: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.dashSlash }, (_, i) =>
      bakeDashSlashFrame(i),
    ),
    dashSlashUp: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.dashSlashUp }, (_, i) =>
      bakeDashSlashUpFrame(i),
    ),
    dashSlashDown: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.dashSlashDown }, (_, i) =>
      bakeDashSlashDownFrame(i),
    ),
    dashSlashDiagUp: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.dashSlashDiagUp }, (_, i) =>
      bakeDashSlashDiagUpFrame(i),
    ),
    dashSlashDiagDown: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.dashSlashDiagDown }, (_, i) =>
      bakeDashSlashDiagDownFrame(i),
    ),
    bladeUpSlash: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.bladeUpSlash }, (_, i) =>
      bakeBladeUpSlashFrame(i),
    ),
    bladeUpSlashAlt: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.bladeUpSlashAlt }, (_, i) =>
      bakeBladeUpSlashAltFrame(i),
    ),
    bladeDownSlash: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.bladeDownSlash }, (_, i) =>
      bakeBladeDownSlashFrame(i),
    ),
    bladeDownSlashAlt: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.bladeDownSlashAlt }, (_, i) =>
      bakeBladeDownSlashAltFrame(i),
    ),
    bladeMorphSlash: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.bladeMorphSlash }, (_, i) =>
      bakeBladeMorphSlashFrame(i),
    ),
    bladeChargeHold: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.bladeChargeHold }, (_, i) =>
      bakeBladeChargeHoldFrame(i),
    ),
    bladeChargeRun: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.bladeChargeRun }, (_, i) =>
      bakeBladeChargeRunFrame(i),
    ),
    bladeChargeAir: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.bladeChargeAir }, (_, i) =>
      bakeBladeChargeAirFrame(i),
    ),
    bladeChargeCleave: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.bladeChargeCleave }, (_, i) =>
      bakeBladeChargeCleaveFrame(i),
    ),
    bladeChargeRelease: Array.from(
      { length: PLAYER_POSE_FRAME_COUNTS.bladeChargeRelease },
      (_, i) => bakeBladeChargeReleaseFrame(i),
    ),
    bladeChargeUpRelease: Array.from(
      { length: PLAYER_POSE_FRAME_COUNTS.bladeChargeUpRelease },
      (_, i) => bakeBladeChargeUpReleaseFrame(i),
    ),
    bladeChargeDownRelease: Array.from(
      { length: PLAYER_POSE_FRAME_COUNTS.bladeChargeDownRelease },
      (_, i) => bakeBladeChargeDownReleaseFrame(i),
    ),
    sheathe: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.sheathe }, (_, i) =>
      bakeSheatheFrame(i),
    ),

    // Complete Rail Hammer 64x48 Suite, 2-Hit Combo, Air 360° Spin Slam, Morph & Charge (19 poses, ZERO katana in hand!)
    hammerIdle: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.hammerIdle }, (_, i) =>
      bakeHammerIdleFrame(i),
    ),
    hammerRun: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.hammerRun }, (_, i) =>
      bakeHammerRunFrame(i),
    ),
    hammerJump: [bakeHammerJump()],
    hammerFall: [bakeHammerFall()],
    hammerWallSlide: [bakeHammerWallSlide()],
    hammerDash: [bakeHammerDash()],
    hammerDoubleJumpFlip: Array.from(
      { length: PLAYER_POSE_FRAME_COUNTS.hammerDoubleJumpFlip },
      (_, i) => bakeHammerDoubleJumpFlipFrame(i),
    ),
    hammerHurt: [bakeHammerHurt()],
    hammerWindup: [bakeHammerWindup()],
    hammerActive: [bakeHammerActive()],
    hammerRecover: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.hammerRecover }, (_, i) =>
      bakeHammerRecoverFrame(i),
    ),
    hammer2Windup: [bakeHammer2Windup()],
    hammer2Active: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.hammer2Active }, (_, i) =>
      bakeHammer2ActiveFrame(i),
    ),
    hammer2Recover: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.hammer2Recover }, (_, i) =>
      bakeHammer2RecoverFrame(i),
    ),
    hammerAirSpin: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.hammerAirSpin }, (_, i) =>
      bakeHammerAirSpinFrame(i),
    ),
    hammerAirDive: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.hammerAirDive }, (_, i) =>
      bakeHammerAirDiveFrame(i),
    ),
    hammerMorphSlam: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.hammerMorphSlam }, (_, i) =>
      bakeHammerMorphSlamFrame(i),
    ),
    hammerChargeHold: Array.from({ length: PLAYER_POSE_FRAME_COUNTS.hammerChargeHold }, (_, i) =>
      bakeHammerChargeHoldFrame(i),
    ),
    hammerChargeRelease: Array.from(
      { length: PLAYER_POSE_FRAME_COUNTS.hammerChargeRelease },
      (_, i) => bakeHammerChargeReleaseFrame(i),
    ),

    // Defeated Pose (1 pose)
    dead: [bakeDead()],
  };
  return poses;
}
