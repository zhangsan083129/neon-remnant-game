import { PALETTE } from '../core/Config';
import { bakeEnemySpriteSet, px, type EnemySpriteSet } from './PixelUtils';

const OUT = PALETTE.BLACK;
const SD = PALETTE.STEEL_DARK;
const SM = PALETTE.STEEL_MID;
const SL = PALETTE.STEEL_LIGHT;
const RIM = '#6E88B5';
const RD = PALETTE.RUST_DARK;
const RM = PALETTE.RUST_BROWN;
const RL = PALETTE.RUST_LIGHT;
const RUST_RIM = '#9A7D83';
const MAG = PALETTE.NEON_MAGENTA;
const MAG_D = PALETTE.NEON_MAGENTA_DIM;
const CYN = PALETTE.NEON_CYAN;
const CYN_D = PALETTE.NEON_CYAN_DIM;
const AMB = PALETTE.NEON_AMBER;
const AMB_D = PALETTE.NEON_AMBER_DIM;
const ACID = PALETTE.ACID_GREEN;
const ACID_D = PALETTE.ACID_GREEN_DIM;
const HAZ_D = '#222B24';
const HAZ_M = '#384A39';
const HAZ_L = '#556E52';
const VIO_D = '#1A122B';
const VIO_M = '#2E1E4D';
const VIO_L = '#523482';
const VIO_RIM = '#8D66CC';
const CRIM = '#FF1E56';
const CRIM_D = '#8C1030';
const GOLD_RIM = '#FFE37A';
const GOLD = PALETTE.SPIRE_GOLD;
const GOLD_D = '#B5831B';
const PURP = PALETTE.REFINERY_PURPLE;
const PURP_D = '#4D228A';
const PURP_L = '#C892FF';
const REF_D = PALETTE.REFINERY_DARK;
const REF_S = PALETTE.REFINERY_SLATE;
const TIT_L = PALETTE.SPIRE_TITANIUM;
const TIT_M = PALETTE.SPIRE_TITANIUM_MID;
const TIT_D = PALETTE.SPIRE_TITANIUM_DARK;
const FLAME_H = '#FFE36E';
const FLAME_M = '#FF7B00';
const FLAME_D = '#D92B04';
const EMER_L = '#A8FFDB';
const EMER_M = '#00E896';
const EMER_D = '#007D52';
const WHT = PALETTE.WHITE;

export interface BakedEnemySprites {
  stalkerWalk: EnemySpriteSet[];
  stalkerTelegraph: EnemySpriteSet;
  stalkerLunge: EnemySpriteSet;

  droneHover: EnemySpriteSet[];
  droneCharge: EnemySpriteSet;

  riotMarch: EnemySpriteSet[];
  riotTelegraph: EnemySpriteSet;
  riotBash: EnemySpriteSet;
  riotStunned: EnemySpriteSet;

  acidBomberWalk: EnemySpriteSet[];
  acidBomberTelegraph: EnemySpriteSet;
  acidBomberThrow: EnemySpriteSet;

  rollerPatrol: EnemySpriteSet[];
  rollerCharge: EnemySpriteSet;
  rollerRoll: EnemySpriteSet[];
  rollerStunned: EnemySpriteSet;

  assassinIdle: EnemySpriteSet[];
  assassinTelegraph: EnemySpriteSet;
  assassinSlash: EnemySpriteSet;
  assassinBlink: EnemySpriteSet;

  pylonHover: EnemySpriteSet[];
  pylonPulse: EnemySpriteSet;

  bossP1Idle: EnemySpriteSet[];
  bossP1Telegraph: EnemySpriteSet;
  bossP1Attack: EnemySpriteSet;

  bossP2Idle: EnemySpriteSet[];
  bossP2Telegraph: EnemySpriteSet;
  bossP2Attack: EnemySpriteSet;

  // v5.0 Six New Biome Enemies
  sporeWalk: EnemySpriteSet[];
  sporeSwell: EnemySpriteSet;
  sporeLaunched: EnemySpriteSet;

  purifierWalk: EnemySpriteSet[];
  purifierTelegraph: EnemySpriteSet;
  purifierFlame: EnemySpriteSet[];

  turretIdle: EnemySpriteSet[];
  turretCharge: EnemySpriteSet;
  turretFire: EnemySpriteSet;

  roninIdle: EnemySpriteSet[];
  roninParry: EnemySpriteSet;
  roninSlash: EnemySpriteSet;
  roninStunned: EnemySpriteSet;

  weaverHover: EnemySpriteSet[];
  weaverCast: EnemySpriteSet;

  medibotHover: EnemySpriteSet[];
  medibotHeal: EnemySpriteSet;

  // v5.0 Two New 64x64 Act Bosses
  chimeraP1Idle: EnemySpriteSet[];
  chimeraP1Telegraph: EnemySpriteSet;
  chimeraP1Attack: EnemySpriteSet;
  chimeraP2Idle: EnemySpriteSet[];
  chimeraP2Telegraph: EnemySpriteSet;
  chimeraP2Attack: EnemySpriteSet;

  seraphP1Idle: EnemySpriteSet[];
  seraphP1Telegraph: EnemySpriteSet;
  seraphP1Attack: EnemySpriteSet;
  seraphP1Parry: EnemySpriteSet;
  seraphP2Idle: EnemySpriteSet[];
  seraphP2Telegraph: EnemySpriteSet;
  seraphP2Attack: EnemySpriteSet;
}

/**
 * Scrap Stalker (32x32): hunched rusted cyber-scavenger with glowing magenta optic & plasma claws.
 * mode: 0..2 = walk cycle, 3 = telegraph crouch, 4 = lunge strike.
 */
function bakeScrapStalker(mode: number): EnemySpriteSet {
  return bakeEnemySpriteSet(32, 32, (ctx) => {
    const telegraph = mode === 3;
    const lunging = mode === 4;
    const bob = mode === 1 ? -1 : telegraph ? 3 : 0;
    const shiftX = lunging ? 3 : telegraph ? -2 : 0;
    const legStride = mode === 0 ? 0 : mode === 1 ? 2 : mode === 2 ? -2 : telegraph ? -1 : 4;

    // Reverse-jointed scavenger legs anchored cleanly at y = 31
    // Back leg
    px(ctx, 6 - legStride, 21, 5, 11, OUT);
    px(ctx, 7 - legStride, 22, 3, 9, SD);
    px(ctx, 8 - legStride, 22, 1, 5, SM);
    px(ctx, 6 - legStride, 29, 5, 2, SM);
    px(ctx, 7 - legStride, 29, 3, 1, SL);
    // Front leg
    px(ctx, 16 + legStride, 21, 5, 11, OUT);
    px(ctx, 17 + legStride, 22, 3, 9, RM);
    px(ctx, 19 + legStride, 22, 1, 6, RL);
    px(ctx, 17 + legStride, 29, 5, 2, SL);
    px(ctx, 18 + legStride, 29, 3, 1, RIM);

    // Hunched rusted scrap torso & spine armor
    const bx = 6 + shiftX;
    const by = (lunging ? 12 : 10) + bob;
    px(ctx, bx - 1, by - 1, 16, 13, OUT);
    px(ctx, bx, by, 14, 11, RD);
    px(ctx, bx + 1, by + 1, 12, 8, RM);
    px(ctx, bx + 2, by + 1, 9, 3, RL);
    px(ctx, bx + 3, by + 1, 6, 1, RUST_RIM); // top rim highlight

    // Exposed cyber-rib hydraulics & glowing power conduit
    px(ctx, bx + 3, by + 5, 8, 3, SD);
    px(ctx, bx + 4, by + 5, 6, 1, SM);
    px(ctx, bx + 5, by + 6, 5, 1, telegraph || lunging ? MAG : AMB);
    if (telegraph) {
      px(ctx, bx + 6, by + 6, 2, 1, WHT);
    }

    // Jagged dorsal scrap spikes (bristling higher during telegraph!)
    const spikeLift = telegraph ? 1 : 0;
    px(ctx, bx, by - 3 - spikeLift, 4, 4 + spikeLift, OUT);
    px(ctx, bx + 1, by - 2 - spikeLift, 2, 2 + spikeLift, RL);
    px(ctx, bx + 1, by - 2 - spikeLift, 1, 1, RUST_RIM);
    px(ctx, bx + 5, by - 2 - spikeLift, 4, 3 + spikeLift, OUT);
    px(ctx, bx + 6, by - 1 - spikeLift, 2, 1 + spikeLift, telegraph ? MAG : RM);

    // Forward-jutting cyber skull & high-contrast glowing magenta cyclops optic
    const hx = bx + 10;
    const hy = by + 1;
    px(ctx, hx - 1, hy - 1, 9, 9, OUT);
    px(ctx, hx, hy, 7, 7, SD);
    px(ctx, hx + 1, hy, 5, 3, SM);
    px(ctx, hx + 2, hy, 4, 1, RIM);
    // Glowing cyclops optic
    if (telegraph) {
      px(ctx, hx + 3, hy + 1, 5, 5, MAG);
      px(ctx, hx + 4, hy + 2, 3, 3, WHT);
      px(ctx, hx + 7, hy + 3, 2, 1, MAG);
    } else {
      px(ctx, hx + 4, hy + 2, 4, 3, MAG);
      px(ctx, hx + 5, hy + 3, 2, 1, WHT);
    }
    // Serrated metallic jaw
    px(ctx, hx + 2, hy + 6, 5, 2, SL);
    px(ctx, hx + 3, hy + 7, 1, 1, OUT);
    px(ctx, hx + 5, hy + 7, 1, 1, OUT);

    // Articulated wicked claws
    if (lunging) {
      // Extended slashing plasma-edged claws reaching x=31
      px(ctx, hx + 3, hy + 3, 10, 3, OUT);
      px(ctx, hx + 4, hy + 4, 8, 2, RIM);
      px(ctx, hx + 5, hy + 6, 8, 2, MAG);
      px(ctx, hx + 8, hy + 5, 5, 1, WHT);
      px(ctx, hx + 3, hy + 8, 8, 2, SL);
      px(ctx, hx + 7, hy + 8, 4, 1, MAG);
    } else if (telegraph) {
      // Claws coiled back near chest ready to pounce
      px(ctx, bx + 8, by + 7, 7, 5, OUT);
      px(ctx, bx + 9, by + 8, 5, 3, SL);
      px(ctx, bx + 12, by + 8, 2, 3, MAG);
      px(ctx, bx + 13, by + 9, 1, 1, WHT);
    } else {
      const clawY = by + 8 + (mode === 2 ? 1 : 0);
      px(ctx, bx + 10, clawY, 7, 5, OUT);
      px(ctx, bx + 11, clawY + 1, 5, 2, SL);
      px(ctx, bx + 12, clawY + 1, 3, 1, RIM);
      px(ctx, bx + 15, clawY + 2, 3, 2, MAG);
      px(ctx, bx + 12, clawY + 4, 5, 2, SL);
    }
  });
}

/**
 * Sniper Drone (32x32, centered around y=16): hovering armored recon drone with rail sniper.
 * mode: 0..1 = hover rotor spin, 2 = charging lock-on aperture.
 */
function bakeSniperDrone(mode: number): EnemySpriteSet {
  return bakeEnemySpriteSet(32, 32, (ctx) => {
    const charging = mode === 2;

    // Upper plasma rotor housing
    px(ctx, 8, 5, 12, 5, OUT);
    px(ctx, 9, 6, 10, 3, SM);
    px(ctx, 10, 6, 8, 1, RIM);
    // Spinning neon cyan rotor blades
    if (mode % 2 === 0) {
      px(ctx, 3, 6, 22, 1, CYN);
      px(ctx, 8, 5, 12, 1, WHT);
    } else {
      px(ctx, 6, 6, 16, 1, WHT);
      px(ctx, 4, 7, 20, 1, CYN_D);
    }

    // Main beveled armored diamond hull
    px(ctx, 5, 10, 20, 12, OUT);
    px(ctx, 6, 11, 18, 10, SD);
    px(ctx, 7, 11, 16, 9, SM);
    px(ctx, 8, 11, 13, 3, SL);
    px(ctx, 9, 11, 10, 1, RIM); // crisp specular top highlight

    // Side charge capacitor vents (flare hot magenta when charging!)
    px(ctx, 8, 15, 6, 4, OUT);
    px(ctx, 9, 16, 4, 2, charging ? MAG : CYN_D);
    if (charging) {
      px(ctx, 10, 16, 2, 2, WHT);
    }

    // Rear stabilizer tail fin & warning thruster LED
    px(ctx, 1, 12, 5, 8, OUT);
    px(ctx, 2, 13, 4, 6, SM);
    px(ctx, 2, 13, 3, 2, SL);
    px(ctx, 2, 15, 2, 2, charging ? MAG : AMB);
    if (charging) {
      px(ctx, 1, 15, 1, 2, WHT);
    }

    // Precision under-slung sniper rail barrel pointing right
    px(ctx, 15, 20, 15, 4, OUT);
    px(ctx, 16, 21, 13, 2, SL);
    px(ctx, 18, 21, 7, 1, RIM);
    // Cooling fin notches
    px(ctx, 19, 20, 1, 1, SM);
    px(ctx, 22, 20, 1, 1, SM);
    // Glowing muzzle tip
    px(ctx, 27, 21, 3, 2, charging ? WHT : MAG);
    if (charging) {
      px(ctx, 29, 20, 2, 4, MAG);
      px(ctx, 30, 21, 1, 2, WHT);
    }

    // Central crimson/magenta targeting aperture eye
    const lx = 17;
    const ly = 13;
    px(ctx, lx - 1, ly - 1, 8, 7, OUT);
    px(ctx, lx, ly, 6, 5, MAG_D);
    px(ctx, lx + 1, ly + 1, 5, 3, MAG);
    if (charging) {
      px(ctx, lx + 1, ly, 5, 5, MAG);
      px(ctx, lx + 2, ly + 1, 4, 3, WHT);
      px(ctx, lx + 6, ly + 2, 3, 1, WHT);
    } else {
      px(ctx, lx + 3, ly + 2, 2, 1, WHT);
    }

    // Bottom twin cyan hover exhaust jets
    const jetH = mode === 1 ? 5 : 3;
    px(ctx, 8, 22, 4, jetH, CYN);
    px(ctx, 9, 22, 2, Math.max(1, jetH - 1), WHT);
  });
}

