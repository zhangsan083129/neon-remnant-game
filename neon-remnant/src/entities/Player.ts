import {
  ACTION_COMBO,
  CHARGE_RESET_COOLDOWN,
  COMBAT,
  JUICE,
  PHASE_BARRIER_CONFIG,
  PHYSICS,
} from '../core/Config';
import type { EventBus } from '../core/EventBus';
import type {
  AABB,
  AbilityId,
  AttackHitbox,
  ChargeEvolutionLevel,
  ComputedBuildModifiers,
  Direction,
  PlayerSnapshot,
  ProjectileEntity,
  RoomInstance,
  Vec2,
  WeaponId,
} from '../types/game';
import {
  ATTACK_BUFFER_SEC,
  CHARGE_COOLDOWN_READY_FLASH_SEC,
  clamp,
  type PlayerUpdateContext,
} from './player/PlayerAttackDefs';
import {
  PlayerState,
  cancelAttack,
  cancelCharge,
  getAttackPhaseProgress,
  getPlayerBounds,
  getPlayerCenter,
  hasPlayerAbility,
  isHammerRecoveryLocked,
  isHammerSwapLocked,
  isPlayerPhasing,
  isSuperArmorActive,
  moveWithPhysics,
  resetPlayerPositionFields,
  resetPlayerRunFields,
} from './player/PlayerState';
import {
  cancelSheathe,
  clearVisorTrail,
  resetScarfAtCurrentPose,
  setAnimState,
  updateAfterimages,
  updateAnimationState,
  updateDeadPlayerState,
  updateDynamicTilt,
  updateScarf,
  updateSheathe,
  updateVisorTrail,
} from './player/PlayerAnimAndJuice';
import {
  addShield,
  drainHpNonLethal,
  getActionComboDamageMult,
  heal,
  refillFlask,
  registerMeleeHit,
  resetFlasks,
  resetRoomCombatState,
  setCombatState,
  takeDamage,
  tryDeflectWithActiveSwing,
  tryTriggerPhaseBarrier,
  updateActionCombo,
  updateDeflectCapacitor,
  updateFlaskAndPhaseBarrierTimers,
  useFlask,
} from './player/PlayerComboAndResources';
import {
  startPhaseDash,
  triggerOneWayDropThrough,
  updateNormalMovement,
  updatePhaseDash,
} from './player/PlayerMovementSystem';
import {
  triggerDashSlashBounce,
  triggerPogoBounce,
  updateCombat,
  updatePendingChargeEchoes,
} from './player/PlayerCombatAndCharge';

export type { PlayerUpdateContext };

export class Player {
  private readonly s: PlayerState;

  constructor(bus: EventBus) {
    this.s = new PlayerState(bus);
    resetScarfAtCurrentPose(this.s);
  }

  public get flaskCharges(): number {
    return this.s._flaskCharges;
  }

  public get flaskMaxCharges(): number {
    return this.s._flaskMaxCharges;
  }

  public getFlaskVfxTimer(): number {
    return this.s.flaskVfxTimer;
  }

