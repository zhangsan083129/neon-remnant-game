import {
  BIOME_DEFS,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  PALETTE,
  TILE_SIZE,
} from '../core/Config';
import {
  TileType,
  type BiomeId,
  type RoomInstance,
} from '../types/game';
import {
  hashCell,
} from '../assets/PixelUtils';
import type { CameraBoundsState } from './RenderCache';
import { bakeBiomeParallax, renderParallaxBackground as renderParallaxLayers, type BiomeParallaxSet } from './WorldParallaxBaker';
import { bakeAllWorldTiles, type WorldTileAssets } from './WorldTileTextures';

export class WorldTileBaker {
  private readonly tiles: WorldTileAssets;
  private readonly biomeParallax: Record<BiomeId, BiomeParallaxSet>;
  private readonly cameraBounds: CameraBoundsState;

  constructor(cameraBounds: CameraBoundsState) {
    this.cameraBounds = cameraBounds;
    this.tiles = bakeAllWorldTiles();
    this.biomeParallax = {
      wasteland: bakeBiomeParallax('wasteland'),
      refinery: bakeBiomeParallax('refinery'),
      spire: bakeBiomeParallax('spire'),
    };
  }

  public renderParallaxBackground(
    ctx: CanvasRenderingContext2D,
    cameraX: number,
    cameraY: number,
    time: number,
    isBossRoom: boolean,
    biome: BiomeId = 'wasteland',
  ): void {
    renderParallaxLayers(this.biomeParallax, ctx, cameraX, cameraY, time, isBossRoom, biome);
  }

