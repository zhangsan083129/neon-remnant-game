import {
  PALETTE,
} from '../core/Config';
import type {
  ChestTier,
} from '../types/game';
import {
  createOffscreenCanvas,
  px,
} from '../assets/PixelUtils';

export interface InteractableSpriteAssets {
  spriteTerminal: HTMLCanvasElement;
  spritePortalFrame: HTMLCanvasElement;
  chestSprites: Record<ChestTier, { closed: HTMLCanvasElement; open: HTMLCanvasElement }>;
  spriteAltar: HTMLCanvasElement;
  spriteShopPedestal: HTMLCanvasElement;
  spriteHealPodFull: HTMLCanvasElement;
  spriteHealPodEmpty: HTMLCanvasElement;
  spriteCursedChestClosed: HTMLCanvasElement;
  spriteCursedChestOpen: HTMLCanvasElement;
  spriteTrialObelisk: HTMLCanvasElement;
  spriteWeaponAnvil: HTMLCanvasElement;
  spriteStagePortalFrame: HTMLCanvasElement;
}

export function bakeInteractableSprites(): InteractableSpriteAssets {
  return {
    spriteTerminal: bakeTerminalSprite(),
    spritePortalFrame: bakePortalFrameSprite(),
    chestSprites: {
      supply: {
        closed: bakeChestTierSprite('supply', false),
        open: bakeChestTierSprite('supply', true),
      },
      standard: {
        closed: bakeChestTierSprite('standard', false),
        open: bakeChestTierSprite('standard', true),
      },
      golden: {
        closed: bakeChestTierSprite('golden', false),
        open: bakeChestTierSprite('golden', true),
      },
      epic: {
        closed: bakeChestTierSprite('epic', false),
        open: bakeChestTierSprite('epic', true),
      },
    },
    spriteAltar: bakeAltarSprite(),
    spriteShopPedestal: bakeShopPedestalSprite(),
    spriteHealPodFull: bakeHealPodSprite(false),
    spriteHealPodEmpty: bakeHealPodSprite(true),
    spriteCursedChestClosed: bakeCursedChestSprite(false),
    spriteCursedChestOpen: bakeCursedChestSprite(true),
    spriteTrialObelisk: bakeTrialObeliskSprite(),
    spriteWeaponAnvil: bakeWeaponAnvilSprite(),
    spriteStagePortalFrame: bakeStagePortalFrameSprite(),
  };
}

function bakeTerminalSprite(): HTMLCanvasElement {
  const [canvas, ctx] = createOffscreenCanvas(32, 42);
  // Heavy cyber terminal kiosk housing
  px(ctx, 2, 2, 28, 40, PALETTE.BLACK);
  px(ctx, 3, 3, 26, 38, PALETTE.STEEL_DARK);
  px(ctx, 4, 4, 24, 18, PALETTE.STEEL_MID);
  // Monitor bezel & glowing cyan screen
  px(ctx, 5, 5, 22, 15, PALETTE.BG_DEEP);
  px(ctx, 6, 6, 20, 13, PALETTE.NEON_CYAN_DIM);
  px(ctx, 7, 7, 18, 11, PALETTE.BG_NIGHT);
  // Keyboard console deck
  px(ctx, 3, 22, 26, 5, PALETTE.STEEL_LIGHT);
  px(ctx, 5, 23, 14, 2, PALETTE.STEEL_DARK);
  px(ctx, 22, 23, 4, 2, PALETTE.NEON_AMBER);
  // Lower cryo-capacitor panel
  px(ctx, 6, 29, 20, 10, PALETTE.RUST_DARK);
  px(ctx, 8, 31, 6, 6, PALETTE.NEON_CYAN_DIM);
  px(ctx, 10, 32, 2, 4, PALETTE.NEON_CYAN);
  px(ctx, 17, 31, 7, 2, PALETTE.STEEL_LIGHT);
  px(ctx, 17, 35, 7, 2, PALETTE.STEEL_LIGHT);
  // Top status antenna LED
  px(ctx, 24, 0, 2, 3, PALETTE.STEEL_LIGHT);
  px(ctx, 24, 0, 2, 1, PALETTE.NEON_CYAN);
  return canvas;
}

