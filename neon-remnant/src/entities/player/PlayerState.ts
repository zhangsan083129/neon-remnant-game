import {
  resolveEntityMovement,
  type PhysicsBody,
  type PhysicsMoveOptions,
  type PhysicsMoveResult,
} from '../../combat/Physics';
import {
  COMBAT,
  DEFAULT_UNLOCKED_ABILITIES,
  DEFLECT_CAPACITOR_MAX,
  FLASK_CONFIG,
  JUICE,
  PHYSICS,
} from '../../core/Config';
import type { EventBus } from '../../core/EventBus';
import type {
  AABB,
  AbilityId,
  AttackDirection,
  AttackHitbox,
  AttackPhase,
  ChargeEvolutionLevel,
  ComboRank,
  ComputedBuildModifiers,
  Direction,
  KatanaStance,
  PlayerAnimState,
  PlayerPoseKey,
  ProjectileEntity,
  RoomInstance,
  Vec2,
  WeaponAttackStep,
  WeaponId,
  WeaponModId,
} from '../../types/game';
import { SquashSpring2D, VerletScarf } from '../MotionJuice';
import {
  MAX_VISOR_TRAIL_POINTS,
  HAMMER_SWAP_CANCEL_LOCK_RATIO,
  clamp,
  type ChargeAttackKind,
  type HammerAirStage,
  type PendingChargeEcho,
} from './PlayerAttackDefs';

export class PlayerState {
  public x = 64;
  public y = 64;
  public readonly w = PHYSICS.PLAYER_WIDTH;
  public readonly h = PHYSICS.PLAYER_HEIGHT;
  public vx = 0;
  public vy = 0;
  public facing: Direction = 1;

  public hp: number = COMBAT.PLAYER_BASE_HP;
  public maxHp: number = COMBAT.PLAYER_BASE_HP;
  public shield = 0;
  public maxShield: number = COMBAT.PLAYER_BASE_SHIELD_CAP;
  public cheatUndying = false;
  public cheatUndyingSilent = false;
  public lastCheatLockToastMs = 0;

  public activeWeapon: WeaponId = 'neon_blade';
  public comboStep = 0;
  public nextComboStep = 0;
  public comboResetTimer = 0;
  public weaponLevel: Record<WeaponId, number> = {
    neon_blade: 1,
    rail_hammer: 1,
  };

  public unlockedAbilities = new Set<AbilityId>(DEFAULT_UNLOCKED_ABILITIES);
  public dashCooldown = 0;
  public dashCooldownMax = PHYSICS.DASH_COOLDOWN_MS / 1000;
  public isDashing = false;
  public dashTimer = 0;
  public dashDirX = 1;
  public dashDirY = 0;
  public dashSlidingFloorOrCeiling = false;
  public downDashSlammedThisTick = false;
  public dashArcTimer = 0;
  public dashArcsSpawnedThisDash = 0;
  public passedLaserThisDash = false;
  public postDashSlashWindow = 0;

  // v6.0 Consecutive same-target pogo decay & Phase Barrier combat-graze runtime state
  public lastPogoTargetId: string | null = null;
  public consecutiveSameTargetPogos = 0;
  public phaseBarrierCooldown = 0;
  public phaseBarrierProcsThisRoom = 0;
  public phaseBarrierProccedThisDash = false;
  public phaseBarrierTempShield = 0;
  public inCombatRoom = false;
  public outOfCombatDecayTimer = 0;
  public outOfCombatDecayCarry = 0;

  // v7.0 Action Combo (0..50, D/C/B/A/S, +35% max dmg, whiff penalty, -40% on real hit)
  public actionComboFloat = 0;
  public actionCombo = 0;
  public comboHoldTimer = 0;
  public consecutiveWhiffs = 0;
  public comboShatterTimer = 0;
  public lastComboRank: ComboRank = '';

  // v7.0 Katana Front-48ms Parry Window & 3-Cell Deflect Capacitor
  public deflectCapacitor: number = DEFLECT_CAPACITOR_MAX;
  public readonly deflectCapacitorMax: number = DEFLECT_CAPACITOR_MAX;
  public lastDepletedSwingId: string | null = null;
  public swingSeq = 0;

