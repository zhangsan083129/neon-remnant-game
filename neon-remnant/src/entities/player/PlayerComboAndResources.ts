import {
  ACTION_COMBO,
  COMBAT,
  DEFLECT_CAPACITOR_CONFIG,
  FLASK_CONFIG,
  JUICE,
  PALETTE,
  PHASE_BARRIER_CONFIG,
  applyComboDamagePenalty,
  getComboDamageMult,
  getComboRank,
} from '../../core/Config';
import type {
  AttackHitbox,
  ComputedBuildModifiers,
  Direction,
} from '../../types/game';
import {
  HURT_LOCK_SEC,
  FLASK_VFX_DURATION_SEC,
  FLASK_MIST_INTERVAL_SEC,
  FLASK_FULL_FEEDBACK_SEC,
  COMBO_SHATTER_DURATION_SEC,
  COMBO_RANK_ORDER,
  clamp,
} from './PlayerAttackDefs';
import {
  type PlayerState,
  getPlayerCenter,
  isPlayerPhasing,
  isSuperArmorActive,
  cancelAttack,
  cancelCharge,
} from './PlayerState';
import { computeNeckAnchor } from './PlayerScarfAndVisor';
import { cancelSheathe, setAnimState } from './PlayerAnimAndJuice';

export function updateFlaskAndPhaseBarrierTimers(p: PlayerState, dt: number): void {
  if (p.flaskCooldown > 0) p.flaskCooldown = Math.max(0, p.flaskCooldown - dt);
  if (p.flaskFullFeedbackTimer > 0) {
    p.flaskFullFeedbackTimer = Math.max(0, p.flaskFullFeedbackTimer - dt);
  }
  if (p.flaskVfxTimer > 0) {
    p.flaskVfxTimer = Math.max(0, p.flaskVfxTimer - dt);
    p.flaskMistEmitTimer -= dt;
    if (p.flaskMistEmitTimer <= 0) {
      p.flaskMistEmitTimer = FLASK_MIST_INTERVAL_SEC;
      const neck = computeNeckAnchor(p, p.neckAnchorBuf);
      p.bus.emit('player:move_fx', {
        kind: 'flask_mist',
        x: neck.x,
        y: neck.y + 4,
        dir: p.facing,
        color: PALETTE.FLASK_EMERALD,
        intensity: clamp(p.flaskVfxTimer / FLASK_VFX_DURATION_SEC, 0.35, 1),
      });
    }
  }
  if (p.phaseBarrierCooldown > 0) {
    p.phaseBarrierCooldown = Math.max(0, p.phaseBarrierCooldown - dt);
  }
  if (p.inCombatRoom) {
    p.outOfCombatDecayTimer = 0;
    p.outOfCombatDecayCarry = 0;
  } else if (p.phaseBarrierTempShield > 0) {
    p.outOfCombatDecayTimer += dt;
    if (p.outOfCombatDecayTimer >= PHASE_BARRIER_CONFIG.OUT_OF_COMBAT_DECAY_DELAY_SEC) {
      const decayRatePerSec = 8;
      p.outOfCombatDecayCarry += decayRatePerSec * dt;
      const drop = Math.floor(p.outOfCombatDecayCarry);
      if (drop > 0) {
        p.outOfCombatDecayCarry -= drop;
        const actualDrop = Math.min(drop, p.phaseBarrierTempShield, p.shield);
        p.shield = Math.max(0, p.shield - actualDrop);
        p.phaseBarrierTempShield = Math.max(0, p.phaseBarrierTempShield - drop);
        if (p.phaseBarrierTempShield <= 0) {
          p.phaseBarrierTempShield = 0;
          p.outOfCombatDecayCarry = 0;
        }
      }
    }
  } else {
    p.outOfCombatDecayTimer = 0;
    p.outOfCombatDecayCarry = 0;
  }
}