function bakePortalFrameSprite(): HTMLCanvasElement {
  const [canvas, ctx] = createOffscreenCanvas(44, 54);
  // Left & right industrial gateway pillars
  px(ctx, 2, 6, 9, 48, PALETTE.BLACK);
  px(ctx, 3, 7, 7, 46, PALETTE.STEEL_MID);
  px(ctx, 4, 8, 4, 44, PALETTE.STEEL_LIGHT);

  px(ctx, 33, 6, 9, 48, PALETTE.BLACK);
  px(ctx, 34, 7, 7, 46, PALETTE.STEEL_MID);
  px(ctx, 36, 8, 4, 44, PALETTE.STEEL_LIGHT);

  // Top arch keystone
  px(ctx, 5, 1, 34, 9, PALETTE.BLACK);
  px(ctx, 6, 2, 32, 7, PALETTE.STEEL_MID);
  px(ctx, 10, 3, 24, 4, PALETTE.STEEL_LIGHT);
  px(ctx, 18, 4, 8, 3, PALETTE.NEON_CYAN);
  px(ctx, 20, 4, 4, 2, PALETTE.WHITE);

  // Glowing vertical conduit strips & amber base stripes
  px(ctx, 8, 12, 2, 32, PALETTE.NEON_CYAN);
  px(ctx, 34, 12, 2, 32, PALETTE.NEON_CYAN);
  px(ctx, 0, 49, 44, 5, PALETTE.BLACK);
  px(ctx, 1, 50, 42, 3, PALETTE.STEEL_DARK);
  px(ctx, 4, 50, 6, 2, PALETTE.NEON_AMBER);
  px(ctx, 34, 50, 6, 2, PALETTE.NEON_AMBER);
  return canvas;
}

/**
 * v6.0 Pre-bakes crisp, silhouette-distinct closed & open pixel-art sprites for all 4 ChestTiers:
 * - supply   (30x24): Industrial olive-gray steel crate, yellow-black hazard corners, green nano-med emblem
 * - standard (30x24): Cyber-slate military pod, bright neon cyan visor core & circuit trim
 * - golden   (32x26): Ornate amber-gold encrypted vault, glowing lock core & shimmering rivets
 * - epic     (34x28): Obsidian-violet overclock vault, horned energy fins, magenta-purple plasma core
 */