  // v8.0 Nano-Flask portable healing system (max 3, zero-lock combat use, full-HP protection)
  public _flaskCharges: number = FLASK_CONFIG.startCharges;
  public readonly _flaskMaxCharges: number = FLASK_CONFIG.maxCharges;
  public flaskCooldown = 0;
  public readonly flaskCooldownMax: number = FLASK_CONFIG.cooldown;
  public flaskVfxTimer = 0;
  public flaskMistEmitTimer = 0;
  public flaskFullFeedbackTimer = 0;

  // v8.0 Charge Evolution tier (Lv.1 初式 -> Lv.2 残月重奏 -> Lv.3 次元满月奥义)
  public _chargeLevel: ChargeEvolutionLevel = 1;

  // v8.0 8-Way Phase Dash-Slash vector & world angle
  public dashSlashAngle = 0;
  public dashSlashDirX = 1;
  public dashSlashDirY = 0;

  // v8.0 5-Hit Katana multi-hit (Hit 4 X-cross) & Hit 5 Chiburi flick state
  public multiHitRemaining = 0;
  public multiHitTimer = 0;
  public multiHitIndex = 0;
  public multiHitTotal = 1;
  public swingHitConfirmedAny = false;
  public isChiburiRecovering = false;
  public chiburiEmitted = false;
  public blade5ForcedEmitted = 0;
  public hammer2ForcedEmitted = 0;

  // v8.0 Lv.2/Lv.3 Blade 180° Cleave delayed phantom echo state
  public pendingChargeEchoes: PendingChargeEcho[] = [];
  public echoHitbox: AttackHitbox | null = null;
  public echoHitboxTimer = 0;
  public echoHitboxServed = false;

  // v8.0 Rail Hammer 3-Stage Aerial Spin Slam (spin -> dive -> slam) state
  public hammerAirStage: HammerAirStage = 'none';
  public hammerAirSpinTimer = 0;
  public hammerAirDiveTimer = 0;
  public hammerAirBaseDamage = 0;


  public invulnTimer = 0;
  public hitFlashTimer = 0;
  public hurtLockTimer = 0;
  public jumpPadCooldown = 0;
  public slowTimer = 0;
  public healEfficiencyMult = 1;
  public currentHammerDR = 0;
  public hasHammerAegisMod = false;
  public activeWeaponModsRef: ReadonlySet<WeaponModId> | undefined = undefined;

  public grounded = false;
  public onOneWay = false;
  public coyoteTimer = 0;
  public jumpBufferTimer = 0;
  public dropThroughTimer = 0;
  public downHoldTimer = 0;
  public airSlashHangUsed = false;

  public wallSliding = false;
  public wallDir: -1 | 0 | 1 = 0;
  public wallCoyoteTimer = 0;
  public wallJumpLockTimer = 0;

  public airJumpsLeft = this.unlockedAbilities.has('thruster_jump') ? 1 : 0;
  public doubleJumpFlipTimer = 0;

  public animState: PlayerAnimState = 'idle';
  public animTime = 0;

  // v1.5 / v2.0 pose, spring squash/stretch, dynamic tilt, Verlet scarf, visor trail & sheathe state
  public pose: PlayerPoseKey = 'idle';
  public poseFrame = 0;
  public runCyclePhase = 0;
  public readonly squash = new SquashSpring2D();
  public tiltRad = 0;
  public readonly scarf = new VerletScarf(JUICE.SCARF_NODE_COUNT);
  public afterimageTimer = 0;
  public doubleJumpAfterimageTimer = 0;
  public blade3ForcedEmitted = 0;
  public dashSlashForcedEmitted = 0;
  public hammerChargeTimer = 0;
  public wallSlideSparkTimer = 0;
  public runBladeSparkTimer = 0;
  public stopDustCooldown = 0;
  public wasBraking = false;
  public dashJustStarted = false;
  public doubleJumpJustStarted = false;

