import { JUICE } from '../core/Config';
import type { Direction, Vec2 } from '../types/game';

// ============================================================================
// NEON REMNANT v1.5 — Zero-GC Motion Juice Solvers (Spring Squash & Verlet Scarf)
// ============================================================================

const MIN_SCALE = 0.55;
const MAX_SCALE = 1.55;
const REST_EPSILON_POS = 0.002;
const REST_EPSILON_VEL = 0.005;
const MAX_SPRING_SUBSTEP = 0.012;
const SCARF_TELEPORT_RESET_DIST = 96;

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * Critically/underdamped 2D spring-damper driving `(scaleX, scaleY)` back to `(1, 1)`.
 * Sub-stepped for unconditional numerical stability across normal and slow-mo timesteps.
 */
export class SquashSpring2D {
  public scaleX = 1;
  public scaleY = 1;
  private velX = 0;
  private velY = 0;

  constructor(
    private readonly stiffness: number = JUICE.SPRING_STIFFNESS,
    private readonly damping: number = JUICE.SPRING_DAMPING,
  ) {}

  public impulse(scaleX: number, scaleY: number): void {
    this.scaleX = clamp(scaleX, MIN_SCALE, MAX_SCALE);
    this.scaleY = clamp(scaleY, MIN_SCALE, MAX_SCALE);
    this.velX = 0;
    this.velY = 0;
  }

  public update(dt: number): void {
    if (dt <= 0) return;
    if (
      this.scaleX === 1 &&
      this.scaleY === 1 &&
      this.velX === 0 &&
      this.velY === 0
    ) {
      return;
    }

    const steps = dt > MAX_SPRING_SUBSTEP ? Math.min(4, Math.ceil(dt / MAX_SPRING_SUBSTEP)) : 1;
    const h = dt / steps;

    for (let i = 0; i < steps; i++) {
      const ax = (1 - this.scaleX) * this.stiffness - this.velX * this.damping;
      const ay = (1 - this.scaleY) * this.stiffness - this.velY * this.damping;

      this.velX += ax * h;
      this.velY += ay * h;
      this.scaleX = clamp(this.scaleX + this.velX * h, MIN_SCALE, MAX_SCALE);
      this.scaleY = clamp(this.scaleY + this.velY * h, MIN_SCALE, MAX_SCALE);
    }

    if (
      Math.abs(1 - this.scaleX) < REST_EPSILON_POS &&
      Math.abs(this.velX) < REST_EPSILON_VEL
    ) {
      this.scaleX = 1;
      this.velX = 0;
    }

    if (
      Math.abs(1 - this.scaleY) < REST_EPSILON_POS &&
      Math.abs(this.velY) < REST_EPSILON_VEL
    ) {
      this.scaleY = 1;
      this.velY = 0;
    }
  }

  public reset(): void {
    this.scaleX = 1;
    this.scaleY = 1;
    this.velX = 0;
    this.velY = 0;
  }
}

/**
 * 7-node Verlet physics solver for the cyber-cyan glowing scarf.
 * Pre-allocates all nodes once (zero per-frame GC allocations) and supports
 * time-corrected Verlet integration for smooth 0.25x slow-motion transitions.
 */
export class VerletScarf {
  private readonly nodes: Vec2[];
  private readonly prevNodes: Vec2[];
  private windTime = 0;
  private dustTimer = JUICE.SCARF_DUST_INTERVAL_SEC * 0.5;
  private prevDt = 1 / 60;
  private initialized = false;

  constructor(private readonly count: number = JUICE.SCARF_NODE_COUNT) {
    this.nodes = Array.from({ length: this.count }, () => ({ x: 0, y: 0 }));
    this.prevNodes = Array.from({ length: this.count }, () => ({ x: 0, y: 0 }));
  }

  public reset(anchorX: number, anchorY: number, facing: Direction): void {
    const seg = JUICE.SCARF_SEGMENT_LEN;
    for (let i = 0; i < this.count; i++) {
      const nx = anchorX - facing * i * seg * 0.92;
      const ny = anchorY + i * 0.65;
      this.nodes[i].x = nx;
      this.nodes[i].y = ny;
      this.prevNodes[i].x = nx;
      this.prevNodes[i].y = ny;
    }
    this.dustTimer = JUICE.SCARF_DUST_INTERVAL_SEC * 0.5;
    this.prevDt = 1 / 60;
    this.initialized = true;
  }

