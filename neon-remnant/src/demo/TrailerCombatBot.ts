import { getTileAt, worldToTile } from '../combat/Physics';
import {
  TileType,
  type EnemySnapshot,
  type InputState,
  type LaserBeamState,
  type PlayerSnapshot,
  type ProjectileEntity,
  type RoomInstance,
} from '../types/game';

export type TrailerBotMode =
  | 'act1_katana'
  | 'act2_aerial_hammer'
  | 'act3_boss_stagger'
  | 'act4_seraph_god';

const NON_DEFLECT_KINDS = new Set([
  'acid_pool', 'gravity_well', 'frost_ring', 'plasma_wake',
  'poison_geyser', 'ion_trail', 'orbital_pillar',
]);

interface BotInputDraft {
  left: boolean; right: boolean; up: boolean; down: boolean;
  jumpHeld: boolean; attackHeld: boolean; dashPressed: boolean;
  swapWeaponPressed: boolean; downPressed: boolean;
}

export class TrailerCombatBot {
  private mode: TrailerBotMode = 'act1_katana';
  private sceneTime = 0;
  private prevAttackHeld = false;
  private prevJumpHeld = false;
  private prevComboStep = 0;

  private attackTapCooldown = 0;
  private attackHoldTicks = 0;
  private jumpTapCooldown = 0;
  private chiburiHoldTimer = 0;
  private pendingDashSlashTimer = -1;
  private dashSlashDirX = 1;
  private dashSlashDirY = 0;
  private dashSlashCooldown = 0;
  private pendingMorphAttackTimer = -1;
  private morphShowcaseDone = false;
  private pogoBouncesDone = 0;
  private lastAirAttackCooldown = 0;

  private desiredChargeMove: 'none' | 'cleave' | 'rising' | 'hammer_air' = 'none';
  private chargePlanCooldown = 0;
  private godRotationIndex = 0;
  private godRotationTimer = 0;
  private bossStaggerDone = false;
  private laserGrazeDone = false;

  private readonly out: InputState = {
    left: false, right: false, up: false, down: false,
    downPressed: false, downAnalogDrop: false, moveAxisX: 0, moveAxisY: 0,
    activeDevice: 'keyboard', jumpHeld: false, jumpPressed: false, jumpReleased: false,
    attackPressed: false, attackHeld: false, attackReleased: false,
    dashPressed: false, swapWeaponPressed: false, useFlaskPressed: false,
    interactPressed: false, pausePressed: false, slowMoTogglePressed: false,
  };

  public reset(mode: TrailerBotMode): void {
    this.mode = mode;
    this.sceneTime = 0;
    this.prevAttackHeld = false;
    this.prevJumpHeld = false;
    this.prevComboStep = 0;
    this.attackTapCooldown = 0.08;
    this.attackHoldTicks = 0;
    this.jumpTapCooldown = 0;
    this.chiburiHoldTimer = 0;
    this.pendingDashSlashTimer = -1;
    this.dashSlashCooldown = 0.8;
    this.pendingMorphAttackTimer = -1;
    this.morphShowcaseDone = false;
    this.pogoBouncesDone = 0;
    this.lastAirAttackCooldown = 0;
    this.desiredChargeMove = 'none';
    this.chargePlanCooldown = 0.4;
    this.godRotationIndex = 0;
    this.godRotationTimer = 0;
    this.bossStaggerDone = false;
    this.laserGrazeDone = false;
  }

