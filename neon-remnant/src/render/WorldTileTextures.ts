import {
  BIOME_DEFS,
  PALETTE,
  TILE_SIZE,
} from '../core/Config';
import type {
  BiomeId,
} from '../types/game';
import {
  createOffscreenCanvas,
  px,
} from '../assets/PixelUtils';

export interface BiomeTileSet {
  solidBody: HTMLCanvasElement[];
  solidTop: HTMLCanvasElement[];
  oneWay: HTMLCanvasElement;
}



export interface WorldTileAssets {
  biomeTiles: Record<BiomeId, BiomeTileSet>;
  tileCrackedWall: HTMLCanvasElement;
  tileCrackedWallGlow: HTMLCanvasElement;
  tileHazardSpike: HTMLCanvasElement;
  tileLaserCapTop: HTMLCanvasElement;
  tileLaserCapBottom: HTMLCanvasElement;
  tileLockedDoorVert: HTMLCanvasElement;
  tileLockedDoorHoriz: HTMLCanvasElement;
  tileJumpPad: HTMLCanvasElement;
  tileCrumbleIntact: HTMLCanvasElement;
  tileCrumbleWarn: HTMLCanvasElement;
}

export function bakeAllWorldTiles(): WorldTileAssets {
  return {
    biomeTiles: {
      wasteland: {
        solidBody: [0, 1, 2, 3].map((v) => bakeSolidTile(v, false, 'wasteland')),
        solidTop: [0, 1, 2, 3].map((v) => bakeSolidTile(v, true, 'wasteland')),
        oneWay: bakeOneWayTile('wasteland'),
      },
      refinery: {
        solidBody: [0, 1, 2, 3].map((v) => bakeSolidTile(v, false, 'refinery')),
        solidTop: [0, 1, 2, 3].map((v) => bakeSolidTile(v, true, 'refinery')),
        oneWay: bakeOneWayTile('refinery'),
      },
      spire: {
        solidBody: [0, 1, 2, 3].map((v) => bakeSolidTile(v, false, 'spire')),
        solidTop: [0, 1, 2, 3].map((v) => bakeSolidTile(v, true, 'spire')),
        oneWay: bakeOneWayTile('spire'),
      },
    },
    tileCrackedWall: bakeCrackedWallTile(false),
    tileCrackedWallGlow: bakeCrackedWallTile(true),
    tileHazardSpike: bakeHazardSpikeTile(),
    tileLaserCapTop: bakeLaserEmitterCap(true),
    tileLaserCapBottom: bakeLaserEmitterCap(false),
    tileLockedDoorVert: bakeLockedDoorTile(false),
    tileLockedDoorHoriz: bakeLockedDoorTile(true),
    tileJumpPad: bakeJumpPadTile(),
    tileCrumbleIntact: bakeCrumbleFloorTile(false),
    tileCrumbleWarn: bakeCrumbleFloorTile(true),
  };
}



