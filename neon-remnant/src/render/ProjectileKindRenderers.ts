import {
  PALETTE,
} from '../core/Config';
import type {
  ProjectileEntity,
} from '../types/game';

export function renderCoreProjectileKind(
  ctx: CanvasRenderingContext2D,
  proj: ProjectileEntity,
  cx: number,
  cy: number,
  time: number,
): boolean {
  switch (proj.kind) {
    case 'sniper_bolt': {
      const angle = Math.atan2(proj.vy, proj.vx);
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      // Outer glow trail
      ctx.fillStyle = proj.color || PALETTE.NEON_MAGENTA;
      ctx.globalAlpha = 0.35;
      ctx.fillRect(-14, -3, 22, 6);
      // Crisp bolt body
      ctx.globalAlpha = 1;
      ctx.fillRect(-8, -2, 16, 4);
      // Blistering white core
      ctx.fillStyle = PALETTE.WHITE;
      ctx.fillRect(-5, -1, 12, 2);
      break;
    }

    case 'plasma_orb': {
      const pulse = 0.5 + 0.5 * Math.sin(time * 22);
      const r = Math.max(4, Math.min(proj.w, proj.h) * 0.5);
      ctx.fillStyle = proj.color || PALETTE.NEON_MAGENTA;
      ctx.globalAlpha = 0.3;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 3 + pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.95;
      ctx.fillRect(Math.round(cx - r), Math.round(cy - r + 1), Math.round(r * 2), Math.round(r * 2 - 2));
      ctx.fillRect(Math.round(cx - r + 1), Math.round(cy - r), Math.round(r * 2 - 2), Math.round(r * 2));

      ctx.fillStyle = PALETTE.WHITE;
      ctx.fillRect(Math.round(cx - r * 0.5), Math.round(cy - r * 0.5), Math.max(2, Math.round(r)), Math.max(2, Math.round(r)));
      break;
    }

    case 'shockwave': {
      const dir = proj.vx >= 0 ? 1 : -1;
      const x = Math.round(proj.x);
      const y = Math.round(proj.y);
      const w = Math.round(proj.w);
      const h = Math.round(proj.h);
      const mainColor = proj.color || PALETTE.NEON_AMBER;

      ctx.fillStyle = mainColor;
      ctx.globalAlpha = 0.3;
      ctx.fillRect(x - 2, y - 2, w + 4, h + 4);

      // Jagged pixel ground wave crest
      ctx.globalAlpha = 0.95;
      ctx.fillRect(x, y + Math.floor(h * 0.45), w, Math.ceil(h * 0.55));
      const frontX = dir > 0 ? x + Math.floor(w * 0.45) : x;
      ctx.fillRect(frontX, y, Math.ceil(w * 0.55), h);
      // White leading edge highlight
      ctx.fillStyle = PALETTE.WHITE;
      const edgeX = dir > 0 ? x + w - 3 : x;
      ctx.fillRect(edgeX, y + 1, 3, h - 2);
      break;
    }

    case 'boss_wave': {
      const dir = proj.vx >= 0 ? 1 : -1;
      const x = Math.round(proj.x);
      const y = Math.round(proj.y);
      const w = Math.round(proj.w);
      const h = Math.round(proj.h);
      const color = proj.color || PALETTE.NEON_MAGENTA;

      ctx.fillStyle = color;
      ctx.globalAlpha = 0.28;
      ctx.fillRect(x - 3, y - 3, w + 6, h + 6);

      ctx.globalAlpha = 0.95;
      ctx.fillRect(x, y + Math.floor(h * 0.35), w, Math.ceil(h * 0.65));
      const crestX = dir > 0 ? x + Math.floor(w * 0.35) : x;
      ctx.fillRect(crestX, y, Math.ceil(w * 0.65), h);

      ctx.fillStyle = PALETTE.NEON_AMBER;
      ctx.fillRect(x + 2, y + h - 4, w - 4, 3);

      ctx.fillStyle = PALETTE.WHITE;
      const leadX = dir > 0 ? x + w - 4 : x;
      ctx.fillRect(leadX, y + 2, 4, h - 4);
      break;
    }

    case 'dash_arc': {
      const x = Math.round(proj.x);
      const y = Math.round(proj.y);
      const w = Math.round(proj.w);
      const h = Math.round(proj.h);
      const lifeRatio = proj.maxLife > 0 ? Math.max(0, proj.life / proj.maxLife) : 1;

      ctx.globalAlpha = 0.28 * lifeRatio;
      ctx.fillStyle = PALETTE.NEON_CYAN;
      ctx.fillRect(x - 2, y - 2, w + 4, h + 4);

      // Crackling vertical electric arc
      ctx.globalAlpha = 0.95 * lifeRatio;
      ctx.strokeStyle = PALETTE.NEON_CYAN;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const segs = 5;
      for (let s = 0; s <= segs; s++) {
        const sy = y + (h * s) / segs;
        const jitter = s === 0 || s === segs ? 0 : Math.sin(time * 55 + s * 4.7 + x) * (w * 0.35);
        const sx = cx + jitter;
        if (s === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      ctx.strokeStyle = PALETTE.WHITE;
      ctx.lineWidth = 1;
      ctx.stroke();
      break;
    }

    case 'chain_bolt': {
      const pulse = 0.5 + 0.5 * Math.sin(time * 35);
      ctx.fillStyle = PALETTE.NEON_CYAN;
      ctx.globalAlpha = 0.45;
      ctx.fillRect(Math.round(proj.x) - 2, Math.round(proj.y) - 2, Math.round(proj.w) + 4, Math.round(proj.h) + 4);
      ctx.globalAlpha = 1;
      ctx.fillRect(Math.round(proj.x), Math.round(proj.y), Math.round(proj.w), Math.round(proj.h));
      ctx.fillStyle = PALETTE.WHITE;
      ctx.fillRect(Math.round(cx - 2), Math.round(cy - 2), 4 + (pulse > 0.5 ? 1 : 0), 4);
      break;
    }

    case 'crescent_wave': {
      // v3.0 / v4.0 / v8.0 Razor-sharp glowing cyan-white curved crescent plasma blade wave
      // Supports rotRad, v8.0 crossAngleRad (Lv.3 twin crossed giant waves), and Charge Evolution Lv.1/2/3 palettes!
      const dir = proj.facing ?? (proj.vx < 0 ? -1 : 1);
      const cLevel = proj.chargeLevel ?? 1;
      const baseRot =
        proj.rotRad !== undefined
          ? proj.rotRad
          : Math.abs(proj.vy) > 12
            ? Math.atan2(proj.vy, proj.vx)
            : undefined;
      const finalRot =
        baseRot !== undefined
          ? baseRot + (proj.crossAngleRad ?? 0)
          : proj.crossAngleRad;
      const hasRot = finalRot !== undefined;
      const steepVertical = hasRot && Math.abs(Math.sin(finalRot)) > 0.65;
      const localW = steepVertical ? Math.min(proj.w, proj.h) : proj.w;
      const localH = steepVertical ? Math.max(proj.w, proj.h) : proj.h;
      const halfW = Math.max(8, localW * 0.5);
      const halfH = Math.max(14, localH * 0.5);
      const pulse = 0.5 + 0.5 * Math.sin(time * 40);
      const lifeRatio = proj.maxLife > 0 ? Math.max(0.15, Math.min(1, proj.life / proj.maxLife)) : 1;

      ctx.translate(cx, cy);
      if (finalRot !== undefined) {
        ctx.rotate(finalRot);
      } else {
        ctx.scale(dir, 1);
      }

      const traceCrescent = (
        ox: number,
        oy: number,
        leadX: number,
        backX: number,
        tipX: number,
        ry: number,
      ): void => {
        ctx.beginPath();
        ctx.moveTo(ox + tipX, oy - ry);
        ctx.quadraticCurveTo(ox + leadX, oy, ox + tipX, oy + ry);
        ctx.quadraticCurveTo(ox + backX, oy, ox + tipX, oy - ry);
        ctx.closePath();
      };

      const secondaryCol =
        cLevel >= 3
          ? PALETTE.SPIRE_CRIMSON
          : cLevel === 2
            ? PALETTE.CHARGE_ECHO_VIOLET
            : PALETTE.NEON_MAGENTA;
      const primaryCol = proj.color || PALETTE.NEON_CYAN;

      // 1. Wide outer atmospheric plasma glow (expanded for Lv.2/Lv.3 Charge Evolution!)
      ctx.fillStyle = cLevel >= 3 ? PALETTE.SPIRE_CRIMSON : primaryCol;
      ctx.globalAlpha = (0.28 + 0.12 * pulse + (cLevel > 1 ? 0.06 : 0)) * lifeRatio;
      traceCrescent(0, 0, halfW + 6 + cLevel * 1.5, -halfW * 0.35, -halfW * 0.85, halfH + 4 + cLevel * 1.5);
      ctx.fill();

      // 2. Trailing chromatic dispersion crescent (violet at Lv.2, crimson at Lv.3)
      ctx.fillStyle = secondaryCol;
      ctx.globalAlpha = (cLevel >= 2 ? 0.72 : 0.55) * lifeRatio;
      traceCrescent(-3 - (cLevel > 1 ? 1.5 : 0), 0, halfW + 1, -halfW * 0.48, -halfW * 0.95, halfH + 2);
      ctx.fill();

      // 3. Bold saturated cyan curved razor crescent blade body
      ctx.fillStyle = primaryCol;
      ctx.globalAlpha = 0.96 * lifeRatio;
      traceCrescent(0, 0, halfW + 2, -halfW * 0.12, -halfW * 0.65, halfH);
      ctx.fill();

      // 4. Blistering pure-white razor leading edge core
      ctx.fillStyle = PALETTE.WHITE;
      ctx.globalAlpha = lifeRatio;
      traceCrescent(1.5, 0, halfW + 2.5, halfW * 0.34, -halfW * 0.42, halfH * 0.88);
      ctx.fill();

      // 5. Crisp pixel trailing energy shards & supersonic slipstream needles behind wave
      const shardCount = cLevel >= 3 ? 7 : 5;
      for (let k = 0; k < shardCount; k++) {
        const drift = ((time * 95 + k * 7) % 14);
        const sy = Math.round(-halfH * 0.72 + (k * halfH * 1.44) / Math.max(1, shardCount - 1));
        const sx = Math.round(-halfW * 0.25 - drift - (k % 2) * 4);
        const sw = 4 + (k % 3) * 2;
        ctx.fillStyle = k % 3 === 0 ? PALETTE.WHITE : k % 3 === 1 ? primaryCol : secondaryCol;
        ctx.globalAlpha = (0.85 - drift / 18) * lifeRatio;
        ctx.fillRect(sx, sy, sw, k === 2 ? 2 : 1);
      }

      // Central nose specular cross glint
      ctx.fillStyle = PALETTE.WHITE;
      ctx.globalAlpha = (0.75 + 0.25 * pulse) * lifeRatio;
      ctx.fillRect(Math.round(halfW * 0.65) - 1, -6, 2, 12);
      ctx.fillRect(Math.round(halfW * 0.65) - 4, -1, 8, 2);
      break;
    }

    case 'tremor_pillar': {
      // v3.0 / v7.0 Electromagnetic tremor pillar & Boss V-09 Phase 2 telegraphed vertical plasma pillar lanes
      const x = Math.round(proj.x);
      const y = Math.round(proj.y);
      const w = Math.max(10, Math.round(proj.w));
      const h = Math.max(24, Math.round(proj.h));
      const baseY = y + h;
      const delay = proj.delayTimer ?? 0;
      const isEnemyPillar = proj.owner === 'enemy';
      const pillarPrimary = proj.color || (isEnemyPillar ? PALETTE.NEON_CYAN : PALETTE.NEON_AMBER);
      const pillarAccent = isEnemyPillar ? PALETTE.REFINERY_PURPLE : PALETTE.NEON_MAGENTA;

      if (delay > 0) {
        // Ominous pulsing ground fracture + full-height vertical lane warning for enemy Phase 2 plasma pillars!
        const warnPulse = 0.5 + 0.5 * Math.sin(time * 36 + (proj.pillarIndex ?? 0) * 1.7);

        if (isEnemyPillar) {
          // Full-height telegraphed vertical plasma pillar lane
          ctx.fillStyle = pillarAccent;
          ctx.globalAlpha = 0.1 + 0.1 * warnPulse;
          ctx.fillRect(x, y, w, h);

          ctx.fillStyle = pillarPrimary;
          ctx.globalAlpha = 0.14 + 0.14 * warnPulse;
          ctx.fillRect(x + 2, y, Math.max(4, w - 4), h);

          // Crisp converging vertical plasma boundary rails
          ctx.strokeStyle = warnPulse > 0.65 ? PALETTE.WHITE : pillarPrimary;
          ctx.globalAlpha = 0.55 + 0.4 * warnPulse;
          ctx.lineWidth = 1.2;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(x + 0.5, y);
          ctx.lineTo(x + 0.5, baseY);
          ctx.moveTo(x + w - 0.5, y);
          ctx.lineTo(x + w - 0.5, baseY);
          ctx.stroke();
          ctx.setLineDash([]);

          // Central laser alignment hairline + ascending warning chevrons
          ctx.fillStyle = PALETTE.WHITE;
          ctx.globalAlpha = 0.35 + 0.4 * warnPulse;
          ctx.fillRect(Math.round(cx), y, 1, h);

          const chevStep = 28;
          const chevShift = Math.floor((time * 68) % chevStep);
          ctx.fillStyle = warnPulse > 0.5 ? PALETTE.WHITE : pillarPrimary;
          ctx.globalAlpha = 0.68;
          for (let cyPos = baseY - 12 - chevShift; cyPos > y + 8; cyPos -= chevStep) {
            ctx.fillRect(Math.round(cx) - 2, cyPos, 4, 1);
            ctx.fillRect(Math.round(cx) - 4, cyPos + 1, 2, 1);
            ctx.fillRect(Math.round(cx) + 2, cyPos + 1, 2, 1);
          }
        }

        ctx.fillStyle = pillarAccent;
        ctx.globalAlpha = 0.28 + 0.28 * warnPulse;
        ctx.fillRect(x - 4, baseY - 6, w + 8, 8);

        ctx.fillStyle = pillarPrimary;
        ctx.globalAlpha = 0.68 + 0.3 * warnPulse;
        ctx.fillRect(x - 1, baseY - 4, w + 2, 4);

        ctx.fillStyle = PALETTE.WHITE;
        ctx.globalAlpha = 0.55 + 0.45 * warnPulse;
        ctx.fillRect(x + 2, baseY - 2, Math.max(4, w - 4), 2);

        // Converging vertical danger telegraph rails & rising ground spark motes
        ctx.fillStyle = pillarPrimary;
        ctx.globalAlpha = 0.42 + 0.35 * warnPulse;
        ctx.fillRect(x, baseY - 18, 1, 14);
        ctx.fillRect(x + w - 1, baseY - 18, 1, 14);
        for (let s = 0; s < 3; s++) {
          const sy = baseY - 4 - Math.floor((time * 48 + s * 7) % 16);
          const sx = x + 3 + ((s * 7) % Math.max(4, w - 6));
          ctx.fillStyle = s === 1 ? PALETTE.WHITE : pillarAccent;
          ctx.fillRect(sx, sy, 2, 2);
        }
        break;
      }

      // Active towering electromagnetic eruption column!
      const lifeRatio = proj.maxLife > 0 ? Math.max(0, Math.min(1, proj.life / proj.maxLife)) : 1;
      const elapsed = Math.max(0, proj.maxLife - proj.life);
      const popScale = Math.min(1, elapsed / 0.055 + 0.25);
      const curH = Math.max(8, Math.round(h * popScale));
      const topY = baseY - curH;
      const pulse = 0.5 + 0.5 * Math.sin(time * 48 + (proj.pillarIndex ?? 0));
      const widthScale = 0.45 + 0.55 * Math.pow(lifeRatio, 0.55);
      const colW = Math.max(4, Math.round(w * widthScale));
      const colX = Math.round(cx - colW * 0.5);

      // 1. Wide outer electromagnetic glow halo
      ctx.fillStyle = pillarAccent;
      ctx.globalAlpha = (0.28 + 0.14 * pulse) * lifeRatio;
      ctx.fillRect(colX - 5, topY - 4, colW + 10, curH + 6);

      // 2. Blazing main plasma eruption column
      ctx.fillStyle = pillarPrimary;
      ctx.globalAlpha = 0.92 * lifeRatio;
      ctx.fillRect(colX, topY, colW, curH);

      // 3. Blistering pure-white central energy core shaft
      const coreW = Math.max(2, Math.round(colW * 0.42));
      const coreX = Math.round(cx - coreW * 0.5);
      ctx.fillStyle = PALETTE.WHITE;
      ctx.globalAlpha = Math.min(1, lifeRatio * 1.25);
      ctx.fillRect(coreX, topY + 2, coreW, Math.max(4, curH - 2));

      // 4. Ascending glowing electromagnetic energy rings racing upward along the column
      const ringCount = 4;
      for (let r = 0; r < ringCount; r++) {
        const offset = (time * 185 + r * (curH / ringCount) + (proj.pillarIndex ?? 0) * 13) % curH;
        const ry = Math.round(baseY - offset);
        const ringW = colW + 8 + (r % 2) * 4;
        const rx = Math.round(cx - ringW * 0.5);
        ctx.fillStyle = r % 2 === 0 ? PALETTE.WHITE : pillarAccent;
        ctx.globalAlpha = (0.75 + 0.2 * pulse) * lifeRatio;
        ctx.fillRect(rx, ry - 1, ringW, 2);
        ctx.fillStyle = pillarPrimary;
        ctx.globalAlpha = 0.85 * lifeRatio;
        ctx.fillRect(rx + 2, ry, Math.max(2, ringW - 4), 1);
      }

      // 5. Crater base flare & jagged erupting top crown
      ctx.fillStyle = pillarPrimary;
      ctx.globalAlpha = 0.85 * lifeRatio;
      ctx.fillRect(colX - 6, baseY - 4, colW + 12, 4);
      ctx.fillStyle = PALETTE.WHITE;
      ctx.fillRect(colX - 3, baseY - 2, colW + 6, 2);
      // Crown spike
      ctx.fillStyle = PALETTE.WHITE;
      ctx.fillRect(Math.round(cx - 2), topY - 4, 4, 5);
      ctx.fillStyle = pillarAccent;
      ctx.fillRect(colX - 2, topY, 2, 6);
      ctx.fillRect(colX + colW, topY, 2, 6);
      break;
    }

    case 'surge_wave': {
      // v3.0 Crackling low ground-skimming cyan/white plasma lightning wave crest
      const dir = proj.facing ?? (proj.vx < 0 ? -1 : 1);
      const x = Math.round(proj.x);
      const y = Math.round(proj.y);
      const w = Math.max(12, Math.round(proj.w));
      const h = Math.max(8, Math.round(proj.h));
      const pulse = 0.5 + 0.5 * Math.sin(time * 46);
      const lifeRatio = proj.maxLife > 0 ? Math.max(0.2, Math.min(1, proj.life / proj.maxLife)) : 1;

      // 1. Soft cyan ground-skimming plasma slipstream glow
      ctx.fillStyle = proj.color || PALETTE.NEON_CYAN;
      ctx.globalAlpha = (0.28 + 0.14 * pulse) * lifeRatio;
      ctx.fillRect(x - 3, y - 2, w + 6, h + 4);

      // 2. Forward-swept jagged pixel wave crest body
      ctx.globalAlpha = 0.94 * lifeRatio;
      ctx.fillRect(x, y + Math.floor(h * 0.42), w, Math.ceil(h * 0.58));
      const midX = dir > 0 ? x + Math.floor(w * 0.25) : x;
      ctx.fillRect(midX, y + Math.floor(h * 0.18), Math.ceil(w * 0.75), Math.ceil(h * 0.82));
      const tipX = dir > 0 ? x + Math.floor(w * 0.55) : x;
      ctx.fillRect(tipX, y, Math.ceil(w * 0.45), h);

      // 3. Blistering pure-white leading lightning nose & ground skim rail
      ctx.fillStyle = PALETTE.WHITE;
      ctx.globalAlpha = lifeRatio;
      const leadEdgeX = dir > 0 ? x + w - 3 : x;
      ctx.fillRect(leadEdgeX, y + 1, 3, Math.max(2, h - 2));
      ctx.fillRect(x + 1, y + h - 2, Math.max(2, w - 2), 2);

      // 4. Crackling cyan/white plasma lightning zigzag riding the crest
      ctx.strokeStyle = PALETTE.WHITE;
      ctx.globalAlpha = (0.8 + 0.2 * pulse) * lifeRatio;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      const segs = 5;
      for (let s = 0; s <= segs; s++) {
        const sx = x + (w * s) / segs;
        const jitter =
          s === 0 || s === segs ? 0 : Math.sin(time * 68 + s * 5.3 + x * 0.2) * Math.min(4, h * 0.32);
        const sy = y + h * 0.35 + jitter;
        if (s === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      // Trailing static spark dots skimming behind
      ctx.fillStyle = PALETTE.NEON_CYAN;
      ctx.fillRect(dir > 0 ? x - 4 : x + w + 2, y + h - 3, 2, 2);
      ctx.fillStyle = PALETTE.WHITE;
      ctx.fillRect(dir > 0 ? x - 7 : x + w + 5, y + h - 2, 2, 1);
      break;
    }

    case 'acid_flask': {
      // v4.0 Spinning glowing neon-green corrosive glass vial
      const spin = time * 13 * (proj.vx >= 0 ? 1 : -1);
      const pulse = 0.5 + 0.5 * Math.sin(time * 24);
      const speed = Math.hypot(proj.vx, proj.vy);

      // Trailing toxic mist droplets behind trajectory
      if (speed > 10) {
        const ux = proj.vx / speed;
        const uy = proj.vy / speed;
        ctx.fillStyle = PALETTE.ACID_GREEN;
        ctx.globalAlpha = 0.55;
        ctx.fillRect(Math.round(cx - ux * 7) - 1, Math.round(cy - uy * 7) - 1, 2, 2);
        ctx.globalAlpha = 0.35;
        ctx.fillRect(Math.round(cx - ux * 12) - 1, Math.round(cy - uy * 12), 2, 2);
      }

      ctx.translate(cx, cy);
      ctx.rotate(spin);

      // Outer neon-green biohazard halo
      ctx.fillStyle = PALETTE.ACID_GREEN;
      ctx.globalAlpha = 0.24 + 0.14 * pulse;
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();

      // Dark vial outline
      ctx.globalAlpha = 1;
      ctx.fillStyle = PALETTE.BLACK;
      ctx.fillRect(-4, -3, 8, 8);
      ctx.fillRect(-3, -6, 6, 3);
      ctx.fillRect(-2, -7, 4, 2);

      // Glowing corrosive liquid bulb
      ctx.fillStyle = PALETTE.ACID_GREEN_DIM;
      ctx.fillRect(-3, -2, 6, 6);
      ctx.fillStyle = PALETTE.ACID_GREEN;
      ctx.fillRect(-3, -1, 6, 4);
      ctx.fillRect(-2, -2, 4, 5);

      // Metallic cyber cap + glass specular highlight
      ctx.fillStyle = PALETTE.STEEL_LIGHT;
      ctx.fillRect(-2, -6, 4, 2);
      ctx.fillStyle = PALETTE.WHITE;
      ctx.fillRect(-2, -1, 2, 2);
      ctx.fillRect(1, 1, 1, 1);
      break;
    }

    case 'acid_pool': {
      // v4.0 Bubbling corrosive neon-green floor hazard puddle
      const x = Math.round(proj.x);
      const y = Math.round(proj.y);
      const w = Math.max(16, Math.round(proj.w));
      const h = Math.max(6, Math.round(proj.h));
      const bottomY = y + h;
      const fadeOut = Math.min(1, proj.life / 0.35);
      const fadeIn =
        proj.maxLife > 0 ? Math.min(1, (proj.maxLife - proj.life) / 0.14 + 0.25) : 1;
      const alpha = Math.max(0.15, Math.min(1, fadeOut * fadeIn));
      const pulse = 0.5 + 0.5 * Math.sin(time * 12 + x * 0.1);
      const isFriendly = proj.owner === 'player';

      // Soft ambient toxic floor mist rising above puddle
      ctx.fillStyle = PALETTE.ACID_GREEN;
      ctx.globalAlpha = (0.14 + 0.1 * pulse) * alpha;
      ctx.fillRect(x - 3, y - 4, w + 6, h + 5);

      // Deep corrosive puddle base
      ctx.globalAlpha = 0.88 * alpha;
      ctx.fillStyle = PALETTE.ACID_GREEN_DIM;
      ctx.fillRect(x, bottomY - Math.max(4, Math.round(h * 0.65)), w, Math.max(4, Math.round(h * 0.65)));
      ctx.fillRect(x + 3, bottomY - h, Math.max(8, w - 6), h);

      // Undulating bright toxic acid surface waves
      ctx.fillStyle = PALETTE.ACID_GREEN;
      ctx.globalAlpha = 0.95 * alpha;
      const waveShift = Math.floor(time * 18) % 6;
      ctx.fillRect(x + 2, bottomY - Math.max(3, Math.round(h * 0.55)), w - 4, Math.max(2, Math.round(h * 0.45)));
      for (let sx = x + 3 + waveShift; sx < x + w - 5; sx += 8) {
        ctx.fillRect(sx, bottomY - h + 1, 4, 2);
      }

      // Specular caustic top highlights (or cyan accent rim if player-deflected!)
      ctx.fillStyle = isFriendly ? PALETTE.NEON_CYAN : PALETTE.WHITE;
      ctx.globalAlpha = (isFriendly ? 0.85 : 0.72) * alpha;
      ctx.fillRect(x + 4, bottomY - Math.max(3, Math.round(h * 0.55)), Math.max(6, w - 8), 1);
      if (isFriendly) {
        ctx.fillRect(x, bottomY - 2, w, 1);
      }

      // Animated rising & popping toxic bubbles
      const bubbleCount = Math.max(4, Math.min(7, Math.floor(w / 9)));
      for (let b = 0; b < bubbleCount; b++) {
        const cycle = (time * (1.7 + (b % 3) * 0.45) + b * 0.37 + x * 0.02) % 1;
        const bx = Math.round(x + 4 + ((b * 13 + Math.sin(time * 3 + b) * 3 + w) % Math.max(6, w - 8)));
        const by = Math.round(bottomY - 3 - cycle * 11);
        const r = cycle > 0.82 ? 1 : cycle > 0.35 ? 2 : 1;
        ctx.fillStyle = cycle > 0.75 ? PALETTE.WHITE : PALETTE.ACID_GREEN;
        ctx.globalAlpha = (1 - cycle * 0.65) * alpha;
        ctx.fillRect(bx, by, r, r);
        if (r === 2 && cycle < 0.75) {
          ctx.fillStyle = PALETTE.WHITE;
          ctx.fillRect(bx, by, 1, 1);
        }
      }
      break;
    }

    // ---- v5.0 New Enemy, Boss & Weapon Mod Projectiles ----
    case 'flame_jet': {
      const lifeRatio = proj.maxLife > 0 ? Math.max(0.15, Math.min(1, proj.life / proj.maxLife)) : 1;
      const r = Math.max(5, Math.min(proj.w, proj.h) * 0.55);
      const flicker = 0.8 + 0.2 * Math.sin(time * 42 + cx * 0.2);

      ctx.fillStyle = '#FF3B00';
      ctx.globalAlpha = 0.45 * lifeRatio;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.35 * flicker, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = PALETTE.NEON_AMBER;
      ctx.globalAlpha = 0.88 * lifeRatio;
      ctx.fillRect(Math.round(cx - r * 0.85), Math.round(cy - r * 0.7), Math.round(r * 1.7), Math.round(r * 1.4));

      ctx.fillStyle = PALETTE.SPIRE_GOLD;
      ctx.globalAlpha = 0.92 * lifeRatio;
      ctx.fillRect(Math.round(cx - r * 0.5), Math.round(cy - r * 0.45), Math.round(r), Math.round(r * 0.9));

      ctx.fillStyle = PALETTE.WHITE;
      ctx.globalAlpha = 0.85 * lifeRatio;
      ctx.fillRect(Math.round(cx - 2), Math.round(cy - 2), 4, 3);
      break;
    }

    default:
      return false;
  }
  return true;
}