export function useFlask(p: PlayerState): boolean {
  if (p.dead || p.hurtLockTimer > 0) return false;

  const center = getPlayerCenter(p);

  // Full-HP protection: NEVER deduct a charge when HP is already full
  if (p.hp >= p.maxHp) {
    p.flaskFullFeedbackTimer = FLASK_FULL_FEEDBACK_SEC;
    p.bus.emit('player:flask_empty', {
      x: center.x,
      y: center.y,
      reason: 'full_hp',
    });
    return false;
  }

  if (p._flaskCharges <= 0) {
    p.bus.emit('player:flask_empty', {
      x: center.x,
      y: center.y,
      reason: 'empty',
    });
    return false;
  }

  if (p.flaskCooldown > 0) {
    p.bus.emit('player:flask_empty', {
      x: center.x,
      y: center.y,
      reason: 'cooldown',
    });
    return false;
  }

  const baseHeal = Math.max(
    FLASK_CONFIG.minHeal,
    Math.round(p.maxHp * FLASK_CONFIG.healPercent),
  );
  const scaledHeal = Math.max(
    1,
    Math.round(baseHeal * Math.max(0.5, p.healEfficiencyMult)),
  );
  const prevHp = p.hp;
  p.hp = Math.min(p.maxHp, p.hp + scaledHeal);
  const actualHealed = p.hp - prevHp;

  p._flaskCharges = Math.max(0, p._flaskCharges - 1);
  p.flaskCooldown = p.flaskCooldownMax;
  p.flaskVfxTimer = FLASK_VFX_DURATION_SEC;
  p.flaskMistEmitTimer = FLASK_MIST_INTERVAL_SEC;

  p.bus.emit('player:flask_use', {
    x: center.x,
    y: center.y,
    healAmount: actualHealed,
    chargesRemaining: p._flaskCharges,
    maxCharges: p._flaskMaxCharges,
    facing: p.facing,
  });
  const neck = computeNeckAnchor(p, p.neckAnchorBuf);
  p.bus.emit('player:move_fx', {
    kind: 'flask_mist',
    x: neck.x,
    y: neck.y + 4,
    dir: p.facing,
    color: PALETTE.FLASK_EMERALD,
    intensity: 1,
  });

  return true;
}

export function refillFlask(
  p: PlayerState,
  amount: number,
  source: 'boss' | 'supply' | 'heal_pod' | 'shop' | 'reset',
): number {
  const req = Math.max(0, Math.round(amount));
  const prev = p._flaskCharges;
  const next = Math.min(p._flaskMaxCharges, prev + req);
  const added = next - prev;
  p._flaskCharges = next;

  if (added > 0 || source === 'reset') {
    const center = getPlayerCenter(p);
    p.bus.emit('player:flask_refill', {
      x: center.x,
      y: center.y,
      added,
      charges: p._flaskCharges,
      maxCharges: p._flaskMaxCharges,
      source,
    });
  }
  return added;
}

export function resetFlasks(p: PlayerState): void {
  p._flaskCharges = FLASK_CONFIG.startCharges;
  p.flaskCooldown = 0;
  p.flaskVfxTimer = 0;
  p.flaskMistEmitTimer = 0;
  p.flaskFullFeedbackTimer = 0;
}

export function getActionComboDamageMult(p: PlayerState): number {
  return getComboDamageMult(p.actionCombo);
}

export function registerMeleeHit(p: PlayerState, opts?: {
  isHeavy?: boolean;
  isDestructible?: boolean;
}): void {
  if (p.dead) return;
  const hitSource = p.activeHitbox ?? p.echoHitbox;
  if (hitSource) {
    hitSource.hitConfirmed = true;
  }
  if (p.activeHitbox) {
    p.swingHitConfirmedAny = true;
  }
  p.consecutiveWhiffs = 0;

  if (opts?.isDestructible) {
    return;
  }

  const activeIsHeavyOrFinisher = Boolean(
    hitSource &&
      (hitSource.isHeavy ||
        hitSource.isChargeAttack ||
        hitSource.isFinisher ||
        hitSource.weaponId === 'rail_hammer'),
  );
  const isHeavyHit = Boolean(opts?.isHeavy) || activeIsHeavyOrFinisher;
  const comboGain = isHeavyHit
    ? ACTION_COMBO.GAIN_MELEE_HEAVY
    : ACTION_COMBO.GAIN_MELEE_NORMAL;

  gainActionCombo(p, comboGain, isHeavyHit ? 'heavy' : 'hit');
  addDeflectCapacitor(
    p,
    DEFLECT_CAPACITOR_CONFIG.MELEE_HIT_RECHARGE_CELLS,
    'melee_recharge',
  );
}