/**
 * Riot Enforcer (32x32): heavy armored mech-trooper (energy riot shield rendered dynamically).
 * mode: 0..1 = heavy march, 2 = telegraph brace, 3 = bash strike, 4 = shield-broken stunned.
 */
function bakeRiotEnforcer(mode: number): EnemySpriteSet {
  return bakeEnemySpriteSet(32, 32, (ctx) => {
    const telegraph = mode === 2;
    const bashing = mode === 3;
    const stunned = mode === 4;
    const step = mode === 1 ? 1 : 0;
    const lean = bashing ? 2 : telegraph ? -1 : stunned ? -2 : 0;
    const crouch = stunned ? 3 : telegraph ? 1 : 0;

    // Heavy armored hydraulic legs (feet anchored at y = 31)
    px(ctx, 6 - step, 22, 8, 10, OUT);
    px(ctx, 7 - step, 23, 6, 8, SD);
    px(ctx, 8 - step, 23, 2, 5, SM);
    px(ctx, 7 - step, 28, 7, 3, SM);
    px(ctx, 8 - step, 28, 5, 1, SL);

    px(ctx, 16 + step, 22, 8, 10, OUT);
    px(ctx, 17 + step, 23, 6, 8, SM);
    px(ctx, 19 + step, 23, 3, 5, SL);
    px(ctx, 17 + step, 28, 7, 3, SL);
    px(ctx, 18 + step, 28, 5, 1, RIM);

    // Massive armored torso & beveled riot chestplate
    const tx = 6 + lean;
    const ty = 10 + crouch;
    px(ctx, tx - 1, ty - 1, 19, 14, OUT);
    px(ctx, tx, ty, 17, 12, SD);
    px(ctx, tx + 1, ty + 1, 15, 10, SM);
    // Heavy sloped chest armor & crisp top rim highlight
    px(ctx, tx + 3, ty + 2, 11, 6, SL);
    px(ctx, tx + 4, ty + 2, 9, 1, RIM);
    // Exposed chest seam spark when shield is stunned/broken
    if (stunned) {
      px(ctx, tx + 7, ty + 4, 3, 2, CYN);
      px(ctx, tx + 8, ty + 4, 1, 1, WHT);
    } else {
      px(ctx, tx + 7, ty + 4, 3, 2, SD);
      px(ctx, tx + 8, ty + 4, 1, 2, telegraph ? MAG : AMB);
    }
    // Weathered wasteland rust hip plate & rivets
    px(ctx, tx + 1, ty + 8, 15, 3, RM);
    px(ctx, tx + 2, ty + 9, 2, 1, RL);
    px(ctx, tx + 13, ty + 9, 2, 1, RL);

    // Heavy armored shoulder pauldron with amber hazard stripe
    px(ctx, tx - 2, ty - 1, 8, 8, OUT);
    px(ctx, tx - 1, ty, 6, 6, SL);
    px(ctx, tx - 1, ty, 5, 1, RIM);
    px(ctx, tx, ty + 2, 4, 2, telegraph || bashing ? MAG : AMB);
    px(ctx, tx + 1, ty + 2, 1, 2, SD);

    // Armored riot dome helmet
    const hx = 10 + lean;
    const hy = 2 + crouch;
    px(ctx, hx - 1, hy - 1, 12, 10, OUT);
    px(ctx, hx, hy, 10, 8, SD);
    px(ctx, hx + 1, hy, 8, 7, SM);
    px(ctx, hx + 1, hy, 8, 3, SL);
    px(ctx, hx + 2, hy, 6, 1, RIM);
    // Recessed glowing T-visor slit
    const visor = stunned ? PALETTE.TEXT_DIM : bashing || telegraph ? MAG : AMB;
    px(ctx, hx + 3, hy + 3, 7, 2, OUT);
    px(ctx, hx + 4, hy + 3, 6, 2, visor);
    if (!stunned) {
      px(ctx, hx + 7, hy + 3, 2, 1, WHT);
      if (telegraph || bashing) {
        px(ctx, hx + 5, hy + 3, 2, 2, WHT);
      }
    }

    // Front shield-emitter forearm / shock baton gauntlet
    const ax = tx + (bashing ? 15 : telegraph ? 11 : 13);
    const ay = ty + (stunned ? 6 : bashing ? 2 : 3);
    px(ctx, ax, ay, 7, 6, OUT);
    px(ctx, ax + 1, ay + 1, 5, 4, SL);
    px(ctx, ax + 1, ay + 1, 4, 1, RIM);
    px(ctx, ax + 5, ay + 1, 2, 4, stunned ? PALETTE.TEXT_DIM : telegraph ? WHT : CYN);
    if (bashing) {
      px(ctx, ax + 6, ay, 2, 6, CYN);
      px(ctx, ax + 7, ay + 1, 1, 4, WHT);
    }
  });
}

/**
 * Boss V-09 裁决者 (64x64): menacing relay war-mech.
 * phase 1: cyan (#00F0FF) & amber (#FFAE00) conduits.
 * phase 2: overdrive magenta (#FF2A85) & exposed overheated fissures.
 * mode: 0..1 = hover idle, 2 = telegraph charge windup, 3 = active strike posture.
 */
function bakeBossV09(phase: 1 | 2, mode: number): EnemySpriteSet {
  return bakeEnemySpriteSet(64, 64, (ctx) => {
    const PRIMARY = phase === 2 ? MAG : CYN;
    const PRIMARY_D = phase === 2 ? MAG_D : CYN_D;
    const ACCENT = phase === 2 ? MAG : AMB;
    const ACCENT_D = phase === 2 ? MAG_D : AMB_D;

    const bob = mode === 1 ? 1 : 0;
    const telegraph = mode === 2;
    const atk = mode === 3;
    const wingFlare = phase === 2 || telegraph ? 2 : 0;

    // --- 1. DORSAL RELAY WINGS / COOLING FINS ---
    px(ctx, 4 - wingFlare, 7 + bob, 14 + wingFlare, 22, OUT);
    px(ctx, 5 - wingFlare, 8 + bob, 12 + wingFlare, 20, RD);
    px(ctx, 6 - wingFlare, 9 + bob, 9 + wingFlare, 17, SM);
    px(ctx, 6 - wingFlare, 9 + bob, 8 + wingFlare, 2, RIM);
    px(ctx, 7 - wingFlare, 12 + bob, 3, 13, PRIMARY);
    px(ctx, 8 - wingFlare, 13 + bob, 1, 10, telegraph || phase === 2 ? WHT : PRIMARY);

    px(ctx, 46, 7 + bob, 14 + wingFlare, 22, OUT);
    px(ctx, 47, 8 + bob, 12 + wingFlare, 20, RD);
    px(ctx, 49, 9 + bob, 9 + wingFlare, 17, SM);
    px(ctx, 49, 9 + bob, 8 + wingFlare, 2, RIM);
    px(ctx, 54 + wingFlare, 12 + bob, 3, 13, PRIMARY);
    px(ctx, 55 + wingFlare, 13 + bob, 1, 10, telegraph || phase === 2 ? WHT : PRIMARY);

    // --- 2. LOWER THRUSTER SKIRT & HOVER JETS (anchored cleanly at y=63) ---
    px(ctx, 16, 44 + bob, 32, 12, OUT);
    px(ctx, 17, 45 + bob, 30, 10, SD);
    px(ctx, 20, 46 + bob, 24, 7, SM);
    px(ctx, 23, 47 + bob, 18, 4, SL);
    px(ctx, 24, 47 + bob, 16, 1, RIM);
    // Twin thruster plumes
    const jetLen = mode === 1 || telegraph ? 7 : 5;
    px(ctx, 19, 56, 8, jetLen, PRIMARY);
    px(ctx, 21, 56, 4, Math.max(2, jetLen - 2), WHT);
    px(ctx, 37, 56, 8, jetLen, PRIMARY);
    px(ctx, 39, 56, 4, Math.max(2, jetLen - 2), WHT);
    px(ctx, 29, 56, 6, Math.max(2, jetLen - 1), ACCENT);

    // --- 3. MASSIVE ARMORED CHASSIS & RUSTED BREASTPLATE ---
    px(ctx, 13, 16 + bob, 38, 30, OUT);
    px(ctx, 14, 17 + bob, 36, 28, SD);
    px(ctx, 16, 18 + bob, 32, 24, SM);
    // Heavy beveled chest plates with crisp rim highlights
    px(ctx, 17, 19 + bob, 11, 14, SL);
    px(ctx, 17, 19 + bob, 11, 2, RIM);
    px(ctx, 36, 19 + bob, 11, 14, SL);
    px(ctx, 36, 19 + bob, 11, 2, RIM);
    // Rivet accents
    px(ctx, 18, 29 + bob, 2, 2, SD);
    px(ctx, 44, 29 + bob, 2, 2, SD);
    // Wasteland rust armor skirts
    px(ctx, 15, 34 + bob, 34, 8, RM);
    px(ctx, 18, 35 + bob, 28, 3, RL);
    px(ctx, 20, 35 + bob, 24, 1, RUST_RIM);

    // Phase 2 overheated cracked armor fissures
    if (phase === 2) {
      px(ctx, 18, 22 + bob, 6, 2, PRIMARY);
      px(ctx, 19, 22 + bob, 3, 1, WHT);
      px(ctx, 40, 22 + bob, 6, 2, PRIMARY);
      px(ctx, 42, 22 + bob, 3, 1, WHT);
      px(ctx, 19, 37 + bob, 8, 2, PRIMARY);
      px(ctx, 37, 37 + bob, 8, 2, PRIMARY);
    }

    // --- 4. CENTRAL RELAY REACTOR CORE ---
    const cx = 32;
    const cy = 29 + bob;
    px(ctx, cx - 8, cy - 8, 16, 16, OUT);
    px(ctx, cx - 7, cy - 7, 14, 14, PRIMARY_D);
    px(ctx, cx - 5, cy - 5, 10, 10, PRIMARY);
    px(ctx, cx - 4, cy - 4, 8, 8, telegraph ? WHT : atk || phase === 2 ? ACCENT : PRIMARY);
    px(ctx, cx - 3, cy - 3, 6, 6, telegraph || atk || phase === 2 ? WHT : ACCENT);
    px(ctx, cx - 2, cy - 2, 4, 4, WHT);
    // Outer core metallic clamps
    px(ctx, cx - 8, cy - 8, 3, 3, RIM);
    px(ctx, cx + 5, cy - 8, 3, 3, RIM);
    px(ctx, cx - 8, cy + 5, 3, 3, SL);
    px(ctx, cx + 5, cy + 5, 3, 3, SL);

    // --- 5. SHOULDER LASER PYLONS ---
    const pylonGlow = telegraph ? WHT : ACCENT;
    // Left shoulder cannon
    px(ctx, 8, 13 + bob, 12, 13, OUT);
    px(ctx, 9, 14 + bob, 10, 11, SM);
    px(ctx, 10, 15 + bob, 8, 4, SL);
    px(ctx, 10, 15 + bob, 8, 1, RIM);
    px(ctx, 10, 20 + bob, 8, 3, ACCENT_D);
    px(ctx, 11, 21 + bob, 6, 2, pylonGlow);
    // Right shoulder cannon
    px(ctx, 44, 13 + bob, 12, 13, OUT);
    px(ctx, 45, 14 + bob, 10, 11, SM);
    px(ctx, 46, 15 + bob, 8, 4, SL);
    px(ctx, 46, 15 + bob, 8, 1, RIM);
    px(ctx, 46, 20 + bob, 8, 3, ACCENT_D);
    px(ctx, 47, 21 + bob, 6, 2, pylonGlow);

    // --- 6. CROWNED SENSOR HEAD & V-09 VISOR ---
    px(ctx, 22, 4 + bob, 20, 14, OUT);
    px(ctx, 23, 5 + bob, 18, 12, SD);
    px(ctx, 25, 5 + bob, 14, 5, SL);
    px(ctx, 26, 5 + bob, 12, 1, RIM);
    // V-shaped metallic crown crest
    px(ctx, 21, 2 + bob, 5, 5, OUT);
    px(ctx, 22, 2 + bob, 3, 4, RL);
    px(ctx, 38, 2 + bob, 5, 5, OUT);
    px(ctx, 39, 2 + bob, 3, 4, RL);
    px(ctx, 29, 3 + bob, 6, 3, telegraph ? WHT : ACCENT);
    // Blazing V-09 visor eyes
    px(ctx, 25, 10 + bob, 14, 4, PRIMARY_D);
    px(ctx, 26, 11 + bob, 12, 2, PRIMARY);
    px(ctx, 28, 11 + bob, telegraph ? 8 : 6, 2, WHT);

    // --- 7. ARTICULATED WAR ARMS / ENERGY BLADES ---
    const armShiftX = atk ? 4 : telegraph ? -2 : 0;
    const armShiftY = telegraph ? -3 : 0;

    // Back arm (left)
    px(ctx, 4, 27 + bob + armShiftY, 10, 14, OUT);
    px(ctx, 5, 28 + bob + armShiftY, 8, 12, SM);
    px(ctx, 6, 28 + bob + armShiftY, 6, 2, RIM);
    px(ctx, 6, 36 + bob + armShiftY, 6, 4, SL);
    px(ctx, 5, 40 + bob + armShiftY, 5, 6, PRIMARY);
    px(ctx, 6, 41 + bob + armShiftY, 2, 4, WHT);

    // Forward weapon arm (right: pulls back on telegraph, swings wide with huge plasma blade on attack!)
    const rx = Math.min(54, 50 + armShiftX);
    const ry = 26 + bob + armShiftY;
    px(ctx, rx, ry, 10, 15, OUT);
    px(ctx, rx + 1, ry + 1, 8, 13, SL);
    px(ctx, rx + 2, ry + 1, 6, 2, RIM);
    px(ctx, rx + 2, ry + 4, 6, 4, telegraph ? WHT : ACCENT);
    // Forearm energy blade edge (elongated in attack / Phase 2)
    const bladeLen = atk ? (phase === 2 ? 14 : 11) : 9;
    px(ctx, rx + 2, ry + 13, 7, bladeLen, PRIMARY);
    px(ctx, rx + 4, ry + 14, 3, Math.max(4, bladeLen - 2), WHT);
  });
}

