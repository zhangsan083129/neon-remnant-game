import {
  CHARGE_LEVEL_CONFIG,
  PALETTE,
} from '../../core/Config';
import type { EventBus } from '../../core/EventBus';
import {
  CHARGE_CD_READY_FLASH_SEC,
  MAX_FLOATING_TEXTS,
  SHIELD_BLUE,
  sizeToBaseFontPx,
  type HudOverlayState,
} from './HudDrawUtils';

export function pushSingleToast(hud: HudOverlayState, text: string, color: string, durationSec: number): void {
  const existing = hud.toasts.find((t) => t.text === text);
  if (existing) {
    existing.timer = durationSec;
    existing.maxTimer = durationSec;
    existing.color = color;
    return;
  }
  hud.toasts.push({
    text,
    color,
    timer: durationSec,
    maxTimer: durationSec,
  });
  if (hud.toasts.length > 4) {
    hud.toasts.shift();
  }
}

export function triggerFlawlessBanner(hud: HudOverlayState, roomId: string): void {
  if (
    hud.flawlessBanner &&
    hud.flawlessBanner.roomId === roomId &&
    hud.flawlessBanner.maxTimer - hud.flawlessBanner.timer < 1.0
  ) {
    return;
  }
  hud.flawlessBanner = {
    roomId,
    timer: 2.6,
    maxTimer: 2.6,
  };
}

export function spawnFloatingText(
  hud: HudOverlayState,
  x: number,
  y: number,
  text: string,
  color: string,
  glowColor: string,
  baseFontPx: number,
  bold: boolean,
  popScale: number,
  maxLife: number,
  vy: number,
  vx: number,
): void {
  const slot = hud.floatingTexts[hud.textCursor];
  hud.textCursor = (hud.textCursor + 1) % MAX_FLOATING_TEXTS;
  slot.active = true;
  slot.x = x;
  slot.y = y;
  slot.vx = vx;
  slot.vy = vy;
  slot.text = text;
  slot.color = color;
  slot.glowColor = glowColor;
  slot.baseFontPx = baseFontPx;
  slot.bold = bold;
  slot.popScale = popScale;
  slot.life = maxLife;
  slot.maxLife = maxLife;
}

