import {
  CHEST_TIER_DEFS,
  PALETTE,
} from '../core/Config';
import type {
  ChestTier,
  InteractableEntity,
} from '../types/game';
import {
  px,
} from '../assets/PixelUtils';
import { bakeInteractableSprites, type InteractableSpriteAssets } from './InteractableSprites';

export class InteractableRenderer {
  private readonly sprites: InteractableSpriteAssets;

  constructor() {
    this.sprites = bakeInteractableSprites();
  }

  public renderInteractable(
    ctx: CanvasRenderingContext2D,
    item: InteractableEntity,
    time: number,
    highlighted: boolean,
  ): void {
    ctx.imageSmoothingEnabled = false;
    const cx = Math.round(item.x + item.w * 0.5);
    const bottomY = Math.round(item.y + item.h);
    const pulse = 0.5 + 0.5 * Math.sin(time * 4.5);

    switch (item.type) {
      case 'terminal': {
        const sp = this.sprites.spriteTerminal;
        const dx = Math.round(cx - sp.width * 0.5);
        const dy = bottomY - sp.height;
        ctx.drawImage(sp, dx, dy);

        // Animated scrolling cyan screen telemetry
        ctx.save();
        ctx.fillStyle = PALETTE.NEON_CYAN;
        ctx.globalAlpha = 0.2 + 0.25 * pulse;
        ctx.fillRect(dx + 5, dy + 6, 22, 14);
        ctx.globalAlpha = 0.9;
        const scanY = dy + 7 + (Math.floor(time * 14) % 10);
        ctx.fillStyle = PALETTE.WHITE;
        ctx.fillRect(dx + 7, scanY, 16, 1);
        ctx.fillStyle = PALETTE.NEON_CYAN;
        ctx.fillRect(dx + 7, dy + 9, 10 + (Math.floor(time * 5) % 6), 2);
        ctx.fillRect(dx + 7, dy + 13, 6 + (Math.floor(time * 3) % 9), 2);
        ctx.restore();
        break;
      }

      case 'portal': {
        const sp = this.sprites.spritePortalFrame;
        const dx = Math.round(cx - sp.width * 0.5);
        const dy = bottomY - sp.height;
        const vcx = dx + Math.floor(sp.width * 0.5);
        const vcy = dy + Math.floor(sp.height * 0.52);

        // Animated swirling portal vortex behind/inside frame
        ctx.save();
        ctx.fillStyle = PALETTE.NEON_CYAN_DIM;
        ctx.globalAlpha = 0.35 + 0.2 * pulse;
        ctx.beginPath();
        ctx.ellipse(vcx, vcy, 13, 21, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = PALETTE.NEON_CYAN;
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        ctx.ellipse(vcx, vcy, 9 + Math.sin(time * 5) * 1.5, 16, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = PALETTE.NEON_MAGENTA;
        ctx.lineWidth = 1.5;
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        ctx.ellipse(
          vcx,
          vcy,
          5 + Math.cos(time * 6) * 1.2,
          10,
          0,
          time * 3,
          time * 3 + Math.PI * 1.4,
        );
        ctx.stroke();

        // Swirling pixel runes inside portal
        for (let k = 0; k < 5; k++) {
          const ang = time * 2.8 + (k * Math.PI * 2) / 5;
          const rx = Math.round(vcx + Math.cos(ang) * 8);
          const ry = Math.round(vcy + Math.sin(ang) * 14);
          ctx.fillStyle = k % 2 === 0 ? PALETTE.WHITE : PALETTE.NEON_CYAN;
          ctx.fillRect(rx, ry, 2, 2);
        }
        ctx.restore();

        ctx.drawImage(sp, dx, dy);
        break;
      }

      case 'chest': {
        const tier: ChestTier = item.chestTier ?? 'standard';
        const tierDef = CHEST_TIER_DEFS[tier] ?? CHEST_TIER_DEFS.standard;
        const pair = this.sprites.chestSprites[tier] ?? this.sprites.chestSprites.standard;
        const sp = item.used ? pair.open : pair.closed;

        // v6.0 Orbital drop-pod rapid descent, bright landing beam & squash-bounce touchdown
        let dropOffsetY = 0;
        let scaleX = 1;
        let scaleY = 1;
        let isDropping = false;
        let beaconVisibility = 1;

        if (item.isDropPod && (item.dropAnimTimer ?? 0) > 0) {
          isDropping = true;
          const dur = Math.max(0.05, item.dropAnimDuration ?? 0.55);
          const rem = Math.max(0, item.dropAnimTimer ?? 0);
          const p = 1 - Math.min(1, rem / dur);
          const impactPhase = 0.68;

          if (p < impactPhase) {
            const ft = p / impactPhase;
            // Rapidly accelerating orbital vertical descent
            dropOffsetY = -Math.round((1 - ft * ft) * 215);
            scaleX = 0.82 + 0.08 * ft;
            scaleY = 1.26 - 0.08 * ft;
            beaconVisibility = 0.25 * ft;

            // Bright orbital drop beam & shrinking ground lock reticle
            ctx.save();
            const beamHalfW = Math.max(3, Math.round(13 - ft * 6));
            ctx.fillStyle = tierDef.accentColor;
            ctx.globalAlpha = 0.22 + 0.24 * ft;
            ctx.fillRect(cx - beamHalfW, bottomY - 260, beamHalfW * 2, 262);

            const innerW = Math.max(2, Math.round(beamHalfW * 0.45));
            ctx.fillStyle = tierDef.glowColor;
            ctx.globalAlpha = 0.48 + 0.35 * ft;
            ctx.fillRect(cx - innerW, bottomY - 260, innerW * 2, 262);

            ctx.fillStyle = PALETTE.WHITE;
            ctx.globalAlpha = 0.65 + 0.3 * ft;
            ctx.fillRect(cx - 1, bottomY - 260, 2, 262);

            // Ground landing reticle converging at bottomY
            const retR = Math.max(8, Math.round(28 - ft * 16));
            ctx.strokeStyle = tierDef.accentColor;
            ctx.globalAlpha = 0.5 + 0.45 * ft;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.ellipse(cx, bottomY - 1, retR, Math.max(3, Math.round(retR * 0.28)), 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          } else {
            // Touchdown squash & elastic hop bounce
            const lt = (p - impactPhase) / (1 - impactPhase);
            beaconVisibility = 0.35 + 0.65 * lt;

            if (lt < 0.36) {
              const sq = Math.sin((lt / 0.36) * Math.PI);
              scaleX = 1 + 0.3 * sq;
              scaleY = 1 - 0.26 * sq;
            } else {
              const bt = (lt - 0.36) / 0.64;
              const hop = Math.sin(bt * Math.PI);
              dropOffsetY = -Math.round(hop * 5);
              scaleX = 1 - 0.08 * hop;
              scaleY = 1 + 0.1 * hop;
            }

            // Dissipating impact flare & narrowing drop beam echo
            const fade = 1 - lt;
            ctx.save();
            const beamW = Math.max(2, Math.round(12 * fade));
            ctx.fillStyle = tierDef.glowColor;
            ctx.globalAlpha = 0.45 * fade;
            ctx.fillRect(cx - Math.floor(beamW * 0.5), bottomY - 220, beamW, 220);

            ctx.fillStyle = PALETTE.WHITE;
            ctx.globalAlpha = 0.6 * fade * fade;
            ctx.beginPath();
            ctx.ellipse(cx, bottomY - 2, 14 + lt * 22, 4 + lt * 3, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        // v6.0 Tier-scaled vertical rarity light beacon/pillar BEHIND closed unused chest
        if (!item.used && beaconVisibility > 0.04) {
          this.renderChestRarityBeacon(ctx, tier, cx, bottomY + dropOffsetY, sp.height, time, pulse, beaconVisibility);
        }

        // Draw chest sprite (with drop-pod transform when active, pixel-exact integer draw when resting)
        const dx = Math.round(cx - sp.width * 0.5);
        const dy = bottomY - sp.height + dropOffsetY;
        if (isDropping) {
          ctx.save();
          ctx.translate(cx, bottomY + dropOffsetY);
          ctx.scale(scaleX, scaleY);
          ctx.drawImage(sp, -Math.round(sp.width * 0.5), -sp.height);
          ctx.restore();
        } else {
          ctx.drawImage(sp, dx, dy);
        }

        // Live animated chest face highlights & foreground orbiting sparks when closed
        if (!item.used && !isDropping) {
          ctx.save();
          if (tier === 'supply') {
            // Subtle olive-green nano-med core pulse
            ctx.fillStyle = '#A8D8B9';
            ctx.globalAlpha = 0.25 + 0.35 * pulse;
            ctx.fillRect(cx - 3, dy + 11, 6, 4);
            ctx.fillStyle = PALETTE.ACID_GREEN;
            ctx.globalAlpha = 0.45 + 0.35 * pulse;
            ctx.fillRect(cx - 1, dy + 12, 2, 2);
          } else if (tier === 'standard') {
            // Crisp neon cyan visor scan core & circuit shimmer
            ctx.fillStyle = PALETTE.NEON_CYAN;
            ctx.globalAlpha = 0.35 + 0.45 * pulse;
            ctx.fillRect(dx + 4, dy + 10, sp.width - 8, 2);
            const scanX = cx - 4 + (Math.floor(time * 14) % 7);
            ctx.fillStyle = PALETTE.WHITE;
            ctx.globalAlpha = 0.85;
            ctx.fillRect(scanX, dy + 12, 2, 2);
          } else if (tier === 'golden') {
            // Radiant golden lock pulse + shimmering corner rivet glints
            ctx.fillStyle = '#FFE066';
            ctx.globalAlpha = 0.42 + 0.48 * pulse;
            ctx.fillRect(dx + 4, dy + 11, sp.width - 8, 2);
            ctx.fillStyle = PALETTE.WHITE;
            ctx.globalAlpha = 0.75 + 0.25 * pulse;
            ctx.fillRect(cx - 2, dy + 11, 4, 3);
            // Twin alternating gold rivet sparkles
            const glintPhase = Math.floor(time * 5) % 4;
            const gx = glintPhase < 2 ? dx + 5 : dx + sp.width - 6;
            const gy = glintPhase % 2 === 0 ? dy + 7 : dy + sp.height - 6;
            ctx.fillStyle = PALETTE.WHITE;
            ctx.globalAlpha = 0.9;
            ctx.fillRect(gx - 2, gy, 5, 1);
            ctx.fillRect(gx, gy - 2, 1, 5);
          } else {
            // Epic: intense pulsing magenta-violet core + crackling floating energy arcs + orbiting sparks
            const fastPulse = 0.5 + 0.5 * Math.sin(time * 11);
            ctx.fillStyle = '#FF2A85';
            ctx.globalAlpha = 0.5 + 0.45 * fastPulse;
            ctx.fillRect(dx + 5, dy + 12, sp.width - 10, 2);
            ctx.fillStyle = PALETTE.WHITE;
            ctx.globalAlpha = 0.85 + 0.15 * fastPulse;
            ctx.fillRect(cx - 2, dy + 11, 4, 4);

            // Crackling magenta-violet floating arcs flanking vault
            ctx.strokeStyle = fastPulse > 0.5 ? '#FF2A85' : '#D45BFF';
            ctx.lineWidth = 1.2;
            ctx.globalAlpha = 0.78;
            for (const side of [-1, 1] as const) {
              const ax = cx + side * 17;
              const ayTop = dy + 4 + Math.round(Math.sin(time * 14 + side) * 2);
              const ayBot = dy + sp.height - 4;
              const jx = Math.round(Math.sin(time * 42 + side * 3) * 2.5);
              ctx.beginPath();
              ctx.moveTo(ax, ayTop);
              ctx.lineTo(ax + side * 2 + jx, Math.round((ayTop + ayBot) * 0.5));
              ctx.lineTo(ax, ayBot);
              ctx.stroke();
            }

            // Orbiting magenta-violet plasma sparks around the epic vault
            for (let k = 0; k < 5; k++) {
              const ang = time * 3.8 + (k * Math.PI * 2) / 5;
              const ox = Math.round(cx + Math.cos(ang) * 19);
              const oy = Math.round(dy + sp.height * 0.48 + Math.sin(ang) * 9);
              ctx.fillStyle = k % 3 === 0 ? PALETTE.WHITE : k % 2 === 0 ? '#FF2A85' : '#D45BFF';
              ctx.globalAlpha = 0.85;
              ctx.fillRect(ox - 1, oy - 1, 2, 2);
            }
          }
          ctx.restore();
        }
        break;
      }

      case 'altar': {
        const sp = this.sprites.spriteAltar;
        const dx = Math.round(cx - sp.width * 0.5);
        const dy = bottomY - sp.height;
        ctx.drawImage(sp, dx, dy);

        if (!item.used) {
          const holoColor =
            item.abilityId === 'phase_dash' ? PALETTE.NEON_MAGENTA : PALETTE.NEON_CYAN;
          const bob = Math.round(Math.sin(time * 3.8) * 3);
          const hy = dy - 12 + bob;

          // Projection light cone
          ctx.save();
          ctx.fillStyle = holoColor;
          ctx.globalAlpha = 0.14 + 0.1 * pulse;
          ctx.beginPath();
          ctx.moveTo(cx - 8, dy + 6);
          ctx.lineTo(cx + 8, dy + 6);
          ctx.lineTo(cx + 14, hy - 4);
          ctx.lineTo(cx - 14, hy - 4);
          ctx.closePath();
          ctx.fill();

          // Floating pixel hologram icon
          ctx.globalAlpha = 0.92;
          if (item.abilityId === 'thruster_jump') {
            // Double-chevron cyber wings / thruster jump glyph
            px(ctx, cx - 1, hy - 5, 2, 2, PALETTE.WHITE);
            px(ctx, cx - 3, hy - 3, 2, 2, holoColor);
            px(ctx, cx + 1, hy - 3, 2, 2, holoColor);
            px(ctx, cx - 5, hy - 1, 2, 2, holoColor);
            px(ctx, cx + 3, hy - 1, 2, 2, holoColor);

            px(ctx, cx - 1, hy + 1, 2, 2, PALETTE.WHITE);
            px(ctx, cx - 4, hy + 3, 3, 2, holoColor);
            px(ctx, cx + 1, hy + 3, 3, 2, holoColor);
            px(ctx, cx - 7, hy + 5, 3, 2, PALETTE.NEON_AMBER);
            px(ctx, cx + 4, hy + 5, 3, 2, PALETTE.NEON_AMBER);
          } else if (item.abilityId === 'phase_dash') {
            // Triple phase-dash chevrons >>>
            for (let g = 0; g < 3; g++) {
              const gx = cx - 6 + g * 5;
              const c = g === 2 ? PALETTE.WHITE : g === 1 ? PALETTE.NEON_CYAN : holoColor;
              px(ctx, gx, hy - 4, 2, 2, c);
              px(ctx, gx + 2, hy - 2, 2, 2, c);
              px(ctx, gx + 3, hy, 2, 2, c);
              px(ctx, gx + 2, hy + 2, 2, 2, c);
              px(ctx, gx, hy + 4, 2, 2, c);
            }
          } else {
            // Cyber diamond rune
            px(ctx, cx - 1, hy - 5, 2, 10, holoColor);
            px(ctx, cx - 5, hy - 1, 10, 2, holoColor);
            px(ctx, cx - 3, hy - 3, 6, 6, PALETTE.WHITE);
          }
          ctx.restore();
        }
        break;
      }

      case 'shop_item': {
        const sp = this.sprites.spriteShopPedestal;
        const dx = Math.round(cx - sp.width * 0.5);
        const dy = bottomY - sp.height;
        ctx.drawImage(sp, dx, dy);

        if (!item.used) {
          const bob = Math.round(Math.sin(time * 4.2 + item.x * 0.05) * 2.5);
          const hy = dy - 7 + bob;
          const accent = item.healAmount
            ? PALETTE.ACID_GREEN
            : item.weaponUpgradeId
              ? PALETTE.NEON_AMBER
              : PALETTE.NEON_CYAN;

          ctx.save();
          ctx.fillStyle = accent;
          ctx.globalAlpha = 0.16 + 0.1 * pulse;
          ctx.fillRect(cx - 8, hy - 4, 16, 14);
          ctx.globalAlpha = 0.95;
          // Holographic cyber chip card
          px(ctx, cx - 5, hy - 4, 10, 10, PALETTE.STEEL_DARK);
          px(ctx, cx - 5, hy - 4, 10, 1, accent);
          px(ctx, cx - 5, hy + 5, 10, 1, accent);
          px(ctx, cx - 5, hy - 4, 1, 10, accent);
          px(ctx, cx + 4, hy - 4, 1, 10, accent);
          px(ctx, cx - 2, hy - 1, 4, 4, accent);
          px(ctx, cx - 1, hy, 2, 2, PALETTE.WHITE);
          ctx.restore();
        }
        break;
      }

      case 'heal_pod': {
        const sp = item.used ? this.sprites.spriteHealPodEmpty : this.sprites.spriteHealPodFull;
        const dx = Math.round(cx - sp.width * 0.5);
        const dy = bottomY - sp.height;
        ctx.drawImage(sp, dx, dy);

        if (!item.used) {
          ctx.save();
          ctx.fillStyle = PALETTE.ACID_GREEN;
          ctx.globalAlpha = 0.2 + 0.2 * pulse;
          ctx.fillRect(dx + 6, dy + 8, sp.width - 12, sp.height - 16);
          // Rising nano bubbles
          const by1 = dy + 28 - (Math.floor(time * 16) % 18);
          const by2 = dy + 28 - (Math.floor(time * 12 + 9) % 18);
          ctx.globalAlpha = 0.9;
          ctx.fillStyle = PALETTE.WHITE;
          ctx.fillRect(cx - 3, by1, 2, 2);
          ctx.fillRect(cx + 2, by2, 2, 2);
          ctx.restore();
        }
        break;
      }

      case 'cursed_chest': {
        const sp = item.used ? this.sprites.spriteCursedChestOpen : this.sprites.spriteCursedChestClosed;
        const dx = Math.round(cx - sp.width * 0.5);
        const dy = bottomY - sp.height;

        if (!item.used) {
          // Ominous swirling purple-crimson corrupted aura behind chest
          ctx.save();
          ctx.fillStyle = PALETTE.REFINERY_PURPLE;
          ctx.globalAlpha = 0.16 + 0.14 * pulse;
          ctx.beginPath();
          ctx.ellipse(cx, bottomY - 12, 20 + pulse * 3, 14 + pulse * 2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = PALETTE.SPIRE_CRIMSON;
          ctx.globalAlpha = 0.45 + 0.35 * pulse;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.restore();
        }

        ctx.drawImage(sp, dx, dy);

        if (!item.used) {
          // Glitching crimson-violet pixel scanlines & corrupted lock flare
          ctx.save();
          ctx.fillStyle = PALETTE.SPIRE_CRIMSON;
          ctx.globalAlpha = 0.5 + 0.45 * pulse;
          ctx.fillRect(dx + 4, dy + 11, sp.width - 8, 2);
          ctx.fillStyle = PALETTE.WHITE;
          ctx.fillRect(cx - 1, dy + 10, 2, 4);
          for (let g = 0; g < 3; g++) {
            const gy = dy + 4 + ((Math.floor(time * 26) * 5 + g * 7) % 18);
            const gw = 6 + ((g * 5 + Math.floor(time * 19)) % 12);
            const gx = cx - Math.floor(gw * 0.5) + Math.round(Math.sin(time * 48 + g * 2) * 8);
            ctx.fillStyle = g % 2 === 0 ? PALETTE.SPIRE_CRIMSON : PALETTE.REFINERY_PURPLE;
            ctx.globalAlpha = 0.72;
            ctx.fillRect(gx, gy, gw, 1);
          }
          ctx.restore();
        }
        break;
      }

      case 'trial_obelisk': {
        const sp = this.sprites.spriteTrialObelisk;
        const dx = Math.round(cx - sp.width * 0.5);
        const dy = bottomY - sp.height;
        const isCompleted = Boolean(item.trialCompleted || item.used);
        const isActive = Boolean(item.trialActive && !isCompleted);
        const runeColor = isCompleted
          ? PALETTE.NEON_CYAN
          : isActive
            ? PALETTE.SPIRE_CRIMSON
            : PALETTE.SPIRE_GOLD;

        // Intense obelisk energy column halo
        ctx.save();
        ctx.fillStyle = runeColor;
        ctx.globalAlpha = isActive ? 0.22 + 0.18 * pulse : isCompleted ? 0.1 : 0.14 + 0.1 * pulse;
        ctx.fillRect(cx - 12, dy - 8, 24, sp.height + 8);
        ctx.restore();

        ctx.drawImage(sp, dx, dy);

        // Animated glowing crimson-gold cybernetic challenge runes
        ctx.save();
        const fastPulse = 0.5 + 0.5 * Math.sin(time * (isActive ? 14 : 5.5));
        ctx.fillStyle = isActive && fastPulse > 0.55 ? PALETTE.WHITE : runeColor;
        ctx.globalAlpha = isCompleted ? 0.55 : 0.78 + 0.22 * fastPulse;
        ctx.fillRect(cx - 2, dy + 10, 4, 24);
        ctx.fillRect(cx - 6, dy + 16, 12, 2);
        ctx.fillRect(cx - 5, dy + 24, 10, 2);

        // Floating apex diamond sigil
        const bob = Math.round(Math.sin(time * (isActive ? 7 : 3.4)) * 2.5);
        const ay = dy - 6 + bob;
        ctx.fillStyle = runeColor;
        ctx.fillRect(cx - 3, ay - 1, 6, 4);
        ctx.fillRect(cx - 1, ay - 3, 2, 8);
        ctx.fillStyle = PALETTE.WHITE;
        ctx.fillRect(cx - 1, ay, 2, 2);

        if (isActive) {
          // Orbiting combat trial warning sparks
          for (let k = 0; k < 4; k++) {
            const ang = time * 5.2 + (k * Math.PI) / 2;
            const sx = Math.round(cx + Math.cos(ang) * 14);
            const sy = Math.round(dy + 22 + Math.sin(ang) * 6);
            ctx.fillStyle = k % 2 === 0 ? PALETTE.SPIRE_CRIMSON : PALETTE.SPIRE_GOLD;
            ctx.fillRect(sx - 1, sy - 1, 2, 2);
          }
        }
        ctx.restore();
        break;
      }

      case 'weapon_anvil': {
        const sp = this.sprites.spriteWeaponAnvil;
        const dx = Math.round(cx - sp.width * 0.5);
        const dy = bottomY - sp.height;

        // Warm amber plasma forge glow behind anvil
        ctx.save();
        ctx.fillStyle = PALETTE.NEON_AMBER;
        ctx.globalAlpha = item.used ? 0.08 : 0.16 + 0.14 * pulse;
        ctx.beginPath();
        ctx.ellipse(cx, bottomY - 14, 22 + pulse * 3, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.drawImage(sp, dx, dy);

        // Pulsing amber plasma runes + rising forge embers
        ctx.save();
        ctx.fillStyle = item.used ? PALETTE.NEON_AMBER_DIM : PALETTE.SPIRE_GOLD;
        ctx.globalAlpha = item.used ? 0.45 : 0.72 + 0.28 * pulse;
        ctx.fillRect(cx - 8, dy + 9, 16, 2);
        ctx.fillRect(cx - 3, dy + 15, 6, 4);
        if (!item.used) {
          ctx.fillStyle = PALETTE.WHITE;
          ctx.fillRect(cx - 2, dy + 16, 4, 2);
          for (let s = 0; s < 4; s++) {
            const cycle = (time * 1.4 + s * 0.27) % 1;
            const ex = Math.round(cx - 10 + s * 7 + Math.sin(time * 5 + s) * 2);
            const ey = Math.round(dy + 8 - cycle * 18);
            ctx.fillStyle = s % 2 === 0 ? PALETTE.SPIRE_GOLD : PALETTE.NEON_AMBER;
            ctx.globalAlpha = (1 - cycle) * 0.9;
            ctx.fillRect(ex, ey, 2, 2);
          }
        }
        ctx.restore();
        break;
      }

      case 'stage_portal': {
        const sp = this.sprites.spriteStagePortalFrame;
        const dx = Math.round(cx - sp.width * 0.5);
        const dy = bottomY - sp.height;
        const vcx = dx + Math.floor(sp.width * 0.5);
        const vcy = dy + Math.floor(sp.height * 0.52);

        // Act-colored grand inter-stage dimensional warp gate
        const primary =
          item.targetAct === 2
            ? PALETTE.ACID_GREEN
            : item.targetAct === 3
              ? PALETTE.SPIRE_GOLD
              : PALETTE.NEON_CYAN;
        const secondary =
          item.targetAct === 2
            ? PALETTE.REFINERY_PURPLE
            : item.targetAct === 3
              ? PALETTE.SPIRE_CRIMSON
              : PALETTE.NEON_MAGENTA;

        ctx.save();
        // Outer warp aura
        ctx.fillStyle = secondary;
        ctx.globalAlpha = 0.22 + 0.14 * pulse;
        ctx.beginPath();
        ctx.ellipse(vcx, vcy, 20 + pulse * 2, 27 + pulse * 2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Swirling dimensional rings
        ctx.fillStyle = primary;
        ctx.globalAlpha = 0.34 + 0.18 * pulse;
        ctx.beginPath();
        ctx.ellipse(vcx, vcy, 15, 22, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = primary;
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.ellipse(vcx, vcy, 12 + Math.sin(time * 5) * 1.6, 19, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = secondary;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(vcx, vcy, 8 + Math.cos(time * 6) * 1.4, 13, 0, time * 3.5, time * 3.5 + Math.PI * 1.5);
        ctx.stroke();

        ctx.strokeStyle = PALETTE.WHITE;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(vcx, vcy, 4 + Math.sin(time * 8) * 0.8, 7, 0, -time * 4.5, -time * 4.5 + Math.PI * 1.2);
        ctx.stroke();

        // Swirling warp runes
        for (let k = 0; k < 7; k++) {
          const ang = time * 3.2 + (k * Math.PI * 2) / 7;
          const rx = Math.round(vcx + Math.cos(ang) * 11);
          const ry = Math.round(vcy + Math.sin(ang) * 17);
          ctx.fillStyle = k % 3 === 0 ? PALETTE.WHITE : k % 3 === 1 ? primary : secondary;
          ctx.fillRect(rx - 1, ry - 1, 2, 2);
        }
        ctx.restore();

        ctx.drawImage(sp, dx, dy);

        // Act-colored pylon crystal highlights on top of frame
        ctx.save();
        ctx.fillStyle = primary;
        ctx.globalAlpha = 0.8 + 0.2 * pulse;
        ctx.fillRect(dx + 8, dy + 14, 2, 34);
        ctx.fillRect(dx + sp.width - 10, dy + 14, 2, 34);
        ctx.fillRect(vcx - 5, dy + 4, 10, 3);
        ctx.fillStyle = PALETTE.WHITE;
        ctx.fillRect(vcx - 2, dy + 5, 4, 1);
        ctx.restore();
        break;
      }
    }

    // Highlighted pulsing pixel corner brackets (crisp HiDPI prompt capsules are rendered by HighDpiOverlay)
    const alwaysHighlightable =
      item.type === 'terminal' || item.type === 'portal' || item.type === 'stage_portal';
    if (highlighted && (!item.used || alwaysHighlightable)) {
      const topY =
        Math.round(item.y) -
        (item.type === 'altar' || item.type === 'trial_obelisk' || item.type === 'stage_portal'
          ? 18
          : 6);
      const halfW = Math.max(14, Math.round(item.w * 0.5) + 4);
      const bracketColor =
        item.type === 'chest'
          ? (CHEST_TIER_DEFS[item.chestTier ?? 'standard']?.accentColor ?? PALETTE.NEON_CYAN)
          : item.type === 'portal' || item.type === 'terminal'
            ? PALETTE.NEON_CYAN
            : item.type === 'cursed_chest'
              ? PALETTE.SPIRE_CRIMSON
              : item.type === 'stage_portal'
                ? PALETTE.SPIRE_GOLD
                : PALETTE.NEON_AMBER;

      ctx.save();
      ctx.fillStyle = bracketColor;
      ctx.globalAlpha = 0.75 + 0.25 * pulse;
      // Top-left & top-right pixel corner brackets
      ctx.fillRect(cx - halfW, topY, 5, 1);
      ctx.fillRect(cx - halfW, topY, 1, 5);
      ctx.fillRect(cx + halfW - 5, topY, 5, 1);
      ctx.fillRect(cx + halfW - 1, topY, 1, 5);
      // Subtle bottom-left & bottom-right pixel corner ticks framing base
      ctx.fillRect(cx - halfW, bottomY - 1, 4, 1);
      ctx.fillRect(cx - halfW, bottomY - 4, 1, 4);
      ctx.fillRect(cx + halfW - 4, bottomY - 1, 4, 1);
      ctx.fillRect(cx + halfW - 1, bottomY - 4, 1, 4);
      ctx.restore();
    }
  }

  /**
   * v6.0 Renders a tier-scaled vertical rarity light beacon/pillar behind closed unused chests.
   */
  private renderChestRarityBeacon(
    ctx: CanvasRenderingContext2D,
    tier: ChestTier,
    cx: number,
    bottomY: number,
    spriteH: number,
    time: number,
    pulse: number,
    visibility: number,
  ): void {
    const def = CHEST_TIER_DEFS[tier] ?? CHEST_TIER_DEFS.standard;
    ctx.save();

    if (tier === 'supply') {
      // Tier I: Subtle faint olive-sage ground glow & low mist shimmer
      ctx.fillStyle = def.glowColor;
      ctx.globalAlpha = (0.11 + 0.06 * pulse) * visibility;
      ctx.fillRect(cx - 10, bottomY - spriteH - 12, 20, spriteH + 12);
      ctx.fillStyle = def.accentColor;
      ctx.globalAlpha = (0.18 + 0.08 * pulse) * visibility;
      ctx.beginPath();
      ctx.ellipse(cx, bottomY - 2, 16, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (tier === 'standard') {
      // Tier II: Crisp cyan shimmer pillar + rising cyber data flecks
      const beamH = 48;
      ctx.fillStyle = def.accentColor;
      ctx.globalAlpha = (0.13 + 0.08 * pulse) * visibility;
      ctx.fillRect(cx - 11, bottomY - beamH, 22, beamH);
      ctx.fillStyle = def.glowColor;
      ctx.globalAlpha = (0.2 + 0.12 * pulse) * visibility;
      ctx.fillRect(cx - 5, bottomY - beamH + 6, 10, beamH - 6);
      ctx.fillStyle = PALETTE.WHITE;
      ctx.globalAlpha = (0.18 + 0.14 * pulse) * visibility;
      ctx.fillRect(cx - 1, bottomY - beamH + 10, 2, beamH - 10);

      for (let i = 0; i < 3; i++) {
        const cycle = (time * 0.85 + i * 0.34) % 1;
        const my = Math.round(bottomY - 8 - cycle * (beamH - 10));
        const mx = Math.round(cx + Math.sin(time * 3.5 + i * 2.1) * 7);
        ctx.fillStyle = i === 0 ? PALETTE.WHITE : def.accentColor;
        ctx.globalAlpha = (1 - cycle) * 0.78 * visibility;
        ctx.fillRect(mx, my, 2, 2);
      }
      ctx.restore();
      return;
    }

    if (tier === 'golden') {
      // Tier III: Tall radiant amber-gold light beam + rising golden sparkle motes
      const beamH = 78;
      ctx.fillStyle = def.accentColor;
      ctx.globalAlpha = (0.14 + 0.09 * pulse) * visibility;
      ctx.fillRect(cx - 15, bottomY - beamH, 30, beamH);
      ctx.fillStyle = def.glowColor;
      ctx.globalAlpha = (0.24 + 0.14 * pulse) * visibility;
      ctx.fillRect(cx - 8, bottomY - beamH + 4, 16, beamH - 4);
      ctx.fillStyle = PALETTE.WHITE;
      ctx.globalAlpha = (0.3 + 0.18 * pulse) * visibility;
      ctx.fillRect(cx - 2, bottomY - beamH + 8, 4, beamH - 8);

      // Base golden ground aura
      ctx.fillStyle = def.accentColor;
      ctx.globalAlpha = (0.25 + 0.14 * pulse) * visibility;
      ctx.beginPath();
      ctx.ellipse(cx, bottomY - 2, 20 + pulse * 2, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rising golden shimmer sparks
      for (let i = 0; i < 5; i++) {
        const cycle = (time * 0.95 + i * 0.21) % 1;
        const my = Math.round(bottomY - 8 - cycle * (beamH - 8));
        const mx = Math.round(cx + Math.sin(time * 4.2 + i * 1.9) * 11);
        ctx.fillStyle = i % 2 === 0 ? PALETTE.WHITE : def.glowColor;
        ctx.globalAlpha = (1 - cycle) * 0.9 * visibility;
        ctx.fillRect(mx, my, 2, 2);
      }
      ctx.restore();
      return;
    }

    // Tier IV (epic): Dramatic towering pulsing magenta-violet electric light column + rising cross stars
    const beamH = 108;
    const fastPulse = 0.5 + 0.5 * Math.sin(time * 9.5);
    ctx.fillStyle = def.glowColor;
    ctx.globalAlpha = (0.16 + 0.11 * fastPulse) * visibility;
    ctx.fillRect(cx - 19, bottomY - beamH, 38, beamH);
    ctx.fillStyle = def.accentColor;
    ctx.globalAlpha = (0.26 + 0.16 * fastPulse) * visibility;
    ctx.fillRect(cx - 10, bottomY - beamH + 4, 20, beamH - 4);
    ctx.fillStyle = PALETTE.WHITE;
    ctx.globalAlpha = (0.38 + 0.22 * fastPulse) * visibility;
    ctx.fillRect(cx - 3, bottomY - beamH + 8, 6, beamH - 8);

    // Pulsing obsidian-magenta ground energy ring
    ctx.fillStyle = def.accentColor;
    ctx.globalAlpha = (0.28 + 0.16 * fastPulse) * visibility;
    ctx.beginPath();
    ctx.ellipse(cx, bottomY - 2, 24 + fastPulse * 3, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = def.glowColor;
    ctx.globalAlpha = (0.6 + 0.3 * fastPulse) * visibility;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Jagged electric lightning filaments climbing the epic light pillar
    ctx.strokeStyle = fastPulse > 0.5 ? PALETTE.WHITE : def.glowColor;
    ctx.lineWidth = 1.1;
    ctx.globalAlpha = (0.55 + 0.3 * fastPulse) * visibility;
    for (let s = -1; s <= 1; s += 2) {
      ctx.beginPath();
      for (let seg = 0; seg <= 5; seg++) {
        const py = bottomY - 12 - seg * ((beamH - 22) / 5);
        const jx =
          seg === 0 || seg === 5
            ? s * 8
            : s * 8 + Math.sin(time * 32 + seg * 3.1 + s) * 4.5;
        if (seg === 0) ctx.moveTo(cx + jx, py);
        else ctx.lineTo(cx + jx, py);
      }
      ctx.stroke();
    }

    // Rising magenta-white cross sparkles up the column
    for (let i = 0; i < 6; i++) {
      const cycle = (time * 1.1 + i * 0.17) % 1;
      const my = Math.round(bottomY - 10 - cycle * (beamH - 12));
      const mx = Math.round(cx + Math.sin(time * 5 + i * 1.6) * 14);
      ctx.fillStyle = i % 3 === 0 ? PALETTE.WHITE : i % 2 === 0 ? def.accentColor : def.glowColor;
      ctx.globalAlpha = (1 - cycle) * 0.95 * visibility;
      ctx.fillRect(mx - 1, my, 3, 1);
      ctx.fillRect(mx, my - 1, 1, 3);
    }

    ctx.restore();
  }
}
