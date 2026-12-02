import { JUICE } from '../core/Config';
import type { EventBus } from '../core/EventBus';
import type { ITimeScaleController, TimeScaleStepResult } from '../types/game';

/**
 * Centralized hitstop freeze-frame and time-dilation controller.
 *
 * Behavior:
 * - Hitstop (`40ms` light / `80ms` heavy & crit) freezes simulation (`simDt = 0`, `timeScale = 0`)
 *   while preserving any queued slow-mo window until freeze frames finish.
 * - Dramatic slow-motion (shield break, boss kill, or explicit `combat:slowmo`) holds at target
 *   scale (default `0.25x` for `250ms`) then eases smoothly back to `1.0` over `recoverMs` (`180ms`).
 * - Developer `F5` persistent slow-mo toggle (`0.25x`) composes cleanly via `Math.min` so inspection
 *   mode stays predictable during combat events.
 * - Zero per-frame heap allocations (reuses a single `TimeScaleStepResult` struct).
 */
export class TimeScaleController implements ITimeScaleController {
  private hitstopRemaining = 0;

  private slowMoTargetScale = 1;
  private slowMoHoldRemaining = 0;
  private slowMoRecoverRemaining = 0;
  private slowMoRecoverTotal = 0;
  private currentEventScale = 1;

  private devSlowMo = false;
  private cachedTimeScale = 1;

