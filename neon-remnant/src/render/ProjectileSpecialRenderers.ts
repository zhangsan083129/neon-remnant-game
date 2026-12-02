import {
  FROST_MATRIX_CONFIG,
  GRAVITY_WELL_CONFIG,
  PALETTE,
} from '../core/Config';
import type {
  ProjectileEntity,
} from '../types/game';
import { renderCountdownCircle } from './TelegraphWorldRenderer';

export function renderSpecialProjectileKind(
  ctx: CanvasRenderingContext2D,
  proj: ProjectileEntity,
  cx: number,
  cy: number,
  time: number,
): void {
  switch (proj.kind) {
    case 'turret_plasma': {
      const angle = Math.atan2(proj.vy, proj.vx);
      const pulse = 0.5 + 0.5 * Math.sin(time * 36);
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.fillStyle = proj.color || PALETTE.REFINERY_PURPLE;
      ctx.globalAlpha = 0.34 + 0.14 * pulse;
      ctx.fillRect(-13, -4, 20, 8);
      ctx.globalAlpha = 0.96;
      ctx.fillStyle = proj.color || PALETTE.NEON_MAGENTA;
      ctx.fillRect(-7, -3, 14, 6);
      ctx.fillStyle = PALETTE.NEON_CYAN;
      ctx.fillRect(-4, -2, 10, 4);
      ctx.fillStyle = PALETTE.WHITE;
      ctx.fillRect(-3, -1, 8, 2);
      break;
    }

    case 'gravity_orb': {
      const pulse = 0.5 + 0.5 * Math.sin(time * 18);
      const r = Math.max(6, Math.min(proj.w, proj.h) * 0.5);
      ctx.fillStyle = PALETTE.REFINERY_PURPLE;
      ctx.globalAlpha = 0.28 + 0.14 * pulse;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 5 + pulse * 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#C985FF';
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 2, time * 5, time * 5 + Math.PI * 1.45);
      ctx.stroke();

      ctx.fillStyle = '#1B0B33';
      ctx.globalAlpha = 0.96;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.82, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = PALETTE.REFINERY_PURPLE;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = PALETTE.WHITE;
      ctx.fillRect(Math.round(cx - 2), Math.round(cy - 2), 4, 4);
      break;
    }

    case 'gravity_well': {
      // v7.0 Unified Circle Visual Language: fixed outer boundary + swirling pull lines + bright pre-collapse contraction cue
      const rad = proj.ringRadius ?? Math.max(16, Math.min(proj.w, proj.h) * 0.5);
      const delay = proj.delayTimer ?? 0;
      const pulse = 0.5 + 0.5 * Math.sin(time * (delay > 0 ? 22 : 10));
      const maxLife = proj.maxLife > 0 ? proj.maxLife : GRAVITY_WELL_CONFIG.ACTIVE_DURATION_SEC;
      const lifeRatio = Math.max(0.08, Math.min(1, proj.life / maxLife));

      if (delay > 0) {
        const castP = Math.max(
          0,
          Math.min(1, 1 - delay / GRAVITY_WELL_CONFIG.CAST_TELEGRAPH_SEC),
        );
        renderCountdownCircle(
          ctx,
          cx,
          cy,
          rad,
          castP,
          'contract',
          PALETTE.REFINERY_PURPLE,
          '#D49EFF',
          time,
        );
      } else {
        const collapseLeadSec = 0.45;
        const nearCollapse = proj.life <= collapseLeadSec;
        const collapseP = nearCollapse
          ? Math.max(0, Math.min(1, 1 - proj.life / collapseLeadSec))
          : 0;
        const collapseFlash = nearCollapse && Math.floor(time * (24 + collapseP * 28)) % 2 === 0;

        // Translucent deep singularity interior
        ctx.fillStyle = nearCollapse && collapseFlash ? '#4A187A' : PALETTE.REFINERY_PURPLE;
        ctx.globalAlpha = (0.16 + 0.08 * pulse + collapseP * 0.16) * Math.min(1, lifeRatio * 1.4);
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();

        // Crisp fixed outer boundary ring
        ctx.strokeStyle = collapseFlash ? PALETTE.WHITE : '#C985FF';
        ctx.globalAlpha = 0.78 + 0.22 * collapseP;
        ctx.lineWidth = nearCollapse ? 2 : 1.6;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.stroke();

        // Subtle swirling inward gravity pull streamlines (4 spiral arcs)
        ctx.lineCap = 'round';
        for (let a = 0; a < 4; a++) {
          const baseAng = time * (nearCollapse ? 5.2 : 2.6) + (a * Math.PI) / 2;
          ctx.strokeStyle = a % 2 === 0 ? '#D8A6FF' : PALETTE.REFINERY_PURPLE;
          ctx.globalAlpha = (0.42 + 0.28 * collapseP) * Math.min(1, lifeRatio * 1.3);
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          for (let s = 0; s <= 5; s++) {
            const u = s / 5;
            const sr = rad * (0.9 - u * 0.68);
            const sang = baseAng + u * 1.15;
            const sx = cx + Math.cos(sang) * sr;
            const sy = cy + Math.sin(sang) * sr;
            if (s === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.stroke();
        }

        // Smoothly contracting ambient pull wave
        const ambientFrac = 1 - ((time * 1.15) % 1);
        ctx.strokeStyle = PALETTE.REFINERY_PURPLE;
        ctx.globalAlpha = (1 - ambientFrac) * 0.55;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(4, rad * ambientFrac), 0, Math.PI * 2);
        ctx.stroke();

        // Central dark singularity core dot
        ctx.fillStyle = '#18082E';
        ctx.globalAlpha = 0.92;
        ctx.beginPath();
        ctx.arc(cx, cy, 4 + collapseP * 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = collapseFlash ? PALETTE.WHITE : '#D8A6FF';
        ctx.fillRect(Math.round(cx - 1), Math.round(cy - 1), 2, 2);

        // Bright flash contraction cue just before the 2.4s collapse pulse!
        if (nearCollapse) {
          const colR = Math.max(4, rad * (1 - collapseP * 0.88));
          ctx.strokeStyle = collapseFlash ? PALETTE.WHITE : PALETTE.NEON_MAGENTA;
          ctx.globalAlpha = 0.72 + 0.28 * collapseP;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(cx, cy, colR, 0, Math.PI * 2);
          ctx.stroke();

          // Implosion cross-glint signaling imminent collapse burst
          const arm = Math.round(5 + collapseP * 11);
          ctx.fillStyle = collapseFlash ? PALETTE.WHITE : '#E8B8FF';
          ctx.globalAlpha = 0.7 + 0.3 * collapseP;
          ctx.fillRect(Math.round(cx) - arm, Math.round(cy) - 1, arm * 2, 2);
          ctx.fillRect(Math.round(cx) - 1, Math.round(cy) - arm, 2, arm * 2);
        }
      }
      break;
    }

    case 'poison_canister': {
      const spin = time * 10 * (proj.vx >= 0 ? 1 : -1);
      const pulse = 0.5 + 0.5 * Math.sin(time * 26);
      ctx.translate(cx, cy);
      ctx.rotate(spin);

      // Deflectable toxic aura ring
      ctx.fillStyle = proj.isToxicCanister ? PALETTE.ACID_GREEN : PALETTE.REFINERY_PURPLE;
      ctx.globalAlpha = 0.28 + 0.2 * pulse;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();

      // Heavy armored bio-canister drum
      ctx.globalAlpha = 1;
      ctx.fillStyle = PALETTE.BLACK;
      ctx.fillRect(-7, -8, 14, 16);
      ctx.fillStyle = PALETTE.REFINERY_SLATE;
      ctx.fillRect(-6, -7, 12, 14);
      // Acid core window
      ctx.fillStyle = PALETTE.ACID_GREEN;
      ctx.fillRect(-4, -4, 8, 8);
      ctx.fillStyle = pulse > 0.5 ? PALETTE.WHITE : PALETTE.ACID_GREEN;
      ctx.fillRect(-2, -2, 4, 4);
      // Top & bottom crimson hazard caps
      ctx.fillStyle = PALETTE.SPIRE_CRIMSON;
      ctx.fillRect(-5, -7, 10, 2);
      ctx.fillRect(-5, 5, 10, 2);
      break;
    }

    case 'poison_geyser': {
      const x = Math.round(proj.x);
      const y = Math.round(proj.y);
      const w = Math.max(12, Math.round(proj.w));
      const h = Math.max(24, Math.round(proj.h));
      const baseY = y + h;
      const delay = proj.delayTimer ?? 0;

      if (delay > 0) {
        const warnPulse = 0.5 + 0.5 * Math.sin(time * 32);
        ctx.fillStyle = PALETTE.ACID_GREEN;
        ctx.globalAlpha = 0.35 + 0.4 * warnPulse;
        ctx.fillRect(x - 3, baseY - 6, w + 6, 6);
        ctx.fillStyle = PALETTE.WHITE;
        ctx.fillRect(x + 2, baseY - 3, Math.max(4, w - 4), 2);
        for (let b = 0; b < 3; b++) {
          const by = baseY - 4 - Math.floor((time * 42 + b * 7) % 14);
          ctx.fillStyle = PALETTE.ACID_GREEN;
          ctx.fillRect(x + 3 + b * Math.max(3, Math.floor((w - 6) / 3)), by, 2, 2);
        }
      } else {
        const lifeRatio = proj.maxLife > 0 ? Math.max(0.1, Math.min(1, proj.life / proj.maxLife)) : 1;
        const pulse = 0.5 + 0.5 * Math.sin(time * 40);
        ctx.fillStyle = PALETTE.REFINERY_PURPLE;
        ctx.globalAlpha = 0.28 * lifeRatio;
        ctx.fillRect(x - 4, y, w + 8, h);
        ctx.fillStyle = PALETTE.ACID_GREEN;
        ctx.globalAlpha = 0.9 * lifeRatio;
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = PALETTE.WHITE;
        ctx.globalAlpha = (0.75 + 0.25 * pulse) * lifeRatio;
        ctx.fillRect(Math.round(cx - Math.max(2, w * 0.2)), y + 2, Math.max(3, Math.round(w * 0.4)), h - 2);
        // Erupting bubbling foam crown
        ctx.fillStyle = PALETTE.ACID_GREEN;
        ctx.fillRect(x - 3, y - 3, w + 6, 5);
      }
      break;
    }

    case 'seraph_crescent': {
      const angle = proj.rotRad !== undefined ? proj.rotRad : Math.atan2(proj.vy, proj.vx);
      const halfW = Math.max(10, Math.min(proj.w, proj.h) * 0.5);
      const halfH = Math.max(16, Math.max(proj.w, proj.h) * 0.5);
      const lifeRatio = proj.maxLife > 0 ? Math.max(0.2, Math.min(1, proj.life / proj.maxLife)) : 1;

      ctx.translate(cx, cy);
      ctx.rotate(angle);

      const traceArc = (ox: number, leadX: number, backX: number, tipX: number, ry: number) => {
        ctx.beginPath();
        ctx.moveTo(ox + tipX, -ry);
        ctx.quadraticCurveTo(ox + leadX, 0, ox + tipX, ry);
        ctx.quadraticCurveTo(ox + backX, 0, ox + tipX, -ry);
        ctx.closePath();
      };

      ctx.fillStyle = PALETTE.SPIRE_CRIMSON;
      ctx.globalAlpha = 0.36 * lifeRatio;
      traceArc(-3, halfW + 4, -halfW * 0.45, -halfW * 0.9, halfH + 4);
      ctx.fill();

      ctx.fillStyle = proj.color || PALETTE.SPIRE_GOLD;
      ctx.globalAlpha = 0.95 * lifeRatio;
      traceArc(0, halfW + 2, -halfW * 0.15, -halfW * 0.65, halfH);
      ctx.fill();

      ctx.fillStyle = PALETTE.WHITE;
      ctx.globalAlpha = lifeRatio;
      traceArc(1.5, halfW + 2.5, halfW * 0.35, -halfW * 0.4, halfH * 0.85);
      ctx.fill();
      break;
    }

    case 'seraph_meteor': {
      const angle = Math.atan2(proj.vy, proj.vx);
      const pulse = 0.5 + 0.5 * Math.sin(time * 38);
      ctx.translate(cx, cy);
      ctx.rotate(angle);

      ctx.fillStyle = PALETTE.SPIRE_CRIMSON;
      ctx.globalAlpha = 0.34 + 0.16 * pulse;
      ctx.fillRect(-26, -6, 36, 12);

      ctx.fillStyle = PALETTE.SPIRE_GOLD;
      ctx.globalAlpha = 0.94;
      ctx.fillRect(-16, -4, 24, 8);
      ctx.fillRect(8, -2, 6, 4);

      ctx.fillStyle = PALETTE.WHITE;
      ctx.fillRect(-8, -2, 18, 4);
      break;
    }

    case 'seraph_judgment': {
      const x = Math.round(proj.x);
      const y = Math.round(proj.y);
      const w = Math.max(8, Math.round(proj.w));
      const h = Math.max(8, Math.round(proj.h));
      const delay = proj.delayTimer ?? 0;
      const pulse = 0.5 + 0.5 * Math.sin(time * 48);

      if (delay > 0) {
        // Razor crimson-gold dimensional cut telegraph warning line
        ctx.fillStyle = PALETTE.SPIRE_CRIMSON;
        ctx.globalAlpha = 0.25 + 0.3 * pulse;
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = pulse > 0.5 ? PALETTE.WHITE : PALETTE.SPIRE_GOLD;
        ctx.globalAlpha = 0.95;
        if (w >= h) {
          ctx.fillRect(x, Math.round(cy - 1), w, 2);
        } else {
          ctx.fillRect(Math.round(cx - 1), y, 2, h);
        }
      } else {
        // Blinding active Seraph dimensional judgment rend!
        const lifeRatio = proj.maxLife > 0 ? Math.max(0.1, Math.min(1, proj.life / proj.maxLife)) : 1;
        ctx.fillStyle = PALETTE.SPIRE_CRIMSON;
        ctx.globalAlpha = 0.42 * lifeRatio;
        ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
        ctx.fillStyle = PALETTE.SPIRE_GOLD;
        ctx.globalAlpha = 0.92 * lifeRatio;
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = PALETTE.WHITE;
        ctx.globalAlpha = lifeRatio;
        if (w >= h) {
          ctx.fillRect(x, Math.round(cy - Math.max(1, h * 0.25)), w, Math.max(2, Math.round(h * 0.5)));
        } else {
          ctx.fillRect(Math.round(cx - Math.max(1, w * 0.25)), y, Math.max(2, Math.round(w * 0.5)), h);
        }
      }
      break;
    }

    case 'phantom_wave': {
      // v5.0 Neon Blade Forge Mod: translucent cyber-cyan/magenta piercing phantom sword wave
      const dir = proj.facing ?? (proj.vx < 0 ? -1 : 1);
      const halfW = Math.max(8, proj.w * 0.5);
      const halfH = Math.max(14, proj.h * 0.5);
      const lifeRatio = proj.maxLife > 0 ? Math.max(0.15, Math.min(1, proj.life / proj.maxLife)) : 1;

      ctx.translate(cx, cy);
      ctx.scale(dir, 1);

      ctx.fillStyle = PALETTE.NEON_MAGENTA;
      ctx.globalAlpha = 0.35 * lifeRatio;
      ctx.beginPath();
      ctx.moveTo(-halfW, -halfH);
      ctx.quadraticCurveTo(halfW + 4, 0, -halfW, halfH);
      ctx.quadraticCurveTo(-halfW * 0.3, 0, -halfW, -halfH);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = proj.color || PALETTE.NEON_CYAN;
      ctx.globalAlpha = 0.85 * lifeRatio;
      ctx.beginPath();
      ctx.moveTo(-halfW * 0.5, -halfH * 0.92);
      ctx.quadraticCurveTo(halfW + 2, 0, -halfW * 0.5, halfH * 0.92);
      ctx.quadraticCurveTo(0, 0, -halfW * 0.5, -halfH * 0.92);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = PALETTE.WHITE;
      ctx.globalAlpha = 0.95 * lifeRatio;
      ctx.fillRect(Math.round(halfW * 0.35), -Math.round(halfH * 0.6), 2, Math.round(halfH * 1.2));
      break;
    }

    case 'plasma_wake': {
      // v5.0 Rail Hammer Forge Mod: roaring burning ground plasma strip
      const x = Math.round(proj.x);
      const y = Math.round(proj.y);
      const w = Math.max(14, Math.round(proj.w));
      const h = Math.max(6, Math.round(proj.h));
      const bottomY = y + h;
      const lifeRatio = proj.maxLife > 0 ? Math.max(0.15, Math.min(1, proj.life / proj.maxLife)) : 1;
      const pulse = 0.5 + 0.5 * Math.sin(time * 28 + x * 0.2);

      ctx.fillStyle = '#FF5500';
      ctx.globalAlpha = (0.3 + 0.16 * pulse) * lifeRatio;
      ctx.fillRect(x - 2, y - 4, w + 4, h + 5);

      ctx.fillStyle = PALETTE.NEON_AMBER;
      ctx.globalAlpha = 0.9 * lifeRatio;
      ctx.fillRect(x, bottomY - Math.max(4, Math.round(h * 0.65)), w, Math.max(4, Math.round(h * 0.65)));

      // Flickering fire tongues along the strip
      for (let sx = x + 2; sx < x + w - 4; sx += 6) {
        const fh = 3 + ((Math.floor(time * 22 + sx * 3) % 5));
        ctx.fillStyle = sx % 12 === 0 ? PALETTE.WHITE : PALETTE.SPIRE_GOLD;
        ctx.globalAlpha = 0.85 * lifeRatio;
        ctx.fillRect(sx, bottomY - h - fh + 4, 3, fh);
      }
      ctx.fillStyle = PALETTE.WHITE;
      ctx.globalAlpha = 0.85 * lifeRatio;
      ctx.fillRect(x + 2, bottomY - 2, Math.max(4, w - 4), 2);
      break;
    }

    case 'frost_ring': {
      // v7.0 Expanding ice ring rendered STRICTLY at proj.ringRadius matching ring-band collision shell!
      const r = Math.max(4, proj.ringRadius ?? Math.max(proj.w, proj.h) * 0.5);
      const bandHalf = proj.ringBandHalfWidth ?? FROST_MATRIX_CONFIG.RING_BAND_HALF_WIDTH_PX;
      const maxReach = FROST_MATRIX_CONFIG.RING_MAX_RADIUS_PX;
      const lifeRatio = proj.maxLife > 0 ? Math.max(0.12, Math.min(1, proj.life / proj.maxLife)) : 1;

      // Faint fixed max-reach reference boundary ring so full expansion reach is crystal-clear
      if (r < maxReach - 3) {
        ctx.strokeStyle = PALETTE.FROST_BLUE;
        ctx.globalAlpha = 0.24 * lifeRatio;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(cx, cy, maxReach, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Translucent frost ring-band collision zone matching [r - bandHalf/2 .. r + bandHalf/2]
      ctx.strokeStyle = PALETTE.FROST_BLUE;
      ctx.globalAlpha = 0.2 * lifeRatio;
      ctx.lineWidth = Math.max(4, bandHalf * 1.15);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      // Crisp primary expanding ice ring strictly at proj.ringRadius
      ctx.strokeStyle = PALETTE.FROST_BLUE;
      ctx.globalAlpha = 0.92 * lifeRatio;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      // Razor bright white leading crystal crest
      ctx.strokeStyle = PALETTE.WHITE;
      ctx.globalAlpha = 0.85 * lifeRatio;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(2, r + 1), 0, Math.PI * 2);
      ctx.stroke();

      // 6 rotating crystalline frost diamond facets pinned strictly to ringRadius
      ctx.fillStyle = PALETTE.WHITE;
      ctx.globalAlpha = 0.92 * lifeRatio;
      for (let f = 0; f < 6; f++) {
        const ang = time * 2.6 + (f * Math.PI) / 3;
        const fx = Math.round(cx + Math.cos(ang) * r);
        const fy = Math.round(cy + Math.sin(ang) * r);
        ctx.fillRect(fx - 1, fy - 1, 3, 3);
      }
      break;
    }

    case 'thunder_bolt': {
      // v5.0 Towering sky-to-ground high-voltage gold-cyan-white lightning bolt column
      const x = Math.round(proj.x);
      const y = Math.round(proj.y);
      const w = Math.max(10, Math.round(proj.w));
      const h = Math.max(40, Math.round(proj.h));
      const lifeRatio = proj.maxLife > 0 ? Math.max(0.1, Math.min(1, proj.life / proj.maxLife)) : 1;

      // Outer electric bloom
      ctx.fillStyle = proj.color || PALETTE.SPIRE_GOLD;
      ctx.globalAlpha = 0.28 * lifeRatio;
      ctx.fillRect(x - 6, y, w + 12, h);

      // Jagged main lightning bolt polyline
      ctx.strokeStyle = PALETTE.NEON_CYAN;
      ctx.globalAlpha = 0.85 * lifeRatio;
      ctx.lineWidth = 4;
      ctx.beginPath();
      const segs = 7;
      for (let s = 0; s <= segs; s++) {
        const sy = y + (h * s) / segs;
        const jit = s === 0 || s === segs ? 0 : Math.sin(time * 75 + s * 5.7 + x) * (w * 0.45);
        if (s === 0) ctx.moveTo(cx + jit, sy);
        else ctx.lineTo(cx + jit, sy);
      }
      ctx.stroke();

      ctx.strokeStyle = PALETTE.SPIRE_GOLD;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.strokeStyle = PALETTE.WHITE;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Ground impact electric flare
      ctx.fillStyle = PALETTE.WHITE;
      ctx.globalAlpha = 0.9 * lifeRatio;
      ctx.fillRect(Math.round(cx - w * 0.6), y + h - 4, Math.round(w * 1.2), 4);
      break;
    }

    case 'ion_trail': {
      // v8.0 Charge Evolution Lv.2/Lv.3 Rising Crescent Wave lingering ionized burn trail zone
      const x = Math.round(proj.x);
      const y = Math.round(proj.y);
      const w = Math.max(8, Math.round(proj.w));
      const h = Math.max(8, Math.round(proj.h));
      const lifeRatio = proj.maxLife > 0 ? Math.max(0.1, Math.min(1, proj.life / proj.maxLife)) : 1;
      const pulse = 0.5 + 0.5 * Math.sin(time * 32 + x * 0.25 + y * 0.15);
      const isLv3 = (proj.chargeLevel ?? 2) >= 3;
      const outerCol = isLv3 ? PALETTE.SPIRE_CRIMSON : PALETTE.CHARGE_ECHO_VIOLET;
      const innerCol = proj.color || PALETTE.NEON_CYAN;

      // Translucent ionized vapor bloom
      ctx.fillStyle = outerCol;
      ctx.globalAlpha = (0.24 + 0.14 * pulse) * lifeRatio;
      ctx.fillRect(x - 3, y - 3, w + 6, h + 6);

      ctx.fillStyle = innerCol;
      ctx.globalAlpha = (0.48 + 0.2 * pulse) * lifeRatio;
      ctx.fillRect(x, y, w, h);

      // Crackling ionized plasma filament running through the trail segment
      ctx.strokeStyle = PALETTE.WHITE;
      ctx.globalAlpha = (0.78 + 0.22 * pulse) * lifeRatio;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      const segs = 4;
      for (let s = 0; s <= segs; s++) {
        const sy = y + (h * s) / segs;
        const jit =
          s === 0 || s === segs
            ? 0
            : Math.sin(time * 62 + s * 4.9 + x * 0.3) * Math.max(2, w * 0.35);
        if (s === 0) ctx.moveTo(cx + jit, sy);
        else ctx.lineTo(cx + jit, sy);
      }
      ctx.stroke();

      // Rising spark pips
      for (let k = 0; k < 3; k++) {
        const pxPos = Math.round(x + 2 + ((k * 7 + Math.floor(time * 28)) % Math.max(4, w - 4)));
        const pyPos = Math.round(y + ((k * 9 + Math.floor(time * 36)) % Math.max(4, h - 2)));
        ctx.fillStyle = k === 0 ? PALETTE.WHITE : outerCol;
        ctx.globalAlpha = 0.85 * lifeRatio;
        ctx.fillRect(pxPos, pyPos, 2, 2);
      }
      break;
    }

    case 'orbital_pillar': {
      // v8.0 Charge Evolution Lv.3 Rail Hammer Twin High-Voltage Orbital Lightning Pillar!
      const x = Math.round(proj.x);
      const y = Math.round(proj.y);
      const w = Math.max(14, Math.round(proj.w));
      const h = Math.max(60, Math.round(proj.h));
      const baseY = y + h;
      const delay = proj.delayTimer ?? 0;

      if (delay > 0) {
        // Brief crimson-cyan orbital targeting laser lock column before strike!
        const warnPulse = 0.5 + 0.5 * Math.sin(time * 42 + (proj.pillarIndex ?? 0) * 2.1);
        ctx.fillStyle = PALETTE.SPIRE_CRIMSON;
        ctx.globalAlpha = 0.14 + 0.14 * warnPulse;
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = warnPulse > 0.55 ? PALETTE.WHITE : PALETTE.NEON_CYAN;
        ctx.globalAlpha = 0.72 + 0.28 * warnPulse;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(cx, y);
        ctx.lineTo(cx, baseY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = PALETTE.SPIRE_GOLD;
        ctx.globalAlpha = 0.85;
        ctx.fillRect(x - 3, baseY - 4, w + 6, 4);
        break;
      }

      const lifeRatio = proj.maxLife > 0 ? Math.max(0.08, Math.min(1, proj.life / proj.maxLife)) : 1;
      const pulse = 0.5 + 0.5 * Math.sin(time * 54 + (proj.pillarIndex ?? 0));
      const colW = Math.max(6, Math.round(w * (0.45 + 0.55 * Math.pow(lifeRatio, 0.5))));
      const colX = Math.round(cx - colW * 0.5);

      // 1. Wide crimson-violet orbital electromagnetic corona
      ctx.fillStyle = PALETTE.SPIRE_CRIMSON;
      ctx.globalAlpha = (0.3 + 0.15 * pulse) * lifeRatio;
      ctx.fillRect(colX - 8, y, colW + 16, h);

      // 2. High-voltage cyan-gold plasma column body
      ctx.fillStyle = proj.color || PALETTE.NEON_CYAN;
      ctx.globalAlpha = 0.88 * lifeRatio;
      ctx.fillRect(colX, y, colW, h);

      // 3. Blinding pure-white central orbital core beam
      const coreW = Math.max(3, Math.round(colW * 0.44));
      ctx.fillStyle = PALETTE.WHITE;
      ctx.globalAlpha = Math.min(1, lifeRatio * 1.35);
      ctx.fillRect(Math.round(cx - coreW * 0.5), y, coreW, h);

      // 4. Twin helical jagged gold & cyan lightning arcs wrapping down the pillar
      const segs = 9;
      for (let bolt = 0; bolt < 2; bolt++) {
        ctx.strokeStyle = bolt === 0 ? PALETTE.SPIRE_GOLD : PALETTE.WHITE;
        ctx.globalAlpha = (bolt === 0 ? 0.92 : 0.85) * lifeRatio;
        ctx.lineWidth = bolt === 0 ? 2.2 : 1.1;
        ctx.beginPath();
        for (let s = 0; s <= segs; s++) {
          const sy = y + (h * s) / segs;
          const amp = colW * 0.72;
          const wave =
            s === 0 || s === segs
              ? 0
              : Math.sin(time * 58 + s * 2.1 + bolt * Math.PI + x * 0.1) * amp;
          if (s === 0) ctx.moveTo(cx + wave, sy);
          else ctx.lineTo(cx + wave, sy);
        }
        ctx.stroke();
      }

      // 5. Descending orbital containment rings & ground crater detonation flare
      for (let r = 0; r < 4; r++) {
        const offset = (time * 220 + r * (h / 4)) % h;
        const ry = Math.round(y + offset);
        const rw = colW + 10;
        ctx.fillStyle = r % 2 === 0 ? PALETTE.SPIRE_GOLD : PALETTE.NEON_CYAN;
        ctx.globalAlpha = 0.82 * lifeRatio;
        ctx.fillRect(Math.round(cx - rw * 0.5), ry - 1, rw, 2);
      }
      ctx.fillStyle = PALETTE.SPIRE_GOLD;
      ctx.globalAlpha = 0.9 * lifeRatio;
      ctx.fillRect(colX - 8, baseY - 5, colW + 16, 5);
      ctx.fillStyle = PALETTE.WHITE;
      ctx.fillRect(colX - 4, baseY - 3, colW + 8, 3);
      break;
    }
    default:
      break;
  }
}
