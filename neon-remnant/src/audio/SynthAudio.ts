// ============================================================================
// NEON REMNANT v9.0 — Modular Acoustic Engine Facade & EventBus Router
// Preserves 100% external API compatibility with `Game.ts` & `AudioMixerController`.
// ============================================================================

import { BOSS_CHIMERA_CANISTER_CONFIG } from '../core/Config';
import type { EventBus } from '../core/EventBus';
import type {
  AudioMixerController,
  AudioMixerSettings,
  BiomeId,
  ComboRank,
  RoomType,
  SlashStyle,
  WeaponId,
} from '../types/game';
import { AudioMasteringGraph } from './AudioMasteringGraph';
import { CyberBgmSequencer, type AmbientMode } from './CyberBgmSequencer';
import { EnemyAndWorldSfx } from './EnemyAndWorldSfx';
import { OfflineImpactBaker } from './OfflineImpactBaker';
import { PlayerCombatSfx } from './PlayerCombatSfx';
import { SamplePlayer } from './SamplePlayer';
import { UiSfx } from './UiSfx';

export type { AmbientMode };

export class SynthAudio implements AudioMixerController {
  private readonly samples = new SamplePlayer();
  private readonly baker = new OfflineImpactBaker();
  private readonly graph = new AudioMasteringGraph();
  private readonly bgm = new CyberBgmSequencer(this.graph);
  private readonly playerSfx = new PlayerCombatSfx(this.graph, this.baker, this.samples);
  private readonly enemyWorldSfx = new EnemyAndWorldSfx(this.graph, this.baker, this.samples);
  private readonly uiSfx = new UiSfx(this.graph, this.samples);
  private unsubscribers: Array<() => void> = [];
  private prebakePromise: Promise<void> | null = null;

  constructor(bus: EventBus) {
    this.bindEvents(bus);
  }

  public unlock(): void {
    const freshlyCreated = this.graph.unlock();
    if (!freshlyCreated) return;
    const ctx = this.graph.getContext();
    if (!ctx) return;
    this.bgm.init();
    this.samples.preload(ctx);
    this.prebakePromise = this.baker.prebakeAll(
      ctx,
      (ir) => this.graph.installImpulseResponse(ir),
      () => this.graph.isDestroyed(),
    );
  }

  public createCaptureAudioStream(muteSpeakers = false): MediaStream | null {
    this.unlock();
    return this.graph.createCaptureAudioStream(muteSpeakers);
  }

  public async waitForAudioReady(timeoutMs = 6000): Promise<void> {
    this.unlock();
    const ctx = this.graph.getContext();
    if (ctx && ctx.state === 'suspended') {
      try { await ctx.resume(); } catch { /* ignore */ }
    }
    const readyWork = Promise.all([
      this.samples.waitUntilReady().catch(() => undefined),
      (this.prebakePromise ?? Promise.resolve()).catch(() => undefined),
    ]).then(() => undefined);
    const guard = new Promise<void>((resolve) => {
      setTimeout(resolve, Math.max(500, timeoutMs));
    });
    await Promise.race([readyWork, guard]);
  }

  public setBossPhase2(active: boolean): void {
    this.bgm.setBossPhase2(active);
  }

  public destroy(): void {
    for (let i = 0; i < this.unsubscribers.length; i++) this.unsubscribers[i]();
    this.unsubscribers.length = 0;
    this.playerSfx.destroy();
    this.bgm.destroy();
    this.samples.destroy();
    this.baker.clear();
    this.graph.destroy();
  }

  public getSettings(): AudioMixerSettings { return this.graph.getSettings(); }
  public setMasterVolume(value: number): void { this.graph.setMasterVolume(value); }
  public setSfxVolume(value: number): void { this.graph.setSfxVolume(value); }
  public setAmbientVolume(value: number): void { this.graph.setAmbientVolume(value); }
  public setMuted(muted: boolean): void { this.graph.setMuted(muted); }
  public isMuted(): boolean { return this.graph.isMuted(); }

  public setListenerCenter(worldX: number, worldY?: number): void { this.graph.setListenerCenter(worldX, worldY); }
  public setTimeScale(timeScale: number, inSlowMo: boolean): void { this.graph.setTimeScale(timeScale, inSlowMo); }
  public setAmbientMode(mode: AmbientMode): void { this.bgm.setMode(mode); }
  public setBiome(biome: BiomeId): void { this.bgm.setBiome(biome); }
  public setChargeProgress(active: boolean, ratio: number, weaponId: WeaponId): void {
    this.playerSfx.setChargeProgress(active, ratio, weaponId);
  }
  public setCombatIntensity(inActiveCombat: boolean, comboRank?: ComboRank): void {
    this.bgm.setCombatIntensity(inActiveCombat, comboRank);
  }
  public setPaused(paused: boolean): void { this.graph.setPaused(paused); }
  public suspend(): void { this.graph.suspend(); }
  public resume(): void { this.graph.resume(); }