export function bindOverlayEvents(hud: HudOverlayState, bus: EventBus): void {
  hud.unsubscribers.push(
    bus.on('player:dash', () => {
      hud.dashEventTriggered = true;
      hud.dashIdleFullTimer = 0;
      hud.dashReadyFlashTimer = 0;
    }),

    bus.on('world:room_enter', (payload) => {
      hud.banner = {
        name: payload.roomName,
        subtitle: payload.subtitle ?? '',
        roomType: payload.roomType,
        timer: 3.1,
        maxTimer: 3.1,
      };
    }),

    bus.on('ui:toast', (payload) => {
      const duration = Math.max(0.8, (payload.durationMs ?? 2400) / 1000);
      hud.toasts.push({
        text: payload.text,
        color: payload.color ?? PALETTE.NEON_CYAN,
        timer: duration,
        maxTimer: duration,
      });
      if (hud.toasts.length > 4) {
        hud.toasts.shift();
      }
    }),

    bus.on('ui:world_prompt', (payload) => {
      if (!payload.visible) {
        hud.worldPromptOverride = null;
        return;
      }
      hud.worldPromptOverride = {
        visible: true,
        worldX: payload.worldX,
        worldY: payload.worldY,
        key: payload.key || 'E',
        label: payload.label,
        cost: payload.cost,
        accentColor: payload.accentColor,
      };
    }),

    bus.on('enemy:hit', (e) => {
      if (e.isDot) {
        if (e.damage > 0) {
          const dotJitterX = (Math.random() - 0.5) * 12;
          spawnFloatingText(
  hud,
            e.x + dotJitterX,
            e.y - 12,
            `${Math.round(e.damage)}`,
            PALETTE.ACID_GREEN,
            '',
            7.6,
            false,
            1.08,
            0.56,
            -24,
            dotJitterX * 0.6,
          );
        }
        return;
      }

      const jitterX = (Math.random() - 0.5) * 10;

      if (e.shieldBroken) {
        spawnFloatingText(
  hud,
          e.x,
          e.y - 24,
          '护盾击碎!',
          PALETTE.NEON_CYAN,
          PALETTE.NEON_CYAN,
          11.4,
          true,
          1.48,
          0.92,
          -44,
          0,
        );
        if (e.damage > 0) {
          spawnFloatingText(
  hud,
            e.x + jitterX * 0.6,
            e.y - 11,
            `${Math.round(e.damage)}`,
            PALETTE.NEON_AMBER,
            PALETTE.NEON_AMBER,
            10.6,
            true,
            1.32,
            0.74,
            -38,
            jitterX * 1.4,
          );
        }
        return;
      }

      if (e.blocked) {
        spawnFloatingText(
  hud,
          e.x + jitterX * 0.4,
          e.y - 18,
          '格挡',
          SHIELD_BLUE,
          SHIELD_BLUE,
          9.2,
          true,
          1.2,
          0.66,
          -34,
          -e.facing * 12,
        );
        return;
      }

      if (e.isCrit) {
        spawnFloatingText(
  hud,
          e.x + jitterX,
          e.y - 16,
          `${Math.round(e.damage)}!`,
          '#FFD24C',
          PALETTE.NEON_AMBER,
          14.2,
          true,
          1.54,
          0.86,
          -48,
          jitterX * 1.8,
        );
        spawnFloatingText(
  hud,
          e.x + jitterX * 0.5,
          e.y - 29,
          e.isBackstab ? '背刺暴击!' : '暴击!',
          e.isBackstab ? PALETTE.NEON_MAGENTA : PALETTE.NEON_AMBER,
          e.isBackstab ? PALETTE.NEON_MAGENTA : PALETTE.NEON_AMBER,
          8.2,
          true,
          1.35,
          0.76,
          -50,
          jitterX * 0.8,
        );
      } else if (e.isBackstab) {
        spawnFloatingText(
  hud,
          e.x + jitterX,
          e.y - 16,
          `${Math.round(e.damage)}`,
          PALETTE.NEON_MAGENTA,
          PALETTE.NEON_MAGENTA,
          11.8,
          true,
          1.42,
          0.8,
          -45,
          jitterX * 1.5,
        );
        spawnFloatingText(
  hud,
          e.x + jitterX * 0.4,
          e.y - 28,
          '背刺!',
          PALETTE.NEON_MAGENTA,
          PALETTE.NEON_MAGENTA,
          8.2,
          true,
          1.32,
          0.72,
          -48,
          jitterX * 0.7,
        );
      } else {
        spawnFloatingText(
  hud,
          e.x + jitterX,
          e.y - 15,
          `${Math.round(e.damage)}`,
          PALETTE.TEXT_LIGHT,
          '',
          9.4,
          true,
          1.22,
          0.66,
          -40,
          jitterX * 1.6,
        );
      }
    }),

    bus.on('combat:bullet_deflected', (e) => {
      spawnFloatingText(
  hud,
        e.x,
        e.y - 18,
        '弹反! DEFLECT!',
        PALETTE.WHITE,
        PALETTE.NEON_CYAN,
        12.8,
        true,
        1.66,
        0.95,
        -46,
        e.facing * 14,
      );
    }),

    bus.on('player:pogo_bounce', (e) => {
      const yOffset = e.source === 'bullet' ? 4 : -10;
      spawnFloatingText(
  hud,
        e.x,
        e.y + yOffset,
        'POGO!',
        PALETTE.NEON_CYAN,
        PALETTE.NEON_CYAN,
        8.8,
        true,
        1.34,
        0.54,
        -50,
        e.facing * 6,
      );
    }),

    bus.on('player:hurt', (e) => {
      if (e.damage > 0) {
        spawnFloatingText(
  hud,
          e.x,
          e.y - 18,
          `-${Math.round(e.damage)}`,
          PALETTE.NEON_MAGENTA,
          PALETTE.NEON_MAGENTA,
          11.2,
          true,
          1.38,
          0.78,
          -44,
          e.knockbackDir * 12,
        );
      } else if (e.shieldAbsorbed > 0) {
        spawnFloatingText(
  hud,
          e.x,
          e.y - 18,
          `-${Math.round(e.shieldAbsorbed)}`,
          PALETTE.NEON_CYAN,
          PALETTE.NEON_CYAN,
          9.6,
          true,
          1.24,
          0.68,
          -38,
          0,
        );
      }
    }),

    bus.on('player:heal', (e) => {
      spawnFloatingText(
  hud,
        e.x,
        e.y - 20,
        `+${Math.round(e.amount)} HP`,
        PALETTE.ACID_GREEN,
        PALETTE.ACID_GREEN,
        10.0,
        true,
        1.28,
        0.8,
        -42,
        0,
      );
    }),

    bus.on('pickup:shards', (e) => {
      spawnFloatingText(
  hud,
        e.x + (Math.random() - 0.5) * 6,
        e.y - 14,
        `+${Math.round(e.amount)} ◆`,
        PALETTE.NEON_AMBER,
        PALETTE.NEON_AMBER,
        8.8,
        true,
        1.22,
        0.74,
        -36,
        (Math.random() - 0.5) * 14,
      );
    }),

    bus.on('combat:chain_lightning', (e) => {
      spawnFloatingText(
  hud,
        e.to.x,
        e.to.y - 16,
        `${Math.round(e.damage)}⚡`,
        PALETTE.NEON_CYAN,
        PALETTE.NEON_CYAN,
        9.6,
        true,
        1.28,
        0.66,
        -38,
        (Math.random() - 0.5) * 14,
      );
    }),

    bus.on('boss:phase_change', (e) => {
      spawnFloatingText(
  hud,
        e.x,
        e.y - 38,
        'OVERDRIVE! // 过载',
        PALETTE.NEON_MAGENTA,
        PALETTE.NEON_MAGENTA,
        12.4,
        true,
        1.55,
        1.2,
        -34,
        0,
      );
    }),

    bus.on('boss:stagger', (e) => {
      spawnFloatingText(
  hud,
        e.x,
        e.y - 42,
        '过载破招!',
        '#FFF6D6',
        PALETTE.NEON_AMBER,
        13.6,
        true,
        1.62,
        1.15,
        -36,
        0,
      );
    }),

    bus.on('player:ability_unlock', (e) => {
      const color =
        e.abilityId === 'phase_dash' ? PALETTE.NEON_MAGENTA : PALETTE.NEON_CYAN;
      const label =
        e.abilityId === 'phase_dash' ? '相位冲刺激活!' : '推进二段跳激活!';
      spawnFloatingText(
  hud,
        e.x,
        e.y - 26,
        label,
        color,
        color,
        11.2,
        true,
        1.45,
        1.2,
        -36,
        0,
      );
    }),

    bus.on('vfx:floating_text', (e) => {
      const basePx = sizeToBaseFontPx(e.size);
      const popScale = e.size === 'xl' ? 1.56 : e.size === 'lg' ? 1.4 : 1.24;
      spawnFloatingText(
  hud,
        e.x,
        e.y,
        e.text,
        e.color || PALETTE.TEXT_LIGHT,
        e.accentColor ?? e.color ?? '',
        basePx,
        true,
        popScale,
        Math.max(0.25, (e.lifeMs ?? 780) / 1000),
        e.vy ?? -42,
        (Math.random() - 0.5) * 10,
      );
    }),

    bus.on('player:charge_cooldown_ready', (e) => {
      hud.chargeCdReadyFlashTimer = CHARGE_CD_READY_FLASH_SEC;
      hud.chargeCdReadyWeapon = e.weaponId;
    }),

    bus.on('world:lockdown_start', (e) => {
      hud.trackedWaveCurrent = 1;
      hud.trackedWaveTotal = Math.max(1, e.waveTotal);
      hud.lockdownWavePulseTimer = 0.65;
    }),

    bus.on('world:wave_spawn', (e) => {
      hud.trackedWaveCurrent = Math.max(1, e.wave);
      hud.trackedWaveTotal = Math.max(1, e.totalWaves);
      hud.lockdownWavePulseTimer = 0.75;
    }),

    bus.on('world:lockdown_clear', () => {
      hud.trackedWaveCurrent = 1;
      hud.trackedWaveTotal = 1;
      hud.lockdownWavePulseTimer = 0;
    }),

    bus.on('enemy:poise_break', (e) => {
      spawnFloatingText(
  hud,
        e.x,
        e.y - 26,
        '破防! STUN',
        '#FFF5CC',
        PALETTE.NEON_AMBER,
        11.4,
        true,
        1.46,
        0.9,
        -44,
        0,
      );
    }),

    // v6.0 Flawless room clear banner & Phase Barrier defensive graze flash
    bus.on('world:room_flawless', (e) => {
      triggerFlawlessBanner(hud, e.roomId);
      spawnFloatingText(
  hud,
        e.x,
        e.y - 30,
        '★ FLAWLESS!',
        '#FFF4C2',
        PALETTE.SPIRE_GOLD,
        12.0,
        true,
        1.52,
        1.15,
        -40,
        0,
      );
    }),

    bus.on('world:room_clear', (e) => {
      if (e.flawless) {
        triggerFlawlessBanner(hud, e.roomId);
      }
    }),

    bus.on('player:phase_barrier_proc', (e) => {
      hud.phaseBarrierFlashTimer = 0.6;
      spawnFloatingText(
  hud,
        e.x,
        e.y - 22,
        `相位护膜 +${Math.round(e.shieldGain)}`,
        PALETTE.NEON_CYAN,
        PALETTE.NEON_CYAN,
        9.4,
        true,
        1.34,
        0.82,
        -44,
        0,
      );
    }),

    // v7.0 Action Combo, 3-Cell Deflect Capacitor & Economy Wipe Notice listeners
    bus.on('combat:combo_change', (e) => {
      if (e.combo > e.prevCombo) {
        hud.comboHitBumpTimer = hud.comboHitBumpMax;
      }
    }),

    bus.on('combat:combo_rank_up', () => {
      hud.comboRankPopTimer = hud.comboRankPopMax;
      hud.comboHitBumpTimer = hud.comboHitBumpMax;
    }),

    bus.on('combat:combo_shatter', (e) => {
      if (e.lostStacks > 0) {
        hud.comboShatterTimer = hud.comboShatterMax;
        hud.shatterPrevCombo = e.prevCombo;
        hud.shatterPrevRank = e.prevRank;
        hud.shatterLostStacks = e.lostStacks;
      }
    }),

    bus.on('player:deflect_capacitor_depleted', (e) => {
      hud.capDepletedFlashTimer = 0.6;
      spawnFloatingText(
  hud,
        e.x,
        e.y - 24,
        '电容耗尽!',
        '#FF6B8B',
        PALETTE.NEON_MAGENTA,
        8.4,
        true,
        1.25,
        0.62,
        -34,
        0,
      );
    }),

    bus.on('player:deflect_capacitor_recharged', () => {
      hud.capRechargeFlashTimer = 0.36;
    }),

    bus.on('meta:v7_economy_wipe_notice', (e) => {
      if (e.message && e.message.trim().length > 0) {
        hud.v7WipeNoticeBanner = {
          message: e.message,
          timer: 7.5,
          maxTimer: 7.5,
        };
      }
    }),

    // v8.0 Nano-Flask, Charge Evolution & 8-Way Dash-Slash Bounce feedback listeners
    bus.on('player:flask_use', (e) => {
      hud.flaskUseFlashTimer = 0.42;
      if (e.healAmount > 0) {
        spawnFloatingText(
  hud,
          e.x,
          e.y - 22,
          `+${Math.round(e.healAmount)} HP`,
          PALETTE.FLASK_EMERALD,
          PALETTE.FLASK_EMERALD,
          10.8,
          true,
          1.36,
          0.84,
          -44,
          0,
        );
      }
    }),

    bus.on('player:flask_refill', (e) => {
      if (e.added > 0 && e.source !== 'reset') {
        hud.flaskRefillFlashTimer = 0.6;
        spawnFloatingText(
  hud,
          e.x,
          e.y - 26,
          `+${e.added} 血瓶`,
          PALETTE.FLASK_EMERALD,
          PALETTE.FLASK_EMERALD,
          9.8,
          true,
          1.36,
          0.9,
          -42,
          0,
        );
      }
    }),

    bus.on('player:flask_empty', (e) => {
      if (e.reason === 'full_hp') {
        hud.hpFullFlashTimer = 0.55;
        if (hud.flaskFeedbackCooldown <= 0) {
          hud.flaskFeedbackCooldown = 0.75;
          pushSingleToast(hud, '「生命值已满」', PALETTE.FLASK_EMERALD, 1.5);
          spawnFloatingText(
  hud,
            e.x,
            e.y - 26,
            '「生命值已满」',
            '#B8FFE0',
            PALETTE.FLASK_EMERALD,
            9.0,
            true,
            1.22,
            0.78,
            -34,
            0,
          );
        }
      } else if (e.reason === 'empty') {
        hud.flaskEmptyFlashTimer = 0.45;
        if (hud.flaskFeedbackCooldown <= 0) {
          hud.flaskFeedbackCooldown = 0.65;
          pushSingleToast(hud, '纳米血瓶已耗尽', PALETTE.NEON_MAGENTA, 1.3);
          spawnFloatingText(
  hud,
            e.x,
            e.y - 24,
            '血瓶已空',
            '#FF6B8B',
            PALETTE.NEON_MAGENTA,
            8.6,
            true,
            1.2,
            0.68,
            -32,
            0,
          );
        }
      }
    }),

    bus.on('player:charge_evolution', (e) => {
      hud.chargeEvoFlashTimer = 0.9;
      if (e.x !== undefined && e.y !== undefined) {
        const cfg = CHARGE_LEVEL_CONFIG[e.newLevel];
        spawnFloatingText(
  hud,
          e.x,
          e.y - 34,
          `★ 奥义 Lv.${e.newLevel} · ${e.newLevel === 3 ? '满月' : '残月'}`,
          PALETTE.WHITE,
          cfg.accentColor,
          11.8,
          true,
          1.54,
          1.2,
          -44,
          0,
        );
      }
    }),

    bus.on('player:dash_slash_bounce', (e) => {
      spawnFloatingText(
  hud,
        e.x,
        e.y - 12,
        'BOUNCE!',
        '#E9D5FF',
        PALETTE.CHARGE_ECHO_VIOLET,
        9.0,
        true,
        1.38,
        0.56,
        -52,
        e.facing * 8,
      );
    }),
  );
}