  public step(
    dt: number,
    player: PlayerSnapshot,
    enemies: readonly EnemySnapshot[],
    projectiles: readonly ProjectileEntity[],
    lasers: readonly LaserBeamState[],
    room: RoomInstance,
  ): InputState {
    const safeDt = Math.max(0.001, Math.min(0.05, dt));
    this.sceneTime += safeDt;
    this.attackTapCooldown = Math.max(0, this.attackTapCooldown - safeDt);
    this.jumpTapCooldown = Math.max(0, this.jumpTapCooldown - safeDt);
    this.dashSlashCooldown = Math.max(0, this.dashSlashCooldown - safeDt);
    this.lastAirAttackCooldown = Math.max(0, this.lastAirAttackCooldown - safeDt);
    this.chargePlanCooldown = Math.max(0, this.chargePlanCooldown - safeDt);
    this.godRotationTimer += safeDt;

    const draft: BotInputDraft = {
      left: false, right: false, up: false, down: false,
      jumpHeld: false, attackHeld: false, dashPressed: false,
      swapWeaponPressed: false, downPressed: false,
    };

    const px = player.x + player.w * 0.5;
    const py = player.y + player.h * 0.5;
    const living = enemies.filter((e) => !e.dead && (e.phaseAlpha ?? 1) > 0.35);
    const boss = living.find((e) => e.type.startsWith('boss_')) ?? null;

    if (
      this.mode === 'act1_katana' &&
      player.activeWeapon === 'neon_blade' &&
      (player.isChiburiRecovering || (this.prevComboStep === 4 && player.attackPhase === 'recover')) &&
      this.chiburiHoldTimer <= 0
    ) {
      this.chiburiHoldTimer = 0.27;
    }
    this.prevComboStep = player.comboStep;

    if (this.pendingDashSlashTimer >= 0) {
      this.pendingDashSlashTimer -= safeDt;
      draft.left = this.dashSlashDirX < -0.25;
      draft.right = this.dashSlashDirX > 0.25;
      draft.up = this.dashSlashDirY < -0.25;
      draft.down = this.dashSlashDirY > 0.25;
      if (this.pendingDashSlashTimer <= 0) {
        draft.attackHeld = true;
        this.attackHoldTicks = 2;
        this.pendingDashSlashTimer = -1;
        this.attackTapCooldown = 0.16;
      }
      return this.finalizeInput(draft);
    }

    if (this.pendingMorphAttackTimer >= 0) {
      this.pendingMorphAttackTimer -= safeDt;
      const t = boss ?? this.findNearestEnemy(px, py, living);
      if (t) {
        const dx = t.x + t.w * 0.5 - px;
        draft.left = dx < -4;
        draft.right = dx >= -4;
      }
      if (this.pendingMorphAttackTimer <= 0) {
        draft.attackHeld = true;
        this.attackHoldTicks = 2;
        this.pendingMorphAttackTimer = -1;
        this.attackTapCooldown = 0.22;
      }
      return this.finalizeInput(draft);
    }

    const dashThreat = this.findDashThreat(px, py, player, living, projectiles, lasers);
    if (dashThreat && player.dashCooldown <= 0.01 && !player.isDashing) {
      if (player.isCharging || this.desiredChargeMove !== 'none') draft.attackHeld = true;
      draft.left = dashThreat.dirX < -0.2;
      draft.right = dashThreat.dirX > 0.2;
      draft.up = dashThreat.dirY < -0.2;
      draft.down = dashThreat.dirY > 0.2;
      draft.dashPressed = true;
      if (dashThreat.isLaser) this.laserGrazeDone = true;
      return this.finalizeInput(draft);
    }

    const deflectTarget = this.findDeflectableProjectile(px, py, projectiles);
    if (
      deflectTarget &&
      player.activeWeapon === 'neon_blade' &&
      !player.isDashing &&
      (player.deflectCapacitor ?? 3) >= 0.45 &&
      !(player.isCharging && (player.chargeRatio ?? 0) > 0.72)
    ) {
      const bdx = deflectTarget.x + deflectTarget.w * 0.5 - px;
      draft.left = bdx < 0;
      draft.right = bdx >= 0;
      if (!this.prevAttackHeld) {
        draft.attackHeld = true;
        this.attackHoldTicks = 2;
        this.attackTapCooldown = 0.09;
      }
      this.chiburiHoldTimer = 0;
      return this.finalizeInput(draft);
    }

    if (this.chiburiHoldTimer > 0) {
      this.chiburiHoldTimer -= safeDt;
      return this.finalizeInput(draft);
    }

    if (this.mode === 'act1_katana') this.runAct1Katana(draft, px, py, player, living, room);
    else if (this.mode === 'act2_aerial_hammer') this.runAct2AerialHammer(draft, px, py, player, living, room);
    else if (this.mode === 'act3_boss_stagger') this.runAct3BossStagger(draft, px, py, player, boss ?? living[0] ?? null, lasers, room);
    else this.runAct4SeraphGod(draft, px, py, player, boss ?? living[0] ?? null, room);

    return this.finalizeInput(draft);
  }