function bakeChestTierSprite(tier: ChestTier, open: boolean): HTMLCanvasElement {
  if (tier === 'supply') {
    const [canvas, ctx] = createOffscreenCanvas(30, 24);
    if (!open) {
      // Industrial olive-gray steel supply crate (#596E63 / #7D9B8A)
      px(ctx, 2, 6, 26, 18, PALETTE.BLACK);
      px(ctx, 3, 7, 24, 16, '#596E63');
      // Upper lid bevel
      px(ctx, 4, 8, 22, 5, '#7D9B8A');
      px(ctx, 4, 8, 22, 1, '#A8D8B9');
      px(ctx, 3, 13, 24, 1, PALETTE.BLACK);
      // Lower ribbed olive-gray steel hull
      px(ctx, 4, 14, 22, 8, '#465950');
      px(ctx, 7, 15, 2, 6, '#36453E');
      px(ctx, 21, 15, 2, 6, '#36453E');
      // Yellow-black warning corners on top left & top right
      px(ctx, 3, 7, 5, 4, PALETTE.BLACK);
      px(ctx, 3, 7, 2, 2, PALETTE.NEON_AMBER);
      px(ctx, 5, 9, 2, 2, PALETTE.NEON_AMBER);
      px(ctx, 22, 7, 5, 4, PALETTE.BLACK);
      px(ctx, 25, 7, 2, 2, PALETTE.NEON_AMBER);
      px(ctx, 23, 9, 2, 2, PALETTE.NEON_AMBER);
      // Reinforced bottom corner bumpers
      px(ctx, 3, 20, 4, 3, '#7D9B8A');
      px(ctx, 23, 20, 4, 3, '#7D9B8A');
      // Central recessed green nano-med / battery emblem
      px(ctx, 10, 10, 10, 9, PALETTE.BLACK);
      px(ctx, 11, 11, 8, 7, '#13241C');
      // Nano-med cross (+)
      px(ctx, 14, 12, 2, 5, '#68F08D');
      px(ctx, 12, 14, 6, 2, '#68F08D');
      px(ctx, 14, 14, 2, 1, PALETTE.WHITE);
      // Micro battery pips beside emblem
      px(ctx, 8, 17, 1, 2, PALETTE.ACID_GREEN);
      px(ctx, 21, 17, 1, 2, PALETTE.ACID_GREEN);
    } else {
      // Opened olive-gray supply crate
      px(ctx, 2, 2, 26, 8, PALETTE.BLACK);
      px(ctx, 3, 3, 24, 6, '#3E4F47');
      px(ctx, 4, 4, 22, 2, '#596E63');
      px(ctx, 3, 3, 4, 3, PALETTE.NEON_AMBER);
      px(ctx, 23, 3, 4, 3, PALETTE.NEON_AMBER);
      px(ctx, 2, 11, 26, 13, PALETTE.BLACK);
      px(ctx, 3, 12, 24, 11, '#465950');
      px(ctx, 5, 13, 20, 4, '#0B120F');
      px(ctx, 3, 19, 4, 4, '#596E63');
      px(ctx, 23, 19, 4, 4, '#596E63');
    }
    return canvas;
  }

  if (tier === 'standard') {
    const [canvas, ctx] = createOffscreenCanvas(30, 24);
    if (!open) {
      // Cyber-slate military pod with bright neon cyan (#00F0FF) visor core & circuit trim
      px(ctx, 2, 6, 26, 18, PALETTE.BLACK);
      px(ctx, 4, 5, 22, 2, PALETTE.BLACK);
      px(ctx, 5, 6, 20, 2, '#546A94');
      px(ctx, 3, 7, 24, 16, '#232F4A');
      px(ctx, 4, 8, 22, 5, '#35466B');
      px(ctx, 4, 13, 22, 9, '#1A243B');
      // Chamfered cyber-slate metallic side clamps
      px(ctx, 3, 8, 3, 14, '#4B5E85');
      px(ctx, 24, 8, 3, 14, '#4B5E85');
      px(ctx, 3, 8, 2, 3, '#7C93BF');
      px(ctx, 25, 8, 2, 3, '#7C93BF');
      // Neon cyan circuit trim channels
      px(ctx, 6, 10, 18, 1, PALETTE.NEON_CYAN_DIM);
      px(ctx, 5, 11, 4, 1, PALETTE.NEON_CYAN);
      px(ctx, 21, 11, 4, 1, PALETTE.NEON_CYAN);
      px(ctx, 6, 18, 4, 1, PALETTE.NEON_CYAN);
      px(ctx, 20, 18, 4, 1, PALETTE.NEON_CYAN);
      px(ctx, 6, 14, 1, 5, PALETTE.NEON_CYAN_DIM);
      px(ctx, 23, 14, 1, 5, PALETTE.NEON_CYAN_DIM);
      // Central bright neon cyan visor core
      px(ctx, 10, 10, 10, 7, PALETTE.BLACK);
      px(ctx, 11, 11, 8, 5, PALETTE.NEON_CYAN_DIM);
      px(ctx, 11, 12, 8, 3, PALETTE.NEON_CYAN);
      px(ctx, 13, 13, 4, 1, PALETTE.WHITE);
    } else {
      // Opened cyber-slate pod
      px(ctx, 2, 2, 26, 8, PALETTE.BLACK);
      px(ctx, 3, 3, 24, 6, '#1E2A42');
      px(ctx, 4, 4, 22, 2, '#3D5078');
      px(ctx, 6, 7, 18, 1, PALETTE.NEON_CYAN_DIM);
      px(ctx, 2, 11, 26, 13, PALETTE.BLACK);
      px(ctx, 3, 12, 24, 11, '#1A243B');
      px(ctx, 5, 13, 20, 4, PALETTE.BG_DEEP);
      px(ctx, 3, 18, 4, 5, '#4B5E85');
      px(ctx, 23, 18, 4, 5, '#4B5E85');
      px(ctx, 11, 19, 8, 1, PALETTE.NEON_CYAN_DIM);
    }
    return canvas;
  }

  if (tier === 'golden') {
    const [canvas, ctx] = createOffscreenCanvas(32, 26);
    if (!open) {
      // Ornate amber-gold encrypted chest (#FFAE00 / #FFE066) with glowing lock core & shimmering rivets
      px(ctx, 2, 6, 28, 20, PALETTE.BLACK);
      px(ctx, 5, 4, 22, 3, PALETTE.BLACK);
      // Crowned gilded top crest
      px(ctx, 6, 5, 20, 2, '#FFE066');
      px(ctx, 3, 7, 26, 18, '#7A4900');
      // Ornate upper gold bevel & dark obsidian contrast inlay
      px(ctx, 4, 8, 24, 6, '#FFAE00');
      px(ctx, 5, 8, 22, 2, '#FFE066');
      px(ctx, 4, 14, 24, 10, '#2B1B0A');
      // Vertical ornate gold straps & gilded base trim
      px(ctx, 4, 14, 4, 10, '#C77D00');
      px(ctx, 24, 14, 4, 10, '#C77D00');
      px(ctx, 5, 14, 2, 10, '#FFAE00');
      px(ctx, 25, 14, 2, 10, '#FFAE00');
      px(ctx, 4, 22, 24, 2, '#FFAE00');
      px(ctx, 5, 22, 22, 1, '#FFE066');
      // Inner golden filigree panels
      px(ctx, 9, 16, 14, 5, '#4A2C08');
      px(ctx, 10, 17, 12, 3, '#8F5700');
      // Shimmering rivets on corners & straps
      px(ctx, 5, 9, 2, 2, PALETTE.WHITE);
      px(ctx, 25, 9, 2, 2, PALETTE.WHITE);
      px(ctx, 5, 18, 2, 2, '#FFE066');
      px(ctx, 25, 18, 2, 2, '#FFE066');
      px(ctx, 10, 9, 2, 1, '#FFF6BF');
      px(ctx, 20, 9, 2, 1, '#FFF6BF');
      // Ornate glowing encrypted lock core
      px(ctx, 11, 10, 10, 9, PALETTE.BLACK);
      px(ctx, 12, 11, 8, 7, '#FFAE00');
      px(ctx, 13, 12, 6, 5, '#FFE066');
      px(ctx, 14, 13, 4, 3, PALETTE.WHITE);
    } else {
      // Opened golden encrypted vault
      px(ctx, 4, 1, 24, 3, PALETTE.BLACK);
      px(ctx, 5, 2, 22, 2, '#FFE066');
      px(ctx, 2, 3, 28, 8, PALETTE.BLACK);
      px(ctx, 3, 4, 26, 6, '#996000');
      px(ctx, 4, 5, 24, 2, '#FFAE00');
      px(ctx, 2, 12, 28, 14, PALETTE.BLACK);
      px(ctx, 3, 13, 26, 12, '#3B2308');
      px(ctx, 5, 14, 22, 4, '#140B03');
      px(ctx, 4, 18, 4, 7, '#C77D00');
      px(ctx, 24, 18, 4, 7, '#C77D00');
      px(ctx, 4, 23, 24, 2, '#FFAE00');
      px(ctx, 5, 20, 2, 2, '#FFE066');
      px(ctx, 25, 20, 2, 2, '#FFE066');
    }
    return canvas;
  }

  // Tier IV: Epic obsidian-violet overclock vault (34x28) with magenta-purple (#FF2A85 / #D45BFF) plasma core
  const [canvas, ctx] = createOffscreenCanvas(34, 28);
  if (!open) {
    // Side overclock energy pylons / fins
    px(ctx, 0, 8, 5, 14, PALETTE.BLACK);
    px(ctx, 1, 9, 3, 12, '#2B1348');
    px(ctx, 1, 9, 2, 4, '#FF2A85');
    px(ctx, 2, 13, 1, 6, '#D45BFF');

    px(ctx, 29, 8, 5, 14, PALETTE.BLACK);
    px(ctx, 30, 9, 3, 12, '#2B1348');
    px(ctx, 31, 9, 2, 4, '#FF2A85');
    px(ctx, 31, 13, 1, 6, '#D45BFF');

    // Main obsidian-violet armored vault body
    px(ctx, 3, 6, 28, 22, PALETTE.BLACK);
    px(ctx, 7, 3, 20, 4, PALETTE.BLACK);
    px(ctx, 8, 4, 18, 2, '#D45BFF');
    px(ctx, 11, 4, 12, 1, PALETTE.WHITE);

    px(ctx, 4, 7, 26, 20, '#180B29');
    px(ctx, 5, 8, 24, 6, '#2F154D');
    px(ctx, 6, 8, 22, 2, '#5E2B99');
    px(ctx, 5, 14, 24, 12, '#140921');

    // Glowing magenta-violet vertical power coils & angular armor bevels
    px(ctx, 5, 9, 3, 16, '#3F1C69');
    px(ctx, 26, 9, 3, 16, '#3F1C69');
    px(ctx, 6, 10, 1, 13, '#D45BFF');
    px(ctx, 27, 10, 1, 13, '#D45BFF');
    px(ctx, 9, 15, 2, 9, '#FF2A85');
    px(ctx, 23, 15, 2, 9, '#FF2A85');
    px(ctx, 5, 24, 24, 2, '#4E2280');
    px(ctx, 9, 24, 16, 1, '#D45BFF');

    // Central oversized octagonal plasma reactor core
    px(ctx, 11, 10, 12, 11, PALETTE.BLACK);
    px(ctx, 12, 11, 10, 9, '#4C1B80');
    px(ctx, 13, 11, 8, 9, '#D45BFF');
    px(ctx, 13, 12, 8, 7, '#FF2A85');
    px(ctx, 15, 13, 4, 5, PALETTE.WHITE);
  } else {
    // Opened obsidian-violet overclock vault
    px(ctx, 0, 11, 5, 12, PALETTE.BLACK);
    px(ctx, 1, 12, 3, 10, '#2B1348');
    px(ctx, 2, 13, 1, 7, '#8E3BB5');
    px(ctx, 29, 11, 5, 12, PALETTE.BLACK);
    px(ctx, 30, 12, 3, 10, '#2B1348');
    px(ctx, 31, 13, 1, 7, '#8E3BB5');

    px(ctx, 6, 1, 22, 3, PALETTE.BLACK);
    px(ctx, 7, 2, 20, 2, '#8E3BB5');
    px(ctx, 3, 3, 28, 9, PALETTE.BLACK);
    px(ctx, 4, 4, 26, 7, '#271240');
    px(ctx, 5, 5, 24, 2, '#5E2B99');

    px(ctx, 3, 13, 28, 15, PALETTE.BLACK);
    px(ctx, 4, 14, 26, 13, '#180B29');
    px(ctx, 6, 15, 22, 5, '#090412');
    px(ctx, 5, 20, 3, 6, '#3F1C69');
    px(ctx, 26, 20, 3, 6, '#3F1C69');
    px(ctx, 6, 21, 1, 4, '#D45BFF');
    px(ctx, 27, 21, 1, 4, '#D45BFF');
    px(ctx, 5, 25, 24, 2, '#4E2280');
  }
  return canvas;
}