  public update(ctx: PlayerUpdateContext): void {
    const { input, room, modifiers, weaponDefs, dt, activeWeaponMods } = ctx;
    if (dt <= 0) return;

    this.s.animTime += dt;
    this.s.dashJustStarted = false;
    this.s.doubleJumpJustStarted = false;
    this.s.downDashSlammedThisTick = false;
    this.s.cachedPogoResetsDash = Boolean(modifiers.pogoResetsDash);
    this.s.cachedPogoDamageBonus = modifiers.pogoDamageBonus ?? 0;
    this.s.activeWeaponModsRef = activeWeaponMods;
    this.s.healEfficiencyMult = Math.max(0.5, modifiers.healEfficiencyMult ?? 1);
    this.s.currentHammerDR = Math.max(0, Math.min(0.45, modifiers.hammerDamageReduction ?? 0));
    this.s.hasHammerAegisMod = Boolean(activeWeaponMods?.has('hammer_aegis_charge'));
    if (modifiers.chargeLevel) {
      this.s._chargeLevel =
        modifiers.chargeLevel >= 3 ? 3 : modifiers.chargeLevel === 2 ? 2 : 1;
    }

    if (this.s.dead) {
      updateDeadPlayerState(this.s, dt);
      return;
    }

    // Update timers
    this.s.dashCooldownMax =
      (PHYSICS.DASH_COOLDOWN_MS / 1000) * Math.max(0.4, modifiers.dashCooldownMult);
    if (this.s.dashCooldown > 0) this.s.dashCooldown = Math.max(0, this.s.dashCooldown - dt);
    updateFlaskAndPhaseBarrierTimers(this.s, dt);
    if (this.s.invulnTimer > 0) this.s.invulnTimer = Math.max(0, this.s.invulnTimer - dt);
    if (this.s.hitFlashTimer > 0) this.s.hitFlashTimer = Math.max(0, this.s.hitFlashTimer - dt);
    if (this.s.hurtLockTimer > 0) this.s.hurtLockTimer = Math.max(0, this.s.hurtLockTimer - dt);
    if (this.s.jumpPadCooldown > 0) {
      this.s.jumpPadCooldown = Math.max(0, this.s.jumpPadCooldown - dt);
    }
    if (this.s.slowTimer > 0) {
      this.s.slowTimer = Math.max(0, this.s.slowTimer - dt);
    }
    if (this.s.dropThroughTimer > 0) {
      this.s.dropThroughTimer = Math.max(0, this.s.dropThroughTimer - dt);
    }
    if (this.s.wallJumpLockTimer > 0) {
      this.s.wallJumpLockTimer = Math.max(0, this.s.wallJumpLockTimer - dt);
    }
    if (this.s.doubleJumpAfterimageTimer > 0) {
      this.s.doubleJumpAfterimageTimer = Math.max(0, this.s.doubleJumpAfterimageTimer - dt);
    }
    if (this.s.doubleJumpFlipTimer > 0) {
      this.s.doubleJumpFlipTimer = Math.max(0, this.s.doubleJumpFlipTimer - dt);
    }
    if (!this.s.isDashing && this.s.postDashSlashWindow > 0) {
      this.s.postDashSlashWindow = Math.max(0, this.s.postDashSlashWindow - dt);
    }
    if (this.s.morphSwapWindow > 0) {
      this.s.morphSwapWindow = Math.max(0, this.s.morphSwapWindow - dt);
    }
    if (this.s.weaponSwapCooldown > 0) {
      this.s.weaponSwapCooldown = Math.max(0, this.s.weaponSwapCooldown - dt);
    }
    if (this.s.postDashCritCooldown > 0) {
      this.s.postDashCritCooldown = Math.max(0, this.s.postDashCritCooldown - dt);
    }
    if (this.s.pogoDashResetCooldown > 0) {
      this.s.pogoDashResetCooldown = Math.max(0, this.s.pogoDashResetCooldown - dt);
    }
    if (this.s.stopDustCooldown > 0) {
      this.s.stopDustCooldown = Math.max(0, this.s.stopDustCooldown - dt);
    }
    if (this.s.hammerCooldownTimer > 0) {
      this.s.hammerCooldownTimer = Math.max(0, this.s.hammerCooldownTimer - dt);
    }
    if (this.s.chargeCooldownTimer > 0) {
      this.s.chargeCooldownTimer = Math.max(0, this.s.chargeCooldownTimer - dt);
      if (this.s.chargeCooldownTimer === 0) {
        this.s.chargeCooldownReadyFlash = 1.0;
        const center = getPlayerCenter(this.s);
        this.s.bus.emit('player:charge_cooldown_ready', {
          x: center.x,
          y: center.y,
          weaponId: this.s.activeWeapon,
        });
      }
    }
    if (this.s.chargeCooldownReadyFlash > 0) {
      this.s.chargeCooldownReadyFlash = Math.max(
        0,
        this.s.chargeCooldownReadyFlash - dt / CHARGE_COOLDOWN_READY_FLASH_SEC,
      );
    }
    if (this.s.attackPhase === 'none' && this.s.comboResetTimer > 0) {
      this.s.comboResetTimer = Math.max(0, this.s.comboResetTimer - dt);
      if (this.s.comboResetTimer === 0) {
        this.s.comboStep = 0;
        this.s.nextComboStep = 0;
        this.s.consecutiveUpSlashes = 0;
      }
    }

    // v7.0 Action Combo hold/decay & 3-Cell Deflect Capacitor continuous recharge
    if (this.s.comboShatterTimer > 0) {
      this.s.comboShatterTimer = Math.max(0, this.s.comboShatterTimer - dt);
    }
    updateActionCombo(this.s, dt);
    updateDeflectCapacitor(this.s, dt);

    // v8.0 Nano-Flask zero-lock combat heal (usable anytime alive & not in hitstun; never interrupts movement or charge)
    if (input.useFlaskPressed) {
      useFlask(this.s);
    }

    // Weapon swap (v1.1: asymmetric cooldown — Hammer->Blade 1.2s, Blade->Hammer 2.5s;
    // morph window ONLY opens when swapping during attack active-late or recover!)
    if (input.swapWeaponPressed) {
      const canSwapInActive =
        this.s.attackPhase === 'active' &&
        !isHammerSwapLocked(this.s) &&
        getAttackPhaseProgress(this.s) >= 0.5;
      const canSwapInRecover =
        this.s.attackPhase === 'recover' && !isHammerSwapLocked(this.s);
      const canSwapNow =
        this.s.attackPhase === 'none' || canSwapInActive || canSwapInRecover;

      if (this.s.weaponSwapCooldown > 0) {
        this.s.bus.emit('audio:ui_click', { pitch: 0.68 });
      } else if (canSwapNow) {
        const prevWeapon = this.s.activeWeapon;
        const nextWeapon: WeaponId =
          prevWeapon === 'neon_blade' ? 'rail_hammer' : 'neon_blade';
        const grantMorphWindow = canSwapInActive || canSwapInRecover;
        // After swapping Hammer -> Blade, waiting to swap Blade -> Hammer takes 2.5s;
        // after swapping Blade -> Hammer, waiting to swap Hammer -> Blade stays 1.2s.
        const nextSwapCooldown =
          nextWeapon === 'neon_blade'
            ? COMBAT.WEAPON_SWAP_TO_HAMMER_COOLDOWN_SEC
            : COMBAT.WEAPON_SWAP_TO_BLADE_COOLDOWN_SEC;
        cancelCharge(this.s, true);
        this.s.morphFromWeapon = prevWeapon;
        this.s.morphSwapWindow = grantMorphWindow ? COMBAT.MORPH_SWAP_WINDOW_SEC : 0;
        this.s.weaponSwapCooldown = nextSwapCooldown;
        this.s.weaponSwapCooldownMax = nextSwapCooldown;
        this.s.activeWeapon = nextWeapon;
        this.s.comboStep = 0;
        this.s.nextComboStep = 0;
        this.s.comboResetTimer = 0;
        this.s.postDashSlashWindow = 0;
        cancelAttack(this.s);
        cancelSheathe(this.s, true);
        this.s.attackDir = this.s.facing === 1 ? 'right' : 'left';
        const center = getPlayerCenter(this.s);
        this.s.bus.emit('player:weapon_swap', {
          weaponId: this.s.activeWeapon,
          x: center.x,
          y: center.y,
          facing: this.s.facing,
        });
      }
    }

    // Input buffers
    if (input.attackPressed) {
      this.s.attackBufferTimer = ATTACK_BUFFER_SEC;
    } else if (this.s.attackBufferTimer > 0) {
      this.s.attackBufferTimer = Math.max(0, this.s.attackBufferTimer - dt);
    }

    // v4.0 / v8.0 One-way platform single-key Down drop-through (allowed freely during charging!)
    let droppedThroughThisTick = false;
    const canSingleKeyDrop =
      this.s.grounded &&
      this.s.onOneWay &&
      this.s.attackPhase === 'none' &&
      !this.s.isDashing &&
      this.s.hurtLockTimer <= 0;

    if (canSingleKeyDrop) {
      if (input.downAnalogDrop) {
        this.s.downHoldTimer += dt;
      } else {
        this.s.downHoldTimer = 0;
      }

      if (input.downPressed || this.s.downHoldTimer >= PHYSICS.DROP_HOLD_SEC) {
        triggerOneWayDropThrough(this.s);
        droppedThroughThisTick = true;
      }
    } else {
      this.s.downHoldTimer = 0;
    }

    // Legacy Down + Jump one-way drop-through compatibility & jump input buffer
    if (input.jumpPressed) {
      if (droppedThroughThisTick && input.down) {
        this.s.jumpBufferTimer = 0;
      } else if (
        input.down &&
        this.s.grounded &&
        this.s.onOneWay &&
        !this.s.isDashing &&
        !isHammerRecoveryLocked(this.s)
      ) {
        triggerOneWayDropThrough(this.s);
        droppedThroughThisTick = true;
      } else {
        this.s.jumpBufferTimer = PHYSICS.JUMP_BUFFER_MS / 1000;
      }
    } else if (this.s.jumpBufferTimer > 0) {
      this.s.jumpBufferTimer = Math.max(0, this.s.jumpBufferTimer - dt);
    }

    // Phase Dash — Katana ZERO Dash Cancel (blocked during Rail Hammer active & first 75% recovery lock)
    if (
      input.dashPressed &&
      hasPlayerAbility(this.s, 'phase_dash') &&
      this.s.dashCooldown <= 0 &&
      !this.s.isDashing &&
      this.s.hurtLockTimer <= 0 &&
      !isHammerRecoveryLocked(this.s)
    ) {
      this.s.consecutiveUpSlashes = 0;
      startPhaseDash(this.s, input, modifiers);
    }

    const wasGrounded = this.s.grounded;
    const prevVy = this.s.vy;

    if (this.s.isDashing) {
      updatePhaseDash(this.s, dt, room, modifiers);
    } else {
      updateNormalMovement(this.s, input, dt, room, modifiers, weaponDefs);
      if (
        this.s.attackPhase === 'none' &&
        (input.left || input.right) &&
        Math.abs(this.s.vx) > 65 &&
        !(input.up && (input.attackPressed || this.s.attackBufferTimer > 0))
      ) {
        this.s.consecutiveUpSlashes = 0;
      }
    }

    // Reset consecutive same-target pogo decay whenever the player touches ground
    if (this.s.grounded) {
      this.s.lastPogoTargetId = null;
      this.s.consecutiveSameTargetPogos = 0;
    }

    // Landing squash & event (scaled gracefully with landing impact speed; skipped if down-dash or hammer air slam handles it)
    const inHammerDiveLanding =
      this.s.currentChargeKind === 'hammer_air_spin_slam' && this.s.hammerAirStage === 'dive';
    if (
      !wasGrounded &&
      this.s.grounded &&
      prevVy > 70 &&
      !this.s.downDashSlammedThisTick &&
      !inHammerDiveLanding
    ) {
      const impactRatio = clamp((prevVy - 70) / (410 - 70), 0.3, 1);
      const landSx = 1 + (JUICE.LAND_SQUASH_X - 1) * impactRatio;
      const landSy = 1 + (JUICE.LAND_SQUASH_Y - 1) * impactRatio;
      this.s.squash.impulse(landSx, landSy);

      if (prevVy > 110) {
        this.s.bus.emit('player:land', {
          x: this.s.x + this.s.w * 0.5,
          y: this.s.y + this.s.h,
          impactSpeed: prevVy,
        });
      }
    }

    // Combat update (after movement so active hitbox aligns tightly with current position)
    updateCombat(this.s, input, dt, room, modifiers, weaponDefs);

    // v8.0 Delayed Lv.2/Lv.3 Blade Cleave phantom echo update
    updatePendingChargeEchoes(this.s, dt);

    // Post-combat katana auto-sheathe state machine
    updateSheathe(this.s, input, dt);

    // Update spring-damped squash/stretch & dynamic body tilt
    this.s.squash.update(dt);
    updateDynamicTilt(this.s, dt);

    // Update legacy animState + full v2.0 25-pose & frame cadence
    updateAnimationState(this.s, dt);

    // Sample glowing visor optic trail (using finalized pose, squash & tilt)
    updateVisorTrail(this.s, dt);

    // Sample sprite-pose silhouette afterimages (using finalized pose, squash & tilt)
    updateAfterimages(this.s, dt);

    // Step 7-node Verlet cyber-cyan scarf & periodic scarf-tail light dust
    updateScarf(this.s, dt, true);
  }