/**
 * Acid Bomber (32x32, grounded feet at y=31): hazmat wasteland scavenger carrying a pressurized
 * glowing acid-green tank and lobbing corrosive glass flasks.
 * mode: 0..2 = walk cycle (3 frames), 3 = telegraph windup overhead, 4 = throw follow-through.
 */
function bakeAcidBomber(mode: number): EnemySpriteSet {
  return bakeEnemySpriteSet(32, 32, (ctx) => {
    const telegraph = mode === 3;
    const throwing = mode === 4;
    const bob = mode === 1 ? -1 : telegraph ? 1 : 0;
    const stride = mode === 0 ? 0 : mode === 1 ? 2 : mode === 2 ? -2 : throwing ? 2 : -1;
    const leanX = throwing ? 2 : telegraph ? -1 : 0;

    // Pressurized glowing acid-green backpack tank (mounted behind hazmat torso)
    const tx = 3 + leanX;
    const ty = 11 + bob;
    px(ctx, tx - 1, ty - 1, 9, 13, OUT);
    px(ctx, tx, ty, 7, 11, SD);
    px(ctx, tx + 1, ty + 1, 5, 9, ACID_D);
    // Glowing acid liquid level & rising bubbles
    const bubbleShift = mode % 3;
    px(ctx, tx + 1, ty + 3, 5, 6, ACID);
    px(ctx, tx + 2, ty + 4 + (bubbleShift === 1 ? 1 : 0), 2, 2, WHT);
    px(ctx, tx + 4, ty + 7 - bubbleShift, 1, 1, WHT);
    // Metal tank cap & steel clamping bands
    px(ctx, tx, ty, 7, 2, SM);
    px(ctx, tx + 1, ty, 4, 1, RIM);
    px(ctx, tx, ty + 5, 7, 1, SD);
    px(ctx, tx, ty + 9, 7, 2, SM);
    // Acid feed hose connecting tank to chest
    px(ctx, tx + 6, ty + 2, 3, 2, OUT);
    px(ctx, tx + 6, ty + 2, 2, 1, ACID);

    // Heavy hazmat boots & legs anchored cleanly at y = 31
    px(ctx, 9 - stride, 22, 6, 10, OUT);
    px(ctx, 10 - stride, 23, 4, 8, HAZ_D);
    px(ctx, 10 - stride, 28, 5, 3, SD);
    px(ctx, 11 - stride, 28, 3, 1, SM);

    px(ctx, 16 + stride, 22, 6, 10, OUT);
    px(ctx, 17 + stride, 23, 4, 8, HAZ_M);
    px(ctx, 18 + stride, 23, 2, 5, HAZ_L);
    px(ctx, 17 + stride, 28, 5, 3, SM);
    px(ctx, 18 + stride, 28, 3, 1, SL);

    // Weathered hazmat trench torso & rusted chest straps
    const bx = 9 + leanX;
    const by = 11 + bob;
    px(ctx, bx - 1, by - 1, 13, 13, OUT);
    px(ctx, bx, by, 11, 11, HAZ_D);
    px(ctx, bx + 1, by + 1, 9, 9, HAZ_M);
    px(ctx, bx + 2, by + 1, 7, 4, HAZ_L);
    // Diagonal wasteland harness strap & belt vial
    px(ctx, bx + 1, by + 3, 9, 2, RM);
    px(ctx, bx + 2, by + 3, 7, 1, RL);
    px(ctx, bx + 1, by + 9, 9, 2, SD);
    px(ctx, bx + 7, by + 8, 3, 3, OUT);
    px(ctx, bx + 8, by + 9, 1, 1, ACID);

    // Domed gas-mask hood with glowing dual acid-green goggles & respirator canister
    const hx = 10 + leanX;
    const hy = 4 + bob;
    px(ctx, hx - 1, hy - 1, 11, 9, OUT);
    px(ctx, hx, hy, 9, 7, HAZ_M);
    px(ctx, hx + 1, hy, 7, 3, HAZ_L);
    px(ctx, hx + 2, hy, 5, 1, RUST_RIM);
    // Dark rubber mask faceplate
    px(ctx, hx + 4, hy + 2, 6, 5, OUT);
    px(ctx, hx + 5, hy + 2, 4, 4, SD);
    // Glowing acid-green respirator goggle lens
    px(ctx, hx + 5, hy + 2, 4, 3, telegraph ? WHT : ACID);
    px(ctx, hx + 6, hy + 3, 2, 1, telegraph ? ACID : WHT);
    // Front snout filter canister
    px(ctx, hx + 7, hy + 5, 4, 3, OUT);
    px(ctx, hx + 8, hy + 6, 2, 1, SM);

    // Articulated throwing arm & glowing acid flask
    if (telegraph) {
      // Winding up glowing acid flask high overhead!
      px(ctx, bx + 5, by - 6, 4, 8, OUT);
      px(ctx, bx + 6, by - 5, 2, 6, HAZ_L);
      // Overhead raised glowing neon acid flask (bright core flare)
      px(ctx, bx + 2, by - 11, 8, 7, OUT);
      px(ctx, bx + 3, by - 10, 6, 5, ACID);
      px(ctx, bx + 4, by - 9, 4, 3, WHT);
      px(ctx, bx + 5, by - 12, 2, 2, RIM); // flask neck
      // Dripping toxic shimmer pixels
      px(ctx, bx + 1, by - 8, 1, 2, ACID);
      px(ctx, bx + 10, by - 9, 1, 2, ACID);
    } else if (throwing) {
      // Extended forward follow-through arm + splashing acid droplets
      px(ctx, bx + 8, by + 2, 9, 5, OUT);
      px(ctx, bx + 9, by + 3, 7, 3, HAZ_L);
      px(ctx, bx + 14, by + 3, 3, 3, SL);
      // Acid vapor trail left in hand wake
      px(ctx, bx + 17, by + 1, 3, 2, ACID);
      px(ctx, bx + 18, by + 1, 1, 1, WHT);
      px(ctx, bx + 16, by + 5, 2, 2, ACID_D);
      px(ctx, bx + 19, by + 3, 2, 1, ACID);
    } else {
      // Carrying glowing acid flask in front hand while stalking
      const handY = by + 5 + (mode === 2 ? 1 : 0);
      px(ctx, bx + 7, handY, 6, 4, OUT);
      px(ctx, bx + 8, handY + 1, 4, 2, HAZ_L);
      // Glowing glass acid flask hanging/held in gauntlet
      px(ctx, bx + 11, handY - 1, 6, 7, OUT);
      px(ctx, bx + 12, handY, 4, 5, ACID_D);
      px(ctx, bx + 12, handY + 2, 4, 3, ACID);
      px(ctx, bx + 13, handY + 2, 2, 1, WHT);
      px(ctx, bx + 13, handY - 2, 2, 2, SL);
    }
  });
}

/**
 * Voltaic Roller (32x32, grounded bottom at y=31): compact armored saw-wheel bot with amber rim
 * & electric cyan-amber arc coils.
 * mode: 0..1 = patrol (2 frames), 2 = charge (curled crackling), 3..6 = high-speed roll (4 frames),
 *       7 = stunned (cracked/flipped open exposing glowing bright amber core!).
 */
function bakeVoltaicRoller(mode: number): EnemySpriteSet {
  return bakeEnemySpriteSet(32, 32, (ctx) => {
    const cx = 16;
    const cy = 20;

    if (mode === 7) {
      // Stunned / flipped open! Cracked armored shell halves splayed open exposing bright amber core
      // Left cracked armor half
      px(ctx, 2, 18, 11, 13, OUT);
      px(ctx, 3, 19, 9, 11, SD);
      px(ctx, 4, 20, 7, 8, SM);
      px(ctx, 4, 20, 5, 2, RIM);
      px(ctx, 3, 27, 8, 3, RM);
      // Broken saw teeth on outer left rim
      px(ctx, 1, 21, 2, 3, AMB_D);
      px(ctx, 1, 26, 2, 3, AMB_D);

      // Right cracked armor half
      px(ctx, 19, 18, 11, 13, OUT);
      px(ctx, 20, 19, 9, 11, SD);
      px(ctx, 21, 20, 7, 8, SM);
      px(ctx, 22, 20, 6, 2, RIM);
      px(ctx, 20, 27, 8, 3, RM);
      // Broken saw teeth on outer right rim
      px(ctx, 29, 21, 2, 3, AMB_D);
      px(ctx, 29, 26, 2, 3, AMB_D);

      // Lower chassis hinge anchored at y=31
      px(ctx, 8, 27, 16, 5, OUT);
      px(ctx, 9, 28, 14, 3, SD);
      px(ctx, 11, 29, 10, 1, SL);

      // EXPOSED PULSING BRIGHT AMBER REACTOR CORE!
      px(ctx, 10, 14, 12, 14, OUT);
      px(ctx, 11, 15, 10, 12, AMB_D);
      px(ctx, 12, 16, 8, 10, AMB);
      px(ctx, 13, 17, 6, 8, GOLD_RIM);
      px(ctx, 14, 19, 4, 4, WHT);

      // Short-circuiting cyan/amber stun sparks above exposed core
      px(ctx, 8, 11, 2, 2, CYN);
      px(ctx, 11, 9, 2, 1, WHT);
      px(ctx, 21, 10, 2, 2, CYN);
      px(ctx, 23, 13, 2, 1, AMB);
      px(ctx, 15, 10, 2, 3, AMB);
      return;
    }

    if (mode >= 3 && mode <= 6) {
      // High-speed spinning saw-wheel (4 crisp rotational phases)
      const phase = mode - 3;
      const r = 10;

      // Outer circular saw-blade rim silhouette
      px(ctx, cx - 10, cy - 8, 20, 16, OUT);
      px(ctx, cx - 8, cy - 10, 16, 20, OUT);

      // Rotating amber saw-teeth around perimeter (8 teeth rotating per frame)
      const toothPositions: Array<[number, number]> = [
        [0, -11],
        [8, -8],
        [11, 0],
        [8, 8],
        [0, 10],
        [-8, 8],
        [-11, 0],
        [-8, -8],
      ];
      for (let i = 0; i < toothPositions.length; i++) {
        const idx = (i + phase) % toothPositions.length;
        const [ox, oy] = toothPositions[idx];
        const bright = (i + phase) % 2 === 0;
        px(ctx, cx + ox - 1, cy + oy - 1, 3, 3, bright ? AMB : AMB_D);
        if (bright) {
          px(ctx, cx + ox, cy + oy, 1, 1, WHT);
        }
      }

      // Armored steel tire ring
      px(ctx, cx - 8, cy - 8, 16, 16, SD);
      px(ctx, cx - 7, cy - 7, 14, 14, SM);
      px(ctx, cx - 6, cy - 7, 12, 2, RIM);

      // Spinning high-RPM motion blur spokes (cyan-amber electric ring)
      if (phase % 2 === 0) {
        px(ctx, cx - 7, cy - 1, 14, 2, AMB);
        px(ctx, cx - 1, cy - 7, 2, 14, CYN);
      } else {
        for (let k = -5; k <= 5; k++) {
          px(ctx, cx + k, cy + k, 2, 2, AMB);
          px(ctx, cx + k, cy - k, 2, 2, CYN);
        }
      }

      // Blazing central gyro hub
      px(ctx, cx - 4, cy - 4, 8, 8, OUT);
      px(ctx, cx - 3, cy - 3, 6, 6, CYN);
      px(ctx, cx - 2, cy - 2, 4, 4, AMB);
      px(ctx, cx - 1, cy - 1, 2, 2, WHT);

      // Trailing electric slipstream arcs behind wheel
      px(ctx, cx - r - 4, cy - 4 + (phase % 3) * 3, 4, 1, CYN);
      px(ctx, cx - r - 5, cy + 2 - (phase % 2) * 3, 5, 1, AMB);
      px(ctx, cx - r - 3, cy + 7, 3, 1, WHT);
      return;
    }

    if (mode === 2) {
      // Charge stance: curled tight crouching close to floor, crackling with electric cyan-amber arcs!
      const ccy = 21;
      px(ctx, cx - 10, ccy - 9, 20, 18, OUT);
      px(ctx, cx - 9, ccy - 10, 18, 20, OUT);
      // Glowing energized amber rim
      px(ctx, cx - 9, ccy - 8, 18, 16, AMB_D);
      px(ctx, cx - 8, ccy - 9, 16, 18, AMB);
      // Clamped armored plates
      px(ctx, cx - 7, ccy - 7, 14, 14, SD);
      px(ctx, cx - 6, ccy - 6, 12, 12, SM);
      px(ctx, cx - 5, ccy - 6, 10, 2, RIM);
      // Hot overcharged core slit
      px(ctx, cx - 4, ccy - 2, 9, 4, OUT);
      px(ctx, cx - 3, ccy - 1, 8, 2, AMB);
      px(ctx, cx + 1, ccy - 1, 3, 2, WHT);
      // Crackling electric cyan-amber arcs surrounding chassis
      px(ctx, 4, 10, 3, 1, CYN);
      px(ctx, 6, 11, 2, 2, WHT);
      px(ctx, 24, 10, 3, 1, CYN);
      px(ctx, 23, 11, 2, 2, AMB);
      px(ctx, 3, 20, 3, 2, AMB);
      px(ctx, 26, 20, 3, 2, CYN);
      px(ctx, 13, 8, 6, 2, CYN);
      px(ctx, 15, 8, 2, 1, WHT);
      return;
    }

    // Patrol (mode 0..1): compact armored wheel-bot with extending amber saw rim & top optical turret
    const rollShift = mode === 1 ? 1 : 0;
    const bob = mode === 1 ? -1 : 0;

    // Bottom rolling wheel & amber saw-tooth tread (bottom at y=31)
    px(ctx, 6, 16, 20, 16, OUT);
    px(ctx, 8, 14, 16, 18, OUT);
    // Saw-rim teeth peeking around wheel
    px(ctx, 5, 22 + rollShift, 2, 3, AMB);
    px(ctx, 25, 22 - rollShift, 2, 3, AMB);
    px(ctx, 14 + rollShift, 30, 4, 2, AMB);
    px(ctx, 9, 29, 3, 2, AMB_D);
    px(ctx, 20, 29, 3, 2, AMB_D);

    // Armored wheel body
    px(ctx, 8, 16, 16, 14, SD);
    px(ctx, 9, 17, 14, 12, SM);
    px(ctx, 10, 17, 12, 3, SL);
    px(ctx, 11, 17, 9, 1, RIM);
    // Rusted side fender guard
    px(ctx, 7, 15 + bob, 18, 6, OUT);
    px(ctx, 8, 16 + bob, 16, 4, RM);
    px(ctx, 9, 16 + bob, 14, 2, RL);
    px(ctx, 10, 16 + bob, 11, 1, RUST_RIM);

    // Rotating hub axle
    px(ctx, 13, 21, 6, 6, OUT);
    px(ctx, 14, 22, 4, 4, AMB_D);
    px(ctx, 15 + rollShift, 23, 2, 2, AMB);
    px(ctx, 15, 23, 1, 1, WHT);

    // Compact top sensor dome & bright visor eye facing right
    px(ctx, 10, 8 + bob, 13, 8, OUT);
    px(ctx, 11, 9 + bob, 11, 6, SD);
    px(ctx, 12, 9 + bob, 9, 3, SM);
    px(ctx, 13, 9 + bob, 7, 1, RIM);
    // Glowing amber-cyan optic slit
    px(ctx, 16, 11 + bob, 6, 3, OUT);
    px(ctx, 17, 12 + bob, 5, 2, AMB);
    px(ctx, 20, 12 + bob, 2, 1, WHT);
    // Small rear antenna
    px(ctx, 9, 6 + bob, 2, 4, SL);
    px(ctx, 9, 5 + bob, 2, 1, CYN);
  });
}