function bakeAltarSprite(): HTMLCanvasElement {
  const [canvas, ctx] = createOffscreenCanvas(34, 34);
  // Stepped ancient cyber-stone rune pedestal
  px(ctx, 2, 28, 30, 6, PALETTE.BLACK);
  px(ctx, 3, 29, 28, 4, PALETTE.STEEL_MID);
  px(ctx, 6, 22, 22, 7, PALETTE.BLACK);
  px(ctx, 7, 23, 20, 5, PALETTE.STEEL_DARK);
  px(ctx, 9, 10, 16, 13, PALETTE.BLACK);
  px(ctx, 10, 11, 14, 11, PALETTE.STEEL_MID);
  // Top emitter dish
  px(ctx, 6, 6, 22, 6, PALETTE.BLACK);
  px(ctx, 7, 7, 20, 4, PALETTE.STEEL_LIGHT);
  px(ctx, 11, 7, 12, 2, PALETTE.NEON_CYAN);
  // Etched glowing rune channels down column
  px(ctx, 16, 12, 2, 10, PALETTE.NEON_CYAN_DIM);
  px(ctx, 13, 15, 8, 2, PALETTE.NEON_CYAN);
  px(ctx, 16, 15, 2, 2, PALETTE.WHITE);
  return canvas;
}

