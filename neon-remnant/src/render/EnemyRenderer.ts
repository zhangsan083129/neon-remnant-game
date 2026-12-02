import {
  PALETTE,
} from '../core/Config';
import type {
  EnemySnapshot,
  EnemyType,
} from '../types/game';
import {
  createOffscreenCanvas,
  type EnemySpriteSet,
} from '../assets/PixelUtils';
import { bakeAllEnemySprites, type BakedEnemySprites } from '../assets/EnemySprites';
import {
  renderPoiseWakeupAura,
  renderCounterWindupFlash,
  renderRiotShield,
  renderBossOverdriveAura,
  renderParryStance,
  renderHealTether,
  renderFrostPulse,
  renderSeraphWings,
  renderPrismNodes,
  renderBossStaggerOverload,
} from './EnemyCombatOverlays';
import {
  renderAcidIndicator,
  renderEnemyMiniHpBar,
  renderEliteAura,
  renderVolatileCountdown,
  renderAegisTethers,
  renderAegisHexShield,
  renderAntiAirOverloadShield,
  renderPoiseBrokenAlert,
} from './EnemyStatusOverlays';
import type { RenderTintCache } from './RenderCache';
import type { TelegraphRenderer } from './TelegraphRenderer';

/** v5.0 extended BakedEnemySprites contract (matches exact keys exported by EnemySprites.ts) */
type V5EnemySprites = BakedEnemySprites &
  Partial<{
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
    // v5.0 6 new enemies + 2 new Act Bosses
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
  }>;

export class EnemyRenderer {
  private readonly enemySprites: BakedEnemySprites;
  private readonly enemyPortraitCache = new Map<EnemyType, string>();
  private readonly tintCache: RenderTintCache;
  private readonly telegraphs: TelegraphRenderer;

  constructor(tintCache: RenderTintCache, telegraphs: TelegraphRenderer) {
    this.tintCache = tintCache;
    this.telegraphs = telegraphs;
    this.enemySprites = bakeAllEnemySprites();
  }

  /**
   * v5.0 Renders and caches a crisp 2x/3x pixelated PNG data URL of an enemy or boss's
   * primary idle sprite for display inside the Holographic Codex UI.
   */
  public getEnemyPortraitDataUrl(type: EnemyType): string {
    const cached = this.enemyPortraitCache.get(type);
    if (cached) return cached;

    const es: V5EnemySprites = this.enemySprites;
    let spriteSet: EnemySpriteSet | undefined;
    switch (type) {
      case 'scrap_stalker':
        spriteSet = es.stalkerWalk[0];
        break;
      case 'sniper_drone':
        spriteSet = es.droneHover[0];
        break;
      case 'riot_enforcer':
        spriteSet = es.riotMarch[0];
        break;
      case 'acid_bomber':
        spriteSet = es.acidBomberWalk?.[0] ?? es.stalkerWalk[0];
        break;
      case 'voltaic_roller':
        spriteSet = es.rollerPatrol?.[0] ?? es.riotMarch[0];
        break;
      case 'phase_assassin':
        spriteSet = es.assassinIdle?.[0] ?? es.stalkerWalk[0];
        break;
      case 'aegis_pylon':
        spriteSet = es.pylonHover?.[0] ?? es.droneHover[0];
        break;
      case 'spore_kamikaze':
        spriteSet = es.sporeWalk?.[0] ?? es.acidBomberWalk?.[0] ?? es.stalkerWalk[0];
        break;
      case 'flame_purifier':
        spriteSet = es.purifierWalk?.[0] ?? es.riotMarch[0];
        break;
      case 'rail_turret':
        spriteSet = es.turretIdle?.[0] ?? es.pylonHover?.[0] ?? es.droneHover[0];
        break;
      case 'cyber_ronin':
        spriteSet = es.roninIdle?.[0] ?? es.assassinIdle?.[0] ?? es.stalkerWalk[0];
        break;
      case 'gravity_weaver':
        spriteSet = es.weaverHover?.[0] ?? es.droneHover[0];
        break;
      case 'necrotech_medibot':
        spriteSet = es.medibotHover?.[0] ?? es.pylonHover?.[0] ?? es.droneHover[0];
        break;
      case 'boss_v09':
        spriteSet = es.bossP1Idle[0];
        break;
      case 'boss_chimera':
        spriteSet = es.chimeraP1Idle?.[0] ?? es.bossP1Idle[0];
        break;
      case 'boss_seraph':
        spriteSet = es.seraphP1Idle?.[0] ?? es.bossP1Idle[0];
        break;
    }

    const src = (spriteSet ?? es.stalkerWalk[0]).normal;
    const isBoss =
      type === 'boss_v09' || type === 'boss_chimera' || type === 'boss_seraph';
    const scale = isBoss || src.width >= 48 ? 2 : 3;
    const outW = src.width * scale;
    const outH = src.height * scale;
    const [canvas, ctx] = createOffscreenCanvas(outW, outH);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(src, 0, 0, src.width, src.height, 0, 0, outW, outH);

    let dataUrl = '';
    try {
      dataUrl = canvas.toDataURL('image/png');
    } catch {
      dataUrl = '';
    }
    this.enemyPortraitCache.set(type, dataUrl);
    return dataUrl;
  }