function bakeSolidTile(
  variant: number,
  hasTopBevel: boolean,
  biome: BiomeId = 'wasteland',
): HTMLCanvasElement {
  const [canvas, ctx] = createOffscreenCanvas(TILE_SIZE, TILE_SIZE);

  if (biome === 'refinery') {
    // Act II Bio-Acid Refinery: dark violet corroded industrial plates + toxic acid-green pipe seams
    const dark = BIOME_DEFS.refinery.steelDark;
    const mid = BIOME_DEFS.refinery.steelMid;
    const light = BIOME_DEFS.refinery.steelLight;
    px(ctx, 0, 0, TILE_SIZE, TILE_SIZE, dark);
    px(ctx, 1, 1, TILE_SIZE - 2, TILE_SIZE - 2, mid);
    px(ctx, 2, 2, TILE_SIZE - 4, TILE_SIZE - 4, dark);
    // Corroded bio-bolts
    px(ctx, 3, 3, 2, 2, light);
    px(ctx, 27, 3, 2, 2, light);
    px(ctx, 3, 27, 2, 2, light);
    px(ctx, 27, 27, 2, 2, light);

    if (variant === 0) {
      // Horizontal corrosive chemical conduit pipe
      px(ctx, 2, 13, TILE_SIZE - 4, 6, '#120A1E');
      px(ctx, 2, 14, TILE_SIZE - 4, 4, PALETTE.ACID_GREEN_DIM);
      px(ctx, 6, 15, 18, 1, PALETTE.ACID_GREEN);
      px(ctx, 13, 12, 5, 8, light);
    } else if (variant === 1) {
      // Bio-reactor pressure grille + leaking toxic stain
      px(ctx, 6, 8, 20, 16, PALETTE.BLACK);
      for (let vy = 10; vy <= 20; vy += 4) {
        px(ctx, 8, vy, 16, 2, mid);
      }
      px(ctx, 10, 10, 4, 12, PALETTE.ACID_GREEN_DIM);
      px(ctx, 11, 11, 2, 8, PALETTE.ACID_GREEN);
    } else if (variant === 2) {
      // Corroded diagonal violet steel tank bulkhead
      px(ctx, 4, 4, 24, 24, '#241638');
      px(ctx, 6, 6, 20, 20, dark);
      for (let d = 0; d < 18; d += 2) {
        px(ctx, 6 + d, 6 + d, 3, 3, mid);
      }
      px(ctx, 13, 13, 6, 6, PALETTE.REFINERY_PURPLE);
      px(ctx, 15, 15, 2, 2, PALETTE.ACID_GREEN);
    } else {
      // Double bio-valve wall plate
      px(ctx, 4, 9, 24, 3, mid);
      px(ctx, 4, 20, 24, 3, mid);
      px(ctx, 12, 6, 8, 20, '#27193D');
      px(ctx, 15, 8, 2, 16, PALETTE.ACID_GREEN_DIM);
      px(ctx, 23, 14, 3, 2, PALETTE.ACID_GREEN);
    }

    px(ctx, 0, TILE_SIZE - 1, TILE_SIZE, 1, PALETTE.BLACK);
    px(ctx, TILE_SIZE - 1, 0, 1, TILE_SIZE, PALETTE.BLACK);

    if (hasTopBevel) {
      px(ctx, 0, 0, TILE_SIZE, 6, mid);
      px(ctx, 0, 0, TILE_SIZE, 2, '#9975CC');
      px(ctx, 0, 2, TILE_SIZE, 2, light);
      px(ctx, 0, 6, TILE_SIZE, 1, PALETTE.BLACK);
      for (let tx = 3; tx < TILE_SIZE - 2; tx += 8) {
        px(ctx, tx, 2, 4, 2, dark);
      }
      // Glowing toxic acid-green pipe rim accent along top edge
      px(ctx, variant % 2 === 0 ? 4 : 12, 4, 14, 1, PALETTE.ACID_GREEN);
      if (variant === 0 || variant === 2) {
        px(ctx, 18, 1, 5, 1, PALETTE.ACID_GREEN);
      }
    }
    return canvas;
  }

  if (biome === 'spire') {
    // Act III Skyline Neural Spire: pristine white-titanium armor blocks + gold/crimson circuits
    const dark = PALETTE.SPIRE_TITANIUM_DARK;
    const mid = PALETTE.SPIRE_TITANIUM_MID;
    const light = PALETTE.SPIRE_TITANIUM;
    px(ctx, 0, 0, TILE_SIZE, TILE_SIZE, dark);
    px(ctx, 1, 1, TILE_SIZE - 2, TILE_SIZE - 2, mid);
    px(ctx, 2, 2, TILE_SIZE - 4, TILE_SIZE - 4, '#546480');
    // High-tech titanium micro-fasteners
    px(ctx, 3, 3, 2, 2, light);
    px(ctx, 27, 3, 2, 2, light);
    px(ctx, 3, 27, 2, 2, light);
    px(ctx, 27, 27, 2, 2, light);

    if (variant === 0) {
      // Pristine white-titanium recessed armor plate + radiant gold neural trace
      px(ctx, 4, 4, 24, 24, mid);
      px(ctx, 5, 5, 22, 10, '#8598B8');
      px(ctx, 4, 15, 24, 2, dark);
      px(ctx, 6, 15, 16, 1, PALETTE.SPIRE_GOLD);
      px(ctx, 22, 15, 3, 1, PALETTE.WHITE);
    } else if (variant === 1) {
      // Radiant crimson-gold optical relay bus
      px(ctx, 5, 7, 22, 18, dark);
      px(ctx, 7, 9, 18, 14, '#2A354A');
      px(ctx, 9, 12, 14, 2, PALETTE.SPIRE_GOLD);
      px(ctx, 9, 18, 14, 2, PALETTE.SPIRE_CRIMSON);
      px(ctx, 14, 10, 4, 12, light);
    } else if (variant === 2) {
      // Clean stepped titanium hexagonal core tile
      px(ctx, 4, 4, 24, 24, '#7E91B0');
      px(ctx, 7, 7, 18, 18, dark);
      px(ctx, 10, 10, 12, 12, mid);
      px(ctx, 14, 14, 4, 4, PALETTE.SPIRE_GOLD);
      px(ctx, 15, 15, 2, 2, PALETTE.WHITE);
    } else {
      // Vertical neural circuit channels
      px(ctx, 4, 4, 24, 24, '#607291');
      px(ctx, 9, 3, 3, 26, dark);
      px(ctx, 20, 3, 3, 26, dark);
      px(ctx, 10, 5, 1, 22, PALETTE.SPIRE_GOLD);
      px(ctx, 21, 5, 1, 22, PALETTE.SPIRE_CRIMSON);
      px(ctx, 14, 13, 4, 6, light);
    }

    px(ctx, 0, TILE_SIZE - 1, TILE_SIZE, 1, '#1A2233');
    px(ctx, TILE_SIZE - 1, 0, 1, TILE_SIZE, '#1A2233');

    if (hasTopBevel) {
      px(ctx, 0, 0, TILE_SIZE, 6, mid);
      px(ctx, 0, 0, TILE_SIZE, 2, PALETTE.WHITE);
      px(ctx, 0, 2, TILE_SIZE, 2, light);
      px(ctx, 0, 6, TILE_SIZE, 1, dark);
      for (let tx = 4; tx < TILE_SIZE - 2; tx += 8) {
        px(ctx, tx, 2, 3, 2, mid);
      }
      px(
        ctx,
        6,
        4,
        20,
        1,
        variant % 2 === 0 ? PALETTE.SPIRE_GOLD : PALETTE.SPIRE_CRIMSON,
      );
    }
    return canvas;
  }

  // Act I Wasteland (original dark industrial steel & rust aesthetic)
  px(ctx, 0, 0, TILE_SIZE, TILE_SIZE, PALETTE.STEEL_DARK);

  // Subtle inset panel bevel
  px(ctx, 1, 1, TILE_SIZE - 2, TILE_SIZE - 2, PALETTE.STEEL_MID);
  px(ctx, 2, 2, TILE_SIZE - 4, TILE_SIZE - 4, PALETTE.STEEL_DARK);

  // Corner rivets
  px(ctx, 3, 3, 2, 2, PALETTE.STEEL_LIGHT);
  px(ctx, 27, 3, 2, 2, PALETTE.STEEL_LIGHT);
  px(ctx, 3, 27, 2, 2, PALETTE.STEEL_LIGHT);
  px(ctx, 27, 27, 2, 2, PALETTE.STEEL_LIGHT);

  // Variant architectural detail (plates, rust patches, vents, conduits)
  if (variant === 0) {
    px(ctx, 2, 15, TILE_SIZE - 4, 2, PALETTE.BLACK);
    px(ctx, 15, 2, 2, 13, PALETTE.BLACK);
    px(ctx, 4, 19, 10, 6, PALETTE.RUST_DARK);
    px(ctx, 5, 20, 7, 3, PALETTE.RUST_BROWN);
  } else if (variant === 1) {
    px(ctx, 6, 8, 20, 16, PALETTE.BLACK);
    for (let vy = 10; vy <= 20; vy += 4) {
      px(ctx, 8, vy, 16, 2, PALETTE.STEEL_MID);
    }
    px(ctx, 24, 6, 4, 4, PALETTE.RUST_BROWN);
  } else if (variant === 2) {
    px(ctx, 4, 4, 24, 24, PALETTE.RUST_DARK);
    px(ctx, 6, 6, 20, 20, PALETTE.STEEL_DARK);
    for (let d = 0; d < 18; d += 2) {
      px(ctx, 6 + d, 6 + d, 3, 3, PALETTE.RUST_BROWN);
    }
    px(ctx, 13, 13, 6, 6, PALETTE.STEEL_MID);
  } else {
    px(ctx, 3, 10, 26, 3, PALETTE.STEEL_MID);
    px(ctx, 3, 19, 26, 3, PALETTE.RUST_BROWN);
    px(ctx, 10, 6, 4, 20, PALETTE.STEEL_MID);
    px(ctx, 22, 14, 3, 2, PALETTE.NEON_CYAN_DIM);
  }

  px(ctx, 0, TILE_SIZE - 1, TILE_SIZE, 1, PALETTE.BLACK);
  px(ctx, TILE_SIZE - 1, 0, 1, TILE_SIZE, PALETTE.BLACK);

  if (hasTopBevel) {
    px(ctx, 0, 0, TILE_SIZE, 6, PALETTE.STEEL_MID);
    px(ctx, 0, 0, TILE_SIZE, 2, PALETTE.TEXT_DIM);
    px(ctx, 0, 2, TILE_SIZE, 2, PALETTE.STEEL_LIGHT);
    px(ctx, 0, 6, TILE_SIZE, 1, PALETTE.BLACK);
    for (let tx = 3; tx < TILE_SIZE - 2; tx += 8) {
      px(ctx, tx, 2, 4, 2, PALETTE.STEEL_MID);
    }
    if (variant === 1 || variant === 3) {
      px(ctx, 10, 4, 12, 1, PALETTE.NEON_CYAN_DIM);
    } else {
      px(ctx, 6, 4, 8, 1, PALETTE.RUST_LIGHT);
    }
  }

  return canvas;
}