/**
 * Phase Assassin (32x32, grounded feet at y=31): sleek dark-violet cyber-ninja wielding dual
 * magenta phase blades.
 * mode: 0..2 = idle/stalk (3 frames), 3 = telegraph crouch with sharp crimson glint,
 *       4 = wide reverse-grip crimson-magenta slash pose, 5 = fractured glitch teleport silhouette.
 */
function bakePhaseAssassin(mode: number): EnemySpriteSet {
  return bakeEnemySpriteSet(32, 32, (ctx) => {
    if (mode === 5) {
      // Fractured violet-magenta glitch teleport silhouette (horizontally sheared scanlines)
      const slices: Array<{ y: number; h: number; x: number; w: number; col: string }> = [
        { y: 4, h: 3, x: 10, w: 9, col: VIO_L },
        { y: 7, h: 2, x: 15, w: 10, col: MAG },
        { y: 9, h: 3, x: 8, w: 11, col: VIO_M },
        { y: 12, h: 2, x: 13, w: 13, col: CRIM },
        { y: 14, h: 3, x: 6, w: 12, col: VIO_L },
        { y: 17, h: 2, x: 16, w: 11, col: MAG },
        { y: 19, h: 3, x: 9, w: 10, col: VIO_D },
        { y: 22, h: 2, x: 14, w: 11, col: VIO_RIM },
        { y: 24, h: 3, x: 7, w: 9, col: VIO_M },
        { y: 27, h: 3, x: 15, w: 8, col: MAG_D },
      ];
      for (const s of slices) {
        px(ctx, s.x, s.y, s.w, s.h, s.col);
        px(ctx, s.x + 2, s.y, Math.max(2, Math.floor(s.w * 0.35)), 1, WHT);
      }
      // Stray digital phase sparks
      px(ctx, 4, 11, 3, 1, MAG);
      px(ctx, 26, 15, 3, 1, CYN);
      px(ctx, 5, 22, 2, 1, WHT);
      px(ctx, 25, 8, 2, 1, CRIM);
      return;
    }

    const telegraph = mode === 3;
    const slashing = mode === 4;
    const bob = mode === 1 ? -1 : telegraph ? 3 : 0;
    const stride = mode === 0 ? 0 : mode === 1 ? 2 : mode === 2 ? -1 : slashing ? 4 : -2;
    const bodyX = slashing ? 12 : telegraph ? 8 : 10;
    const bodyY = (telegraph ? 14 : 11) + bob;

    // Billowing stealth phase-scarf trailing behind cowl
    const scarfWave = mode === 1 ? -1 : mode === 2 ? 1 : 0;
    px(ctx, bodyX - 8, bodyY + 1 + scarfWave, 9, 4, OUT);
    px(ctx, bodyX - 7, bodyY + 2 + scarfWave, 7, 2, VIO_L);
    px(ctx, bodyX - 7, bodyY + 2 + scarfWave, 4, 1, MAG);
    px(ctx, bodyX - 9, bodyY + 3 - scarfWave, 4, 2, MAG_D);

    // Agile cyber-shinobi legs anchored cleanly at y=31
    // Back leg
    px(ctx, bodyX - 2 - stride, 22, 5, 10, OUT);
    px(ctx, bodyX - 1 - stride, 23, 3, 8, VIO_D);
    px(ctx, bodyX - 1 - stride, 28, 4, 3, SD);
    px(ctx, bodyX - 1 - stride, 29, 3, 1, VIO_L);
    // Front leg
    px(ctx, bodyX + 4 + stride, 22, 5, 10, OUT);
    px(ctx, bodyX + 5 + stride, 23, 3, 8, VIO_M);
    px(ctx, bodyX + 6 + stride, 23, 1, 6, VIO_L);
    px(ctx, bodyX + 5 + stride, 28, 4, 3, SM);
    px(ctx, bodyX + 6 + stride, 28, 3, 1, VIO_RIM);

    // Sleek armored dark-violet ninja torso
    px(ctx, bodyX - 1, bodyY - 1, 11, 13, OUT);
    px(ctx, bodyX, bodyY, 9, 11, VIO_D);
    px(ctx, bodyX + 1, bodyY + 1, 7, 9, VIO_M);
    px(ctx, bodyX + 2, bodyY + 1, 5, 4, VIO_L);
    px(ctx, bodyX + 3, bodyY + 1, 4, 1, VIO_RIM);
    // Glowing crimson-magenta energy sash / core trim
    px(ctx, bodyX + 2, bodyY + 5, 6, 2, CRIM);
    px(ctx, bodyX + 4, bodyY + 5, 2, 1, WHT);

    // Sleek angular cyber-ninja cowl & sharp glowing visor slit
    const hx = bodyX + 1;
    const hy = bodyY - 7;
    px(ctx, hx - 1, hy - 1, 10, 9, OUT);
    px(ctx, hx, hy, 8, 7, VIO_D);
    px(ctx, hx + 1, hy, 6, 4, VIO_M);
    px(ctx, hx + 2, hy, 5, 1, VIO_RIM);
    // Visor slit
    if (telegraph) {
      // Sharp blazing crimson glint star!
      px(ctx, hx + 3, hy + 2, 5, 3, CRIM);
      px(ctx, hx + 5, hy + 2, 2, 2, WHT);
      px(ctx, hx + 5, hy - 1, 2, 8, CRIM);
      px(ctx, hx + 2, hy + 3, 9, 1, WHT);
    } else {
      px(ctx, hx + 3, hy + 3, 5, 2, slashing ? CRIM : MAG);
      px(ctx, hx + 6, hy + 3, 2, 1, WHT);
    }

    // Dual Magenta Phase Blades
    if (slashing) {
      // Wide reverse-grip crimson-magenta twin-blade slash arc sweeping to x=31!
      px(ctx, bodyX + 6, bodyY + 1, 14, 3, OUT);
      px(ctx, bodyX + 7, bodyY + 2, 12, 2, CRIM);
      px(ctx, bodyX + 9, bodyY + 2, 10, 1, WHT);
      // Sweeping upper-to-lower slash smear crescent
      px(ctx, bodyX + 12, bodyY - 6, 6, 4, MAG);
      px(ctx, bodyX + 15, bodyY - 3, 5, 8, CRIM);
      px(ctx, bodyX + 14, bodyY + 4, 6, 6, MAG);
      px(ctx, bodyX + 16, bodyY - 4, 3, 12, WHT);
      // Reverse off-hand phase dagger trailing low
      px(ctx, bodyX - 4, bodyY + 6, 8, 3, MAG);
      px(ctx, bodyX - 3, bodyY + 7, 5, 1, WHT);
    } else if (telegraph) {
      // Coiled reverse-grip draw stance — both blades tucked low pulsing crimson-magenta
      px(ctx, bodyX - 5, bodyY + 5, 9, 3, OUT);
      px(ctx, bodyX - 4, bodyY + 6, 7, 2, CRIM);
      px(ctx, bodyX - 2, bodyY + 6, 4, 1, WHT);
      px(ctx, bodyX + 5, bodyY + 6, 9, 3, OUT);
      px(ctx, bodyX + 6, bodyY + 7, 7, 2, MAG);
      px(ctx, bodyX + 9, bodyY + 7, 3, 1, WHT);
    } else {
      // Ready dual reverse-grip phase blades shimmering subtly
      const shimmer = mode === 2 ? 1 : 0;
      // Back-hand phase blade angled back-down
      px(ctx, bodyX - 5, bodyY + 7 - shimmer, 8, 3, OUT);
      px(ctx, bodyX - 4, bodyY + 8 - shimmer, 6, 2, MAG);
      px(ctx, bodyX - 3, bodyY + 8 - shimmer, 3, 1, WHT);
      // Front-hand phase blade angled forward-up
      px(ctx, bodyX + 7, bodyY + 3 + shimmer, 10, 3, OUT);
      px(ctx, bodyX + 8, bodyY + 4 + shimmer, 8, 2, MAG);
      px(ctx, bodyX + 10, bodyY + 4 + shimmer, 5, 1, WHT);
      px(ctx, bodyX + 6, bodyY + 5 + shimmer, 3, 2, SL); // hilt
    }
  });
}

/**
 * Aegis Pylon (32x32, centered vertically around y=16): hovering geometric hexagonal
 * shield-matrix drone with a rotating cyan-gold core and floating armored wing petals.
 * mode: 0..2 = hover (3 frames), 3 = pulse (flaring outward shield-broadcast frame).
 */
function bakeAegisPylon(mode: number): EnemySpriteSet {
  return bakeEnemySpriteSet(32, 32, (ctx) => {
    const pulsing = mode === 3;
    const spread = pulsing ? 3 : mode === 1 ? 1 : 0;
    const cx = 16;
    const cy = 15;

    // Flaring outward shield-broadcast corner arcs when pulsing!
    if (pulsing) {
      px(ctx, 2, 4, 5, 2, CYN);
      px(ctx, 2, 4, 2, 5, CYN);
      px(ctx, 25, 4, 5, 2, CYN);
      px(ctx, 28, 4, 2, 5, CYN);
      px(ctx, 2, 24, 5, 2, AMB);
      px(ctx, 2, 21, 2, 5, AMB);
      px(ctx, 25, 24, 5, 2, AMB);
      px(ctx, 28, 21, 2, 5, AMB);
      // Broadcast energy cross-rays
      px(ctx, 1, cy - 1, 4, 2, WHT);
      px(ctx, 27, cy - 1, 4, 2, WHT);
      px(ctx, cx - 1, 1, 2, 4, WHT);
    }

    // Outer floating geometric hex wing petals (expand outward during pulse)
    // Top petal cap
    px(ctx, cx - 6, 3 - Math.min(2, spread), 12, 5, OUT);
    px(ctx, cx - 5, 4 - Math.min(2, spread), 10, 3, SM);
    px(ctx, cx - 4, 4 - Math.min(2, spread), 8, 1, RIM);
    px(ctx, cx - 2, 5 - Math.min(2, spread), 4, 1, pulsing ? WHT : AMB);

    // Left hex wing petal
    px(ctx, 4 - spread, cy - 6, 6, 12, OUT);
    px(ctx, 5 - spread, cy - 5, 4, 10, SD);
    px(ctx, 5 - spread, cy - 4, 3, 8, SL);
    px(ctx, 6 - spread, cy - 3, 1, 6, pulsing ? WHT : CYN);

    // Right hex wing petal
    px(ctx, 22 + spread, cy - 6, 6, 12, OUT);
    px(ctx, 23 + spread, cy - 5, 4, 10, SD);
    px(ctx, 24 + spread, cy - 4, 3, 8, SL);
    px(ctx, 25 + spread, cy - 3, 1, 6, pulsing ? WHT : CYN);

    // Central hexagonal armored matrix frame
    px(ctx, cx - 7, cy - 7, 14, 14, OUT);
    px(ctx, cx - 8, cy - 5, 16, 10, OUT);
    px(ctx, cx - 6, cy - 6, 12, 12, SD);
    px(ctx, cx - 7, cy - 4, 14, 8, SM);
    px(ctx, cx - 5, cy - 6, 10, 2, RIM);
    // Gold-amber hex corner brackets
    px(ctx, cx - 6, cy - 5, 2, 2, AMB);
    px(ctx, cx + 4, cy - 5, 2, 2, AMB);
    px(ctx, cx - 6, cy + 3, 2, 2, AMB_D);
    px(ctx, cx + 4, cy + 3, 2, 2, AMB_D);

    // Rotating Cyan-Gold Energy Core
    px(ctx, cx - 4, cy - 4, 8, 8, OUT);
    px(ctx, cx - 3, cy - 3, 6, 6, pulsing ? CYN : CYN_D);
    if (pulsing) {
      px(ctx, cx - 3, cy - 3, 6, 6, GOLD_RIM);
      px(ctx, cx - 2, cy - 2, 4, 4, WHT);
      px(ctx, cx - 4, cy - 1, 8, 2, WHT);
      px(ctx, cx - 1, cy - 4, 2, 8, WHT);
    } else {
      px(ctx, cx - 2, cy - 2, 4, 4, mode === 2 ? AMB : CYN);
      px(ctx, cx - 1, cy - 1, 2, 2, WHT);
      // Subtle rotating inner orbital pips
      if (mode === 0) {
        px(ctx, cx - 3, cy, 1, 1, GOLD_RIM);
        px(ctx, cx + 2, cy, 1, 1, GOLD_RIM);
      } else if (mode === 1) {
        px(ctx, cx, cy - 3, 1, 1, GOLD_RIM);
        px(ctx, cx, cy + 2, 1, 1, GOLD_RIM);
      } else {
        px(ctx, cx - 2, cy - 2, 1, 1, CYN);
        px(ctx, cx + 1, cy + 1, 1, 1, CYN);
      }
    }

    // Lower magnetic emitter prongs & hover thruster plume
    px(ctx, cx - 4, cy + 7, 8, 4, OUT);
    px(ctx, cx - 3, cy + 7, 6, 3, SM);
    px(ctx, cx - 2, cy + 7, 4, 1, SL);
    const jetH = pulsing ? 5 : mode === 1 ? 4 : 3;
    px(ctx, cx - 2, cy + 10, 4, jetH, pulsing ? GOLD_RIM : CYN);
    px(ctx, cx - 1, cy + 10, 2, Math.max(1, jetH - 1), WHT);
  });
}