  // v2.5 Katana ZERO scabbard stance, auto-sheathe, directional attack, hammer cooldown & visor light ribbon state
  public katanaStance: KatanaStance = 'sheathed';
  public sheatheDelayRemaining = 0;
  public isSheathing = false;
  public sheatheTimer = 0;
  public sheatheGlintEmitted = false;
  public attackDir: AttackDirection = 'right';
  public hammerCooldownTimer = 0;
  public readonly visorTrailPool: Vec2[] = Array.from(
    { length: MAX_VISOR_TRAIL_POINTS },
    () => ({ x: 0, y: 0 }),
  );
  public readonly visorTrailView: Vec2[] = [];
  public visorTrailLen = 0;
  public visorTrailSampleTimer = 0;
  public visorTrailShrinkTimer = 0;

  public postDashCritReady = false;
  public postDashCritCooldown = 0;
  public pogoDashResetCooldown = 0;
  public shards = 0;
  public kills = 0;
  public relics: Array<{ id: string; stacks: number }> = [];
  public dead = false;

  // Combat attack state (v1.5 / v2.0 / v2.5 3-beat: windup -> active -> recover)
  public attackPhase: AttackPhase = 'none';
  public attackTimer = 0;
  public attackPhaseDuration = 0;
  public attackBufferTimer = 0;
  public currentStep: WeaponAttackStep | null = null;
  public currentWeaponId: WeaponId = 'neon_blade';
  public currentAttackDamage = 0;
  public currentRisingWaveDamage = 0;
  public currentStepIndex = 0;
  public currentAttackIsDashSlash = false;
  public currentAttackIsAirSlash = false;
  public currentAttackIsUpSlash = false;
  public currentAttackIsDownSlash = false;
  public currentAttackIsDrawSlash = false;
  public currentAttackIsAltSwing = false;
  public currentAttackIsMorph = false;
  public currentAttackIsCharge = false;
  public currentAttackIsFullCharge = false;
  public currentChargeRatio = 0;
  public currentChargeKind: ChargeAttackKind = 'none';
  public meteorSlamTriggered = false;
  public chargeForcedEmitted = 0;
  public morphForcedEmitted = 0;

  // v3.0 / v4.0 Alternating 4-way combos, quick-swap morph & hold-to-charge state
  public upSlashAltToggle = false;
  public consecutiveUpSlashes = 0;
  public downSlashAltToggle = false;
  public airSlashAltToggle = false;
  public morphSwapWindow = 0;
  public morphFromWeapon: WeaponId = 'neon_blade';
  public weaponSwapCooldown = 0;
  public weaponSwapCooldownMax: number = COMBAT.WEAPON_SWAP_COOLDOWN_SEC;
  public attackHoldTimer = 0;
  public isCharging = false;
  public chargeProgress = 0;
  public chargeFull = false;
  public chargeWeapon: WeaponId = 'neon_blade';
  public chargeFxTimer = 0;
  public chargeCooldownTimer = 0;
  public chargeCooldownReadyFlash = 0;
  public cachedPogoResetsDash = false;
  public cachedPogoDamageBonus = 0;
  public activeHitbox: AttackHitbox | null = null;
  public attackSeq = 0;
  public projectileSeq = 0;

  public pendingProjectiles: ProjectileEntity[] = [];
  public readonly physicsBody: PhysicsBody = {
    x: 0,
    y: 0,
    w: PHYSICS.PLAYER_WIDTH,
    h: PHYSICS.PLAYER_HEIGHT,
    vx: 0,
    vy: 0,
  };
  public readonly neckAnchorBuf: Vec2 = { x: 0, y: 0 };
  public readonly visorEyeBuf: Vec2 = { x: 0, y: 0 };
  public readonly tsubaBuf: Vec2 = { x: 0, y: 0 };

  public readonly bus: EventBus;

  constructor(bus: EventBus) {
    this.bus = bus;
  }
}