function bakeOneWayTile(biome: BiomeId = 'wasteland'): HTMLCanvasElement {
  const [canvas, ctx] = createOffscreenCanvas(TILE_SIZE, TILE_SIZE);

  const stripeColor =
    biome === 'refinery'
      ? PALETTE.ACID_GREEN
      : biome === 'spire'
        ? PALETTE.SPIRE_GOLD
        : PALETTE.NEON_AMBER;
  const darkBase =
    biome === 'refinery'
      ? BIOME_DEFS.refinery.steelDark
      : biome === 'spire'
        ? PALETTE.SPIRE_TITANIUM_DARK
        : PALETTE.STEEL_DARK;
  const midDeck =
    biome === 'refinery'
      ? BIOME_DEFS.refinery.steelMid
      : biome === 'spire'
        ? PALETTE.SPIRE_TITANIUM_MID
        : PALETTE.STEEL_MID;
  const lightDeck =
    biome === 'refinery'
      ? BIOME_DEFS.refinery.steelLight
      : biome === 'spire'
        ? PALETTE.SPIRE_TITANIUM
        : PALETTE.STEEL_LIGHT;
  const pipColor =
    biome === 'refinery'
      ? PALETTE.REFINERY_PURPLE
      : biome === 'spire'
        ? PALETTE.SPIRE_CRIMSON
        : PALETTE.NEON_CYAN;

  for (let x = 0; x < TILE_SIZE; x += 8) {
    px(ctx, x, 0, 4, 3, stripeColor);
    px(ctx, x + 4, 0, 4, 3, darkBase);
  }
  px(ctx, 0, 0, TILE_SIZE, 1, PALETTE.WHITE);
  px(ctx, 0, 3, TILE_SIZE, 2, lightDeck);
  px(ctx, 0, 5, TILE_SIZE, 4, darkBase);
  for (let gx = 3; gx < TILE_SIZE - 3; gx += 6) {
    ctx.clearRect(gx, 5, 3, 3);
  }
  px(ctx, 0, 9, TILE_SIZE, 2, midDeck);
  px(ctx, 0, 11, TILE_SIZE, 1, PALETTE.BLACK);
  px(ctx, 2, 11, 3, 4, darkBase);
  px(ctx, 27, 11, 3, 4, darkBase);
  px(ctx, 7, 9, 2, 1, pipColor);
  px(ctx, 23, 9, 2, 1, pipColor);

  return canvas;
}