  public update(
    dt: number,
    anchorX: number,
    anchorY: number,
    facing: Direction,
    carrierVx: number,
    carrierVy: number,
  ): void {
    if (dt <= 0) return;

    if (!this.initialized) {
      this.reset(anchorX, anchorY, facing);
      return;
    }

    // Auto-reset cleanly if player teleported across a room or was clamped
    const jumpDx = anchorX - this.nodes[0].x;
    const jumpDy = anchorY - this.nodes[0].y;
    if (jumpDx * jumpDx + jumpDy * jumpDy > SCARF_TELEPORT_RESET_DIST * SCARF_TELEPORT_RESET_DIST) {
      this.reset(anchorX, anchorY, facing);
      return;
    }

    this.windTime += dt;

    // Frame-rate / slow-mo consistent damping & Verlet velocity ratio
    const damping = Math.pow(JUICE.SCARF_DAMPING, dt * 60);
    const dtRatio = this.prevDt > 1e-5 ? clamp(dt / this.prevDt, 0.15, 2.0) : 1;
    const dtSq = dt * dt;

    // Pin anchor node 0 directly to the player's neck
    this.prevNodes[0].x = this.nodes[0].x;
    this.prevNodes[0].y = this.nodes[0].y;
    this.nodes[0].x = anchorX;
    this.nodes[0].y = anchorY;

    const windFreq = JUICE.SCARF_WIND_FREQ;
    const gravity = JUICE.SCARF_GRAVITY * 0.68;

    for (let i = 1; i < this.count; i++) {
      const cur = this.nodes[i];
      const prev = this.prevNodes[i];

      const vx = (cur.x - prev.x) * damping * dtRatio;
      const vy = (cur.y - prev.y) * damping * dtRatio;

      prev.x = cur.x;
      prev.y = cur.y;

      // Traveling cyber-breeze wave streaming behind facing + gentle vertical flutter
      const tailFactor = 0.65 + (i / (this.count - 1)) * 0.75;
      const waveX = Math.sin(this.windTime * windFreq - i * 0.72);
      const waveY = Math.cos(this.windTime * (windFreq * 1.18) - i * 0.88);

      const windX =
        -facing * (JUICE.SCARF_WIND_BASE * 3.8 + JUICE.SCARF_WIND_AMP * 2.4 * waveX) * tailFactor -
        carrierVx * 1.15;
      const windY =
        gravity +
        waveY * (JUICE.SCARF_WIND_AMP * 2.1) * tailFactor -
        carrierVy * 0.35;

      cur.x += vx + windX * dtSq;
      cur.y += vy + windY * dtSq;
    }

    // Iterative distance constraints to preserve crisp segment length
    const segLen = JUICE.SCARF_SEGMENT_LEN;
    const iters = JUICE.SCARF_CONSTRAINT_ITERS;

    for (let iter = 0; iter < iters; iter++) {
      this.nodes[0].x = anchorX;
      this.nodes[0].y = anchorY;

      for (let i = 0; i < this.count - 1; i++) {
        const a = this.nodes[i];
        const b = this.nodes[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 1e-4) {
          b.x = a.x - facing * segLen;
          b.y = a.y;
          continue;
        }
        const diff = (dist - segLen) / dist;
        if (i === 0) {
          b.x -= dx * diff;
          b.y -= dy * diff;
        } else {
          const half = diff * 0.5;
          a.x += dx * half;
          a.y += dy * half;
          b.x -= dx * half;
          b.y -= dy * half;
        }
      }
    }

    this.prevDt = dt;
  }

  /**
   * Advances scarf-dust cadence and returns the tail node position when a 1px cyan dust
   * particle should be emitted (zero allocations: returns a reference to the pre-allocated tail node).
   */
  public stepDustEmission(dt: number, carrierSpeed: number): Readonly<Vec2> | null {
    if (!this.initialized || dt <= 0) return null;
    const speedBoost = carrierSpeed > 65 ? 1.55 : 1.0;
    this.dustTimer -= dt * speedBoost;
    if (this.dustTimer > 0) return null;

    this.dustTimer = JUICE.SCARF_DUST_INTERVAL_SEC * (0.85 + Math.random() * 0.3);
    const idx = Math.random() < 0.72 ? this.count - 1 : Math.max(1, this.count - 2);
    return this.nodes[idx];
  }

  public getNodes(): ReadonlyArray<Vec2> {
    return this.nodes;
  }
}
