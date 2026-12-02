import {
  BIOME_DEFS,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  PALETTE,
} from '../core/Config';
import type {
  BiomeId,
} from '../types/game';
import {
  createOffscreenCanvas,
  drawMatrix,
  px,
  seededRand,
} from '../assets/PixelUtils';

export interface BiomeBeacon {
  x: number;
  y: number;
  color: string;
  phase: number;
}

export interface BiomeParallaxSet {
  skyNormal: HTMLCanvasElement;
  skyBoss: HTMLCanvasElement;
  farLayer: HTMLCanvasElement;
  midLayer: HTMLCanvasElement;
  beacons: BiomeBeacon[];
}

export function bakeBiomeParallax(biome: BiomeId): BiomeParallaxSet {
  const beacons: BiomeBeacon[] = [];
  const skyNormal = bakeSkyLayer(false, biome);
  const skyBoss = bakeSkyLayer(true, biome);
  const farLayer = bakeFarSkylineLayer(biome, beacons);
  const midLayer = bakeMidRuinsLayer(biome);
  return { skyNormal, skyBoss, farLayer, midLayer, beacons };
}

function bakeSkyLayer(isBossRoom: boolean, biome: BiomeId = 'wasteland'): HTMLCanvasElement {
  const [canvas, ctx] = createOffscreenCanvas(LOGICAL_WIDTH, LOGICAL_HEIGHT);

  let bands: readonly string[];
  if (biome === 'refinery') {
    bands = isBossRoom
      ? ['#0D0414', '#160722', '#210B33', '#2E1140', '#381B3D', '#22142B']
      : ['#080410', '#0E071B', '#140B26', '#1B1032', '#23163D', '#1D2234'];
  } else if (biome === 'spire') {
    bands = isBossRoom
      ? ['#120A18', '#1F1024', '#30162E', '#451E35', '#5C293B', '#3D2433']
      : ['#0A1020', '#101B33', '#172747', '#20355C', '#2B4573', '#385685'];
  } else {
    bands = isBossRoom
      ? ['#0B0712', '#11091A', '#170B22', '#200E2A', '#2B1230', '#1A0D1E']
      : ['#070A12', '#0B0E17', '#0E1320', '#111626', '#151C2F', '#182035'];
  }

  const bandH = Math.ceil(LOGICAL_HEIGHT / bands.length);
  for (let i = 0; i < bands.length; i++) {
    px(ctx, 0, i * bandH, LOGICAL_WIDTH, bandH, bands[i]);
  }

  // Crisp pixel stars / bio-spores / orbital specks
  const seed =
    (biome === 'refinery' ? 6113 : biome === 'spire' ? 8231 : 4049) +
    (isBossRoom ? 5000 : 0);
  const rand = seededRand(seed);
  for (let i = 0; i < 75; i++) {
    const sx = Math.floor(rand() * LOGICAL_WIDTH);
    const sy = Math.floor(rand() * (LOGICAL_HEIGHT * 0.58));
    const size = rand() > 0.85 ? 2 : 1;
    const accent =
      biome === 'refinery'
        ? isBossRoom
          ? PALETTE.ACID_GREEN
          : PALETTE.REFINERY_PURPLE
        : biome === 'spire'
          ? isBossRoom
            ? PALETTE.SPIRE_CRIMSON
            : PALETTE.SPIRE_GOLD
          : isBossRoom
            ? PALETTE.NEON_MAGENTA
            : PALETTE.NEON_CYAN;
    ctx.fillStyle = rand() > 0.8 ? accent : PALETTE.TEXT_DIM;
    ctx.globalAlpha = 0.25 + rand() * 0.55;
    ctx.fillRect(sx, sy, size, size);
  }
  ctx.globalAlpha = 1;

  // Celestial centerpiece per biome
  const mx = isBossRoom ? 485 : 510;
  const my = biome === 'spire' ? 68 : 74;
  if (biome === 'refinery') {
    // Toxic shrouded moon with glowing acid-green atmospheric haze ring
    ctx.fillStyle = isBossRoom ? '#3B1845' : '#261742';
    ctx.beginPath();
    ctx.arc(mx, my, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isBossRoom ? '#4D2B54' : '#332054';
    ctx.beginPath();
    ctx.arc(mx - 5, my - 4, 23, 0, Math.PI * 2);
    ctx.fill();
    px(ctx, mx - 50, my + 6, 100, 2, PALETTE.ACID_GREEN_DIM);
    px(ctx, mx - 38, my + 12, 76, 2, PALETTE.REFINERY_PURPLE);
  } else if (biome === 'spire') {
    // Radiant golden neural orbital halo / gilded eclipse sun
    ctx.strokeStyle = isBossRoom ? PALETTE.SPIRE_CRIMSON : PALETTE.SPIRE_GOLD;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mx, my, 38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = isBossRoom ? '#521B2E' : '#3A5380';
    ctx.beginPath();
    ctx.arc(mx, my, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isBossRoom ? PALETTE.SPIRE_CRIMSON : PALETTE.SPIRE_GOLD;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(mx, my, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    px(ctx, mx - 58, my, 116, 2, isBossRoom ? PALETTE.SPIRE_CRIMSON : PALETTE.SPIRE_GOLD);
  } else {
    ctx.fillStyle = isBossRoom ? '#36132E' : '#1A243B';
    ctx.beginPath();
    ctx.arc(mx, my, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isBossRoom ? '#4D1A3E' : '#24314F';
    ctx.beginPath();
    ctx.arc(mx - 6, my - 5, 22, 0, Math.PI * 2);
    ctx.fill();
    px(ctx, mx - 46, my + 4, 92, 2, isBossRoom ? PALETTE.NEON_MAGENTA_DIM : PALETTE.NEON_CYAN_DIM);
  }

  return canvas;
}

function bakeFarSkylineLayer(biome: BiomeId, beacons: BiomeBeacon[]): HTMLCanvasElement {
  const [canvas, ctx] = createOffscreenCanvas(LOGICAL_WIDTH, LOGICAL_HEIGHT);

  if (biome === 'refinery') {
    // Act II Far Layer: Massive Bio-Alchemy Reactor Silos, Cooling Towers & Smokestacks
    const rand = seededRand(8831);
    let x = 0;
    while (x < LOGICAL_WIDTH) {
      const w = 30 + Math.floor(rand() * 38);
      const h = 85 + Math.floor(rand() * 135);
      const topY = LOGICAL_HEIGHT - h;

      // Domed industrial silo body
      px(ctx, x, topY + 6, w, h - 6, '#140C24');
      px(ctx, x + 2, topY + 8, w - 4, h - 8, '#1D1233');
      px(ctx, x + 4, topY, w - 8, 8, '#241740');

      // Tall exhaust stack with blinking toxic beacon
      if (rand() > 0.35) {
        const sx = x + Math.floor(w * 0.65);
        const sh = 18 + Math.floor(rand() * 30);
        px(ctx, sx, topY - sh, 6, sh + 4, '#1B112E');
        px(ctx, sx + 1, topY - sh, 4, 2, PALETTE.ACID_GREEN_DIM);
        beacons.push({
          x: sx + 3,
          y: topY - sh,
          color: rand() > 0.35 ? PALETTE.ACID_GREEN : PALETTE.REFINERY_PURPLE,
          phase: rand() * Math.PI * 2,
        });
      }

      // Glowing vertical liquid-level sight glass on reactor tank
      const gx = x + Math.floor(w * 0.25);
      const gh = Math.max(24, Math.floor(h * 0.45));
      px(ctx, gx, topY + 20, 6, gh, '#0D0718');
      const fillH = Math.floor(gh * (0.45 + rand() * 0.45));
      px(ctx, gx + 1, topY + 20 + (gh - fillH), 4, fillH, PALETTE.ACID_GREEN_DIM);
      px(ctx, gx + 2, topY + 20 + (gh - fillH), 2, 4, PALETTE.ACID_GREEN);

      // Horizontal refinery warning bands
      if (w > 34) {
        px(ctx, x + 4, topY + 14, w - 8, 2, PALETTE.REFINERY_PURPLE);
      }

      x += w + Math.floor(rand() * 10);
    }
    return canvas;
  }

  if (biome === 'spire') {
    // Act III Far Layer: Sleek Towering Titanium Mega-Skyscrapers & Needle Spires
    const rand = seededRand(9941);
    let x = 0;
    while (x < LOGICAL_WIDTH) {
      const w = 24 + Math.floor(rand() * 34);
      const h = 110 + Math.floor(rand() * 160);
      const topY = LOGICAL_HEIGHT - h;

      // Sleek chamfered titanium mega-tower
      px(ctx, x, topY + 10, w, h - 10, '#1B2842');
      px(ctx, x + 2, topY + 10, w - 4, h - 10, '#253657');
      px(ctx, x + 4, topY + 3, w - 8, 9, '#324870');
      // Vertical radiant gold trim strips
      px(ctx, x + 2, topY + 12, 1, h - 24, '#6A5B32');
      px(ctx, x + w - 3, topY + 12, 1, h - 24, '#6A5B32');

      // Needle spire antenna with gold/crimson beacon
      const ax = x + Math.floor(w * 0.5);
      const ah = 18 + Math.floor(rand() * 32);
      px(ctx, ax, topY - ah, 2, ah + 4, '#566D94');
      beacons.push({
        x: ax,
        y: topY - ah,
        color: rand() > 0.35 ? PALETTE.SPIRE_GOLD : PALETTE.SPIRE_CRIMSON,
        phase: rand() * Math.PI * 2,
      });

      // Orderly high-tech horizontal golden/white window grids
      for (let wy = topY + 16; wy < LOGICAL_HEIGHT - 30; wy += 7) {
        for (let wx = x + 5; wx < x + w - 6; wx += 6) {
          const r = rand();
          if (r > 0.68) {
            const winColor =
              r > 0.92
                ? PALETTE.SPIRE_CRIMSON
                : r > 0.8
                  ? PALETTE.SPIRE_GOLD
                  : '#A8C4EB';
            px(ctx, wx, wy, 4, 2, winColor);
          }
        }
      }

      // High-altitude horizontal sky-bridge
      if (rand() > 0.55) {
        px(ctx, x + w, topY + 42, 18, 3, '#3B507A');
        px(ctx, x + w, topY + 42, 18, 1, PALETTE.SPIRE_GOLD);
      }

      x += w + Math.floor(rand() * 8);
    }
    return canvas;
  }

  // Act I Wasteland Far Layer (original ruined cyberpunk skyline)
  const rand = seededRand(7721);
  let x = 0;
  while (x < LOGICAL_WIDTH) {
    const w = 22 + Math.floor(rand() * 42);
    const h = 75 + Math.floor(rand() * 145);
    const topY = LOGICAL_HEIGHT - h;

    px(ctx, x, topY, w, h, '#101524');
    px(ctx, x + 2, topY + 2, w - 4, h - 2, '#141B2E');

    if (rand() > 0.45) {
      const notchW = Math.floor(w * 0.4);
      ctx.clearRect(x + Math.floor(w * 0.3), topY, notchW, 6 + Math.floor(rand() * 10));
    } else {
      const ax = x + Math.floor(w * 0.5);
      const ah = 14 + Math.floor(rand() * 24);
      px(ctx, ax, topY - ah, 2, ah, '#1B2338');
      beacons.push({
        x: ax,
        y: topY - ah,
        color: rand() > 0.4 ? PALETTE.NEON_MAGENTA : PALETTE.NEON_CYAN,
        phase: rand() * Math.PI * 2,
      });
    }

    for (let wy = topY + 12; wy < LOGICAL_HEIGHT - 28; wy += 8) {
      for (let wx = x + 4; wx < x + w - 5; wx += 6) {
        const r = rand();
        if (r > 0.78) {
          const winColor =
            r > 0.94
              ? PALETTE.NEON_MAGENTA
              : r > 0.87
                ? PALETTE.NEON_CYAN
                : r > 0.82
                  ? PALETTE.NEON_AMBER
                  : PALETTE.STEEL_LIGHT;
          px(ctx, wx, wy, 3, 2, winColor);
        }
      }
    }

    if (rand() > 0.65 && w > 28) {
      const signColor = rand() > 0.5 ? PALETTE.NEON_CYAN : PALETTE.NEON_MAGENTA;
      px(ctx, x + 4, topY + 18, w - 8, 3, signColor);
    }

    x += w - 2 + Math.floor(rand() * 8);
  }

  return canvas;
}

function bakeMidRuinsLayer(biome: BiomeId = 'wasteland'): HTMLCanvasElement {
  const [canvas, ctx] = createOffscreenCanvas(LOGICAL_WIDTH, LOGICAL_HEIGHT);

  if (biome === 'refinery') {
    // Act II Mid Layer: Bubbling Bio-Alchemy Glass Reactor Vats & Overhead Chemical Pipes
    const vatXs = [86, 248, 414, 574];
    for (let i = 0; i < vatXs.length; i++) {
      const vx = vatXs[i];
      const topY = i % 2 === 0 ? 115 : 140;
      const vatH = LOGICAL_HEIGHT - topY;
      // Vat heavy corroded steel outer frame
      px(ctx, vx - 2, topY, 44, vatH, '#160E24');
      px(ctx, vx, topY + 6, 40, vatH - 12, '#1F1436');
      // Glowing green bio-alchemy fluid tank interior
      px(ctx, vx + 4, topY + 16, 32, vatH - 28, '#1B3014');
      px(ctx, vx + 6, topY + 24, 28, vatH - 40, '#2F5418');
      px(ctx, vx + 8, topY + 24, 24, 3, PALETTE.ACID_GREEN_DIM);
      // Vertical glass reflection bars
      px(ctx, vx + 7, topY + 18, 2, vatH - 34, '#4C7A2B');
      // Reinforced horizontal steel tank collars
      for (let cy = topY + 20; cy < LOGICAL_HEIGHT; cy += 36) {
        px(ctx, vx - 2, cy, 44, 4, '#2E204A');
        px(ctx, vx, cy + 1, 40, 1, '#4A3475');
      }
      // Overhead feeder pipe connecting into top of vat
      px(ctx, vx + 14, 0, 12, topY + 6, '#1A112C');
      px(ctx, vx + 16, 0, 3, topY + 6, '#362457');
      px(ctx, vx + 22, 0, 2, topY + 6, PALETTE.ACID_GREEN_DIM);
    }

    // Horizontal overhead chemical manifold pipes spanning across 640px
    px(ctx, 0, 52, LOGICAL_WIDTH, 10, '#1B112E');
    px(ctx, 0, 54, LOGICAL_WIDTH, 2, '#45306B');
    px(ctx, 0, 58, LOGICAL_WIDTH, 2, PALETTE.ACID_GREEN_DIM);
    for (let fx = 16; fx < LOGICAL_WIDTH; fx += 48) {
      px(ctx, fx, 49, 6, 16, '#2E204A');
      px(ctx, fx + 2, 65, 2, 7, PALETTE.ACID_GREEN_DIM); // dripping pipe nozzle
    }

    // Lower industrial grating catwalk
    px(ctx, 0, LOGICAL_HEIGHT - 78, LOGICAL_WIDTH, 9, '#19102B');
    px(ctx, 0, LOGICAL_HEIGHT - 78, LOGICAL_WIDTH, 2, PALETTE.ACID_GREEN_DIM);
    return canvas;
  }

  if (biome === 'spire') {
    // Act III Mid Layer: Sleek White-Titanium Arches, Gold Neural Conduits & Sky-Rails
    const pillarXs = [40, 200, 360, 520];
    for (let i = 0; i < pillarXs.length; i++) {
      const px0 = pillarXs[i];
      const topY = i % 2 === 0 ? 34 : 68;
      // Clean angled titanium architectural support column
      px(ctx, px0, topY, 22, LOGICAL_HEIGHT - topY, '#263652');
      px(ctx, px0 + 2, topY, 5, LOGICAL_HEIGHT - topY, '#49618A');
      px(ctx, px0 + 16, topY, 4, LOGICAL_HEIGHT - topY, '#1C283D');
      // Glowing central gold neural conduit channel
      px(ctx, px0 + 10, topY + 8, 2, LOGICAL_HEIGHT - topY - 12, '#8F7739');
      px(ctx, px0 + 10, topY + 14, 2, 16, PALETTE.SPIRE_GOLD);
      // Horizontal architectural fins
      for (let y = topY + 24; y < LOGICAL_HEIGHT; y += 34) {
        px(ctx, px0 - 3, y, 28, 3, '#536D99');
        px(ctx, px0 + 4, y + 1, 14, 1, PALETTE.SPIRE_GOLD);
      }
    }

    // Sleek elevated sky-rail & illuminated neural transit arch
    px(ctx, 0, LOGICAL_HEIGHT - 92, LOGICAL_WIDTH, 8, '#283A59');
    px(ctx, 0, LOGICAL_HEIGHT - 92, LOGICAL_WIDTH, 2, '#7D96BF');
    px(ctx, 0, LOGICAL_HEIGHT - 86, LOGICAL_WIDTH, 1, PALETTE.SPIRE_GOLD);
    for (let rx = 12; rx < LOGICAL_WIDTH; rx += 32) {
      px(ctx, rx, LOGICAL_HEIGHT - 102, 2, 10, '#4E6791');
      px(ctx, rx, LOGICAL_HEIGHT - 103, 2, 2, PALETTE.SPIRE_CRIMSON);
    }

    // Sweeping golden neural fiber arcs between pillars (wraps seamlessly at 640px)
    ctx.strokeStyle = 'rgba(255, 216, 89, 0.24)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < pillarXs.length; i++) {
      const x1 = pillarXs[i] + 11;
      const x2 = i < pillarXs.length - 1 ? pillarXs[i + 1] + 11 : pillarXs[0] + LOGICAL_WIDTH + 11;
      const y1 = i % 2 === 0 ? 64 : 96;
      const y2 = (i + 1) % 2 === 0 ? 64 : 96;
      const drawArc = (ox: number) => {
        ctx.beginPath();
        ctx.moveTo(x1 + ox, y1);
        ctx.quadraticCurveTo((x1 + x2) * 0.5 + ox, Math.min(y1, y2) - 24, x2 + ox, y2);
        ctx.stroke();
      };
      drawArc(0);
      if (x2 > LOGICAL_WIDTH) drawArc(-LOGICAL_WIDTH);
    }
    return canvas;
  }

  // Act I Wasteland Mid Layer (original rusted industrial girders & sagging cables)
  const pillarXs = [36, 198, 364, 528];
  for (let i = 0; i < pillarXs.length; i++) {
    const gx = pillarXs[i];
    const topY = i % 2 === 0 ? 48 : 88;
    px(ctx, gx, topY, 20, LOGICAL_HEIGHT - topY, '#141926');
    px(ctx, gx + 2, topY, 3, LOGICAL_HEIGHT - topY, PALETTE.STEEL_DARK);
    px(ctx, gx + 15, topY, 3, LOGICAL_HEIGHT - topY, PALETTE.RUST_DARK);

    for (let y = topY + 12; y < LOGICAL_HEIGHT; y += 26) {
      px(ctx, gx + 2, y, 16, 3, PALETTE.STEEL_MID);
      for (let d = 0; d < 14; d += 2) {
        px(ctx, gx + 3 + d, y + 3 + d, 2, 2, PALETTE.RUST_DARK);
      }
    }

    const beamDir = i % 2 === 0 ? 1 : -1;
    const beamX = beamDir > 0 ? gx + 20 : gx - 48;
    px(ctx, beamX, topY + 42, 48, 8, '#171E2E');
    px(ctx, beamX, topY + 42, 48, 2, PALETTE.RUST_BROWN);
  }

  px(ctx, 0, LOGICAL_HEIGHT - 84, LOGICAL_WIDTH, 10, '#131826');
  px(ctx, 0, LOGICAL_HEIGHT - 84, LOGICAL_WIDTH, 2, PALETTE.STEEL_MID);
  for (let rx = 8; rx < LOGICAL_WIDTH; rx += 24) {
    px(ctx, rx, LOGICAL_HEIGHT - 96, 2, 12, PALETTE.STEEL_DARK);
  }
  px(ctx, 0, LOGICAL_HEIGHT - 96, LOGICAL_WIDTH, 1, PALETTE.STEEL_MID);

  ctx.strokeStyle = '#1E273B';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < pillarXs.length; i++) {
    const x1 = pillarXs[i] + 10;
    const x2 = i < pillarXs.length - 1 ? pillarXs[i + 1] + 10 : pillarXs[0] + LOGICAL_WIDTH + 10;
    const y1 = i % 2 === 0 ? 74 : 112;
    const y2 = (i + 1) % 2 === 0 ? 74 : 112;
    const sag = 34 + (i % 2) * 14;

    const drawCable = (offsetX: number) => {
      ctx.beginPath();
      ctx.moveTo(x1 + offsetX, y1);
      ctx.quadraticCurveTo((x1 + x2) * 0.5 + offsetX, Math.max(y1, y2) + sag, x2 + offsetX, y2);
      ctx.stroke();
    };
    drawCable(0);
    if (x2 > LOGICAL_WIDTH) {
      drawCable(-LOGICAL_WIDTH);
    }
  }

  px(ctx, 202, 118, 12, 4, PALETTE.NEON_AMBER_DIM);
  px(ctx, 532, 134, 12, 4, PALETTE.NEON_CYAN_DIM);

  drawMatrix(
    ctx,
    ['.###.', '#.c.#', '.###.'],
    { '#': PALETTE.RUST_BROWN, c: PALETTE.NEON_CYAN_DIM },
    41,
    78,
    2,
  );

  return canvas;
}

export function renderParallaxBackground(
  biomeParallax: Record<BiomeId, BiomeParallaxSet>,
  ctx: CanvasRenderingContext2D,
  cameraX: number,
  cameraY: number,
  time: number,
  isBossRoom: boolean,
  biome: BiomeId = 'wasteland',
): void {
  ctx.imageSmoothingEnabled = false;
  const para = biomeParallax[biome] ?? biomeParallax.wasteland;
  const def = BIOME_DEFS[biome] ?? BIOME_DEFS.wasteland;

  // Layer 0: Biome sky gradient (normal or ominous boss atmosphere)
  ctx.drawImage(isBossRoom ? para.skyBoss : para.skyNormal, 0, 0);

  // Subtle atmospheric horizon glow pulse
  const pulse = 0.5 + 0.5 * Math.sin(time * (isBossRoom ? 2.4 : 0.9));
  ctx.save();
  ctx.fillStyle = isBossRoom ? def.secondaryColor : def.accentColor;
  ctx.globalAlpha = isBossRoom ? 0.065 + pulse * 0.06 : 0.032 + pulse * 0.025;
  ctx.fillRect(0, LOGICAL_HEIGHT - 130, LOGICAL_WIDTH, 130);

  // Act III Spire zenith golden light shafts
  if (biome === 'spire') {
    ctx.fillStyle = isBossRoom ? PALETTE.SPIRE_CRIMSON : PALETTE.SPIRE_GOLD;
    for (let i = 0; i < 4; i++) {
      const beamX = ((i * 175 + Math.sin(time * 0.35 + i) * 18 - cameraX * 0.05) % (LOGICAL_WIDTH + 90) + (LOGICAL_WIDTH + 90)) % (LOGICAL_WIDTH + 90) - 45;
      ctx.globalAlpha = (isBossRoom ? 0.045 : 0.035) * (0.65 + 0.35 * Math.sin(time * 1.1 + i * 1.7));
      ctx.beginPath();
      ctx.moveTo(beamX, 0);
      ctx.lineTo(beamX + 34, 0);
      ctx.lineTo(beamX - 24, LOGICAL_HEIGHT);
      ctx.lineTo(beamX - 64, LOGICAL_HEIGHT);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();

  // Layer 1: Far biome skyline / reactor silos / mega-spires (0.12x parallax)
  const farShiftX = (((-cameraX * 0.12) % LOGICAL_WIDTH) + LOGICAL_WIDTH) % LOGICAL_WIDTH;
  const farShiftY = Math.round(Math.max(-24, Math.min(24, -cameraY * 0.04)));
  const fx1 = Math.floor(farShiftX) - LOGICAL_WIDTH;
  const fx2 = Math.floor(farShiftX);
  ctx.drawImage(para.farLayer, fx1, farShiftY);
  ctx.drawImage(para.farLayer, fx2, farShiftY);

  // Animated rooftop / reactor / spire beacons on the far skyline
  for (let i = 0; i < para.beacons.length; i++) {
    const b = para.beacons[i];
    const blink = Math.sin(time * 3.1 + b.phase);
    if (blink < 0.15) continue;
    const bx = Math.floor(((b.x + farShiftX) % LOGICAL_WIDTH + LOGICAL_WIDTH) % LOGICAL_WIDTH);
    const by = b.y + farShiftY;
    ctx.fillStyle = b.color;
    ctx.globalAlpha = 0.35 + 0.65 * blink;
    ctx.fillRect(bx - 1, by - 1, 3, 3);
    ctx.fillStyle = PALETTE.WHITE;
    ctx.fillRect(bx, by, 1, 1);
  }
  ctx.globalAlpha = 1;

  // Layer 2: Midground architectural layer (0.28x parallax)
  const midShiftX = (((-cameraX * 0.28) % LOGICAL_WIDTH) + LOGICAL_WIDTH) % LOGICAL_WIDTH;
  const midShiftY = Math.round(Math.max(-36, Math.min(36, -cameraY * 0.09)));
  const mx1 = Math.floor(midShiftX) - LOGICAL_WIDTH;
  const mx2 = Math.floor(midShiftX);
  ctx.drawImage(para.midLayer, mx1, midShiftY);
  ctx.drawImage(para.midLayer, mx2, midShiftY);

  // Biome-specific live foreground parallax accents
  if (biome === 'refinery') {
    // Rising glowing acid bubbles inside refinery bio-vats + dripping pipe droplets
    ctx.save();
    const vatXs = [106, 268, 434, 594];
    for (let i = 0; i < vatXs.length; i++) {
      const vx = Math.floor(((vatXs[i] + midShiftX) % LOGICAL_WIDTH + LOGICAL_WIDTH) % LOGICAL_WIDTH);
      for (let b = 0; b < 3; b++) {
        const cycle = (time * (0.45 + b * 0.18) + i * 0.37 + b * 0.29) % 1;
        const by = Math.round(LOGICAL_HEIGHT - 36 - cycle * 88) + midShiftY;
        const bx = vx + Math.round(Math.sin(time * 2.5 + i + b * 2) * 8);
        ctx.fillStyle = b === 0 ? PALETTE.WHITE : PALETTE.ACID_GREEN;
        ctx.globalAlpha = 0.38 * (1 - Math.abs(cycle - 0.5) * 1.4);
        ctx.fillRect(bx, by, b === 2 ? 3 : 2, b === 2 ? 3 : 2);
      }
    }
    // Acid-green chemical haze along refinery floor
    ctx.fillStyle = PALETTE.ACID_GREEN;
    ctx.globalAlpha = 0.045 + 0.03 * pulse;
    ctx.fillRect(0, LOGICAL_HEIGHT - 64, LOGICAL_WIDTH, 64);
    ctx.restore();
  } else if (biome === 'spire') {
    // Drifting glowing high-altitude cloud sea along lower skyline
    ctx.save();
    const cloudShift = (time * 12 - cameraX * 0.18) % LOGICAL_WIDTH;
    for (let i = 0; i < 9; i++) {
      const cx = (((i * 86 + cloudShift) % (LOGICAL_WIDTH + 120)) + (LOGICAL_WIDTH + 120)) % (LOGICAL_WIDTH + 120) - 60;
      const cy = LOGICAL_HEIGHT - 34 + (i % 3) * 10 + Math.round(Math.sin(time * 0.8 + i) * 3);
      const cw = 68 + (i % 4) * 22;
      ctx.fillStyle = isBossRoom ? PALETTE.SPIRE_CRIMSON : PALETTE.SPIRE_TITANIUM;
      ctx.globalAlpha = 0.09 + 0.03 * pulse;
      ctx.fillRect(Math.round(cx), cy, cw, 16);
      ctx.fillStyle = PALETTE.SPIRE_GOLD;
      ctx.globalAlpha = 0.12 + 0.05 * pulse;
      ctx.fillRect(Math.round(cx) + 4, cy, cw - 8, 2);
    }
    ctx.restore();
  }

  // Subtle dark vignette to anchor foreground combat readability
  ctx.fillStyle = biome === 'spire' ? 'rgba(8, 12, 24, 0.22)' : 'rgba(5, 7, 12, 0.28)';
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
}