/** v5.0 Electromagnetic Jump Pad ('!') deck plate base (32x32, anchored to bottom floor) */
function bakeJumpPadTile(): HTMLCanvasElement {
  const [canvas, ctx] = createOffscreenCanvas(TILE_SIZE, TILE_SIZE);
  // Anchored metallic electromagnetic base plate (bottom 14px)
  px(ctx, 0, 22, TILE_SIZE, 10, PALETTE.BLACK);
  px(ctx, 1, 23, TILE_SIZE - 2, 8, PALETTE.STEEL_DARK);
  px(ctx, 2, 24, TILE_SIZE - 4, 5, PALETTE.STEEL_MID);
  // Angled launch clamps on left & right edges
  px(ctx, 1, 18, 5, 6, PALETTE.BLACK);
  px(ctx, 2, 19, 3, 4, PALETTE.SPIRE_GOLD);
  px(ctx, 26, 18, 5, 6, PALETTE.BLACK);
  px(ctx, 27, 19, 3, 4, PALETTE.SPIRE_GOLD);
  // Central cyan electromagnetic coil bed
  px(ctx, 6, 19, 20, 5, PALETTE.BLACK);
  px(ctx, 7, 20, 18, 3, PALETTE.NEON_CYAN_DIM);
  px(ctx, 8, 20, 16, 2, PALETTE.NEON_CYAN);
  px(ctx, 10, 20, 12, 1, PALETTE.WHITE);
  // Caution notches along bottom skirt
  for (let x = 4; x < TILE_SIZE - 4; x += 6) {
    px(ctx, x, 27, 3, 2, PALETTE.NEON_AMBER);
  }
  return canvas;
}

