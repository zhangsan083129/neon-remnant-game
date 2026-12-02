import {
  BIOME_DEFS,
  BOSS_CHIMERA_CANISTER_CONFIG,
  CHEST_TIER_DEFS,
  DEFLECT_CAPACITOR_CONFIG,
  FROST_MATRIX_CONFIG,
  getComboRankTierDef,
  GRAVITY_WELL_CONFIG,
  JUICE,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  PALETTE,
  SLASH_TANGENT_ANGLES,
  TELEGRAPH_FLOORS,
} from '../core/Config';
import type { EventBus } from '../core/EventBus';
import type {
  AfterimageTint,
  AttackDirection,
  ChargeEvolutionLevel,
  ComboRank,
  Direction,
  PlayerPoseKey,
  PlayerSpriteProvider,
  SlashStyle,
} from '../types/game';
import {
  fillStarCross,
  renderSlashCuts,
  renderSlashes,
  type SlashArc,
  type SlashCut,
} from './SlashSmearRenderers';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  kind: 'pixel' | 'spark' | 'cross' | 'shard' | 'debris' | 'charge' | 'dust';
  shrink: boolean;
  rot: number;
  vrot: number;
  tx: number;
  ty: number;
  accel: number;
}

interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  text: string;
  color: string;
  font: string;
  life: number;
  maxLife: number;
}

interface DelayedSlashCut {
  active: boolean;
  delay: number;
  x: number;
  y: number;
  angle: number;
  length: number;
  color: string;
  life: number;
}

interface Afterimage {
  active: boolean;
  x: number;
  y: number;
  facing: Direction;
  pose: PlayerPoseKey;
  frameIndex: number;
  tint: AfterimageTint;
  scaleX: number;
  scaleY: number;
  tiltRad: number;
  initialAlpha: number;
  life: number;
  maxLife: number;
}

interface ShockwaveRing {
  active: boolean;
  x: number;
  y: number;
  startRadius: number;
  maxRadius: number;
  color: string;
  lineWidth: number;
  scaleY: number;
  life: number;
  maxLife: number;
}

interface HexRipple {
  active: boolean;
  x: number;
  y: number;
  facing: Direction;
  startRadius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
  shatter: boolean;
}

interface GroundCrack {
  active: boolean;
  x: number;
  y: number;
  facing: Direction;
  width: number;
  color: string;
  life: number;
  maxLife: number;
  /** Pre-allocated crack branch polylines: 6 branches * 4 floats (x1, y1, x2, y2) relative to (x, y) */
  segments: Float32Array;
  segmentCount: number;
}

interface LightningBolt {
  active: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
  pointCount: number;
  points: Float32Array; // interleaved x, y pairs (max 9 points -> 18 floats)
  jitterTimer: number;
}

interface StarFlare {
  active: boolean;
  x: number;
  y: number;
  armH: number;
  armV: number;
  diagLen: number;
  coreRadius: number;
  thickness: number;
  color: string;
  accentColor: string;
  rot: number;
  vrot: number;
  life: number;
  maxLife: number;
  kind: 'deflect' | 'sheathe' | 'draw' | 'swap' | 'charge' | 'morph';
}

interface AmbientRain {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  alpha: number;
  acid: boolean;
}

interface AmbientDust {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  phase: number;
}

const MAX_PARTICLES = 640;
const MAX_TEXTS = 64;
const MAX_SLASHES = 28;
const MAX_AFTERIMAGES = Math.max(48, JUICE.AFTERIMAGE_POOL_SIZE);
const MAX_RINGS = 40;
const MAX_HEX_RIPPLES = 16;
const MAX_SLASH_CUTS = 32;
const MAX_GROUND_CRACKS = 20;
const MAX_CRACK_SEGMENTS = 10;
const MAX_BOLTS = 32;
const MAX_BOLT_POINTS = 9;
const MAX_STAR_FLARES = 24;
const MAX_DELAYED_CUTS = 24;
const RAIN_COUNT = 64;
const DUST_COUNT = 36;

const SHIELD_BLUE = '#1EA7FF';
const HAMMER_ORANGE = '#FF6B00';
const HAMMER_GOLD = '#FFE066';
const SILVER_CYAN = '#D8FCFF';
const SLATE_DEPLETED_MID = '#889BB5';
const ICE_FROST = '#7FEFFF';
const ICE_FROST_DEEP = '#38B6FF';
const CANOPY_VIOLET = '#A855F7';
const ECHO_VIOLET = PALETTE.CHARGE_ECHO_VIOLET;
const FLASK_EMERALD = PALETTE.FLASK_EMERALD;
const STEAM_WHITE = '#DCEAF7';
const BIO_DARK_CRIMSON = BOSS_CHIMERA_CANISTER_CONFIG.BIOCORE_COLOR;
const BIO_CRIMSON_ACCENT = BOSS_CHIMERA_CANISTER_CONFIG.BIOCORE_ACCENT;
const DIM_CUT_BASE_ANGLES: readonly number[] = [-0.52, 0.62, -1.24, 0.14, 1.32, -0.88, 0.94, -0.18];
const HAMMER_DEBRIS_COLORS: readonly string[] = [
  PALETTE.RUST_BROWN,
  PALETTE.RUST_LIGHT,
  PALETTE.STEEL_LIGHT,
  PALETTE.RUST_DARK,
];
const ROCK_DEBRIS_COLORS: readonly string[] = [
  PALETTE.STEEL_DARK,
  PALETTE.STEEL_MID,
  PALETTE.RUST_DARK,
  PALETTE.RUST_BROWN,
  PALETTE.STEEL_LIGHT,
];
const SHIELD_SHARD_COLORS: readonly string[] = [
  SHIELD_BLUE,
  PALETTE.NEON_CYAN,
  PALETTE.WHITE,
  SHIELD_BLUE,
];
const POISE_SHARD_COLORS: readonly string[] = [
  HAMMER_GOLD,
  PALETTE.NEON_AMBER,
  PALETTE.WHITE,
  HAMMER_ORANGE,
];

function wrapCoord(v: number, min: number, span: number): number {
  const rel = (((v - min) % span) + span) % span;
  return min + rel;
}

function mirrorAngle(angle: number, facing: Direction): number {
  return facing > 0 ? angle : Math.PI - angle;
}

function tintToColor(tint: AfterimageTint): string {
  if (tint === 'magenta') return PALETTE.NEON_MAGENTA;
  if (tint === 'amber') return PALETTE.NEON_AMBER;
  return PALETTE.NEON_CYAN;
}

function comboRankToTier(rank: ComboRank | number): number {
  if (typeof rank === 'number') {
    if (!Number.isFinite(rank)) return 0;
    // Numeric tier: 0/1/2 (none/D/C) -> 0, 3 (B) -> 1, 4 (A) -> 2, 5+ (S) -> 3
    if (rank >= 5) return 3;
    if (rank >= 4) return 2;
    if (rank >= 3) return 1;
    return 0;
  }
  if (rank === 'S') return 3;
  if (rank === 'A') return 2;
  if (rank === 'B') return 1;
  return 0;
}

/**
 * Zero-GC object-pooled v1.5 VFX particle system, floating combat text renderer,
 * multi-layer Dead-Cells / Katana-ZERO neon slash smears, pre-allocated sprite afterimage pool,
 * directional tangent hit sparks, crit Slash Cut highlight lines, Riot Enforcer hexagonal shield
 * ripples & tumbling energy shards, floor fracture cracks, shockwave rings, jagged chain lightning,
 * and ambient wasteland diagonal acid-rain / cyber dust.
 *
 * Coordinate convention:
 * - `renderAmbient`, `renderAfterimages`, and `render` expect world-space transform
 *   (`ctx.translate(-cameraX, -cameraY)`) and use `(cameraX, cameraY)` for viewport wrapping / culling.
 */
export class ParticleSystem {
  private particles: Particle[];
  private texts: FloatingText[];
  private slashes: SlashArc[];
  private afterimages: Afterimage[];
  private rings: ShockwaveRing[];
  private hexRipples: HexRipple[];
  private slashCuts: SlashCut[];
  private groundCracks: GroundCrack[];
  private bolts: LightningBolt[];
  private starFlares: StarFlare[];
  private delayedCuts: DelayedSlashCut[];
  private rain: AmbientRain[];
  private dust: AmbientDust[];

  private particleCursor = 0;
  private textCursor = 0;
  private slashCursor = 0;
  private afterimageCursor = 0;
  private ringCursor = 0;
  private hexCursor = 0;
  private slashCutCursor = 0;
  private groundCrackCursor = 0;
  private boltCursor = 0;
  private starFlareCursor = 0;
  private delayedCutCursor = 0;