export function tryDeflectWithActiveSwing(
  p: PlayerState,
  hitbox: AttackHitbox,
): 'deflected' | 'out_of_window' | 'no_capacitor' {
  if (p.dead) return 'out_of_window';

  const elapsed = hitbox.activeElapsedSec ?? 0;
  const windowSec =
    hitbox.parryWindowSec ?? DEFLECT_CAPACITOR_CONFIG.ACTIVE_PARRY_WINDOW_SEC;
  if (hitbox.canDeflect === false || elapsed > windowSec) {
    hitbox.inParryWindow = false;
    return 'out_of_window';
  }

  // Already consumed 1 capacitor cell on this swing -> deflect ALL additional bullets in same 48ms window for free
  if (hitbox.capacitorConsumed) {
    hitbox.deflectCount = (hitbox.deflectCount ?? 0) + 1;
    hitbox.hitConfirmed = true;
    p.consecutiveWhiffs = 0;
    if (!hitbox.comboGained) {
      hitbox.comboGained = true;
      gainActionCombo(p, ACTION_COMBO.GAIN_DEFLECT_PER_SWING, 'deflect');
    } else if (p.actionComboFloat > 0) {
      p.comboHoldTimer = ACTION_COMBO.HOLD_DURATION_SEC;
    }
    updateHitboxParryWindowFlag(p, hitbox);
    return 'deflected';
  }

  if (p.deflectCapacitor < DEFLECT_CAPACITOR_CONFIG.MIN_CELLS_TO_DEFLECT) {
    updateHitboxParryWindowFlag(p, hitbox);
    const swingKey = hitbox.swingId ?? hitbox.id;
    if (p.lastDepletedSwingId !== swingKey) {
      p.lastDepletedSwingId = swingKey;
      const center = getPlayerCenter(p);
      p.bus.emit('player:deflect_capacitor_depleted', {
        x: center.x,
        y: center.y,
        cells: p.deflectCapacitor,
      });
    }
    return 'no_capacitor';
  }

  const prevCells = p.deflectCapacitor;
  p.deflectCapacitor = Math.max(
    0,
    prevCells - DEFLECT_CAPACITOR_CONFIG.SWING_CELL_COST,
  );
  hitbox.capacitorConsumed = true;
  hitbox.hitConfirmed = true;
  hitbox.deflectCount = (hitbox.deflectCount ?? 0) + 1;
  p.consecutiveWhiffs = 0;

  if (!hitbox.comboGained) {
    hitbox.comboGained = true;
    gainActionCombo(p, ACTION_COMBO.GAIN_DEFLECT_PER_SWING, 'deflect');
  } else if (p.actionComboFloat > 0) {
    p.comboHoldTimer = ACTION_COMBO.HOLD_DURATION_SEC;
  }

  updateHitboxParryWindowFlag(p, hitbox);

  const center = getPlayerCenter(p);
  p.bus.emit('player:deflect_capacitor_change', {
    cells: p.deflectCapacitor,
    prevCells,
    maxCells: p.deflectCapacitorMax,
    reason: 'deflect',
    x: center.x,
    y: center.y,
  });
  p.bus.emit('combat:parry_burst', {
    x: center.x + p.facing * 16,
    y: center.y - 2,
    facing: p.facing,
    count: hitbox.deflectCount,
    swingId: hitbox.swingId,
    cellsRemaining: p.deflectCapacitor,
    cellsMax: p.deflectCapacitorMax,
  });

  return 'deflected';
}

export function updateHitboxParryWindowFlag(p: PlayerState, hitbox: AttackHitbox): void {
  const elapsed = hitbox.activeElapsedSec ?? 0;
  const windowSec =
    hitbox.parryWindowSec ?? DEFLECT_CAPACITOR_CONFIG.ACTIVE_PARRY_WINDOW_SEC;
  hitbox.inParryWindow =
    Boolean(hitbox.canDeflect) &&
    elapsed <= windowSec &&
    (p.deflectCapacitor >= DEFLECT_CAPACITOR_CONFIG.MIN_CELLS_TO_DEFLECT ||
      hitbox.capacitorConsumed === true);
}