/** v5.0 Crumble Floor ('~') fractured cyber-deck tile (32x32, top walkable 14px) */
function bakeCrumbleFloorTile(warning: boolean): HTMLCanvasElement {
  const [canvas, ctx] = createOffscreenCanvas(TILE_SIZE, TILE_SIZE);
  const frame = warning ? '#5A1624' : PALETTE.STEEL_DARK;
  const plate = warning ? '#8A2835' : PALETTE.STEEL_MID;
  const crack = warning ? PALETTE.SPIRE_CRIMSON : PALETTE.NEON_AMBER;
  const rim = warning ? PALETTE.WHITE : PALETTE.NEON_CYAN;

  px(ctx, 0, 0, TILE_SIZE, 13, PALETTE.BLACK);
  px(ctx, 1, 1, TILE_SIZE - 2, 11, frame);
  px(ctx, 2, 2, 12, 9, plate);
  px(ctx, 16, 2, 14, 9, plate);
  // Top crisp readable walkable edge
  px(ctx, 0, 0, TILE_SIZE, 2, rim);
  px(ctx, 4, 0, 5, 2, crack);
  px(ctx, 22, 0, 5, 2, crack);
  // Glowing diagonal fracture fault lines
  px(ctx, 13, 2, 3, 9, PALETTE.BLACK);
  px(ctx, 14, 2, 1, 9, crack);
  px(ctx, 6, 5, 8, 2, PALETTE.BLACK);
  px(ctx, 7, 5, 6, 1, crack);
  px(ctx, 17, 7, 9, 2, PALETTE.BLACK);
  px(ctx, 18, 7, 7, 1, crack);
  // Hanging jagged underside teeth
  px(ctx, 4, 13, 5, 2, frame);
  px(ctx, 15, 13, 4, 3, frame);
  px(ctx, 24, 13, 4, 2, frame);
  return canvas;
}

function bakeCrackedWallTile(glowLayerOnly: boolean): HTMLCanvasElement {
  const [canvas, ctx] = createOffscreenCanvas(TILE_SIZE, TILE_SIZE);

  if (!glowLayerOnly) {
    // Heavy rusted reinforced barricade block
    px(ctx, 0, 0, TILE_SIZE, TILE_SIZE, PALETTE.BLACK);
    px(ctx, 1, 1, TILE_SIZE - 2, TILE_SIZE - 2, PALETTE.RUST_DARK);
    px(ctx, 2, 2, TILE_SIZE - 4, TILE_SIZE - 4, PALETTE.RUST_BROWN);
    px(ctx, 3, 3, 12, 11, PALETTE.STEEL_DARK);
    px(ctx, 17, 16, 12, 13, PALETTE.STEEL_DARK);
    px(ctx, 4, 18, 10, 10, PALETTE.RUST_LIGHT);
    px(ctx, 18, 4, 10, 10, PALETTE.RUST_LIGHT);
    // Dark fissure grooves beneath amber cracks
    const darkCracks: ReadonlyArray<[number, number, number, number]> = [
      [2, 14, 10, 3],
      [10, 10, 6, 4],
      [14, 4, 4, 12],
      [14, 14, 14, 4],
      [16, 16, 4, 13],
      [6, 22, 12, 3],
    ];
    for (const [x, y, w, h] of darkCracks) {
      px(ctx, x, y, w, h, PALETTE.BLACK);
    }
  }

  // Unmistakable glowing amber fracture cracks radiating across the block
  const amber = glowLayerOnly ? PALETTE.WHITE : PALETTE.NEON_AMBER;
  const outer = PALETTE.NEON_AMBER;
  const cracks: ReadonlyArray<[number, number, number, number]> = [
    [3, 15, 9, 2],
    [10, 12, 5, 3],
    [15, 3, 2, 13],
    [15, 15, 14, 2],
    [17, 16, 2, 13],
    [7, 23, 11, 2],
    [22, 10, 4, 6],
  ];
  for (const [x, y, w, h] of cracks) {
    if (glowLayerOnly) {
      px(ctx, x - 1, y - 1, w + 2, h + 2, outer);
    }
    px(ctx, x, y, w, h, amber);
  }

  return canvas;
}