  private runAct1Katana(
    draft: BotInputDraft, px: number, py: number, player: PlayerSnapshot,
    enemies: readonly EnemySnapshot[], room: RoomInstance,
  ): void {
    if (player.activeWeapon !== 'neon_blade') { draft.swapWeaponPressed = true; return; }
    const aerialTarget = enemies.find(
      (e) => (e.type === 'sniper_drone' || e.type === 'acid_bomber') &&
        Math.hypot(e.x + e.w * 0.5 - px, e.y + e.h * 0.5 - py) < 230,
    );
    const groundTarget = this.findNearestEnemy(px, py, enemies.filter((e) => e.type !== 'sniper_drone'));

    if (aerialTarget && this.dashSlashCooldown <= 0 && player.dashCooldown <= 0.01 && player.comboStep < 3 && this.sceneTime > 1.25) {
      const dx = aerialTarget.x + aerialTarget.w * 0.5 - px;
      const dy = aerialTarget.y + aerialTarget.h * 0.5 - py;
      const dist = Math.hypot(dx, dy);
      if (dist >= 58 && dist <= 225) { this.launchDashSlash(draft, dx, dy); this.dashSlashCooldown = 2.1; return; }
    }

    const target = groundTarget ?? aerialTarget ?? enemies[0] ?? null;
    if (!target) { this.patrolCenter(draft, px, room); return; }
    const tx = target.x + target.w * 0.5;
    const ty = target.y + target.h * 0.5;
    const dx = tx - px;
    const dy = ty - py;
    const dist = Math.hypot(dx, dy);
    this.navigateToward(draft, px, py, tx, ty, player, room, 44);

    if (dist >= 95 && dist <= 205 && this.dashSlashCooldown <= 0 && player.dashCooldown <= 0.01 && player.comboStep === 0) {
      this.launchDashSlash(draft, dx, dy);
      this.dashSlashCooldown = 2.1;
      return;
    }
    if (Math.abs(dx) <= 78 && Math.abs(dy) <= 48) {
      draft.left = dx < -8; draft.right = dx > 8;
      this.pulseNormalAttack(draft);
    }
  }

  private runAct2AerialHammer(
    draft: BotInputDraft, px: number, py: number, player: PlayerSnapshot,
    enemies: readonly EnemySnapshot[], room: RoomInstance,
  ): void {
    const riot = enemies.find((e) => e.type === 'riot_enforcer' && e.shieldActive) ?? enemies.find((e) => e.type === 'riot_enforcer');
    const target = riot ?? this.findNearestEnemy(px, py, enemies);
    if (!target) { this.patrolCenter(draft, px, room); return; }
    const tx = target.x + target.w * 0.5;
    const ty = target.y + target.h * 0.5;
    const dx = tx - px;
    const dy = ty - py;

    if (this.sceneTime < 4.0 && this.pogoBouncesDone < 4) {
      if (player.activeWeapon !== 'neon_blade') { draft.swapWeaponPressed = true; return; }
      if (Math.abs(dx) > 12) { draft.left = dx < 0; draft.right = dx > 0; }
      if ((player.grounded || player.wallSliding) && this.jumpTapCooldown <= 0) this.pulseJump(draft);
      else if (!player.grounded && player.vy > -35 && player.airJumpsLeft > 0 && py > ty - 42 && this.jumpTapCooldown <= 0) this.pulseJump(draft);
      const pogoVictim = enemies.find(
        (e) => Math.abs(e.x + e.w * 0.5 - px) < 76 && e.y + e.h * 0.5 > py - 4 && e.y + e.h * 0.5 - py < 92,
      );
      if (!player.grounded && pogoVictim && this.lastAirAttackCooldown <= 0) {
        draft.down = true; this.pulseNormalAttack(draft);
        this.lastAirAttackCooldown = 0.24; this.pogoBouncesDone += 1;
      }
      return;
    }

    if (!this.morphShowcaseDone && this.sceneTime < 6.8) {
      this.navigateToward(draft, px, py, tx, ty, player, room, 54);
      if (Math.abs(dx) < 112 && Math.abs(dy) < 56) {
        draft.left = dx < 0; draft.right = dx >= 0;
        if (player.activeWeapon === 'neon_blade') {
          draft.swapWeaponPressed = true; this.pendingMorphAttackTimer = 0.032; this.morphShowcaseDone = true; return;
        }
        this.pulseNormalAttack(draft); this.morphShowcaseDone = true;
      }
      return;
    }

    if (player.activeWeapon !== 'rail_hammer') { draft.swapWeaponPressed = true; this.pendingMorphAttackTimer = 0.035; return; }
    if (player.isHammerAirSpinning || player.isHammerAirDiving) { draft.left = dx < -10; draft.right = dx > 10; return; }
    if (this.chargePlanCooldown <= 0 || player.isCharging) {
      this.desiredChargeMove = 'hammer_air';
      this.executeHammerAirSpinCharge(draft, px, tx, player, room);
      return;
    }
    this.navigateToward(draft, px, py, tx, ty, player, room, 52);
    if (Math.abs(dx) < 76 && Math.abs(dy) < 46) { draft.left = dx < 0; draft.right = dx >= 0; this.pulseNormalAttack(draft); }
  }