export function moveWithPhysics(
  p: PlayerState,
  dt: number,
  room: RoomInstance,
  opts?: PhysicsMoveOptions,
): PhysicsMoveResult {
  p.physicsBody.x = p.x;
  p.physicsBody.y = p.y;
  p.physicsBody.w = p.w;
  p.physicsBody.h = p.h;
  p.physicsBody.vx = p.vx;
  p.physicsBody.vy = p.vy;

  const result = resolveEntityMovement(p.physicsBody, dt, room, opts);

  p.x = p.physicsBody.x;
  p.y = p.physicsBody.y;
  p.vx = p.physicsBody.vx;
  p.vy = p.physicsBody.vy;
  return result;
}

export function getPlayerBounds(p: PlayerState): AABB {
  return { x: p.x, y: p.y, w: p.w, h: p.h };
}

export function getPlayerCenter(p: PlayerState): Vec2 {
  return { x: p.x + p.w * 0.5, y: p.y + p.h * 0.5 };
}

export function isPlayerPhasing(p: PlayerState): boolean {
  return p.isDashing;
}

export function hasPlayerAbility(p: PlayerState, id: AbilityId): boolean {
  return p.unlockedAbilities.has(id);
}

export function getAttackPhaseProgress(p: PlayerState): number {
  if (p.attackPhase === 'none' || p.attackPhaseDuration <= 0) return 0;
  return clamp(1 - p.attackTimer / p.attackPhaseDuration, 0, 1);
}

export function getWeaponAttackSpeedMult(
  p: PlayerState,
  weaponId: WeaponId,
  modifiers: ComputedBuildModifiers,
): number {
  const base = Math.max(0.5, modifiers.attackSpeedMult);
  if (weaponId === 'neon_blade' && modifiers.bladeComboSpeedBonus > 0) {
    return base * (1 + modifiers.bladeComboSpeedBonus);
  }
  return base;
}

export function isSuperArmorActive(p: PlayerState): boolean {
  return (
    !p.dead &&
    p.activeWeapon === 'rail_hammer' &&
    p.hasHammerAegisMod &&
    (p.isCharging ||
      (p.attackPhase === 'windup' && p.currentWeaponId === 'rail_hammer'))
  );
}

export function isHammerRecoveryLocked(p: PlayerState): boolean {
  if (p.currentWeaponId !== 'rail_hammer') return false;
  if (p.attackPhase === 'active') return true;
  if (p.attackPhase === 'recover') {
    return getAttackPhaseProgress(p) < COMBAT.HAMMER_RECOVERY_LOCK_RATIO;
  }
  return false;
}

export function isHammerSwapLocked(p: PlayerState): boolean {
  if (p.currentWeaponId !== 'rail_hammer') return false;
  if (p.attackPhase === 'active') return true;
  if (p.attackPhase === 'recover') {
    return getAttackPhaseProgress(p) < HAMMER_SWAP_CANCEL_LOCK_RATIO;
  }
  return false;
}

export function cancelAttack(p: PlayerState): void {
  p.attackPhase = 'none';
  p.attackTimer = 0;
  p.attackPhaseDuration = 0;
  p.currentStep = null;
  p.currentAttackIsDashSlash = false;
  p.currentAttackIsAirSlash = false;
  p.currentAttackIsUpSlash = false;
  p.currentAttackIsDownSlash = false;
  p.currentAttackIsDrawSlash = false;
  p.currentAttackIsAltSwing = false;
  p.currentAttackIsMorph = false;
  p.currentAttackIsCharge = false;
  p.currentAttackIsFullCharge = false;
  p.currentChargeRatio = 0;
  p.currentChargeKind = 'none';
  p.currentRisingWaveDamage = 0;
  p.meteorSlamTriggered = false;
  p.hammerAirStage = 'none';
  p.hammerAirSpinTimer = 0;
  p.hammerAirDiveTimer = 0;
  p.isChiburiRecovering = false;
  p.chiburiEmitted = false;
  p.multiHitRemaining = 0;
  p.multiHitTimer = 0;
  p.multiHitIndex = 0;
  p.multiHitTotal = 1;
  p.swingHitConfirmedAny = false;
  p.activeHitbox = null;
  p.lastDepletedSwingId = null;
  p.blade3ForcedEmitted = 0;
  p.blade5ForcedEmitted = 0;
  p.hammer2ForcedEmitted = 0;
  p.dashSlashForcedEmitted = 0;
  p.chargeForcedEmitted = 0;
  p.morphForcedEmitted = 0;
  p.hammerChargeTimer = 0;
}