export function updateActionCombo(p: PlayerState, dt: number): void {
  if (p.actionComboFloat <= 0) {
    p.comboHoldTimer = 0;
    return;
  }

  if (p.comboHoldTimer > 0) {
    p.comboHoldTimer -= dt;
    if (p.comboHoldTimer < 0) {
      const overflow = -p.comboHoldTimer;
      p.comboHoldTimer = 0;
      setActionComboFloat(
    p,
        Math.max(0, p.actionComboFloat - ACTION_COMBO.DECAY_RATE_PER_SEC * overflow),
        'decay',
      );
    }
  } else {
    setActionComboFloat(
    p,
      Math.max(0, p.actionComboFloat - ACTION_COMBO.DECAY_RATE_PER_SEC * dt),
      'decay',
    );
  }

  if (p.actionComboFloat <= 0) {
    p.comboHoldTimer = 0;
  }
}

export function gainActionCombo(
  p: PlayerState,
  amount: number,
  reason: 'hit' | 'heavy' | 'deflect',
): void {
  if (amount <= 0) return;
  p.consecutiveWhiffs = 0;
  p.comboHoldTimer = ACTION_COMBO.HOLD_DURATION_SEC;
  const nextFloat = Math.min(ACTION_COMBO.MAX_STACKS, p.actionComboFloat + amount);
  setActionComboFloat(p, nextFloat, reason);
}

export function recordMeleeWhiff(p: PlayerState): void {
  p.consecutiveWhiffs += 1;
  if (
    p.consecutiveWhiffs < ACTION_COMBO.WHIFF_PENALTY_THRESHOLD ||
    p.actionComboFloat <= 0
  ) {
    return;
  }

  if (p.comboHoldTimer <= 0) {
    setActionComboFloat(
    p,
      Math.max(0, p.actionComboFloat - ACTION_COMBO.WHIFF_STACK_PENALTY),
      'whiff',
    );
    return;
  }

  const nextHold = p.comboHoldTimer - ACTION_COMBO.WHIFF_HOLD_PENALTY_SEC;
  if (nextHold < 0) {
    p.comboHoldTimer = 0;
    setActionComboFloat(
    p,
      Math.max(0, p.actionComboFloat - ACTION_COMBO.WHIFF_STACK_PENALTY),
      'whiff',
    );
  } else {
    p.comboHoldTimer = nextHold;
  }
}

export function setActionComboFloat(
  p: PlayerState,
  nextFloat: number,
  reason: 'hit' | 'heavy' | 'deflect' | 'whiff' | 'decay' | 'damage' | 'reset',
): void {
  const clampedFloat = clamp(nextFloat, 0, ACTION_COMBO.MAX_STACKS);
  const prevCombo = p.actionCombo;
  const prevRank = p.lastComboRank;

  p.actionComboFloat = clampedFloat;
  const nextCombo = Math.floor(clampedFloat);
  const nextRank = getComboRank(nextCombo);

  p.actionCombo = nextCombo;
  p.lastComboRank = nextRank;

  if (clampedFloat <= 0) {
    p.comboHoldTimer = 0;
  }

  if (nextCombo !== prevCombo || nextRank !== prevRank) {
    const center = getPlayerCenter(p);
    const damageMult = getComboDamageMult(nextCombo);
    p.bus.emit('combat:combo_change', {
      combo: nextCombo,
      prevCombo,
      rank: nextRank,
      prevRank,
      damageMult,
      reason,
      x: center.x,
      y: center.y,
    });

    if (
      nextRank !== '' &&
      COMBO_RANK_ORDER[nextRank] > COMBO_RANK_ORDER[prevRank]
    ) {
      p.bus.emit('combat:combo_rank_up', {
        rank: nextRank,
        prevRank,
        combo: nextCombo,
        damageMult,
        x: center.x,
        y: center.y,
      });
    }
  }
}