  private runAct3BossStagger(
    draft: BotInputDraft, px: number, py: number, player: PlayerSnapshot,
    boss: EnemySnapshot | null, lasers: readonly LaserBeamState[], room: RoomInstance,
  ): void {
    if (!boss) { this.patrolCenter(draft, px, room); return; }
    if (player.activeWeapon !== 'neon_blade') { draft.swapWeaponPressed = true; return; }
    const bx = boss.x + boss.w * 0.5;
    const by = boss.y + boss.h * 0.5;
    const dx = bx - px;
    const dy = by - py;
    const dist = Math.hypot(dx, dy);

    if (boss.state === 'staggered' || (boss.staggerTimer ?? 0) > 0) {
      this.bossStaggerDone = true;
      this.desiredChargeMove = 'none';
      if (dist > 95 && dist < 240 && player.dashCooldown <= 0.01) {
        this.launchDashSlash(draft, dx, dy);
        return;
      }
      this.navigateToward(draft, px, py, bx, by, player, room, 40);
      if (Math.abs(dx) < 96) { draft.left = dx < 0; draft.right = dx >= 0; this.pulseNormalAttack(draft); }
      return;
    }

    if (lasers.some((l) => l.phase === 'telegraph' || l.phase === 'active') && !this.laserGrazeDone) {
      draft.attackHeld = true; draft.left = dx < -130; draft.right = dx > 130; return;
    }

    if ((!this.bossStaggerDone && this.sceneTime > 1.35) || (this.chargePlanCooldown <= 0 && !player.isCharging && this.sceneTime > 7.5)) {
      this.desiredChargeMove = 'cleave';
    }
    if (this.desiredChargeMove === 'cleave' || player.isCharging) {
      this.executeBladeChargeMove(draft, 'cleave', px, py, bx, by, player, room);
      return;
    }

    if (dist > 96 && dist < 250 && this.dashSlashCooldown <= 0 && player.dashCooldown <= 0.01) {
      this.launchDashSlash(draft, dx, dy); this.dashSlashCooldown = 1.45; return;
    }
    this.navigateToward(draft, px, py, bx, by, player, room, 44);
    if (Math.abs(dx) < 90 && Math.abs(dy) < 62) { draft.left = dx < 0; draft.right = dx >= 0; this.pulseNormalAttack(draft); }
  }