export function cancelCharge(p: PlayerState, emitEvent: boolean): void {
  if (!p.isCharging) {
    p.attackHoldTimer = 0;
    return;
  }
  const weaponId = p.chargeWeapon;
  p.isCharging = false;
  p.chargeProgress = 0;
  p.chargeFull = false;
  p.attackHoldTimer = 0;
  p.chargeFxTimer = 0;
  if (emitEvent) {
    const center = getPlayerCenter(p);
    p.bus.emit('player:charge_cancel', {
      x: center.x,
      y: center.y,
      weaponId,
    });
  }
}

export function resetPlayerPositionFields(p: PlayerState, x: number, y: number): void {
  p.x = x;
  p.y = y;
  p.vx = 0;
  p.vy = 0;
  p.isDashing = false;
  p.dashTimer = 0;
  p.dashDirX = p.facing;
  p.dashDirY = 0;
  p.dashSlashDirX = p.facing;
  p.dashSlashDirY = 0;
  p.dashSlashAngle = p.facing === 1 ? 0 : Math.PI;
  p.dashSlidingFloorOrCeiling = false;
  p.downDashSlammedThisTick = false;
  p.dashArcTimer = 0;
  p.dashArcsSpawnedThisDash = 0;
  p.phaseBarrierProccedThisDash = false;
  p.lastPogoTargetId = null;
  p.consecutiveSameTargetPogos = 0;
  p.pogoDashResetCooldown = 0;
  p.postDashCritCooldown = 0;
  p.postDashSlashWindow = 0;
  p.morphSwapWindow = 0;
  p.weaponSwapCooldown = 0;
  p.weaponSwapCooldownMax = COMBAT.WEAPON_SWAP_COOLDOWN_SEC;
  p.consecutiveUpSlashes = 0;
  p.wallSliding = false;
  p.wallDir = 0;
  p.wallCoyoteTimer = 0;
  p.dropThroughTimer = 0;
  p.downHoldTimer = 0;
  p.jumpPadCooldown = 0;
  p.slowTimer = 0;
  p.airSlashHangUsed = false;
  p.doubleJumpAfterimageTimer = 0;
  p.doubleJumpFlipTimer = 0;
  p.afterimageTimer = 0;
  p.wallSlideSparkTimer = 0;
  p.runBladeSparkTimer = 0;
  p.wasBraking = false;
  p.pendingChargeEchoes = [];
  p.echoHitbox = null;
  p.echoHitboxTimer = 0;
  p.echoHitboxServed = false;
  cancelCharge(p, false);
  cancelAttack(p);
}

