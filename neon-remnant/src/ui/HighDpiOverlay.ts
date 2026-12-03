import { ACT_TO_BIOME, BIOME_DEFS } from '../core/Config';
import type { EventBus } from '../core/EventBus';
import type {
  ActNumber,
  BiomeId,
  EnemySnapshot,
  HighDpiOverlayRenderState,
  InputDeviceKind,
  OverclockHeatLevel,
  PlayerSnapshot,
} from '../types/game';
import {
  renderActionComboGauge,
  renderBossBar,
  renderLockdownBanner,
  renderTrialTimerBanner,
} from './hud/ComboAndBossHud';
import {
  type HudOverlayState,
  clamp,
  createInitialHudOverlayState,
} from './hud/HudDrawUtils';
import { bindOverlayEvents } from './hud/HudEventBindings';
import {
  renderBannerAndToasts,
  renderControlBar,
  renderDebugTelemetry,
  renderMinimapHeader,
  renderSlowMoBadge,
} from './hud/ScreenBannersAndTelemetryHud';
import { renderTopLeftCluster } from './hud/TopLeftStatusHud';
import {
  renderDiegeticChargeGauge,
  renderFloatingTexts,
  renderOverheadChargeCooldownBar,
  renderOverheadDashBar,
  renderWorldInteractionCapsule,
} from './hud/WorldDiegeticHud';

// ============================================================================
// NEON REMNANT v8.0 — High-DPI Overlay Orchestrator Facade
// (Delegates event bindings, diegetic world HUD, status HUD, combo/boss HUD
//  and screen banners/telemetry to src/ui/hud/*)
// ============================================================================

export class HighDpiOverlay {
  private readonly hud: HudOverlayState;

  constructor(bus: EventBus) {
    this.hud = createInitialHudOverlayState();
    bindOverlayEvents(this.hud, bus);
  }

  public update(dt: number): void {
    const hud = this.hud;
    const safeDt = Math.max(0, Math.min(0.1, dt));
    hud.dashPendingDt = Math.min(0.1, hud.dashPendingDt + safeDt);

    // 1. Update Room Entry & Flawless Clear Banners
    if (hud.banner) {
      hud.banner.timer -= safeDt;
      if (hud.banner.timer <= 0) {
        hud.banner = null;
      }
    }
    if (hud.flawlessBanner) {
      hud.flawlessBanner.timer -= safeDt;
      if (hud.flawlessBanner.timer <= 0) {
        hud.flawlessBanner = null;
      }
    }
    if (hud.phaseBarrierFlashTimer > 0) {
      hud.phaseBarrierFlashTimer = Math.max(0, hud.phaseBarrierFlashTimer - safeDt);
    }
    if (hud.comboRankPopTimer > 0) {
      hud.comboRankPopTimer = Math.max(0, hud.comboRankPopTimer - safeDt);
    }
    if (hud.comboHitBumpTimer > 0) {
      hud.comboHitBumpTimer = Math.max(0, hud.comboHitBumpTimer - safeDt);
    }
    if (hud.comboShatterTimer > 0) {
      hud.comboShatterTimer = Math.max(0, hud.comboShatterTimer - safeDt);
    }
    if (hud.capDepletedFlashTimer > 0) {
      hud.capDepletedFlashTimer = Math.max(0, hud.capDepletedFlashTimer - safeDt);
    }
    if (hud.capRechargeFlashTimer > 0) {
      hud.capRechargeFlashTimer = Math.max(0, hud.capRechargeFlashTimer - safeDt);
    }
    if (hud.hpFullFlashTimer > 0) {
      hud.hpFullFlashTimer = Math.max(0, hud.hpFullFlashTimer - safeDt);
    }
    if (hud.flaskUseFlashTimer > 0) {
      hud.flaskUseFlashTimer = Math.max(0, hud.flaskUseFlashTimer - safeDt);
    }
    if (hud.flaskRefillFlashTimer > 0) {
      hud.flaskRefillFlashTimer = Math.max(0, hud.flaskRefillFlashTimer - safeDt);
    }
    if (hud.flaskEmptyFlashTimer > 0) {
      hud.flaskEmptyFlashTimer = Math.max(0, hud.flaskEmptyFlashTimer - safeDt);
    }
    if (hud.flaskFeedbackCooldown > 0) {
      hud.flaskFeedbackCooldown = Math.max(0, hud.flaskFeedbackCooldown - safeDt);
    }
    if (hud.chargeEvoFlashTimer > 0) {
      hud.chargeEvoFlashTimer = Math.max(0, hud.chargeEvoFlashTimer - safeDt);
    }
    if (hud.v7WipeNoticeBanner) {
      hud.v7WipeNoticeBanner.timer -= safeDt;
      if (hud.v7WipeNoticeBanner.timer <= 0) {
        hud.v7WipeNoticeBanner = null;
      }
    }

    // 2. Update Toast Queue
    for (let i = hud.toasts.length - 1; i >= 0; i -= 1) {
      hud.toasts[i].timer -= safeDt;
      if (hud.toasts[i].timer <= 0) {
        hud.toasts.splice(i, 1);
      }
    }

    // 3. Update Player & Boss HP Damage-Lag Bars
    if (hud.playerLagHold > 0) {
      hud.playerLagHold = Math.max(0, hud.playerLagHold - safeDt);
    } else if (hud.lastPlayerHp >= 0 && hud.playerLagHp > hud.lastPlayerHp) {
      const dropSpeed = Math.max(28, (hud.playerLagHp - hud.lastPlayerHp) * 4.2);
      hud.playerLagHp = Math.max(hud.lastPlayerHp, hud.playerLagHp - dropSpeed * safeDt);
    }

    if (hud.bossLagHold > 0) {
      hud.bossLagHold = Math.max(0, hud.bossLagHold - safeDt);
    } else if (hud.lastBossHp >= 0 && hud.bossLagHp > hud.lastBossHp) {
      const dropSpeed = Math.max(70, (hud.bossLagHp - hud.lastBossHp) * 3.8);
      hud.bossLagHp = Math.max(hud.lastBossHp, hud.bossLagHp - dropSpeed * safeDt);
    }

    if (hud.chargeCdReadyFlashTimer > 0) {
      hud.chargeCdReadyFlashTimer = Math.max(0, hud.chargeCdReadyFlashTimer - safeDt);
    }
    if (hud.lockdownWavePulseTimer > 0) {
      hud.lockdownWavePulseTimer = Math.max(0, hud.lockdownWavePulseTimer - safeDt);
    }

    // 4. Update Pooled World Floating Texts
    const vyDamp = Math.pow(0.91, safeDt * 60);
    const vxDamp = Math.pow(0.88, safeDt * 60);
    for (let i = 0; i < hud.floatingTexts.length; i += 1) {
      const t = hud.floatingTexts[i];
      if (!t.active) continue;
      t.life -= safeDt;
      if (t.life <= 0) {
        t.active = false;
        continue;
      }
      t.x += t.vx * safeDt;
      t.y += t.vy * safeDt;
      t.vy *= vyDamp;
      t.vx *= vxDamp;
    }
  }