function bakeShopPedestalSprite(): HTMLCanvasElement {
  const [canvas, ctx] = createOffscreenCanvas(28, 28);
  px(ctx, 3, 22, 22, 6, PALETTE.BLACK);
  px(ctx, 4, 23, 20, 4, PALETTE.STEEL_MID);
  px(ctx, 7, 11, 14, 12, PALETTE.BLACK);
  px(ctx, 8, 12, 12, 10, PALETTE.STEEL_DARK);
  px(ctx, 10, 13, 8, 8, PALETTE.STEEL_MID);
  px(ctx, 4, 7, 20, 5, PALETTE.BLACK);
  px(ctx, 5, 8, 18, 3, PALETTE.STEEL_LIGHT);
  px(ctx, 8, 8, 12, 1, PALETTE.NEON_AMBER);
  px(ctx, 12, 15, 4, 4, PALETTE.NEON_AMBER);
  return canvas;
}

function bakeHealPodSprite(empty: boolean): HTMLCanvasElement {
  const [canvas, ctx] = createOffscreenCanvas(26, 38);
  // Top & bottom metallic caps
  px(ctx, 3, 1, 20, 7, PALETTE.BLACK);
  px(ctx, 4, 2, 18, 5, PALETTE.STEEL_LIGHT);
  px(ctx, 3, 31, 20, 7, PALETTE.BLACK);
  px(ctx, 4, 32, 18, 5, PALETTE.STEEL_MID);

  // Glass nano cylinder
  px(ctx, 5, 8, 16, 23, PALETTE.BLACK);
  px(ctx, 6, 8, 14, 23, empty ? PALETTE.BG_NIGHT : PALETTE.ACID_GREEN_DIM);
  if (!empty) {
    px(ctx, 8, 10, 10, 19, PALETTE.ACID_GREEN);
    // Pixel medical cross (+)
    px(ctx, 12, 14, 2, 10, PALETTE.WHITE);
    px(ctx, 8, 18, 10, 2, PALETTE.WHITE);
  }
  // Vertical glass highlight
  px(ctx, 7, 9, 2, 21, empty ? PALETTE.STEEL_DARK : PALETTE.WHITE);
  return canvas;
}