  private readonly stepResult: TimeScaleStepResult = {
    realDt: 0,
    simDt: 0,
    timeScale: 1,
    inHitstop: false,
    inSlowMo: false,
    devSlowMoActive: false,
  };

  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus) {
    this.bindEvents(bus);
  }

  private bindEvents(bus: EventBus): void {
    this.unsubscribers.push(
      bus.on('combat:hitstop', ({ durationMs }) => {
        this.triggerHitstop(durationMs);
      }),

      bus.on('combat:slowmo', ({ scale, durationMs, recoverMs }) => {
        this.triggerSlowMo(scale, durationMs, recoverMs);
      }),

      bus.on('enemy:hit', (e) => {
        if (e.shieldBroken) {
          this.triggerSlowMo(
            JUICE.SLOWMO_SCALE,
            JUICE.SLOWMO_DURATION_MS,
            JUICE.SLOWMO_RECOVER_MS,
          );
        }
      }),

      bus.on('enemy:kill', (e) => {
        if (e.isBoss) {
          this.triggerSlowMo(
            JUICE.SLOWMO_SCALE,
            JUICE.SLOWMO_DURATION_MS,
            JUICE.SLOWMO_RECOVER_MS,
          );
        }
      }),
    );
  }

  public triggerHitstop(durationMs: number): void {
    const sec = Math.max(0, durationMs / 1000);
    if (sec > this.hitstopRemaining) {
      this.hitstopRemaining = sec;
      this.cachedTimeScale = 0;
    }
  }

  public triggerSlowMo(
    scale: number,
    durationMs: number,
    recoverMs: number = JUICE.SLOWMO_RECOVER_MS,
  ): void {
    const clampedScale = Math.max(0.05, Math.min(1, scale));
    const holdSec = Math.max(0, durationMs / 1000);
    const recoverSec = Math.max(0, recoverMs / 1000);
    if (holdSec <= 0 && recoverSec <= 0) return;

    if (this.slowMoHoldRemaining > 0) {
      // Idempotent merge when both combat:slowmo and enemy:hit/kill fire on the same frame
      this.slowMoTargetScale = Math.min(this.slowMoTargetScale, clampedScale);
      this.slowMoHoldRemaining = Math.max(this.slowMoHoldRemaining, holdSec);
      this.slowMoRecoverTotal = Math.max(this.slowMoRecoverTotal, recoverSec);
      this.slowMoRecoverRemaining = this.slowMoRecoverTotal;
    } else {
      this.slowMoTargetScale = clampedScale;
      this.slowMoHoldRemaining = holdSec;
      this.slowMoRecoverTotal = recoverSec;
      this.slowMoRecoverRemaining = recoverSec;
    }

    this.currentEventScale = this.slowMoTargetScale;
    this.recomputeCachedScale();
  }

  public toggleDevSlowMo(): boolean {
    this.devSlowMo = !this.devSlowMo;
    this.recomputeCachedScale();
    return this.devSlowMo;
  }

  public setDevSlowMo(enabled: boolean): void {
    this.devSlowMo = enabled;
    this.recomputeCachedScale();
  }

  public isDevSlowMo(): boolean {
    return this.devSlowMo;
  }

  public update(realDt: number): TimeScaleStepResult {
    const dt = Math.max(0, realDt);

    // 1. Freeze-frame hitstop takes priority; preserve queued slow-mo until hitstop finishes
    if (this.hitstopRemaining > 0) {
      this.hitstopRemaining = Math.max(0, this.hitstopRemaining - dt);
      const hasPendingSlowMo =
        this.devSlowMo ||
        this.slowMoHoldRemaining > 0 ||
        this.slowMoRecoverRemaining > 0 ||
        this.currentEventScale < 0.999;

      this.cachedTimeScale = 0;
      this.stepResult.realDt = dt;
      this.stepResult.simDt = 0;
      this.stepResult.timeScale = 0;
      this.stepResult.inHitstop = true;
      this.stepResult.inSlowMo = hasPendingSlowMo;
      this.stepResult.devSlowMoActive = this.devSlowMo;
      return this.stepResult;
    }

    // 2. Advance timed dramatic slow-mo + smooth cubic ease-out recovery in real time
    if (this.slowMoHoldRemaining > 0) {
      this.currentEventScale = this.slowMoTargetScale;
      this.slowMoHoldRemaining -= dt;
      if (this.slowMoHoldRemaining < 0) {
        const spill = -this.slowMoHoldRemaining;
        this.slowMoHoldRemaining = 0;
        if (this.slowMoRecoverRemaining > 0) {
          this.slowMoRecoverRemaining = Math.max(0, this.slowMoRecoverRemaining - spill);
          this.currentEventScale = this.computeRecoveryScale();
        } else {
          this.currentEventScale = 1;
          this.slowMoTargetScale = 1;
          this.slowMoRecoverTotal = 0;
        }
      }
    } else if (this.slowMoRecoverRemaining > 0) {
      this.slowMoRecoverRemaining = Math.max(0, this.slowMoRecoverRemaining - dt);
      this.currentEventScale = this.computeRecoveryScale();
      if (this.slowMoRecoverRemaining <= 0) {
        this.currentEventScale = 1;
        this.slowMoTargetScale = 1;
        this.slowMoRecoverTotal = 0;
      }
    } else {
      this.currentEventScale = 1;
    }

    // 3. Combine timed slow-mo and persistent F5 dev inspection slow-mo cleanly
    const devScale = this.devSlowMo ? JUICE.DEV_SLOWMO_SCALE : 1;
    const effectiveScale = Math.min(this.currentEventScale, devScale);
    this.cachedTimeScale = effectiveScale;

    this.stepResult.realDt = dt;
    this.stepResult.simDt = dt * effectiveScale;
    this.stepResult.timeScale = effectiveScale;
    this.stepResult.inHitstop = false;
    this.stepResult.inSlowMo = this.devSlowMo || this.currentEventScale < 0.999;
    this.stepResult.devSlowMoActive = this.devSlowMo;
    return this.stepResult;
  }

  public getTimeScale(): number {
    return this.cachedTimeScale;
  }

  public isInHitstop(): boolean {
    return this.hitstopRemaining > 0;
  }

  public reset(resetDev = false): void {
    this.hitstopRemaining = 0;
    this.slowMoTargetScale = 1;
    this.slowMoHoldRemaining = 0;
    this.slowMoRecoverRemaining = 0;
    this.slowMoRecoverTotal = 0;
    this.currentEventScale = 1;
    if (resetDev) {
      this.devSlowMo = false;
    }
    this.recomputeCachedScale();
  }

  public destroy(): void {
    for (let i = 0; i < this.unsubscribers.length; i++) {
      this.unsubscribers[i]();
    }
    this.unsubscribers.length = 0;
    this.reset(true);
  }

  private computeRecoveryScale(): number {
    if (this.slowMoRecoverTotal <= 0) return 1;
    const progress = 1 - this.slowMoRecoverRemaining / this.slowMoRecoverTotal;
    const inv = 1 - Math.max(0, Math.min(1, progress));
    // Smooth cubic ease-out back toward 1.0
    const eased = 1 - inv * inv * inv;
    return this.slowMoTargetScale + (1 - this.slowMoTargetScale) * eased;
  }

  private recomputeCachedScale(): void {
    if (this.hitstopRemaining > 0) {
      this.cachedTimeScale = 0;
      return;
    }
    const devScale = this.devSlowMo ? JUICE.DEV_SLOWMO_SCALE : 1;
    this.cachedTimeScale = Math.min(this.currentEventScale, devScale);
  }
}