export function applyActionComboDamagePenalty(p: PlayerState, x: number, y: number): void {
  const prevCombo = p.actionCombo;
  if (prevCombo <= 0) {
    p.actionComboFloat = 0;
    p.comboHoldTimer = 0;
    return;
  }

  const prevRank = p.lastComboRank;
  const nextCombo = applyComboDamagePenalty(prevCombo);
  if (nextCombo >= prevCombo) return;

  const nextRank = getComboRank(nextCombo);
  p.actionComboFloat = nextCombo;
  p.actionCombo = nextCombo;
  p.lastComboRank = nextRank;
  if (nextCombo <= 0) {
    p.comboHoldTimer = 0;
    p.consecutiveWhiffs = 0;
  }
  p.comboShatterTimer = COMBO_SHATTER_DURATION_SEC;

  p.bus.emit('combat:combo_change', {
    combo: nextCombo,
    prevCombo,
    rank: nextRank,
    prevRank,
    damageMult: getComboDamageMult(nextCombo),
    reason: 'damage',
    x,
    y,
  });
  p.bus.emit('combat:combo_shatter', {
    prevCombo,
    newCombo: nextCombo,
    lostStacks: prevCombo - nextCombo,
    prevRank,
    newRank: nextRank,
    reason: 'damage',
    x,
    y,
  });
}

export function updateDeflectCapacitor(p: PlayerState, dt: number): void {
  if (p.deflectCapacitor >= p.deflectCapacitorMax) return;
  addDeflectCapacitor(
    p,
    DEFLECT_CAPACITOR_CONFIG.RECHARGE_RATE_PER_SEC * dt,
    'regen',
  );
}

export function addDeflectCapacitor(
  p: PlayerState,
  delta: number,
  reason: 'regen' | 'melee_recharge',
): void {
  if (delta <= 0 || p.deflectCapacitor >= p.deflectCapacitorMax) return;
  const prevCells = p.deflectCapacitor;
  const nextCells = Math.min(p.deflectCapacitorMax, prevCells + delta);
  p.deflectCapacitor = nextCells;

  const prevWhole = Math.floor(prevCells);
  const nextWhole = Math.floor(nextCells);
  const crossedCell = nextWhole > prevWhole;

  if (crossedCell && p.activeHitbox) {
    updateHitboxParryWindowFlag(p, p.activeHitbox);
  }

  const center = getPlayerCenter(p);
  if (reason === 'melee_recharge' || crossedCell) {
    p.bus.emit('player:deflect_capacitor_change', {
      cells: nextCells,
      prevCells,
      maxCells: p.deflectCapacitorMax,
      reason,
      x: center.x,
      y: center.y,
    });
  }

  if (crossedCell) {
    p.bus.emit('player:deflect_capacitor_recharged', {
      x: center.x,
      y: center.y,
      cells: nextCells,
      maxCells: p.deflectCapacitorMax,
      full: nextWhole >= p.deflectCapacitorMax,
    });
  }
}

export function drainHpNonLethal(p: PlayerState, amount: number): number {
  if (p.dead || amount <= 0 || p.hp <= 1) return 0;
  const drained = Math.min(p.hp - 1, Math.max(1, Math.floor(amount)));
  if (drained <= 0) return 0;
  p.hp = Math.max(1, p.hp - drained);
  p.hitFlashTimer = 0.16;
  const center = getPlayerCenter(p);
  p.bus.emit('vfx:floating_text', {
    x: center.x,
    y: p.y - 8,
    text: `-${drained} 血契`,
    color: PALETTE.NEON_MAGENTA,
    size: 'md',
    lifeMs: 900,
    vy: -34,
  });
  return drained;
}