  public getActiveHitbox(): AttackHitbox | null {
    if (this.s.activeHitbox) return this.s.activeHitbox;
    if (this.s.echoHitbox) {
      this.s.echoHitboxServed = true;
      return this.s.echoHitbox;
    }
    return null;
  }

  public useFlask(): boolean {
    return useFlask(this.s);
  }

  public refillFlask(
    amount: number,
    source: 'boss' | 'supply' | 'heal_pod' | 'shop' | 'reset',
  ): number {
    return refillFlask(this.s, amount, source);
  }

  public resetFlasks(): void {
    resetFlasks(this.s);
  }

  public setChargeLevel(level: ChargeEvolutionLevel): void {
    this.s._chargeLevel = level >= 3 ? 3 : level === 2 ? 2 : 1;
  }

  public triggerDashSlashBounce(source: 'enemy' | 'bullet'): void {
    triggerDashSlashBounce(this.s, source);
  }

  public consumePendingProjectiles(): ProjectileEntity[] {
    if (this.s.pendingProjectiles.length === 0) return [];
    const out = this.s.pendingProjectiles;
    this.s.pendingProjectiles = [];
    return out;
  }

  public applySlow(durationSec: number): void {
    if (this.s.dead || durationSec <= 0) return;
    this.s.slowTimer = Math.max(this.s.slowTimer, durationSec);
  }