  public clearWorldTexts(): void {
    const hud = this.hud;
    for (let i = 0; i < hud.floatingTexts.length; i += 1) {
      hud.floatingTexts[i].active = false;
    }
    hud.worldPromptOverride = null;
  }

  public clearToastsAndBanners(): void {
    this.hud.toasts.length = 0;
    this.hud.flawlessBanner = null;
    this.hud.v7WipeNoticeBanner = null;
  }

  public render(ctx: CanvasRenderingContext2D, state: HighDpiOverlayRenderState): void {
    const hud = this.hud;
    const {
      player,
      room,
      world,
      boss,
      build,
      nearestInteractable,
      time,
      debugEnabled,
      fps,
      enemyCount,
      devSlowMoActive,
      transform,
      controls,
    } = state;

    const activeDevice: InputDeviceKind =
      state.activeDevice ?? controls?.getActiveDevice() ?? 'keyboard';
    const lockdownActive = Boolean(state.lockdownActive ?? room.lockdownActive);
    const waveTotal = Math.max(1, state.waveTotal ?? room.totalWaves ?? hud.trackedWaveTotal);
    const waveCurrent = clamp(state.waveCurrent ?? hud.trackedWaveCurrent, 1, waveTotal);
    const biome: BiomeId =
      state.biome ??
      room.biome ??
      world.biome ??
      (state.act ? ACT_TO_BIOME[state.act] : 'wasteland');
    const act: ActNumber = state.act ?? room.act ?? world.act ?? BIOME_DEFS[biome].act;
    const heatLevel: OverclockHeatLevel = state.heatLevel ?? 0;
    const trialActive = Boolean(state.trialActive);
    const trialTimeLeft = Math.max(0, state.trialTimeLeft ?? 0);

    const stepDt =
      hud.dashPendingDt > 0
        ? hud.dashPendingDt
        : hud.lastRenderTime >= 0
          ? clamp(time - hud.lastRenderTime, 0, 0.1)
          : 0;
    hud.dashPendingDt = 0;
    hud.lastRenderTime = time;

    this.syncLagBars(player, boss);

    ctx.save();
    ctx.imageSmoothingEnabled = true;

    // Layer A: Diegetic Overhead Dash CD Bar, Charge Gauge & 2.5s Charge Cooldown Bar
    const dashBarVisible = renderOverheadDashBar(hud, ctx, player, transform, stepDt);
    renderOverheadChargeCooldownBar(hud, ctx, player, transform, time, dashBarVisible);
    renderDiegeticChargeGauge(hud, ctx, player, transform, time, stepDt, dashBarVisible);

    // Layer B: Razor-Sharp World Interaction Capsules (dynamic device & keybind prompts)
    renderWorldInteractionCapsule(
      hud,
      ctx,
      nearestInteractable,
      transform,
      time,
      activeDevice,
      controls,
    );

    // Layer C: High-DPI Floating Combat Numbers & Deflect Callouts
    renderFloatingTexts(hud, ctx, transform);

    // Layer D: Full High-DPI HUD, Minimap Header, Top Compact Boss Bar, Trial Timer, Lockdown Banner, Toasts, Control Bar
    const bossActive = Boolean(boss && !boss.dead);
    renderTopLeftCluster(
      hud,
      ctx,
      player,
      build,
      time,
      transform,
      activeDevice,
      controls,
      act,
      biome,
      heatLevel,
    );

    if (boss && !boss.dead) {
      renderBossBar(hud, ctx, boss, time, transform, activeDevice);
    }

    if (trialActive) {
      renderTrialTimerBanner(ctx, trialTimeLeft, bossActive, time, transform);
    }

    if (lockdownActive) {
      renderLockdownBanner(
        hud,
        ctx,
        room,
        bossActive,
        trialActive,
        waveCurrent,
        waveTotal,
        time,
        transform,
      );
    }

    renderBannerAndToasts(hud, ctx, transform, time, bossActive, lockdownActive, trialActive);
    renderMinimapHeader(ctx, world, room.id, transform, act, biome, time);

    const comboGaugeVisible = (player.actionCombo ?? 0) > 0 || hud.comboShatterTimer > 0;
    if (comboGaugeVisible) {
      renderActionComboGauge(hud, ctx, player, time, transform, activeDevice);
    }

    if (debugEnabled && !state.trailerCleanHud) {
      renderDebugTelemetry(
        ctx,
        player,
        room,
        build,
        fps,
        enemyCount,
        transform,
        act,
        heatLevel,
        comboGaugeVisible,
      );
    }

    if (devSlowMoActive && !state.trailerCleanHud) {
      renderSlowMoBadge(ctx, time, transform);
    }

    if (!state.trailerCleanHud) {
      renderControlBar(ctx, room, transform, activeDevice, controls, act, biome);
    }

    ctx.restore();
  }