export function takeDamage(
  p: PlayerState,
  amount: number,
  knockbackDir: Direction,
  ignoreInvuln = false,
  noKnockback = false,
): boolean {
  if (p.dead || amount <= 0) return false;
  if (!ignoreInvuln && (p.isDashing || p.invulnTimer > 0)) {
    return false;
  }

  const superArmor = isSuperArmorActive(p);
  let effectiveAmount = amount;
  if (p.activeWeapon === 'rail_hammer' && p.currentHammerDR > 0) {
    effectiveAmount *= 1 - Math.min(0.45, p.currentHammerDR);
  }
  if (superArmor) {
    effectiveAmount *= 0.5;
  }

  const dmg = Math.max(1, Math.round(effectiveAmount));
  const prevShield = p.shield;
  const shieldAbsorbed = Math.min(p.shield, dmg);
  p.shield -= shieldAbsorbed;
  if (shieldAbsorbed > 0 && p.phaseBarrierTempShield > 0) {
    p.phaseBarrierTempShield = Math.max(0, p.phaseBarrierTempShield - shieldAbsorbed);
  }
  const hpDamage = dmg - shieldAbsorbed;
  let triggeredCheatLock = false;
  if (p.cheatUndying && p.hp - hpDamage <= 0) {
    p.hp = 1;
    triggeredCheatLock = true;
  } else {
    p.hp = Math.max(0, p.hp - hpDamage);
  }

  const center = getPlayerCenter(p);

  if (triggeredCheatLock && !p.cheatUndyingSilent) {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - p.lastCheatLockToastMs >= 650) {
      p.lastCheatLockToastMs = nowMs;
      p.bus.emit('vfx:floating_text', {
        x: center.x,
        y: p.y - 16,
        text: '锁血 1 HP',
        color: PALETTE.NEON_AMBER,
        size: 'md',
        lifeMs: 850,
        vy: -36,
      });
    }
  }

  // v7.0 Action Combo damage penalty & v8.0 Charge Interrupt Rule:
  // ONLY taking actual damage (HP loss or shield break without super-armor) interrupts charge!
  const shieldBroke = prevShield > 0 && shieldAbsorbed > 0 && p.shield <= 0;
  const tookActualDamage = hpDamage > 0 || shieldBroke;
  if (tookActualDamage) {
    applyActionComboDamagePenalty(p, center.x, center.y);
  }

  if ((superArmor || noKnockback) && p.hp > 0) {
    // Super armor or noKnockback chip (e.g. frost_ring): absorb knockback & avoid hurtLock/attack cancel
    if (!superArmor && tookActualDamage) {
      cancelCharge(p, true);
    }
    p.invulnTimer = COMBAT.PLAYER_HURT_INVULN_MS / 1000;
    p.hitFlashTimer = superArmor ? 0.14 : 0.16;
    p.bus.emit('player:hurt', {
      damage: dmg,
      shieldAbsorbed,
      hp: p.hp,
      maxHp: p.maxHp,
      x: center.x,
      y: center.y,
      knockbackDir,
    });
    if (superArmor) {
      p.bus.emit('vfx:floating_text', {
        x: center.x,
        y: p.y - 12,
        text: '霸体减伤!',
        color: PALETTE.SPIRE_GOLD,
        size: 'md',
        lifeMs: 700,
        vy: -32,
      });
    }
    p.bus.emit('camera:shake', {
      intensity: superArmor ? 3.2 : 2.8,
      durationMs: superArmor ? 110 : 95,
      dirX: knockbackDir,
    });
    return true;
  }

  p.invulnTimer = COMBAT.PLAYER_HURT_INVULN_MS / 1000;
  p.hitFlashTimer = 0.18;
  p.hurtLockTimer = HURT_LOCK_SEC;
  p.isDashing = false;
  p.dashTimer = 0;
  p.dashSlidingFloorOrCeiling = false;
  p.postDashSlashWindow = 0;
  p.morphSwapWindow = 0;
  p.downHoldTimer = 0;
  p.doubleJumpAfterimageTimer = 0;
  p.doubleJumpFlipTimer = 0;
  if (tookActualDamage) {
    cancelCharge(p, true);
  }
  cancelAttack(p);
  cancelSheathe(p, false);
  p.squash.impulse(JUICE.HURT_SQUASH_X, JUICE.HURT_SQUASH_Y);

  p.vx = knockbackDir * COMBAT.PLAYER_HURT_KNOCKBACK_X;
  p.vy = COMBAT.PLAYER_HURT_KNOCKBACK_Y;
  p.grounded = false;
  p.onOneWay = false;
  p.wallSliding = false;

  p.bus.emit('player:hurt', {
    damage: dmg,
    shieldAbsorbed,
    hp: p.hp,
    maxHp: p.maxHp,
    x: center.x,
    y: center.y,
    knockbackDir,
  });
  p.bus.emit('combat:hitstop', { durationMs: 55 });
  p.bus.emit('camera:shake', {
    intensity: 6,
    durationMs: 180,
    dirX: knockbackDir,
    dirY: -0.4,
  });

  if (p.hp <= 0 && !p.cheatUndying) {
    p.dead = true;
    p.weaponSwapCooldown = 0;
    p.morphSwapWindow = 0;
    setAnimState(p, 'dead');
    p.pose = 'dead';
    p.poseFrame = 0;
    p.bus.emit('player:die', { x: center.x, y: center.y });
  }

  return true;
}