  private runAct4SeraphGod(
    draft: BotInputDraft, px: number, py: number, player: PlayerSnapshot,
    boss: EnemySnapshot | null, room: RoomInstance,
  ): void {
    if (!boss) { this.patrolCenter(draft, px, room); return; }
    const bx = boss.x + boss.w * 0.5;
    const by = boss.y + boss.h * 0.5;
    const dx = bx - px;
    const dy = by - py;
    if (player.isHammerAirSpinning || player.isHammerAirDiving) { draft.left = dx < -10; draft.right = dx > 10; return; }

    if (this.godRotationTimer >= 2.35 && !player.isCharging) {
      this.godRotationTimer = 0;
      this.godRotationIndex = (this.godRotationIndex + 1) % 4;
      this.desiredChargeMove = 'none';
    }

    if (boss.parryStance) {
      if (player.activeWeapon !== 'rail_hammer') { draft.swapWeaponPressed = true; this.pendingMorphAttackTimer = 0.032; return; }
      this.navigateToward(draft, px, py, bx, by, player, room, 50);
      if (Math.abs(dx) < 85) this.pulseNormalAttack(draft);
      return;
    }

    const stepIdx = this.godRotationIndex;
    if (stepIdx === 0 || stepIdx === 1) {
      if (player.activeWeapon !== 'neon_blade') { draft.swapWeaponPressed = true; return; }
      const move = stepIdx === 0 ? 'rising' : 'cleave';
      this.desiredChargeMove = move;
      this.executeBladeChargeMove(draft, move, px, py, bx, by, player, room);
      return;
    }
    if (stepIdx === 2) {
      if (player.activeWeapon !== 'rail_hammer') { draft.swapWeaponPressed = true; return; }
      this.desiredChargeMove = 'hammer_air';
      this.executeHammerAirSpinCharge(draft, px, bx, player, room);
      return;
    }

    if (player.activeWeapon !== 'neon_blade') { draft.swapWeaponPressed = true; this.pendingMorphAttackTimer = 0.032; return; }
    const dist = Math.hypot(dx, dy);
    if (dist > 110 && dist < 240 && this.dashSlashCooldown <= 0 && player.dashCooldown <= 0.01) {
      this.launchDashSlash(draft, dx, dy); this.dashSlashCooldown = 1.6; return;
    }
    this.navigateToward(draft, px, py, bx, by, player, room, 44);
    if (Math.abs(dx) < 92 && Math.abs(dy) < 62) { draft.left = dx < 0; draft.right = dx >= 0; this.pulseNormalAttack(draft); }
  }

  private executeBladeChargeMove(
    draft: BotInputDraft, kind: 'cleave' | 'rising', px: number, py: number,
    tx: number, ty: number, player: PlayerSnapshot, room: RoomInstance,
  ): void {
    const dx = tx - px;
    const dy = ty - py;
    const absDx = Math.abs(dx);
    this.navigateToward(draft, px, py, tx, ty, player, room, kind === 'rising' ? 74 : 62);

    if (player.isCharging && absDx > 135 && player.dashCooldown <= 0.01) {
      draft.left = dx < 0; draft.right = dx >= 0; draft.dashPressed = true; draft.attackHeld = true; return;
    }
    if (player.chargeFull) {
      const inRange = kind === 'rising' ? absDx < 155 : absDx < 118 && Math.abs(dy) < 76;
      if (inRange || this.godRotationTimer > 1.75) {
        draft.left = dx < 0; draft.right = dx >= 0;
        if (kind === 'rising') draft.up = true;
        draft.attackHeld = false;
        this.desiredChargeMove = 'none';
        this.chargePlanCooldown = this.mode === 'act4_seraph_god' ? 0.55 : 2.6;
        if (this.mode === 'act4_seraph_god') this.godRotationTimer = 2.15;
        return;
      }
    }
    if ((player.chargeCooldown ?? 0) <= 0.01) draft.attackHeld = true;
  }