  public playUnparryableAlert(worldX?: number): void { this.enemyWorldSfx.playUnparryableAlert(worldX); }
  public playFlaskUse(worldX?: number): void { this.playerSfx.playFlaskUse(worldX); }
  public playFlaskRefill(worldX?: number): void { this.playerSfx.playFlaskRefill(worldX); }
  public playFlaskFull(isFullHp = true, worldX?: number): void { this.playerSfx.playFlaskFull(isFullHp, worldX); }

  private roomTypeToAmbientMode(roomType: RoomType): AmbientMode {
    return roomType === 'hub' ? 'hub' : roomType === 'boss' ? 'boss' : 'combat';
  }

  private bindEvents(bus: EventBus): void {
    const p = this.playerSfx;
    const ew = this.enemyWorldSfx;
    const u = this.uiSfx;

    this.unsubscribers.push(
      bus.on('world:room_enter', (e) => {
        this.bgm.setBossPhase2(false);
        this.bgm.setComboRank('');
        if (e.biome) this.bgm.setBiome(e.biome);
        this.bgm.setMode(this.roomTypeToAmbientMode(e.roomType));
      }),
      bus.on('combat:slowmo', (e) => this.graph.onSlowMoEvent(e.scale, e.durationMs, e.recoverMs ?? 180)),
      bus.on('player:attack_windup', (e) => { if (e.weaponId === 'rail_hammer') p.playHammerChargeHum(e.durationMs, e.x); }),
      bus.on('player:charge_start', (e) => { p.playChargeStart(e.weaponId, e.x); p.setChargeProgress(true, 0.02, e.weaponId); }),
      bus.on('player:charge_full', (e) => p.playChargeFullLock(e.weaponId, e.x)),
      bus.on('player:charge_release', (e) => {
        p.stopChargeVoice(false);
        if (e.slashStyle === 'hammer_charge_quake' && !e.isAirSpinSlam) p.playChargeReleaseIgnition(e.x);
      }),
      bus.on('player:charge_cancel', (e) => {
        const was = p.isChargeVoiceActive();
        p.stopChargeVoice(false);
        if (was) p.playChargeCancel(e.weaponId, e.x);
      }),
      bus.on('player:morph_attack', (e) => { p.stopChargeVoice(false); p.playMorphTransform(e.toWeapon, e.x); }),
      bus.on('player:draw_slash', (e) => p.playDrawSlash(e.x)),
      bus.on('player:attack', (e) => {
        if (e.isChargeRelease) {
          p.stopChargeVoice(false);
          if (e.isPhantomEcho || e.is360Spin || e.slashStyle === 'hammer_air_spin' || e.slashStyle === 'hammer_air_slam') return;
          const style: SlashStyle = e.slashStyle ?? (e.weaponId === 'rail_hammer' ? 'hammer_charge_quake' : 'blade_charge_cleave');
          p.playChargeRelease(e.weaponId, style, e.chargeRatio ?? 1, (e.chargeRatio ?? 1) >= 0.99, e.x, e.chargeLevel);
          return;
        }
        if (e.isMorphAttack) {
          p.stopChargeVoice(false);
          p.playMorphStrike(e.weaponId, e.slashStyle ?? (e.weaponId === 'rail_hammer' ? 'hammer_morph_slam' : 'blade_morph_slash'), e.x);
          return;
        }
        if (e.weaponId === 'neon_blade') {
          if (e.isDrawSlash) p.playDrawSlash(e.scabbardX ?? e.x);
          p.playNeonBlade(e.comboStep, e.slashStyle, Boolean(e.isAltSwing), e.x, e.chargeLevel);
        } else {
          p.playRailHammerSlam(e.slashStyle, e.x, e.chargeLevel);
        }
      }),

      bus.on('player:footstep', (e) => p.playFootstep(e.weaponId, e.speedRatio, e.x)),
      bus.on('player:wall_slide', (e) => p.playWallSlideScrape(e.x)),
      bus.on('player:dash', (e) => p.playPhaseDash(e.dirX ?? e.facing, e.dirY ?? 0, e.leavesArc, e.x)),
      bus.on('player:jump', (e) => p.playJump(e.isDoubleJump, e.isWallJump, e.x)),
      bus.on('player:land', (e) => {
        if (e.isDownDashSlam) p.playDownDashSlam(e.impactSpeed, e.x);
        else if (e.impactSpeed > 150) p.playLand(e.impactSpeed, e.x);
      }),
      bus.on('player:pogo_bounce', (e) => p.playPogoBounce(e.source === 'bullet', e.x)),
      bus.on('player:dash_slash_bounce', (e) => p.playPogoBounce(e.source === 'bullet', e.x)),
      bus.on('player:sheathe_start', (e) => p.playSheatheStart(e.x)),
      bus.on('player:sheathe_glint', (e) => p.playSheatheClick(e.x)),
      bus.on('player:weapon_swap', (e) => p.playWeaponSwap(e.weaponId, e.x)),
      bus.on('player:chiburi', (e) => p.playChiburiFlick(e.x)),
      bus.on('player:charge_cooldown_ready', (e) => p.playChargeCooldownReady(e.weaponId, e.x)),
      bus.on('player:charge_echo', (e) => p.playChargeEchoResonance(e.chargeLevel, e.x)),
      bus.on('player:hammer_air_spin', (e) => p.playHammerAirSpin(e.durationSec, e.x)),
      bus.on('player:hammer_air_slam', (e) => p.playHammerAirMeteorSlam(e.chargeLevel, e.x)),
      bus.on('player:charge_evolution', (e) => p.playChargeEvolution(e.newLevel, e.x)),
      bus.on('player:phase_barrier_proc', (e) => p.playPhaseBarrierProc(e.x)),
      bus.on('player:deflect_capacitor_depleted', (e) => p.playDeflectCapacitorDepleted(e.x)),
      bus.on('player:deflect_capacitor_recharged', (e) => p.playDeflectCapacitorRecharged(e.cells, e.full, e.x)),
      bus.on('player:flask_use', (e) => p.playFlaskUse(e.x)),
      bus.on('player:flask_refill', (e) => { if (e.added > 0) p.playFlaskRefill(e.x); }),
      bus.on('player:flask_empty', (e) => p.playFlaskFull(e.reason === 'full_hp', e.x)),
      bus.on('player:heal', (e) => p.playHealChime(e.x)),
      bus.on('player:hurt', (e) => { p.stopChargeVoice(false); p.playPlayerHurt(e.x); }),
      bus.on('player:die', (e) => { p.stopChargeVoice(false); p.playPlayerDie(e.x); }),

      bus.on('combat:bullet_deflected', (e) => p.playBulletDeflect(e.x)),
      bus.on('combat:parry_clang', (e) => p.playParryClang(e.broken, e.x)),
      bus.on('combat:parry_burst', (e) => p.playParryBurst(e.count, e.x)),
      bus.on('enemy:hit', (e) => {
        if (e.isDot) { p.playAcidDotSizzle(e.x); return; }
        const hitX = e.impactX ?? e.x;
        if (e.shieldBroken) p.playShieldShatter(hitX);
        else if (e.blocked) p.playShieldDeflect(hitX);
        else {
          p.playEnemyHit({
            worldX: hitX,
            isCrit: e.isCrit,
            isBackstab: e.isBackstab,
            isFinisher: Boolean(e.isFinisher),
            isHeavy: Boolean(e.isHeavy) || e.weaponId === 'rail_hammer',
            weaponId: e.weaponId,
            comboStep: e.comboStep ?? 0,
            isChargeAttack: Boolean(e.isChargeAttack),
            isMorphAttack: Boolean(e.isMorphAttack),
            isStaggerBreak: Boolean(e.isStaggerBreak),
          });
        }
      }),
      bus.on('enemy:kill', (e) => {
        ew.playEnemyKill(e.isBoss, Boolean(e.eliteAffix), e.x);
        if (e.isBoss) { this.bgm.setBossPhase2(false); this.bgm.setMode('hub'); }
      }),

      bus.on('enemy:telegraph', (e) => ew.playTelegraph(e.kind, e.x)),
      bus.on('enemy:attack_sfx', (e) => ew.playEnemyAttackSfx(e.kind, e.x)),
      bus.on('enemy:poise_break', (e) => ew.playPoiseBreak(e.x)),
      bus.on('enemy:poise_wakeup', (e) => ew.playPoiseWakeup(e.x)),
      bus.on('enemy:frost_charge', (e) => ew.playFrostCharge(e.x, e.durationSec)),
      bus.on('enemy:gravity_well_collapse', (e) => ew.playGravityCollapse(e.x)),
      bus.on('enemy:counter_windup', (e) => ew.playCounterWindup(e.x)),
      bus.on('audio:laser_fire', (e) => ew.playLaserFire(e.isBoss, e.phase ?? 'active', e.x)),
      bus.on('boss:phase_change', (e) => { this.bgm.setBossPhase2(true); ew.playBossPhase2(e.x); }),
      bus.on('boss:stagger', (e) => ew.playBossStagger(e.source, e.x)),
      bus.on('boss:canopy_discharge', (e) => ew.playCanopyDischarge(e.phase, e.x, e.durationSec)),
      bus.on('boss:biocore_throw', (e) => ew.playBioCoreThrow(e.x)),
      bus.on('combat:shockwave', (e) => {
        if (e.color === BOSS_CHIMERA_CANISTER_CONFIG.BIOCORE_ACCENT || e.color === BOSS_CHIMERA_CANISTER_CONFIG.BIOCORE_COLOR) {
          ew.playUnparryableReject(e.x);
          return;
        }
        ew.playShockwave(e.x);
      }),
      bus.on('combat:tremor_pillar', (e) => ew.playTremorPillar(e.index, e.total, e.x)),
      bus.on('vfx:dimensional_cut', (e) => ew.playDimensionalCut(e.count ?? 3, e.x)),
      bus.on('combat:chain_lightning', (e) => ew.playChainLightning((e.from.x + e.to.x) * 0.5)),
      bus.on('combat:poise_nova', (e) => ew.playPoiseNova(e.x)),
      bus.on('combat:thunder_strike', (e) => ew.playThunderStrike(e.x)),
      bus.on('combat:spore_launch', (e) => ew.playSporeLaunch(e.x)),
      bus.on('combat:spore_explode', (e) => ew.playSporeExplode(e.friendlyFire, e.x)),
      bus.on('combat:orbital_pillar', (e) => ew.playOrbitalPillar(e.index, e.x)),
      bus.on('combat:combo_rank_up', (e) => { this.bgm.setComboRank(e.rank); ew.playComboRankUp(e.rank); }),
      bus.on('combat:combo_shatter', (e) => { this.bgm.setComboRank(e.newRank); ew.playComboShatter(e.prevRank); }),
      bus.on('combat:synergy_unlocked', () => ew.playSynergyUnlocked()),

      bus.on('world:wall_broken', (e) => ew.playWallBreak(e.x)),
      bus.on('world:laser_pass', (e) => ew.playLaserPass(e.x)),
      bus.on('world:lockdown_start', () => { this.bgm.setCombatIntensity(true); ew.playLockdownStart(); }),
      bus.on('world:lockdown_clear', () => { this.bgm.setCombatIntensity(false); ew.playLockdownClear(); }),
      bus.on('world:wave_spawn', () => ew.playWaveSpawn()),
      bus.on('world:jump_pad', (e) => ew.playJumpPad(e.x)),
      bus.on('world:crumble_break', (e) => ew.playCrumbleBreak(e.x)),
      bus.on('world:crumble_reform', (e) => ew.playCrumbleReform(e.x)),
      bus.on('world:stage_transition', (e) => { this.bgm.setBiome(e.biome); ew.playStageTransition(e.biome); }),
      bus.on('world:trial_start', () => { this.bgm.setCombatIntensity(true); ew.playTrialStart(); }),
      bus.on('world:trial_complete', (e) => ew.playTrialComplete(e.success)),
      bus.on('world:chest_spawn', (e) => ew.playChestSpawn(e.tier, e.x, Boolean(e.flawless))),
      bus.on('world:chest_open', (e) => ew.playChestOpen(e.tier, e.x)),
      bus.on('world:room_flawless', (e) => ew.playRoomFlawless(e.x)),
      bus.on('pickup:shards', (e) => ew.playShardPickup(e.x)),
      bus.on('pickup:relic', () => ew.playRelicArpeggio()),
      bus.on('player:ability_unlock', (e) => ew.playAbilityUnlockArpeggio(e.x)),

      bus.on('audio:ui_click', (e) => u.playUiClick(e.pitch ?? 1)),
      bus.on('audio:ui_nav', (e) => u.playUiNav(e.index, e.pitch)),
      bus.on('audio:ui_confirm', (e) => u.playUiConfirm(e.kind ?? 'default')),
      bus.on('shop:reroll', () => u.playShopReroll()),
    );
  }
}