function bakeHazardSpikeTile(): HTMLCanvasElement {
  const [canvas, ctx] = createOffscreenCanvas(TILE_SIZE, TILE_SIZE);

  // Rusted base mounting plate along bottom
  px(ctx, 0, 26, TILE_SIZE, 6, PALETTE.BLACK);
  px(ctx, 1, 27, TILE_SIZE - 2, 4, PALETTE.RUST_DARK);
  px(ctx, 2, 27, TILE_SIZE - 4, 2, PALETTE.STEEL_MID);

  // 4 razor-sharp jagged acid-green spikes
  const spikeXs = [0, 8, 16, 24];
  for (let i = 0; i < spikeXs.length; i++) {
    const sx = spikeXs[i];
    const topY = i % 2 === 0 ? 12 : 11;
    // Dark outline & metallic base
    px(ctx, sx + 1, 21, 6, 6, PALETTE.BLACK);
    px(ctx, sx + 2, 16, 4, 6, PALETTE.BLACK);
    px(ctx, sx + 3, topY, 2, 6, PALETTE.BLACK);

    // Steel lower blade
    px(ctx, sx + 2, 21, 4, 5, PALETTE.STEEL_LIGHT);
    px(ctx, sx + 2, 18, 4, 4, PALETTE.ACID_GREEN_DIM);
    // Glowing acid-green venomous edge & razor tip
    px(ctx, sx + 3, topY + 1, 2, 9, PALETTE.ACID_GREEN);
    px(ctx, sx + 3, topY, 2, 2, PALETTE.WHITE);
  }

  return canvas;
}

function bakeLaserEmitterCap(isTop: boolean): HTMLCanvasElement {
  const [canvas, ctx] = createOffscreenCanvas(TILE_SIZE, TILE_SIZE);
  const y = isTop ? 0 : TILE_SIZE - 7;

  px(ctx, 4, y, 24, 7, PALETTE.BLACK);
  px(ctx, 5, y + 1, 22, 5, PALETTE.STEEL_MID);
  px(ctx, 6, y + 1, 20, 2, PALETTE.STEEL_LIGHT);
  // Emitter lens ports
  const lensY = isTop ? y + 5 : y;
  px(ctx, 9, lensY, 6, 2, PALETTE.NEON_MAGENTA);
  px(ctx, 17, lensY, 6, 2, PALETTE.NEON_MAGENTA);
  px(ctx, 11, lensY, 2, 2, PALETTE.WHITE);
  px(ctx, 19, lensY, 2, 2, PALETTE.WHITE);
  // Amber caution side bolts
  px(ctx, 6, y + 3, 2, 2, PALETTE.NEON_AMBER);
  px(ctx, 24, y + 3, 2, 2, PALETTE.NEON_AMBER);

  return canvas;
}

/**
 * v4.0 Pre-bakes armored unphaseable combat lockdown blast-door base tiles (32x32).
 * Crimson-amber armored frame + industrial hazard stripes, unmistakably solid vs magenta LaserGate.
 */
