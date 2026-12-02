import {
  FLASK_CONFIG,
  PALETTE,
} from '../core/Config';
import type {
  AfterimageTint,
  PlayerPoseKey,
  PlayerSnapshot,
} from '../types/game';
import type {
  PlayerSpriteSet,
} from '../assets/PixelUtils';
import { bakeAllPlayerPoses } from '../assets/PlayerSprites';
import { renderNeonScarf, renderVisorRibbon, resolvePlayerFrameIndex, resolvePlayerPose } from './PlayerAccessoryRenderer';
import { renderPlayerWeaponExtensions } from './PlayerWeaponOverlayRenderer';
import type { RenderTintCache } from './RenderCache';

export class PlayerRenderer {
  private readonly playerPoses: Record<PlayerPoseKey, PlayerSpriteSet[]>;
  private readonly tintCache: RenderTintCache;

  constructor(tintCache: RenderTintCache) {
    this.tintCache = tintCache;
    this.playerPoses = bakeAllPlayerPoses();
  }

  /**
   * Implements `PlayerSpriteProvider`: returns a pre-baked pure tinted 64x48 silhouette canvas
   * for zero-GC afterimage rendering. Wraps `frameIndex` cleanly modulo the pose frame count.
   */
  public getPlayerTintedFrame(
    pose: PlayerPoseKey,
    frameIndex: number,
    tint: AfterimageTint,
  ): HTMLCanvasElement {
    const frames = this.playerPoses[pose] ?? this.playerPoses.idle;
    const len = frames.length;
    const idx = len > 1 ? ((Math.floor(frameIndex) % len) + len) % len : 0;
    const set = frames[idx];
    return set.tints[tint] ?? set.tints.cyan;
  }

