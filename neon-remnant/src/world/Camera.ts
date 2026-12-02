import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../core/Config';
import type { EventBus } from '../core/EventBus';
import type { Direction, RoomInstance, Vec2 } from '../types/game';

// ============================================================================
// NEON REMNANT — Smooth Platformer Camera w/ Lookahead & Directional Shake
// Strictly clamps to room bounds (centers rooms smaller than 640x360) and
// exposes integer-rounded pixel offsets for crisp pixel-art rendering.
// ============================================================================

export class Camera {
  private x = 0;
  private y = 0;
  private lookaheadX = 0;

  private shakeIntensity = 0;
  private shakeDuration = 0;
  private shakeTimer = 0;
  private shakeDirX = 0;
  private shakeDirY = 0;
  private shakeOffsetX = 0;
  private shakeOffsetY = 0;
  private shakePhase = 0;

  private readonly unsubscribeShake: () => void;

  private static readonly LOOKAHEAD_DIST = 40;
  private static readonly LOOKAHEAD_SPEED = 5.5;
  private static readonly FOLLOW_SPEED_X = 9.5;
  private static readonly FOLLOW_SPEED_Y = 8.5;

  constructor(bus: EventBus) {
    this.unsubscribeShake = bus.on('camera:shake', (payload) => {
      this.shake(payload.intensity, payload.durationMs, payload.dirX, payload.dirY);
    });
  }

  public snapTo(x: number, y: number, room: RoomInstance): void {
    this.lookaheadX = 0;
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.shakeOffsetX = 0;
    this.shakeOffsetY = 0;

    const clamped = this.clampToRoom(
      x - LOGICAL_WIDTH * 0.5,
      y - LOGICAL_HEIGHT * 0.52,
      room,
    );
    this.x = clamped.x;
    this.y = clamped.y;
  }

  public update(
    dt: number,
    targetX: number,
    targetY: number,
    facing: Direction,
    room: RoomInstance,
  ): void {
    const safeDt = Math.max(0, Math.min(dt, 0.1));

    // Smooth directional horizontal lookahead
    const desiredLookahead = facing * Camera.LOOKAHEAD_DIST;
    const lookAlpha = 1 - Math.exp(-Camera.LOOKAHEAD_SPEED * safeDt);
    this.lookaheadX += (desiredLookahead - this.lookaheadX) * lookAlpha;

    // Desired viewport top-left clamped strictly to room boundaries
    const desired = this.clampToRoom(
      targetX + this.lookaheadX - LOGICAL_WIDTH * 0.5,
      targetY - LOGICAL_HEIGHT * 0.52,
      room,
    );

    const followAlphaX = 1 - Math.exp(-Camera.FOLLOW_SPEED_X * safeDt);
    const followAlphaY = 1 - Math.exp(-Camera.FOLLOW_SPEED_Y * safeDt);
    this.x += (desired.x - this.x) * followAlphaX;
    this.y += (desired.y - this.y) * followAlphaY;

    // Re-clamp in case room dimensions changed
    const reClamped = this.clampToRoom(this.x, this.y, room);
    this.x = reClamped.x;
    this.y = reClamped.y;

    // Update screen shake decay
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - safeDt);
      this.shakePhase += safeDt * 68;

      const ratio = this.shakeDuration > 0 ? this.shakeTimer / this.shakeDuration : 0;
      const amp = this.shakeIntensity * ratio;

      if (this.shakeDirX !== 0 || this.shakeDirY !== 0) {
        // Punchy directional kick along hit vector + subtle perpendicular tremble
        const wave = Math.cos(this.shakePhase);
        const perp = (Math.random() * 2 - 1) * amp * 0.35;
        this.shakeOffsetX = this.shakeDirX * amp * wave - this.shakeDirY * perp;
        this.shakeOffsetY = this.shakeDirY * amp * wave + this.shakeDirX * perp;
      } else {
        this.shakeOffsetX = (Math.random() * 2 - 1) * amp;
        this.shakeOffsetY = (Math.random() * 2 - 1) * amp;
      }

      if (this.shakeTimer <= 0) {
        this.shakeIntensity = 0;
        this.shakeOffsetX = 0;
        this.shakeOffsetY = 0;
      }
    } else {
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
    }
  }

  public shake(
    intensity: number,
    durationMs: number,
    dirX?: number,
    dirY?: number,
  ): void {
    if (intensity <= 0 || durationMs <= 0) return;

    const durationSec = durationMs / 1000;
    const currentEffective =
      this.shakeDuration > 0
        ? this.shakeIntensity * (this.shakeTimer / this.shakeDuration)
        : 0;

    // Preserve stronger active shake while allowing new strong hits to override cleanly
    if (intensity >= currentEffective * 0.85) {
      this.shakeIntensity = intensity;
      this.shakeDuration = durationSec;
      this.shakeTimer = durationSec;
      this.shakePhase = 0;

      const dx = dirX ?? 0;
      const dy = dirY ?? 0;
      const len = Math.hypot(dx, dy);
      if (len > 0.001) {
        this.shakeDirX = dx / len;
        this.shakeDirY = dy / len;
      } else {
        this.shakeDirX = 0;
        this.shakeDirY = 0;
      }
    } else {
      this.shakeTimer = Math.max(this.shakeTimer, durationSec * 0.5);
    }
  }

  /** Integer-rounded camera offset for razor-sharp pixel-art rendering */
  public getOffset(): Vec2 {
    return {
      x: Math.round(this.x + this.shakeOffsetX),
      y: Math.round(this.y + this.shakeOffsetY),
    };
  }

  /** Raw floating-point camera top-left position (without screen shake) */
  public getRawPosition(): Vec2 {
    return {
      x: this.x,
      y: this.y,
    };
  }

  public destroy(): void {
    this.unsubscribeShake();
  }

  private clampToRoom(x: number, y: number, room: RoomInstance): Vec2 {
    let cx: number;
    if (room.width <= LOGICAL_WIDTH) {
      cx = (room.width - LOGICAL_WIDTH) * 0.5;
    } else {
      cx = Math.max(0, Math.min(room.width - LOGICAL_WIDTH, x));
    }

    let cy: number;
    if (room.height <= LOGICAL_HEIGHT) {
      cy = (room.height - LOGICAL_HEIGHT) * 0.5;
    } else {
      cy = Math.max(0, Math.min(room.height - LOGICAL_HEIGHT, y));
    }

    return { x: cx, y: cy };
  }
}