function bakeLockedDoorTile(horizontal: boolean): HTMLCanvasElement {
  const [canvas, ctx] = createOffscreenCanvas(TILE_SIZE, TILE_SIZE);

  // Heavy armored bulkhead backing
  px(ctx, 0, 0, TILE_SIZE, TILE_SIZE, PALETTE.BLACK);
  px(ctx, 1, 1, TILE_SIZE - 2, TILE_SIZE - 2, '#221018');

  if (horizontal) {
    // Top & bottom reinforced steel blast rails with crimson-amber hazard stripes
    px(ctx, 0, 0, TILE_SIZE, 7, PALETTE.STEEL_DARK);
    px(ctx, 0, TILE_SIZE - 7, TILE_SIZE, 7, PALETTE.STEEL_DARK);
    px(ctx, 0, 2, TILE_SIZE, 4, PALETTE.STEEL_MID);
    px(ctx, 0, TILE_SIZE - 6, TILE_SIZE, 4, PALETTE.STEEL_MID);

    // Diagonal crimson-amber caution hazard stripes along top & bottom armored borders
    for (let x = 0; x < TILE_SIZE; x += 8) {
      px(ctx, x, 2, 4, 4, PALETTE.NEON_AMBER);
      px(ctx, x + 4, 2, 4, 4, '#45121D');
      px(ctx, x + 2, TILE_SIZE - 6, 4, 4, PALETTE.NEON_AMBER);
      px(ctx, (x + 6) % TILE_SIZE, TILE_SIZE - 6, 4, 4, '#45121D');
    }

    // Inner armored shutter ribs & dark containment chamber
    px(ctx, 0, 7, TILE_SIZE, 1, PALETTE.BLACK);
    px(ctx, 0, TILE_SIZE - 8, TILE_SIZE, 1, PALETTE.BLACK);
    for (let x = 2; x < TILE_SIZE - 2; x += 6) {
      px(ctx, x, 8, 2, TILE_SIZE - 16, '#3A1824');
    }
    // Corner heavy lock bolts
    px(ctx, 1, 8, 3, 3, PALETTE.STEEL_LIGHT);
    px(ctx, TILE_SIZE - 4, 8, 3, 3, PALETTE.STEEL_LIGHT);
    px(ctx, 1, TILE_SIZE - 11, 3, 3, PALETTE.STEEL_LIGHT);
    px(ctx, TILE_SIZE - 4, TILE_SIZE - 11, 3, 3, PALETTE.STEEL_LIGHT);
  } else {
    // Left & right reinforced steel blast jambs with crimson-amber hazard stripes
    px(ctx, 0, 0, 7, TILE_SIZE, PALETTE.STEEL_DARK);
    px(ctx, TILE_SIZE - 7, 0, 7, TILE_SIZE, PALETTE.STEEL_DARK);
    px(ctx, 2, 0, 4, TILE_SIZE, PALETTE.STEEL_MID);
    px(ctx, TILE_SIZE - 6, 0, 4, TILE_SIZE, PALETTE.STEEL_MID);

    // Vertical crimson-amber hazard stripes along left & right armored frames
    for (let y = 0; y < TILE_SIZE; y += 8) {
      px(ctx, 2, y, 4, 4, PALETTE.NEON_AMBER);
      px(ctx, 2, y + 4, 4, 4, '#45121D');
      px(ctx, TILE_SIZE - 6, y + 2, 4, 4, PALETTE.NEON_AMBER);
      px(ctx, TILE_SIZE - 6, (y + 6) % TILE_SIZE, 4, 4, '#45121D');
    }

    // Inner armored shutter slats & lock clamps
    px(ctx, 7, 0, 1, TILE_SIZE, PALETTE.BLACK);
    px(ctx, TILE_SIZE - 8, 0, 1, TILE_SIZE, PALETTE.BLACK);
    for (let y = 2; y < TILE_SIZE - 2; y += 6) {
      px(ctx, 8, y, TILE_SIZE - 16, 2, '#3A1824');
    }
    // Heavy steel clamp housing at center
    px(ctx, 8, 12, TILE_SIZE - 16, 8, PALETTE.STEEL_DARK);
    px(ctx, 9, 13, TILE_SIZE - 18, 6, PALETTE.STEEL_MID);
    px(ctx, 8, 1, 3, 3, PALETTE.STEEL_LIGHT);
    px(ctx, TILE_SIZE - 11, 1, 3, 3, PALETTE.STEEL_LIGHT);
    px(ctx, 8, TILE_SIZE - 4, 3, 3, PALETTE.STEEL_LIGHT);
    px(ctx, TILE_SIZE - 11, TILE_SIZE - 4, 3, 3, PALETTE.STEEL_LIGHT);
  }

  return canvas;
}