  public clearStatusEffects(): void {
    this.s.slowTimer = 0;
  }

  public getActionComboDamageMult(): number {
    return getActionComboDamageMult(this.s);
  }

  public registerMeleeHit(opts?: {
    isHeavy?: boolean;
    isDestructible?: boolean;
  }): void {
    registerMeleeHit(this.s, opts);
  }

  public tryDeflectWithActiveSwing(
    hitbox: AttackHitbox,
  ): 'deflected' | 'out_of_window' | 'no_capacitor' {
    return tryDeflectWithActiveSwing(this.s, hitbox);
  }

  public setHealEfficiency(mult: number): void {
    if (Number.isFinite(mult)) {
      this.s.healEfficiencyMult = Math.max(0.5, mult);
    }
  }

  public drainHpNonLethal(amount: number): number {
    return drainHpNonLethal(this.s, amount);
  }

  public takeDamage(
    amount: number,
    knockbackDir: Direction,
    ignoreInvuln = false,
    noKnockback = false,
  ): boolean {
    return takeDamage(this.s, amount, knockbackDir, ignoreInvuln, noKnockback);
  }

  public triggerPogoBounce(
    impactX: number,
    impactY: number,
    source: 'enemy' | 'bullet',
    targetEnemyId?: string,
  ): void {
    triggerPogoBounce(this.s, impactX, impactY, source, targetEnemyId);
  }