export function resetPlayerRunFields(
  p: PlayerState,
  opts: {
    maxHp: number;
    maxShield: number;
    unlockedAbilities: AbilityId[];
    shards: number;
  },
): void {
  p.maxHp = Math.max(1, Math.round(opts.maxHp));
  p.hp = p.maxHp;
  p.maxShield = Math.max(0, Math.round(opts.maxShield));
  p.shield = 0;
  // v2.0 Demo full mobility: always union DEFAULT_UNLOCKED_ABILITIES
  p.unlockedAbilities = new Set<AbilityId>([
    ...DEFAULT_UNLOCKED_ABILITIES,
    ...opts.unlockedAbilities,
  ]);
  p.shards = Math.max(0, Math.round(opts.shards));
  p.kills = 0;
  p.dead = false;
  p.lastCheatLockToastMs = 0;

  p.vx = 0;
  p.vy = 0;
  p.facing = 1;
  p.activeWeapon = 'neon_blade';
  p.katanaStance = 'sheathed';
  p.sheatheDelayRemaining = 0;
  p.attackDir = 'right';
  p.hammerCooldownTimer = 0;
  p.comboStep = 0;
  p.nextComboStep = 0;
  p.comboResetTimer = 0;
  p.weaponLevel = { neon_blade: 1, rail_hammer: 1 };
  p.relics = [];

  p.dashCooldown = 0;
  p.dashCooldownMax = PHYSICS.DASH_COOLDOWN_MS / 1000;
  p.isDashing = false;
  p.dashTimer = 0;
  p.dashDirX = 1;
  p.dashDirY = 0;
  p.dashSlidingFloorOrCeiling = false;
  p.downDashSlammedThisTick = false;
  p.dashArcTimer = 0;
  p.dashArcsSpawnedThisDash = 0;
  p.phaseBarrierCooldown = 0;
  p.phaseBarrierProcsThisRoom = 0;
  p.phaseBarrierProccedThisDash = false;
  p.phaseBarrierTempShield = 0;
  p.inCombatRoom = false;
  p.outOfCombatDecayTimer = 0;
  p.outOfCombatDecayCarry = 0;
  p.actionComboFloat = 0;
  p.actionCombo = 0;
  p.comboHoldTimer = 0;
  p.consecutiveWhiffs = 0;
  p.comboShatterTimer = 0;
  p.lastComboRank = '';
  p.deflectCapacitor = DEFLECT_CAPACITOR_MAX;
  p.lastDepletedSwingId = null;
  p._chargeLevel = 1;
  p.dashSlashAngle = 0;
  p.dashSlashDirX = 1;
  p.dashSlashDirY = 0;
  p.pendingChargeEchoes = [];
  p.echoHitbox = null;
  p.echoHitboxTimer = 0;
  p.echoHitboxServed = false;
  p.hammerAirStage = 'none';
  p.hammerAirSpinTimer = 0;
  p.hammerAirDiveTimer = 0;
  p.hammerAirBaseDamage = 0;
  p.isChiburiRecovering = false;
  p.chiburiEmitted = false;
  p.lastPogoTargetId = null;
  p.consecutiveSameTargetPogos = 0;
  p.pogoDashResetCooldown = 0;
  p.postDashCritCooldown = 0;
  p.postDashSlashWindow = 0;
  p.upSlashAltToggle = false;
  p.consecutiveUpSlashes = 0;
  p.downSlashAltToggle = false;
  p.airSlashAltToggle = false;
  p.morphSwapWindow = 0;
  p.morphFromWeapon = 'neon_blade';
  p.weaponSwapCooldown = 0;
  p.weaponSwapCooldownMax = COMBAT.WEAPON_SWAP_COOLDOWN_SEC;
  p.chargeCooldownTimer = 0;
  p.chargeCooldownReadyFlash = 0;
  p.currentRisingWaveDamage = 0;
  p.cachedPogoResetsDash = false;
  p.cachedPogoDamageBonus = 0;
  p.invulnTimer = 0;
  p.hitFlashTimer = 0;
  p.hurtLockTimer = 0;
  p.jumpPadCooldown = 0;
  p.slowTimer = 0;
  p.healEfficiencyMult = 1;
  p.currentHammerDR = 0;
  p.hasHammerAegisMod = false;
  p.activeWeaponModsRef = undefined;
  p.grounded = false;
  p.onOneWay = false;
  p.coyoteTimer = 0;
  p.jumpBufferTimer = 0;
  p.dropThroughTimer = 0;
  p.downHoldTimer = 0;
  p.airSlashHangUsed = false;
  p.wallSliding = false;
  p.wallDir = 0;
  p.wallCoyoteTimer = 0;
  p.wallJumpLockTimer = 0;
  p.airJumpsLeft = p.unlockedAbilities.has('thruster_jump') ? 1 : 0;
  p.doubleJumpFlipTimer = 0;
  p.postDashCritReady = false;

  cancelCharge(p, false);
  cancelAttack(p);
}