  public renderEnemy(
    ctx: CanvasRenderingContext2D,
    enemy: EnemySnapshot,
    time: number,
  ): void {
    if (enemy.dead) return;
    ctx.imageSmoothingEnabled = false;

    const hasJitter = enemy.hitJitterTimer === undefined || enemy.hitJitterTimer > 0;
    const jitterX = hasJitter ? (enemy.hitJitterX ?? 0) : 0;
    const jitterY = hasJitter ? (enemy.hitJitterY ?? 0) : 0;
    const scaleX = enemy.scaleX ?? 1;
    const scaleY = enemy.scaleY ?? 1;

    const baseCenterX = Math.round(enemy.x + enemy.w * 0.5);
    const centerX = Math.round(enemy.x + enemy.w * 0.5 + jitterX);
    const centerY = Math.round(enemy.y + enemy.h * 0.5 + jitterY);
    const bottomY = Math.round(enemy.y + enemy.h + jitterY);

    const isBoss =
      enemy.type === 'boss_v09' ||
      enemy.type === 'boss_chimera' ||
      enemy.type === 'boss_seraph';
    const isBossStaggered = isBoss && (enemy.staggerTimer ?? 0) > 0;

    // Boss Phase 2 pulsing overdrive aura behind mech (subdued while overload-staggered)
    if (isBoss && enemy.bossPhase === 2 && !isBossStaggered) {
      renderBossOverdriveAura(ctx, centerX, centerY, time, enemy.type);
    }

    // Hover bob computed early so tethers, wings & shields align cleanly with airborne sprites
    const hoverOffset =
      enemy.type === 'sniper_drone' || enemy.type === 'gravity_weaver'
        ? Math.round(Math.sin(time * 5 + enemy.x * 0.05) * 2)
        : enemy.type === 'aegis_pylon' || enemy.type === 'necrotech_medibot'
          ? Math.round(Math.sin(time * 4.4 + enemy.x * 0.04) * 2.5)
          : enemy.type === 'boss_seraph' && !isBossStaggered
            ? Math.round(Math.sin(time * 3.8) * 2.2)
            : enemy.type === 'boss_v09' && enemy.vy === 0 && !isBossStaggered
              ? Math.round(Math.sin(time * 3.2) * 1.5)
              : 0;

    // v5.0 Seraph-Prime radiant gold-crimson light wings behind body
    if (enemy.wingsActive) {
      renderSeraphWings(ctx, centerX, centerY + hoverOffset, enemy.facing, time);
    }

    // v4.0 Aegis Pylon glowing energy tether beams to shielded allies (behind pylon body)
    if (enemy.aegisTethers && enemy.aegisTethers.length > 0) {
      renderAegisTethers(ctx, centerX, centerY + hoverOffset, enemy.aegisTethers, time);
    }

    // v5.0 Necrotech Medibot glowing emerald nano-heal tether beam to wounded ally
    if (enemy.healTetherTarget) {
      renderHealTether(ctx, centerX, centerY + hoverOffset, enemy.healTetherTarget, time);
    }

    // v4.0 / v5.0 Elite Affix pulsing neon aura behind enemy
    if (enemy.eliteAffix) {
      renderEliteAura(ctx, enemy, centerX, centerY + hoverOffset, time);
    }

    // v7.0 Poise Wakeup Hyperarmor subtle amber-gold armored aura behind enemy
    if ((enemy.poiseWakeupTimer ?? 0) > 0) {
      renderPoiseWakeupAura(ctx, enemy, centerX, centerY + hoverOffset, time);
    }

    // v7.0 World-space floor trajectories, leap landing brackets, countdown circles, frost charge & V-09 canopy dome
    this.telegraphs.renderEnemyWorldTelegraphs(ctx, enemy, centerX, centerY + hoverOffset, bottomY, time);

    // v5.0 Frost Matrix elite expanding ice-blue pulse ring (legacy fallback when frostChargeTimer inactive)
    if (
      enemy.frostPulseProgress &&
      enemy.frostPulseProgress > 0 &&
      !(enemy.frostChargeTimer && enemy.frostChargeTimer > 0)
    ) {
      renderFrostPulse(ctx, centerX, centerY + hoverOffset, enemy.frostPulseProgress, time);
    }

    // v4.0 / v7.0 Volatile elite death detonation unified countdown circle
    if (enemy.volatileProgress && enemy.volatileProgress > 0) {
      renderVolatileCountdown(ctx, centerX, centerY, enemy.volatileProgress, time);
    }

    // Select baked sprite set (normal, flash, 1px white outline)
    const es: V5EnemySprites = this.enemySprites;
    let pair: EnemySpriteSet = es.stalkerWalk[0];
    let centerVertically = false;

    switch (enemy.type) {
      case 'scrap_stalker': {
        const lunging =
          enemy.state === 'lunge' || enemy.state === 'attack' || Math.abs(enemy.vx) > 150;
        const telegraphing = enemy.state === 'telegraph' || enemy.telegraphTimer > 0;
        pair = lunging
          ? es.stalkerLunge
          : telegraphing
            ? es.stalkerTelegraph
            : es.stalkerWalk[Math.floor(enemy.animTime * 8) % es.stalkerWalk.length];
        break;
      }

      case 'sniper_drone': {
        centerVertically = true;
        const charging =
          enemy.state === 'aim' ||
          enemy.telegraphType === 'aim_line' ||
          enemy.telegraphTimer > 0;
        pair = charging
          ? es.droneCharge
          : es.droneHover[Math.floor(enemy.animTime * 10) % es.droneHover.length];
        break;
      }

      case 'riot_enforcer': {
        if (
          enemy.shieldBrokenTimer > 0 ||
          (enemy.poiseBrokenTimer ?? 0) > 0 ||
          enemy.state === 'stunned'
        ) {
          pair = es.riotStunned;
        } else if (enemy.state === 'attack' || enemy.state === 'bash') {
          pair = es.riotBash;
        } else if (
          enemy.state === 'telegraph_bash' ||
          enemy.state === 'telegraph' ||
          enemy.telegraphTimer > 0
        ) {
          pair = es.riotTelegraph;
        } else {
          pair = es.riotMarch[Math.floor(enemy.animTime * 5) % es.riotMarch.length];
        }
        break;
      }

      case 'acid_bomber': {
        const walkFrames = es.acidBomberWalk?.length ? es.acidBomberWalk : es.stalkerWalk;
        const throwing = enemy.state === 'throw' || enemy.state === 'attack';
        const telegraphing =
          enemy.state === 'telegraph' ||
          enemy.state === 'windup' ||
          enemy.telegraphType === 'acid' ||
          enemy.telegraphTimer > 0;
        pair = throwing
          ? (es.acidBomberThrow ?? walkFrames[0])
          : telegraphing
            ? (es.acidBomberTelegraph ?? walkFrames[0])
            : walkFrames[Math.floor(enemy.animTime * 7) % walkFrames.length];
        break;
      }

      case 'voltaic_roller': {
        const patrolFrames = es.rollerPatrol?.length ? es.rollerPatrol : es.riotMarch;
        const rollFrames = es.rollerRoll?.length ? es.rollerRoll : patrolFrames;
        const stunned = enemy.state === 'stunned' || (enemy.poiseBrokenTimer ?? 0) > 0;
        const rolling = enemy.state === 'roll' || enemy.state === 'attack';
        const charging =
          enemy.state === 'charge' ||
          enemy.state === 'telegraph' ||
          enemy.telegraphType === 'roll' ||
          enemy.telegraphTimer > 0;
        pair = stunned
          ? (es.rollerStunned ?? patrolFrames[0])
          : rolling
            ? rollFrames[Math.floor(enemy.animTime * 18) % rollFrames.length]
            : charging
              ? (es.rollerCharge ?? patrolFrames[0])
              : patrolFrames[Math.floor(enemy.animTime * 6) % patrolFrames.length];
        break;
      }

      case 'phase_assassin': {
        const idleFrames = es.assassinIdle?.length ? es.assassinIdle : es.stalkerWalk;
        const slashing = enemy.state === 'slash' || enemy.state === 'attack';
        const blinking =
          enemy.state === 'blink' ||
          enemy.state === 'teleport' ||
          enemy.state === 'blink_out' ||
          enemy.state === 'blink_in' ||
          enemy.telegraphType === 'teleport' ||
          (enemy.phaseAlpha !== undefined && enemy.phaseAlpha < 0.72);
        const telegraphing =
          enemy.state === 'telegraph' ||
          enemy.state === 'slash_telegraph' ||
          enemy.telegraphTimer > 0;
        pair = slashing
          ? (es.assassinSlash ?? idleFrames[0])
          : blinking
            ? (es.assassinBlink ?? idleFrames[0])
            : telegraphing
              ? (es.assassinTelegraph ?? idleFrames[0])
              : idleFrames[Math.floor(enemy.animTime * 9) % idleFrames.length];
        break;
      }

      case 'aegis_pylon': {
        centerVertically = true;
        const hoverFrames = es.pylonHover?.length ? es.pylonHover : es.droneHover;
        const pulsing =
          enemy.state === 'pulse' ||
          enemy.state === 'shield_pulse' ||
          enemy.state === 'telegraph' ||
          enemy.telegraphType === 'pulse' ||
          enemy.telegraphTimer > 0;
        pair = pulsing
          ? (es.pylonPulse ?? hoverFrames[0])
          : hoverFrames[Math.floor(enemy.animTime * 7) % hoverFrames.length];
        break;
      }

      case 'spore_kamikaze': {
        const walkFrames = es.sporeWalk?.length
          ? es.sporeWalk
          : es.acidBomberWalk?.length
            ? es.acidBomberWalk
            : es.stalkerWalk;
        const launched = Boolean(enemy.launchedBomb) || enemy.state === 'launched';
        const swelling =
          enemy.state === 'swell' ||
          enemy.state === 'explode' ||
          enemy.state === 'telegraph' ||
          enemy.telegraphType === 'explode' ||
          enemy.telegraphTimer > 0;
        pair = launched
          ? (es.sporeLaunched ?? es.sporeSwell ?? walkFrames[0])
          : swelling
            ? (es.sporeSwell ?? walkFrames[0])
            : walkFrames[Math.floor(enemy.animTime * 10) % walkFrames.length];
        break;
      }

      case 'flame_purifier': {
        const walkFrames = es.purifierWalk?.length ? es.purifierWalk : es.riotMarch;
        const flameFrames = es.purifierFlame?.length ? es.purifierFlame : walkFrames;
        const flaming =
          enemy.state === 'flame' || enemy.state === 'attack' || enemy.state === 'spray';
        const telegraphing =
          enemy.state === 'telegraph' ||
          enemy.telegraphType === 'flame' ||
          enemy.telegraphTimer > 0;
        pair = flaming
          ? flameFrames[Math.floor(enemy.animTime * 12) % flameFrames.length]
          : telegraphing
            ? (es.purifierTelegraph ?? walkFrames[0])
            : walkFrames[Math.floor(enemy.animTime * 5) % walkFrames.length];
        break;
      }

      case 'rail_turret': {
        const idleFrames = es.turretIdle?.length
          ? es.turretIdle
          : es.pylonHover?.length
            ? es.pylonHover
            : es.droneHover;
        const firing = enemy.state === 'fire' || enemy.state === 'attack';
        const charging =
          enemy.state === 'charge' ||
          enemy.state === 'telegraph' ||
          enemy.telegraphTimer > 0;
        pair = firing
          ? (es.turretFire ?? idleFrames[0])
          : charging
            ? (es.turretCharge ?? idleFrames[0])
            : idleFrames[Math.floor(enemy.animTime * 6) % idleFrames.length];
        break;
      }

      case 'cyber_ronin': {
        const idleFrames = es.roninIdle?.length
          ? es.roninIdle
          : es.assassinIdle?.length
            ? es.assassinIdle
            : es.stalkerWalk;
        const stunned =
          enemy.state === 'stunned' ||
          (enemy.poiseBrokenTimer ?? 0) > 0 ||
          enemy.shieldBrokenTimer > 0;
        const parrying =
          Boolean(enemy.parryStance) ||
          enemy.state === 'parry' ||
          enemy.state === 'guard' ||
          enemy.telegraphType === 'parry';
        const slashing =
          enemy.state === 'slash' ||
          enemy.state === 'attack' ||
          enemy.state === 'counter' ||
          enemy.state === 'dash_slash';
        pair = stunned
          ? (es.roninStunned ?? idleFrames[0])
          : slashing
            ? (es.roninSlash ?? idleFrames[0])
            : parrying
              ? (es.roninParry ?? idleFrames[0])
              : idleFrames[Math.floor(enemy.animTime * 8) % idleFrames.length];
        break;
      }

      case 'gravity_weaver': {
        centerVertically = true;
        const hoverFrames = es.weaverHover?.length ? es.weaverHover : es.droneHover;
        const casting =
          enemy.state === 'cast' ||
          enemy.state === 'attack' ||
          enemy.state === 'telegraph' ||
          enemy.telegraphType === 'gravity' ||
          enemy.telegraphTimer > 0;
        pair = casting
          ? (es.weaverCast ?? hoverFrames[0])
          : hoverFrames[Math.floor(enemy.animTime * 8) % hoverFrames.length];
        break;
      }

      case 'necrotech_medibot': {
        centerVertically = true;
        const hoverFrames = es.medibotHover?.length
          ? es.medibotHover
          : es.pylonHover?.length
            ? es.pylonHover
            : es.droneHover;
        const healing =
          enemy.state === 'heal' ||
          enemy.state === 'casting' ||
          Boolean(enemy.healTetherTarget) ||
          enemy.telegraphType === 'heal';
        pair = healing
          ? (es.medibotHeal ?? hoverFrames[0])
          : hoverFrames[Math.floor(enemy.animTime * 8) % hoverFrames.length];
        break;
      }

      case 'boss_v09': {
        const isP2 = enemy.bossPhase === 2;
        const telegraphing =
          enemy.telegraphTimer > 0 ||
          enemy.state === 'telegraph' ||
          enemy.state === 'slash_telegraph' ||
          enemy.state === 'leap_telegraph' ||
          enemy.state === 'fan_telegraph' ||
          enemy.state === 'laser_telegraph' ||
          enemy.state === 'charge_telegraph' ||
          enemy.state === 'phase_transition';
        const attacking =
          enemy.state === 'slash_swing' ||
          enemy.state === 'leap_air' ||
          enemy.state === 'laser_active' ||
          enemy.state === 'charge_dash' ||
          enemy.state === 'attack' ||
          enemy.state === 'charge' ||
          enemy.state === 'slam' ||
          enemy.state === 'laser';
        if (isP2) {
          pair = telegraphing
            ? es.bossP2Telegraph
            : attacking
              ? es.bossP2Attack
              : es.bossP2Idle[Math.floor(enemy.animTime * 6) % es.bossP2Idle.length];
        } else {
          pair = telegraphing
            ? es.bossP1Telegraph
            : attacking
              ? es.bossP1Attack
              : es.bossP1Idle[Math.floor(enemy.animTime * 4) % es.bossP1Idle.length];
        }
        break;
      }

      case 'boss_chimera': {
        const isP2 = enemy.bossPhase === 2;
        const p1Idle = es.chimeraP1Idle?.length ? es.chimeraP1Idle : es.bossP1Idle;
        const p2Idle = es.chimeraP2Idle?.length ? es.chimeraP2Idle : es.bossP2Idle;
        const telegraphing =
          enemy.telegraphTimer > 0 ||
          enemy.state.includes('telegraph') ||
          enemy.state === 'phase_transition' ||
          enemy.state === 'windup';
        const attacking =
          enemy.state.includes('attack') ||
          enemy.state.includes('claw') ||
          enemy.state.includes('lob') ||
          enemy.state.includes('slam') ||
          enemy.state.includes('geyser') ||
          enemy.state.includes('summon') ||
          enemy.state === 'charge';
        if (isP2) {
          pair = telegraphing
            ? (es.chimeraP2Telegraph ?? es.bossP2Telegraph)
            : attacking
              ? (es.chimeraP2Attack ?? es.bossP2Attack)
              : p2Idle[Math.floor(enemy.animTime * 6) % p2Idle.length];
        } else {
          pair = telegraphing
            ? (es.chimeraP1Telegraph ?? es.bossP1Telegraph)
            : attacking
              ? (es.chimeraP1Attack ?? es.bossP1Attack)
              : p1Idle[Math.floor(enemy.animTime * 5) % p1Idle.length];
        }
        break;
      }

      case 'boss_seraph': {
        const isP2 = enemy.bossPhase === 2;
        const p1Idle = es.seraphP1Idle?.length ? es.seraphP1Idle : es.bossP1Idle;
        const p2Idle = es.seraphP2Idle?.length ? es.seraphP2Idle : es.bossP2Idle;
        const parrying =
          Boolean(enemy.parryStance) ||
          enemy.state === 'parry' ||
          enemy.telegraphType === 'parry';
        const telegraphing =
          enemy.telegraphTimer > 0 ||
          enemy.state.includes('telegraph') ||
          enemy.state === 'phase_transition' ||
          enemy.state === 'judgment_prep';
        const attacking =
          enemy.state.includes('attack') ||
          enemy.state.includes('slash') ||
          enemy.state.includes('blink') ||
          enemy.state.includes('crescent') ||
          enemy.state.includes('meteor') ||
          enemy.state.includes('judgment') ||
          enemy.state === 'laser_active';
        if (parrying && es.seraphP1Parry) {
          pair = es.seraphP1Parry;
        } else if (isP2) {
          pair = telegraphing
            ? (es.seraphP2Telegraph ?? es.bossP2Telegraph)
            : attacking
              ? (es.seraphP2Attack ?? es.bossP2Attack)
              : p2Idle[Math.floor(enemy.animTime * 7) % p2Idle.length];
        } else {
          pair = telegraphing
            ? (es.seraphP1Telegraph ?? es.bossP1Telegraph)
            : attacking
              ? (es.seraphP1Attack ?? es.bossP1Attack)
              : p1Idle[Math.floor(enemy.animTime * 5) % p1Idle.length];
        }
        break;
      }
    }

    const sprite = enemy.hitFlashTimer > 0 ? pair.flash : pair.normal;
    const hasPoiseWakeup = (enemy.poiseWakeupTimer ?? 0) > 0;
    const staggerGlitchPulse = isBossStaggered && Math.sin(time * 58) > 0.62;
    const volatileFlash = (enemy.volatileProgress ?? 0) > 0 && Math.floor(time * 24) % 2 === 0;
    const sporeFlash =
      enemy.type === 'spore_kamikaze' &&
      (Boolean(enemy.launchedBomb) ||
        (enemy.sporeLockTimer ?? 0) > 0 ||
        enemy.state === 'swell' ||
        enemy.telegraphTimer > 0) &&
      Math.floor(time * ((enemy.sporeLockTimer ?? 0) > 0 ? 34 : 22)) % 2 === 0;
    const showOutline =
      (enemy.hitOutlineTimer ?? 0) > 0 || staggerGlitchPulse || volatileFlash || sporeFlash;

    // v7.0 Phase Assassin / Seraph Blink Ambush ghost silhouette beacon + spatial rift line
    if (
      enemy.blinkTargetX !== undefined &&
      enemy.blinkTargetY !== undefined &&
      (enemy.state === 'blink_out' ||
        enemy.state === 'blink' ||
        enemy.state === 'teleport' ||
        enemy.telegraphKind === 'blink_ambush' ||
        enemy.telegraphType === 'blink_ambush' ||
        enemy.telegraphType === 'teleport' ||
        (enemy.phaseAlpha !== undefined && enemy.phaseAlpha < 0.85))
    ) {
      this.telegraphs.renderBlinkAmbushBeacon(
        ctx,
        enemy,
        pair,
        centerX,
        centerY + hoverOffset,
        centerVertically,
        time,
      );
    }

    // Kneeling stagger posture & crisp micro-glitch offset for overloaded Act Bosses
    const staggerDropY = isBossStaggered ? 4 : 0;
    const staggerGlitchX =
      isBossStaggered && Math.sin(time * 88) > 0.72
        ? (Math.floor(time * 60) % 2 === 0 ? 1 : -1) * 2
        : 0;
    const renderScaleX = isBossStaggered ? scaleX * 1.07 : scaleX;
    const renderScaleY = isBossStaggered ? scaleY * 0.89 : scaleY;

    // v4.0 Phase Assassin / Seraph glitch alpha override
    const phaseAlpha =
      enemy.phaseAlpha !== undefined ? Math.max(0.08, Math.min(1, enemy.phaseAlpha)) : 1;

    ctx.save();
    if (phaseAlpha < 1) {
      ctx.globalAlpha = phaseAlpha;
    }
    if (centerVertically) {
      ctx.translate(centerX, centerY + hoverOffset);
      ctx.scale(enemy.facing * renderScaleX, renderScaleY);
      const dx = -Math.floor(sprite.width * 0.5);
      const dy = -Math.floor(sprite.height * 0.5);
      ctx.drawImage(sprite, dx, dy);
      if (hasPoiseWakeup && enemy.hitFlashTimer <= 0) {
        const wakeRem = enemy.poiseWakeupTimer ?? 0;
        const wakeFlicker = wakeRem < 0.25 && Math.floor(time * 28) % 2 === 0 ? 0.45 : 1;
        ctx.save();
        ctx.globalAlpha = (0.78 + 0.22 * Math.sin(time * 18)) * wakeFlicker * phaseAlpha;
        ctx.drawImage(this.tintCache.getAmberOutline(pair.outline), dx - 1, dy - 1);
        ctx.restore();
      }
      if (showOutline) {
        ctx.drawImage(pair.outline, dx - 1, dy - 1);
      }
    } else {
      ctx.translate(centerX + staggerGlitchX, bottomY + hoverOffset + staggerDropY);
      if (isBossStaggered) {
        ctx.rotate(enemy.facing * 0.1);
      } else if (enemy.launchedBomb) {
        ctx.translate(0, -Math.floor(sprite.height * 0.5));
        ctx.rotate(time * 18 * (enemy.vx >= 0 ? 1 : -1));
        ctx.translate(0, Math.floor(sprite.height * 0.5));
      }
      ctx.scale(enemy.facing * renderScaleX, renderScaleY);
      const dx = -Math.floor(sprite.width * 0.5);
      const dy = -sprite.height;
      ctx.drawImage(sprite, dx, dy);
      if (hasPoiseWakeup && enemy.hitFlashTimer <= 0) {
        const wakeRem = enemy.poiseWakeupTimer ?? 0;
        const wakeFlicker = wakeRem < 0.25 && Math.floor(time * 28) % 2 === 0 ? 0.45 : 1;
        ctx.save();
        ctx.globalAlpha = (0.78 + 0.22 * Math.sin(time * 18)) * wakeFlicker * phaseAlpha;
        ctx.drawImage(this.tintCache.getAmberOutline(pair.outline), dx - 1, dy - 1);
        ctx.restore();
      }
      if (showOutline) {
        ctx.drawImage(pair.outline, dx - 1, dy - 1);
      }
    }
    ctx.restore();

    // Phase Assassin / Seraph glitch scan slices when phasing/blinking
    if (phaseAlpha < 0.95) {
      ctx.save();
      for (let g = 0; g < 3; g++) {
        const gy = Math.round(enemy.y + 4 + ((Math.floor(time * 40) * 7 + g * 9) % Math.max(8, enemy.h - 6)));
        const gw = 10 + ((g * 5 + Math.floor(time * 28)) % 12);
        const gx = Math.round(centerX - gw * 0.5 + Math.sin(time * 70 + g * 2.4) * 6);
        ctx.fillStyle =
          enemy.type === 'boss_seraph'
            ? g % 2 === 0
              ? PALETTE.SPIRE_GOLD
              : PALETTE.SPIRE_CRIMSON
            : g % 2 === 0
              ? PALETTE.NEON_MAGENTA
              : '#C84BFF';
        ctx.globalAlpha = 0.65;
        ctx.fillRect(gx, gy, gw, 1);
      }
      ctx.restore();
    }

    // Spore Kamikaze live launched flying bomb fiery-acid exhaust trail
    if (enemy.type === 'spore_kamikaze' && enemy.launchedBomb) {
      ctx.save();
      const speed = Math.hypot(enemy.vx, enemy.vy);
      const ux = speed > 1 ? enemy.vx / speed : enemy.facing;
      const uy = speed > 1 ? enemy.vy / speed : 0;
      for (let i = 1; i <= 4; i++) {
        const tx = Math.round(centerX - ux * i * 6);
        const ty = Math.round(centerY - uy * i * 6);
        ctx.fillStyle = i % 2 === 0 ? PALETTE.ACID_GREEN : PALETTE.NEON_AMBER;
        ctx.globalAlpha = 0.85 - i * 0.16;
        ctx.fillRect(tx - 3 + Math.floor(i * 0.5), ty - 3 + Math.floor(i * 0.5), 6 - i, 6 - i);
      }
      ctx.restore();
    }

    // Voltaic Roller active roll speed sparks
    if (enemy.type === 'voltaic_roller' && (enemy.state === 'roll' || enemy.state === 'attack')) {
      ctx.save();
      const trailDir = enemy.vx !== 0 ? (enemy.vx > 0 ? -1 : 1) : -enemy.facing;
      for (let i = 0; i < 3; i++) {
        const sx = Math.round(centerX + trailDir * (10 + ((Math.floor(time * 80) + i * 7) % 12)));
        const sy = Math.round(bottomY - 3 - ((i * 5 + Math.floor(time * 36)) % 10));
        ctx.fillStyle = i % 2 === 0 ? PALETTE.NEON_CYAN : PALETTE.NEON_AMBER;
        ctx.globalAlpha = 0.85;
        ctx.fillRect(sx, sy, 3, 2);
      }
      ctx.restore();
    }

    // v3.0 / v5.0 Boss overload stagger kneeling arcs & glitch flicker readout
    if (isBossStaggered) {
      renderBossStaggerOverload(ctx, enemy, centerX, centerY + 3, bottomY, time);
    }

    // v5.0 / v7.0 Cyber Ronin / Seraph-Prime frontal parry crescent shimmer & cross-glint blade flash
    if (enemy.parryStance) {
      renderParryStance(ctx, enemy, centerX, centerY + hoverOffset, time);
    }

    // v7.0 Cyber Ronin / Seraph-Prime 280ms counter_windup white-gold counter-charge flash arc
    const resolvedTelegraphKind = enemy.telegraphKind ?? enemy.telegraphType;
    if (
      (enemy.counterWindupTimer ?? 0) > 0 ||
      enemy.state === 'counter_windup' ||
      resolvedTelegraphKind === 'counter_windup'
    ) {
      renderCounterWindupFlash(ctx, enemy, centerX, centerY + hoverOffset, time);
    }

    // v5.0 Seraph-Prime floating diamond laser prism emitters
    if (enemy.prismNodes && enemy.prismNodes.length > 0) {
      renderPrismNodes(ctx, enemy.prismNodes, time);
    }

    // Riot Enforcer front glowing energy riot shield (with vivid block flash pulse)
    if (enemy.type === 'riot_enforcer') {
      if (enemy.shieldActive) {
        renderRiotShield(ctx, enemy, time, jitterX, jitterY);
      } else if (enemy.shieldBrokenTimer > 0) {
        // Stunned electric flicker sparks
        ctx.save();
        for (let i = 0; i < 3; i++) {
          const sx = Math.round(centerX + Math.sin(time * 18 + i * 2.1) * 12);
          const sy = Math.round(enemy.y + 6 + ((i * 7 + Math.floor(time * 24)) % 18));
          ctx.fillStyle = i % 2 === 0 ? PALETTE.NEON_CYAN : PALETTE.NEON_AMBER;
          ctx.fillRect(sx, sy, 2, 2);
        }
        ctx.restore();
      }
    }

    // v4.0 Aegis Pylon translucent hexagonal cyan-gold energy barrier around shielded allies
    if (enemy.aegisShielded) {
      renderAegisHexShield(ctx, enemy, centerX, centerY + hoverOffset, time);
    }

    // v6.0 Anti-Pogo Overload crimson-amber crackling super-armor shield outline & sparks
    if ((enemy.antiAirOverloadTimer ?? 0) > 0) {
      renderAntiAirOverloadShield(ctx, enemy, centerX, centerY + hoverOffset, time);
    }

    // Acid-green DoT indicator
    if (enemy.acidTimer > 0) {
      renderAcidIndicator(ctx, enemy, time);
    }

    // Sniper / Rail Turret aim sight telegraph (intensified via telegraphProgress; crimson if unparryable)
    if (resolvedTelegraphKind === 'aim_line' && enemy.aimTarget) {
      this.telegraphs.renderSniperAimIndicator(ctx, enemy, centerX, centerY + hoverOffset, time);
    }

    // Telegraph alerts above head or side-mounted unparryable spiked diamond '!' (including v7.0 anti-air & v8.0 aim_line unparryable)
    if (
      enemy.telegraphTimer > 0 ||
      Boolean(enemy.telegraphUnparryable) ||
      enemy.state === 'anti_air_telegraph' ||
      (resolvedTelegraphKind &&
        resolvedTelegraphKind !== 'anti_air' &&
        resolvedTelegraphKind !== 'frost_charge' &&
        resolvedTelegraphKind !== 'counter_windup' &&
        resolvedTelegraphKind !== 'canopy_discharge')
    ) {
      this.telegraphs.renderEnemyTelegraph(ctx, enemy, centerX, centerY + hoverOffset, time);
    }

    // v4.0 Mini HP bar + 2px white poise bar + elite crown icon above non-boss enemies
    const hasPoiseBar = Boolean(enemy.showPoiseBar && enemy.maxPoise && enemy.maxPoise > 0);
    const isPoiseBroken = (enemy.poiseBrokenTimer ?? 0) > 0;
    if (
      !isBoss &&
      (enemy.hp < enemy.maxHp || Boolean(enemy.eliteAffix) || hasPoiseBar || isPoiseBroken)
    ) {
      renderEnemyMiniHpBar(ctx, enemy, baseCenterX, time);
    }

    // v4.0 Poise-broken stun star sparkles & crisp "破防!" alert
    if (isPoiseBroken) {
      renderPoiseBrokenAlert(ctx, enemy, baseCenterX, time);
    }
  }
}