/**
 * Spore Kamikaze (32x32, grounded feet at y=31): hunched glowing bio-acid beetle/grub with
 * pulsating volatile toxic sac.
 * mode: 0..2 = scurrying walk (3 frames), 3 = bloated crimson-toxic swell, 4 = launched spinning bio-bomb.
 */
function bakeSporeKamikaze(mode: number): EnemySpriteSet {
  return bakeEnemySpriteSet(32, 32, (ctx) => {
    if (mode === 4) {
      // Launched ignited bio-bomb ball spinning mid-air with acid/flame sparks!
      const cx = 16;
      const cy = 18;
      // Trailing flame & acid slipstream arcs
      px(ctx, 2, 13, 6, 2, FLAME_M);
      px(ctx, 1, 17, 7, 3, ACID);
      px(ctx, 3, 22, 6, 2, CRIM);
      px(ctx, 4, 18, 4, 1, WHT);

      // Outer volatile glowing sphere silhouette
      px(ctx, cx - 8, cy - 7, 16, 14, OUT);
      px(ctx, cx - 7, cy - 8, 14, 16, OUT);
      px(ctx, cx - 7, cy - 6, 14, 12, PURP_D);
      px(ctx, cx - 6, cy - 7, 12, 14, ACID_D);

      // Ignited swirling bio-acid & crimson core
      px(ctx, cx - 5, cy - 5, 10, 10, ACID);
      px(ctx, cx - 4, cy - 4, 8, 8, FLAME_M);
      px(ctx, cx - 3, cy - 3, 6, 6, CRIM);
      px(ctx, cx - 2, cy - 2, 4, 4, FLAME_H);
      px(ctx, cx - 1, cy - 1, 2, 2, WHT);

      // Tucked armored carapace ridges spinning around sphere
      px(ctx, cx - 6, cy - 6, 5, 2, PURP_L);
      px(ctx, cx + 2, cy + 4, 5, 2, PURP_L);
      px(ctx, cx + 4, cy - 4, 2, 5, SL);

      // Crackling exterior ignition sparks
      px(ctx, cx - 10, cy - 9, 2, 2, ACID);
      px(ctx, cx + 8, cy - 9, 2, 2, FLAME_H);
      px(ctx, cx + 9, cy + 5, 2, 2, CRIM);
      px(ctx, cx - 1, cy - 11, 2, 2, WHT);
      return;
    }

    const swell = mode === 3;
    const pulse = mode === 1 ? 1 : 0;
    const stride = mode === 0 ? 0 : mode === 1 ? 2 : mode === 2 ? -2 : 0;

    // 6-legged skittering biomechanical beetle legs anchored at y = 31
    // Rear leg
    px(ctx, 5 - stride, 25, 4, 7, OUT);
    px(ctx, 6 - stride, 26, 2, 5, SD);
    px(ctx, 5 - stride, 30, 4, 2, PURP);
    // Mid leg
    px(ctx, 13 + stride, 25, 4, 7, OUT);
    px(ctx, 14 + stride, 26, 2, 5, SM);
    px(ctx, 13 + stride, 30, 4, 2, SL);
    // Front claw leg
    px(ctx, 21 - stride, 24, 5, 8, OUT);
    px(ctx, 22 - stride, 25, 3, 6, SM);
    px(ctx, 23 - stride, 25, 1, 4, RIM);
    px(ctx, 22 - stride, 30, 4, 2, ACID_D);

    // Bloated pulsating bio-acid dorsal sac!
    const sacW = swell ? 19 : 14 + pulse;
    const sacH = swell ? 15 : 10 + pulse;
    const sacX = swell ? 4 : 5;
    const sacY = swell ? 10 : 14 - pulse;

    px(ctx, sacX - 1, sacY - 1, sacW + 2, sacH + 2, OUT);
    px(ctx, sacX, sacY, sacW, sacH, swell ? CRIM_D : ACID_D);
    px(ctx, sacX + 1, sacY + 1, sacW - 2, sacH - 2, swell ? CRIM : ACID);
    // Pulsing volatile veins & inner plasma luminescence
    px(ctx, sacX + 2, sacY + 2, sacW - 5, sacH - 5, swell ? FLAME_M : ACID);
    px(ctx, sacX + 3, sacY + 2, Math.max(4, sacW - 8), 3, swell ? FLAME_H : WHT);
    px(ctx, sacX + 5, sacY + 4, 4, 3, WHT);
    if (swell) {
      // Warning crimson-acid fracture glow bursting from sac!
      px(ctx, sacX - 2, sacY + 4, 2, 3, ACID);
      px(ctx, sacX + 6, sacY - 3, 4, 2, CRIM);
      px(ctx, sacX + 8, sacY - 2, 2, 2, WHT);
      px(ctx, sacX + sacW, sacY + 3, 2, 3, FLAME_H);
    }

    // Armored purple refinery thorax shell plating over lower sac
    const bx = 8;
    const by = swell ? 21 : 20;
    px(ctx, bx - 1, by - 1, 16, 8, OUT);
    px(ctx, bx, by, 14, 6, REF_D);
    px(ctx, bx + 1, by + 1, 12, 4, REF_S);
    px(ctx, bx + 2, by + 1, 10, 1, PURP_L);
    // Glowing belly conduit
    px(ctx, bx + 3, by + 4, 7, 1, swell ? CRIM : ACID);

    // Forward-jutting beetle mandibles & glowing multi-eye cluster
    const hx = swell ? 21 : 19;
    const hy = swell ? 18 : 17;
    px(ctx, hx - 1, hy - 1, 9, 9, OUT);
    px(ctx, hx, hy, 7, 7, REF_S);
    px(ctx, hx + 1, hy, 5, 2, PURP);
    px(ctx, hx + 2, hy, 3, 1, PURP_L);
    // Glowing beetle eyes
    px(ctx, hx + 3, hy + 2, 4, 3, swell ? CRIM : MAG);
    px(ctx, hx + 4, hy + 2, 2, 2, WHT);
    // Sharp metallic acid pincers
    px(ctx, hx + 6, hy + 5, 4, 2, OUT);
    px(ctx, hx + 7, hy + 5, 3, 1, swell ? FLAME_H : ACID);
    px(ctx, hx + 5, hy + 7, 4, 2, SL);
  });
}

/**
 * Flame Purifier (32x32, grounded feet at y=31): bulky refinery hazmat heavy trooper with
 * twin pressurized fuel tanks & heavy flamethrower nozzle.
 * mode: 0..2 = heavy walk (3 frames), 3 = telegraph pilot flare & brace, 4..5 = roaring flame discharge (2 frames).
 */
function bakeFlamePurifier(mode: number): EnemySpriteSet {
  return bakeEnemySpriteSet(32, 32, (ctx) => {
    const telegraph = mode === 3;
    const flaming = mode === 4 || mode === 5;
    const flamePhase = mode === 5 ? 1 : 0;
    const step = mode === 1 ? 1 : mode === 2 ? -1 : 0;
    const lean = flaming ? -1 : telegraph ? -1 : 0;
    const bob = mode === 1 ? -1 : telegraph ? 1 : 0;

    // Twin pressurized crimson-amber refinery fuel tanks strapped to back
    const tx = 2 + lean;
    const ty = 9 + bob;
    px(ctx, tx - 1, ty - 1, 9, 15, OUT);
    px(ctx, tx, ty, 7, 13, SD);
    // Left fuel cylinder
    px(ctx, tx + 1, ty + 1, 3, 11, FLAME_D);
    px(ctx, tx + 2, ty + 2, 1, 8, FLAME_M);
    // Right fuel cylinder
    px(ctx, tx + 4, ty + 1, 3, 11, AMB_D);
    px(ctx, tx + 5, ty + 2, 1, 8, AMB);
    // Steel valve caps & hazard straps
    px(ctx, tx, ty, 7, 2, SL);
    px(ctx, tx + 1, ty, 5, 1, RIM);
    px(ctx, tx, ty + 6, 7, 2, SD);
    px(ctx, tx + 1, ty + 6, 5, 1, FLAME_H);
    px(ctx, tx, ty + 11, 7, 2, SM);

    // Heavy asbestos-plated boots anchored at y = 31
    px(ctx, 7 - step, 22, 7, 10, OUT);
    px(ctx, 8 - step, 23, 5, 8, SD);
    px(ctx, 9 - step, 23, 2, 5, SM);
    px(ctx, 7 - step, 28, 7, 3, RM);
    px(ctx, 8 - step, 28, 5, 1, RL);

    px(ctx, 16 + step, 22, 7, 10, OUT);
    px(ctx, 17 + step, 23, 5, 8, SM);
    px(ctx, 19 + step, 23, 2, 5, SL);
    px(ctx, 16 + step, 28, 7, 3, SL);
    px(ctx, 17 + step, 28, 5, 1, RIM);

    // Bulky furnace-armored refinery torso
    const bx = 8 + lean;
    const by = 10 + bob;
    px(ctx, bx - 1, by - 1, 15, 14, OUT);
    px(ctx, bx, by, 13, 12, REF_D);
    px(ctx, bx + 1, by + 1, 11, 10, SM);
    // Sloped thermal breastplate with amber hazard stripes
    px(ctx, bx + 2, by + 2, 9, 6, SL);
    px(ctx, bx + 3, by + 2, 7, 1, RIM);
    px(ctx, bx + 2, by + 8, 9, 3, AMB_D);
    px(ctx, bx + 3, by + 9, 2, 2, AMB);
    px(ctx, bx + 7, by + 9, 2, 2, AMB);
    // Chest pressure gauge
    px(ctx, bx + 5, by + 4, 3, 3, OUT);
    px(ctx, bx + 6, by + 5, 1, 1, flaming || telegraph ? FLAME_H : ACID);

    // Armored hazmat shoulder pauldron
    px(ctx, bx - 1, by - 1, 7, 7, OUT);
    px(ctx, bx, by, 5, 5, RM);
    px(ctx, bx + 1, by, 4, 2, RL);
    px(ctx, bx + 1, by + 3, 3, 1, FLAME_M);

    // Heavy diving-bell thermal helmet & glowing furnace visor
    const hx = 10 + lean;
    const hy = 3 + bob;
    px(ctx, hx - 1, hy - 1, 11, 9, OUT);
    px(ctx, hx, hy, 9, 7, SD);
    px(ctx, hx + 1, hy, 7, 6, SM);
    px(ctx, hx + 1, hy, 7, 2, SL);
    px(ctx, hx + 2, hy, 5, 1, RIM);
    // Glowing orange-gold thermal visor slit
    px(ctx, hx + 4, hy + 2, 6, 3, OUT);
    px(ctx, hx + 5, hy + 2, 4, 3, flaming ? FLAME_H : telegraph ? WHT : FLAME_M);
    px(ctx, hx + 6, hy + 3, 2, 1, WHT);

    // Heavy industrial flamethrower cannon & muzzle
    const gx = bx + 8;
    const gy = by + (telegraph ? 3 : 4);
    px(ctx, gx - 1, gy - 1, 13, 6, OUT);
    px(ctx, gx, gy, 11, 4, SD);
    px(ctx, gx + 1, gy + 1, 9, 2, SL);
    px(ctx, gx + 2, gy + 1, 5, 1, RIM);
    // Fuel hose under barrel
    px(ctx, gx + 2, gy + 4, 6, 2, FLAME_D);
    px(ctx, gx + 3, gy + 4, 4, 1, AMB);
    // Flared igniter nozzle tip
    px(ctx, gx + 10, gy - 1, 3, 6, SM);
    px(ctx, gx + 11, gy, 2, 4, SL);

    if (telegraph) {
      // Intense pilot light flare priming at muzzle!
      px(ctx, gx + 12, gy - 2, 4, 8, FLAME_M);
      px(ctx, gx + 13, gy - 1, 3, 6, FLAME_H);
      px(ctx, gx + 14, gy + 1, 2, 2, WHT);
    } else if (flaming) {
      // Roaring dual-frame flamethrower muzzle blast!
      px(ctx, gx + 11, gy - 3 - flamePhase, 5, 10 + flamePhase, FLAME_D);
      px(ctx, gx + 12, gy - 2, 4, 8, FLAME_M);
      px(ctx, gx + 12, gy - 1 + flamePhase, 4, 5, FLAME_H);
      px(ctx, gx + 13, gy + 1, 3, 2, WHT);
    } else {
      // Steady pilot flame flicker
      px(ctx, gx + 12, gy + 1, 2, 2, FLAME_M);
      px(ctx, gx + 13, gy + 1, 1, 1, FLAME_H);
    }
  });
}

/**
 * Rail Turret (32x32, tripod feet anchored at y=31): armored stationary tripod electromagnetic
 * rail turret with glowing scanning lens and dual rail coils.
 * mode: 0..1 = scanning idle (2 frames), 2 = coils charging, 3 = recoiling muzzle blast.
 */