function bakeCursedChestSprite(open: boolean): HTMLCanvasElement {
  const [canvas, ctx] = createOffscreenCanvas(32, 26);
  if (!open) {
    // Obsidian-purple corrupted relic chest with jagged crimson horns
    px(ctx, 2, 7, 28, 19, PALETTE.BLACK);
    px(ctx, 3, 8, 26, 17, '#1D0F2E');
    px(ctx, 4, 9, 24, 6, '#3B1E5C');
    px(ctx, 4, 15, 24, 9, '#2A1238');
    // Jagged crimson corner horns
    px(ctx, 1, 4, 4, 5, PALETTE.BLACK);
    px(ctx, 2, 5, 2, 4, PALETTE.SPIRE_CRIMSON);
    px(ctx, 27, 4, 4, 5, PALETTE.BLACK);
    px(ctx, 28, 5, 2, 4, PALETTE.SPIRE_CRIMSON);
    // Corrupted violet corner braces & crimson lock sigil
    px(ctx, 3, 8, 4, 4, PALETTE.REFINERY_PURPLE);
    px(ctx, 25, 8, 4, 4, PALETTE.REFINERY_PURPLE);
    px(ctx, 12, 11, 8, 7, PALETTE.BLACK);
    px(ctx, 13, 12, 6, 5, PALETTE.SPIRE_CRIMSON);
    px(ctx, 15, 13, 2, 3, PALETTE.WHITE);
  } else {
    px(ctx, 2, 2, 28, 8, PALETTE.BLACK);
    px(ctx, 3, 3, 26, 6, '#231338');
    px(ctx, 4, 4, 24, 3, '#3B1E5C');
    px(ctx, 2, 12, 28, 14, PALETTE.BLACK);
    px(ctx, 3, 13, 26, 12, '#1D0F2E');
    px(ctx, 5, 14, 22, 4, PALETTE.BG_DEEP);
    px(ctx, 3, 19, 4, 6, PALETTE.REFINERY_PURPLE);
    px(ctx, 25, 19, 4, 6, PALETTE.REFINERY_PURPLE);
  }
  return canvas;
}