export function heal(p: PlayerState, amount: number): void {
  if (p.dead || amount <= 0) return;
  const prev = p.hp;
  const scaled = Math.max(1, Math.round(amount * Math.max(0.5, p.healEfficiencyMult)));
  p.hp = Math.min(p.maxHp, p.hp + scaled);
  const healed = p.hp - prev;
  if (healed > 0) {
    const center = getPlayerCenter(p);
    p.bus.emit('player:heal', {
      amount: healed,
      x: center.x,
      y: center.y,
    });
  }
}

export function addShield(p: PlayerState, amount: number): void {
  if (p.dead || amount <= 0) return;
  p.shield = Math.min(p.maxShield, p.shield + Math.round(amount));
}

export function resetRoomCombatState(p: PlayerState): void {
  p.phaseBarrierProcsThisRoom = 0;
  p.phaseBarrierProccedThisDash = false;
  p.outOfCombatDecayTimer = 0;
  p.outOfCombatDecayCarry = 0;
  if (p.phaseBarrierTempShield > 0) {
    const remove = Math.min(p.shield, p.phaseBarrierTempShield);
    p.shield = Math.max(0, p.shield - remove);
    p.phaseBarrierTempShield = 0;
  }
}

export function setCombatState(p: PlayerState, inCombat: boolean): void {
  if (p.inCombatRoom === inCombat) return;
  p.inCombatRoom = inCombat;
  if (inCombat) {
    p.outOfCombatDecayTimer = 0;
    p.outOfCombatDecayCarry = 0;
  }
}

export function tryTriggerPhaseBarrier(
  p: PlayerState,
  source: 'enemy' | 'hitbox' | 'projectile',
  build: ComputedBuildModifiers,
): boolean {
  if (p.dead) return false;
  if (!p.inCombatRoom) return false;
  if (build.dashShieldGain <= 0) return false;
  if (!isPlayerPhasing(p)) return false;
  if (p.phaseBarrierProccedThisDash) return false;
  if (p.phaseBarrierCooldown > 0) return false;
  if (p.phaseBarrierProcsThisRoom >= PHASE_BARRIER_CONFIG.MAX_PROCS_PER_ROOM) {
    return false;
  }

  const shieldGain = Math.max(1, Math.round(build.dashShieldGain));
  const prevShield = p.shield;
  p.shield = Math.min(p.maxShield, p.shield + shieldGain);
  const actualAdded = Math.max(0, p.shield - prevShield);
  p.phaseBarrierTempShield += actualAdded;
  p.phaseBarrierCooldown = PHASE_BARRIER_CONFIG.COOLDOWN_SEC;
  p.phaseBarrierProcsThisRoom += 1;
  p.phaseBarrierProccedThisDash = true;
  p.outOfCombatDecayTimer = 0;
  p.outOfCombatDecayCarry = 0;

  const procsLeft = Math.max(
    0,
    PHASE_BARRIER_CONFIG.MAX_PROCS_PER_ROOM - p.phaseBarrierProcsThisRoom,
  );
  const center = getPlayerCenter(p);
  p.bus.emit('player:phase_barrier_proc', {
    x: center.x,
    y: center.y,
    shieldGain: actualAdded > 0 ? actualAdded : shieldGain,
    procsLeft,
    maxProcs: PHASE_BARRIER_CONFIG.MAX_PROCS_PER_ROOM,
    source,
  });

  return true;
}