  private time = 0;
  private lastCameraX = 0;
  private lastCameraY = 0;
  private spriteProvider: PlayerSpriteProvider | null = null;
  private afterimagesRenderedThisFrame = false;
  private lastDrawFlashTime = -1;
  private lastDrawFlashX = 0;
  private lastDrawFlashY = 0;
  /** v7.0 Mirrored Deflect Capacitor cells so katana slash smears reflect active/depleted deflect sheen */
  private deflectCapacitorCells: number = DEFLECT_CAPACITOR_CONFIG.MAX_CELLS;
  /** v8.0 Action Combo Rank VFX linkage ('D'/'C'/'B'/'A'/'S' -> B/A/S auto-enhance katana slash arcs!) */
  private comboRank: ComboRank = '';
  private comboTier = 0;
  /** v7.0 Lightweight per-key timestamp dedup when dedicated events & enemy:attack_sfx co-fire */
  private lastVfxTimeByKey = new Map<string, number>();

  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus) {
    this.particles = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      gravity: 0,
      drag: 1,
      size: 2,
      color: PALETTE.NEON_CYAN,
      life: 0,
      maxLife: 0.3,
      kind: 'pixel',
      shrink: true,
      rot: 0,
      vrot: 0,
      tx: 0,
      ty: 0,
      accel: 0,
    }));

    this.texts = Array.from({ length: MAX_TEXTS }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: -36,
      text: '',
      color: PALETTE.TEXT_LIGHT,
      font: '9px monospace',
      life: 0,
      maxLife: 0.7,
    }));

    this.slashes = Array.from({ length: MAX_SLASHES }, () => ({
      active: false,
      x: 0,
      y: 0,
      facing: 1,
      style: 'blade_cleave_down',
      radius: 28,
      startAngle: -1.4,
      endAngle: 1.0,
      thickness: 8,
      color: PALETTE.NEON_CYAN,
      midColor: PALETTE.NEON_CYAN,
      coreColor: PALETTE.WHITE,
      life: 0,
      maxLife: 0.14,
      isCrit: false,
      parryReady: true,
      tangentAngle: 0,
      comboTier: 0,
      chargeLevel: 1,
    }));

    this.afterimages = Array.from({ length: MAX_AFTERIMAGES }, () => ({
      active: false,
      x: 0,
      y: 0,
      facing: 1,
      pose: 'dash',
      frameIndex: 0,
      tint: 'cyan',
      scaleX: 1,
      scaleY: 1,
      tiltRad: 0,
      initialAlpha: 0.7,
      life: 0,
      maxLife: JUICE.AFTERIMAGE_LIFE_MS / 1000,
    }));

    this.rings = Array.from({ length: MAX_RINGS }, () => ({
      active: false,
      x: 0,
      y: 0,
      startRadius: 4,
      maxRadius: 48,
      color: PALETTE.NEON_CYAN,
      lineWidth: 2,
      scaleY: 1,
      life: 0,
      maxLife: 0.28,
    }));

    this.hexRipples = Array.from({ length: MAX_HEX_RIPPLES }, () => ({
      active: false,
      x: 0,
      y: 0,
      facing: 1,
      startRadius: 4,
      maxRadius: 24,
      color: SHIELD_BLUE,
      life: 0,
      maxLife: 0.22,
      shatter: false,
    }));

    this.slashCuts = Array.from({ length: MAX_SLASH_CUTS }, () => ({
      active: false,
      x: 0,
      y: 0,
      angle: 0,
      length: 56,
      color: PALETTE.NEON_CYAN,
      life: 0,
      maxLife: 0.15,
    }));

    this.groundCracks = Array.from({ length: MAX_GROUND_CRACKS }, () => ({
      active: false,
      x: 0,
      y: 0,
      facing: 1,
      width: 52,
      color: PALETTE.NEON_AMBER,
      life: 0,
      maxLife: 0.55,
      segments: new Float32Array(MAX_CRACK_SEGMENTS * 4),
      segmentCount: 0,
    }));

    this.bolts = Array.from({ length: MAX_BOLTS }, () => ({
      active: false,
      x1: 0,
      y1: 0,
      x2: 0,
      y2: 0,
      color: PALETTE.NEON_CYAN,
      life: 0,
      maxLife: 0.18,
      pointCount: MAX_BOLT_POINTS,
      points: new Float32Array(MAX_BOLT_POINTS * 2),
      jitterTimer: 0,
    }));

    this.starFlares = Array.from({ length: MAX_STAR_FLARES }, () => ({
      active: false,
      x: 0,
      y: 0,
      armH: 20,
      armV: 16,
      diagLen: 0,
      coreRadius: 4,
      thickness: 2.5,
      color: PALETTE.NEON_CYAN,
      accentColor: PALETTE.NEON_MAGENTA,
      rot: 0,
      vrot: 0,
      life: 0,
      maxLife: 0.24,
      kind: 'sheathe',
    }));

    this.delayedCuts = Array.from({ length: MAX_DELAYED_CUTS }, () => ({
      active: false,
      delay: 0,
      x: 0,
      y: 0,
      angle: 0,
      length: 68,
      color: PALETTE.NEON_CYAN,
      life: 0.18,
    }));

    this.rain = Array.from({ length: RAIN_COUNT }, (_, i) => {
      const acid = i % 5 === 0;
      return {
        x: Math.random() * LOGICAL_WIDTH,
        y: Math.random() * LOGICAL_HEIGHT,
        vx: -55 - Math.random() * 35,
        vy: 230 + Math.random() * 120,
        len: 7 + Math.random() * 9,
        alpha: acid ? 0.24 : 0.15 + Math.random() * 0.12,
        acid,
      };
    });

    const dustPalette = [
      PALETTE.NEON_CYAN,
      PALETTE.NEON_AMBER,
      PALETTE.NEON_MAGENTA,
      PALETTE.ACID_GREEN,
    ];
    this.dust = Array.from({ length: DUST_COUNT }, (_, i) => ({
      x: Math.random() * LOGICAL_WIDTH,
      y: Math.random() * LOGICAL_HEIGHT,
      vx: -8 - Math.random() * 14,
      vy: -6 - Math.random() * 12,
      size: i % 4 === 0 ? 2 : 1,
      color: dustPalette[i % dustPalette.length],
      phase: Math.random() * Math.PI * 2,
    }));

    this.bindEvents(bus);
  }

  // ==========================================================================
  // PUBLIC LIFECYCLE & SPRITE PROVIDER BINDING
  // ==========================================================================

  public setSpriteProvider(provider: PlayerSpriteProvider): void {
    this.spriteProvider = provider;
  }

  /**
   * v8.0 Action Combo Rank VFX linkage:
   * Syncs the active Combo Rank (`'' | 'D' | 'C' | 'B' | 'A' | 'S'` or numeric tier `0..5`).
   * At `B / A / S` rank, normal blade slash arcs automatically layer wider violet-cyan chromatic
   * edge dispersion, blade-tip electric arc particles, and extra motion afterimages!
   * (Also auto-synced from `combat:combo_change` / `combat:combo_rank_up` / `combat:combo_shatter`.)
   */
  public setComboRank(rank: ComboRank | number): void {
    if (typeof rank === 'string') {
      this.comboRank = rank;
    } else {
      const n = Math.floor(rank);
      this.comboRank = n >= 5 ? 'S' : n >= 4 ? 'A' : n >= 3 ? 'B' : n >= 2 ? 'C' : n >= 1 ? 'D' : '';
    }
    this.comboTier = comboRankToTier(rank);
  }

  public getComboRank(): ComboRank {
    return this.comboRank;
  }

  public update(dt: number, cameraX: number, cameraY: number): void {
    const clampedDt = Math.max(0, Math.min(dt, 0.05));
    this.time += clampedDt;
    this.lastCameraX = cameraX;
    this.lastCameraY = cameraY;

    // 1. Ambient diagonal acid rain & floating cyber dust wrapped around camera viewport
    for (let i = 0; i < this.rain.length; i++) {
      const r = this.rain[i];
      r.x = wrapCoord(r.x + r.vx * clampedDt, cameraX - 24, LOGICAL_WIDTH + 48);
      r.y = wrapCoord(r.y + r.vy * clampedDt, cameraY - 24, LOGICAL_HEIGHT + 48);
    }

    for (let i = 0; i < this.dust.length; i++) {
      const d = this.dust[i];
      d.x = wrapCoord(
        d.x + (d.vx + Math.sin(this.time * 1.4 + d.phase) * 6) * clampedDt,
        cameraX - 16,
        LOGICAL_WIDTH + 32,
      );
      d.y = wrapCoord(d.y + d.vy * clampedDt, cameraY - 16, LOGICAL_HEIGHT + 32);
    }

    // 2. Pooled particles (including centripetal charge sparks & tumbling shards)
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= clampedDt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }

      if (p.kind === 'charge') {
        const dx = p.tx - p.x;
        const dy = p.ty - p.y;
        const distSq = dx * dx + dy * dy;
        if (distSq <= 9) {
          p.active = false;
          continue;
        }
        const invDist = 1 / Math.sqrt(distSq);
        const nx = dx * invDist;
        const ny = dy * invDist;
        p.vx += nx * p.accel * clampedDt;
        p.vy += ny * p.accel * clampedDt;
        // Optional tangential centripetal swirl (p.vrot !== 0 for v3.0 blade_charge & hammer_overcharge)
        if (p.vrot !== 0) {
          p.vx += -ny * p.vrot * clampedDt;
          p.vy += nx * p.vrot * clampedDt;
          const damp = Math.pow(0.95, clampedDt * 60);
          p.vx *= damp;
          p.vy *= damp;
        }
        p.x += p.vx * clampedDt;
        p.y += p.vy * clampedDt;
        continue;
      }

      p.vy += p.gravity * clampedDt;
      if (p.drag < 1) {
        const damp = Math.pow(p.drag, clampedDt * 60);
        p.vx *= damp;
        p.vy *= damp;
      }
      p.x += p.vx * clampedDt;
      p.y += p.vy * clampedDt;
      if (p.vrot !== 0) {
        p.rot += p.vrot * clampedDt;
      }
    }

    // 3. Floating damage / status numbers
    for (let i = 0; i < this.texts.length; i++) {
      const t = this.texts[i];
      if (!t.active) continue;
      t.life -= clampedDt;
      if (t.life <= 0) {
        t.active = false;
        continue;
      }
      t.x += t.vx * clampedDt;
      t.y += t.vy * clampedDt;
      t.vy *= Math.pow(0.92, clampedDt * 60);
      t.vx *= Math.pow(0.9, clampedDt * 60);
    }

    // 4. Multi-layer neon slash smears
    for (let i = 0; i < this.slashes.length; i++) {
      const s = this.slashes[i];
      if (!s.active) continue;
      s.life -= clampedDt;
      if (s.life <= 0) s.active = false;
    }

    // 5. Sprite-pose afterimage pool
    for (let i = 0; i < this.afterimages.length; i++) {
      const a = this.afterimages[i];
      if (!a.active) continue;
      a.life -= clampedDt;
      if (a.life <= 0) a.active = false;
    }

    // 6. Expanding shockwave rings (circular & elliptical thruster waves)
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (!r.active) continue;
      r.life -= clampedDt;
      if (r.life <= 0) r.active = false;
    }

    // 7. Riot Enforcer hexagonal shield ripples
    for (let i = 0; i < this.hexRipples.length; i++) {
      const h = this.hexRipples[i];
      if (!h.active) continue;
      h.life -= clampedDt;
      if (h.life <= 0) h.active = false;
    }

    // 8. Crit / finisher piercing Slash Cut lines
    for (let i = 0; i < this.slashCuts.length; i++) {
      const c = this.slashCuts[i];
      if (!c.active) continue;
      c.life -= clampedDt;
      if (c.life <= 0) c.active = false;
    }

    // 9. Floor fracture cracks from rail hammer slams
    for (let i = 0; i < this.groundCracks.length; i++) {
      const gc = this.groundCracks[i];
      if (!gc.active) continue;
      gc.life -= clampedDt;
      if (gc.life <= 0) gc.active = false;
    }

    // 10. Jagged chain-lightning bolts
    for (let i = 0; i < this.bolts.length; i++) {
      const b = this.bolts[i];
      if (!b.active) continue;
      b.life -= clampedDt;
      if (b.life <= 0) {
        b.active = false;
        continue;
      }
      b.jitterTimer -= clampedDt;
      if (b.jitterTimer <= 0) {
        b.jitterTimer = 0.04;
        this.rebuildBoltPoints(b);
      }
    }

    // 11. Katana bullet-deflect 4-point star flares & scabbard tsuba glints
    for (let i = 0; i < this.starFlares.length; i++) {
      const sf = this.starFlares[i];
      if (!sf.active) continue;
      sf.life -= clampedDt;
      if (sf.life <= 0) {
        sf.active = false;
        continue;
      }
      if (sf.vrot !== 0) {
        sf.rot += sf.vrot * clampedDt;
      }
    }

    // 12. v8.0 Delayed dimensional slash cuts (Blade Hit 5 finisher & Lv.3 Cleave residual lines)
    for (let i = 0; i < this.delayedCuts.length; i++) {
      const dc = this.delayedCuts[i];
      if (!dc.active) continue;
      dc.delay -= clampedDt;
      if (dc.delay <= 0) {
        dc.active = false;
        this.spawnSlashCut(dc.x, dc.y, dc.angle, dc.length, dc.color, dc.life, true);
        this.spawnBurst(dc.x, dc.y, 4, dc.color, 95, 220, dc.angle, 0.55, 'spark', 45, 0.16);
        this.spawnBurst(dc.x, dc.y, 2, PALETTE.WHITE, 120, 260, dc.angle, 0.35, 'spark', 30, 0.12);
      }
    }
  }

  public renderAmbient(
    ctx: CanvasRenderingContext2D,
    cameraX: number,
    cameraY: number,
  ): void {
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    const minX = cameraX - 24;
    const maxX = cameraX + LOGICAL_WIDTH + 24;
    const minY = cameraY - 24;
    const maxY = cameraY + LOGICAL_HEIGHT + 24;

    // Diagonal acid-rain streaks
    ctx.lineWidth = 1;
    for (let i = 0; i < this.rain.length; i++) {
      const r = this.rain[i];
      if (r.x < minX || r.x > maxX || r.y < minY || r.y > maxY) continue;
      ctx.strokeStyle = r.acid ? PALETTE.ACID_GREEN : PALETTE.NEON_CYAN;
      ctx.globalAlpha = r.alpha;
      const dx = (r.vx / r.vy) * r.len;
      ctx.beginPath();
      ctx.moveTo(Math.round(r.x), Math.round(r.y));
      ctx.lineTo(Math.round(r.x + dx), Math.round(r.y + r.len));
      ctx.stroke();
    }

    // Floating cyber dust motes
    for (let i = 0; i < this.dust.length; i++) {
      const d = this.dust[i];
      if (d.x < minX || d.x > maxX || d.y < minY || d.y > maxY) continue;
      const twinkle = 0.25 + 0.4 * (0.5 + 0.5 * Math.sin(this.time * 3 + d.phase));
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = d.color;
      ctx.fillRect(Math.round(d.x), Math.round(d.y), d.size, d.size);
    }

    ctx.restore();
  }

  /**
   * Renders pre-allocated sprite-pose afterimages (intended to be called right BEFORE
   * `sprites.renderPlayer` so ghosts trail cleanly behind the player).
   * If not called separately during a frame, `render()` invokes it automatically as a fallback.
   */
  public renderAfterimages(
    ctx: CanvasRenderingContext2D,
    cameraX: number,
    cameraY: number,
  ): void {
    this.drawAfterimagesInternal(ctx, cameraX, cameraY);
    this.afterimagesRenderedThisFrame = true;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    cameraX: number,
    cameraY: number,
  ): void {
    // Fallback render if caller didn't invoke renderAfterimages separately before player
    if (!this.afterimagesRenderedThisFrame) {
      this.drawAfterimagesInternal(ctx, cameraX, cameraY);
    }
    this.afterimagesRenderedThisFrame = false;

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    const cullMargin = 152;
    const minX = cameraX - cullMargin;
    const maxX = cameraX + LOGICAL_WIDTH + cullMargin;
    const minY = cameraY - cullMargin;
    const maxY = cameraY + LOGICAL_HEIGHT + cullMargin;

    // 1. Floor fracture cracks (under combat particles & slashes)
    this.renderGroundCracks(ctx, minX, maxX, minY, maxY);

    // 2. Expanding shockwave rings & horizontal double-jump thruster waves
    this.renderRings(ctx, minX, maxX, minY, maxY);

    // 3. Riot Enforcer hexagonal shield ripples
    this.renderHexRipples(ctx, minX, maxX, minY, maxY);

    // 4. Multi-layer Katana ZERO neon weapon smear arcs & piercing Iai beams
    renderSlashes(ctx, this.slashes, this.time, minX, maxX, minY, maxY);

    // 5. Crit / finisher / dash-slash piercing Slash Cut lines
    renderSlashCuts(ctx, this.slashCuts, minX, maxX, minY, maxY);

    // 6. Jagged chain-lightning bolts
    this.renderBolts(ctx);

    // 7. Pixel particles, directional sparks, tumbling shield shards, iron debris & charge arcs
    this.renderParticles(ctx, minX, maxX, minY, maxY);

    // 8. High-contrast 4-point specular star flares (bullet deflection & scabbard sheathe glint)
    this.renderStarFlares(ctx, minX, maxX, minY, maxY);

    // Note (v2.0): Low-res 640x360 floating text rendering (`this.texts`) is intentionally disabled;
    // `HighDpiOverlay` renders all combat damage numbers & callouts at native HiDPI crispness.

    ctx.restore();
  }

  public clear(): void {
    for (let i = 0; i < this.particles.length; i++) this.particles[i].active = false;
    for (let i = 0; i < this.texts.length; i++) this.texts[i].active = false;
    for (let i = 0; i < this.slashes.length; i++) this.slashes[i].active = false;
    for (let i = 0; i < this.afterimages.length; i++) this.afterimages[i].active = false;
    for (let i = 0; i < this.rings.length; i++) this.rings[i].active = false;
    for (let i = 0; i < this.hexRipples.length; i++) this.hexRipples[i].active = false;
    for (let i = 0; i < this.slashCuts.length; i++) this.slashCuts[i].active = false;
    for (let i = 0; i < this.groundCracks.length; i++) this.groundCracks[i].active = false;
    for (let i = 0; i < this.bolts.length; i++) this.bolts[i].active = false;
    for (let i = 0; i < this.starFlares.length; i++) this.starFlares[i].active = false;
    for (let i = 0; i < this.delayedCuts.length; i++) this.delayedCuts[i].active = false;
    this.afterimagesRenderedThisFrame = false;
    this.lastDrawFlashTime = -1;
    this.deflectCapacitorCells = DEFLECT_CAPACITOR_CONFIG.MAX_CELLS;
    this.comboRank = '';
    this.comboTier = 0;
    this.lastVfxTimeByKey.clear();
  }

  public destroy(): void {
    for (let i = 0; i < this.unsubscribers.length; i++) {
      this.unsubscribers[i]();
    }
    this.unsubscribers.length = 0;
    this.spriteProvider = null;
    this.clear();
  }

  // ==========================================================================
  // RENDER PASS HELPERS
  // ==========================================================================

  private drawAfterimagesInternal(
    ctx: CanvasRenderingContext2D,
    cameraX: number,
    cameraY: number,
  ): void {
    // v2.0 64x48 cyber-samurai frames need >= 72px margin (80px handles squash/stretch & tilt cleanly)
    const afterimageMargin = 80;
    const minX = cameraX - afterimageMargin;
    const maxX = cameraX + LOGICAL_WIDTH + afterimageMargin;
    const minY = cameraY - afterimageMargin;
    const maxY = cameraY + LOGICAL_HEIGHT + afterimageMargin;

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    for (let i = 0; i < this.afterimages.length; i++) {
      const a = this.afterimages[i];
      if (!a.active) continue;
      if (a.x < minX || a.x > maxX || a.y < minY || a.y > maxY) continue;

      const ratio = Math.max(0, a.life / a.maxLife);
      const alpha = a.initialAlpha * Math.pow(ratio, 1.3);
      if (alpha <= 0.01) continue;

      ctx.save();
      ctx.translate(Math.round(a.x), Math.round(a.y));
      if (a.tiltRad !== 0) {
        ctx.rotate(a.tiltRad);
      }
      ctx.scale(a.facing * a.scaleX, a.scaleY);
      ctx.globalAlpha = alpha;

      if (this.spriteProvider) {
        const frame = this.spriteProvider.getPlayerTintedFrame(
          a.pose,
          a.frameIndex,
          a.tint,
        );
        ctx.drawImage(frame, -Math.round(frame.width * 0.5), -frame.height);
      } else {
        // Crisp pixel fallback silhouette anchored at bottom-center feet pivot (0, 0)
        const tintColor = tintToColor(a.tint);
        ctx.fillStyle = tintColor;
        // Head + cyber hood
        ctx.fillRect(-3, -27, 8, 7);
        // Coat & aerodynamic torso strips
        ctx.fillRect(-9, -20, 16, 4);
        ctx.fillRect(-11, -15, 17, 4);
        ctx.fillRect(-7, -10, 13, 4);
        // Boots anchored cleanly at y = 0
        ctx.fillRect(-7, -5, 5, 5);
        ctx.fillRect(2, -5, 5, 5);
        // Bright visor glint
        ctx.fillStyle = PALETTE.WHITE;
        ctx.globalAlpha = Math.min(1, alpha * 1.3);
        ctx.fillRect(1, -24, 4, 2);
      }

      ctx.restore();
    }

    ctx.restore();
  }

  private renderGroundCracks(
    ctx: CanvasRenderingContext2D,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
  ): void {
    for (let i = 0; i < this.groundCracks.length; i++) {
      const gc = this.groundCracks[i];
      if (!gc.active) continue;
      if (gc.x < minX || gc.x > maxX || gc.y < minY || gc.y > maxY) continue;

      const ratio = Math.max(0, gc.life / gc.maxLife);
      const elapsed = gc.maxLife - gc.life;
      const expand = Math.min(1, elapsed / 0.065);
      const fadeAlpha = Math.min(1, ratio * 1.45);
      const ox = Math.round(gc.x);
      const oy = Math.round(gc.y);

      ctx.save();
      ctx.translate(ox, oy);

      // 1. Dark fractured surface trench
      ctx.strokeStyle = PALETTE.BLACK;
      ctx.globalAlpha = fadeAlpha * 0.9;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let s = 0; s < gc.segmentCount; s++) {
        const idx = s * 4;
        const x1 = gc.segments[idx] * expand;
        const y1 = gc.segments[idx + 1] * expand;
        const x2 = gc.segments[idx + 2] * expand;
        const y2 = gc.segments[idx + 3] * expand;
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
      }
      ctx.stroke();

      // 2. Outer amber/orange thermal fissure glow
      ctx.strokeStyle = HAMMER_ORANGE;
      ctx.globalAlpha = fadeAlpha * 0.45;
      ctx.lineWidth = 4;
      ctx.stroke();

      // 3. Vivid glowing energy cracks
      ctx.strokeStyle = gc.color;
      ctx.globalAlpha = fadeAlpha * 0.95;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // 4. White-hot core at epicenter during early impact frames
      if (ratio > 0.45) {
        const hotAlpha = (ratio - 0.45) / 0.55;
        ctx.strokeStyle = PALETTE.WHITE;
        ctx.globalAlpha = hotAlpha * 0.92;
        ctx.lineWidth = 1;
        ctx.beginPath();
        const coreCount = Math.min(gc.segmentCount, 5);
        for (let s = 0; s < coreCount; s++) {
          const idx = s * 4;
          ctx.moveTo(gc.segments[idx] * expand * 0.75, gc.segments[idx + 1] * expand * 0.75);
          ctx.lineTo(gc.segments[idx + 2] * expand * 0.75, gc.segments[idx + 3] * expand * 0.75);
        }
        ctx.stroke();

        // Impact crater flash bar on floor surface
        ctx.fillStyle = PALETTE.WHITE;
        ctx.globalAlpha = hotAlpha * 0.85;
        const flashW = Math.round(14 * hotAlpha);
        ctx.fillRect(-Math.round(flashW * 0.5), -1, flashW, 2);
      }

      ctx.restore();
    }
  }

  private renderRings(
    ctx: CanvasRenderingContext2D,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
  ): void {
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (!r.active) continue;
      if (r.x < minX || r.x > maxX || r.y < minY || r.y > maxY) continue;

      const t = 1 - Math.max(0, r.life / r.maxLife);
      const eased = 1 - (1 - t) * (1 - t);
      const radius = r.startRadius + (r.maxRadius - r.startRadius) * eased;
      const radiusY = Math.max(1, radius * r.scaleY);
      const alpha = Math.max(0, 1 - t);
      const rx = Math.round(r.x);
      const ry = Math.round(r.y);

      ctx.save();
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = alpha * 0.35;
      ctx.lineWidth = r.lineWidth + 3;
      ctx.beginPath();
      ctx.ellipse(rx, ry, radius, radiusY, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = alpha * 0.94;
      ctx.lineWidth = Math.max(1, r.lineWidth * (1 - t * 0.48));
      ctx.beginPath();
      ctx.ellipse(rx, ry, radius, radiusY, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = PALETTE.WHITE;
      ctx.globalAlpha = alpha * 0.7;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(
        rx,
        ry,
        Math.max(1, radius - 1),
        Math.max(1, radiusY - 0.6),
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderHexRipples(
    ctx: CanvasRenderingContext2D,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
  ): void {
    for (let i = 0; i < this.hexRipples.length; i++) {
      const h = this.hexRipples[i];
      if (!h.active) continue;
      if (h.x < minX || h.x > maxX || h.y < minY || h.y > maxY) continue;

      const t = 1 - Math.max(0, h.life / h.maxLife);
      const eased = 1 - (1 - t) * (1 - t);
      const rad = h.startRadius + (h.maxRadius - h.startRadius) * eased;
      const alpha = Math.max(0, 1 - t);
      const hx = Math.round(h.x);
      const hy = Math.round(h.y);

      ctx.save();
      ctx.translate(hx, hy);
      // Slight vertical stretch aligns with tall riot barrier plane
      ctx.scale(h.shatter ? 1.0 : 0.82, 1.08);

      // 1. Translucent electric-blue barrier fill pulse
      ctx.fillStyle = h.color;
      ctx.globalAlpha = alpha * (h.shatter ? 0.28 : 0.22);
      this.traceHexPath(ctx, rad);
      ctx.fill();

      // 2. Wide outer electric-blue glow ring
      ctx.strokeStyle = h.color;
      ctx.globalAlpha = alpha * 0.45;
      ctx.lineWidth = h.shatter ? 5 : 4;
      this.traceHexPath(ctx, rad);
      ctx.stroke();

      // 3. Crisp neon cyan hexagon rim
      ctx.strokeStyle = PALETTE.NEON_CYAN;
      ctx.globalAlpha = alpha * 0.95;
      ctx.lineWidth = h.shatter ? 2 : 1.6;
      this.traceHexPath(ctx, rad);
      ctx.stroke();

      // 4. Inner concentric honeycomb echo hex + fracture spokes
      const innerRad = rad * 0.56;
      if (innerRad > 2) {
        ctx.strokeStyle = PALETTE.WHITE;
        ctx.globalAlpha = alpha * 0.8;
        ctx.lineWidth = 1;
        this.traceHexPath(ctx, innerRad);
        ctx.stroke();

        // Honeycomb radial node struts
        ctx.strokeStyle = PALETTE.NEON_CYAN;
        ctx.globalAlpha = alpha * 0.55;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = (k * Math.PI) / 3 + Math.PI / 6;
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          ctx.moveTo(ca * innerRad, sa * innerRad);
          ctx.lineTo(ca * rad, sa * rad);
        }
        ctx.stroke();
      }

      // 5. Crisp white flash core on initial contact frame
      if (t < 0.3) {
        const coreA = 1 - t / 0.3;
        ctx.fillStyle = PALETTE.WHITE;
        ctx.globalAlpha = coreA * 0.9;
        this.traceHexPath(ctx, 4.5 * coreA + 1.5);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  private traceHexPath(ctx: CanvasRenderingContext2D, radius: number): void {
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const ang = (k * Math.PI) / 3 + Math.PI / 6;
      const vx = Math.cos(ang) * radius;
      const vy = Math.sin(ang) * radius;
      if (k === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
  }

  private renderBolts(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < this.bolts.length; i++) {
      const b = this.bolts[i];
      if (!b.active) continue;
      const ratio = Math.max(0, b.life / b.maxLife);

      ctx.save();
      ctx.lineJoin = 'miter';

      // Outer electric glow
      ctx.strokeStyle = b.color;
      ctx.globalAlpha = ratio * 0.4;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(b.points[0], b.points[1]);
      for (let p = 1; p < b.pointCount; p++) {
        ctx.lineTo(b.points[p * 2], b.points[p * 2 + 1]);
      }
      ctx.stroke();

      // Sharp neon bolt
      ctx.globalAlpha = ratio;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Hot white inner core
      ctx.strokeStyle = PALETTE.WHITE;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderParticles(
    ctx: CanvasRenderingContext2D,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
  ): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      if (p.x < minX || p.x > maxX || p.y < minY || p.y > maxY) continue;
      const ratio = Math.max(0, p.life / p.maxLife);

      if (p.kind === 'spark') {
        const pxX = Math.round(p.x);
        const pxY = Math.round(p.y);
        const tailScale = 0.032;
        const tx = Math.round(p.x - p.vx * tailScale);
        const ty = Math.round(p.y - p.vy * tailScale);

        ctx.globalAlpha = Math.min(1, ratio * 1.35);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, p.size * 0.72);
        ctx.beginPath();
        ctx.moveTo(pxX, pxY);
        ctx.lineTo(tx, ty);
        ctx.stroke();

        // Crisp hot tip pixel on fresh high-speed sparks
        if (ratio > 0.35) {
          ctx.fillStyle = PALETTE.WHITE;
          ctx.globalAlpha = ratio;
          ctx.fillRect(pxX, pxY, 1, 1);
        }
      } else if (p.kind === 'charge') {
        // Centripetal amber electric arc spark accelerating inward toward hammer head
        const pxX = Math.round(p.x);
        const pxY = Math.round(p.y);
        const dx = p.tx - p.x;
        const dy = p.ty - p.y;
        const dist = Math.max(1, Math.hypot(dx, dy));
        const segLen = Math.min(dist, 5 + p.size * 2);
        const nx = dx / dist;
        const ny = dy / dist;
        const ex = Math.round(p.x + nx * segLen);
        const ey = Math.round(p.y + ny * segLen);
        // Subtle 1px electric kink midpoint
        const midX = Math.round((pxX + ex) * 0.5 - ny * 1.5);
        const midY = Math.round((pxY + ey) * 0.5 + nx * 1.5);

        ctx.globalAlpha = Math.min(1, ratio * 1.4);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(pxX, pxY);
        ctx.lineTo(midX, midY);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        ctx.fillStyle = PALETTE.WHITE;
        ctx.fillRect(ex, ey, 1, 1);
      } else if (p.kind === 'shard') {
        // Tumbling angular glowing energy shield shard
        const s = p.size * (0.45 + 0.55 * ratio);
        ctx.save();
        ctx.translate(Math.round(p.x), Math.round(p.y));
        ctx.rotate(p.rot);

        ctx.globalAlpha = Math.min(1, ratio * 1.3);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(s * 1.35, 0);
        ctx.lineTo(-s * 0.5, -s * 0.85);
        ctx.lineTo(-s * 1.1, s * 0.3);
        ctx.lineTo(s * 0.1, s * 0.9);
        ctx.closePath();
        ctx.fill();

        // Crisp bright white specular facet on tumbling shard
        ctx.strokeStyle = PALETTE.WHITE;
        ctx.globalAlpha = Math.min(1, ratio * 1.1);
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(s * 1.35, 0);
        ctx.lineTo(-s * 0.5, -s * 0.85);
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'debris') {
        // Tumbling chunky rusty iron / steel debris piece
        const w = Math.max(2, Math.round(p.size));
        const h = Math.max(1, Math.round(p.size * 0.65));
        ctx.save();
        ctx.translate(Math.round(p.x), Math.round(p.y));
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.min(1, ratio * 1.5);
        ctx.fillStyle = PALETTE.BLACK;
        ctx.fillRect(-Math.round(w * 0.5) - 1, -Math.round(h * 0.5) - 1, w + 2, h + 2);
        ctx.fillStyle = p.color;
        ctx.fillRect(-Math.round(w * 0.5), -Math.round(h * 0.5), w, h);
        ctx.restore();
      } else if (p.kind === 'dust') {
        const sz = Math.max(1, Math.round(p.size * (0.55 + 0.65 * (1 - ratio))));
        ctx.globalAlpha = ratio * 0.72;
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x - sz * 0.5), Math.round(p.y - sz * 0.5), sz, sz);
      } else if (p.kind === 'cross') {
        const s = Math.max(1, Math.round(p.size));
        const cx = Math.round(p.x);
        const cy = Math.round(p.y);
        ctx.globalAlpha = Math.min(1, ratio * 1.35);
        ctx.fillStyle = p.color;
        ctx.fillRect(cx - s, cy, s * 2 + 1, 1);
        ctx.fillRect(cx, cy - s, 1, s * 2 + 1);
      } else {
        const sz = p.shrink
          ? Math.max(1, Math.round(p.size * (0.35 + 0.65 * ratio)))
          : p.size;
        ctx.globalAlpha = Math.min(1, ratio * 1.35);
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x - sz * 0.5), Math.round(p.y - sz * 0.5), sz, sz);
      }
    }
  }

  private renderStarFlares(
    ctx: CanvasRenderingContext2D,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
  ): void {
    for (let i = 0; i < this.starFlares.length; i++) {
      const sf = this.starFlares[i];
      if (!sf.active) continue;
      if (sf.x < minX || sf.x > maxX || sf.y < minY || sf.y > maxY) continue;

      const ratio = Math.max(0, sf.life / sf.maxLife);
      const t = 1 - ratio;
      const isSheathe = sf.kind === 'sheathe';
      const isDraw = sf.kind === 'draw';
      const isSwap = sf.kind === 'swap';
      const isCharge = sf.kind === 'charge';
      const isMorph = sf.kind === 'morph';

      // Explosive pop-in followed by crisp needle contraction
      const peakT = isSheathe ? 0.2 : isDraw || isCharge || isMorph ? 0.14 : isSwap ? 0.16 : 0.15;
      const shrinkAmount = isSheathe ? 0.85 : isDraw || isCharge ? 0.76 : isSwap || isMorph ? 0.8 : 0.55;
      const lengthScale =
        t < peakT
          ? 0.25 + (t / peakT) * 0.9
          : 1.15 - ((t - peakT) / (1 - peakT)) * shrinkAmount;
      const thickScale = Math.pow(ratio, isSheathe || isSwap ? 1.2 : 1.35);
      const alpha = Math.min(1, ratio * (isSheathe || isDraw || isCharge ? 1.55 : 1.45));

      const armH = sf.armH * lengthScale;
      const armV = sf.armV * lengthScale;
      const halfThick = Math.max(0.55, sf.thickness * thickScale);

      ctx.save();
      ctx.translate(Math.round(sf.x), Math.round(sf.y));
      if (sf.rot !== 0) {
        ctx.rotate(sf.rot);
      }

      // 1. Soft specular halo circle at star center
      const haloR = sf.coreRadius * (0.45 + 0.85 * ratio);
      if (haloR > 0.6) {
        ctx.fillStyle = sf.color;
        ctx.globalAlpha = alpha * (isSheathe || isSwap ? 0.36 : 0.44);
        ctx.beginPath();
        ctx.arc(0, 0, haloR * 1.9, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = PALETTE.WHITE;
        ctx.globalAlpha = Math.min(1, alpha * 0.92);
        ctx.beginPath();
        ctx.arc(0, 0, haloR * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Subtle chromatic offset flare on bullet deflect, draw-slash, charge & morph onset
      if ((sf.kind === 'deflect' || isDraw || isCharge || isMorph) && ratio > 0.32) {
        const cAlpha = ((ratio - 0.32) / 0.68) * (isMorph ? 0.62 : isCharge ? 0.52 : isDraw ? 0.38 : 0.45);
        ctx.fillStyle = sf.accentColor;
        ctx.globalAlpha = cAlpha;
        fillStarCross(ctx, -1.5, 1.2, armH * 0.94, armV * 0.94, halfThick * 1.2);
      }

      // 3. Outer vibrant cyber-cyan 4-point cross-star bloom
      ctx.fillStyle = sf.color;
      ctx.globalAlpha = alpha * 0.65;
      fillStarCross(ctx, 0, 0, armH * 1.12, armV * 1.12, halfThick * 1.75);

      // 4. Optional crisp 45-degree secondary rays (for dazzling deflect flare)
      if (sf.diagLen > 0) {
        const dLen = sf.diagLen * lengthScale;
        ctx.save();
        ctx.rotate(Math.PI * 0.25);
        ctx.fillStyle = sf.color;
        ctx.globalAlpha = alpha * 0.55;
        fillStarCross(ctx, 0, 0, dLen * 1.08, dLen * 1.08, halfThick * 1.1);
        ctx.fillStyle = PALETTE.WHITE;
        ctx.globalAlpha = Math.min(1, alpha * 0.95);
        fillStarCross(ctx, 0, 0, dLen * 0.9, dLen * 0.9, Math.max(0.5, halfThick * 0.65));
        ctx.restore();
      }

      // 5. Blazing pure-white 4-point razor star core (✦)
      ctx.fillStyle = PALETTE.WHITE;
      ctx.globalAlpha = Math.min(1, alpha * 1.25);
      fillStarCross(ctx, 0, 0, armH, armV, halfThick);

      // 6. Iconic ultra-crisp 1px specular needle extensions for tsuba glint / deflect gleam
      ctx.strokeStyle = PALETTE.WHITE;
      ctx.globalAlpha = alpha * 0.9;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-armH * 1.18, 0);
      ctx.lineTo(armH * 1.18, 0);
      ctx.moveTo(0, -armV * 1.12);
      ctx.lineTo(0, armV * 1.12);
      ctx.stroke();

      ctx.restore();
    }
  }

  // ==========================================================================
  // EVENT SUBSCRIPTIONS
  // ==========================================================================

  private bindEvents(bus: EventBus): void {
    this.unsubscribers.push(
      bus.on('player:attack', (e) => {
        if (e.isDrawSlash && e.weaponId === 'neon_blade') {
          const sx = e.scabbardX ?? e.x - e.facing * 5;
          const sy = e.scabbardY ?? e.y + 4;
          this.spawnDrawSlashFlash(sx, sy, e.facing, e.attackDir);
        }

        const style: SlashStyle =
          e.slashStyle ??
          (e.weaponId === 'rail_hammer'
            ? e.comboStep >= 1
              ? 'hammer_rising_cleave'
              : 'hammer_slam'
            : e.comboStep >= 4
              ? 'blade_combo_5'
              : e.comboStep === 3
                ? 'blade_combo_4_a'
                : e.comboStep === 2
                  ? 'blade_combo_3'
                  : e.comboStep === 1
                    ? 'blade_combo_2'
                    : 'blade_combo_1');

        const chargeLvl: ChargeEvolutionLevel = e.chargeLevel ?? 1;

        if (style === 'blade_combo_1') {
          // v8.0 Blade Hit 1 (拔刀·斜月斩): dual-layer cyan-white neon arc + blazing cross-star hilt flash ✦!
          const color = e.isCrit ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN;
          this.spawnSlashArc(
            e.x + e.facing * 11,
            e.y - 6,
            e.facing,
            style,
            42 + this.comboTier * 2,
            -2.12,
            1.14,
            14.5,
            color,
            PALETTE.NEON_CYAN,
            PALETTE.WHITE,
            0.155,
            e.isCrit,
          );
          // Waist guard cross-star hilt flash ✦
          const hiltX = e.scabbardX ?? e.x - e.facing * 3;
          const hiltY = e.scabbardY ?? e.y + 3;
          this.spawnStarFlare(hiltX, hiltY, 20, 14, 7, 3.2, 1.8, PALETTE.NEON_CYAN, PALETTE.NEON_AMBER, 0, 0, 0.16, 'draw');
          const tan = e.tangentAngle ?? mirrorAngle(SLASH_TANGENT_ANGLES.blade_combo_1, e.facing);
          this.spawnBurst(e.x + e.facing * 26, e.y - 4, 10, PALETTE.NEON_CYAN, 140, 285, tan, 0.52, 'spark', 85, 0.21);
          this.spawnBurst(e.x + e.facing * 28, e.y - 5, 5, PALETTE.WHITE, 165, 315, tan, 0.36, 'spark', 55, 0.16);
          this.spawnComboRankBladeBonus(e.x + e.facing * 28, e.y - 5, e.facing, tan);
        } else if (style === 'blade_combo_2') {
          // v8.0 Blade Hit 2 (逆刃·升龙切): reverse upward crescent + cyan-violet crescent afterglow!
          const color = e.isCrit ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN;
          this.spawnSlashArc(
            e.x + e.facing * 12,
            e.y - 5,
            e.facing,
            style,
            45 + this.comboTier * 2,
            1.44,
            -2.02,
            15.5,
            color,
            PALETTE.NEON_CYAN,
            PALETTE.WHITE,
            0.16,
            e.isCrit,
          );
          const tan = e.tangentAngle ?? mirrorAngle(SLASH_TANGENT_ANGLES.blade_combo_2, e.facing);
          this.spawnBurst(e.x + e.facing * 28, e.y - 8, 11, PALETTE.NEON_CYAN, 155, 310, tan, 0.55, 'spark', 75, 0.22);
          this.spawnBurst(e.x + e.facing * 26, e.y - 10, 5, ECHO_VIOLET, 130, 265, tan, 0.72, 'spark', 65, 0.2);
          this.spawnBurst(e.x + e.facing * 30, e.y - 8, 6, PALETTE.WHITE, 180, 340, tan, 0.38, 'spark', 45, 0.16);
          this.spawnComboRankBladeBonus(e.x + e.facing * 28, e.y - 10, e.facing, tan);
        } else if (style === 'blade_combo_3') {
          // v8.0 Blade Hit 3 (旋身·回天残影斩): 360° horizontal dual cyan-violet ring slash!
          this.spawnSlashArc(
            e.x,
            e.y - 4,
            e.facing,
            style,
            46 + this.comboTier * 3,
            0,
            Math.PI * 2,
            13,
            ECHO_VIOLET,
            PALETTE.NEON_CYAN,
            PALETTE.WHITE,
            0.19,
            e.isCrit,
          );
          this.spawnRing(e.x, e.y - 4, 8, 52 + this.comboTier * 4, PALETTE.NEON_CYAN, 2.6, 0.2, 0.36);
          this.spawnRing(e.x, e.y - 2, 6, 46 + this.comboTier * 4, ECHO_VIOLET, 2.2, 0.22, 0.34);
          this.spawnBurst(e.x, e.y - 4, 14, PALETTE.NEON_CYAN, 140, 310, 0, Math.PI * 2, 'spark', 40, 0.22);
          this.spawnBurst(e.x, e.y - 4, 10, ECHO_VIOLET, 120, 270, 0, Math.PI * 2, 'spark', 45, 0.22);
          this.spawnBurst(e.x, e.y - 4, 6, PALETTE.WHITE, 165, 340, 0, Math.PI * 2, 'spark', 30, 0.16);
          this.spawnComboRankBladeBonus(e.x + e.facing * 24, e.y - 4, e.facing, e.facing > 0 ? 0 : Math.PI);
        } else if (style === 'blade_combo_4_a' || style === 'blade_combo_4_b') {
          // v8.0 Blade Hit 4 (疾影·十字双闪): neon cyan '\' + magenta '/' crossed X double slash marks!
          const isSecond = style === 'blade_combo_4_b';
          const primaryCol = isSecond ? PALETTE.NEON_MAGENTA : PALETTE.NEON_CYAN;
          const cutX = e.x + e.facing * 28;
          const cutY = e.y - 6;
          this.spawnSlashArc(
            cutX,
            cutY,
            e.facing,
            style,
            44 + this.comboTier * 3,
            0,
            0,
            13.5,
            primaryCol,
            primaryCol,
            PALETTE.WHITE,
            0.185,
            e.isCrit,
          );
          const tan =
            e.tangentAngle ??
            mirrorAngle(
              isSecond ? SLASH_TANGENT_ANGLES.blade_combo_4_b : SLASH_TANGENT_ANGLES.blade_combo_4_a,
              e.facing,
            );
          this.spawnSlashCut(cutX, cutY, tan, 88 + this.comboTier * 6, primaryCol, 0.19, true);
          this.spawnBurst(cutX, cutY, 12, primaryCol, 165, 355, tan, 0.45, 'spark', 55, 0.21);
          this.spawnBurst(cutX, cutY, 6, PALETTE.WHITE, 195, 390, tan, 0.3, 'spark', 35, 0.16);
          if (isSecond) {
            // Extra X-intersection starburst flash on 2nd crossing cut!
            this.spawnStarFlare(cutX, cutY, 26, 26, 12, 4.2, 2.2, PALETTE.NEON_MAGENTA, PALETTE.NEON_CYAN, 0.78, 0, 0.2, 'deflect');
          }
          this.spawnComboRankBladeBonus(cutX, cutY, e.facing, tan);
        } else if (style === 'blade_combo_5') {
          // v8.0 Blade Hit 5 (终式·超频断空绝闪): piercing light needle + multiple delayed diagonal dimensional slash lines!
          const dirAngle = e.tangentAngle ?? (e.facing > 0 ? 0 : Math.PI);
          this.spawnSlashArc(
            e.x + e.facing * 8,
            e.y - 5,
            e.facing,
            style,
            64,
            0,
            0,
            17,
            PALETTE.NEON_CYAN,
            PALETTE.NEON_CYAN,
            PALETTE.WHITE,
            0.25,
            true,
          );
          this.spawnSlashCut(e.x + e.facing * 48, e.y - 5, dirAngle, 186, PALETTE.NEON_CYAN, 0.22, true);
          this.spawnSlashCut(e.x + e.facing * 52, e.y - 5, dirAngle, 210, PALETTE.WHITE, 0.17, true);
          this.spawnRing(e.x + e.facing * 10, e.y - 5, 5, 42, PALETTE.NEON_CYAN, 2.6, 0.2, 0.64);
          this.spawnRing(e.x + e.facing * 10, e.y - 5, 3, 28, ECHO_VIOLET, 1.8, 0.18, 0.64);
          this.spawnBurst(e.x + e.facing * 32, e.y - 5, 18, PALETTE.NEON_CYAN, 230, 500, dirAngle, 0.28, 'spark', 20, 0.25);
          this.spawnBurst(e.x + e.facing * 36, e.y - 5, 12, PALETTE.WHITE, 265, 540, dirAngle, 0.2, 'spark', 12, 0.2);
          this.spawnBurst(e.x + e.facing * 26, e.y - 5, 8, ECHO_VIOLET, 180, 380, dirAngle, 0.45, 'spark', 30, 0.22);

          // Schedule 4 staggered delayed diagonal dimensional slash lines across the piercing corridor!
          if (e.spawnsResidualDimLines !== false) {
            const dimAngles = [-0.68, 0.72, -1.12, 0.42];
            for (let d = 0; d < dimAngles.length; d++) {
              const dx = e.x + e.facing * (28 + d * 20);
              const dy = e.y - 8 + (d % 2 === 0 ? -7 : 7);
              const ang = mirrorAngle(dimAngles[d], e.facing);
              const col = d % 2 === 0 ? PALETTE.NEON_CYAN : d === 1 ? ECHO_VIOLET : PALETTE.NEON_MAGENTA;
              this.scheduleDelayedSlashCut(0.055 + d * 0.045, dx, dy, ang, 74 + d * 8, col, 0.17);
            }
          }
          this.spawnComboRankBladeBonus(e.x + e.facing * 52, e.y - 5, e.facing, dirAngle);
        } else if (style === 'blade_dash_slash_8way') {
          // v8.0 8-Way Dash-Slash: rotate slash tangent & piercing stream needle strictly by dashSlashAngle!
          const dashAngle =
            e.tangentAngle ??
            (e.dashDirX !== undefined || e.dashDirY !== undefined
              ? Math.atan2(e.dashDirY ?? 0, e.dashDirX ?? e.facing)
              : e.facing > 0
                ? 0
                : Math.PI);
          const ux = Math.cos(dashAngle);
          const uy = Math.sin(dashAngle);
          this.spawnSlashArc(
            e.x + ux * 4,
            e.y - 4 + uy * 4,
            e.facing,
            style,
            58,
            0,
            0,
            15.5,
            PALETTE.NEON_CYAN,
            PALETTE.NEON_CYAN,
            PALETTE.WHITE,
            0.22,
            true,
            dashAngle,
          );
          this.spawnSlashCut(e.x + ux * 38, e.y - 4 + uy * 38, dashAngle, 152, PALETTE.NEON_CYAN, 0.2, true);
          this.spawnRing(e.x + ux * 8, e.y - 4 + uy * 8, 4, 30, ECHO_VIOLET, 2.2, 0.18, 1);
          this.spawnBurst(e.x + ux * 22, e.y - 4 + uy * 22, 16, PALETTE.NEON_CYAN, 225, 470, dashAngle, 0.34, 'spark', 22, 0.24);
          this.spawnBurst(e.x + ux * 28, e.y - 4 + uy * 28, 10, PALETTE.WHITE, 255, 510, dashAngle, 0.24, 'spark', 14, 0.18);
          this.spawnBurst(e.x + ux * 18, e.y - 4 + uy * 18, 6, ECHO_VIOLET, 185, 360, dashAngle, 0.44, 'spark', 30, 0.19);
          this.spawnComboRankBladeBonus(e.x + ux * 36, e.y - 4 + uy * 36, e.facing, dashAngle);
        } else if (
          style === 'blade_charge_cleave' ||
          style === 'blade_charge_cleave_echo' ||
          style === 'blade_charge_cleave_lv3'
        ) {
          // v8.0 Blade 180° Half-Moon Cleave (Lv.1 Cyan / Lv.2 Violet-Cyan Echo / Lv.3 Crimson-Cyan Full Moon + Dim Cuts!)
          const isEcho = style === 'blade_charge_cleave_echo' || Boolean(e.isPhantomEcho);
          // Deduplicate with `player:charge_echo` which emits on the same tick with exact rangeMult
          if (!isEcho || this.shouldTriggerVfx('blade_charge_cleave_echo', 0.06)) {
            const isLv3 = style === 'blade_charge_cleave_lv3' || chargeLvl >= 3;
            const resolvedStyle: SlashStyle = isEcho
              ? 'blade_charge_cleave_echo'
              : isLv3
                ? 'blade_charge_cleave_lv3'
                : 'blade_charge_cleave';
            const rangeMult = isLv3 ? 1.38 : chargeLvl === 2 ? 1.22 : 1.0;
            const rad = Math.round(64 * rangeMult);
            const startA = isEcho ? Math.PI * 0.62 : -Math.PI * 0.62;
            const endA = isEcho ? -Math.PI * 0.62 : Math.PI * 0.62;
            const outerCol = isLv3
              ? PALETTE.SPIRE_CRIMSON
              : isEcho
                ? ECHO_VIOLET
                : PALETTE.NEON_CYAN;

            this.spawnSlashArc(
              e.x + e.facing * 12,
              e.y - 6,
              e.facing,
              resolvedStyle,
              rad,
              startA,
              endA,
              isLv3 ? 28 : isEcho ? 20 : 23,
              outerCol,
              PALETTE.NEON_CYAN,
              PALETTE.WHITE,
              isLv3 ? 0.3 : isEcho ? 0.22 : 0.26,
              true,
              0,
              chargeLvl,
            );

            const dirAngle = e.facing > 0 ? 0 : Math.PI;
            this.spawnRing(e.x + e.facing * 14, e.y - 6, 8, rad * 0.92, outerCol, isLv3 ? 3.4 : 2.6, 0.24, 0.82);
            this.spawnBurst(e.x + e.facing * (rad * 0.62), e.y - 6, isLv3 ? 26 : isEcho ? 14 : 20, PALETTE.NEON_CYAN, 190, 460, dirAngle, 1.85, 'spark', 35, 0.26);
            this.spawnBurst(e.x + e.facing * (rad * 0.68), e.y - 6, isLv3 ? 16 : 10, PALETTE.WHITE, 230, 520, dirAngle, 1.4, 'spark', 20, 0.2);
            this.spawnBurst(
              e.x + e.facing * (rad * 0.56),
              e.y - 6,
              isLv3 ? 18 : 10,
              isLv3 ? PALETTE.SPIRE_CRIMSON : ECHO_VIOLET,
              175,
              410,
              dirAngle,
              2.1,
              'spark',
              45,
              0.25,
            );

            if (isLv3 && !isEcho) {
              // Lv.3 Crimson-Cyan Full Moon dimensional cut lines across the cleaved zone!
              const lv3Angles = [-0.58, 0.58, -1.18, 1.18, 0.08];
              for (let d = 0; d < lv3Angles.length; d++) {
                const cxPos = e.x + e.facing * (34 + d * 15);
                const cyPos = e.y - 12 + (d % 2 === 0 ? -14 : 14);
                const ang = mirrorAngle(lv3Angles[d], e.facing);
                const col = d % 2 === 0 ? PALETTE.SPIRE_CRIMSON : PALETTE.NEON_CYAN;
                this.scheduleDelayedSlashCut(0.05 + d * 0.04, cxPos, cyPos, ang, 92 + (d % 2) * 18, col, 0.2);
              }
            }
          }
        } else if (style === 'hammer_rising_cleave') {
          // v8.0 Hammer Hit 2 (逆轨挑空崩): rising oblique cleave + molten iron sparks + thruster amber flame + vent white steam!
          this.spawnSlashArc(
            e.x + e.facing * 12,
            e.y - 8,
            e.facing,
            style,
            52,
            1.42,
            -1.68,
            20,
            HAMMER_ORANGE,
            PALETTE.NEON_AMBER,
            PALETTE.WHITE,
            0.25,
            e.isCrit,
          );
          const tan = e.tangentAngle ?? mirrorAngle(SLASH_TANGENT_ANGLES.hammer_rising_cleave, e.facing);
          const impactX = e.x + e.facing * 32;
          const impactY = e.y - 12;
          // Molten iron sparks erupting diagonally upward
          this.spawnBurst(impactX, impactY, 18, HAMMER_ORANGE, 165, 380, tan, 0.95, 'spark', 240, 0.32);
          this.spawnBurst(impactX, impactY, 12, PALETTE.NEON_AMBER, 180, 410, tan, 0.72, 'spark', 200, 0.28);
          this.spawnBurst(impactX, impactY, 8, PALETTE.WHITE, 210, 450, tan, 0.45, 'spark', 150, 0.2);
          this.spawnHammerDebris(impactX, e.groundY ?? e.y + 10, e.facing, 1.15);

          // Back-thruster amber flame jet blasting behind player!
          const backAng = e.facing > 0 ? Math.PI : 0;
          this.spawnBurst(e.x - e.facing * 10, e.y - 6, 12, HAMMER_ORANGE, 130, 290, backAng, 0.48, 'spark', 40, 0.2);
          this.spawnBurst(e.x - e.facing * 10, e.y - 6, 7, PALETTE.NEON_AMBER, 150, 320, backAng, 0.35, 'spark', 25, 0.16);
          // Crisp pneumatic vent white steam puffs
          for (let v = 0; v < 8; v++) {
            this.spawnParticle(
              e.x - e.facing * (8 + Math.random() * 8),
              e.y - 8 + (Math.random() - 0.5) * 10,
              -e.facing * (45 + Math.random() * 85),
              -22 - Math.random() * 48,
              -18,
              0.91,
              2 + (v % 3),
              v % 2 === 0 ? STEAM_WHITE : PALETTE.WHITE,
              0.28 + Math.random() * 0.16,
              'dust',
            );
          }
        } else if (style === 'hammer_air_spin') {
          // v8.0 Hammer Air 360° Windmill Spin (deduplicated with `player:hammer_air_spin` on same tick!)
          if (this.shouldTriggerVfx('hammer_air_spin', 0.06)) {
            this.spawnSlashArc(
              e.x,
              e.y - 4,
              e.facing,
              style,
              46,
              0,
              Math.PI * 2,
              15,
              HAMMER_ORANGE,
              PALETTE.NEON_AMBER,
              PALETTE.WHITE,
              0.26,
              true,
            );
            this.spawnRing(e.x, e.y - 4, 14, 52, PALETTE.NEON_AMBER, 3.0, 0.24, 1);
            this.spawnRing(e.x, e.y - 4, 18, 56, PALETTE.NEON_CYAN, 2.0, 0.22, 1);
            this.spawnBurst(e.x, e.y - 4, 14, PALETTE.NEON_AMBER, 130, 290, 0, Math.PI * 2, 'spark', 60, 0.24);
            this.spawnBurst(e.x, e.y - 4, 10, PALETTE.NEON_CYAN, 150, 320, 0, Math.PI * 2, 'spark', 45, 0.22);
          }
        } else if (style === 'hammer_air_slam') {
          // v8.0 Hammer Air Meteor Slam: cataclysmic landing crater + dual shockwaves + meteor dive wake!
          this.spawnSlashArc(
            e.x + e.facing * 8,
            e.y - 4,
            e.facing,
            style,
            62,
            -2.38,
            0.88,
            24,
            HAMMER_ORANGE,
            PALETTE.NEON_AMBER,
            PALETTE.WHITE,
            0.3,
            true,
            0,
            chargeLvl,
          );
          const impactX = e.x;
          const impactY = e.groundY ?? e.y + 12;
          // Vertical meteor comet wake streaking down into impact point
          this.spawnSlashCut(impactX, impactY - 56, Math.PI * 0.5, 132, PALETTE.NEON_AMBER, 0.24, true);
          this.spawnSlashCut(impactX, impactY - 52, Math.PI * 0.5, 118, PALETTE.NEON_CYAN, 0.2, true);
          // Deduplicate floor crater/rings/debris with `player:hammer_air_slam` on same tick
          if (this.shouldTriggerVfx('hammer_air_slam', 0.06)) {
            this.spawnRing(impactX, impactY, 10, chargeLvl >= 3 ? 112 : 96, PALETTE.NEON_AMBER, 4.2, 0.38, 0.34);
            this.spawnRing(impactX, impactY, 6, chargeLvl >= 3 ? 88 : 74, PALETTE.NEON_CYAN, 3.0, 0.32, 0.42);
            this.spawnRing(impactX, impactY, 4, 48, PALETTE.WHITE, 2.2, 0.22, 0.38);
            if (chargeLvl >= 3) {
              this.spawnRing(impactX, impactY, 8, 96, PALETTE.SPIRE_CRIMSON, 3.2, 0.38, 0.48);
            }
            this.spawnHammerDebris(impactX, impactY, 1, 1.45);
            this.spawnHammerDebris(impactX, impactY, -1, 1.45);
            this.spawnGroundCrack(impactX, impactY, 1, 116, PALETTE.NEON_AMBER, 0.85);
            this.spawnGroundCrack(impactX, impactY, -1, 116, PALETTE.NEON_CYAN, 0.72);
            this.spawnBurst(impactX, impactY - 4, 24, PALETTE.NEON_AMBER, 175, 430, -Math.PI * 0.5, 2.2, 'spark', 280, 0.38);
            this.spawnBurst(impactX, impactY - 4, 14, PALETTE.NEON_CYAN, 190, 410, -Math.PI * 0.5, 2.0, 'spark', 200, 0.32);
            this.spawnBurst(impactX, impactY - 4, 12, PALETTE.WHITE, 210, 460, -Math.PI * 0.5, 1.5, 'spark', 180, 0.26);
          }
        } else if (style === 'blade_up_slash') {
          // v2.5 Up-Slash: large dramatic overhead semi-circular cyan-white crescent smear + upward rising sparks
          const color = e.isCrit ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN;
          this.spawnSlashArc(
            e.x + e.facing * 4,
            e.y - 10,
            e.facing,
            style,
            42,
            0.24,
            -2.92,
            14.5,
            color,
            PALETTE.NEON_CYAN,
            PALETTE.WHITE,
            0.155,
            e.isCrit,
          );
          const upAngle = -Math.PI * 0.5;
          this.spawnBurst(e.x + e.facing * 6, e.y - 26, 11, PALETTE.NEON_CYAN, 135, 290, upAngle, 1.35, 'spark', 65, 0.22);
          this.spawnBurst(e.x + e.facing * 4, e.y - 28, 6, PALETTE.WHITE, 160, 325, upAngle, 0.95, 'spark', 45, 0.16);
          this.spawnBurst(e.x + e.facing * 2, e.y - 24, 3, PALETTE.NEON_MAGENTA, 120, 240, upAngle, 1.5, 'spark', 55, 0.16);
        } else if (style === 'blade_up_slash_alt') {
          // v3.0 Reverse-Hand Up-Slash Alt: reversed overhead arc sweeping back-top -> front-top!
          const color = e.isCrit ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN;
          this.spawnSlashArc(
            e.x + e.facing * 5,
            e.y - 10,
            e.facing,
            style,
            43,
            -2.92,
            0.24,
            14.5,
            color,
            PALETTE.NEON_CYAN,
            PALETTE.WHITE,
            0.155,
            e.isCrit,
          );
          const upAltAngle = mirrorAngle(SLASH_TANGENT_ANGLES.blade_up_slash_alt, e.facing);
          this.spawnBurst(e.x + e.facing * 10, e.y - 26, 11, PALETTE.NEON_CYAN, 145, 300, upAltAngle, 1.25, 'spark', 60, 0.22);
          this.spawnBurst(e.x + e.facing * 8, e.y - 28, 6, PALETTE.WHITE, 170, 330, upAltAngle, 0.9, 'spark', 45, 0.16);
          this.spawnBurst(e.x + e.facing * 4, e.y - 24, 3, PALETTE.NEON_MAGENTA, 125, 245, upAltAngle, 1.4, 'spark', 55, 0.16);
        } else if (style === 'blade_down_slash') {
          // v2.5 Air Down-Slash: dramatic inverted semi-circular cyan-white crescent smear beneath player's boots
          const color = e.isCrit ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN;
          this.spawnSlashArc(
            e.x + e.facing * 4,
            e.y + 8,
            e.facing,
            style,
            40,
            2.98,
            -0.18,
            14,
            color,
            PALETTE.NEON_CYAN,
            PALETTE.WHITE,
            0.15,
            e.isCrit,
          );
          const downAngle = Math.PI * 0.5;
          this.spawnBurst(e.x + e.facing * 5, e.y + 24, 10, PALETTE.NEON_CYAN, 135, 285, downAngle, 1.65, 'spark', 120, 0.21);
          this.spawnBurst(e.x + e.facing * 4, e.y + 26, 6, PALETTE.WHITE, 155, 315, downAngle, 1.15, 'spark', 90, 0.16);
          // Sideward razor sparks whipping horizontally beneath boots
          this.spawnBurst(e.x + 8, e.y + 24, 3, PALETTE.NEON_CYAN, 125, 235, 0.22, 0.45, 'spark', 90, 0.16);
          this.spawnBurst(e.x - 8, e.y + 24, 3, PALETTE.NEON_CYAN, 125, 235, Math.PI - 0.22, 0.45, 'spark', 90, 0.16);
        } else if (style === 'blade_down_slash_alt') {
          // v3.0 Reverse-Hand Air Down-Slash Alt: reversed twin-cross aerial down arc beneath boots!
          const color = e.isCrit ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN;
          this.spawnSlashArc(
            e.x + e.facing * 4,
            e.y + 8,
            e.facing,
            style,
            41,
            -0.18,
            2.98,
            14.5,
            color,
            PALETTE.NEON_CYAN,
            PALETTE.WHITE,
            0.155,
            e.isCrit,
          );
          const downAltAngle = mirrorAngle(SLASH_TANGENT_ANGLES.blade_down_slash_alt, e.facing);
          this.spawnBurst(e.x + e.facing * 6, e.y + 24, 11, PALETTE.NEON_CYAN, 140, 295, downAltAngle, 1.5, 'spark', 110, 0.21);
          this.spawnBurst(e.x + e.facing * 4, e.y + 26, 6, PALETTE.WHITE, 165, 325, downAltAngle, 1.0, 'spark', 85, 0.16);
          this.spawnBurst(e.x, e.y + 25, 4, PALETTE.NEON_MAGENTA, 125, 240, Math.PI * 0.5, 1.7, 'spark', 95, 0.16);
        } else if (style === 'blade_cleave_down') {
          // Step 1: Wide exaggerated Katana ZERO overhead-to-low crescent fan
          const color = e.isCrit ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN;
          this.spawnSlashArc(
            e.x + e.facing * 10,
            e.y - 6,
            e.facing,
            style,
            40,
            -2.08,
            1.1,
            13.5,
            color,
            PALETTE.NEON_CYAN,
            PALETTE.WHITE,
            0.145,
            e.isCrit,
          );
          const tan = e.tangentAngle ?? mirrorAngle(SLASH_TANGENT_ANGLES.blade_cleave_down, e.facing);
          this.spawnBurst(e.x + e.facing * 26, e.y - 4, 8, PALETTE.NEON_CYAN, 130, 265, tan, 0.55, 'spark', 90, 0.2);
          this.spawnBurst(e.x + e.facing * 28, e.y - 5, 4, PALETTE.WHITE, 150, 290, tan, 0.4, 'spark', 60, 0.15);
        } else if (style === 'blade_reverse_up') {
          // Step 2: Wide exaggerated Katana ZERO rising reverse upward crescent arc
          const color = e.isCrit ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN;
          this.spawnSlashArc(
            e.x + e.facing * 12,
            e.y - 4,
            e.facing,
            style,
            43,
            1.4,
            -1.96,
            14.5,
            color,
            PALETTE.NEON_CYAN,
            PALETTE.WHITE,
            0.15,
            e.isCrit,
          );
          const tan = e.tangentAngle ?? mirrorAngle(SLASH_TANGENT_ANGLES.blade_reverse_up, e.facing);
          this.spawnBurst(e.x + e.facing * 28, e.y - 6, 9, PALETTE.NEON_CYAN, 145, 285, tan, 0.55, 'spark', 80, 0.21);
          this.spawnBurst(e.x + e.facing * 30, e.y - 7, 5, PALETTE.WHITE, 165, 310, tan, 0.42, 'spark', 50, 0.16);
        } else if (style === 'blade_air_slash') {
          // v2.0 Mid-Air Slash: sweeping ~250-degree aerial crescent moon smear around player
          const color = e.isCrit ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN;
          this.spawnSlashArc(
            e.x + e.facing * 6,
            e.y - 6,
            e.facing,
            style,
            39,
            -2.55,
            1.82,
            14,
            color,
            PALETTE.NEON_CYAN,
            PALETTE.WHITE,
            0.165,
            e.isCrit,
          );
          const tan = e.tangentAngle ?? mirrorAngle(SLASH_TANGENT_ANGLES.blade_air_slash, e.facing);
          this.spawnBurst(e.x + e.facing * 20, e.y - 8, 9, PALETTE.NEON_CYAN, 120, 260, tan, 1.35, 'spark', 65, 0.21);
          this.spawnBurst(e.x + e.facing * 18, e.y - 6, 5, PALETTE.WHITE, 140, 280, tan, 1.1, 'spark', 45, 0.16);
        } else if (style === 'blade_air_slash_alt') {
          // v3.0 Reverse-Hand Mid-Air Slash Alt: reverse upward-diagonal aerial arc!
          const color = e.isCrit ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN;
          this.spawnSlashArc(
            e.x + e.facing * 6,
            e.y - 6,
            e.facing,
            style,
            40,
            1.88,
            -2.35,
            14,
            color,
            PALETTE.NEON_CYAN,
            PALETTE.WHITE,
            0.165,
            e.isCrit,
          );
          const tan = e.tangentAngle ?? mirrorAngle(SLASH_TANGENT_ANGLES.blade_air_slash_alt, e.facing);
          this.spawnBurst(e.x + e.facing * 20, e.y - 10, 10, PALETTE.NEON_CYAN, 130, 275, tan, 1.25, 'spark', 60, 0.21);
          this.spawnBurst(e.x + e.facing * 18, e.y - 12, 5, PALETTE.WHITE, 150, 295, tan, 1.0, 'spark', 45, 0.16);
        } else if (style === 'blade_morph_slash') {
          // v3.0 Quick-Swap Blade Morph Slash: wide cyan + gold-amber interwoven twin-layer morph arc
          this.spawnSlashArc(
            e.x + e.facing * 12,
            e.y - 5,
            e.facing,
            style,
            48,
            -1.78,
            1.32,
            16,
            PALETTE.NEON_AMBER,
            PALETTE.NEON_CYAN,
            PALETTE.WHITE,
            0.19,
            true,
          );
          const tan = e.tangentAngle ?? mirrorAngle(SLASH_TANGENT_ANGLES.blade_morph_slash, e.facing);
          this.spawnSlashCut(e.x + e.facing * 32, e.y - 5, tan, 98, PALETTE.NEON_AMBER, 0.17);
          this.spawnBurst(e.x + e.facing * 26, e.y - 5, 11, PALETTE.NEON_CYAN, 170, 355, tan, 0.55, 'spark', 50, 0.22);
          this.spawnBurst(e.x + e.facing * 26, e.y - 5, 10, PALETTE.NEON_AMBER, 160, 340, tan, 0.62, 'spark', 65, 0.22);
          this.spawnBurst(e.x + e.facing * 28, e.y - 5, 6, PALETTE.WHITE, 200, 410, tan, 0.35, 'spark', 35, 0.16);
        } else if (style === 'blade_charge_iai') {
          // v4.0 Charged Blade Horizontal Ichimonji: razor white-cyan horizontal cut line + speed needles (no crescent wave)
          this.spawnSlashArc(
            e.x + e.facing * 6,
            e.y - 4,
            e.facing,
            style,
            82,
            0,
            0,
            21,
            PALETTE.NEON_CYAN,
            PALETTE.NEON_CYAN,
            PALETTE.WHITE,
            0.29,
            true,
          );
          const dirAngle = e.tangentAngle ?? mirrorAngle(SLASH_TANGENT_ANGLES.blade_charge_iai, e.facing);
          this.spawnSlashCut(e.x + e.facing * 56, e.y - 4, dirAngle, 248, PALETTE.NEON_CYAN, 0.26, true);
          this.spawnSlashCut(e.x + e.facing * 64, e.y - 4, dirAngle, 286, PALETTE.WHITE, 0.2, true);
          this.spawnRing(e.x + e.facing * 8, e.y - 4, 5, 48, PALETTE.NEON_CYAN, 2.8, 0.22, 0.68);
          this.spawnRing(e.x + e.facing * 8, e.y - 4, 2, 30, PALETTE.WHITE, 1.8, 0.16, 0.62);
          this.spawnBurst(e.x + e.facing * 30, e.y - 4, 24, PALETTE.NEON_CYAN, 270, 580, dirAngle, 0.26, 'spark', 16, 0.28);
          this.spawnBurst(e.x + e.facing * 36, e.y - 4, 16, PALETTE.WHITE, 300, 620, dirAngle, 0.18, 'spark', 8, 0.22);
          this.spawnBurst(e.x + e.facing * 24, e.y - 4, 8, PALETTE.NEON_MAGENTA, 220, 430, dirAngle, 0.4, 'spark', 28, 0.2);
        } else if (style === 'blade_charge_rising') {
          // v4.0 Charged Blade Upward Wave Slash: grounded wide upward column + sharp upward wind-shear particles!
          this.spawnSlashArc(
            e.x + e.facing * 4,
            e.y,
            e.facing,
            style,
            50,
            0,
            0,
            18,
            PALETTE.NEON_CYAN,
            PALETTE.NEON_CYAN,
            PALETTE.WHITE,
            0.28,
            true,
          );
          const upAngle = -Math.PI * 0.5;
          this.spawnSlashCut(e.x + e.facing * 4, e.y - 48, upAngle, 146, PALETTE.NEON_CYAN, 0.23, true);
          this.spawnRing(e.x + e.facing * 4, e.y + 10, 6, 46, PALETTE.NEON_CYAN, 2.6, 0.24, 0.3);
          this.spawnRing(e.x + e.facing * 4, e.y - 38, 4, 34, PALETTE.WHITE, 1.8, 0.2, 0.34);
          this.spawnBurst(e.x + e.facing * 4, e.y - 16, 20, PALETTE.NEON_CYAN, 200, 440, upAngle, 0.72, 'spark', 35, 0.28);
          this.spawnBurst(e.x + e.facing * 4, e.y - 24, 14, PALETTE.WHITE, 250, 490, upAngle, 0.44, 'spark', 20, 0.22);
          this.spawnBurst(e.x + e.facing * 4, e.y - 20, 6, PALETTE.NEON_MAGENTA, 175, 340, upAngle, 0.9, 'spark', 40, 0.22);
          // v4.0 Upward wind-shear vortex ribbons & grounded foot pressure dust kick
          const footY = e.groundY ?? e.y + 12;
          for (let w = 0; w < 10; w++) {
            const side = w % 2 === 0 ? 1 : -1;
            this.spawnParticle(
              e.x + side * (8 + Math.random() * 14),
              footY - 2 - Math.random() * 18,
              side * (24 + Math.random() * 52),
              -160 - Math.random() * 210,
              30,
              0.94,
              1.6,
              w % 3 === 0 ? PALETTE.WHITE : PALETTE.NEON_CYAN,
              0.24 + Math.random() * 0.16,
              'spark',
            );
          }
          for (let d = 0; d < 8; d++) {
            const side = d % 2 === 0 ? 1 : -1;
            this.spawnParticle(
              e.x + side * (4 + Math.random() * 10),
              footY - 1,
              side * (55 + Math.random() * 95),
              -18 - Math.random() * 44,
              140,
              0.9,
              2 + (d % 2),
              d % 3 === 0 ? PALETTE.NEON_CYAN : PALETTE.TEXT_DIM,
              0.22 + Math.random() * 0.14,
              'dust',
            );
          }
        } else if (style === 'blade_charge_meteor') {
          // v3.0 Charged Blade Down Ultimate: blazing downward meteor-thunder crescent + lightning forks!
          this.spawnSlashArc(
            e.x,
            e.y + 8,
            e.facing,
            style,
            52,
            -0.14,
            Math.PI + 0.14,
            18,
            PALETTE.NEON_CYAN,
            PALETTE.NEON_CYAN,
            PALETTE.WHITE,
            0.24,
            true,
          );
          const downAngle = Math.PI * 0.5;
          this.spawnRing(e.x, e.y + 22, 6, 52, PALETTE.NEON_CYAN, 2.8, 0.24, 0.42);
          this.spawnRing(e.x, e.y + 22, 3, 34, PALETTE.NEON_AMBER, 2, 0.19, 0.38);
          this.spawnLightningBolt(e.x, e.y + 4, e.x - 28, e.y + 46, PALETTE.NEON_CYAN, 0.2);
          this.spawnLightningBolt(e.x, e.y + 4, e.x + 28, e.y + 46, PALETTE.NEON_CYAN, 0.2);
          this.spawnLightningBolt(e.x, e.y + 2, e.x + e.facing * 6, e.y + 56, PALETTE.NEON_AMBER, 0.22);
          this.spawnBurst(e.x, e.y + 26, 18, PALETTE.NEON_CYAN, 170, 380, downAngle, 1.55, 'spark', 130, 0.25);
          this.spawnBurst(e.x, e.y + 26, 10, PALETTE.WHITE, 200, 420, downAngle, 1.1, 'spark', 100, 0.2);
          this.spawnBurst(e.x, e.y + 26, 6, PALETTE.NEON_AMBER, 150, 320, downAngle, 1.8, 'spark', 150, 0.22);
        } else if (style === 'blade_dash_slash') {
          // v2.0 Iai Dash-Slash: dramatic ~145px horizontal cyan-white laser cut + razor streak flash + directional burst
          this.spawnSlashArc(
            e.x + e.facing * 4,
            e.y - 4,
            e.facing,
            style,
            56,
            0,
            0,
            15,
            PALETTE.NEON_CYAN,
            PALETTE.NEON_CYAN,
            PALETTE.WHITE,
            0.22,
            true,
          );
          const dirAngle = e.tangentAngle ?? mirrorAngle(SLASH_TANGENT_ANGLES.blade_dash_slash, e.facing);
          this.spawnSlashCut(e.x + e.facing * 38, e.y - 4, dirAngle, 146, PALETTE.NEON_CYAN, 0.2);
          this.spawnRing(e.x + e.facing * 8, e.y - 4, 4, 30, PALETTE.NEON_CYAN, 2.2, 0.18, 0.72);
          this.spawnBurst(e.x + e.facing * 22, e.y - 4, 16, PALETTE.NEON_CYAN, 220, 460, dirAngle, 0.34, 'spark', 25, 0.24);
          this.spawnBurst(e.x + e.facing * 28, e.y - 4, 10, PALETTE.WHITE, 250, 500, dirAngle, 0.24, 'spark', 15, 0.18);
          this.spawnBurst(e.x + e.facing * 18, e.y - 4, 4, PALETTE.NEON_MAGENTA, 180, 340, dirAngle, 0.42, 'spark', 35, 0.17);
        } else if (style === 'blade_iai_lunge') {
          // Step 3: dramatic elongated horizontal cyan-white piercing Iai lance
          this.spawnSlashArc(
            e.x + e.facing * 8,
            e.y - 4,
            e.facing,
            style,
            46,
            0,
            0,
            13,
            PALETTE.NEON_CYAN,
            PALETTE.NEON_CYAN,
            PALETTE.WHITE,
            0.2,
            true,
          );
          const dirAngle = e.tangentAngle ?? mirrorAngle(SLASH_TANGENT_ANGLES.blade_iai_lunge, e.facing);
          this.spawnBurst(e.x + e.facing * 30, e.y - 4, 13, PALETTE.NEON_CYAN, 180, 360, dirAngle, 0.34, 'spark', 35, 0.22);
          this.spawnBurst(e.x + e.facing * 26, e.y - 4, 7, PALETTE.WHITE, 170, 340, dirAngle, 0.25, 'spark', 25, 0.17);
          this.spawnBurst(e.x + e.facing * 22, e.y - 4, 3, PALETTE.NEON_MAGENTA, 140, 260, dirAngle, 0.4, 'spark', 40, 0.16);
        } else if (style === 'hammer_morph_slam') {
          // v3.0 / v4.0 Quick-Swap Hammer Morph Slam: snappy amber-cyan leaping smash smear + heavy rock debris
          this.spawnSlashArc(
            e.x + e.facing * 12,
            e.y - 5,
            e.facing,
            style,
            44,
            -2.05,
            0.92,
            16,
            HAMMER_ORANGE,
            PALETTE.NEON_AMBER,
            PALETTE.WHITE,
            0.22,
            true,
          );
          const impactX = e.x + e.facing * 32;
          const impactY = e.groundY ?? e.y + 10;
          this.spawnHammerDebris(impactX, impactY, e.facing, 1.2);
          this.spawnBurst(impactX, impactY - 4, 10, PALETTE.NEON_CYAN, 130, 290, e.facing > 0 ? 0.2 : Math.PI - 0.2, 1.1, 'spark', 150, 0.22);
          this.spawnRing(impactX, impactY, 5, 38, PALETTE.NEON_AMBER, 2.6, 0.24, 0.45);
          if (e.grounded !== false) {
            this.spawnGroundCrack(impactX, impactY, e.facing, 70, PALETTE.NEON_AMBER, 0.6);
          }
        } else if (style === 'hammer_charge_quake') {
          // v3.0 / v4.0 Charged Rail Hammer Ultimate: colossal white-hot amber-magenta slam + heavy rock eruption!
          this.spawnSlashArc(
            e.x + e.facing * 14,
            e.y - 6,
            e.facing,
            style,
            58,
            -2.28,
            0.98,
            23,
            PALETTE.NEON_MAGENTA,
            PALETTE.NEON_AMBER,
            PALETTE.WHITE,
            0.29,
            true,
          );
          const impactX = e.x + e.facing * 36;
          const impactY = e.groundY ?? e.y + 12;
          this.spawnRing(impactX, impactY, 8, 82, PALETTE.NEON_AMBER, 3.8, 0.36, 0.34);
          this.spawnRing(impactX, impactY, 5, 62, PALETTE.NEON_MAGENTA, 2.8, 0.28, 0.85);
          this.spawnRing(impactX, impactY, 3, 40, PALETTE.WHITE, 2.0, 0.2, 0.42);
          this.spawnHammerDebris(impactX, impactY, e.facing, 1.5);
          this.spawnBurst(impactX, impactY - 4, 20, PALETTE.NEON_AMBER, 165, 395, -Math.PI * 0.5, 2.1, 'spark', 260, 0.34);
          this.spawnBurst(impactX, impactY - 4, 12, PALETTE.NEON_MAGENTA, 140, 320, -Math.PI * 0.5, 1.9, 'spark', 220, 0.3);
          this.spawnBurst(impactX, impactY - 4, 10, PALETTE.WHITE, 180, 410, -Math.PI * 0.5, 1.6, 'spark', 180, 0.24);
          if (e.grounded !== false) {
            this.spawnGroundCrack(impactX, impactY, e.facing, 104, PALETTE.NEON_AMBER, 0.78);
          }
        } else {
          // Rail Hammer heavy fan slam + heavy rock/iron debris chunks & electric amber sparks
          this.spawnSlashArc(
            e.x + e.facing * 11,
            e.y - 4,
            e.facing,
            'hammer_slam',
            45,
            -2.15,
            0.78,
            17,
            HAMMER_ORANGE,
            PALETTE.NEON_AMBER,
            PALETTE.WHITE,
            0.24,
            e.isCrit,
          );

          const impactX = e.x + e.facing * 32;
          const impactY = e.groundY ?? e.y + 12;

          // Upward-spraying heavy rock & rusty iron debris chunks
          this.spawnHammerDebris(impactX, impactY, e.facing, 1.0);

          // Ground fracture crack fallback when grounded (deduplicated with explicit vfx:ground_crack)
          if (e.grounded !== false) {
            this.spawnGroundCrack(impactX, impactY, e.facing, 62, PALETTE.NEON_AMBER, 0.6);
          }
        }

        // v8.0 Combo Rank (B/A/S) electric tip particles for directional/air/legacy blade swings not already triggered above
        if (
          this.comboTier > 0 &&
          e.weaponId === 'neon_blade' &&
          style !== 'blade_combo_1' &&
          style !== 'blade_combo_2' &&
          style !== 'blade_combo_3' &&
          style !== 'blade_combo_4_a' &&
          style !== 'blade_combo_4_b' &&
          style !== 'blade_combo_5' &&
          style !== 'blade_dash_slash_8way'
        ) {
          const fallbackTan =
            e.tangentAngle ?? mirrorAngle(SLASH_TANGENT_ANGLES[style] ?? 0, e.facing);
          this.spawnComboRankBladeBonus(
            e.x + Math.cos(fallbackTan) * 26,
            e.y - 6 + Math.sin(fallbackTan) * 20,
            e.facing,
            fallbackTan,
          );
        }
      }),

      bus.on('vfx:ground_crack', (e) => {
        const spawned = this.spawnGroundCrack(
          e.x,
          e.y,
          e.facing,
          e.width ?? 56,
          e.color ?? PALETTE.NEON_AMBER,
          Math.max(0.01, (e.durationMs ?? 550) / 1000),
        );
        if (spawned) {
          this.spawnHammerDebris(e.x, e.y, e.facing);
        }
      }),

      bus.on('vfx:slash_cut', (e) => {
        this.spawnSlashCut(
          e.x,
          e.y,
          e.angle,
          e.length ?? 62,
          e.color ?? PALETTE.NEON_CYAN,
          Math.max(0.01, (e.durationMs ?? 155) / 1000),
        );
      }),

      bus.on('player:afterimage', (e) => {
        this.spawnAfterimage(
          e.x,
          e.y,
          e.facing,
          e.pose,
          e.frameIndex,
          e.tint,
          Math.max(0.01, (e.lifeMs ?? JUICE.AFTERIMAGE_LIFE_MS) / 1000),
          e.scaleX ?? 1,
          e.scaleY ?? 1,
          e.tiltRad ?? 0,
          e.alpha ?? 0.72,
        );
      }),

      bus.on('player:move_fx', (e) => {
        const dir = e.dir ?? 1;
        const intensity = e.intensity ?? 1;

        if (e.kind === 'hammer_charge') {
          // Centripetal amber/white electric arc sparks accelerating INWARD toward hammer head
          const count = Math.max(2, Math.round(4 * intensity));
          for (let i = 0; i < count; i++) {
            const ang = Math.random() * Math.PI * 2;
            const dist = 16 + Math.random() * 16;
            const sx = e.x + Math.cos(ang) * dist;
            const sy = e.y + Math.sin(ang) * dist;
            const col = i === 0 ? PALETTE.WHITE : e.color ?? PALETTE.NEON_AMBER;
            this.spawnChargeParticle(sx, sy, e.x, e.y, col, 0.14 + Math.random() * 0.06);
          }
          // Subtle glowing ember core pixel at hammer head
          this.spawnParticle(
            e.x + (Math.random() - 0.5) * 3,
            e.y + (Math.random() - 0.5) * 3,
            0,
            0,
            0,
            0.9,
            2,
            PALETTE.WHITE,
            0.07,
            'cross',
          );
        } else if (e.kind === 'stop_dust') {
          // Sharp-stop / turn ground dust puffs
          const count = Math.max(3, Math.round(5 * intensity));
          for (let i = 0; i < count; i++) {
            this.spawnParticle(
              e.x + (Math.random() - 0.5) * 6,
              e.y - 1 - Math.random() * 2,
              dir * (26 + Math.random() * 64),
              -12 - Math.random() * 28,
              95,
              0.9,
              2 + (i % 2),
              e.color ?? (i % 2 === 0 ? PALETTE.TEXT_DIM : PALETTE.STEEL_LIGHT),
              0.2 + Math.random() * 0.14,
              'dust',
            );
          }
        } else if (e.kind === 'wall_slide_spark') {
          // Crisp wall-friction sparks kicking away from wall (Player emits dir = -wallDir)
          const awayDir = dir;
          const count = Math.max(2, Math.round(3 * intensity));
          for (let i = 0; i < count; i++) {
            const ang = (awayDir > 0 ? -0.35 : Math.PI + 0.35) + (Math.random() - 0.5) * 0.7;
            const spd = 65 + Math.random() * 105;
            this.spawnParticle(
              e.x,
              e.y + (Math.random() - 0.5) * 6,
              Math.cos(ang) * spd,
              Math.sin(ang) * spd - 20,
              280,
              0.94,
              1.6,
              i === 0 ? PALETTE.WHITE : e.color ?? PALETTE.NEON_AMBER,
              0.14 + Math.random() * 0.1,
              'spark',
            );
          }
        } else if (e.kind === 'scarf_dust') {
          // Subtle drifting 1px cyber-cyan light dust pixel (Player emits dir = -facing, trailing behind)
          const p = this.allocParticle();
          p.x = e.x + (Math.random() - 0.5) * 2;
          p.y = e.y + (Math.random() - 0.5) * 2;
          p.vx = dir * (8 + Math.random() * 14) + (Math.random() - 0.5) * 10;
          p.vy = -8 - Math.random() * 14;
          p.gravity = -6;
          p.drag = 0.96;
          p.size = 1;
          p.color = e.color ?? PALETTE.NEON_CYAN;
          p.life = 0.28 + Math.random() * 0.16;
          p.maxLife = p.life;
          p.kind = 'pixel';
          p.shrink = false;
          p.rot = 0;
          p.vrot = 0;
        } else if (e.kind === 'run_blade_spark') {
          // v2.0 Delicate short cyan/white neon electric sparks trailing from sprinting katana tip
          const count = Math.max(2, Math.round(2.5 * intensity));
          for (let i = 0; i < count; i++) {
            this.spawnParticle(
              e.x + (Math.random() - 0.5) * 3,
              e.y + (Math.random() - 0.5) * 3,
              dir * (38 + Math.random() * 58) + (Math.random() - 0.5) * 16,
              -10 - Math.random() * 34,
              95,
              0.91,
              1.1,
              i === 0 ? PALETTE.WHITE : e.color ?? PALETTE.NEON_CYAN,
              0.09 + Math.random() * 0.07,
              'spark',
            );
          }
          if (Math.random() < 0.6) {
            const dot = this.allocParticle();
            dot.x = e.x + (Math.random() - 0.5) * 2;
            dot.y = e.y + (Math.random() - 0.5) * 2;
            dot.vx = dir * (16 + Math.random() * 24);
            dot.vy = -12 - Math.random() * 18;
            dot.gravity = 40;
            dot.drag = 0.93;
            dot.size = 1;
            dot.color = PALETTE.WHITE;
            dot.life = 0.12 + Math.random() * 0.06;
            dot.maxLife = dot.life;
            dot.kind = 'pixel';
            dot.shrink = false;
            dot.rot = 0;
            dot.vrot = 0;
          }
        } else if (e.kind === 'blade_charge') {
          // v3.0 Centripetal swirling cyan/white plasma wisps converging onto charging katana!
          const count = Math.max(2, Math.round(4 * intensity));
          for (let i = 0; i < count; i++) {
            const ang = Math.random() * Math.PI * 2;
            const dist = 16 + Math.random() * 18;
            const sx = e.x + Math.cos(ang) * dist;
            const sy = e.y + Math.sin(ang) * dist;
            const col = i === 0 ? PALETTE.WHITE : e.color ?? PALETTE.NEON_CYAN;
            this.spawnChargeParticle(sx, sy, e.x, e.y, col, 0.15 + Math.random() * 0.07, dir * 520);
          }
          this.spawnParticle(
            e.x + (Math.random() - 0.5) * 3,
            e.y + (Math.random() - 0.5) * 3,
            0,
            0,
            0,
            0.9,
            2,
            e.color ?? PALETTE.NEON_CYAN,
            0.07,
            'cross',
          );
        } else if (e.kind === 'hammer_overcharge') {
          // v3.0 Intense centripetal swirling amber/white/magenta electromagnetic coil particles!
          const count = Math.max(3, Math.round(5 * intensity));
          for (let i = 0; i < count; i++) {
            const ang = Math.random() * Math.PI * 2;
            const dist = 18 + Math.random() * 20;
            const sx = e.x + Math.cos(ang) * dist;
            const sy = e.y + Math.sin(ang) * dist;
            const col =
              i === 0
                ? PALETTE.WHITE
                : i === 1 && intensity > 0.75
                  ? PALETTE.NEON_MAGENTA
                  : e.color ?? PALETTE.NEON_AMBER;
            this.spawnChargeParticle(sx, sy, e.x, e.y, col, 0.14 + Math.random() * 0.07, -dir * 620);
          }
          this.spawnParticle(
            e.x + (Math.random() - 0.5) * 4,
            e.y + (Math.random() - 0.5) * 4,
            0,
            0,
            0,
            0.9,
            2.5,
            PALETTE.WHITE,
            0.08,
            'cross',
          );
        } else if (e.kind === 'dash_burst') {
          // v3.0 Crisp 8-way phase dash burst sparks & neon motes
          // v7.0 When emitted at low intensity (<= 0.5) on wall-slide/wall-jump thruster refresh,
          // add crisp thruster-recharge micro-sparks & subtle boot recharge ring!
          const count = Math.max(4, Math.round(7 * intensity));
          const baseColor = e.color ?? PALETTE.NEON_CYAN;
          const burstAngle = dir > 0 ? Math.PI : 0;
          this.spawnBurst(e.x, e.y, count, baseColor, 85, 225, burstAngle, Math.PI * 1.4, 'spark', 35, 0.18);
          this.spawnBurst(e.x, e.y, Math.max(2, Math.round(count * 0.5)), PALETTE.WHITE, 95, 250, burstAngle, Math.PI, 'spark', 20, 0.13);
          if (intensity <= 0.55) {
            this.spawnRing(e.x, e.y, 4, 16, SILVER_CYAN, 1.5, 0.17, 0.52);
            for (let k = 0; k < 5; k++) {
              const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.4 + dir * 0.3;
              const spd = 45 + Math.random() * 75;
              this.spawnParticle(
                e.x + (Math.random() - 0.5) * 6,
                e.y + (Math.random() - 0.5) * 4,
                Math.cos(ang) * spd,
                Math.sin(ang) * spd - 18,
                30,
                0.92,
                k % 2 === 0 ? 1.8 : 1.2,
                k % 2 === 0 ? SILVER_CYAN : PALETTE.WHITE,
                0.18 + Math.random() * 0.1,
                k === 0 ? 'cross' : 'spark',
              );
            }
          }
        } else if (e.kind === 'flask_mist') {
          // v8.0 Rising emerald-cyan nano-mist particles drifting gently off recovering samurai
          const count = Math.max(3, Math.round(5 * intensity));
          for (let i = 0; i < count; i++) {
            this.spawnParticle(
              e.x + (Math.random() - 0.5) * 16,
              e.y + (Math.random() - 0.5) * 14,
              (Math.random() - 0.5) * 20,
              -26 - Math.random() * 44,
              -14,
              0.96,
              i % 2 === 0 ? 2 : 1.5,
              i === 0 ? PALETTE.WHITE : i % 3 === 0 ? PALETTE.NEON_CYAN : e.color ?? FLASK_EMERALD,
              0.38 + Math.random() * 0.24,
              i % 2 === 0 ? 'cross' : 'pixel',
            );
          }
        } else if (e.kind === 'chiburi_spark') {
          // v8.0 Crisp Chiburi blade-flick electric arc droplets
          const count = Math.max(4, Math.round(6 * intensity));
          const flickAng = dir > 0 ? 0.52 : Math.PI - 0.52;
          this.spawnBurst(e.x, e.y, count, e.color ?? PALETTE.NEON_CYAN, 110, 240, flickAng, 0.72, 'spark', 180, 0.2);
          this.spawnBurst(e.x, e.y, Math.max(2, Math.round(count * 0.5)), PALETTE.WHITE, 130, 270, flickAng, 0.48, 'spark', 140, 0.15);
        } else if (e.kind === 'charge_echo_aura') {
          // v8.0 Swirling violet-cyan/crimson Lv.2/Lv.3 Charge Evolution aura wisps
          const count = Math.max(3, Math.round(4 * intensity));
          for (let i = 0; i < count; i++) {
            const ang = Math.random() * Math.PI * 2;
            const dist = 16 + Math.random() * 18;
            const sx = e.x + Math.cos(ang) * dist;
            const sy = e.y + Math.sin(ang) * dist;
            const col = i === 0 ? PALETTE.WHITE : e.color ?? ECHO_VIOLET;
            this.spawnChargeParticle(sx, sy, e.x, e.y, col, 0.16 + Math.random() * 0.08, dir * 560);
          }
        }
      }),

      bus.on('combat:bullet_deflected', (e) => {
        // v2.0 Katana Bullet Deflection: dazzling 4-point star flare + cyan/white shockwave rings + metallic sparks
        const speed = Math.hypot(e.vx, e.vy);
        const deflectAngle =
          speed > 1 ? Math.atan2(e.vy, e.vx) : e.facing > 0 ? 0 : Math.PI;

        // Dazzling pure-white & cyber-cyan 4-point specular star flare
        this.spawnStarFlare(
          e.x,
          e.y,
          34,
          28,
          14,
          5.5,
          3.2,
          PALETTE.NEON_CYAN,
          PALETTE.NEON_MAGENTA,
          0,
          0,
          0.25,
          'deflect',
        );

        // Expanding cyber-cyan & blazing pure-white shockwave rings
        this.spawnRing(e.x, e.y, 5, 44, PALETTE.NEON_CYAN, 3, 0.28, 1);
        this.spawnRing(e.x, e.y, 2, 28, PALETTE.WHITE, 1.8, 0.18, 1);

        // Crisp sword-clash cut flash across the deflection point
        this.spawnSlashCut(e.x, e.y, deflectAngle + Math.PI * 0.28, 46, PALETTE.NEON_CYAN, 0.13);

        // High-velocity metallic sparks spraying along the deflected trajectory
        this.spawnBurst(e.x, e.y, 14, PALETTE.WHITE, 220, 450, deflectAngle, 0.62, 'spark', 110, 0.24);
        this.spawnBurst(e.x, e.y, 14, PALETTE.NEON_CYAN, 190, 405, deflectAngle, 0.85, 'spark', 130, 0.28);
        this.spawnBurst(e.x, e.y, 6, PALETTE.NEON_AMBER, 155, 315, deflectAngle, 1.15, 'spark', 230, 0.24);
        // Tight backward steel ricochet sparks
        this.spawnBurst(e.x, e.y, 4, PALETTE.WHITE, 110, 210, deflectAngle + Math.PI, 1.1, 'spark', 170, 0.16);
      }),

      bus.on('player:draw_slash', (e) => {
        this.spawnDrawSlashFlash(e.x, e.y, e.facing, e.attackDir);
      }),

      bus.on('player:pogo_bounce', (e) => {
        // v2.5 Aerial Pogo Bounce: crisp expanding cyan-white horizontal impact ring (scaleY: 0.42) + upward bounce sparks
        this.spawnRing(e.x, e.y, 4, 34, PALETTE.NEON_CYAN, 2.6, 0.24, 0.42);
        this.spawnRing(e.x, e.y, 2, 22, PALETTE.WHITE, 1.6, 0.16, 0.42);
        // Upward kinetic rebound spark burst beneath boots
        this.spawnBurst(e.x, e.y - 2, 12, PALETTE.NEON_CYAN, 120, 265, -Math.PI * 0.5, 1.15, 'spark', 140, 0.22);
        this.spawnBurst(e.x, e.y - 2, 7, PALETTE.WHITE, 150, 305, -Math.PI * 0.5, 0.85, 'spark', 90, 0.17);
        // Horizontal impact plane sparks fanning out left & right
        this.spawnBurst(e.x + 4, e.y, 3, PALETTE.NEON_CYAN, 105, 195, -0.18, 0.35, 'spark', 120, 0.16);
        this.spawnBurst(e.x - 4, e.y, 3, PALETTE.NEON_CYAN, 105, 195, Math.PI + 0.18, 0.35, 'spark', 120, 0.16);
        if (e.source === 'bullet') {
          this.spawnStarFlare(
            e.x,
            e.y,
            20,
            15,
            8,
            3.6,
            2.0,
            PALETTE.NEON_CYAN,
            PALETTE.NEON_MAGENTA,
            0,
            0,
            0.2,
            'draw',
          );
        }
      }),

      bus.on('player:weapon_swap', (e) => {
        // v2.5 Weapon-Swap Flash: short crisp flash burst & micro star flare in NEON_CYAN (katana) or NEON_AMBER (hammer)
        if (typeof e.x !== 'number' || typeof e.y !== 'number') return;
        const isHammer = e.weaponId === 'rail_hammer';
        const color = isHammer ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN;
        const accent = isHammer ? HAMMER_ORANGE : PALETTE.NEON_MAGENTA;
        this.spawnStarFlare(
          e.x,
          e.y,
          isHammer ? 18 : 16,
          isHammer ? 14 : 13,
          isHammer ? 6 : 0,
          3.0,
          1.8,
          color,
          accent,
          0,
          isHammer ? 2.0 : 0,
          0.18,
          'swap',
        );
        this.spawnRing(e.x, e.y, 3, isHammer ? 22 : 18, color, 1.8, 0.16, 1);
        this.spawnBurst(e.x, e.y, 8, color, 75, 185, 0, Math.PI * 2, 'spark', 120, 0.16);
        this.spawnBurst(e.x, e.y, 4, PALETTE.WHITE, 90, 200, 0, Math.PI * 2, 'spark', 80, 0.12);
      }),

      bus.on('player:sheathe_glint', (e) => {
        // v2.0 Iconic crisp cyan-white 4-point cross-star glint ✦ right at scabbard tsuba (e.x, e.y)
        this.spawnStarFlare(
          e.x,
          e.y,
          21,
          15,
          0,
          3.6,
          1.9,
          PALETTE.NEON_CYAN,
          PALETTE.NEON_CYAN,
          0,
          0,
          0.34,
          'sheathe',
        );

        // 2-3 delicate micro-glitter sparks twinkling off the tsuba
        for (let i = 0; i < 3; i++) {
          const ang = -Math.PI * 0.7 + i * 1.1 + (Math.random() - 0.5) * 0.35;
          const spd = 16 + Math.random() * 20;
          this.spawnParticle(
            e.x + Math.cos(ang) * 2,
            e.y + Math.sin(ang) * 2,
            Math.cos(ang) * spd,
            Math.sin(ang) * spd - 6,
            18,
            0.94,
            1,
            i === 1 ? PALETTE.NEON_CYAN : PALETTE.WHITE,
            0.24 + Math.random() * 0.14,
            i === 0 ? 'cross' : 'pixel',
          );
        }
      }),

      bus.on('player:dash', (e) => {
        // v3.0 8-way Phase Dash burst strictly oriented along (e.dirX, e.dirY)
        const rawX = e.dirX ?? e.facing;
        const rawY = e.dirY ?? 0;
        const mag = Math.hypot(rawX, rawY);
        const ux = mag > 0.001 ? rawX / mag : e.facing;
        const uy = mag > 0.001 ? rawY / mag : 0;
        const dashAngle = Math.atan2(uy, ux);
        const exhaustAngle = dashAngle + Math.PI;

        this.spawnRing(e.x, e.y, 4, 26, PALETTE.NEON_CYAN, 2.2, 0.19, 1);
        // Directional thrust exhaust strictly opposite 8-way dash vector
        this.spawnBurst(e.x - ux * 6, e.y - uy * 6, 13, PALETTE.NEON_CYAN, 95, 245, exhaustAngle, 0.72, 'spark', 30, 0.22);
        this.spawnBurst(e.x - ux * 4, e.y - uy * 4, 5, PALETTE.WHITE, 120, 275, exhaustAngle, 0.45, 'spark', 18, 0.16);
        // Crisp forward speed sparks streaking along the 8-way dash vector
        this.spawnBurst(e.x + ux * 6, e.y + uy * 6, 5, PALETTE.WHITE, 140, 290, dashAngle, 0.42, 'spark', 15, 0.15);
        if (e.leavesArc) {
          this.spawnBurst(e.x, e.y, 9, PALETTE.WHITE, 75, 195, exhaustAngle, 1.0, 'spark', 55, 0.24);
          this.spawnBurst(e.x, e.y, 6, PALETTE.NEON_CYAN, 65, 175, exhaustAngle, 1.25, 'pixel', 45, 0.22);
        }
      }),

      bus.on('player:jump', (e) => {
        if (e.isDoubleJump) {
          // Vivid horizontal cyan thruster ring wave beneath player's feet + downward thruster sparks
          this.spawnRing(e.x, e.y + 4, 4, 30, PALETTE.NEON_CYAN, 2.5, 0.24, 0.32);
          this.spawnRing(e.x, e.y + 4, 2, 18, PALETTE.WHITE, 1.5, 0.16, 0.3);
          this.spawnBurst(
            e.x,
            e.y + 3,
            12,
            PALETTE.NEON_CYAN,
            70,
            190,
            Math.PI * 0.5,
            0.95,
            'spark',
            180,
            0.22,
          );
          this.spawnBurst(
            e.x,
            e.y + 3,
            6,
            PALETTE.WHITE,
            60,
            145,
            Math.PI * 0.5,
            0.65,
            'spark',
            120,
            0.16,
          );
          this.spawnBurst(
            e.x,
            e.y + 4,
            5,
            PALETTE.NEON_AMBER,
            45,
            120,
            Math.PI * 0.5,
            0.7,
            'pixel',
            140,
            0.2,
          );
        } else if (e.isWallJump) {
          this.spawnBurst(
            e.x,
            e.y,
            9,
            PALETTE.NEON_AMBER,
            65,
            165,
            -Math.PI * 0.5,
            Math.PI,
            'spark',
            260,
            0.22,
          );
          this.spawnBurst(
            e.x,
            e.y,
            5,
            PALETTE.TEXT_DIM,
            30,
            75,
            -Math.PI * 0.5,
            1.8,
            'dust',
            120,
            0.22,
          );
          // v7.0 Thruster-recharge micro-sparks on wall-jump
          this.spawnBurst(
            e.x,
            e.y + 4,
            4,
            SILVER_CYAN,
            55,
            125,
            -Math.PI * 0.5,
            1.4,
            'cross',
            40,
            0.2,
          );
        } else {
          // Crisp horizontal ground takeoff dust puff
          for (let i = 0; i < 8; i++) {
            const side = i % 2 === 0 ? 1 : -1;
            this.spawnParticle(
              e.x + (Math.random() - 0.5) * 8,
              e.y - 1,
              side * (24 + Math.random() * 58),
              -14 - Math.random() * 32,
              110,
              0.91,
              2 + (i % 2),
              i % 3 === 0 ? PALETTE.STEEL_LIGHT : PALETTE.TEXT_DIM,
              0.2 + Math.random() * 0.12,
              'dust',
            );
          }
        }
      }),

      bus.on('player:land', (e) => {
        const isDownDashSlam = Boolean(e.isDownDashSlam);
        const scale = isDownDashSlam
          ? 1.45
          : Math.max(0.3, Math.min(1.45, (e.impactSpeed - 110) / 310));
        const heavy = isDownDashSlam || e.impactSpeed > 310;
        const count = isDownDashSlam ? 18 : Math.round(5 + scale * 9);
        for (let i = 0; i < count; i++) {
          const dir = i % 2 === 0 ? 1 : -1;
          this.spawnParticle(
            e.x + (Math.random() - 0.5) * (isDownDashSlam ? 16 : 10),
            e.y - 1,
            dir * ((isDownDashSlam ? 52 : 28) + Math.random() * (60 + scale * (isDownDashSlam ? 125 : 85))),
            -12 - Math.random() * (22 + scale * (isDownDashSlam ? 58 : 46)),
            210,
            0.91,
            heavy ? 3 : 2,
            heavy && i % 3 === 0 ? PALETTE.NEON_CYAN : PALETTE.TEXT_DIM,
            (isDownDashSlam ? 0.26 : 0.2) + Math.random() * 0.16,
            'dust',
          );
        }
        if (isDownDashSlam) {
          // v3.0 Down-Dash Slam landing: sharp horizontal cyan-white shockwave rings + lateral ground sparks
          this.spawnRing(e.x, e.y, 6, 48, PALETTE.NEON_CYAN, 2.8, 0.26, 0.3);
          this.spawnRing(e.x, e.y, 3, 30, PALETTE.WHITE, 1.8, 0.18, 0.28);
          this.spawnBurst(e.x + 6, e.y - 2, 6, PALETTE.NEON_CYAN, 110, 240, -0.18, 0.4, 'spark', 150, 0.2);
          this.spawnBurst(e.x - 6, e.y - 2, 6, PALETTE.NEON_CYAN, 110, 240, Math.PI + 0.18, 0.4, 'spark', 150, 0.2);
          this.spawnBurst(e.x, e.y - 2, 5, PALETTE.WHITE, 80, 190, -Math.PI * 0.5, 1.8, 'spark', 180, 0.16);
        } else if (heavy) {
          this.spawnRing(e.x, e.y, 4, 24, PALETTE.STEEL_LIGHT, 1.5, 0.2, 0.34);
        }
      }),

      bus.on('player:hurt', (e) => {
        const absorbedOnly = e.damage <= 0 && e.shieldAbsorbed > 0;
        const color = absorbedOnly ? PALETTE.NEON_CYAN : PALETTE.NEON_MAGENTA;
        this.spawnBurst(
          e.x,
          e.y,
          16,
          color,
          75,
          210,
          e.knockbackDir > 0 ? 0 : Math.PI,
          1.8,
          'spark',
          320,
          0.32,
        );
        this.spawnRing(e.x, e.y, 6, 30, color, 2, 0.24, 1);
        if (e.damage > 0) {
          this.spawnFloatingText(
            e.x,
            e.y - 16,
            `-${Math.round(e.damage)}`,
            PALETTE.NEON_MAGENTA,
            10,
            true,
            0.75,
          );
        } else if (e.shieldAbsorbed > 0) {
          this.spawnFloatingText(
            e.x,
            e.y - 16,
            `-${Math.round(e.shieldAbsorbed)}`,
            PALETTE.NEON_CYAN,
            9,
            true,
            0.65,
          );
        }
      }),

      bus.on('player:heal', (e) => {
        for (let i = 0; i < 12; i++) {
          this.spawnParticle(
            e.x + (Math.random() - 0.5) * 18,
            e.y + (Math.random() - 0.5) * 20,
            (Math.random() - 0.5) * 24,
            -30 - Math.random() * 55,
            -10,
            0.96,
            2,
            i % 3 === 0 ? PALETTE.WHITE : PALETTE.ACID_GREEN,
            0.45 + Math.random() * 0.25,
            i % 2 === 0 ? 'cross' : 'pixel',
          );
        }
        this.spawnFloatingText(
          e.x,
          e.y - 18,
          `+${Math.round(e.amount)}`,
          PALETTE.ACID_GREEN,
          10,
          true,
          0.75,
        );
      }),

      bus.on('player:die', (e) => {
        this.spawnRing(e.x, e.y, 4, 54, PALETTE.NEON_MAGENTA, 3, 0.45, 1);
        this.spawnRing(e.x, e.y, 2, 36, PALETTE.NEON_CYAN, 2, 0.35, 1);
        this.spawnBurst(e.x, e.y, 28, PALETTE.NEON_CYAN, 50, 220, 0, Math.PI * 2, 'pixel', 320, 0.65);
        this.spawnBurst(e.x, e.y, 18, PALETTE.NEON_MAGENTA, 60, 240, 0, Math.PI * 2, 'spark', 240, 0.55);
      }),

      bus.on('player:ability_unlock', (e) => {
        const color = e.abilityId === 'phase_dash' ? PALETTE.NEON_MAGENTA : PALETTE.NEON_CYAN;
        const label = e.abilityId === 'phase_dash' ? 'PHASE DASH!' : 'THRUSTER JUMP!';
        this.spawnRing(e.x, e.y, 6, 72, color, 3, 0.55, 1);
        this.spawnRing(e.x, e.y, 2, 46, PALETTE.WHITE, 2, 0.38, 1);
        for (let i = 0; i < 32; i++) {
          this.spawnParticle(
            e.x + (Math.random() - 0.5) * 24,
            e.y + 8 - Math.random() * 16,
            (Math.random() - 0.5) * 90,
            -80 - Math.random() * 160,
            90,
            0.95,
            i % 3 === 0 ? 3 : 2,
            i % 4 === 0 ? PALETTE.WHITE : color,
            0.55 + Math.random() * 0.4,
            i % 2 === 0 ? 'spark' : 'pixel',
          );
        }
        this.spawnFloatingText(e.x, e.y - 26, label, color, 11, true, 1.25);
      }),

      bus.on('enemy:hit', (e) => {
        // v3.0 Strict Acid DoT separation: small corrosive fizz bubbles ONLY (NEVER melee hit sparks or slash bursts!)
        if (e.isDot) {
          for (let i = 0; i < 5; i++) {
            const p = this.allocParticle();
            p.x = e.x + (Math.random() - 0.5) * 14;
            p.y = e.y + (Math.random() - 0.5) * 16;
            p.vx = (Math.random() - 0.5) * 20;
            p.vy = -18 - Math.random() * 28;
            p.gravity = -14;
            p.drag = 0.94;
            p.size = i % 2 === 0 ? 2 : 1;
            p.color =
              i === 0
                ? PALETTE.WHITE
                : i % 3 === 0
                  ? PALETTE.ACID_GREEN_DIM
                  : PALETTE.ACID_GREEN;
            p.life = 0.24 + Math.random() * 0.18;
            p.maxLife = p.life;
            p.kind = 'pixel';
            p.shrink = true;
            p.rot = 0;
            p.vrot = 0;
          }
          return;
        }

        const fallbackAngle = e.facing > 0 ? 0 : Math.PI;
        const slashAngle = e.slashAngle ?? fallbackAngle;
        const ix = e.impactX ?? e.x;
        const iy = e.impactY ?? e.y;

        if (e.shieldBroken) {
          // Dramatic Riot Enforcer energy shield shatter: tumbling angular blue/cyan shards + hex shatter ring
          this.spawnHexRipple(ix, iy, e.facing, 6, 38, SHIELD_BLUE, 0.3, true);
          this.spawnRing(ix, iy, 6, 48, PALETTE.NEON_CYAN, 3, 0.34, 1);
          this.spawnRing(ix, iy, 2, 26, PALETTE.WHITE, 2, 0.2, 1);
          this.spawnShieldShards(ix, iy, 20);
          this.spawnBurst(ix, iy, 14, PALETTE.WHITE, 140, 310, slashAngle, 0.78, 'spark', 180, 0.28);
          this.spawnBurst(ix, iy, 10, SHIELD_BLUE, 120, 260, slashAngle, 1.3, 'spark', 200, 0.32);
          this.spawnFloatingText(e.x, e.y - 22, 'BREAK!', PALETTE.NEON_CYAN, 12, true, 0.9);
          if (e.damage > 0) {
            this.spawnFloatingText(e.x, e.y - 10, `${Math.round(e.damage)}`, PALETTE.NEON_AMBER, 10, true, 0.72);
          }
          return;
        }

        if (e.blocked) {
          // Riot Enforcer shield block: expanding blue hexagonal energy ripple + crisp cyan/white ricochet sparks
          const bx = e.impactX ?? e.x - e.facing * 8;
          const by = e.impactY ?? e.y;
          const deflectAngle = fallbackAngle + Math.PI;
          this.spawnHexRipple(bx, by, e.facing, 4, 24, SHIELD_BLUE, 0.22, false);
          this.spawnBurst(bx, by, 9, PALETTE.NEON_CYAN, 115, 255, deflectAngle, 1.15, 'spark', 210, 0.22);
          this.spawnBurst(bx, by, 6, PALETTE.WHITE, 130, 275, deflectAngle, 0.85, 'spark', 180, 0.16);
          this.spawnFloatingText(e.x, e.y - 18, 'SHIELD', SHIELD_BLUE, 9, true, 0.65);
          return;
        }

        // Standard / Crit / Finisher / Backstab hit: directional TANGENT hit sparks (±22° fan along slashAngle!)
        const isBig = e.isCrit || e.isBackstab || Boolean(e.isFinisher) || Boolean(e.isHeavy);
        const primaryColor = e.isHeavy
          ? PALETTE.NEON_AMBER
          : e.isCrit
            ? PALETTE.NEON_AMBER
            : e.isBackstab
              ? PALETTE.NEON_MAGENTA
              : PALETTE.NEON_CYAN;

        // Tight directional tangent fan (±22° = 0.38 rad -> total spread 0.76 rad)
        this.spawnBurst(
          ix,
          iy,
          isBig ? 15 : 9,
          primaryColor,
          isBig ? 175 : 145,
          isBig ? 360 : 275,
          slashAngle,
          0.76,
          'spark',
          160,
          isBig ? 0.27 : 0.2,
        );
        // Razor white-hot leading tangent needles (±15° = 0.26 rad -> spread 0.52 rad)
        this.spawnBurst(
          ix,
          iy,
          isBig ? 8 : 4,
          PALETTE.WHITE,
          190,
          isBig ? 390 : 290,
          slashAngle,
          0.52,
          'spark',
          120,
          0.16,
        );
        // Subtle backward shear sparks along opposite tangent for slicing feel
        this.spawnBurst(
          ix,
          iy,
          isBig ? 4 : 2,
          primaryColor,
          95,
          185,
          slashAngle + Math.PI,
          0.5,
          'spark',
          180,
          0.15,
        );

        // Crit / finisher piercing Slash Cut highlight line (deduplicated with explicit vfx:slash_cut)
        if (e.isCrit || e.isFinisher) {
          const cutColor = e.isBackstab
            ? PALETTE.NEON_MAGENTA
            : e.isHeavy
              ? PALETTE.NEON_AMBER
              : PALETTE.NEON_CYAN;
          this.spawnSlashCut(ix, iy, slashAngle, e.isFinisher ? 72 : 58, cutColor, 0.155);
        }

        if (e.isCrit) {
          this.spawnRing(ix, iy, 4, 24, PALETTE.NEON_AMBER, 2, 0.2, 1);
          this.spawnFloatingText(
            e.x + (Math.random() - 0.5) * 6,
            e.y - 18,
            `${Math.round(e.damage)}!`,
            PALETTE.NEON_AMBER,
            13,
            true,
            0.82,
          );
          if (e.isBackstab) {
            this.spawnFloatingText(e.x, e.y - 30, 'BACKSTAB', PALETTE.NEON_MAGENTA, 8, true, 0.72);
          }
        } else if (e.isBackstab) {
          this.spawnFloatingText(
            e.x + (Math.random() - 0.5) * 6,
            e.y - 18,
            `${Math.round(e.damage)}✦`,
            PALETTE.NEON_MAGENTA,
            11,
            true,
            0.78,
          );
        } else {
          this.spawnFloatingText(
            e.x + (Math.random() - 0.5) * 8,
            e.y - 15,
            `${Math.round(e.damage)}`,
            PALETTE.TEXT_LIGHT,
            9,
            false,
            0.64,
          );
        }
      }),

      bus.on('enemy:kill', (e) => {
        if (e.isBoss) {
          this.spawnRing(e.x, e.y, 8, 96, PALETTE.NEON_MAGENTA, 4, 0.65, 1);
          this.spawnRing(e.x, e.y, 4, 68, PALETTE.NEON_AMBER, 3, 0.5, 1);
          this.spawnRing(e.x, e.y, 2, 44, PALETTE.WHITE, 2, 0.35, 1);
          this.spawnBurst(e.x, e.y, 42, PALETTE.NEON_MAGENTA, 60, 290, 0, Math.PI * 2, 'spark', 260, 0.75);
          this.spawnBurst(e.x, e.y, 32, PALETTE.NEON_AMBER, 50, 260, 0, Math.PI * 2, 'pixel', 380, 0.8);
          this.spawnBurst(e.x, e.y, 20, PALETTE.RUST_LIGHT, 40, 210, 0, Math.PI * 2, 'debris', 460, 0.85);
        } else {
          this.spawnRing(e.x, e.y, 4, 30, PALETTE.NEON_MAGENTA, 2, 0.25, 1);
          this.spawnBurst(e.x, e.y, 14, PALETTE.NEON_MAGENTA, 65, 210, 0, Math.PI * 2, 'spark', 280, 0.38);
          this.spawnBurst(e.x, e.y, 10, PALETTE.RUST_LIGHT, 50, 175, -Math.PI * 0.5, Math.PI * 1.4, 'debris', 440, 0.48);
          this.spawnBurst(e.x, e.y, 6, PALETTE.NEON_AMBER, 40, 140, -Math.PI * 0.5, Math.PI, 'pixel', 220, 0.42);
        }
      }),

      bus.on('world:wall_broken', (e) => {
        this.spawnRing(e.x, e.y, 6, 38, PALETTE.NEON_AMBER, 2.5, 0.3, 1);
        this.spawnBurst(e.x, e.y, 18, PALETTE.RUST_BROWN, 60, 220, -Math.PI * 0.5, Math.PI * 1.6, 'debris', 520, 0.58);
        this.spawnBurst(e.x, e.y, 12, PALETTE.NEON_AMBER, 80, 240, 0, Math.PI * 2, 'spark', 320, 0.42);
        this.spawnBurst(e.x, e.y, 8, PALETTE.STEEL_LIGHT, 50, 180, -Math.PI * 0.5, Math.PI * 1.4, 'debris', 540, 0.54);
      }),

      bus.on('world:laser_pass', (e) => {
        this.spawnRing(e.x, e.y, 4, 28, PALETTE.NEON_CYAN, 2, 0.24, 1);
        this.spawnBurst(e.x, e.y, 12, PALETTE.NEON_CYAN, 70, 195, 0, Math.PI * 2, 'spark', 60, 0.28);
        this.spawnBurst(e.x, e.y, 8, PALETTE.NEON_MAGENTA, 60, 175, 0, Math.PI * 2, 'pixel', 60, 0.26);
      }),

      bus.on('combat:shockwave', (e) => {
        const color = e.color || PALETTE.NEON_AMBER;
        // v7.0 Unparryable heavy projectile slash rejection: dark-red & crimson rejection sparks + X-cut!
        if (color === BIO_CRIMSON_ACCENT || color === BIO_DARK_CRIMSON) {
          this.spawnRing(e.x, e.y, 4, Math.max(24, e.radius), BIO_DARK_CRIMSON, 3.4, 0.28, 1);
          this.spawnRing(e.x, e.y, 2, Math.max(18, e.radius * 0.78), BIO_CRIMSON_ACCENT, 2.0, 0.22, 1);
          this.spawnSlashCut(e.x, e.y, 0.78, 30, BIO_CRIMSON_ACCENT, 0.16, true);
          this.spawnSlashCut(e.x, e.y, -0.78, 30, BIO_DARK_CRIMSON, 0.16, true);
          this.spawnBurst(e.x, e.y, 12, BIO_DARK_CRIMSON, 120, 290, 0, Math.PI * 2, 'spark', 220, 0.28);
          this.spawnBurst(e.x, e.y, 10, BIO_CRIMSON_ACCENT, 140, 320, 0, Math.PI * 2, 'spark', 180, 0.24);
          this.spawnBurst(e.x, e.y, 6, PALETTE.NEON_MAGENTA, 90, 220, 0, Math.PI * 2, 'shard', 340, 0.3);
          return;
        }
        this.spawnRing(e.x, e.y, 6, Math.max(24, e.radius), color, 3, 0.34, 1);
        this.spawnBurst(e.x, e.y, 14, color, 80, 210, 0, Math.PI * 2, 'spark', 120, 0.3);
      }),

      bus.on('combat:chain_lightning', (e) => {
        this.spawnLightningBolt(e.from.x, e.from.y, e.to.x, e.to.y, PALETTE.NEON_CYAN, 0.2);
        this.spawnBurst(e.to.x, e.to.y, 8, PALETTE.NEON_CYAN, 60, 170, 0, Math.PI * 2, 'spark', 120, 0.22);
        this.spawnFloatingText(
          e.to.x,
          e.to.y - 16,
          `${Math.round(e.damage)}⚡`,
          PALETTE.NEON_CYAN,
          10,
          true,
          0.65,
        );
      }),

      bus.on('boss:phase_change', (e) => {
        this.spawnRing(e.x, e.y, 10, 110, PALETTE.NEON_MAGENTA, 4, 0.65, 1);
        this.spawnRing(e.x, e.y, 4, 72, PALETTE.WHITE, 2.5, 0.45, 1);
        this.spawnBurst(e.x, e.y, 38, PALETTE.NEON_MAGENTA, 90, 310, 0, Math.PI * 2, 'spark', 140, 0.68);
        this.spawnBurst(e.x, e.y, 24, PALETTE.NEON_AMBER, 70, 250, -Math.PI * 0.5, Math.PI, 'pixel', 320, 0.62);
        this.spawnFloatingText(e.x, e.y - 38, 'OVERDRIVE!', PALETTE.NEON_MAGENTA, 12, true, 1.15);
      }),

      bus.on('pickup:shards', (e) => {
        this.spawnBurst(e.x, e.y, 8, PALETTE.NEON_AMBER, 35, 110, -Math.PI * 0.5, Math.PI * 1.2, 'cross', 100, 0.35);
        this.spawnFloatingText(
          e.x,
          e.y - 14,
          `+${Math.round(e.amount)}◈`,
          PALETTE.NEON_AMBER,
          9,
          true,
          0.72,
        );
      }),

      bus.on('pickup:relic', (e) => {
        void e;
      }),

      // v3.0 Charge Lock-On Full Threshold: bright 4-point cross StarFlare + tight lock-on cyan/amber pulse ring!
      bus.on('player:charge_full', (e) => {
        const isHammer = e.weaponId === 'rail_hammer';
        const color = isHammer ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN;
        const accent = isHammer ? PALETTE.NEON_MAGENTA : PALETTE.NEON_AMBER;
        this.spawnStarFlare(
          e.x,
          e.y,
          30,
          24,
          12,
          5.0,
          2.6,
          color,
          accent,
          0,
          isHammer ? 1.8 : 0,
          0.28,
          'charge',
        );
        // Tight contracting lock-on pulse ring + sharp inner release ring
        this.spawnRing(e.x, e.y, 28, 5, color, 2.4, 0.18, 1);
        this.spawnRing(e.x, e.y, 4, 24, PALETTE.WHITE, 1.5, 0.16, 1);
        this.spawnBurst(e.x, e.y, 10, color, 80, 210, 0, Math.PI * 2, 'spark', 40, 0.2);
        this.spawnBurst(e.x, e.y, 6, PALETTE.WHITE, 100, 240, 0, Math.PI * 2, 'spark', 20, 0.15);
      }),

      // v3.0 Charged Attack Ultimate Release: explosive weapon/direction burst + StarFlare!
      bus.on('player:charge_release', (e) => {
        const isHammer = e.weaponId === 'rail_hammer';
        const color = isHammer ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN;
        const accent = isHammer ? PALETTE.NEON_MAGENTA : PALETTE.NEON_AMBER;
        const fullMult = e.isFullCharge ? 1.25 : 0.9;
        const dirAngle =
          e.attackDir === 'up'
            ? -Math.PI * 0.5
            : e.attackDir === 'down'
              ? Math.PI * 0.5
              : e.attackDir === 'left'
                ? Math.PI
                : e.attackDir === 'right'
                  ? 0
                  : e.facing > 0
                    ? 0
                    : Math.PI;

        this.spawnStarFlare(
          e.x + Math.cos(dirAngle) * 10,
          e.y + Math.sin(dirAngle) * 10,
          Math.round(34 * fullMult),
          Math.round(24 * fullMult),
          Math.round(14 * fullMult),
          5.5,
          2.8,
          color,
          accent,
          0,
          0,
          0.26,
          'charge',
        );
        this.spawnRing(e.x, e.y, 6, Math.round(44 * fullMult), color, 3.0, 0.24, 1);
        this.spawnRing(e.x, e.y, 3, Math.round(28 * fullMult), PALETTE.WHITE, 1.8, 0.16, 1);
        this.spawnBurst(
          e.x + Math.cos(dirAngle) * 8,
          e.y + Math.sin(dirAngle) * 8,
          Math.round(16 * fullMult),
          color,
          170,
          410,
          dirAngle,
          0.92,
          'spark',
          isHammer ? 180 : 40,
          0.26,
        );
        this.spawnBurst(
          e.x + Math.cos(dirAngle) * 8,
          e.y + Math.sin(dirAngle) * 8,
          Math.round(10 * fullMult),
          PALETTE.WHITE,
          200,
          460,
          dirAngle,
          0.55,
          'spark',
          isHammer ? 140 : 25,
          0.2,
        );
        if (e.isFullCharge) {
          this.spawnBurst(e.x, e.y, 6, accent, 140, 310, dirAngle, 1.2, 'spark', 60, 0.22);
        }
      }),

      // v3.0 Quick-Swap Morph Attack: cyan-gold interwoven spark burst + StarFlare!
      bus.on('player:morph_attack', (e) => {
        const dirAngle = e.facing > 0 ? 0 : Math.PI;
        const primary = e.toWeapon === 'rail_hammer' ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN;
        const secondary = e.toWeapon === 'rail_hammer' ? PALETTE.NEON_CYAN : PALETTE.NEON_AMBER;
        this.spawnStarFlare(
          e.x + e.facing * 8,
          e.y - 4,
          26,
          18,
          10,
          4.4,
          2.3,
          primary,
          secondary,
          0,
          1.2,
          0.22,
          'morph',
        );
        this.spawnRing(e.x + e.facing * 4, e.y - 4, 4, 30, primary, 2.2, 0.19, 1);
        this.spawnRing(e.x + e.facing * 4, e.y - 4, 2, 20, secondary, 1.5, 0.15, 1);
        this.spawnBurst(e.x + e.facing * 10, e.y - 4, 10, PALETTE.NEON_CYAN, 130, 310, dirAngle, 0.95, 'spark', 65, 0.22);
        this.spawnBurst(e.x + e.facing * 10, e.y - 4, 10, PALETTE.NEON_AMBER, 130, 310, dirAngle, 0.95, 'spark', 85, 0.22);
        this.spawnBurst(e.x + e.facing * 10, e.y - 4, 6, PALETTE.WHITE, 160, 360, dirAngle, 0.55, 'spark', 45, 0.16);
      }),

      // v3.0 Rail Hammer Tremor Pillar Eruption: towering vertical debris, amber/white lightning bolts & shockwave ring!
      bus.on('combat:tremor_pillar', (e) => {
        const upAngle = -Math.PI * 0.5;
        this.spawnRing(e.x, e.y, 6, 46, PALETTE.NEON_AMBER, 3.0, 0.28, 0.34);
        this.spawnRing(e.x, e.y, 3, 30, PALETTE.NEON_MAGENTA, 2.2, 0.22, 0.32);
        this.spawnGroundCrack(e.x, e.y, e.facing, 48, PALETTE.NEON_AMBER, 0.52);

        // Towering vertical amber/white/magenta electromagnetic lightning bolts
        this.spawnLightningBolt(e.x - 4, e.y, e.x - 9, e.y - 84, PALETTE.NEON_AMBER, 0.24);
        this.spawnLightningBolt(e.x + 4, e.y, e.x + 10, e.y - 78, PALETTE.NEON_MAGENTA, 0.22);
        this.spawnLightningBolt(e.x, e.y, e.x + (e.index % 2 === 0 ? 4 : -4), e.y - 96, PALETTE.WHITE, 0.18);

        // Towering vertical eruption debris & plasma sparks shooting straight skyward
        for (let i = 0; i < 12; i++) {
          const ang = upAngle + (Math.random() - 0.5) * 0.65;
          const spd = 155 + Math.random() * 230;
          this.spawnParticle(
            e.x + (Math.random() - 0.5) * 14,
            e.y - 2,
            Math.cos(ang) * spd,
            Math.sin(ang) * spd,
            520,
            0.96,
            2 + (i % 3),
            HAMMER_DEBRIS_COLORS[i % HAMMER_DEBRIS_COLORS.length],
            0.38 + Math.random() * 0.26,
            'debris',
          );
        }
        this.spawnBurst(e.x, e.y - 4, 14, PALETTE.NEON_AMBER, 160, 390, upAngle, 0.58, 'spark', 200, 0.3);
        this.spawnBurst(e.x, e.y - 4, 8, PALETTE.WHITE, 200, 440, upAngle, 0.38, 'spark', 140, 0.22);
        this.spawnBurst(e.x, e.y - 4, 6, PALETTE.NEON_MAGENTA, 150, 340, upAngle, 0.72, 'spark', 180, 0.25);
      }),

      // v3.0 Delayed Dimensional Cut: multi-angle crisscrossing white-cyan anime slash cut lines + bright hit sparks!
      bus.on('vfx:dimensional_cut', (e) => {
        const count = Math.max(3, Math.min(8, e.count ?? 4));
        const cutColor = e.color ?? PALETTE.NEON_CYAN;
        for (let i = 0; i < count; i++) {
          const baseAng = DIM_CUT_BASE_ANGLES[i % DIM_CUT_BASE_ANGLES.length];
          const ang = (e.facing > 0 ? baseAng : Math.PI - baseAng) + (Math.random() - 0.5) * 0.18;
          const ox = (Math.random() - 0.5) * 20;
          const oy = (Math.random() - 0.5) * 20;
          const len = 62 + (i % 3) * 18;
          const life = 0.16 + (i % 3) * 0.035;
          this.spawnSlashCut(e.x + ox, e.y + oy, ang, len, i % 3 === 2 ? PALETTE.NEON_MAGENTA : cutColor, life, true);
        }
        this.spawnStarFlare(
          e.x,
          e.y,
          28,
          20,
          12,
          4.2,
          2.2,
          cutColor,
          PALETTE.NEON_MAGENTA,
          0.35,
          0,
          0.22,
          'deflect',
        );
        this.spawnRing(e.x, e.y, 4, 34, cutColor, 2.0, 0.2, 1);
        this.spawnBurst(e.x, e.y, 14, cutColor, 150, 360, 0, Math.PI * 2, 'spark', 65, 0.24);
        this.spawnBurst(e.x, e.y, 10, PALETTE.WHITE, 180, 410, 0, Math.PI * 2, 'spark', 45, 0.18);
      }),

      // v3.0 Boss V-09 Overload Stagger Break: dramatic mecha overload shockwave ring + cascading sparks!
      bus.on('boss:stagger', (e) => {
        this.spawnRing(e.x, e.y, 8, 92, PALETTE.NEON_AMBER, 4.0, 0.48, 1);
        this.spawnRing(e.x, e.y, 4, 64, PALETTE.WHITE, 2.8, 0.34, 1);
        this.spawnRing(e.x, e.y, 6, 74, PALETTE.NEON_MAGENTA, 2.4, 0.42, 0.42);
        this.spawnStarFlare(
          e.x,
          e.y,
          40,
          34,
          18,
          6.5,
          3.4,
          PALETTE.NEON_AMBER,
          PALETTE.NEON_CYAN,
          0,
          1.4,
          0.36,
          'charge',
        );
        // Crackling overload lightning arcs firing outward from staggered mecha core
        this.spawnLightningBolt(e.x - 16, e.y - 20, e.x + 26, e.y + 18, PALETTE.NEON_AMBER, 0.34);
        this.spawnLightningBolt(e.x + 18, e.y - 22, e.x - 24, e.y + 16, PALETTE.WHITE, 0.3);
        this.spawnLightningBolt(e.x, e.y - 26, e.x + 28, e.y - 8, PALETTE.NEON_CYAN, 0.28);
        this.spawnLightningBolt(e.x, e.y + 12, e.x - 30, e.y - 6, PALETTE.NEON_AMBER, 0.28);
        // Cascading overload spark shower & metallic debris
        this.spawnBurst(e.x, e.y, 28, PALETTE.NEON_AMBER, 95, 310, 0, Math.PI * 2, 'spark', 260, 0.52);
        this.spawnBurst(e.x, e.y, 18, PALETTE.WHITE, 120, 350, 0, Math.PI * 2, 'spark', 220, 0.42);
        this.spawnBurst(e.x, e.y, 12, PALETTE.NEON_CYAN, 80, 250, -Math.PI * 0.5, Math.PI * 1.4, 'spark', 240, 0.45);
        this.spawnBurst(e.x, e.y, 10, PALETTE.RUST_LIGHT, 60, 190, -Math.PI * 0.5, Math.PI * 1.4, 'debris', 420, 0.55);
      }),

      // v4.0 Charge Cooldown Ready: crisp cyan/amber recharge ring & glint around player
      bus.on('player:charge_cooldown_ready', (e) => {
        const isHammer = e.weaponId === 'rail_hammer';
        const primary = isHammer ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN;
        const secondary = isHammer ? PALETTE.NEON_CYAN : PALETTE.NEON_AMBER;
        // Converging lock-in ring + expanding luminous shimmer ring
        this.spawnRing(e.x, e.y, 20, 4, primary, 2.2, 0.2, 1);
        this.spawnRing(e.x, e.y, 4, 24, secondary, 1.6, 0.24, 1);
        this.spawnStarFlare(
          e.x,
          e.y - 5,
          20,
          14,
          7,
          3.4,
          1.9,
          primary,
          secondary,
          0,
          0,
          0.24,
          'charge',
        );
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2;
          this.spawnParticle(
            e.x + Math.cos(ang) * 8,
            e.y + Math.sin(ang) * 8,
            Math.cos(ang) * 38,
            Math.sin(ang) * 38 - 18,
            -10,
            0.93,
            1.6,
            i % 2 === 0 ? PALETTE.WHITE : primary,
            0.2 + Math.random() * 0.08,
            i % 3 === 0 ? 'cross' : 'spark',
          );
        }
      }),

      // v4.0 Enemy Poise Break: dramatic golden-white armor shard explosion + expanding shock ring!
      bus.on('enemy:poise_break', (e) => {
        this.spawnRing(e.x, e.y, 6, 56, PALETTE.NEON_AMBER, 3.6, 0.38, 1);
        this.spawnRing(e.x, e.y, 3, 38, PALETTE.WHITE, 2.4, 0.26, 1);
        this.spawnRing(e.x, e.y, 5, 44, HAMMER_GOLD, 2.0, 0.32, 0.46);
        this.spawnStarFlare(
          e.x,
          e.y,
          34,
          26,
          15,
          5.2,
          3.0,
          PALETTE.NEON_AMBER,
          PALETTE.WHITE,
          0,
          1.6,
          0.3,
          'charge',
        );
        this.spawnPoiseBreakShards(e.x, e.y, 20);
        this.spawnBurst(e.x, e.y, 16, PALETTE.NEON_AMBER, 120, 320, 0, Math.PI * 2, 'spark', 220, 0.34);
        this.spawnBurst(e.x, e.y, 10, PALETTE.WHITE, 145, 360, 0, Math.PI * 2, 'spark', 180, 0.24);
      }),

      // v4.0 Combat Room Lockdown Start: cyber-crimson energy barrier pulse & gate sparks
      bus.on('world:lockdown_start', () => {
        const cx = this.lastCameraX + LOGICAL_WIDTH * 0.5;
        const cy = this.lastCameraY + LOGICAL_HEIGHT * 0.5;
        const leftX = this.lastCameraX + 20;
        const rightX = this.lastCameraX + LOGICAL_WIDTH - 20;

        this.spawnRing(cx, cy, 24, 150, PALETTE.NEON_MAGENTA, 3.0, 0.42, 0.62);
        this.spawnRing(leftX, cy, 6, 46, PALETTE.NEON_MAGENTA, 2.6, 0.36, 1.35);
        this.spawnRing(rightX, cy, 6, 46, PALETTE.NEON_MAGENTA, 2.6, 0.36, 1.35);
        this.spawnBurst(leftX, cy, 12, PALETTE.NEON_MAGENTA, 90, 240, 0, 1.3, 'spark', 40, 0.34);
        this.spawnBurst(rightX, cy, 12, PALETTE.NEON_MAGENTA, 90, 240, Math.PI, 1.3, 'spark', 40, 0.34);
        this.spawnBurst(leftX, cy, 5, PALETTE.WHITE, 110, 260, 0, 0.9, 'spark', 25, 0.24);
        this.spawnBurst(rightX, cy, 5, PALETTE.WHITE, 110, 260, Math.PI, 0.9, 'spark', 25, 0.24);
      }),

      // v4.0 Combat Room Lockdown Clear: liberating cyber-cyan & acid-green unlock surge
      bus.on('world:lockdown_clear', () => {
        const cx = this.lastCameraX + LOGICAL_WIDTH * 0.5;
        const cy = this.lastCameraY + LOGICAL_HEIGHT * 0.5;
        const leftX = this.lastCameraX + 20;
        const rightX = this.lastCameraX + LOGICAL_WIDTH - 20;

        this.spawnRing(cx, cy, 18, 165, PALETTE.NEON_CYAN, 3.2, 0.46, 0.65);
        this.spawnRing(cx, cy, 8, 108, PALETTE.ACID_GREEN, 2.0, 0.36, 0.65);
        this.spawnRing(leftX, cy, 6, 52, PALETTE.NEON_CYAN, 2.6, 0.38, 1.25);
        this.spawnRing(rightX, cy, 6, 52, PALETTE.NEON_CYAN, 2.6, 0.38, 1.25);
        this.spawnBurst(leftX, cy, 12, PALETTE.NEON_CYAN, 95, 250, 0, 1.4, 'spark', 35, 0.36);
        this.spawnBurst(rightX, cy, 12, PALETTE.NEON_CYAN, 95, 250, Math.PI, 1.4, 'spark', 35, 0.36);
        this.spawnBurst(cx, cy, 10, PALETTE.ACID_GREEN, 75, 210, 0, Math.PI * 2, 'cross', 20, 0.34);
      }),

      // ---- v5.0 New Terrain, Campaign Stage, Trial & Special Combat VFX ----
      bus.on('world:jump_pad', (e) => {
        const primary = e.entity === 'player' ? PALETTE.NEON_CYAN : PALETTE.NEON_AMBER;
        this.spawnRing(e.x, e.y, 4, 34, primary, 2.8, 0.24, 0.35);
        this.spawnRing(e.x, e.y - 6, 3, 24, PALETTE.SPIRE_GOLD, 2.0, 0.2, 0.38);
        this.spawnBurst(e.x, e.y, 14, primary, 140, 340, -Math.PI * 0.5, 0.68, 'spark', 120, 0.28);
        this.spawnBurst(e.x, e.y, 8, PALETTE.WHITE, 160, 380, -Math.PI * 0.5, 0.42, 'spark', 80, 0.2);
      }),

      bus.on('world:crumble_break', (e) => {
        this.spawnRing(e.x, e.y, 4, 26, PALETTE.NEON_AMBER, 2.2, 0.24, 0.45);
        this.spawnBurst(e.x, e.y, 12, PALETTE.STEEL_LIGHT, 55, 175, -Math.PI * 0.5, Math.PI * 1.4, 'debris', 520, 0.48);
        this.spawnBurst(e.x, e.y, 8, PALETTE.NEON_AMBER, 70, 190, 0, Math.PI * 2, 'spark', 280, 0.32);
        this.spawnBurst(e.x, e.y, 6, PALETTE.TEXT_DIM, 35, 95, -Math.PI * 0.5, Math.PI, 'dust', 120, 0.34);
      }),

      bus.on('world:crumble_reform', (e) => {
        this.spawnRing(e.x, e.y, 20, 4, PALETTE.NEON_CYAN, 2.0, 0.22, 0.45);
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2;
          this.spawnChargeParticle(
            e.x + Math.cos(ang) * 20,
            e.y + Math.sin(ang) * 10,
            e.x,
            e.y,
            i % 2 === 0 ? PALETTE.NEON_CYAN : PALETTE.NEON_AMBER,
            0.22,
          );
        }
      }),

      bus.on('world:stage_transition', (e) => {
        const cx = this.lastCameraX + LOGICAL_WIDTH * 0.5;
        const cy = this.lastCameraY + LOGICAL_HEIGHT * 0.5;
        const def = BIOME_DEFS[e.biome] ?? BIOME_DEFS.wasteland;
        this.spawnRing(cx, cy, 12, 220, def.accentColor, 4.0, 0.58, 0.72);
        this.spawnRing(cx, cy, 6, 155, def.secondaryColor, 2.8, 0.46, 0.72);
        this.spawnStarFlare(
          cx,
          cy,
          56,
          42,
          24,
          7.5,
          3.4,
          def.accentColor,
          def.secondaryColor,
          0,
          1.4,
          0.42,
          'charge',
        );
        this.spawnBurst(cx, cy, 26, def.accentColor, 140, 380, 0, Math.PI * 2, 'spark', 20, 0.48);
        this.spawnBurst(cx, cy, 16, PALETTE.WHITE, 160, 420, 0, Math.PI * 2, 'cross', 10, 0.38);
      }),

      bus.on('world:trial_start', () => {
        const cx = this.lastCameraX + LOGICAL_WIDTH * 0.5;
        const cy = this.lastCameraY + LOGICAL_HEIGHT * 0.5;
        this.spawnRing(cx, cy, 16, 175, PALETTE.SPIRE_CRIMSON, 3.6, 0.5, 0.65);
        this.spawnRing(cx, cy, 8, 120, PALETTE.SPIRE_GOLD, 2.4, 0.4, 0.65);
        this.spawnStarFlare(
          cx,
          cy,
          44,
          34,
          18,
          6.0,
          3.0,
          PALETTE.SPIRE_CRIMSON,
          PALETTE.SPIRE_GOLD,
          0,
          1.2,
          0.36,
          'charge',
        );
        this.spawnBurst(cx, cy, 22, PALETTE.SPIRE_CRIMSON, 110, 310, 0, Math.PI * 2, 'spark', 45, 0.44);
        this.spawnBurst(cx, cy, 14, PALETTE.SPIRE_GOLD, 95, 260, -Math.PI * 0.5, Math.PI, 'spark', 65, 0.4);
      }),

      bus.on('world:trial_complete', (e) => {
        const cx = this.lastCameraX + LOGICAL_WIDTH * 0.5;
        const cy = this.lastCameraY + LOGICAL_HEIGHT * 0.5;
        if (e.success) {
          this.spawnRing(cx, cy, 12, 190, PALETTE.SPIRE_GOLD, 3.6, 0.52, 0.68);
          this.spawnRing(cx, cy, 6, 130, PALETTE.NEON_CYAN, 2.4, 0.42, 0.68);
          this.spawnStarFlare(
            cx,
            cy,
            48,
            38,
            20,
            6.5,
            3.2,
            PALETTE.SPIRE_GOLD,
            PALETTE.NEON_CYAN,
            0,
            1.6,
            0.42,
            'charge',
          );
          this.spawnBurst(cx, cy, 24, PALETTE.SPIRE_GOLD, 110, 320, 0, Math.PI * 2, 'cross', 40, 0.48);
          this.spawnBurst(cx, cy, 16, PALETTE.NEON_CYAN, 130, 350, 0, Math.PI * 2, 'spark', 35, 0.4);
        } else {
          this.spawnRing(cx, cy, 18, 120, PALETTE.NEON_MAGENTA, 2.6, 0.4, 0.7);
          this.spawnBurst(cx, cy, 16, PALETTE.NEON_MAGENTA, 60, 180, 0, Math.PI * 2, 'pixel', 140, 0.42);
        }
      }),

      bus.on('combat:parry_clang', (e) => {
        const dirAng = e.facing > 0 ? 0 : Math.PI;
        if (e.broken) {
          // Guard shattered by Rail Hammer: blazing gold-white shard & shockwave explosion
          this.spawnRing(e.x, e.y, 6, 62, PALETTE.SPIRE_GOLD, 3.8, 0.34, 1);
          this.spawnRing(e.x, e.y, 3, 40, PALETTE.WHITE, 2.4, 0.24, 1);
          this.spawnStarFlare(
            e.x,
            e.y,
            38,
            30,
            16,
            6.0,
            3.2,
            PALETTE.SPIRE_GOLD,
            PALETTE.NEON_AMBER,
            0,
            1.8,
            0.3,
            'deflect',
          );
          this.spawnPoiseBreakShards(e.x, e.y, 18);
          this.spawnBurst(e.x, e.y, 16, PALETTE.SPIRE_GOLD, 130, 340, 0, Math.PI * 2, 'spark', 200, 0.34);
        } else {
          // Razor steel-on-steel parry clang deflect
          this.spawnRing(e.x, e.y, 3, 30, PALETTE.NEON_CYAN, 2.4, 0.2, 1);
          this.spawnStarFlare(
            e.x,
            e.y,
            30,
            24,
            12,
            4.8,
            2.6,
            PALETTE.SPIRE_GOLD,
            PALETTE.NEON_CYAN,
            0.25,
            0,
            0.22,
            'deflect',
          );
          this.spawnBurst(e.x, e.y, 12, PALETTE.SPIRE_GOLD, 140, 330, dirAng, 1.35, 'spark', 140, 0.24);
          this.spawnBurst(e.x, e.y, 8, PALETTE.WHITE, 160, 380, dirAng, 0.9, 'spark', 90, 0.18);
        }
      }),

      bus.on('combat:poise_nova', (e) => {
        const rad = Math.max(48, e.radius);
        this.spawnRing(e.x, e.y, 8, rad, PALETTE.NEON_CYAN, 4.0, 0.38, 1);
        this.spawnRing(e.x, e.y, 5, rad * 0.78, PALETTE.SPIRE_GOLD, 2.8, 0.32, 1);
        this.spawnRing(e.x, e.y, 4, rad * 0.55, PALETTE.WHITE, 2.0, 0.22, 1);
        // Radial electromagnetic lightning arcs inside nova
        for (let k = 0; k < 4; k++) {
          const ang = (k * Math.PI) / 2 + 0.35;
          this.spawnLightningBolt(
            e.x,
            e.y,
            e.x + Math.cos(ang) * (rad * 0.85),
            e.y + Math.sin(ang) * (rad * 0.85),
            k % 2 === 0 ? PALETTE.NEON_CYAN : PALETTE.SPIRE_GOLD,
            0.22,
          );
        }
        this.spawnBurst(e.x, e.y, 24, PALETTE.NEON_CYAN, 130, 360, 0, Math.PI * 2, 'spark', 120, 0.36);
        this.spawnBurst(e.x, e.y, 14, PALETTE.SPIRE_GOLD, 110, 310, 0, Math.PI * 2, 'spark', 140, 0.3);
      }),

      bus.on('combat:thunder_strike', (e) => {
        const topY = e.y - 190;
        this.spawnLightningBolt(e.x, topY, e.x, e.y, PALETTE.SPIRE_GOLD, 0.28);
        this.spawnLightningBolt(e.x - 6, topY + 20, e.x + 5, e.y, PALETTE.NEON_CYAN, 0.24);
        this.spawnLightningBolt(e.x + 4, topY + 10, e.x - 3, e.y, PALETTE.WHITE, 0.2);
        this.spawnRing(e.x, e.y, 6, 54, PALETTE.SPIRE_GOLD, 3.4, 0.3, 0.36);
        this.spawnRing(e.x, e.y, 3, 34, PALETTE.NEON_CYAN, 2.2, 0.22, 0.36);
        this.spawnGroundCrack(e.x, e.y, 1, 52, PALETTE.SPIRE_GOLD, 0.5);
        this.spawnStarFlare(
          e.x,
          e.y - 4,
          36,
          28,
          14,
          5.5,
          3.0,
          PALETTE.SPIRE_GOLD,
          PALETTE.NEON_CYAN,
          0,
          0,
          0.24,
          'charge',
        );
        this.spawnBurst(e.x, e.y - 4, 18, PALETTE.SPIRE_GOLD, 120, 340, -Math.PI * 0.5, 1.8, 'spark', 220, 0.32);
        this.spawnBurst(e.x, e.y - 4, 10, PALETTE.WHITE, 150, 380, -Math.PI * 0.5, 1.2, 'spark', 160, 0.22);
      }),

      bus.on('combat:spore_launch', (e) => {
        const ang = Math.atan2(e.vy, e.vx);
        this.spawnRing(e.x, e.y, 4, 28, PALETTE.ACID_GREEN, 2.4, 0.2, 1);
        this.spawnBurst(e.x, e.y, 12, PALETTE.ACID_GREEN, 130, 320, ang, 0.7, 'spark', 90, 0.24);
        this.spawnBurst(e.x, e.y, 8, PALETTE.NEON_AMBER, 150, 360, ang, 0.5, 'spark', 80, 0.2);
      }),

      bus.on('combat:spore_explode', (e) => {
        const rad = Math.max(44, e.radius);
        const accent = e.friendlyFire ? PALETTE.SPIRE_GOLD : PALETTE.REFINERY_PURPLE;
        this.spawnRing(e.x, e.y, 6, rad, PALETTE.ACID_GREEN, 3.8, 0.38, 1);
        this.spawnRing(e.x, e.y, 4, rad * 0.72, accent, 2.6, 0.3, 1);
        this.spawnStarFlare(
          e.x,
          e.y,
          34,
          28,
          14,
          5.5,
          3.0,
          PALETTE.ACID_GREEN,
          accent,
          0,
          1.4,
          0.28,
          'charge',
        );
        this.spawnBurst(e.x, e.y, 24, PALETTE.ACID_GREEN, 100, 320, 0, Math.PI * 2, 'spark', 240, 0.42);
        this.spawnBurst(e.x, e.y, 14, accent, 90, 260, 0, Math.PI * 2, 'pixel', 320, 0.46);
        this.spawnBurst(e.x, e.y, 10, PALETTE.WHITE, 130, 340, 0, Math.PI * 2, 'spark', 160, 0.26);
      }),

      bus.on('combat:synergy_unlocked', (e) => {
        const cx = this.lastCameraX + LOGICAL_WIDTH * 0.5;
        const cy = this.lastCameraY + LOGICAL_HEIGHT * 0.46;
        const primary = e.synergy.accentColor || PALETTE.SPIRE_GOLD;
        this.spawnRing(cx, cy, 10, 185, primary, 3.8, 0.56, 0.72);
        this.spawnRing(cx, cy, 6, 125, PALETTE.WHITE, 2.4, 0.42, 0.72);
        this.spawnStarFlare(
          cx,
          cy,
          54,
          42,
          24,
          7.0,
          3.4,
          primary,
          PALETTE.SPIRE_GOLD,
          0,
          1.8,
          0.45,
          'charge',
        );
        this.spawnBurst(cx, cy, 24, primary, 110, 320, 0, Math.PI * 2, 'cross', 25, 0.52);
        this.spawnBurst(cx, cy, 16, PALETTE.WHITE, 140, 360, 0, Math.PI * 2, 'spark', 20, 0.38);
      }),

      // ---- v6.0 4-Tier Chest Drop / Open, Flawless Clear, Phase Barrier & Anti-Air VFX ----
      bus.on('world:chest_spawn', (e) => {
        const def = CHEST_TIER_DEFS[e.tier] ?? CHEST_TIER_DEFS.standard;
        const accent = def.accentColor;
        const glow = def.glowColor;
        const upAngle = -Math.PI * 0.5;

        // Vertical orbital drop beam flash
        this.spawnSlashCut(e.x, e.y - 84, upAngle, e.tier === 'epic' ? 240 : 200, accent, 0.34, true);
        this.spawnSlashCut(e.x, e.y - 84, upAngle, e.tier === 'epic' ? 228 : 190, PALETTE.WHITE, 0.22, true);

        // Tier-scaled landing shockwave rings, dust & upward sparkles
        if (e.tier === 'supply') {
          this.spawnRing(e.x, e.y, 4, 34, accent, 2.2, 0.28, 0.36);
          this.spawnBurst(e.x, e.y - 4, 8, glow, 55, 145, upAngle, 1.35, 'cross', 60, 0.38);
          this.spawnBurst(e.x, e.y - 2, 6, PALETTE.ACID_GREEN, 50, 130, upAngle, 1.5, 'spark', 90, 0.3);
        } else if (e.tier === 'standard') {
          this.spawnRing(e.x, e.y, 5, 48, accent, 2.8, 0.34, 0.36);
          this.spawnRing(e.x, e.y, 3, 28, PALETTE.WHITE, 1.6, 0.22, 0.36);
          this.spawnStarFlare(e.x, e.y - 10, 22, 18, 8, 3.8, 2.2, accent, glow, 0, 0.8, 0.26, 'charge');
          this.spawnBurst(e.x, e.y - 4, 14, accent, 80, 210, upAngle, 1.3, 'spark', 75, 0.38);
          this.spawnBurst(e.x, e.y - 4, 8, PALETTE.WHITE, 95, 230, upAngle, 0.9, 'cross', 45, 0.34);
        } else if (e.tier === 'golden') {
          this.spawnLightningBolt(e.x - 9, e.y - 175, e.x - 4, e.y, glow, 0.28);
          this.spawnLightningBolt(e.x + 9, e.y - 175, e.x + 4, e.y, accent, 0.28);
          this.spawnRing(e.x, e.y, 6, 70, accent, 3.6, 0.44, 0.38);
          this.spawnRing(e.x, e.y, 4, 46, glow, 2.4, 0.34, 0.36);
          this.spawnRing(e.x, e.y, 3, 30, PALETTE.WHITE, 1.8, 0.24, 0.36);
          this.spawnStarFlare(e.x, e.y - 12, 36, 30, 14, 5.4, 2.8, accent, glow, 0, 1.5, 0.36, 'charge');
          this.spawnBurst(e.x, e.y - 4, 18, accent, 100, 270, upAngle, 1.35, 'spark', 80, 0.44);
          this.spawnBurst(e.x, e.y - 6, 14, glow, 75, 210, upAngle, 1.6, 'cross', 35, 0.5);
          this.spawnBurst(e.x, e.y - 4, 8, PALETTE.WHITE, 120, 290, upAngle, 0.85, 'spark', 50, 0.3);
        } else {
          // Epic: towering orbital lightning strike + dramatic magenta-violet landing nova
          this.spawnLightningBolt(e.x - 12, e.y - 195, e.x - 5, e.y, glow, 0.34);
          this.spawnLightningBolt(e.x + 12, e.y - 195, e.x + 5, e.y, accent, 0.34);
          this.spawnLightningBolt(e.x, e.y - 205, e.x, e.y, PALETTE.WHITE, 0.24);
          this.spawnRing(e.x, e.y, 8, 94, accent, 4.2, 0.52, 0.4);
          this.spawnRing(e.x, e.y, 6, 68, glow, 3.0, 0.42, 0.38);
          this.spawnRing(e.x, e.y, 4, 44, PALETTE.WHITE, 2.2, 0.28, 0.36);
          this.spawnGroundCrack(e.x, e.y, 1, 62, accent, 0.55);
          this.spawnStarFlare(e.x, e.y - 14, 48, 38, 22, 6.8, 3.4, accent, glow, 0, 2.2, 0.46, 'charge');
          this.spawnBurst(e.x, e.y - 4, 24, accent, 120, 320, upAngle, 1.5, 'spark', 70, 0.48);
          this.spawnBurst(e.x, e.y - 6, 18, glow, 90, 250, upAngle, 1.8, 'cross', 25, 0.56);
          this.spawnBurst(e.x, e.y - 4, 12, PALETTE.WHITE, 140, 340, upAngle, 1.0, 'spark', 45, 0.34);
        }

        // Lateral landing shockwave dust plumes
        const dustCount =
          e.tier === 'epic' ? 16 : e.tier === 'golden' ? 12 : e.tier === 'standard' ? 10 : 6;
        for (let i = 0; i < dustCount; i++) {
          const side = i % 2 === 0 ? 1 : -1;
          this.spawnParticle(
            e.x + (Math.random() - 0.5) * 14,
            e.y - 1,
            side * (36 + Math.random() * (e.tier === 'epic' ? 120 : 82)),
            -12 - Math.random() * 36,
            150,
            0.9,
            2 + (i % 2),
            i % 3 === 0 ? glow : PALETTE.TEXT_DIM,
            0.24 + Math.random() * 0.16,
            'dust',
          );
        }

        // Bonus shimmering gold-cyan ring & stars when spawned from a flawless room clear
        if (e.flawless) {
          this.spawnRing(e.x, e.y - 10, 8, 86, PALETTE.SPIRE_GOLD, 3.0, 0.48, 0.55);
          this.spawnRing(e.x, e.y - 10, 5, 62, PALETTE.NEON_CYAN, 2.2, 0.4, 0.55);
          this.spawnBurst(e.x, e.y - 12, 10, PALETTE.SPIRE_GOLD, 70, 195, upAngle, Math.PI, 'cross', 15, 0.48);
          this.spawnBurst(e.x, e.y - 12, 8, PALETTE.NEON_CYAN, 70, 185, upAngle, Math.PI, 'cross', 15, 0.44);
        }
      }),

      bus.on('world:chest_open', (e) => {
        const def = CHEST_TIER_DEFS[e.tier] ?? CHEST_TIER_DEFS.standard;
        const accent = def.accentColor;
        const glow = def.glowColor;
        const upAngle = -Math.PI * 0.5;

        if (e.tier === 'supply') {
          // Green / cyan nano-med & battery sparkles
          this.spawnRing(e.x, e.y - 8, 4, 38, PALETTE.ACID_GREEN, 2.4, 0.3, 0.85);
          this.spawnRing(e.x, e.y - 8, 2, 26, PALETTE.NEON_CYAN, 1.6, 0.24, 0.85);
          this.spawnBurst(e.x, e.y - 8, 12, PALETTE.ACID_GREEN, 55, 165, upAngle, 1.8, 'cross', 45, 0.48);
          this.spawnBurst(e.x, e.y - 8, 10, PALETTE.NEON_CYAN, 65, 185, upAngle, 1.6, 'spark', 60, 0.36);
          this.spawnBurst(e.x, e.y - 8, 6, glow, 45, 130, upAngle, 2.0, 'pixel', 75, 0.4);
        } else if (e.tier === 'standard') {
          // Crisp neon cyan tactical chip burst
          this.spawnRing(e.x, e.y - 10, 5, 52, PALETTE.NEON_CYAN, 3.0, 0.34, 0.9);
          this.spawnRing(e.x, e.y - 10, 3, 32, PALETTE.WHITE, 1.8, 0.24, 0.9);
          this.spawnStarFlare(e.x, e.y - 12, 28, 22, 10, 4.4, 2.4, PALETTE.NEON_CYAN, glow, 0, 1.2, 0.3, 'charge');
          this.spawnBurst(e.x, e.y - 10, 18, PALETTE.NEON_CYAN, 95, 255, upAngle, 2.1, 'spark', 85, 0.42);
          this.spawnBurst(e.x, e.y - 10, 10, PALETTE.WHITE, 110, 275, upAngle, 1.5, 'cross', 40, 0.38);
          this.spawnBurst(e.x, e.y - 10, 8, glow, 70, 190, upAngle, 2.4, 'pixel', 110, 0.42);
        } else if (e.tier === 'golden') {
          // Radiant golden fountain rays + golden sparkle shower
          this.spawnSlashCut(e.x, e.y - 34, upAngle, 118, glow, 0.32, true);
          this.spawnSlashCut(e.x - 10, e.y - 28, upAngle - 0.34, 88, accent, 0.28, true);
          this.spawnSlashCut(e.x + 10, e.y - 28, upAngle + 0.34, 88, accent, 0.28, true);
          this.spawnRing(e.x, e.y - 10, 6, 76, accent, 3.6, 0.44, 0.92);
          this.spawnRing(e.x, e.y - 10, 4, 50, glow, 2.4, 0.34, 0.92);
          this.spawnRing(e.x, e.y - 10, 2, 30, PALETTE.WHITE, 1.8, 0.24, 0.92);
          this.spawnStarFlare(e.x, e.y - 14, 42, 34, 18, 6.0, 3.0, accent, glow, 0, 1.8, 0.4, 'charge');
          this.spawnBurst(e.x, e.y - 10, 22, accent, 120, 310, upAngle, 1.4, 'spark', 150, 0.52);
          this.spawnBurst(e.x, e.y - 12, 18, glow, 95, 260, upAngle, 1.85, 'cross', 95, 0.56);
          this.spawnBurst(e.x, e.y - 12, 12, PALETTE.WHITE, 130, 320, upAngle, 1.1, 'spark', 110, 0.36);
        } else {
          // Epic: intense magenta-violet plasma nova + radial lightning bolts
          this.spawnSlashCut(e.x, e.y - 42, upAngle, 154, accent, 0.36, true);
          this.spawnSlashCut(e.x - 14, e.y - 32, upAngle - 0.42, 112, glow, 0.32, true);
          this.spawnSlashCut(e.x + 14, e.y - 32, upAngle + 0.42, 112, glow, 0.32, true);
          this.spawnRing(e.x, e.y - 12, 8, 104, accent, 4.4, 0.54, 1);
          this.spawnRing(e.x, e.y - 12, 6, 76, glow, 3.2, 0.44, 1);
          this.spawnRing(e.x, e.y - 12, 3, 46, PALETTE.WHITE, 2.2, 0.3, 1);
          this.spawnStarFlare(e.x, e.y - 14, 54, 44, 26, 7.2, 3.6, accent, glow, 0, 2.5, 0.48, 'charge');
          for (let k = 0; k < 4; k++) {
            const ang = (k * Math.PI) / 2 + 0.4;
            this.spawnLightningBolt(
              e.x,
              e.y - 12,
              e.x + Math.cos(ang) * 74,
              e.y - 12 + Math.sin(ang) * 64,
              k % 2 === 0 ? accent : glow,
              0.28,
            );
          }
          this.spawnBurst(e.x, e.y - 12, 28, accent, 120, 350, 0, Math.PI * 2, 'spark', 95, 0.52);
          this.spawnBurst(e.x, e.y - 12, 22, glow, 95, 290, 0, Math.PI * 2, 'cross', 45, 0.58);
          this.spawnBurst(e.x, e.y - 12, 14, PALETTE.WHITE, 145, 380, 0, Math.PI * 2, 'spark', 65, 0.38);
        }
      }),

      bus.on('world:room_flawless', (e) => {
        const cx = Number.isFinite(e.x) && e.x !== 0 ? e.x : this.lastCameraX + LOGICAL_WIDTH * 0.5;
        const cy = Number.isFinite(e.y) && e.y !== 0 ? e.y : this.lastCameraY + LOGICAL_HEIGHT * 0.45;

        // Celebratory shimmering cyan-gold rings & floating star-sparks
        this.spawnRing(cx, cy, 10, 108, PALETTE.SPIRE_GOLD, 3.4, 0.54, 0.72);
        this.spawnRing(cx, cy, 6, 76, PALETTE.NEON_CYAN, 2.6, 0.44, 0.72);
        this.spawnRing(cx, cy, 3, 46, PALETTE.WHITE, 1.8, 0.3, 0.72);
        this.spawnStarFlare(
          cx,
          cy - 6,
          44,
          36,
          18,
          6.0,
          3.0,
          PALETTE.SPIRE_GOLD,
          PALETTE.NEON_CYAN,
          0,
          1.6,
          0.44,
          'charge',
        );
        for (let i = 0; i < 24; i++) {
          const ang = (i / 24) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
          const dist = 8 + Math.random() * 26;
          const spd = 48 + Math.random() * 140;
          this.spawnParticle(
            cx + Math.cos(ang) * dist,
            cy + Math.sin(ang) * dist * 0.65,
            Math.cos(ang) * spd,
            Math.sin(ang) * spd * 0.6 - 55 - Math.random() * 50,
            -12,
            0.94,
            i % 3 === 0 ? 3 : 2,
            i % 3 === 0 ? PALETTE.WHITE : i % 2 === 0 ? PALETTE.SPIRE_GOLD : PALETTE.NEON_CYAN,
            0.52 + Math.random() * 0.36,
            i % 3 === 2 ? 'spark' : 'cross',
          );
        }
      }),

      bus.on('player:phase_barrier_proc', (e) => {
        // Crisp cyan hexagonal deflection pulse (full 360°) & grazing spark scatter around player
        this.spawnHexRipple(e.x, e.y, 1, 6, 36, PALETTE.NEON_CYAN, 0.28, false);
        this.spawnHexRipple(e.x, e.y, -1, 6, 36, PALETTE.NEON_CYAN, 0.28, false);
        this.spawnRing(e.x, e.y, 5, 34, PALETTE.NEON_CYAN, 2.6, 0.24, 1);
        this.spawnRing(e.x, e.y, 2, 22, PALETTE.WHITE, 1.6, 0.16, 1);
        this.spawnStarFlare(
          e.x,
          e.y,
          24,
          20,
          10,
          4.0,
          2.2,
          PALETTE.NEON_CYAN,
          SHIELD_BLUE,
          0.3,
          1.2,
          0.22,
          'deflect',
        );
        this.spawnBurst(e.x, e.y, 14, PALETTE.NEON_CYAN, 110, 275, 0, Math.PI * 2, 'spark', 65, 0.26);
        this.spawnBurst(e.x, e.y, 8, PALETTE.WHITE, 130, 310, 0, Math.PI * 2, 'spark', 45, 0.18);
      }),

      bus.on('enemy:attack_sfx', (e) => {
        if (e.kind === 'enemy_jump') {
          // Ground takeoff dust puff & subtle hydraulic push ring
          this.spawnRing(e.x, e.y, 3, 20, PALETTE.STEEL_LIGHT, 1.5, 0.18, 0.34);
          for (let i = 0; i < 8; i++) {
            const side = i % 2 === 0 ? 1 : -1;
            this.spawnParticle(
              e.x + (Math.random() - 0.5) * 10,
              e.y - 1,
              side * (26 + Math.random() * 64),
              -12 - Math.random() * 34,
              130,
              0.9,
              2 + (i % 2),
              i % 3 === 0 ? PALETTE.STEEL_LIGHT : PALETTE.TEXT_DIM,
              0.2 + Math.random() * 0.12,
              'dust',
            );
          }
        } else if (e.kind === 'anti_air_telegraph') {
          // Urgent crimson-orange upward warning sparks
          const upAngle = -Math.PI * 0.5;
          this.spawnRing(e.x, e.y - 10, 4, 26, '#FF3344', 2.2, 0.22, 0.55);
          this.spawnBurst(e.x, e.y - 10, 10, '#FF3344', 110, 240, upAngle, 0.95, 'spark', 40, 0.24);
          this.spawnBurst(e.x, e.y - 10, 6, PALETTE.NEON_AMBER, 130, 265, upAngle, 0.72, 'spark', 35, 0.2);
          this.spawnBurst(e.x, e.y - 12, 4, PALETTE.WHITE, 145, 280, upAngle, 0.5, 'spark', 20, 0.15);
        } else if (e.kind === 'anti_air_strike') {
          // Sharp upward crimson-orange anti-air slash spark arc
          const upAngle = -Math.PI * 0.5;
          this.spawnSlashCut(e.x - 6, e.y - 20, -1.18, 62, '#FF2942', 0.18, true);
          this.spawnSlashCut(e.x + 6, e.y - 20, -1.96, 62, PALETTE.NEON_AMBER, 0.18, true);
          this.spawnRing(e.x, e.y - 14, 5, 38, '#FF2942', 2.8, 0.24, 0.62);
          this.spawnRing(e.x, e.y - 14, 2, 24, PALETTE.NEON_AMBER, 1.8, 0.18, 0.62);
          this.spawnBurst(e.x, e.y - 16, 16, '#FF2942', 155, 355, upAngle, 1.45, 'spark', 80, 0.26);
          this.spawnBurst(e.x, e.y - 16, 10, PALETTE.NEON_AMBER, 165, 370, upAngle, 1.2, 'spark', 70, 0.22);
          this.spawnBurst(e.x, e.y - 18, 8, PALETTE.WHITE, 190, 410, upAngle, 0.85, 'spark', 45, 0.17);
        } else if (e.kind === 'frost_charge') {
          this.spawnFrostChargeVfx(e.x, e.y, FROST_MATRIX_CONFIG.CHARGE_RADIUS_START_PX, FROST_MATRIX_CONFIG.CHARGE_RADIUS_END_PX);
        } else if (e.kind === 'gravity_collapse') {
          this.spawnGravityCollapseVfx(e.x, e.y, GRAVITY_WELL_CONFIG.WELL_RADIUS_PX);
        } else if (e.kind === 'counter_windup') {
          this.spawnCounterWindupVfx(e.x, e.y, 1);
        } else if (e.kind === 'canopy_discharge') {
          this.spawnCanopyDischargeVfx(e.x, e.y, 'active', 68, 72);
        } else if (e.kind === 'biocore_throw') {
          this.spawnBioCoreThrowVfx(e.x, e.y);
        } else if (e.kind === 'spore_lock') {
          this.spawnRing(e.x, e.y, TELEGRAPH_FLOORS.SPORE_LOCKIN_RADIUS_PX, 12, BIO_CRIMSON_ACCENT, 2.2, 0.3, 1);
          this.spawnBurst(e.x, e.y, 10, BIO_CRIMSON_ACCENT, 80, 195, 0, Math.PI * 2, 'spark', 50, 0.22);
          this.spawnBurst(e.x, e.y, 6, PALETTE.NEON_AMBER, 65, 160, 0, Math.PI * 2, 'spark', 40, 0.18);
        } else if (e.kind === 'unparryable_alert') {
          // v8.0 Crisp dark-red/gold unparryable danger ping pulse at enemy side
          this.spawnRing(e.x, e.y - 6, 4, 24, BIO_CRIMSON_ACCENT, 2.4, 0.2, 1);
          this.spawnRing(e.x, e.y - 6, 2, 16, PALETTE.SPIRE_GOLD, 1.6, 0.16, 1);
          this.spawnStarFlare(e.x, e.y - 6, 18, 18, 8, 3.0, 1.8, PALETTE.SPIRE_GOLD, BIO_CRIMSON_ACCENT, 0.78, 0, 0.18, 'charge');
          this.spawnBurst(e.x, e.y - 6, 8, PALETTE.SPIRE_GOLD, 70, 175, 0, Math.PI * 2, 'spark', 40, 0.18);
        }
      }),

      // ---- v7.0 / v8.0 Deflect Capacitor, Multi-Parry Burst, Poise Wakeup, Telegraphs & Combo VFX ----
      bus.on('combat:combo_change', (e) => {
        this.setComboRank(e.rank);
      }),

      bus.on('player:deflect_capacitor_change', (e) => {
        this.deflectCapacitorCells = e.cells;
      }),

      bus.on('player:deflect_capacitor_depleted', (e) => {
        this.deflectCapacitorCells = e.cells;
        // Dull slate-metallic discharge puff when capacitor empties
        this.spawnRing(e.x, e.y - 4, 3, 18, SLATE_DEPLETED_MID, 1.6, 0.18, 1);
        this.spawnBurst(e.x, e.y - 4, 7, SLATE_DEPLETED_MID, 45, 115, 0, Math.PI * 2, 'spark', 160, 0.2);
        this.spawnBurst(e.x, e.y - 4, 4, PALETTE.STEEL_LIGHT, 35, 95, 0, Math.PI * 2, 'pixel', 180, 0.18);
      }),

      bus.on('player:deflect_capacitor_recharged', (e) => {
        this.deflectCapacitorCells = e.cells;
        // Crisp silver-cyan capacitor cell recharge twinkle
        this.spawnRing(e.x, e.y - 4, e.full ? 20 : 14, 4, e.full ? SILVER_CYAN : PALETTE.NEON_CYAN, 1.8, 0.17, 1);
        if (e.full) {
          this.spawnStarFlare(e.x, e.y - 6, 16, 12, 6, 2.8, 1.6, SILVER_CYAN, PALETTE.NEON_CYAN, 0, 0, 0.18, 'charge');
        }
        this.spawnBurst(e.x, e.y - 4, e.full ? 8 : 5, SILVER_CYAN, 40, 110, -Math.PI * 0.5, Math.PI * 1.4, 'cross', 15, 0.22);
      }),

      bus.on('combat:parry_burst', (e) => {
        this.deflectCapacitorCells = e.cellsRemaining;
        const mult = Math.min(2.2, 0.85 + e.count * 0.28);
        const dirAng = e.facing > 0 ? 0 : Math.PI;
        // Silver-cyan multi-deflect burst scaled cleanly by simultaneous deflected volley size
        this.spawnRing(e.x, e.y, 5, Math.round(34 * mult), SILVER_CYAN, 3.0, 0.24, 1);
        this.spawnRing(e.x, e.y, 3, Math.round(24 * mult), PALETTE.WHITE, 2.0, 0.16, 1);
        this.spawnStarFlare(
          e.x,
          e.y,
          Math.round(28 * mult),
          Math.round(22 * mult),
          Math.round(12 * mult),
          4.8,
          2.8,
          SILVER_CYAN,
          PALETTE.NEON_CYAN,
          0,
          e.count >= 2 ? 1.8 : 0,
          0.22,
          'deflect',
        );
        this.spawnBurst(e.x, e.y, Math.min(24, 8 + e.count * 4), SILVER_CYAN, 175, 390, dirAng, 1.05, 'spark', 90, 0.24);
        this.spawnBurst(e.x, e.y, Math.min(14, 5 + e.count * 2), PALETTE.WHITE, 210, 440, dirAng, 0.72, 'spark', 65, 0.18);
        if (e.count >= 2) {
          this.spawnSlashCut(e.x, e.y, dirAng + 0.48, 56, SILVER_CYAN, 0.15, true);
          this.spawnSlashCut(e.x, e.y, dirAng - 0.48, 56, PALETTE.WHITE, 0.14, true);
        }
      }),

      bus.on('enemy:poise_wakeup', (e) => {
        // Amber-gold hyperarmor wakeup burst
        this.spawnRing(e.x, e.y, 5, 42, PALETTE.NEON_AMBER, 3.2, 0.3, 1);
        this.spawnRing(e.x, e.y, 3, 28, HAMMER_GOLD, 2.0, 0.22, 1);
        this.spawnStarFlare(e.x, e.y - 4, 24, 18, 10, 4.0, 2.4, PALETTE.NEON_AMBER, HAMMER_GOLD, 0, 1.2, 0.24, 'charge');
        this.spawnBurst(e.x, e.y, 14, PALETTE.NEON_AMBER, 90, 240, 0, Math.PI * 2, 'spark', 150, 0.28);
        this.spawnBurst(e.x, e.y, 8, HAMMER_GOLD, 65, 175, -Math.PI * 0.5, Math.PI * 1.4, 'cross', 45, 0.3);
        this.spawnBurst(e.x, e.y, 6, PALETTE.WHITE, 110, 260, 0, Math.PI * 2, 'spark', 120, 0.18);
      }),

      bus.on('enemy:frost_charge', (e) => {
        this.spawnFrostChargeVfx(e.x, e.y, e.startRadius, e.endRadius);
      }),

      bus.on('enemy:gravity_well_collapse', (e) => {
        this.spawnGravityCollapseVfx(e.x, e.y, e.radius);
      }),

      bus.on('enemy:counter_windup', (e) => {
        this.spawnCounterWindupVfx(e.x, e.y, e.facing);
      }),

      bus.on('boss:canopy_discharge', (e) => {
        this.spawnCanopyDischargeVfx(e.x, e.y, e.phase, e.radiusX, e.height);
      }),

      bus.on('boss:biocore_throw', (e) => {
        this.spawnBioCoreThrowVfx(e.x, e.y);
      }),

      bus.on('combat:combo_rank_up', (e) => {
        this.setComboRank(e.rank);
        const def = getComboRankTierDef(e.rank);
        const col = def ? def.accentColor : PALETTE.NEON_CYAN;
        const isHigh = e.rank === 'A' || e.rank === 'S';
        this.spawnRing(e.x, e.y - 8, 5, isHigh ? 38 : 26, col, isHigh ? 2.6 : 2.0, 0.26, 0.85);
        if (isHigh) {
          this.spawnStarFlare(e.x, e.y - 12, 26, 20, 10, 4.0, 2.2, col, PALETTE.WHITE, 0, 1.5, 0.26, 'charge');
        }
        this.spawnBurst(e.x, e.y - 8, isHigh ? 14 : 8, col, 65, 195, -Math.PI * 0.5, Math.PI * 1.6, 'cross', 25, 0.34);
        this.spawnBurst(e.x, e.y - 8, isHigh ? 8 : 4, PALETTE.WHITE, 80, 210, -Math.PI * 0.5, Math.PI, 'spark', 35, 0.22);
      }),

      bus.on('combat:combo_shatter', (e) => {
        this.setComboRank(e.newRank);
        this.spawnRing(e.x, e.y - 6, 4, 28, BIO_CRIMSON_ACCENT, 2.2, 0.24, 1);
        this.spawnBurst(e.x, e.y - 6, 10, BIO_CRIMSON_ACCENT, 80, 210, 0, Math.PI * 2, 'shard', 360, 0.32);
        this.spawnBurst(e.x, e.y - 6, 6, PALETTE.NEON_MAGENTA, 70, 175, 0, Math.PI * 2, 'spark', 200, 0.24);
      }),

      // ---- v8.0 Nano-Flask, Chiburi, Charge Echo, Hammer Air Spin/Slam, Evolution & Orbital Pillar VFX ----
      bus.on('player:flask_use', (e) => {
        const chestX = e.x + e.facing * 2;
        const chestY = e.y - 5;
        // Emerald-cyan 360° honeycomb pulse ring!
        this.spawnHexRipple(e.x, e.y - 4, 1, 6, 38, FLASK_EMERALD, 0.34, false);
        this.spawnHexRipple(e.x, e.y - 4, -1, 6, 38, PALETTE.NEON_CYAN, 0.32, false);
        this.spawnRing(e.x, e.y - 4, 5, 42, FLASK_EMERALD, 2.8, 0.3, 1);
        this.spawnRing(e.x, e.y - 4, 3, 28, PALETTE.NEON_CYAN, 1.8, 0.24, 0.85);
        // Neck/chest emerald nano-injection cross-star flash ✦!
        this.spawnStarFlare(
          chestX,
          chestY,
          28,
          22,
          10,
          4.5,
          2.4,
          FLASK_EMERALD,
          PALETTE.NEON_CYAN,
          0,
          0.9,
          0.28,
          'charge',
        );
        // Rising emerald-cyan nano-mist particles
        for (let i = 0; i < 20; i++) {
          this.spawnParticle(
            e.x + (Math.random() - 0.5) * 22,
            e.y + 8 - Math.random() * 20,
            (Math.random() - 0.5) * 32,
            -38 - Math.random() * 72,
            -16,
            0.95,
            i % 3 === 0 ? 3 : 2,
            i % 4 === 0 ? PALETTE.WHITE : i % 3 === 0 ? PALETTE.NEON_CYAN : FLASK_EMERALD,
            0.46 + Math.random() * 0.32,
            i % 2 === 0 ? 'cross' : 'pixel',
          );
        }
        // Floating +HP feedback support
        if (e.healAmount > 0) {
          this.spawnFloatingText(
            e.x,
            e.y - 22,
            `+${Math.round(e.healAmount)} HP`,
            FLASK_EMERALD,
            11,
            true,
            0.85,
          );
        }
      }),

      bus.on('player:flask_refill', (e) => {
        if (e.added <= 0) return;
        this.spawnRing(e.x, e.y - 6, 22, 5, FLASK_EMERALD, 2.2, 0.24, 1);
        this.spawnStarFlare(e.x, e.y - 8, 18, 14, 6, 3.0, 1.6, FLASK_EMERALD, PALETTE.WHITE, 0, 0, 0.22, 'charge');
        this.spawnBurst(e.x, e.y - 6, 10, FLASK_EMERALD, 45, 130, -Math.PI * 0.5, Math.PI * 1.4, 'cross', 20, 0.36);
        this.spawnFloatingText(e.x, e.y - 24, `+${e.added} 血瓶`, FLASK_EMERALD, 10, true, 0.85);
      }),

      bus.on('player:flask_empty', (e) => {
        if (e.reason === 'full_hp') {
          this.spawnRing(e.x, e.y - 6, 5, 22, FLASK_EMERALD, 1.4, 0.2, 1);
        } else {
          this.spawnRing(e.x, e.y - 6, 4, 16, SLATE_DEPLETED_MID, 1.5, 0.16, 1);
          this.spawnBurst(e.x, e.y - 6, 5, SLATE_DEPLETED_MID, 35, 90, -Math.PI * 0.5, Math.PI, 'pixel', 140, 0.18);
        }
      }),

      bus.on('player:chiburi', (e) => {
        // Stylish Hit 5 Chiburi blade-flick spark shower & glint ✦
        const fx = e.x + e.facing * 20;
        const fy = e.y - 2;
        const flickAng = e.facing > 0 ? 0.55 : Math.PI - 0.55;
        this.spawnStarFlare(fx, fy, 24, 16, 8, 3.6, 1.9, PALETTE.NEON_CYAN, PALETTE.NEON_AMBER, 0, 0, 0.22, 'sheathe');
        this.spawnBurst(fx, fy, 12, PALETTE.NEON_CYAN, 115, 275, flickAng, 0.72, 'spark', 190, 0.24);
        this.spawnBurst(fx, fy, 6, PALETTE.WHITE, 140, 310, flickAng, 0.45, 'spark', 150, 0.18);
        this.spawnBurst(fx, fy, 5, PALETTE.NEON_AMBER, 95, 225, flickAng, 0.88, 'spark', 210, 0.22);
      }),

      bus.on('player:charge_echo', (e) => {
        // Lv.2 / Lv.3 Delayed Violet-Cyan Phantom Echo 180° Half-Moon Cleave (deduplicated with `player:attack`)
        if (!this.shouldTriggerVfx('blade_charge_cleave_echo', 0.06)) return;
        const rad = Math.round(64 * Math.max(1, e.rangeMult));
        const isLv3 = e.chargeLevel >= 3;
        this.spawnSlashArc(
          e.x + e.facing * 14,
          e.y - 6,
          e.facing,
          'blade_charge_cleave_echo',
          rad,
          Math.PI * 0.62,
          -Math.PI * 0.62,
          isLv3 ? 24 : 20,
          isLv3 ? PALETTE.SPIRE_CRIMSON : ECHO_VIOLET,
          PALETTE.NEON_CYAN,
          PALETTE.WHITE,
          0.24,
          true,
          0,
          e.chargeLevel,
        );
        const dirAng = e.facing > 0 ? 0 : Math.PI;
        this.spawnRing(e.x + e.facing * 12, e.y - 6, 8, rad * 0.9, ECHO_VIOLET, 2.6, 0.22, 0.82);
        this.spawnBurst(e.x + e.facing * (rad * 0.58), e.y - 6, 16, ECHO_VIOLET, 165, 390, dirAng, 1.9, 'spark', 40, 0.24);
        this.spawnBurst(e.x + e.facing * (rad * 0.62), e.y - 6, 10, PALETTE.NEON_CYAN, 190, 420, dirAng, 1.5, 'spark', 30, 0.2);
      }),

      bus.on('player:hammer_air_spin', (e) => {
        if (!this.shouldTriggerVfx('hammer_air_spin', 0.06)) return;
        const r = Math.max(36, e.radius);
        this.spawnSlashArc(
          e.x,
          e.y - 4,
          e.facing,
          'hammer_air_spin',
          r,
          0,
          Math.PI * 2,
          16,
          HAMMER_ORANGE,
          PALETTE.NEON_AMBER,
          PALETTE.WHITE,
          Math.max(0.22, e.durationSec),
          true,
        );
        this.spawnRing(e.x, e.y - 4, 12, r + 10, PALETTE.NEON_AMBER, 3.0, 0.24, 1);
        this.spawnRing(e.x, e.y - 4, 16, r + 14, PALETTE.NEON_CYAN, 2.0, 0.22, 1);
        this.spawnBurst(e.x, e.y - 4, 14, PALETTE.NEON_AMBER, 130, 290, 0, Math.PI * 2, 'spark', 60, 0.24);
        this.spawnBurst(e.x, e.y - 4, 10, PALETTE.NEON_CYAN, 150, 320, 0, Math.PI * 2, 'spark', 45, 0.22);
        for (let k = 0; k < 3; k++) {
          const a = (k * Math.PI * 2) / 3;
          this.spawnLightningBolt(
            e.x + Math.cos(a) * r,
            e.y - 4 + Math.sin(a) * r,
            e.x + Math.cos(a + 1.4) * r,
            e.y - 4 + Math.sin(a + 1.4) * r,
            PALETTE.NEON_CYAN,
            0.2,
          );
        }
      }),

      bus.on('player:hammer_air_slam', (e) => {
        if (!this.shouldTriggerVfx('hammer_air_slam', 0.06)) return;
        const impactX = e.x;
        const impactY = e.y;
        this.spawnRing(impactX, impactY, 10, e.chargeLevel >= 3 ? 112 : 92, PALETTE.NEON_AMBER, 4.4, 0.4, 0.34);
        this.spawnRing(impactX, impactY, 6, e.chargeLevel >= 3 ? 88 : 70, PALETTE.NEON_CYAN, 3.0, 0.34, 0.42);
        this.spawnRing(impactX, impactY, 4, 48, PALETTE.WHITE, 2.2, 0.22, 0.38);
        if (e.chargeLevel >= 3) {
          this.spawnRing(impactX, impactY, 8, 96, PALETTE.SPIRE_CRIMSON, 3.2, 0.38, 0.48);
        }
        this.spawnGroundCrack(impactX, impactY, 1, 118, PALETTE.NEON_AMBER, 0.85);
        this.spawnGroundCrack(impactX, impactY, -1, 118, PALETTE.NEON_CYAN, 0.72);
        this.spawnHammerDebris(impactX, impactY, 1, 1.5);
        this.spawnHammerDebris(impactX, impactY, -1, 1.5);
        this.spawnBurst(impactX, impactY - 4, 24, PALETTE.NEON_AMBER, 175, 440, -Math.PI * 0.5, 2.2, 'spark', 280, 0.38);
        this.spawnBurst(impactX, impactY - 4, 14, PALETTE.NEON_CYAN, 190, 420, -Math.PI * 0.5, 2.0, 'spark', 210, 0.32);
        this.spawnBurst(impactX, impactY - 4, 12, PALETTE.WHITE, 210, 460, -Math.PI * 0.5, 1.5, 'spark', 180, 0.26);
      }),

      bus.on('player:charge_evolution', (e) => {
        const cx = e.x ?? this.lastCameraX + LOGICAL_WIDTH * 0.5;
        const cy = e.y ?? this.lastCameraY + LOGICAL_HEIGHT * 0.5;
        const col = e.newLevel >= 3 ? PALETTE.SPIRE_CRIMSON : ECHO_VIOLET;
        this.spawnRing(cx, cy, 8, 128, col, 3.8, 0.48, 0.85);
        this.spawnRing(cx, cy, 4, 86, PALETTE.NEON_CYAN, 2.6, 0.38, 0.85);
        this.spawnStarFlare(cx, cy, 48, 38, 22, 6.5, 3.2, col, PALETTE.NEON_CYAN, 0, 2.0, 0.42, 'charge');
        this.spawnBurst(cx, cy, 24, col, 100, 310, 0, Math.PI * 2, 'cross', 25, 0.48);
        this.spawnBurst(cx, cy, 16, PALETTE.WHITE, 130, 350, 0, Math.PI * 2, 'spark', 20, 0.36);
      }),

      bus.on('player:dash_slash_bounce', (e) => {
        const upAng = -Math.PI * 0.5;
        this.spawnRing(e.x, e.y + 8, 4, 30, PALETTE.NEON_CYAN, 2.4, 0.2, 0.45);
        this.spawnRing(e.x, e.y + 8, 2, 20, PALETTE.WHITE, 1.6, 0.15, 0.42);
        this.spawnBurst(e.x, e.y + 6, 10, PALETTE.NEON_CYAN, 110, 260, upAng, 1.35, 'spark', 65, 0.22);
        this.spawnBurst(e.x, e.y + 6, 6, PALETTE.WHITE, 135, 290, upAng, 0.95, 'spark', 45, 0.16);
      }),

      bus.on('combat:orbital_pillar', (e) => {
        const col = e.color ?? PALETTE.SPIRE_CRIMSON;
        const upAng = -Math.PI * 0.5;
        // Towering sky-to-ground high-voltage orbital lightning pillar burst!
        this.spawnLightningBolt(e.x - 5, e.y - 220, e.x - 3, e.y, col, 0.32);
        this.spawnLightningBolt(e.x + 5, e.y - 220, e.x + 3, e.y, PALETTE.NEON_CYAN, 0.3);
        this.spawnLightningBolt(e.x, e.y - 230, e.x, e.y, PALETTE.WHITE, 0.24);
        this.spawnRing(e.x, e.y, 8, 56, col, 3.4, 0.32, 0.35);
        this.spawnRing(e.x, e.y, 4, 38, PALETTE.NEON_CYAN, 2.2, 0.24, 0.35);
        this.spawnGroundCrack(e.x, e.y, 1, 56, col, 0.58);
        this.spawnStarFlare(e.x, e.y - 6, 36, 26, 14, 5.2, 2.8, PALETTE.SPIRE_GOLD, col, 0, 1.5, 0.28, 'charge');
        this.spawnBurst(e.x, e.y - 4, 18, PALETTE.SPIRE_GOLD, 150, 380, upAng, 0.85, 'spark', 190, 0.32);
        this.spawnBurst(e.x, e.y - 4, 12, PALETTE.NEON_CYAN, 160, 410, upAng, 0.72, 'spark', 160, 0.28);
        this.spawnBurst(e.x, e.y - 4, 10, PALETTE.WHITE, 195, 450, upAng, 0.5, 'spark', 130, 0.22);
      }),
    );
  }

  // ==========================================================================
  // ZERO-GC POOL ALLOCATORS
  // ==========================================================================

  private allocParticle(): Particle {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.tx = 0;
    p.ty = 0;
    p.accel = 0;
    return p;
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    gravity: number,
    drag: number,
    size: number,
    color: string,
    maxLife: number,
    kind: Particle['kind'],
  ): void {
    const p = this.allocParticle();
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.gravity = gravity;
    p.drag = drag;
    p.size = size;
    p.color = color;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.kind = kind;
    p.shrink = kind === 'pixel';
    p.rot = kind === 'debris' || kind === 'shard' ? Math.random() * Math.PI * 2 : 0;
    p.vrot =
      kind === 'debris' || kind === 'shard'
        ? (Math.random() > 0.5 ? 1 : -1) * (8 + Math.random() * 12)
        : 0;
  }

  private spawnChargeParticle(
    x: number,
    y: number,
    tx: number,
    ty: number,
    color: string,
    maxLife: number,
    swirl = 0,
  ): void {
    const p = this.allocParticle();
    const dx = tx - x;
    const dy = ty - y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const nx = dx / dist;
    const ny = dy / dist;
    const swirlVel = swirl !== 0 ? (swirl > 0 ? 1 : -1) * 52 : 0;
    p.x = x;
    p.y = y;
    p.vx = nx * 65 - ny * swirlVel;
    p.vy = ny * 65 + nx * swirlVel;
    p.gravity = 0;
    p.drag = 1;
    p.size = 1.4;
    p.color = color;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.kind = 'charge';
    p.shrink = false;
    p.rot = 0;
    p.vrot = swirl;
    p.tx = tx;
    p.ty = ty;
    p.accel = swirl !== 0 ? 1120 : 980;
  }

  private spawnHammerDebris(x: number, y: number, facing: Direction, heavyScale = 1): void {
    // Upward-spraying rusty iron & steel debris chunks
    const ironCount = Math.round(12 * heavyScale);
    for (let i = 0; i < ironCount; i++) {
      const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.45 + facing * 0.12;
      const spd = (95 + Math.random() * 195) * (0.9 + 0.15 * heavyScale);
      this.spawnParticle(
        x + (Math.random() - 0.5) * 18,
        y - 1,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd,
        560,
        0.96,
        2 + (i % 3),
        HAMMER_DEBRIS_COLORS[i % HAMMER_DEBRIS_COLORS.length],
        0.34 + Math.random() * 0.24,
        'debris',
      );
    }

    // v4.0 Heavy fractured concrete/rock chunks launched violently from hammer impact crater
    const rockCount = Math.round(8 * heavyScale);
    for (let i = 0; i < rockCount; i++) {
      const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.65 + facing * 0.18;
      const spd = (80 + Math.random() * 175) * (0.92 + 0.15 * heavyScale);
      this.spawnParticle(
        x + (Math.random() - 0.5) * 22,
        y - 2,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd,
        640,
        0.97,
        3.5 + (i % 3) * 0.85,
        ROCK_DEBRIS_COLORS[i % ROCK_DEBRIS_COLORS.length],
        0.42 + Math.random() * 0.28,
        'debris',
      );
    }

    // Low lateral impact shock dust plume rolling outward from the crater
    const dustCount = Math.round(8 * heavyScale);
    for (let i = 0; i < dustCount; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      this.spawnParticle(
        x + (Math.random() - 0.5) * 16,
        y - 1,
        side * (48 + Math.random() * 115 * heavyScale),
        -10 - Math.random() * 34,
        140,
        0.9,
        3 + (i % 2),
        i % 3 === 0 ? PALETTE.STEEL_LIGHT : PALETTE.TEXT_DIM,
        0.28 + Math.random() * 0.18,
        'dust',
      );
    }

    // Electric amber & pure-white impact sparks
    this.spawnBurst(x, y - 2, Math.round(12 * heavyScale), PALETTE.NEON_AMBER, 115, 295, -Math.PI * 0.5, 1.9, 'spark', 280, 0.28);
    this.spawnBurst(x, y - 2, Math.round(7 * heavyScale), PALETTE.WHITE, 125, 275, -Math.PI * 0.5, 1.5, 'spark', 220, 0.2);
  }

  private spawnPoiseBreakShards(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const spd = 95 + Math.random() * 210;
      const p = this.allocParticle();
      p.x = x + (Math.random() - 0.5) * 10;
      p.y = y + (Math.random() - 0.5) * 14;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd - 65;
      p.gravity = 420;
      p.drag = 0.96;
      p.size = 2.8 + (i % 3) * 1.0;
      p.color = POISE_SHARD_COLORS[i % POISE_SHARD_COLORS.length];
      p.life = 0.38 + Math.random() * 0.26;
      p.maxLife = p.life;
      p.kind = 'shard';
      p.shrink = false;
      p.rot = Math.random() * Math.PI * 2;
      p.vrot = (Math.random() > 0.5 ? 1 : -1) * (11 + Math.random() * 14);
    }
  }

  private spawnShieldShards(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const spd = 85 + Math.random() * 185;
      const p = this.allocParticle();
      p.x = x + (Math.random() - 0.5) * 10;
      p.y = y + (Math.random() - 0.5) * 16;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd - 55;
      p.gravity = 380;
      p.drag = 0.96;
      p.size = 2.6 + (i % 3) * 0.9;
      p.color = SHIELD_SHARD_COLORS[i % SHIELD_SHARD_COLORS.length];
      p.life = 0.34 + Math.random() * 0.24;
      p.maxLife = p.life;
      p.kind = 'shard';
      p.shrink = false;
      p.rot = Math.random() * Math.PI * 2;
      p.vrot = (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 14);
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    count: number,
    color: string,
    minSpeed: number,
    maxSpeed: number,
    baseAngle: number,
    spread: number,
    kind: Particle['kind'],
    gravity: number,
    baseLife: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const ang = baseAngle + (Math.random() - 0.5) * spread;
      const spd = minSpeed + Math.random() * (maxSpeed - minSpeed);
      const life = baseLife * (0.65 + Math.random() * 0.55);
      const size = kind === 'pixel' || kind === 'debris' ? 2 + (i % 2) : 2;
      this.spawnParticle(
        x + (Math.random() - 0.5) * 4,
        y + (Math.random() - 0.5) * 4,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd,
        gravity,
        0.95,
        size,
        color,
        life,
        kind,
      );
    }
  }

  private spawnFloatingText(
    _x: number,
    _y: number,
    _text: string,
    _color: string,
    _size: number,
    _bold: boolean,
    _maxLife: number,
  ): void {
    // v2.0: Disabled low-res 640x360 floating text; HighDpiOverlay renders all combat numbers & callouts natively.
    void this.texts;
    void this.textCursor;
  }

  private spawnDrawSlashFlash(
    x: number,
    y: number,
    facing: Direction,
    attackDir?: AttackDirection,
  ): void {
    // Deduplicate when both player:draw_slash and player:attack(isDrawSlash) fire on the same frame
    if (
      this.lastDrawFlashTime >= 0 &&
      Math.abs(this.time - this.lastDrawFlashTime) < 0.045 &&
      Math.abs(x - this.lastDrawFlashX) < 28 &&
      Math.abs(y - this.lastDrawFlashY) < 28
    ) {
      return;
    }
    this.lastDrawFlashTime = this.time;
    this.lastDrawFlashX = x;
    this.lastDrawFlashY = y;

    // Crisp cyan-white 4-point cross-star flash (✦) right at hip scabbard mouth
    this.spawnStarFlare(
      x,
      y,
      24,
      17,
      7,
      4.0,
      2.2,
      PALETTE.NEON_CYAN,
      PALETTE.NEON_MAGENTA,
      0,
      0,
      0.22,
      'draw',
    );
    this.spawnRing(x, y, 2, 16, PALETTE.WHITE, 1.4, 0.13, 0.85);

    // Fast directional draw sparks whipping out of the scabbard along the strike axis
    const drawAngle =
      attackDir === 'up'
        ? -Math.PI * 0.5
        : attackDir === 'down'
          ? Math.PI * 0.5
          : attackDir === 'left'
            ? Math.PI
            : attackDir === 'right'
              ? 0
              : facing > 0
                ? 0
                : Math.PI;

    this.spawnBurst(x, y, 8, PALETTE.NEON_CYAN, 160, 340, drawAngle, 0.55, 'spark', 45, 0.18);
    this.spawnBurst(x, y, 5, PALETTE.WHITE, 190, 385, drawAngle, 0.38, 'spark', 30, 0.13);
    this.spawnBurst(x, y, 2, PALETTE.NEON_CYAN, 70, 140, drawAngle + Math.PI, 0.6, 'spark', 80, 0.12);
  }

  private spawnStarFlare(
    x: number,
    y: number,
    armH: number,
    armV: number,
    diagLen: number,
    coreRadius: number,
    thickness: number,
    color: string,
    accentColor: string,
    rot: number,
    vrot: number,
    maxLife: number,
    kind: StarFlare['kind'],
  ): void {
    const safeLife = Math.max(0.01, maxLife);
    const sf = this.starFlares[this.starFlareCursor];
    this.starFlareCursor = (this.starFlareCursor + 1) % MAX_STAR_FLARES;
    sf.active = true;
    sf.x = x;
    sf.y = y;
    sf.armH = armH;
    sf.armV = armV;
    sf.diagLen = diagLen;
    sf.coreRadius = coreRadius;
    sf.thickness = thickness;
    sf.color = color;
    sf.accentColor = accentColor;
    sf.rot = rot;
    sf.vrot = vrot;
    sf.life = safeLife;
    sf.maxLife = safeLife;
    sf.kind = kind;
  }

  private spawnSlashArc(
    x: number,
    y: number,
    facing: Direction,
    style: SlashStyle,
    radius: number,
    startAngle: number,
    endAngle: number,
    thickness: number,
    color: string,
    midColor: string,
    coreColor: string,
    maxLife: number,
    isCrit: boolean,
    tangentAngle = 0,
    chargeLevel: ChargeEvolutionLevel = 1,
  ): void {
    const s = this.slashes[this.slashCursor];
    this.slashCursor = (this.slashCursor + 1) % MAX_SLASHES;
    s.active = true;
    s.x = x;
    s.y = y;
    s.facing = facing;
    s.style = style;
    s.radius = radius;
    s.startAngle = startAngle;
    s.endAngle = endAngle;
    s.thickness = thickness;
    s.color = color;
    s.midColor = midColor;
    s.coreColor = coreColor;
    s.life = maxLife;
    s.maxLife = maxLife;
    s.isCrit = isCrit;
    s.parryReady = this.deflectCapacitorCells >= 1;
    s.tangentAngle = tangentAngle;
    s.comboTier = this.comboTier;
    s.chargeLevel = chargeLevel;
  }

  /**
   * v8.0 Schedules a zero-GC delayed diagonal dimensional slash cut (Blade Hit 5 & Lv.3 Cleave).
   */
  private scheduleDelayedSlashCut(
    delaySec: number,
    x: number,
    y: number,
    angle: number,
    length: number,
    color: string,
    life: number,
  ): void {
    const dc = this.delayedCuts[this.delayedCutCursor];
    this.delayedCutCursor = (this.delayedCutCursor + 1) % MAX_DELAYED_CUTS;
    dc.active = true;
    dc.delay = Math.max(0.01, delaySec);
    dc.x = x;
    dc.y = y;
    dc.angle = angle;
    dc.length = length;
    dc.color = color;
    dc.life = life;
  }

  /**
   * v8.0 Action Combo Rank VFX Linkage (`B / A / S` rank):
   * Layers blade-tip violet-cyan electric arc particles, crackling mini lightning arcs (A/S),
   * and motion trail sparks onto normal blade swings!
   */
  private spawnComboRankBladeBonus(
    tipX: number,
    tipY: number,
    facing: Direction,
    tangentAngle: number,
  ): void {
    if (this.comboTier <= 0) return;
    const tier = this.comboTier; // 1 = B, 2 = A, 3 = S
    // Violet-cyan blade-tip electric arc sparks
    this.spawnBurst(
      tipX,
      tipY,
      3 + tier * 2,
      tier >= 3 ? PALETTE.NEON_MAGENTA : ECHO_VIOLET,
      140,
      310 + tier * 40,
      tangentAngle,
      0.72,
      'spark',
      55,
      0.18 + tier * 0.03,
    );
    this.spawnBurst(
      tipX,
      tipY,
      2 + tier,
      PALETTE.NEON_CYAN,
      160,
      330 + tier * 35,
      tangentAngle,
      0.55,
      'spark',
      40,
      0.16 + tier * 0.02,
    );
    if (tier >= 2) {
      // A / S rank: blade-tip crackling violet-cyan electric arc filament
      const ux = Math.cos(tangentAngle);
      const uy = Math.sin(tangentAngle);
      this.spawnLightningBolt(
        tipX - ux * 10,
        tipY - uy * 10,
        tipX + ux * (14 + tier * 4) + (Math.random() - 0.5) * 12,
        tipY + uy * (14 + tier * 4) + (Math.random() - 0.5) * 12,
        tier >= 3 ? PALETTE.NEON_MAGENTA : ECHO_VIOLET,
        0.14,
      );
    }
    if (tier >= 3) {
      // S rank: extra crisp cyan-magenta afterimage motion glint behind blade swing
      this.spawnStarFlare(
        tipX - facing * 4,
        tipY,
        14,
        10,
        5,
        2.4,
        1.4,
        PALETTE.NEON_MAGENTA,
        PALETTE.NEON_CYAN,
        tangentAngle,
        0,
        0.15,
        'draw',
      );
    }
  }

  // ==========================================================================
  // v7.0 DEDUPLICATED TELEGRAPH & COMBAT VFX HELPERS
  // ==========================================================================

  private shouldTriggerVfx(key: string, minIntervalSec = 0.075): boolean {
    const prev = this.lastVfxTimeByKey.get(key);
    if (prev !== undefined && this.time - prev < minIntervalSec) {
      return false;
    }
    this.lastVfxTimeByKey.set(key, this.time);
    return true;
  }

  private spawnFrostChargeVfx(x: number, y: number, startRadius: number, endRadius: number): void {
    if (!this.shouldTriggerVfx('frost_charge', 0.08)) return;
    const outerR = Math.max(24, startRadius);
    const innerR = Math.max(8, endRadius);
    // Contracting crystalline frost ring
    this.spawnRing(x, y, outerR, innerR, ICE_FROST, 2.2, 0.42, 1);
    // Inward-pulling ice shards converging onto elite core
    const count = 16;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const dist = outerR * (0.85 + Math.random() * 0.28);
      const sx = x + Math.cos(ang) * dist;
      const sy = y + Math.sin(ang) * dist;
      const col = i % 3 === 0 ? PALETTE.WHITE : i % 2 === 0 ? ICE_FROST : ICE_FROST_DEEP;
      this.spawnChargeParticle(sx, sy, x, y, col, 0.34 + Math.random() * 0.18, 220);
    }
    this.spawnStarFlare(x, y, 16, 16, 10, 2.8, 1.6, ICE_FROST, PALETTE.WHITE, 0, 2.0, 0.26, 'charge');
  }

  private spawnGravityCollapseVfx(x: number, y: number, radius: number): void {
    if (!this.shouldTriggerVfx('gravity_collapse', 0.08)) return;
    const rad = Math.max(36, radius);
    // Rapid implosion snap ring -> blazing violet-white collapse shockwave
    this.spawnRing(x, y, rad, 6, PALETTE.REFINERY_PURPLE, 2.8, 0.15, 1);
    this.spawnRing(x, y, 5, rad * 1.04, CANOPY_VIOLET, 3.8, 0.34, 1);
    this.spawnRing(x, y, 3, rad * 0.72, PALETTE.WHITE, 2.4, 0.22, 1);
    this.spawnStarFlare(x, y, 38, 34, 18, 6.0, 3.0, CANOPY_VIOLET, PALETTE.NEON_MAGENTA, 0, 2.2, 0.3, 'charge');
    this.spawnBurst(x, y, 18, CANOPY_VIOLET, 130, 340, 0, Math.PI * 2, 'spark', 40, 0.34);
    this.spawnBurst(x, y, 12, PALETTE.NEON_MAGENTA, 110, 290, 0, Math.PI * 2, 'spark', 60, 0.28);
    this.spawnBurst(x, y, 10, PALETTE.WHITE, 160, 380, 0, Math.PI * 2, 'spark', 20, 0.22);
  }

  private spawnCounterWindupVfx(x: number, y: number, facing: Direction): void {
    if (!this.shouldTriggerVfx('counter_windup', 0.08)) return;
    const fx = x + facing * 8;
    // Razor white-gold 280ms counter glint
    this.spawnRing(fx, y, 22, 4, PALETTE.SPIRE_GOLD, 2.2, 0.22, 1);
    this.spawnStarFlare(fx, y, 34, 24, 12, 4.8, 2.6, PALETTE.SPIRE_GOLD, PALETTE.WHITE, 0, 0, 0.26, 'deflect');
    const dirAng = facing > 0 ? 0 : Math.PI;
    this.spawnBurst(fx, y, 10, PALETTE.SPIRE_GOLD, 110, 260, dirAng, 1.3, 'spark', 40, 0.22);
    this.spawnBurst(fx, y, 6, PALETTE.WHITE, 140, 310, dirAng, 0.85, 'spark', 25, 0.16);
  }

  private spawnCanopyDischargeVfx(
    x: number,
    y: number,
    phase: 'telegraph' | 'active',
    radiusX: number,
    height: number,
  ): void {
    const key = phase === 'telegraph' ? 'canopy_telegraph' : 'canopy_active';
    if (!this.shouldTriggerVfx(key, 0.08)) return;
    const rx = Math.max(40, radiusX);
    const h = Math.max(40, height);

    if (phase === 'telegraph') {
      // Overhead cyan-violet gathering charge arcs
      this.spawnRing(x, y - 16, rx * 0.9, 14, CANOPY_VIOLET, 2.0, 0.34, 0.52);
      for (let i = 0; i < 12; i++) {
        const ang = Math.PI + (i / 11) * Math.PI;
        const sx = x + Math.cos(ang) * rx;
        const sy = y + Math.sin(ang) * h;
        this.spawnChargeParticle(sx, sy, x, y - 14, i % 2 === 0 ? PALETTE.NEON_CYAN : CANOPY_VIOLET, 0.3, 180);
      }
      this.spawnLightningBolt(x - rx * 0.65, y - h * 0.45, x, y - h * 0.85, PALETTE.NEON_CYAN, 0.2);
      this.spawnLightningBolt(x + rx * 0.65, y - h * 0.45, x, y - h * 0.85, CANOPY_VIOLET, 0.2);
      return;
    }

    // Active Canopy Discharge: blazing semicircular overhead dome of jagged cyan-violet-white lightning bolts!
    this.spawnRing(x, y - 12, 8, rx * 1.08, PALETTE.NEON_CYAN, 3.6, 0.34, 0.56);
    this.spawnRing(x, y - 12, 6, rx * 0.88, CANOPY_VIOLET, 2.8, 0.3, 0.56);
    this.spawnRing(x, y - 12, 4, rx * 0.62, PALETTE.WHITE, 2.0, 0.2, 0.54);
    const arcCount = 6;
    for (let i = 0; i < arcCount; i++) {
      const ang = Math.PI + ((i + 0.5) / arcCount) * Math.PI;
      const tx = x + Math.cos(ang) * rx;
      const ty = y + Math.sin(ang) * h;
      const col = i % 3 === 0 ? PALETTE.WHITE : i % 2 === 0 ? PALETTE.NEON_CYAN : CANOPY_VIOLET;
      this.spawnLightningBolt(x, y - 12, tx, ty, col, 0.26);
    }
    // Rim arc bolts across upper dome crown
    this.spawnLightningBolt(x - rx * 0.78, y - h * 0.55, x, y - h * 0.96, PALETTE.NEON_CYAN, 0.24);
    this.spawnLightningBolt(x + rx * 0.78, y - h * 0.55, x, y - h * 0.96, CANOPY_VIOLET, 0.24);
    this.spawnStarFlare(x, y - 16, 40, 30, 16, 5.5, 3.0, PALETTE.NEON_CYAN, CANOPY_VIOLET, 0, 1.8, 0.28, 'charge');
    this.spawnBurst(x, y - 18, 22, PALETTE.NEON_CYAN, 130, 340, -Math.PI * 0.5, Math.PI, 'spark', 65, 0.32);
    this.spawnBurst(x, y - 18, 16, CANOPY_VIOLET, 120, 310, -Math.PI * 0.5, Math.PI, 'spark', 75, 0.3);
    this.spawnBurst(x, y - 18, 10, PALETTE.WHITE, 160, 380, -Math.PI * 0.5, Math.PI * 0.85, 'spark', 40, 0.2);
  }

  private spawnBioCoreThrowVfx(x: number, y: number): void {
    if (!this.shouldTriggerVfx('biocore_throw', 0.08)) return;
    this.spawnRing(x, y, 4, 28, BIO_DARK_CRIMSON, 3.0, 0.24, 1);
    this.spawnRing(x, y, 2, 18, BIO_CRIMSON_ACCENT, 1.8, 0.18, 1);
    this.spawnBurst(x, y, 10, BIO_CRIMSON_ACCENT, 85, 220, -Math.PI * 0.5, Math.PI * 1.4, 'spark', 200, 0.26);
    this.spawnBurst(x, y, 6, BIO_DARK_CRIMSON, 65, 165, -Math.PI * 0.5, Math.PI * 1.4, 'pixel', 260, 0.28);
  }

  private spawnAfterimage(
    x: number,
    y: number,
    facing: Direction,
    pose: PlayerPoseKey,
    frameIndex: number,
    tint: AfterimageTint,
    maxLife: number,
    scaleX: number,
    scaleY: number,
    tiltRad: number,
    initialAlpha: number,
  ): void {
    const safeLife = Math.max(0.01, maxLife);
    const a = this.afterimages[this.afterimageCursor];
    this.afterimageCursor = (this.afterimageCursor + 1) % MAX_AFTERIMAGES;
    a.active = true;
    a.x = x;
    a.y = y;
    a.facing = facing;
    a.pose = pose;
    a.frameIndex = frameIndex;
    a.tint = tint;
    a.scaleX = scaleX;
    a.scaleY = scaleY;
    a.tiltRad = tiltRad;
    a.initialAlpha = initialAlpha;
    a.life = safeLife;
    a.maxLife = safeLife;
  }

  private spawnRing(
    x: number,
    y: number,
    startRadius: number,
    maxRadius: number,
    color: string,
    lineWidth: number,
    maxLife: number,
    scaleY = 1,
  ): void {
    const r = this.rings[this.ringCursor];
    this.ringCursor = (this.ringCursor + 1) % MAX_RINGS;
    r.active = true;
    r.x = x;
    r.y = y;
    r.startRadius = startRadius;
    r.maxRadius = maxRadius;
    r.color = color;
    r.lineWidth = lineWidth;
    r.scaleY = scaleY;
    r.life = maxLife;
    r.maxLife = maxLife;
  }

  private spawnHexRipple(
    x: number,
    y: number,
    facing: Direction,
    startRadius: number,
    maxRadius: number,
    color: string,
    maxLife: number,
    shatter: boolean,
  ): void {
    const h = this.hexRipples[this.hexCursor];
    this.hexCursor = (this.hexCursor + 1) % MAX_HEX_RIPPLES;
    h.active = true;
    h.x = x;
    h.y = y;
    h.facing = facing;
    h.startRadius = startRadius;
    h.maxRadius = maxRadius;
    h.color = color;
    h.life = maxLife;
    h.maxLife = maxLife;
    h.shatter = shatter;
  }

  private spawnSlashCut(
    x: number,
    y: number,
    angle: number,
    length: number,
    color: string,
    maxLife: number,
    allowStack = false,
  ): void {
    const safeLife = Math.max(0.01, maxLife);
    // Deduplicate when both enemy:hit(crit/finisher) and explicit vfx:slash_cut fire together
    if (!allowStack) {
      for (let i = 0; i < this.slashCuts.length; i++) {
        const existing = this.slashCuts[i];
        if (!existing.active) continue;
        const age = existing.maxLife - existing.life;
        if (age < 0.035 && Math.abs(existing.x - x) < 16 && Math.abs(existing.y - y) < 16) {
          existing.angle = angle;
          existing.length = Math.max(existing.length, length);
          existing.color = color;
          return;
        }
      }
    }

    const c = this.slashCuts[this.slashCutCursor];
    this.slashCutCursor = (this.slashCutCursor + 1) % MAX_SLASH_CUTS;
    c.active = true;
    c.x = x;
    c.y = y;
    c.angle = angle;
    c.length = length;
    c.color = color;
    c.life = safeLife;
    c.maxLife = safeLife;
  }

  private spawnGroundCrack(
    x: number,
    y: number,
    facing: Direction,
    width: number,
    color: string,
    maxLife: number,
  ): boolean {
    const safeLife = Math.max(0.01, maxLife);
    // Deduplicate when both player:attack(rail_hammer) and explicit vfx:ground_crack fire together
    for (let i = 0; i < this.groundCracks.length; i++) {
      const existing = this.groundCracks[i];
      if (!existing.active) continue;
      const age = existing.maxLife - existing.life;
      if (age < 0.04 && Math.abs(existing.x - x) < 28 && Math.abs(existing.y - y) < 20) {
        return false;
      }
    }

    const gc = this.groundCracks[this.groundCrackCursor];
    this.groundCrackCursor = (this.groundCrackCursor + 1) % MAX_GROUND_CRACKS;
    gc.active = true;
    gc.x = x;
    gc.y = y;
    gc.facing = facing;
    gc.width = width;
    gc.color = color;
    gc.life = safeLife;
    gc.maxLife = safeLife;

    // Build jagged expanding floor fissures into pre-allocated Float32Array (zero GC)
    const halfW = width * 0.5;
    let segIdx = 0;

    // Left & right jagged surface fissures extending along the floor (bias slightly forward)
    const rMidX = halfW * 0.45 * (facing > 0 ? 1.15 : 0.85);
    const rMidY = 1.5 + Math.random() * 2.5;
    const rEndX = halfW * (facing > 0 ? 1.15 : 0.85);
    const rEndY = (Math.random() - 0.3) * 3;
    segIdx = this.writeCrackSeg(gc, segIdx, 0, 0, rMidX, rMidY);
    segIdx = this.writeCrackSeg(gc, segIdx, rMidX, rMidY, rEndX, rEndY);
    segIdx = this.writeCrackSeg(
      gc,
      segIdx,
      rMidX,
      rMidY,
      rMidX + 4 + Math.random() * 5,
      rMidY + 5 + Math.random() * 5,
    );

    const lMidX = -halfW * 0.45 * (facing < 0 ? 1.15 : 0.85);
    const lMidY = 1.5 + Math.random() * 2.5;
    const lEndX = -halfW * (facing < 0 ? 1.15 : 0.85);
    const lEndY = (Math.random() - 0.3) * 3;
    segIdx = this.writeCrackSeg(gc, segIdx, 0, 0, lMidX, lMidY);
    segIdx = this.writeCrackSeg(gc, segIdx, lMidX, lMidY, lEndX, lEndY);
    segIdx = this.writeCrackSeg(
      gc,
      segIdx,
      lMidX,
      lMidY,
      lMidX - 4 - Math.random() * 5,
      lMidY + 5 + Math.random() * 5,
    );

    // Deep central fracture fork into the floor tile
    const cMidX = (Math.random() - 0.5) * 6;
    const cMidY = 5 + Math.random() * 3;
    segIdx = this.writeCrackSeg(gc, segIdx, 0, 0, cMidX, cMidY);
    segIdx = this.writeCrackSeg(
      gc,
      segIdx,
      cMidX,
      cMidY,
      cMidX + 5 + Math.random() * 4,
      cMidY + 5 + Math.random() * 4,
    );
    segIdx = this.writeCrackSeg(
      gc,
      segIdx,
      cMidX,
      cMidY,
      cMidX - 5 - Math.random() * 4,
      cMidY + 4 + Math.random() * 4,
    );

    gc.segmentCount = segIdx;
    return true;
  }

  private writeCrackSeg(
    gc: GroundCrack,
    segIdx: number,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
  ): number {
    if (segIdx >= MAX_CRACK_SEGMENTS) return segIdx;
    const base = segIdx * 4;
    gc.segments[base] = x1;
    gc.segments[base + 1] = y1;
    gc.segments[base + 2] = x2;
    gc.segments[base + 3] = y2;
    return segIdx + 1;
  }

  private spawnLightningBolt(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: string,
    maxLife: number,
  ): void {
    const b = this.bolts[this.boltCursor];
    this.boltCursor = (this.boltCursor + 1) % MAX_BOLTS;
    b.active = true;
    b.x1 = x1;
    b.y1 = y1;
    b.x2 = x2;
    b.y2 = y2;
    b.color = color;
    b.life = maxLife;
    b.maxLife = maxLife;
    b.jitterTimer = 0.04;
    this.rebuildBoltPoints(b);
  }

  private rebuildBoltPoints(b: LightningBolt): void {
    const dx = b.x2 - b.x1;
    const dy = b.y2 - b.y1;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const perpX = -dy / dist;
    const perpY = dx / dist;
    const jitterAmp = Math.min(18, Math.max(5, dist * 0.14));

    const count = MAX_BOLT_POINTS;
    b.pointCount = count;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const offset = i === 0 || i === count - 1 ? 0 : (Math.random() - 0.5) * 2 * jitterAmp;
      b.points[i * 2] = b.x1 + dx * t + perpX * offset;
      b.points[i * 2 + 1] = b.y1 + dy * t + perpY * offset;
    }
  }
}