  public applyKnockback(vx: number, vy?: number): void {
    if (this.s.dead || this.s.isDashing) return;
    this.s.vx = vx;
    if (vy !== undefined) {
      this.s.vy = vy;
      if (vy < 0) {
        this.s.grounded = false;
      }
    }
  }

  public applyExternalPull(
    pullVx: number,
    pullVy: number,
    dt: number,
    room: RoomInstance,
  ): void {
    if (this.s.dead || this.s.isDashing || dt <= 0) return;
    if (pullVx === 0 && pullVy === 0) return;
    const prevY = this.s.y;
    const prevVx = this.s.vx;
    const prevVy = this.s.vy;
    this.s.vx = pullVx;
    this.s.vy = pullVy;
    moveWithPhysics(this.s, dt, room, {
      isPhasing: false,
      dropThrough: false,
    });
    this.s.vx = prevVx;
    this.s.vy = prevVy;
    if (this.s.y < prevY - 0.1) {
      this.s.grounded = false;
      this.s.onOneWay = false;
    }
  }

  public heal(amount: number): void {
    heal(this.s, amount);
  }

  public addShield(amount: number): void {
    addShield(this.s, amount);
  }

  public resetRoomCombatState(): void {
    resetRoomCombatState(this.s);
  }

  public setCombatState(inCombat: boolean): void {
    setCombatState(this.s, inCombat);
  }