function bakeRailTurret(mode: number): EnemySpriteSet {
  return bakeEnemySpriteSet(32, 32, (ctx) => {
    const charging = mode === 2;
    const firing = mode === 3;
    const recoilX = firing ? -3 : 0;
    const scanShift = mode === 1 ? 1 : 0;

    // Armored tripod legs firmly planted on ground (y = 31)
    // Back tripod leg
    px(ctx, 5, 22, 6, 10, OUT);
    px(ctx, 6, 23, 4, 8, SD);
    px(ctx, 7, 23, 2, 6, SM);
    px(ctx, 4, 29, 7, 3, OUT);
    px(ctx, 5, 30, 5, 1, SL);
    // Front tripod leg
    px(ctx, 18, 22, 6, 10, OUT);
    px(ctx, 19, 23, 4, 8, SM);
    px(ctx, 20, 23, 2, 6, SL);
    px(ctx, 18, 29, 7, 3, OUT);
    px(ctx, 19, 30, 5, 1, RIM);
    // Center stabilizing hydraulic strut
    px(ctx, 12, 20, 6, 10, OUT);
    px(ctx, 13, 21, 4, 8, SD);
    px(ctx, 14, 22, 2, 6, SM);
    px(ctx, 11, 28, 8, 3, SM);
    px(ctx, 12, 29, 6, 1, AMB_D);

    // Rotating armored turret housing
    const hx = 6 + recoilX;
    const hy = 9;
    px(ctx, hx - 1, hy - 1, 17, 13, OUT);
    px(ctx, hx, hy, 15, 11, SD);
    px(ctx, hx + 1, hy + 1, 13, 9, SM);
    px(ctx, hx + 2, hy + 1, 11, 3, SL);
    px(ctx, hx + 3, hy + 1, 8, 1, RIM);
    // Rear battery heatsink & glowing charge bar
    px(ctx, hx + 1, hy + 5, 4, 4, OUT);
    px(ctx, hx + 2, hy + 6, 2, 2, charging || firing ? WHT : CYN);
    // Top radar antenna fin
    px(ctx, hx + 4, hy - 4, 3, 4, OUT);
    px(ctx, hx + 5, hy - 3, 1, 3, SL);
    px(ctx, hx + 5, hy - 4, 1, 1, charging ? MAG : CYN);

    // Scanning optic lens dome
    px(ctx, hx + 9, hy + 2, 6, 5, OUT);
    px(ctx, hx + 10, hy + 3, 4, 3, charging ? MAG_D : CYN_D);
    px(ctx, hx + 11, hy + 3 + scanShift, 3, 2, charging || firing ? WHT : CYN);
    if (charging) {
      px(ctx, hx + 10, hy + 3, 4, 3, MAG);
      px(ctx, hx + 11, hy + 4, 2, 1, WHT);
    }

    // Twin electromagnetic rail barrels pointing right
    const bx = hx + 13;
    const by = hy + 4;
    px(ctx, bx, by - 2, 13, 8, OUT);
    // Upper rail
    px(ctx, bx + 1, by - 1, 11, 2, SL);
    px(ctx, bx + 2, by - 1, 8, 1, RIM);
    // Lower rail
    px(ctx, bx + 1, by + 3, 11, 2, SM);
    px(ctx, bx + 2, by + 3, 7, 1, SL);
    // Central magnetic accelerator channel
    px(ctx, bx + 1, by + 1, 11, 2, charging || firing ? CYN : CYN_D);
    if (charging) {
      // Glowing energized magnetic coils!
      px(ctx, bx + 3, by - 1, 2, 6, CYN);
      px(ctx, bx + 7, by - 1, 2, 6, CYN);
      px(ctx, bx + 2, by + 1, 10, 2, WHT);
      px(ctx, bx + 11, by, 3, 4, CYN);
      px(ctx, bx + 12, by + 1, 2, 2, WHT);
    } else if (firing) {
      // Explosive plasma muzzle flash!
      px(ctx, bx + 11, by - 3, 5, 10, CYN);
      px(ctx, bx + 12, by - 1, 4, 6, WHT);
      px(ctx, bx + 13, by + 1, 3, 2, WHT);
    } else {
      // Idle coil rings
      px(ctx, bx + 4, by, 1, 4, CYN);
      px(ctx, bx + 8, by, 1, 4, CYN);
    }
  });
}

/**
 * Cyber Ronin (32x32, grounded feet at y=31): sleek white-titanium & crimson cyber samurai
 * with high-tech kasa hat/visor & katana.
 * mode: 0..2 = idle/stalk (3 frames), 3 = horizontal cyan Mikiri parry stance,
 *       4 = sweeping crimson-cyan iai counter-cut, 5 = guard shattered knee-drop stunned.
 */
function bakeCyberRonin(mode: number): EnemySpriteSet {
  return bakeEnemySpriteSet(32, 32, (ctx) => {
    const parry = mode === 3;
    const slash = mode === 4;
    const stunned = mode === 5;
    const bob = mode === 1 ? -1 : stunned ? 4 : parry ? 1 : 0;
    const stride = mode === 0 ? 0 : mode === 1 ? 2 : mode === 2 ? -2 : slash ? 4 : parry ? 1 : -1;
    const bx = slash ? 11 : stunned ? 8 : 10;
    const by = (stunned ? 15 : 12) + bob;

    // Flowing crimson cyber-haori sash behind back
    const sashWave = mode === 1 ? -1 : mode === 2 ? 1 : 0;
    px(ctx, bx - 6, by + 2 + sashWave, 7, 5, OUT);
    px(ctx, bx - 5, by + 3 + sashWave, 5, 3, CRIM_D);
    px(ctx, bx - 5, by + 3 + sashWave, 4, 1, CRIM);

    // Armored titanium samurai greaves anchored at y = 31
    if (stunned) {
      // Kneeling staggered posture
      px(ctx, bx - 2, 25, 7, 7, OUT);
      px(ctx, bx - 1, 26, 5, 5, TIT_D);
      px(ctx, bx + 5, 24, 7, 8, OUT);
      px(ctx, bx + 6, 25, 5, 6, TIT_M);
      px(ctx, bx + 7, 25, 3, 2, TIT_L);
    } else {
      // Back leg
      px(ctx, bx - 1 - stride, 22, 5, 10, OUT);
      px(ctx, bx - stride, 23, 3, 8, TIT_D);
      px(ctx, bx - stride, 28, 4, 3, SD);
      px(ctx, bx - stride, 29, 3, 1, CRIM);
      // Front leg
      px(ctx, bx + 4 + stride, 22, 5, 10, OUT);
      px(ctx, bx + 5 + stride, 23, 3, 8, TIT_M);
      px(ctx, bx + 6 + stride, 23, 2, 6, TIT_L);
      px(ctx, bx + 5 + stride, 28, 4, 3, TIT_D);
      px(ctx, bx + 6 + stride, 28, 3, 1, WHT);
    }

    // Sleek white-titanium & crimson samurai cuirass
    px(ctx, bx - 1, by - 1, 11, 12, OUT);
    px(ctx, bx, by, 9, 10, TIT_D);
    px(ctx, bx + 1, by + 1, 7, 8, TIT_M);
    px(ctx, bx + 2, by + 1, 5, 4, TIT_L);
    px(ctx, bx + 3, by + 1, 4, 1, WHT);
    // Crimson lacquered obi & shoulder guard
    px(ctx, bx, by + 6, 9, 3, CRIM_D);
    px(ctx, bx + 1, by + 7, 7, 1, CRIM);
    px(ctx, bx - 2, by, 5, 5, OUT);
    px(ctx, bx - 1, by + 1, 3, 3, CRIM);
    px(ctx, bx - 1, by + 1, 2, 1, GOLD);

    // High-tech conical cyber-kasa helmet & sharp glowing visor
    const hx = bx;
    const hy = by - 7;
    // Wide beveled titanium kasa brim
    px(ctx, hx - 4, hy, 18, 4, OUT);
    px(ctx, hx - 3, hy + 1, 16, 2, TIT_M);
    px(ctx, hx - 1, hy, 12, 2, TIT_L);
    px(ctx, hx + 2, hy - 2, 6, 3, OUT);
    px(ctx, hx + 3, hy - 1, 4, 2, TIT_L);
    px(ctx, hx + 4, hy - 1, 2, 1, WHT);
    // Crimson accent band on kasa
    px(ctx, hx, hy + 2, 10, 1, parry ? CYN : CRIM);
    // Faceplate & glowing visor slit
    px(ctx, hx + 1, hy + 3, 8, 5, OUT);
    px(ctx, hx + 2, hy + 3, 6, 4, SD);
    if (stunned) {
      px(ctx, hx + 4, hy + 5, 4, 1, PALETTE.TEXT_DIM);
      // Stagger stun spark over kasa
      px(ctx, hx + 1, hy - 4, 2, 2, AMB);
      px(ctx, hx + 9, hy - 3, 2, 2, CYN);
    } else {
      px(ctx, hx + 4, hy + 4, 5, 2, parry ? CYN : CRIM);
      px(ctx, hx + 6, hy + 4, 2, 1, WHT);
    }

    // Cyber Katana Pose
    if (parry) {
      // Iconic horizontal/diagonal cyan-glowing Mikiri parry guard stance!
      // Leading cyan energy parry shield flare in front of blade
      px(ctx, bx + 12, by - 4, 4, 16, CYN);
      px(ctx, bx + 13, by - 3, 2, 14, WHT);
      px(ctx, bx + 15, by - 1, 2, 10, CYN);
      // Guarding vertical-tilted titanium katana gripped with two hands
      px(ctx, bx + 7, by + 3, 5, 4, OUT);
      px(ctx, bx + 8, by + 4, 3, 2, TIT_L);
      px(ctx, bx + 10, by - 5, 3, 17, OUT);
      px(ctx, bx + 11, by - 4, 1, 15, WHT);
      px(ctx, bx + 10, by + 3, 3, 2, GOLD); // tsuba
    } else if (slash) {
      // Sweeping crimson-cyan iai counter-cut arc reaching x=31!
      px(ctx, bx + 7, by + 2, 13, 3, OUT);
      px(ctx, bx + 8, by + 3, 11, 2, CYN);
      px(ctx, bx + 10, by + 3, 9, 1, WHT);
      // Wide sweeping dual-color slash crescent
      px(ctx, bx + 11, by - 6, 7, 4, CRIM);
      px(ctx, bx + 15, by - 3, 6, 9, CYN);
      px(ctx, bx + 14, by + 5, 7, 5, CRIM);
      px(ctx, bx + 17, by - 4, 3, 12, WHT);
    } else if (stunned) {
      // Dropped katana resting near ground
      px(ctx, bx + 6, by + 7, 11, 3, OUT);
      px(ctx, bx + 7, by + 8, 9, 1, TIT_M);
    } else {
      // Poised low-ready katana held forward-low
      const bladeBob = mode === 2 ? 1 : 0;
      px(ctx, bx + 6, by + 5 + bladeBob, 14, 3, OUT);
      px(ctx, bx + 7, by + 6 + bladeBob, 3, 2, GOLD); // hilt & tsuba
      px(ctx, bx + 10, by + 6 + bladeBob, 9, 2, TIT_L);
      px(ctx, bx + 12, by + 6 + bladeBob, 7, 1, CYN);
      px(ctx, bx + 16, by + 6 + bladeBob, 3, 1, WHT);
    }
  });
}

/**
 * Gravity Weaver (32x32, centered around y=16): floating geometric spire-tech octahedral
 * gravity drone with orbiting purple energy rings.
 * mode: 0..1 = hovering orbit (2 frames), 2 = unfolded purple singularity lens casting well.
 */
function bakeGravityWeaver(mode: number): EnemySpriteSet {
  return bakeEnemySpriteSet(32, 32, (ctx) => {
    const casting = mode === 2;
    const phase = mode === 1 ? 1 : 0;
    const cx = 16;
    const cy = 16;

    // Orbiting purple gravity ring tilted horizontally around chassis
    const ringSpread = casting ? 3 : 0;
    px(ctx, 2, cy - 2 + phase, 28, 4, OUT);
    px(ctx, 3, cy - 1 + phase, 26, 2, PURP_D);
    px(ctx, 4, cy - 1 + phase, 24, 1, casting ? WHT : PURP_L);
    // Glowing orbital gravity nodes
    px(ctx, 2, cy - 2 + phase, 3, 3, PURP);
    px(ctx, 27, cy - 2 + phase, 3, 3, PURP);
    if (casting) {
      px(ctx, 1, cy - 3, 4, 6, PURP_L);
      px(ctx, 27, cy - 3, 4, 6, PURP_L);
    }

    // Unfolding spire-tech white-titanium & gold octahedral petals
    // Top spire tip
    px(ctx, cx - 4, 3 - ringSpread, 8, 7, OUT);
    px(ctx, cx - 3, 4 - ringSpread, 6, 5, TIT_M);
    px(ctx, cx - 2, 4 - ringSpread, 4, 3, TIT_L);
    px(ctx, cx - 1, 4 - ringSpread, 2, 1, WHT);
    // Bottom spire tip
    px(ctx, cx - 4, 22 + Math.min(2, ringSpread), 8, 7, OUT);
    px(ctx, cx - 3, 23 + Math.min(2, ringSpread), 6, 5, TIT_D);
    px(ctx, cx - 2, 24 + Math.min(2, ringSpread), 4, 3, TIT_M);

    // Central faceted octahedral titanium core housing
    px(ctx, cx - 7, cy - 7, 14, 14, OUT);
    px(ctx, cx - 8, cy - 5, 16, 10, OUT);
    px(ctx, cx - 6, cy - 6, 12, 12, TIT_D);
    px(ctx, cx - 7, cy - 4, 14, 8, TIT_M);
    px(ctx, cx - 5, cy - 6, 10, 3, TIT_L);
    px(ctx, cx - 4, cy - 6, 8, 1, WHT);
    // Gold geometric spire trim corners
    px(ctx, cx - 6, cy - 5, 2, 2, GOLD);
    px(ctx, cx + 4, cy - 5, 2, 2, GOLD);
    px(ctx, cx - 6, cy + 3, 2, 2, GOLD_D);
    px(ctx, cx + 4, cy + 3, 2, 2, GOLD_D);

    // Central Purple Singularity Lens Eye
    px(ctx, cx - 4, cy - 4, 8, 8, OUT);
    px(ctx, cx - 3, cy - 3, 6, 6, PURP_D);
    px(ctx, cx - 2, cy - 2, 4, 4, casting ? MAG : PURP);
    if (casting) {
      // Intense purple-white singularity flare!
      px(ctx, cx - 3, cy - 3, 6, 6, PURP_L);
      px(ctx, cx - 2, cy - 2, 4, 4, WHT);
      px(ctx, cx - 5, cy - 1, 10, 2, PURP_L);
      px(ctx, cx - 1, cy - 5, 2, 10, PURP_L);
    } else {
      px(ctx, cx - 1 + phase, cy - 1, 2, 2, WHT);
    }
  });
}