function bakeTrialObeliskSprite(): HTMLCanvasElement {
  const [canvas, ctx] = createOffscreenCanvas(34, 52);
  // Stepped armored pedestal base
  px(ctx, 2, 44, 30, 8, PALETTE.BLACK);
  px(ctx, 3, 45, 28, 6, PALETTE.STEEL_DARK);
  px(ctx, 5, 45, 24, 2, PALETTE.SPIRE_GOLD);
  // Towering tapered crimson-gold obsidian monolith shaft
  px(ctx, 7, 10, 20, 35, PALETTE.BLACK);
  px(ctx, 8, 11, 18, 33, '#1B1424');
  px(ctx, 9, 12, 16, 31, '#2D1E38');
  // Pointed cyber pyramid apex
  px(ctx, 10, 6, 14, 5, PALETTE.BLACK);
  px(ctx, 11, 7, 12, 4, '#3F284D');
  px(ctx, 13, 3, 8, 4, PALETTE.BLACK);
  px(ctx, 14, 4, 6, 3, PALETTE.SPIRE_GOLD);
  // Armored gold trim ribs
  px(ctx, 8, 14, 2, 28, PALETTE.SPIRE_GOLD);
  px(ctx, 24, 14, 2, 28, PALETTE.SPIRE_GOLD);
  px(ctx, 15, 11, 4, 26, PALETTE.BLACK);
  return canvas;
}

function bakeWeaponAnvilSprite(): HTMLCanvasElement {
  const [canvas, ctx] = createOffscreenCanvas(38, 30);
  // Heavy cyber forge base & support pillar
  px(ctx, 4, 23, 30, 7, PALETTE.BLACK);
  px(ctx, 5, 24, 28, 5, PALETTE.STEEL_DARK);
  px(ctx, 7, 25, 24, 2, PALETTE.STEEL_MID);
  px(ctx, 11, 14, 16, 10, PALETTE.BLACK);
  px(ctx, 12, 15, 14, 8, PALETTE.STEEL_MID);
  // Glowing amber plasma furnace core in waist
  px(ctx, 15, 16, 8, 6, PALETTE.BLACK);
  px(ctx, 16, 17, 6, 4, PALETTE.NEON_AMBER);
  // Iconic horned cyber-anvil top deck
  px(ctx, 1, 6, 36, 9, PALETTE.BLACK);
  px(ctx, 2, 7, 34, 7, PALETTE.STEEL_LIGHT);
  px(ctx, 3, 7, 32, 3, PALETTE.SPIRE_TITANIUM);
  // Tapered left horn cutout
  ctx.clearRect(1, 11, 6, 4);
  px(ctx, 6, 11, 2, 4, PALETTE.BLACK);
  // Amber rune inlay along top strike face
  px(ctx, 10, 9, 18, 2, PALETTE.NEON_AMBER);
  return canvas;
}

function bakeStagePortalFrameSprite(): HTMLCanvasElement {
  const [canvas, ctx] = createOffscreenCanvas(52, 62);
  // Grand ornate twin inter-stage warp pylons
  px(ctx, 2, 8, 10, 54, PALETTE.BLACK);
  px(ctx, 3, 9, 8, 52, PALETTE.STEEL_MID);
  px(ctx, 4, 10, 5, 50, PALETTE.SPIRE_TITANIUM_MID);

  px(ctx, 40, 8, 10, 54, PALETTE.BLACK);
  px(ctx, 41, 9, 8, 52, PALETTE.STEEL_MID);
  px(ctx, 43, 10, 5, 50, PALETTE.SPIRE_TITANIUM_MID);

  // Ornate stepped arch crown
  px(ctx, 6, 1, 40, 10, PALETTE.BLACK);
  px(ctx, 7, 2, 38, 8, PALETTE.STEEL_MID);
  px(ctx, 11, 3, 30, 5, PALETTE.SPIRE_TITANIUM);
  px(ctx, 18, 2, 16, 6, PALETTE.STEEL_DARK);

  // Heavy wide threshold base
  px(ctx, 0, 56, 52, 6, PALETTE.BLACK);
  px(ctx, 1, 57, 50, 4, PALETTE.STEEL_DARK);
  px(ctx, 4, 57, 8, 2, PALETTE.SPIRE_GOLD);
  px(ctx, 40, 57, 8, 2, PALETTE.SPIRE_GOLD);
  return canvas;
}