  public tryTriggerPhaseBarrier(
    source: 'enemy' | 'hitbox' | 'projectile',
    build: ComputedBuildModifiers,
  ): boolean {
    return tryTriggerPhaseBarrier(this.s, source, build);
  }

  public unlockAbility(id: AbilityId): void {
    if (this.s.unlockedAbilities.has(id)) return;
    this.s.unlockedAbilities.add(id);
    if (id === 'thruster_jump') {
      this.s.airJumpsLeft = Math.max(this.s.airJumpsLeft, 1);
    }
    const center = getPlayerCenter(this.s);
    this.s.bus.emit('player:ability_unlock', {
      abilityId: id,
      x: center.x,
      y: center.y,
    });
  }

  public hasAbility(id: AbilityId): boolean {
    return hasPlayerAbility(this.s, id);
  }

  public setPosition(x: number, y: number): void {
    resetPlayerPositionFields(this.s, x, y);
    cancelSheathe(this.s, true);
    clearVisorTrail(this.s);
    this.s.squash.reset();
    this.s.tiltRad = 0;
    resetScarfAtCurrentPose(this.s);
  }

  public resetForRun(opts: {
    maxHp: number;
    maxShield: number;
    unlockedAbilities: AbilityId[];
    shards: number;
  }): void {
    resetPlayerRunFields(this.s, opts);
    resetFlasks(this.s);
    cancelSheathe(this.s, true);
    clearVisorTrail(this.s);
    this.s.pendingProjectiles = [];
    setAnimState(this.s, 'idle');
    this.s.pose = 'idle';
    this.s.poseFrame = 0;
    this.s.runCyclePhase = 0;
    this.s.afterimageTimer = 0;
    this.s.doubleJumpAfterimageTimer = 0;
    this.s.wallSlideSparkTimer = 0;
    this.s.runBladeSparkTimer = 0;
    this.s.stopDustCooldown = 0;
    this.s.wasBraking = false;
    this.s.squash.reset();
    this.s.tiltRad = 0;
    resetScarfAtCurrentPose(this.s);
  }