/**
 * Necrotech Medibot (32x32, centered around y=16): white-and-emerald hovering medical
 * support sphere with cross-visor & twin repair emitter arms.
 * mode: 0..1 = hovering patrol (2 frames), 2 = active glowing emerald repair beam emitter.
 */
function bakeNecrotechMedibot(mode: number): EnemySpriteSet {
  return bakeEnemySpriteSet(32, 32, (ctx) => {
    const healing = mode === 2;
    const bob = mode === 1 ? -1 : 0;
    const cx = 16;
    const cy = 15 + bob;

    // Upper halo emitter dish
    px(ctx, cx - 6, cy - 11, 12, 4, OUT);
    px(ctx, cx - 5, cy - 10, 10, 2, TIT_L);
    px(ctx, cx - 3, cy - 10, 6, 1, healing ? EMER_L : EMER_M);

    // Main spherical white-titanium medical chassis
    px(ctx, cx - 8, cy - 7, 16, 14, OUT);
    px(ctx, cx - 7, cy - 8, 14, 16, OUT);
    px(ctx, cx - 7, cy - 6, 14, 12, TIT_M);
    px(ctx, cx - 6, cy - 7, 12, 14, TIT_L);
    px(ctx, cx - 5, cy - 7, 10, 3, WHT); // crisp specular dome highlight
    // Emerald lower belt seam
    px(ctx, cx - 6, cy + 4, 12, 2, EMER_D);
    px(ctx, cx - 4, cy + 4, 8, 1, EMER_M);

    // Dark recessed screen & iconic glowing emerald medical cross visor
    px(ctx, cx - 3, cy - 4, 9, 8, OUT);
    px(ctx, cx - 2, cy - 3, 7, 6, SD);
    // Medical cross (+)
    const crossCol = healing ? WHT : EMER_M;
    px(ctx, cx + 1, cy - 2, 2, 5, crossCol);
    px(ctx, cx - 1, cy - 1, 6, 2, crossCol);
    if (healing) {
      px(ctx, cx, cy - 3, 4, 6, EMER_L);
      px(ctx, cx + 1, cy - 2, 2, 4, WHT);
    } else {
      px(ctx, cx + 1, cy - 1, 2, 1, EMER_L);
    }

    // Articulated side repair emitter arms
    // Left stabilizer fin
    px(ctx, cx - 12, cy - 2, 5, 6, OUT);
    px(ctx, cx - 11, cy - 1, 3, 4, TIT_M);
    px(ctx, cx - 11, cy, 2, 2, EMER_M);
    // Right forward nano-beam emitter arm
    const armOut = healing ? 2 : 0;
    px(ctx, cx + 7, cy - 2, 6 + armOut, 6, OUT);
    px(ctx, cx + 8, cy - 1, 4 + armOut, 4, TIT_L);
    px(ctx, cx + 10 + armOut, cy - 1, 2, 4, healing ? WHT : EMER_M);
    if (healing) {
      // Glowing emerald nano-beam flare at emitter tip!
      px(ctx, cx + 13, cy - 4, 3, 10, EMER_M);
      px(ctx, cx + 14, cy - 2, 2, 6, EMER_L);
      px(ctx, cx + 14, cy, 2, 2, WHT);
    }

    // Bottom emerald hover jet
    const jetH = healing ? 5 : mode === 1 ? 4 : 3;
    px(ctx, cx - 3, cy + 8, 6, jetH, EMER_M);
    px(ctx, cx - 2, cy + 8, 4, Math.max(1, jetH - 1), EMER_L);
    px(ctx, cx - 1, cy + 8, 2, 1, WHT);
  });
}

/**
 * Boss CHIMERA-04 腐殖炼金母体 (64x64, grounded feet at y=63):
 * Massive bio-mechanical refinery behemoth with purple armored carapace, giant glowing claws
 * & toxic vat spine. Phase 2 ruptures dorsal reactor into blazing acid-green & magenta!
 * mode: 0..1 = idle heave (2 frames), 2 = reared-back roaring telegraph, 3 = lunging claw/lob attack.
 */
function bakeBossChimera(phase: 1 | 2, mode: number): EnemySpriteSet {
  return bakeEnemySpriteSet(64, 64, (ctx) => {
    const isP2 = phase === 2;
    const telegraph = mode === 2;
    const attack = mode === 3;
    const bob = mode === 1 ? 1 : telegraph ? -2 : 0;
    const shiftX = attack ? 3 : telegraph ? -2 : 0;

    const BIO_MAIN = isP2 ? MAG : ACID;
    const BIO_SEC = isP2 ? ACID : PURP;
    const BIO_DIM = isP2 ? MAG_D : ACID_D;

    // --- 1. DORSAL TOXIC VAT SPINE & RUPTURED REACTOR TUBES ---
    const vx = 10 + shiftX;
    const vy = 8 + bob;
    // Left bio-vat cylinder
    px(ctx, vx, vy + 4, 11, 18, OUT);
    px(ctx, vx + 1, vy + 5, 9, 16, SD);
    px(ctx, vx + 2, vy + 7, 7, 12, ACID_D);
    px(ctx, vx + 3, vy + 8, 5, 9, ACID);
    px(ctx, vx + 4, vy + 9, 2, 5, WHT);
    px(ctx, vx + 1, vy + 5, 9, 2, SL);
    // Center spine bio-reactor vat (ruptured & blazing in Phase 2!)
    px(ctx, vx + 11, vy, 14, 21, OUT);
    px(ctx, vx + 12, vy + 1, 12, 19, isP2 ? MAG_D : REF_D);
    px(ctx, vx + 14, vy + 3, 8, 15, BIO_MAIN);
    px(ctx, vx + 15, vy + 5, 6, 11, isP2 ? ACID : WHT);
    px(ctx, vx + 16, vy + 6, 4, 7, WHT);
    // Vent fumes during telegraph or Phase 2
    if (telegraph || isP2) {
      px(ctx, vx + 3, vy - 2, 4, 5, ACID);
      px(ctx, vx + 15, vy - 5, 6, 6, BIO_MAIN);
      px(ctx, vx + 17, vy - 4, 2, 4, WHT);
      px(ctx, vx + 26, vy - 1, 4, 4, BIO_SEC);
    }

    // --- 2. HEAVY QUAD-HYDRAULIC BEHEMOTH LEGS (anchored cleanly at y=63) ---
    // Back leg
    px(ctx, 9, 44, 14, 20, OUT);
    px(ctx, 10, 45, 12, 18, REF_D);
    px(ctx, 11, 46, 10, 14, REF_S);
    px(ctx, 12, 46, 6, 4, PURP);
    px(ctx, 8, 57, 16, 6, SM);
    px(ctx, 9, 58, 14, 2, SL);
    px(ctx, 19, 60, 4, 3, ACID); // front toe claw

    // Front massive leg
    px(ctx, 29 + shiftX, 44, 15, 20, OUT);
    px(ctx, 30 + shiftX, 45, 13, 18, REF_S);
    px(ctx, 32 + shiftX, 46, 9, 14, PURP_D);
    px(ctx, 33 + shiftX, 46, 7, 3, PURP_L);
    px(ctx, 28 + shiftX, 57, 17, 6, SL);
    px(ctx, 30 + shiftX, 58, 13, 2, RIM);
    px(ctx, 41 + shiftX, 60, 4, 3, BIO_MAIN);

    // --- 3. MASSIVE PURPLE-CARAPACE CHASSIS & BIO-FURNACE BELLY ---
    const tx = 11 + shiftX;
    const ty = 21 + bob;
    px(ctx, tx - 1, ty - 1, 38, 28, OUT);
    px(ctx, tx, ty, 36, 26, REF_D);
    px(ctx, tx + 2, ty + 2, 32, 22, REF_S);
    // Layered purple chitin-steel dorsal carapace plates
    px(ctx, tx + 3, ty + 1, 28, 9, PURP_D);
    px(ctx, tx + 5, ty + 1, 24, 5, PURP);
    px(ctx, tx + 7, ty + 1, 18, 2, PURP_L);
    // Ribbed armored belly & glowing alchemical core furnace
    px(ctx, tx + 10, ty + 12, 18, 11, OUT);
    px(ctx, tx + 11, ty + 13, 16, 9, BIO_DIM);
    px(ctx, tx + 13, ty + 14, 12, 7, BIO_MAIN);
    px(ctx, tx + 15, ty + 15, 8, 5, isP2 ? WHT : ACID);
    px(ctx, tx + 17, ty + 16, 4, 3, WHT);
    // Heavy vertical rib bars across furnace
    px(ctx, tx + 15, ty + 12, 2, 11, SD);
    px(ctx, tx + 21, ty + 12, 2, 11, SD);

    // Phase 2 ruptured magenta-acid fissures cracking across carapace
    if (isP2) {
      px(ctx, tx + 4, ty + 7, 8, 2, MAG);
      px(ctx, tx + 6, ty + 7, 4, 1, WHT);
      px(ctx, tx + 24, ty + 6, 8, 2, ACID);
      px(ctx, tx + 26, ty + 6, 4, 1, WHT);
    }

    // --- 4. FEROCIOUS BIO-SKULL HEAD & ROARING JAW ---
    const hx = 37 + shiftX;
    const hy = (telegraph ? 14 : 18) + bob;
    px(ctx, hx - 1, hy - 1, 19, 17, OUT);
    px(ctx, hx, hy, 17, 15, REF_D);
    px(ctx, hx + 1, hy + 1, 15, 11, REF_S);
    px(ctx, hx + 2, hy + 1, 12, 4, PURP);
    px(ctx, hx + 4, hy + 1, 9, 2, PURP_L);
    // Swept dorsal horns
    px(ctx, hx - 2, hy - 5, 6, 6, OUT);
    px(ctx, hx - 1, hy - 4, 4, 4, SL);
    px(ctx, hx, hy - 4, 2, 2, RIM);
    // Triple glowing predatory optics
    px(ctx, hx + 6, hy + 4, 9, 4, OUT);
    px(ctx, hx + 7, hy + 5, 3, 2, BIO_MAIN);
    px(ctx, hx + 11, hy + 5, 3, 2, telegraph ? WHT : BIO_MAIN);
    px(ctx, hx + 12, hy + 5, 1, 1, WHT);
    // Hinged roaring bio-acid maw
    const jawOpen = telegraph ? 5 : attack ? 4 : 2;
    px(ctx, hx + 5, hy + 10, 12, jawOpen + 3, OUT);
    px(ctx, hx + 6, hy + 10, 10, jawOpen, BIO_MAIN);
    px(ctx, hx + 8, hy + 11, 6, Math.max(1, jawOpen - 1), WHT);
    // Razor steel fangs
    px(ctx, hx + 7, hy + 10, 2, 2, WHT);
    px(ctx, hx + 11, hy + 10, 2, 2, WHT);
    px(ctx, hx + 14, hy + 10, 2, 2, WHT);

    // --- 5. GIANT GLOWING MUTAGENIC CLAWS ---
    if (attack) {
      // Massive forward lunging twin-claw cleave reaching x=63!
      px(ctx, 42, 31 + bob, 14, 11, OUT);
      px(ctx, 43, 32 + bob, 12, 9, PURP_D);
      px(ctx, 44, 32 + bob, 10, 3, PURP_L);
      // Giant blazing plasma-acid scythe claws
      px(ctx, 51, 26 + bob, 12, 4, BIO_MAIN);
      px(ctx, 54, 27 + bob, 8, 2, WHT);
      px(ctx, 53, 33 + bob, 11, 5, BIO_MAIN);
      px(ctx, 55, 34 + bob, 8, 2, WHT);
      px(ctx, 50, 41 + bob, 12, 4, ACID);
      px(ctx, 53, 42 + bob, 8, 2, WHT);
    } else if (telegraph) {
      // Reared-back glowing claws raised high ready to smash!
      px(ctx, 34, 26 + bob, 12, 11, OUT);
      px(ctx, 35, 27 + bob, 10, 9, PURP);
      px(ctx, 42, 20 + bob, 10, 5, BIO_MAIN);
      px(ctx, 44, 21 + bob, 7, 2, WHT);
      px(ctx, 44, 27 + bob, 11, 4, ACID);
      px(ctx, 46, 28 + bob, 7, 2, WHT);
    } else {
      // Heavy grounded-sweep predatory gauntlet claws
      const clawBob = mode === 1 ? 1 : 0;
      px(ctx, 38, 35 + bob + clawBob, 13, 12, OUT);
      px(ctx, 39, 36 + bob + clawBob, 11, 10, PURP_D);
      px(ctx, 40, 36 + bob + clawBob, 9, 3, PURP_L);
      // Triple curved glowing claws
      px(ctx, 48, 36 + bob + clawBob, 9, 3, BIO_MAIN);
      px(ctx, 50, 37 + bob + clawBob, 6, 1, WHT);
      px(ctx, 49, 41 + bob + clawBob, 10, 3, ACID);
      px(ctx, 51, 42 + bob + clawBob, 6, 1, WHT);
      px(ctx, 47, 46 + bob + clawBob, 8, 3, BIO_MAIN);
    }
  });
}

/**
 * Boss SERAPH-PRIME 零号炽天使 (64x64):
 * Majestic floating white-titanium & gold dual-blade cyber seraph mech.
 * Phase 1: pristine titanium + radiant gold halo & dual photon blades (+ iconic golden parry stance!).
 * Phase 2: unfurled blazing gold-crimson neon light wings!
 * mode: 0..1 = floating idle (2 frames), 2 = crossed-blade telegraph, 3 = sweeping crescent strike, 4 = golden parry guard (P1).
 */