  public renderRoomTiles(
    ctx: CanvasRenderingContext2D,
    room: RoomInstance,
    cameraX: number,
    cameraY: number,
    time: number,
  ): void {
    ctx.imageSmoothingEnabled = false;
    this.cameraBounds.lastCameraX = cameraX;
    this.cameraBounds.lastCameraY = cameraY;
    this.cameraBounds.hasCameraBounds = true;

    const biome: BiomeId = room.biome ?? 'wasteland';
    const tileSet = this.tiles.biomeTiles[biome] ?? this.tiles.biomeTiles.wasteland;
    const biomeDef = BIOME_DEFS[biome] ?? BIOME_DEFS.wasteland;

    const startCol = Math.max(0, Math.floor(cameraX / TILE_SIZE) - 1);
    const endCol = Math.min(room.cols - 1, Math.ceil((cameraX + LOGICAL_WIDTH) / TILE_SIZE) + 1);
    const startRow = Math.max(0, Math.floor(cameraY / TILE_SIZE) - 1);
    const endRow = Math.min(room.rows - 1, Math.ceil((cameraY + LOGICAL_HEIGHT) / TILE_SIZE) + 1);

    const crackedPulse = 0.5 + 0.5 * Math.sin(time * 4.5);
    const laserPulse = 0.5 + 0.5 * Math.sin(time * 16);
    const spikePulse = 0.5 + 0.5 * Math.sin(time * 5.2);
    const padPulse = 0.5 + 0.5 * Math.sin(time * 8.5);

    for (let row = startRow; row <= endRow; row++) {
      const tileRow = room.tiles[row];
      if (!tileRow) continue;
      const wy = row * TILE_SIZE;

      for (let col = startCol; col <= endCol; col++) {
        const cell = tileRow[col];
        if (cell === TileType.Empty) continue;
        const wx = col * TILE_SIZE;

        switch (cell) {
          case TileType.Solid: {
            const above = row > 0 ? room.tiles[row - 1][col] : TileType.Solid;
            const exposedTop = above !== TileType.Solid && above !== TileType.CrackedWall;
            const variant = hashCell(col, row) & 3;
            ctx.drawImage(
              exposedTop ? tileSet.solidTop[variant] : tileSet.solidBody[variant],
              wx,
              wy,
            );

            // Subtle crisp side edge highlight when bordering empty space
            const left = col > 0 ? tileRow[col - 1] : TileType.Solid;
            const right = col < room.cols - 1 ? tileRow[col + 1] : TileType.Solid;
            const below = row < room.rows - 1 ? room.tiles[row + 1][col] : TileType.Solid;
            if (left === TileType.Empty || left === TileType.OneWay) {
              ctx.fillStyle = biomeDef.steelLight;
              ctx.fillRect(wx, wy + (exposedTop ? 4 : 0), 1, TILE_SIZE - (exposedTop ? 4 : 0));
            }
            if (right === TileType.Empty || right === TileType.OneWay) {
              ctx.fillStyle = PALETTE.BLACK;
              ctx.fillRect(wx + TILE_SIZE - 1, wy, 1, TILE_SIZE);
            }
            if (below === TileType.Empty || below === TileType.OneWay) {
              ctx.fillStyle = PALETTE.BLACK;
              ctx.fillRect(wx, wy + TILE_SIZE - 2, TILE_SIZE, 2);
            }
            break;
          }

          case TileType.OneWay: {
            ctx.drawImage(tileSet.oneWay, wx, wy);
            break;
          }

          case TileType.JumpPad: {
            ctx.drawImage(this.tiles.tileJumpPad, wx, wy);
            ctx.save();
            // Pulsing cyan-gold electromagnetic emitter coils
            ctx.fillStyle = PALETTE.NEON_CYAN;
            ctx.globalAlpha = 0.25 + 0.25 * padPulse;
            ctx.fillRect(wx + 2, wy + 14, TILE_SIZE - 4, 8);
            ctx.fillStyle = padPulse > 0.5 ? PALETTE.WHITE : PALETTE.SPIRE_GOLD;
            ctx.globalAlpha = 0.85;
            ctx.fillRect(wx + 6, wy + 20, 20, 2);

            // Animated rising cyan-gold chevron light arrows above launch deck
            for (let c = 0; c < 3; c++) {
              const phase = (time * 2.2 + c * 0.33) % 1;
              const cy = Math.round(wy + 18 - phase * 18);
              const alpha = (1 - Math.abs(phase - 0.45) * 1.65) * 0.9;
              if (alpha <= 0.05) continue;
              ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
              const chevColor = c === 1 ? PALETTE.SPIRE_GOLD : PALETTE.NEON_CYAN;
              ctx.fillStyle = chevColor;
              ctx.fillRect(wx + 14, cy, 4, 2);
              ctx.fillRect(wx + 11, cy + 2, 3, 2);
              ctx.fillRect(wx + 18, cy + 2, 3, 2);
              ctx.fillRect(wx + 8, cy + 4, 3, 2);
              ctx.fillRect(wx + 21, cy + 4, 3, 2);
              ctx.fillStyle = PALETTE.WHITE;
              ctx.fillRect(wx + 15, cy, 2, 1);
            }
            ctx.restore();
            break;
          }

          case TileType.CrumbleFloor: {
            const crumble = room.crumbleTiles?.get(`${col},${row}`);
            const state = crumble?.state ?? 'intact';
            if (state === 'broken') {
              // Faint translucent dashed holographic outline indicating upcoming reform
              const holoPulse = 0.5 + 0.5 * Math.sin(time * 7 + col * 0.9);
              ctx.save();
              ctx.strokeStyle = PALETTE.NEON_CYAN;
              ctx.globalAlpha = 0.28 + 0.22 * holoPulse;
              ctx.lineWidth = 1;
              ctx.setLineDash([4, 3]);
              ctx.strokeRect(wx + 1.5, wy + 1.5, TILE_SIZE - 3, 12);
              ctx.setLineDash([]);
              // Subtle reforming progress fill bar inside hologram
              ctx.fillStyle = PALETTE.NEON_CYAN;
              ctx.globalAlpha = 0.12 + 0.1 * holoPulse;
              ctx.fillRect(wx + 2, wy + 2, TILE_SIZE - 4, 10);
              if (crumble && crumble.timer > 0) {
                const reformRatio = Math.max(0, Math.min(1, 1 - crumble.timer / 2.4));
                ctx.fillStyle = PALETTE.NEON_AMBER;
                ctx.globalAlpha = 0.45 + 0.25 * holoPulse;
                ctx.fillRect(wx + 3, wy + 10, Math.round((TILE_SIZE - 6) * reformRatio), 2);
              }
              ctx.restore();
            } else if (state === 'shaking') {
              // Rapid 1-2px horizontal/vertical jitter + red-amber warning flash
              const jx = Math.round(Math.sin(time * 76 + col * 4.3 + row * 2.1) * 1.7);
              const jy = Math.round(Math.cos(time * 64 + row * 3.7 + col * 1.9) * 1.3);
              const warnFlash = Math.floor(time * 24) % 2 === 0;
              ctx.drawImage(
                warnFlash ? this.tiles.tileCrumbleWarn : this.tiles.tileCrumbleIntact,
                wx + jx,
                wy + jy,
              );
              ctx.save();
              ctx.fillStyle = warnFlash ? PALETTE.SPIRE_CRIMSON : PALETTE.NEON_AMBER;
              ctx.globalAlpha = 0.35 + 0.3 * crackedPulse;
              ctx.fillRect(wx + jx + 1, wy + jy, TILE_SIZE - 2, 13);
              ctx.restore();
            } else {
              // Intact fractured amber-cyan deck
              ctx.drawImage(this.tiles.tileCrumbleIntact, wx, wy);
              ctx.save();
              ctx.fillStyle = PALETTE.NEON_AMBER;
              ctx.globalAlpha = 0.22 + 0.22 * crackedPulse;
              ctx.fillRect(wx + 6, wy + 5, 8, 1);
              ctx.fillRect(wx + 18, wy + 7, 7, 1);
              ctx.restore();
            }
            break;
          }

          case TileType.CrackedWall: {
            ctx.drawImage(this.tiles.tileCrackedWall, wx, wy);
            ctx.save();
            ctx.globalAlpha = 0.35 + 0.65 * crackedPulse;
            ctx.drawImage(this.tiles.tileCrackedWallGlow, wx, wy);
            ctx.restore();
            break;
          }

          case TileType.HazardSpike: {
            ctx.drawImage(this.tiles.tileHazardSpike, wx, wy);
            // Animated acid-green glowing tips
            ctx.save();
            ctx.fillStyle = PALETTE.ACID_GREEN;
            ctx.globalAlpha = 0.22 + 0.22 * spikePulse;
            ctx.fillRect(wx + 2, wy + 12, TILE_SIZE - 4, 14);
            ctx.globalAlpha = 0.7 + 0.3 * spikePulse;
            ctx.fillStyle = PALETTE.WHITE;
            ctx.fillRect(wx + 4, wy + 12, 1, 2);
            ctx.fillRect(wx + 12, wy + 11, 1, 2);
            ctx.fillRect(wx + 20, wy + 12, 1, 2);
            ctx.fillRect(wx + 28, wy + 11, 1, 2);
            ctx.restore();
            break;
          }

          case TileType.LaserGate: {
            const aboveIsLaser = row > 0 && room.tiles[row - 1][col] === TileType.LaserGate;
            const belowIsLaser =
              row < room.rows - 1 && room.tiles[row + 1][col] === TileType.LaserGate;

            // Outer magenta glow halo
            ctx.save();
            ctx.fillStyle = PALETTE.NEON_MAGENTA;
            ctx.globalAlpha = 0.16 + 0.12 * laserPulse;
            ctx.fillRect(wx + 5, wy, 22, TILE_SIZE);

            // Twin pulsing vertical laser columns
            const col1X = wx + 10;
            const col2X = wx + 18;
            ctx.globalAlpha = 0.85;
            ctx.fillStyle = PALETTE.NEON_MAGENTA;
            ctx.fillRect(col1X, wy, 4, TILE_SIZE);
            ctx.fillRect(col2X, wy, 4, TILE_SIZE);

            // Hot white inner cores
            ctx.globalAlpha = 0.75 + 0.25 * laserPulse;
            ctx.fillStyle = PALETTE.WHITE;
            ctx.fillRect(col1X + 1, wy, 2, TILE_SIZE);
            ctx.fillRect(col2X + 1, wy, 2, TILE_SIZE);

            // Traveling energy scan nodes along the laser bars
            const nodeOffset = Math.floor((time * 72 + col * 11) % TILE_SIZE);
            ctx.fillStyle = PALETTE.WHITE;
            ctx.fillRect(col1X - 1, wy + nodeOffset, 6, 2);
            const nodeOffset2 = Math.floor((TILE_SIZE - ((time * 58 + row * 7) % TILE_SIZE)) % TILE_SIZE);
            ctx.fillRect(col2X - 1, wy + nodeOffset2, 6, 2);
            ctx.restore();

            // Emitter housings at the top and bottom of contiguous laser columns
            if (!aboveIsLaser) {
              ctx.drawImage(this.tiles.tileLaserCapTop, wx, wy);
            }
            if (!belowIsLaser) {
              ctx.drawImage(this.tiles.tileLaserCapBottom, wx, wy);
            }
            break;
          }

          case TileType.LockedDoor: {
            const aboveT = row > 0 ? room.tiles[row - 1][col] : TileType.Solid;
            const belowT = row < room.rows - 1 ? room.tiles[row + 1][col] : TileType.Solid;
            const leftT = col > 0 ? tileRow[col - 1] : TileType.Solid;
            const rightT = col < room.cols - 1 ? tileRow[col + 1] : TileType.Solid;
            const hasVertLocked = aboveT === TileType.LockedDoor || belowT === TileType.LockedDoor;
            const hasHorizLocked = leftT === TileType.LockedDoor || rightT === TileType.LockedDoor;
            const isHorizontal =
              row === 0 ||
              row === room.rows - 1 ||
              (hasHorizLocked && !hasVertLocked) ||
              (!hasVertLocked &&
                (leftT === TileType.Solid || rightT === TileType.Solid) &&
                aboveT !== TileType.Solid &&
                belowT !== TileType.Solid);

            // Base heavy crimson-amber armored bulkhead shutter
            ctx.drawImage(
              isHorizontal ? this.tiles.tileLockedDoorHoriz : this.tiles.tileLockedDoorVert,
              wx,
              wy,
            );

            // Animated unphaseable crimson-amber containment grid & warning chevrons
            const lockPulse = 0.5 + 0.5 * Math.sin(time * 9.5 + (col + row) * 0.7);
            ctx.save();
            if (isHorizontal) {
              // Pulsing crimson containment field core across horizontal hatch
              ctx.fillStyle = '#FF2942';
              ctx.globalAlpha = 0.24 + 0.28 * lockPulse;
              ctx.fillRect(wx + 1, wy + 7, TILE_SIZE - 2, 18);

              // Twin heavy horizontal amber-crimson energy locking bars
              ctx.globalAlpha = 0.92;
              ctx.fillStyle = '#FF2942';
              ctx.fillRect(wx, wy + 10, TILE_SIZE, 3);
              ctx.fillRect(wx, wy + 19, TILE_SIZE, 3);
              ctx.fillStyle = PALETTE.NEON_AMBER;
              ctx.globalAlpha = 0.78 + 0.22 * lockPulse;
              ctx.fillRect(wx, wy + 11, TILE_SIZE, 1);
              ctx.fillRect(wx, wy + 20, TILE_SIZE, 1);

              // Traveling horizontal warning chevron pulse
              const scanX = Math.floor((time * 38 + col * 10) % TILE_SIZE);
              ctx.fillStyle = PALETTE.WHITE;
              ctx.globalAlpha = 0.75;
              ctx.fillRect(wx + scanX, wy + 10, 3, 3);
              ctx.fillRect(wx + ((TILE_SIZE - scanX) % TILE_SIZE), wy + 19, 3, 3);

              // Solid armored deck top highlight so bottom 'D' hatch reads unmistakably as walkable floor!
              ctx.globalAlpha = 0.95;
              ctx.fillStyle = PALETTE.NEON_AMBER;
              ctx.fillRect(wx, wy, TILE_SIZE, 2);
              ctx.fillStyle = PALETTE.WHITE;
              ctx.globalAlpha = 0.45 + 0.3 * lockPulse;
              ctx.fillRect(wx + 3, wy, TILE_SIZE - 6, 1);
            } else {
              // Vertical armored energy blast shutter for left '<' and right '>' exits
              ctx.fillStyle = '#FF2942';
              ctx.globalAlpha = 0.24 + 0.28 * lockPulse;
              ctx.fillRect(wx + 7, wy + 1, 18, TILE_SIZE - 2);

              // Twin heavy vertical crimson-amber containment beams
              ctx.globalAlpha = 0.92;
              ctx.fillStyle = '#FF2942';
              ctx.fillRect(wx + 10, wy, 3, TILE_SIZE);
              ctx.fillRect(wx + 19, wy, 3, TILE_SIZE);
              ctx.fillStyle = PALETTE.NEON_AMBER;
              ctx.globalAlpha = 0.78 + 0.22 * lockPulse;
              ctx.fillRect(wx + 11, wy, 1, TILE_SIZE);
              ctx.fillRect(wx + 20, wy, 1, TILE_SIZE);

              // Traveling vertical chevron lock nodes
              const scanY = Math.floor((time * 42 + row * 11) % TILE_SIZE);
              ctx.fillStyle = PALETTE.WHITE;
              ctx.globalAlpha = 0.75;
              ctx.fillRect(wx + 10, wy + scanY, 3, 3);
              ctx.fillRect(wx + 19, wy + ((TILE_SIZE - scanY) % TILE_SIZE), 3, 3);

              // Central armored clamp light pip
              ctx.fillStyle = lockPulse > 0.5 ? PALETTE.WHITE : PALETTE.NEON_AMBER;
              ctx.globalAlpha = 0.9;
              ctx.fillRect(wx + 14, wy + 14, 4, 4);
            }
            ctx.restore();
            break;
          }
        }
      }
    }

    // Subtle glowing doorway threshold markers so exits read immediately
    for (let i = 0; i < room.doors.length; i++) {
      const door = room.doors[i];
      const dPulse = 0.45 + 0.55 * Math.sin(time * 4 + i);
      const hasPhysicalLock = Boolean(room.lockdownActive && room.lockdownTiles?.length);
      const color = door.locked
        ? hasPhysicalLock
          ? PALETTE.NEON_AMBER
          : PALETTE.NEON_MAGENTA
        : PALETTE.NEON_CYAN;
      ctx.save();
      ctx.fillStyle = color;
      ctx.globalAlpha = door.locked
        ? hasPhysicalLock
          ? 0.25 + 0.22 * dPulse
          : 0.55
        : 0.22 + 0.16 * dPulse;
      if (door.side === 'left') {
        ctx.fillRect(door.rect.x, door.rect.y, 4, door.rect.h);
      } else if (door.side === 'right') {
        ctx.fillRect(door.rect.x + door.rect.w - 4, door.rect.y, 4, door.rect.h);
      } else if (door.side === 'top') {
        ctx.fillRect(door.rect.x, door.rect.y, door.rect.w, 4);
      } else {
        ctx.fillRect(door.rect.x, door.rect.y + door.rect.h - 4, door.rect.w, 4);
      }

      if (door.locked && !hasPhysicalLock) {
        // Fallback horizontal security laser bars when a room locks doors without LockedDoor tiles
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = PALETTE.NEON_MAGENTA;
        const barCount = Math.max(2, Math.floor(door.rect.h / 16));
        for (let b = 0; b < barCount; b++) {
          const by = door.rect.y + 8 + b * 16;
          if (by < door.rect.y + door.rect.h - 4) {
            ctx.fillRect(door.rect.x + 2, by, Math.max(6, door.rect.w - 4), 2);
          }
        }
      }
      ctx.restore();
    }
  }
}