  public setStatsFromBuild(
    maxHp: number,
    maxShield: number,
    weaponLevel: Record<WeaponId, number>,
    relics: Array<{ id: string; stacks: number }>,
    healEfficiencyMult?: number,
  ): void {
    const roundedMaxHp = Math.max(1, Math.round(maxHp));
    if (roundedMaxHp > this.s.maxHp && !this.s.dead) {
      this.s.hp += roundedMaxHp - this.s.maxHp;
    }
    this.s.maxHp = roundedMaxHp;
    this.s.hp = Math.min(this.s.hp, this.s.maxHp);

    this.s.maxShield = Math.max(0, Math.round(maxShield));
    this.s.shield = Math.min(this.s.shield, this.s.maxShield);
    this.s.phaseBarrierTempShield = Math.min(this.s.phaseBarrierTempShield, this.s.shield);

    this.s.weaponLevel = {
      neon_blade: weaponLevel.neon_blade ?? 1,
      rail_hammer: weaponLevel.rail_hammer ?? 1,
    };
    this.s.relics = relics.map((r) => ({ id: r.id, stacks: r.stacks }));
    if (healEfficiencyMult !== undefined && Number.isFinite(healEfficiencyMult)) {
      this.s.healEfficiencyMult = Math.max(0.5, healEfficiencyMult);
    }
  }

  public getBounds(): AABB {
    return getPlayerBounds(this.s);
  }

  public getCenter(): Vec2 {
    return getPlayerCenter(this.s);
  }

  public getHpRatio(): number {
    return this.s.maxHp > 0 ? this.s.hp / this.s.maxHp : 0;
  }

  public isDead(): boolean {
    return this.s.dead;
  }

  public isPhasing(): boolean {
    return isPlayerPhasing(this.s);
  }

  public addShards(amount: number): void {
    if (amount <= 0) return;
    this.s.shards += Math.round(amount);
  }

  public setShards(amount: number): void {
    this.s.shards = Math.max(0, Math.round(amount));
  }

  public setCheatUndying(enabled: boolean, silent = false): void {
    this.s.cheatUndying = Boolean(enabled);
    this.s.cheatUndyingSilent = Boolean(enabled && silent);
  }

  public isCheatUndying(): boolean {
    return this.s.cheatUndying;
  }

  public spendShards(amount: number): boolean {
    const cost = Math.round(amount);
    if (cost < 0 || this.s.shards < cost) return false;
    this.s.shards -= cost;
    return true;
  }

  public addKill(): void {
    this.s.kills += 1;
  }

  public consumePostDashCrit(): boolean {
    if (!this.s.postDashCritReady) return false;
    this.s.postDashCritReady = false;
    this.s.postDashCritCooldown = COMBAT.POST_DASH_CRIT_ICD_SEC;
    return true;
  }