function bakeBossSeraph(phase: 1 | 2, mode: number): EnemySpriteSet {
  return bakeEnemySpriteSet(64, 64, (ctx) => {
    const isP2 = phase === 2;
    const telegraph = mode === 2;
    const attack = mode === 3;
    const parry = mode === 4;
    const bob = mode === 1 ? 1 : 0;
    const wingPulse = mode === 1 || telegraph ? 2 : 0;

    const RADIANT = isP2 ? CRIM : GOLD;
    const RADIANT_SEC = isP2 ? GOLD : CYN;

    // --- 1. BLAZING SERAPHIC LIGHT WINGS (Compact feather fins in P1, FULL blazing gold-crimson neon wings in P2!) ---
    if (isP2) {
      // Left unfurled blazing neon seraph wing (3 feathered light tiers!)
      px(ctx, 1, 6 + bob - wingPulse, 20, 7, CRIM);
      px(ctx, 3, 7 + bob - wingPulse, 17, 4, GOLD);
      px(ctx, 6, 8 + bob - wingPulse, 13, 2, WHT);

      px(ctx, 2, 16 + bob, 19, 7, CRIM);
      px(ctx, 4, 17 + bob, 16, 4, GOLD);
      px(ctx, 7, 18 + bob, 12, 2, WHT);

      px(ctx, 4, 26 + bob + wingPulse, 16, 6, CRIM_D);
      px(ctx, 6, 27 + bob + wingPulse, 13, 4, CRIM);
      px(ctx, 9, 28 + bob + wingPulse, 9, 2, GOLD);

      // Right unfurled blazing neon seraph wing
      px(ctx, 43, 6 + bob - wingPulse, 20, 7, CRIM);
      px(ctx, 44, 7 + bob - wingPulse, 17, 4, GOLD);
      px(ctx, 45, 8 + bob - wingPulse, 13, 2, WHT);

      px(ctx, 43, 16 + bob, 19, 7, CRIM);
      px(ctx, 44, 17 + bob, 16, 4, GOLD);
      px(ctx, 45, 18 + bob, 12, 2, WHT);

      px(ctx, 44, 26 + bob + wingPulse, 16, 6, CRIM_D);
      px(ctx, 45, 27 + bob + wingPulse, 13, 4, CRIM);
      px(ctx, 46, 28 + bob + wingPulse, 9, 2, GOLD);
    } else {
      // Phase 1 folded white-titanium & gold dorsal seraph pinions
      px(ctx, 9, 12 + bob, 12, 18, OUT);
      px(ctx, 10, 13 + bob, 10, 16, TIT_M);
      px(ctx, 11, 13 + bob, 8, 4, TIT_L);
      px(ctx, 11, 18 + bob, 3, 10, GOLD);
      px(ctx, 12, 19 + bob, 1, 7, WHT);

      px(ctx, 43, 12 + bob, 12, 18, OUT);
      px(ctx, 44, 13 + bob, 10, 16, TIT_M);
      px(ctx, 45, 13 + bob, 8, 4, TIT_L);
      px(ctx, 50, 18 + bob, 3, 10, GOLD);
      px(ctx, 51, 19 + bob, 1, 7, WHT);
    }

    // --- 2. RADIANT FLOATING SERAPHIC HALO CROWN ---
    px(ctx, 21, 1 + bob, 22, 4, RADIANT);
    px(ctx, 23, 2 + bob, 18, 2, GOLD);
    px(ctx, 26, 2 + bob, 12, 1, WHT);

    // --- 3. FLOATING ARMORED SERAPH GREAVES & RADIANT THRUSTER TRAIL (to y=63) ---
    px(ctx, 21, 43 + bob, 8, 14, OUT);
    px(ctx, 22, 44 + bob, 6, 12, TIT_M);
    px(ctx, 23, 44 + bob, 4, 5, TIT_L);
    px(ctx, 23, 52 + bob, 4, 4, GOLD_D);

    px(ctx, 35, 43 + bob, 8, 14, OUT);
    px(ctx, 36, 44 + bob, 6, 12, TIT_L);
    px(ctx, 37, 44 + bob, 4, 5, WHT);
    px(ctx, 37, 52 + bob, 4, 4, GOLD);

    // Hover thruster light ribbon underneath
    const jetH = mode === 1 || telegraph ? 7 : 5;
    px(ctx, 23, 57, 4, jetH, RADIANT);
    px(ctx, 24, 57, 2, Math.max(2, jetH - 2), WHT);
    px(ctx, 37, 57, 4, jetH, RADIANT);
    px(ctx, 38, 57, 2, Math.max(2, jetH - 2), WHT);
    px(ctx, 29, 55, 6, Math.max(3, jetH), GOLD);

    // --- 4. SLEEK WHITE-TITANIUM & GOLD SERAPHIC TORSO ---
    px(ctx, 19, 17 + bob, 26, 27, OUT);
    px(ctx, 20, 18 + bob, 24, 25, TIT_D);
    px(ctx, 21, 19 + bob, 22, 22, TIT_M);
    // Sculpted white-titanium breastplate with crisp top speculars
    px(ctx, 22, 19 + bob, 20, 11, TIT_L);
    px(ctx, 24, 19 + bob, 16, 3, WHT);
    // Gold filigree chest trim & waist sash
    px(ctx, 22, 31 + bob, 20, 4, GOLD_D);
    px(ctx, 23, 32 + bob, 18, 2, GOLD);
    px(ctx, 28, 34 + bob, 8, 9, CRIM_D);
    px(ctx, 29, 35 + bob, 6, 7, CRIM);
    px(ctx, 31, 36 + bob, 2, 5, GOLD);

    // Glowing Angelic Core Reactor in sternum
    px(ctx, 28, 22 + bob, 8, 8, OUT);
    px(ctx, 29, 23 + bob, 6, 6, RADIANT);
    px(ctx, 30, 24 + bob, 4, 4, telegraph || parry ? WHT : GOLD);
    px(ctx, 31, 25 + bob, 2, 2, WHT);

    // Regal winged shoulder pauldrons
    px(ctx, 13, 17 + bob, 9, 10, OUT);
    px(ctx, 14, 18 + bob, 7, 8, TIT_L);
    px(ctx, 15, 18 + bob, 5, 2, WHT);
    px(ctx, 14, 23 + bob, 7, 2, GOLD);

    px(ctx, 42, 17 + bob, 9, 10, OUT);
    px(ctx, 43, 18 + bob, 7, 8, TIT_L);
    px(ctx, 44, 18 + bob, 5, 2, WHT);
    px(ctx, 43, 23 + bob, 7, 2, GOLD);

    // --- 5. SERAPHIC HELM & RADIANT CROSS VISOR ---
    px(ctx, 25, 6 + bob, 14, 12, OUT);
    px(ctx, 26, 7 + bob, 12, 10, TIT_M);
    px(ctx, 27, 7 + bob, 10, 5, TIT_L);
    px(ctx, 28, 7 + bob, 8, 2, WHT);
    // Gold forehead crest
    px(ctx, 30, 5 + bob, 4, 4, GOLD);
    px(ctx, 31, 5 + bob, 2, 2, WHT);
    // Glowing radiant visor eyes
    px(ctx, 27, 12 + bob, 10, 3, OUT);
    px(ctx, 28, 12 + bob, 8, 2, parry ? GOLD : telegraph ? WHT : RADIANT);
    px(ctx, 30, 12 + bob, 4, 2, WHT);

    // --- 6. DUAL RADIANT PHOTON BLADES (Idle / Telegraph / Attack / Golden Parry) ---
    if (parry) {
      // Iconic Golden Radiant Parry Guard Stance — crossed vertical golden plasma barrier in front!
      px(ctx, 46, 12 + bob, 7, 36, GOLD);
      px(ctx, 48, 14 + bob, 4, 32, WHT);
      px(ctx, 52, 18 + bob, 3, 24, GOLD_RIM);
      // Forward guarding titanium forearm & hilts
      px(ctx, 39, 25 + bob, 9, 7, OUT);
      px(ctx, 40, 26 + bob, 7, 5, TIT_L);
      px(ctx, 44, 24 + bob, 4, 9, GOLD);
      // Crossed radiant guard rays
      px(ctx, 42, 28 + bob, 16, 2, WHT);
    } else if (attack) {
      // Sweeping double-blade crescent strike reaching x=63!
      px(ctx, 42, 23 + bob, 10, 7, OUT);
      px(ctx, 43, 24 + bob, 8, 5, TIT_L);
      // Sweeping wide radiant slash crescent
      px(ctx, 47, 10 + bob, 10, 8, RADIANT);
      px(ctx, 51, 16 + bob, 11, 24, RADIANT);
      px(ctx, 48, 38 + bob, 12, 9, RADIANT_SEC);
      px(ctx, 53, 14 + bob, 6, 28, GOLD);
      px(ctx, 55, 16 + bob, 3, 24, WHT);
      // Off-hand trailing photon blade
      px(ctx, 10, 32 + bob, 12, 4, GOLD);
      px(ctx, 12, 33 + bob, 8, 2, WHT);
    } else if (telegraph) {
      // Crossed twin radiant blades charging in front of chest!
      for (let k = -10; k <= 10; k++) {
        px(ctx, 32 + k - 1, 28 + bob + k, 4, 3, RADIANT);
        px(ctx, 32 + k, 28 + bob + k, 2, 2, WHT);
        px(ctx, 32 + k - 1, 28 + bob - k, 4, 3, GOLD);
        px(ctx, 32 + k, 28 + bob - k, 2, 2, WHT);
      }
      // Blazing center charge flare
      px(ctx, 29, 25 + bob, 6, 6, WHT);
    } else {
      // Majestic idle dual-blade poise (left & right photon blades swept sleekly outward-down)
      // Left arm & photon blade
      px(ctx, 12, 27 + bob, 8, 10, OUT);
      px(ctx, 13, 28 + bob, 6, 8, TIT_L);
      px(ctx, 10, 36 + bob, 6, 15, RADIANT);
      px(ctx, 12, 37 + bob, 2, 13, WHT);
      // Right arm & photon blade
      px(ctx, 44, 27 + bob, 8, 10, OUT);
      px(ctx, 45, 28 + bob, 6, 8, TIT_L);
      px(ctx, 48, 35 + bob, 6, 17, GOLD);
      px(ctx, 50, 36 + bob, 2, 15, WHT);
      if (isP2) {
        px(ctx, 47, 36 + bob, 2, 15, CRIM);
      }
    }
  });
}

export function bakeAllEnemySprites(): BakedEnemySprites {
  return {
    stalkerWalk: [bakeScrapStalker(0), bakeScrapStalker(1), bakeScrapStalker(2)],
    stalkerTelegraph: bakeScrapStalker(3),
    stalkerLunge: bakeScrapStalker(4),

    droneHover: [bakeSniperDrone(0), bakeSniperDrone(1)],
    droneCharge: bakeSniperDrone(2),

    riotMarch: [bakeRiotEnforcer(0), bakeRiotEnforcer(1)],
    riotTelegraph: bakeRiotEnforcer(2),
    riotBash: bakeRiotEnforcer(3),
    riotStunned: bakeRiotEnforcer(4),

    acidBomberWalk: [bakeAcidBomber(0), bakeAcidBomber(1), bakeAcidBomber(2)],
    acidBomberTelegraph: bakeAcidBomber(3),
    acidBomberThrow: bakeAcidBomber(4),

    rollerPatrol: [bakeVoltaicRoller(0), bakeVoltaicRoller(1)],
    rollerCharge: bakeVoltaicRoller(2),
    rollerRoll: [
      bakeVoltaicRoller(3),
      bakeVoltaicRoller(4),
      bakeVoltaicRoller(5),
      bakeVoltaicRoller(6),
    ],
    rollerStunned: bakeVoltaicRoller(7),

    assassinIdle: [bakePhaseAssassin(0), bakePhaseAssassin(1), bakePhaseAssassin(2)],
    assassinTelegraph: bakePhaseAssassin(3),
    assassinSlash: bakePhaseAssassin(4),
    assassinBlink: bakePhaseAssassin(5),

    pylonHover: [bakeAegisPylon(0), bakeAegisPylon(1), bakeAegisPylon(2)],
    pylonPulse: bakeAegisPylon(3),

    bossP1Idle: [bakeBossV09(1, 0), bakeBossV09(1, 1)],
    bossP1Telegraph: bakeBossV09(1, 2),
    bossP1Attack: bakeBossV09(1, 3),

    bossP2Idle: [bakeBossV09(2, 0), bakeBossV09(2, 1)],
    bossP2Telegraph: bakeBossV09(2, 2),
    bossP2Attack: bakeBossV09(2, 3),

    // v5.0 Six New Biome Enemies
    sporeWalk: [bakeSporeKamikaze(0), bakeSporeKamikaze(1), bakeSporeKamikaze(2)],
    sporeSwell: bakeSporeKamikaze(3),
    sporeLaunched: bakeSporeKamikaze(4),

    purifierWalk: [bakeFlamePurifier(0), bakeFlamePurifier(1), bakeFlamePurifier(2)],
    purifierTelegraph: bakeFlamePurifier(3),
    purifierFlame: [bakeFlamePurifier(4), bakeFlamePurifier(5)],

    turretIdle: [bakeRailTurret(0), bakeRailTurret(1)],
    turretCharge: bakeRailTurret(2),
    turretFire: bakeRailTurret(3),

    roninIdle: [bakeCyberRonin(0), bakeCyberRonin(1), bakeCyberRonin(2)],
    roninParry: bakeCyberRonin(3),
    roninSlash: bakeCyberRonin(4),
    roninStunned: bakeCyberRonin(5),

    weaverHover: [bakeGravityWeaver(0), bakeGravityWeaver(1)],
    weaverCast: bakeGravityWeaver(2),

    medibotHover: [bakeNecrotechMedibot(0), bakeNecrotechMedibot(1)],
    medibotHeal: bakeNecrotechMedibot(2),

    // v5.0 Two New 64x64 Act Bosses
    chimeraP1Idle: [bakeBossChimera(1, 0), bakeBossChimera(1, 1)],
    chimeraP1Telegraph: bakeBossChimera(1, 2),
    chimeraP1Attack: bakeBossChimera(1, 3),
    chimeraP2Idle: [bakeBossChimera(2, 0), bakeBossChimera(2, 1)],
    chimeraP2Telegraph: bakeBossChimera(2, 2),
    chimeraP2Attack: bakeBossChimera(2, 3),

    seraphP1Idle: [bakeBossSeraph(1, 0), bakeBossSeraph(1, 1)],
    seraphP1Telegraph: bakeBossSeraph(1, 2),
    seraphP1Attack: bakeBossSeraph(1, 3),
    seraphP1Parry: bakeBossSeraph(1, 4),
    seraphP2Idle: [bakeBossSeraph(2, 0), bakeBossSeraph(2, 1)],
    seraphP2Telegraph: bakeBossSeraph(2, 2),
    seraphP2Attack: bakeBossSeraph(2, 3),
  };
}