  public renderPlayer(
    ctx: CanvasRenderingContext2D,
    snap: PlayerSnapshot,
    time: number,
  ): void {
    ctx.imageSmoothingEnabled = false;

    const pose = resolvePlayerPose(this.playerPoses, snap);
    const frames = this.playerPoses[pose] ?? this.playerPoses.idle;
    const frameIdx = resolvePlayerFrameIndex(snap, pose, frames.length);
    const pair = frames[frameIdx];
    const sprite = snap.hitFlashTimer > 0 ? pair.flash : pair.normal;

    const centerX = Math.round(snap.x + snap.w * 0.5);
    const feetY = Math.round(snap.y + snap.h);
    const isDead = pose === 'dead' || snap.animState === 'dead';

    // Invulnerability blink alpha (outside active dash & hit flash)
    let baseAlpha = 1;
    if (snap.isInvulnerable && !snap.isDashing && snap.hitFlashTimer <= 0 && !isDead) {
      if (Math.floor(time * 24) % 2 === 0) {
        baseAlpha = 0.42;
      }
    }

    // 1. 7-Node Verlet Physics Cyber-Cyan Scarf rendered BEHIND the player body
    if (snap.scarfNodes && snap.scarfNodes.length >= 2) {
      renderNeonScarf(
        ctx,
        snap.scarfNodes,
        time,
        isDead ? baseAlpha * 0.45 : baseAlpha,
        snap.hitFlashTimer > 0,
        snap.isDashing,
      );
    }

    ctx.save();
    if (baseAlpha < 1) {
      ctx.globalAlpha = baseAlpha;
    }

    // Resolve normalized 8-way dash unit vector when dashing
    let dashUX: number = snap.facing;
    let dashUY = 0;
    if (snap.isDashing) {
      const rawX = snap.dashDirX ?? snap.facing;
      const rawY = snap.dashDirY ?? 0;
      const mag = Math.hypot(rawX, rawY);
      if (mag > 0.001) {
        dashUX = rawX / mag;
        dashUY = rawY / mag;
      }
    }

    // Active 8-way phase-dash neon speed lines strictly aligned along (dashDirX, dashDirY)
    if (snap.isDashing) {
      const dashAngle = Math.atan2(dashUY, dashUX);
      const isHammer = snap.activeWeapon === 'rail_hammer';
      const primaryLineColor = isHammer ? PALETTE.NEON_AMBER : PALETTE.NEON_CYAN;
      const bodyCenterY = feetY - 14;
      ctx.save();
      ctx.translate(centerX, bodyCenterY);
      ctx.rotate(dashAngle);
      for (let i = 0; i < 5; i++) {
        const ly = -10 + i * 5;
        const len = 12 + ((i * 7 + Math.floor(time * 90)) % 13);
        const startX = -10 - (i % 2) * 4 - len;
        ctx.fillStyle = i % 2 === 0 ? primaryLineColor : PALETTE.NEON_CYAN;
        ctx.globalAlpha = (i === 2 ? 0.56 : 0.38) * baseAlpha;
        ctx.fillRect(startX, ly, len, i === 2 ? 2 : 1);
        if (i === 1 || i === 2 || i === 3) {
          ctx.fillStyle = PALETTE.WHITE;
          ctx.globalAlpha = 0.55 * baseAlpha;
          ctx.fillRect(startX + Math.floor(len * 0.45), ly, Math.max(3, Math.floor(len * 0.5)), 1);
        }
      }
      // Crisp leading slipstream accent strictly ahead along dash vector
      ctx.fillStyle = PALETTE.WHITE;
      ctx.globalAlpha = 0.52 * baseAlpha;
      ctx.fillRect(9, -1, 7, 2);
      ctx.fillStyle = primaryLineColor;
      ctx.globalAlpha = 0.42 * baseAlpha;
      ctx.fillRect(11, -3, 5, 1);
      ctx.fillRect(11, 2, 5, 1);
      ctx.restore();
    }

    // v3.0 / v8.0 Mobile Charge Stance atmospheric plasma aura behind character (tier-aware Lv.1/Lv.2/Lv.3)
    const isCharging = Boolean(snap.isCharging) && !isDead;
    const chargeWeapon = snap.chargeWeapon ?? snap.activeWeapon;
    const isHammerCharge = chargeWeapon === 'rail_hammer';
    const chargeRatio = Math.max(0, Math.min(1, snap.chargeRatio ?? 0));
    const chargeFull = Boolean(snap.chargeFull);
    const chargeLevel = snap.chargeLevel ?? 1;
    if (isCharging) {
      const auraColor = isHammerCharge
        ? chargeLevel >= 3
          ? PALETTE.SPIRE_CRIMSON
          : PALETTE.NEON_AMBER
        : chargeLevel >= 3
          ? PALETTE.SPIRE_CRIMSON
          : chargeLevel === 2
            ? PALETTE.CHARGE_ECHO_VIOLET
            : PALETTE.NEON_CYAN;
      const secondaryAura = isHammerCharge
        ? PALETTE.NEON_AMBER
        : PALETTE.NEON_CYAN;
      const pulse = 0.5 + 0.5 * Math.sin(time * (chargeFull ? 24 : 13));
      const bodyCenterY = feetY - 14;
      ctx.save();
      // Subtle high-contrast elliptical plasma field contracting as charge builds
      const tierPad = chargeLevel === 3 ? 3 : chargeLevel === 2 ? 1.5 : 0;
      const rx = 11 + tierPad + (1 - chargeRatio) * 5 + pulse * (chargeFull ? 2.5 : 1.5);
      const ry = 16 + tierPad + (1 - chargeRatio) * 4 + pulse * (chargeFull ? 2.5 : 1.5);
      ctx.fillStyle = chargeFull && pulse > 0.55 ? PALETTE.WHITE : auraColor;
      ctx.globalAlpha = (0.08 + 0.12 * chargeRatio + (chargeFull ? 0.1 * pulse : 0)) * baseAlpha;
      ctx.beginPath();
      ctx.ellipse(centerX, bodyCenterY, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Pulsing rim ring (dual ring at Lv.2/Lv.3)
      ctx.strokeStyle = chargeFull ? (pulse > 0.5 ? PALETTE.WHITE : secondaryAura) : auraColor;
      ctx.globalAlpha = (0.28 + 0.34 * chargeRatio + (chargeFull ? 0.25 * pulse : 0)) * baseAlpha;
      ctx.lineWidth = chargeFull ? 1.6 : 1;
      ctx.beginPath();
      ctx.ellipse(centerX, bodyCenterY, rx + 1, ry + 1, 0, 0, Math.PI * 2);
      ctx.stroke();

      if (chargeLevel >= 2) {
        ctx.strokeStyle = secondaryAura;
        ctx.globalAlpha = (0.22 + 0.26 * chargeRatio) * baseAlpha;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(centerX, bodyCenterY, rx + 3.5, ry + 3.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Rising plasma energy sparks inside aura
      const sparkCount = chargeFull ? 5 + chargeLevel : 3 + (chargeLevel > 1 ? 1 : 0);
      for (let i = 0; i < sparkCount; i++) {
        const ang = time * (chargeFull ? 7.5 : 4.5) + (i * Math.PI * 2) / sparkCount;
        const sx = Math.round(centerX + Math.cos(ang) * (9 + (i % 2) * 3 + tierPad));
        const sy = Math.round(feetY - 3 - ((time * 36 + i * 7) % 26));
        ctx.fillStyle =
          chargeFull && i % 3 === 0 ? PALETTE.WHITE : i % 2 === 0 ? auraColor : secondaryAura;
        ctx.globalAlpha = (0.55 + 0.4 * pulse) * baseAlpha;
        ctx.fillRect(sx, sy, 1, chargeFull ? 3 : 2);
      }
      ctx.restore();
    }

    // v8.0 Built-in pose-driven directional & spin afterimages (8-way dash-slash 3 cyan-violet ghosts,
    // Blade Hit 3 spinning cyan-violet ghosts, Blade Hit 5 4 alternating cyan-violet ghosts)
    const isDashSlashPose =
      pose === 'dashSlash' ||
      pose === 'dashSlashUp' ||
      pose === 'dashSlashDown' ||
      pose === 'dashSlashDiagUp' ||
      pose === 'dashSlashDiagDown';
    const hasDashSlashVec =
      snap.dashSlashAngle !== undefined ||
      snap.dashSlashDirX !== undefined ||
      snap.dashSlashDirY !== undefined;
    const dashSlashAngle =
      snap.dashSlashAngle !== undefined
        ? snap.dashSlashAngle
        : hasDashSlashVec
          ? Math.atan2(snap.dashSlashDirY ?? 0, snap.dashSlashDirX ?? snap.facing)
          : pose === 'dashSlashUp'
            ? -Math.PI * 0.5
            : pose === 'dashSlashDown'
              ? Math.PI * 0.5
              : pose === 'dashSlashDiagUp'
                ? snap.facing > 0
                  ? -Math.PI * 0.25
                  : -Math.PI * 0.75
                : pose === 'dashSlashDiagDown'
                  ? snap.facing > 0
                    ? Math.PI * 0.25
                    : Math.PI * 0.75
                  : snap.facing > 0
                    ? 0
                    : Math.PI;

    if (!isDead && snap.hitFlashTimer <= 0) {
      const drawW = -Math.floor(sprite.width * 0.5);
      const drawH = -sprite.height;
      const violetGhost = this.tintCache.getGhostTint(pair.normal, PALETTE.CHARGE_ECHO_VIOLET);

      if (isDashSlashPose) {
        // 3 cyan-violet trailing afterimages strictly aligned along dashSlashAngle!
        const ux = Math.cos(dashSlashAngle);
        const uy = Math.sin(dashSlashAngle);
        for (let g = 3; g >= 1; g--) {
          const dist = g * 8.5;
          const gx = Math.round(centerX - ux * dist);
          const gy = Math.round(feetY - uy * dist);
          ctx.save();
          ctx.translate(gx, gy);
          ctx.scale(snap.facing * (snap.scaleX ?? 1), snap.scaleY ?? 1);
          ctx.globalAlpha = (0.52 - g * 0.12) * baseAlpha;
          ctx.drawImage(g % 2 === 1 ? pair.tints.cyan : violetGhost, drawW, drawH);
          ctx.restore();
        }
        // Crisp 8-way dash-slash slipstream trail rotated strictly along dashSlashAngle
        ctx.save();
        ctx.translate(centerX, feetY - 14);
        ctx.rotate(dashSlashAngle);
        for (let i = 0; i < 4; i++) {
          const ly = -8 + i * 5;
          const len = 18 + ((i * 9 + Math.floor(time * 90)) % 14);
          ctx.fillStyle = i % 2 === 0 ? PALETTE.NEON_CYAN : PALETTE.CHARGE_ECHO_VIOLET;
          ctx.globalAlpha = (frameIdx === 0 ? 0.58 : 0.34) * baseAlpha;
          ctx.fillRect(-10 - len, ly, len + 18, i === 1 || i === 2 ? 2 : 1);
        }
        ctx.fillStyle = PALETTE.WHITE;
        ctx.globalAlpha = (frameIdx === 0 ? 0.78 : 0.42) * baseAlpha;
        ctx.fillRect(-16, -1, 46, 2);
        ctx.restore();
      } else if (pose === 'blade3Active') {
        // Blade Hit 3: spinning cyan-violet afterimages flanking the 360° whirl!
        const spinPhase = time * 26 + frameIdx * Math.PI;
        for (let g = 0; g < 2; g++) {
          const ang = spinPhase + g * Math.PI;
          const ox = Math.round(Math.cos(ang) * 9);
          const oy = Math.round(Math.sin(ang) * 2);
          ctx.save();
          ctx.translate(centerX + ox, feetY + oy);
          ctx.scale((g === 0 ? snap.facing : -snap.facing) * (snap.scaleX ?? 1), snap.scaleY ?? 1);
          ctx.globalAlpha = (0.42 - g * 0.08) * baseAlpha;
          ctx.drawImage(g === 0 ? pair.tints.cyan : violetGhost, drawW, drawH);
          ctx.restore();
        }
      } else if (pose === 'blade5Active') {
        // Blade Hit 5: 4 alternating cyan-violet afterimages streaking behind the overclocked dimensional lunge!
        for (let g = 4; g >= 1; g--) {
          const gx = Math.round(centerX - snap.facing * g * 8.5);
          ctx.save();
          ctx.translate(gx, feetY);
          ctx.scale(snap.facing * (snap.scaleX ?? 1), snap.scaleY ?? 1);
          ctx.globalAlpha = (0.58 - g * 0.11) * baseAlpha;
          ctx.drawImage(g % 2 === 1 ? pair.tints.cyan : violetGhost, drawW, drawH);
          ctx.restore();
        }
      }
    }

    // v8.0 Hammer Air 360° Spin high-speed rotating amber-gold & cyan-lightning plasma ring (behind & around player)
    const isHammerAirSpinning = !isDead && (pose === 'hammerAirSpin' || Boolean(snap.isHammerAirSpinning));
    const isHammerAirDiving = !isDead && (pose === 'hammerAirDive' || Boolean(snap.isHammerAirDiving));
    if (isHammerAirSpinning) {
      const spinCenterY = feetY - 22;
      const rot = time * 22;
      ctx.save();
      ctx.translate(centerX, spinCenterY);

      // Outer molten amber plasma windmill ring
      ctx.strokeStyle = '#FF6B00';
      ctx.globalAlpha = 0.34 * baseAlpha;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, 0, 26, rot, rot + Math.PI * 1.65);
      ctx.stroke();

      ctx.strokeStyle = PALETTE.NEON_AMBER;
      ctx.globalAlpha = 0.88 * baseAlpha;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, 25, rot + 0.1, rot + Math.PI * 1.5);
      ctx.stroke();

      // Counter-phased cyan-lightning outer crackle arc
      ctx.strokeStyle = PALETTE.NEON_CYAN;
      ctx.globalAlpha = 0.82 * baseAlpha;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 28, rot + Math.PI * 0.85, rot + Math.PI * 2.15);
      ctx.stroke();

      // Razor white core highlight & orbiting cyan-gold lightning spark nodes
      ctx.strokeStyle = PALETTE.WHITE;
      ctx.globalAlpha = 0.92 * baseAlpha;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, 25, rot + 0.4, rot + Math.PI * 1.15);
      ctx.stroke();

      for (let k = 0; k < 4; k++) {
        const a = rot + (k * Math.PI) / 2;
        const sx = Math.round(Math.cos(a) * 27);
        const sy = Math.round(Math.sin(a) * 27);
        ctx.fillStyle = k % 2 === 0 ? PALETTE.NEON_CYAN : PALETTE.WHITE;
        ctx.globalAlpha = 0.9 * baseAlpha;
        ctx.fillRect(sx - 1, sy - 1, 3, 3);
      }
      ctx.restore();
    } else if (isHammerAirDiving) {
      // Blazing downward meteor shock cone trailing vertically behind plunging hammer
      ctx.save();
      ctx.translate(centerX, feetY - 14);
      const pulse = 0.5 + 0.5 * Math.sin(time * 42);
      ctx.fillStyle = '#FF6B00';
      ctx.globalAlpha = (0.28 + 0.14 * pulse) * baseAlpha;
      ctx.beginPath();
      ctx.moveTo(0, 18);
      ctx.lineTo(-18, -32);
      ctx.lineTo(18, -32);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = PALETTE.NEON_CYAN;
      ctx.globalAlpha = 0.72 * baseAlpha;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-14, -26);
      ctx.lineTo(-4, 16);
      ctx.moveTo(14, -26);
      ctx.lineTo(4, 16);
      ctx.stroke();
      ctx.restore();
    }

    // Shield energy rim aura if player has active shield
    if (snap.shield > 0 && !isDead) {
      const sp = 0.5 + 0.5 * Math.sin(time * 6);
      ctx.save();
      ctx.strokeStyle = PALETTE.NEON_CYAN;
      ctx.globalAlpha = (0.25 + 0.2 * sp) * baseAlpha;
      ctx.lineWidth = 1;
      ctx.strokeRect(
        Math.round(snap.x) - 2.5,
        Math.round(snap.y) - 1.5,
        Math.round(snap.w) + 5,
        Math.round(snap.h) + 3,
      );
      ctx.restore();
    }

    // 2. Player 64x48 sprite anchored at bottom-center feet pivot with 8-way dash lean/stretch + squash/stretch
    let scaleX = snap.scaleX ?? 1;
    let scaleY = snap.scaleY ?? 1;
    let tiltRad = snap.tiltRad ?? 0;
    let pivotCenterForDash = false;

    if (snap.isDashing) {
      const absY = Math.abs(dashUY);
      if (absY > 0.12) {
        pivotCenterForDash = true;
        if (absY > 0.82) {
          // Pure vertical up/down dash: elongate vertically instead of flattening horizontally
          scaleX = Math.min(scaleX, 0.86);
          scaleY = Math.max(scaleY, 1.18);
          tiltRad = snap.facing * dashUY * 0.32;
        } else {
          // Diagonal 8-way dash: sharp aerodynamic diagonal lean along dash vector
          scaleX = Math.max(scaleX, 1.12);
          scaleY = Math.min(scaleY, 0.92);
          tiltRad = snap.facing * dashUY * 0.46;
        }
      }
    }

    if (pivotCenterForDash) {
      const pivotY = feetY - 14;
      ctx.translate(centerX, pivotY);
      if (tiltRad !== 0) {
        ctx.rotate(tiltRad);
      }
      ctx.scale(snap.facing * scaleX, scaleY);
      ctx.translate(0, 14);
    } else {
      ctx.translate(centerX, feetY);
      if (tiltRad !== 0) {
        ctx.rotate(tiltRad);
      }
      ctx.scale(snap.facing * scaleX, scaleY);
    }

    const drawX = -Math.floor(sprite.width * 0.5);
    const drawY = -sprite.height;

    // Pixel-perfect 1px silhouette charge rim outline directly behind sprite (zero-GC pre-baked tints)
    if (isCharging && snap.hitFlashTimer <= 0) {
      const rimPulse = 0.5 + 0.5 * Math.sin(time * (chargeFull ? 26 : 14));
      const tintSprite = chargeFull
        ? rimPulse > 0.48
          ? pair.flash
          : chargeLevel >= 3
            ? pair.tints.magenta
            : pair.tints.amber
        : isHammerCharge
          ? pair.tints.amber
          : chargeLevel >= 2
            ? this.tintCache.getGhostTint(pair.normal, chargeLevel === 3 ? PALETTE.SPIRE_CRIMSON : PALETTE.CHARGE_ECHO_VIOLET)
            : pair.tints.cyan;
      const rimAlpha = chargeFull
        ? (0.52 + 0.36 * rimPulse) * baseAlpha
        : (0.22 + 0.34 * chargeRatio * (0.65 + 0.35 * rimPulse)) * baseAlpha;
      ctx.save();
      ctx.globalAlpha = rimAlpha;
      ctx.drawImage(tintSprite, drawX - 1, drawY);
      ctx.drawImage(tintSprite, drawX + 1, drawY);
      ctx.drawImage(tintSprite, drawX, drawY - 1);
      ctx.drawImage(tintSprite, drawX, drawY + 1);
      if (chargeFull) {
        // Extra subtle outer highlight glow at full charge
        const outerTint = chargeLevel >= 3 ? pair.tints.magenta : pair.tints.amber;
        ctx.globalAlpha = (0.22 + 0.2 * rimPulse) * baseAlpha;
        ctx.drawImage(outerTint, drawX - 2, drawY);
        ctx.drawImage(outerTint, drawX + 2, drawY);
      }
      ctx.restore();
    }

    ctx.drawImage(sprite, drawX, drawY);

    renderPlayerWeaponExtensions(ctx, snap, pose, frameIdx, time, baseAlpha, isDead, chargeFull, chargeLevel);

    ctx.restore();

    // v8.0 Chest/Neck Emerald Nano-Flask Injection Shimmer Overlay (rendered strictly on torso/neck without freezing legs!)
    if (!isDead) {
      const extSnap = snap as PlayerSnapshot & { flaskVfxTimer?: number };
      const cdMax = snap.flaskCooldownMax ?? FLASK_CONFIG.cooldown;
      const cdRem = snap.flaskCooldown ?? 0;
      const ratioFromCd =
        cdRem > cdMax * 0.14 ? Math.max(0, Math.min(1, (cdRem - cdMax * 0.14) / (cdMax * 0.86))) : 0;
      const flaskRatio =
        extSnap.flaskVfxTimer !== undefined && extSnap.flaskVfxTimer > 0
          ? Math.max(0, Math.min(1, extSnap.flaskVfxTimer / 0.42))
          : ratioFromCd;

      if (flaskRatio > 0.02) {
        const neckX = Math.round(centerX + snap.facing * 2);
        const neckY = Math.round(feetY - 19);
        const pulse = 0.6 + 0.4 * Math.sin(time * 38);
        ctx.save();

        // Translucent emerald honeycomb shimmer grid hugging chest & collar
        ctx.strokeStyle = PALETTE.FLASK_EMERALD;
        ctx.globalAlpha = 0.58 * flaskRatio * baseAlpha;
        ctx.lineWidth = 1;
        const hexOffsets: ReadonlyArray<[number, number]> = [
          [0, 0],
          [-5, 3],
          [5, 3],
          [0, 6],
        ];
        for (let h = 0; h < hexOffsets.length; h++) {
          const hx = neckX + hexOffsets[h][0];
          const hy = neckY + hexOffsets[h][1];
          const r = 3.2;
          ctx.beginPath();
          for (let v = 0; v < 6; v++) {
            const ang = (v * Math.PI) / 3 + Math.PI / 6;
            const vx = hx + Math.cos(ang) * r;
            const vy = hy + Math.sin(ang) * r;
            if (v === 0) ctx.moveTo(vx, vy);
            else ctx.lineTo(vx, vy);
          }
          ctx.closePath();
          ctx.stroke();
        }

        // Crisp emerald-white nano-injection cross-star ✦ right at chest/neck injection port
        const armH = Math.max(3, Math.round((7 + 4 * pulse) * flaskRatio));
        const armV = Math.max(2, Math.round((5 + 3 * pulse) * flaskRatio));
        ctx.fillStyle = PALETTE.FLASK_EMERALD;
        ctx.globalAlpha = 0.86 * flaskRatio * baseAlpha;
        ctx.fillRect(neckX - armH, neckY - 1, armH * 2 + 1, 2);
        ctx.fillRect(neckX - 1, neckY - armV, 2, armV * 2 + 1);
        ctx.fillStyle = PALETTE.WHITE;
        ctx.globalAlpha = Math.min(1, flaskRatio * 1.2) * baseAlpha;
        ctx.fillRect(neckX - Math.ceil(armH * 0.55), neckY, Math.ceil(armH * 1.1) + 1, 1);
        ctx.fillRect(neckX, neckY - Math.ceil(armV * 0.55), 1, Math.ceil(armV * 1.1) + 1);

        ctx.restore();
      }
    }

    // 4. Sleek glowing cyber-cyan eye/visor light ribbon when moving/dashing
    if (!isDead) {
      renderVisorRibbon(ctx, snap, pose, centerX, feetY, time, baseAlpha);
    }

    // Post-dash guaranteed crit indicator spark orbiting player visor/weapon
    if (snap.postDashCritReady && !isDead) {
      const orbitX = Math.round(centerX + Math.cos(time * 10) * 11);
      const orbitY = Math.round(snap.y + 6 + Math.sin(time * 10) * 5);
      ctx.save();
      ctx.fillStyle = PALETTE.NEON_AMBER;
      ctx.fillRect(orbitX - 2, orbitY - 2, 4, 4);
      ctx.fillStyle = PALETTE.WHITE;
      ctx.fillRect(orbitX - 1, orbitY - 1, 2, 2);
      ctx.restore();
    }
  }
}