  public getSnapshot(): PlayerSnapshot {
    return {
      x: this.s.x,
      y: this.s.y,
      w: this.s.w,
      h: this.s.h,
      vx: this.s.vx,
      vy: this.s.vy,
      facing: this.s.facing,
      hp: this.s.hp,
      maxHp: this.s.maxHp,
      shield: this.s.shield,
      maxShield: this.s.maxShield,
      activeWeapon: this.s.activeWeapon,
      comboStep: this.s.comboStep,
      weaponLevel: { ...this.s.weaponLevel },
      unlockedAbilities: Array.from(this.s.unlockedAbilities),
      dashCooldown: this.s.dashCooldown,
      dashCooldownMax: this.s.dashCooldownMax,
      isDashing: this.s.isDashing,
      isInvulnerable: this.s.isDashing || this.s.invulnTimer > 0,
      invulnTimer: this.s.invulnTimer,
      grounded: this.s.grounded,
      wallSliding: this.s.wallSliding,
      wallDir: this.s.wallDir,
      airJumpsLeft: this.s.airJumpsLeft,
      animState: this.s.animState,
      animTime: this.s.animTime,
      hitFlashTimer: this.s.hitFlashTimer,
      postDashCritReady: this.s.postDashCritReady,
      shards: this.s.shards,
      kills: this.s.kills,
      relics: this.s.relics.map((r) => ({ ...r })),
      pose: this.s.pose,
      poseFrame: this.s.poseFrame,
      attackPhase: this.s.attackPhase,
      attackPhaseProgress: getAttackPhaseProgress(this.s),
      scaleX: this.s.squash.scaleX,
      scaleY: this.s.squash.scaleY,
      tiltRad: this.s.tiltRad,
      scarfNodes: this.s.scarf.getNodes(),
      isSheathing: this.s.isSheathing,
      sheatheProgress: this.s.isSheathing
        ? clamp(this.s.sheatheTimer / COMBAT.SHEATHE_DURATION_SEC, 0, 1)
        : 0,
      visorTrail: this.s.visorTrailView,
      katanaStance: this.s.katanaStance,
      attackDir: this.s.attackDir,
      sheatheTimer: this.s.sheatheDelayRemaining,
      hammerCooldown: this.s.hammerCooldownTimer,
      dashDirX: this.s.dashDirX,
      dashDirY: this.s.dashDirY,
      isCharging: this.s.isCharging,
      chargeRatio: this.s.isCharging ? this.s.chargeProgress : 0,
      chargeFull: this.s.isCharging && this.s.chargeFull,
      chargeWeapon: this.s.isCharging ? this.s.chargeWeapon : this.s.activeWeapon,
      isChargeReleasing: this.s.attackPhase !== 'none' && this.s.currentAttackIsCharge,
      isMorphAttacking: this.s.attackPhase !== 'none' && this.s.currentAttackIsMorph,
      morphWindowActive: this.s.morphSwapWindow > 0,
      weaponSwapCooldown: this.s.weaponSwapCooldown,
      weaponSwapCooldownMax: this.s.weaponSwapCooldownMax,
      chargeCooldown: this.s.chargeCooldownTimer,
      chargeCooldownMax: CHARGE_RESET_COOLDOWN,
      chargeCooldownReadyFlash: this.s.chargeCooldownReadyFlash,
      slowTimer: this.s.slowTimer,
      superArmorActive: isSuperArmorActive(this.s),
      phaseBarrierCooldown: this.s.phaseBarrierCooldown,
      phaseBarrierCooldownMax: PHASE_BARRIER_CONFIG.COOLDOWN_SEC,
      phaseBarrierProcsLeft: Math.max(
        0,
        PHASE_BARRIER_CONFIG.MAX_PROCS_PER_ROOM - this.s.phaseBarrierProcsThisRoom,
      ),
      phaseBarrierMaxProcs: PHASE_BARRIER_CONFIG.MAX_PROCS_PER_ROOM,
      tempShieldBonus: this.s.phaseBarrierTempShield,
      actionCombo: this.s.actionCombo,
      actionComboFloat: this.s.actionComboFloat,
      actionComboMax: ACTION_COMBO.MAX_STACKS,
      comboRank: this.s.lastComboRank,
      comboHoldTimer: this.s.comboHoldTimer,
      comboHoldMax: ACTION_COMBO.HOLD_DURATION_SEC,
      comboDamageMult: getActionComboDamageMult(this.s),
      consecutiveWhiffs: this.s.consecutiveWhiffs,
      deflectCapacitor: this.s.deflectCapacitor,
      deflectCapacitorMax: this.s.deflectCapacitorMax,
      inParryWindow: Boolean(this.s.activeHitbox?.inParryWindow),
      flaskCharges: this.s._flaskCharges,
      flaskMaxCharges: this.s._flaskMaxCharges,
      flaskCooldown: this.s.flaskCooldown,
      flaskCooldownMax: this.s.flaskCooldownMax,
      chargeLevel: this.s._chargeLevel,
      dashSlashAngle: this.s.dashSlashAngle,
      dashSlashDirX: this.s.dashSlashDirX,
      dashSlashDirY: this.s.dashSlashDirY,
      isHammerAirSpinning: this.s.hammerAirStage === 'spin',
      isHammerAirDiving: this.s.hammerAirStage === 'dive',
      isChiburiRecovering: this.s.isChiburiRecovering,
      cheatUndying: this.s.cheatUndying && !this.s.cheatUndyingSilent,
    };
  }
}