  public dispose(): void {
    const hud = this.hud;
    for (const unsub of hud.unsubscribers) {
      unsub();
    }
    hud.unsubscribers = [];
    this.clearWorldTexts();
    hud.banner = null;
    hud.flawlessBanner = null;
    hud.toasts = [];
    hud.phaseBarrierFlashTimer = 0;
    hud.prevPhaseBarrierCooling = false;
    hud.comboRankPopTimer = 0;
    hud.comboHitBumpTimer = 0;
    hud.comboShatterTimer = 0;
    hud.shatterPrevCombo = 0;
    hud.shatterPrevRank = '';
    hud.shatterLostStacks = 0;
    hud.capDepletedFlashTimer = 0;
    hud.capRechargeFlashTimer = 0;
    hud.v7WipeNoticeBanner = null;
    hud.hpFullFlashTimer = 0;
    hud.flaskUseFlashTimer = 0;
    hud.flaskRefillFlashTimer = 0;
    hud.flaskEmptyFlashTimer = 0;
    hud.flaskFeedbackCooldown = 0;
    hud.chargeEvoFlashTimer = 0;
  }

  private syncLagBars(player: PlayerSnapshot, boss: EnemySnapshot | null): void {
    const hud = this.hud;
    if (hud.playerLagHp < 0 || player.hp > hud.playerLagHp) {
      hud.playerLagHp = player.hp;
      hud.playerLagHold = 0;
    } else if (hud.lastPlayerHp >= 0 && player.hp < hud.lastPlayerHp) {
      hud.playerLagHold = 0.24;
    }
    hud.lastPlayerHp = player.hp;

    if (boss && !boss.dead) {
      if (hud.lastBossId !== boss.id || hud.bossLagHp < 0 || boss.hp > hud.bossLagHp) {
        hud.lastBossId = boss.id;
        hud.bossLagHp = boss.hp;
        hud.bossLagHold = 0;
      } else if (hud.lastBossHp >= 0 && boss.hp < hud.lastBossHp) {
        hud.bossLagHold = 0.22;
      }
      hud.lastBossHp = boss.hp;
    } else {
      hud.lastBossId = '';
      hud.bossLagHp = -1;
      hud.lastBossHp = -1;
    }
  }
}