  private executeHammerAirSpinCharge(
    draft: BotInputDraft, px: number, tx: number, player: PlayerSnapshot, room: RoomInstance,
  ): void {
    const dx = tx - px;
    const floorDist = room.height - 32 - (player.y + player.h);
    if (Math.abs(dx) > 22) { draft.left = dx < 0; draft.right = dx > 0; }
    if ((player.chargeCooldown ?? 0) <= 0.01) draft.attackHeld = true;

    if ((player.chargeRatio ?? 0) >= 0.35 || player.chargeFull) {
      if (player.grounded && this.jumpTapCooldown <= 0) this.pulseJump(draft);
      else if (!player.grounded && player.airJumpsLeft > 0 && player.vy > -60 && floorDist < 95 && this.jumpTapCooldown <= 0) this.pulseJump(draft);
    }
    if (player.chargeFull && !player.grounded && floorDist >= 26 && (Math.abs(dx) < 135 || player.vy > 40)) {
      draft.left = dx < 0; draft.right = dx >= 0; draft.attackHeld = false;
      this.desiredChargeMove = 'none';
      this.chargePlanCooldown = this.mode === 'act4_seraph_god' ? 0.9 : 2.2;
      if (this.mode === 'act4_seraph_god') this.godRotationTimer = 2.05;
    }
  }

  private findDeflectableProjectile(px: number, py: number, projectiles: readonly ProjectileEntity[]): ProjectileEntity | null {
    let best: ProjectileEntity | null = null;
    let bestDist = 58;
    for (let i = 0; i < projectiles.length; i++) {
      const p = projectiles[i];
      if (p.owner !== 'enemy' || p.deflected || p.canDeflect === false || p.unparryable || p.bioCore || NON_DEFLECT_KINDS.has(p.kind)) continue;
      const cx = p.x + p.w * 0.5, cy = p.y + p.h * 0.5;
      const nx = cx + p.vx * 0.032, ny = cy + p.vy * 0.032;
      const curD = Math.hypot(cx - px, cy - py);
      const nextD = Math.hypot(nx - px, ny - py);
      if ((nextD <= curD + 3 || curD < 34) && nextD >= 10 && nextD < bestDist && (Math.abs(ny - py) <= 44 || Math.abs(cy - py) <= 44)) {
        bestDist = nextD; best = p;
      }
    }
    return best;
  }

  private findDashThreat(
    px: number, py: number, player: PlayerSnapshot, enemies: readonly EnemySnapshot[],
    projectiles: readonly ProjectileEntity[], lasers: readonly LaserBeamState[],
  ): { dirX: number; dirY: number; isLaser: boolean } | null {
    for (let i = 0; i < lasers.length; i++) {
      const b = lasers[i];
      if (b.phase !== 'active' && !(b.phase === 'telegraph' && b.progress >= 0.72)) continue;
      if (px >= Math.min(b.x1, b.x2) - 24 && px <= Math.max(b.x1, b.x2) + 24 &&
          py >= Math.min(b.y1, b.y2) - b.thickness - 20 && py <= Math.max(b.y1, b.y2) + b.thickness + 20) {
        const boss = enemies.find((e) => e.type.startsWith('boss_'));
        return { dirX: boss ? (boss.x + boss.w * 0.5 >= px ? 1 : -1) : player.facing, dirY: 0, isLaser: true };
      }
    }
    for (let i = 0; i < projectiles.length; i++) {
      const p = projectiles[i];
      if (p.owner !== 'enemy' || (!p.unparryable && !p.bioCore)) continue;
      const cx = p.x + p.w * 0.5, cy = p.y + p.h * 0.5;
      if (Math.hypot(cx - px, cy - py) < 66) return { dirX: cx >= px ? 1 : -1, dirY: 0, isLaser: false };
    }
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (
        e.state === 'charge_dash' || e.state === 'blink_slash' || e.state === 'judgment_active' ||
        e.state === 'slash_active' || e.state === 'canopy_discharge' || e.state === 'leap_slam' ||
        e.state === 'leap_drop' || e.state === 'dash_attack'
      ) {
        const ex = e.x + e.w * 0.5, ey = e.y + e.h * 0.5;
        if (Math.hypot(ex - px, ey - py) < 82) return { dirX: ex >= px ? 1 : -1, dirY: 0, isLaser: false };
      }
    }
    return null;
  }

  private launchDashSlash(draft: BotInputDraft, dx: number, dy: number): void {
    const len = Math.hypot(dx, dy) || 1;
    this.dashSlashDirX = dx / len; this.dashSlashDirY = dy / len;
    draft.left = this.dashSlashDirX < -0.25; draft.right = this.dashSlashDirX > 0.25;
    draft.up = this.dashSlashDirY < -0.25; draft.down = this.dashSlashDirY > 0.25;
    draft.dashPressed = true;
    this.pendingDashSlashTimer = 0.068;
  }

  private navigateToward(
    draft: BotInputDraft, px: number, py: number, tx: number, ty: number,
    player: PlayerSnapshot, room: RoomInstance, stopDistX: number,
  ): void {
    const dx = tx - px, dy = ty - py;
    if (Math.abs(dx) > stopDistX) { draft.left = dx < 0; draft.right = dx > 0; }
    const probeCol = worldToTile(px + (draft.right ? 22 : draft.left ? -22 : 0));
    const probeRow = worldToTile(player.y + player.h + 8);
    if (getTileAt(room, probeCol, probeRow) === TileType.HazardSpike && player.grounded && this.jumpTapCooldown <= 0) this.pulseJump(draft);
    if (dy < -36) {
      if ((player.grounded || player.wallSliding) && this.jumpTapCooldown <= 0) this.pulseJump(draft);
      else if (!player.grounded && player.airJumpsLeft > 0 && player.vy > -35 && this.jumpTapCooldown <= 0) this.pulseJump(draft);
    } else if (dy > 48 && player.grounded && getTileAt(room, worldToTile(px), worldToTile(player.y + player.h + 2)) === TileType.OneWay) {
      draft.down = true; draft.downPressed = true;
    }
  }

  private patrolCenter(draft: BotInputDraft, px: number, room: RoomInstance): void {
    const cx = room.width * 0.5;
    if (Math.abs(cx - px) > 36) { draft.left = cx < px; draft.right = cx > px; }
  }

  private findNearestEnemy(px: number, py: number, enemies: readonly EnemySnapshot[]): EnemySnapshot | null {
    let best: EnemySnapshot | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      const d = Math.hypot(e.x + e.w * 0.5 - px, e.y + e.h * 0.5 - py);
      if (d < bestDist) { bestDist = d; best = e; }
    }
    return best;
  }

  private pulseNormalAttack(draft: BotInputDraft): void {
    if (this.attackHoldTicks > 0) { this.attackHoldTicks -= 1; draft.attackHeld = true; return; }
    if (this.attackTapCooldown <= 0 && !this.prevAttackHeld) {
      draft.attackHeld = true; this.attackHoldTicks = 1; this.attackTapCooldown = 0.085;
    }
  }

  private pulseJump(draft: BotInputDraft): void {
    if (!this.prevJumpHeld) { draft.jumpHeld = true; this.jumpTapCooldown = 0.24; }
  }

  private finalizeInput(draft: BotInputDraft): InputState {
    const o = this.out;
    o.left = draft.left; o.right = draft.right; o.up = draft.up; o.down = draft.down;
    o.downPressed = draft.downPressed; o.downAnalogDrop = false;
    o.moveAxisX = (draft.right ? 1 : 0) - (draft.left ? 1 : 0);
    o.moveAxisY = (draft.down ? 1 : 0) - (draft.up ? 1 : 0);
    o.activeDevice = 'keyboard';
    o.jumpHeld = draft.jumpHeld; o.jumpPressed = draft.jumpHeld && !this.prevJumpHeld; o.jumpReleased = !draft.jumpHeld && this.prevJumpHeld;
    o.attackHeld = draft.attackHeld; o.attackPressed = draft.attackHeld && !this.prevAttackHeld; o.attackReleased = !draft.attackHeld && this.prevAttackHeld;
    o.dashPressed = draft.dashPressed; o.swapWeaponPressed = draft.swapWeaponPressed;
    o.useFlaskPressed = false; o.interactPressed = false; o.pausePressed = false; o.slowMoTogglePressed = false;
    this.prevAttackHeld = draft.attackHeld; this.prevJumpHeld = draft.jumpHeld;
    return o;
  }
}
