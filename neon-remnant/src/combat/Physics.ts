import { PHYSICS, TILE_SIZE } from '../core/Config';
import type { EventBus } from '../core/EventBus';
import {
  TileType,
  type AABB,
  type CrumbleTileState,
  type RoomInstance,
  type Vec2,
} from '../types/game';

export interface PhysicsBody {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
}

export interface PhysicsMoveOptions {
  isPhasing?: boolean;
  dropThrough?: boolean;
  ignoreOneWay?: boolean;
}

export interface PhysicsMoveResult {
  grounded: boolean;
  hitCeiling: boolean;
  hitWallLeft: boolean;
  hitWallRight: boolean;
  touchingLaser: boolean;
  passedLaser: boolean;
  touchingSpike: boolean;
  onOneWay: boolean;
  hitJumpPad: boolean;
  jumpPadPos?: Vec2;
  steppedCrumbleTiles: Array<{ col: number; row: number }>;
}

const EPS = 0.001;
const ONE_WAY_SNAP_TOLERANCE = 2;
const MAX_STEP_DIST = TILE_SIZE * 0.45;
const SPIKE_INSET_X = 3;
const SPIKE_INSET_TOP = 6;
const JUMP_PAD_INSET_X = 3;
const JUMP_PAD_TOP = 16;
const JUMP_PAD_HEIGHT = 16;

export function aabbOverlap(a: AABB, b: AABB): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export function worldToTile(px: number): number {
  return Math.floor(px / TILE_SIZE);
}

export function getTileAt(room: RoomInstance, col: number, row: number): TileType {
  if (row < 0 || row >= room.rows || col < 0 || col >= room.cols) {
    return TileType.Solid;
  }
  const tileRow = room.tiles[row];
  if (!tileRow) return TileType.Solid;
  const cell = tileRow[col];
  return cell === undefined ? TileType.Solid : cell;
}

export function isSolidTile(tile: TileType): boolean {
  return (
    tile === TileType.Solid ||
    tile === TileType.CrackedWall ||
    tile === TileType.LockedDoor
  );
}

export function isCrumbleIntact(
  room: RoomInstance,
  col: number,
  row: number,
): boolean {
  return room.crumbleTiles?.get(`${col},${row}`)?.state !== 'broken';
}

export function isWalkableSupportTile(
  room: RoomInstance,
  col: number,
  row: number,
): boolean {
  const tile = getTileAt(room, col, row);
  return (
    tile === TileType.Solid ||
    tile === TileType.CrackedWall ||
    tile === TileType.LockedDoor ||
    tile === TileType.OneWay ||
    (tile === TileType.CrumbleFloor && isCrumbleIntact(room, col, row))
  );
}

/**
 * Checks whether a ground-hugging body/wave at (x, y, w, h) has valid walkable
 * floor support directly beneath its center and is NOT riding over HazardSpike ('^').
 */
export function hasGroundSupportBelow(
  room: RoomInstance,
  x: number,
  y: number,
  w: number,
  h: number,
): boolean {
  const centerCol = worldToTile(x + w * 0.5);
  const footRow = worldToTile(y + h - 4);
  if (getTileAt(room, centerCol, footRow) === TileType.HazardSpike) {
    return false;
  }

  const belowRow = worldToTile(y + h + 4);
  const belowTile = getTileAt(room, centerCol, belowRow);
  if (belowTile === TileType.HazardSpike) {
    return false;
  }

  if (!isWalkableSupportTile(room, centerCol, belowRow)) {
    return false;
  }

  // Ensure the wave is actually riding near the top surface of the supporting floor tile
  const surfaceY = belowRow * TILE_SIZE;
  return Math.abs(y + h - surfaceY) <= 10;
}

function recordSteppedCrumble(
  result: PhysicsMoveResult,
  col: number,
  row: number,
): void {
  for (const entry of result.steppedCrumbleTiles) {
    if (entry.col === col && entry.row === row) return;
  }
  result.steppedCrumbleTiles.push({ col, row });
}

function isBlockingTile(tile: TileType, isPhasing: boolean): boolean {
  if (
    tile === TileType.Solid ||
    tile === TileType.CrackedWall ||
    tile === TileType.LockedDoor
  ) {
    return true;
  }
  if (tile === TileType.LaserGate) {
    return !isPhasing;
  }
  return false;
}

function scanSpecialTiles(
  entity: PhysicsBody,
  room: RoomInstance,
  isPhasing: boolean,
  result: PhysicsMoveResult,
): void {
  const minCol = worldToTile(entity.x + EPS);
  const maxCol = worldToTile(entity.x + entity.w - EPS);
  const minRow = worldToTile(entity.y + EPS);
  const maxRow = worldToTile(entity.y + entity.h - EPS);

  for (let row = minRow; row <= maxRow; row++) {
    for (let col = minCol; col <= maxCol; col++) {
      const tile = getTileAt(room, col, row);
      if (tile === TileType.LaserGate) {
        if (isPhasing) {
          result.passedLaser = true;
        } else {
          result.touchingLaser = true;
        }
      } else if (tile === TileType.HazardSpike) {
        const spikeRect: AABB = {
          x: col * TILE_SIZE + SPIKE_INSET_X,
          y: row * TILE_SIZE + SPIKE_INSET_TOP,
          w: TILE_SIZE - SPIKE_INSET_X * 2,
          h: TILE_SIZE - SPIKE_INSET_TOP,
        };
        if (aabbOverlap(entity, spikeRect)) {
          result.touchingSpike = true;
        }
      } else if (tile === TileType.JumpPad) {
        const padRect: AABB = {
          x: col * TILE_SIZE + JUMP_PAD_INSET_X,
          y: row * TILE_SIZE + JUMP_PAD_TOP,
          w: TILE_SIZE - JUMP_PAD_INSET_X * 2,
          h: JUMP_PAD_HEIGHT,
        };
        if (aabbOverlap(entity, padRect)) {
          result.hitJumpPad = true;
          result.jumpPadPos = {
            x: (col + 0.5) * TILE_SIZE,
            y: (row + 0.5) * TILE_SIZE,
          };
        }
      }
    }
  }
}

export function resolveEntityMovement(
  entity: PhysicsBody,
  dt: number,
  room: RoomInstance,
  opts?: PhysicsMoveOptions,
): PhysicsMoveResult {
  const isPhasing = Boolean(opts?.isPhasing);
  const dropThrough = Boolean(opts?.dropThrough);
  const ignoreOneWay = Boolean(opts?.ignoreOneWay);

  const result: PhysicsMoveResult = {
    grounded: false,
    hitCeiling: false,
    hitWallLeft: false,
    hitWallRight: false,
    touchingLaser: false,
    passedLaser: false,
    touchingSpike: false,
    onOneWay: false,
    hitJumpPad: false,
    steppedCrumbleTiles: [],
  };

  if (dt <= 0) {
    scanSpecialTiles(entity, room, isPhasing, result);
    return result;
  }

  const totalDx = entity.vx * dt;
  const totalDy = entity.vy * dt;
  const maxDisp = Math.max(Math.abs(totalDx), Math.abs(totalDy));
  const steps = Math.max(1, Math.min(8, Math.ceil(maxDisp / MAX_STEP_DIST)));
  const stepDt = dt / steps;

  for (let s = 0; s < steps; s++) {
    // ------------------------------------------------------------------------
    // Horizontal pass
    // ------------------------------------------------------------------------
    const dx = entity.vx * stepDt;
    if (dx !== 0) {
      entity.x += dx;
      const minRow = worldToTile(entity.y + EPS);
      const maxRow = worldToTile(entity.y + entity.h - EPS);

      if (dx > 0) {
        const rightCol = worldToTile(entity.x + entity.w - EPS);
        const leftCol = worldToTile(entity.x + EPS);
        let blockedCol: number | null = null;
        let hitLaser = false;

        for (let col = leftCol; col <= rightCol; col++) {
          for (let row = minRow; row <= maxRow; row++) {
            const tile = getTileAt(room, col, row);
            if (tile === TileType.LaserGate && isPhasing) {
              result.passedLaser = true;
              continue;
            }
            if (isBlockingTile(tile, isPhasing)) {
              if (blockedCol === null || col < blockedCol) {
                blockedCol = col;
              }
              if (tile === TileType.LaserGate) {
                hitLaser = true;
              }
            }
          }
        }

        if (blockedCol !== null) {
          entity.x = blockedCol * TILE_SIZE - entity.w;
          entity.vx = 0;
          result.hitWallRight = true;
          if (hitLaser) {
            result.touchingLaser = true;
          }
        }
      } else {
        const leftCol = worldToTile(entity.x + EPS);
        const rightCol = worldToTile(entity.x + entity.w - EPS);
        let blockedCol: number | null = null;
        let hitLaser = false;

        for (let col = rightCol; col >= leftCol; col--) {
          for (let row = minRow; row <= maxRow; row++) {
            const tile = getTileAt(room, col, row);
            if (tile === TileType.LaserGate && isPhasing) {
              result.passedLaser = true;
              continue;
            }
            if (isBlockingTile(tile, isPhasing)) {
              if (blockedCol === null || col > blockedCol) {
                blockedCol = col;
              }
              if (tile === TileType.LaserGate) {
                hitLaser = true;
              }
            }
          }
        }

        if (blockedCol !== null) {
          entity.x = (blockedCol + 1) * TILE_SIZE;
          entity.vx = 0;
          result.hitWallLeft = true;
          if (hitLaser) {
            result.touchingLaser = true;
          }
        }
      }
    }

    // ------------------------------------------------------------------------
    // Vertical pass
    // ------------------------------------------------------------------------
    const prevBottom = entity.y + entity.h;
    const dy = entity.vy * stepDt;

    if (dy !== 0) {
      entity.y += dy;
      const minCol = worldToTile(entity.x + EPS);
      const maxCol = worldToTile(entity.x + entity.w - EPS);

      if (dy > 0) {
        const topRow = worldToTile(entity.y + EPS);
        const bottomRow = worldToTile(entity.y + entity.h - EPS);
        let landingRow: number | null = null;
        let landedOnSolid = false;
        let landedOnOneWay = false;
        let hitLaser = false;

        for (let row = topRow; row <= bottomRow; row++) {
          const tileTop = row * TILE_SIZE;
          for (let col = minCol; col <= maxCol; col++) {
            const tile = getTileAt(room, col, row);
            if (tile === TileType.LaserGate && isPhasing) {
              result.passedLaser = true;
              continue;
            }
            if (isBlockingTile(tile, isPhasing)) {
              if (landingRow === null || row < landingRow) {
                landingRow = row;
                landedOnSolid = true;
                landedOnOneWay = false;
                hitLaser = tile === TileType.LaserGate;
              } else if (row === landingRow) {
                landedOnSolid = true;
                if (tile === TileType.LaserGate) {
                  hitLaser = true;
                }
              }
            } else if (
              (tile === TileType.OneWay ||
                (tile === TileType.CrumbleFloor && isCrumbleIntact(room, col, row))) &&
              !dropThrough &&
              !ignoreOneWay &&
              prevBottom <= tileTop + ONE_WAY_SNAP_TOLERANCE
            ) {
              if (landingRow === null || row < landingRow) {
                landingRow = row;
                landedOnSolid = false;
                landedOnOneWay = true;
                hitLaser = false;
              } else if (row === landingRow) {
                landedOnOneWay = true;
              }
            }
          }
        }

        if (landingRow !== null) {
          entity.y = landingRow * TILE_SIZE - entity.h;
          entity.vy = 0;
          result.grounded = true;
          result.onOneWay = landedOnOneWay && !landedOnSolid;
          if (hitLaser) {
            result.touchingLaser = true;
          }
          if (!dropThrough && !ignoreOneWay) {
            for (let col = minCol; col <= maxCol; col++) {
              if (
                getTileAt(room, col, landingRow) === TileType.CrumbleFloor &&
                isCrumbleIntact(room, col, landingRow)
              ) {
                recordSteppedCrumble(result, col, landingRow);
              }
            }
          }
        }
      } else {
        const topRow = worldToTile(entity.y + EPS);
        const bottomRow = worldToTile(entity.y + entity.h - EPS);
        let ceilingRow: number | null = null;
        let hitLaser = false;

        for (let row = bottomRow; row >= topRow; row--) {
          for (let col = minCol; col <= maxCol; col++) {
            const tile = getTileAt(room, col, row);
            if (tile === TileType.LaserGate && isPhasing) {
              result.passedLaser = true;
              continue;
            }
            if (isBlockingTile(tile, isPhasing)) {
              if (ceilingRow === null || row > ceilingRow) {
                ceilingRow = row;
              }
              if (tile === TileType.LaserGate) {
                hitLaser = true;
              }
            }
          }
        }

        if (ceilingRow !== null) {
          entity.y = (ceilingRow + 1) * TILE_SIZE;
          entity.vy = 0;
          result.hitCeiling = true;
          if (hitLaser) {
            result.touchingLaser = true;
          }
        }
      }
    }

    scanSpecialTiles(entity, room, isPhasing, result);
  }

  // Ground probe when resting at vy === 0 without downward displacement this tick,
  // and capture crumble-floor contact even after horizontal substeps.
  if (entity.vy >= 0) {
    const footY = entity.y + entity.h;
    const probeRow = worldToTile(footY + 1);
    const tileTop = probeRow * TILE_SIZE;
    if (Math.abs(footY - tileTop) <= 1.5) {
      const minCol = worldToTile(entity.x + EPS);
      const maxCol = worldToTile(entity.x + entity.w - EPS);
      let solidBelow = false;
      let oneWayBelow = false;

      for (let col = minCol; col <= maxCol; col++) {
        const tile = getTileAt(room, col, probeRow);
        if (isBlockingTile(tile, isPhasing)) {
          solidBelow = true;
        } else if (tile === TileType.OneWay && !dropThrough && !ignoreOneWay) {
          oneWayBelow = true;
        } else if (
          tile === TileType.CrumbleFloor &&
          isCrumbleIntact(room, col, probeRow) &&
          !dropThrough &&
          !ignoreOneWay
        ) {
          oneWayBelow = true;
          recordSteppedCrumble(result, col, probeRow);
        }
      }

      if (!result.grounded && (solidBelow || oneWayBelow)) {
        result.grounded = true;
        result.onOneWay = oneWayBelow && !solidBelow;
      }
    }
  }

  return result;
}

export function triggerCrumbleTile(
  room: RoomInstance,
  col: number,
  row: number,
): boolean {
  if (getTileAt(room, col, row) !== TileType.CrumbleFloor) {
    return false;
  }
  if (!room.crumbleTiles) {
    room.crumbleTiles = new Map<string, CrumbleTileState>();
  }
  const key = `${col},${row}`;
  let entry = room.crumbleTiles.get(key);
  if (!entry) {
    entry = { col, row, state: 'intact', timer: 0 };
    room.crumbleTiles.set(key, entry);
  }
  if (entry.state !== 'intact') {
    return false;
  }
  entry.state = 'shaking';
  entry.timer = PHYSICS.CRUMBLE_SHAKE_SEC;
  return true;
}

export function updateRoomCrumbleTiles(
  room: RoomInstance,
  dt: number,
  bus?: EventBus,
): void {
  if (!room.crumbleTiles || dt <= 0) return;

  for (const entry of room.crumbleTiles.values()) {
    if (entry.state === 'shaking') {
      entry.timer -= dt;
      if (entry.timer <= 0) {
        entry.state = 'broken';
        entry.timer = PHYSICS.CRUMBLE_RESPAWN_SEC;
        bus?.emit('world:crumble_break', {
          col: entry.col,
          row: entry.row,
          x: (entry.col + 0.5) * TILE_SIZE,
          y: (entry.row + 0.5) * TILE_SIZE,
        });
      }
    } else if (entry.state === 'broken') {
      entry.timer -= dt;
      if (entry.timer <= 0) {
        entry.state = 'intact';
        entry.timer = 0;
        bus?.emit('world:crumble_reform', {
          col: entry.col,
          row: entry.row,
          x: (entry.col + 0.5) * TILE_SIZE,
          y: (entry.row + 0.5) * TILE_SIZE,
        });
      }
    }
  }
}

export function breakCrackedWallsInRect(
  room: RoomInstance,
  rect: AABB,
  bus: EventBus,
): number {
  const minCol = Math.max(0, worldToTile(rect.x));
  const maxCol = Math.min(room.cols - 1, worldToTile(rect.x + rect.w - EPS));
  const minRow = Math.max(0, worldToTile(rect.y));
  const maxRow = Math.min(room.rows - 1, worldToTile(rect.y + rect.h - EPS));

  let broken = 0;
  for (let row = minRow; row <= maxRow; row++) {
    for (let col = minCol; col <= maxCol; col++) {
      if (room.tiles[row]?.[col] === TileType.CrackedWall) {
        room.tiles[row][col] = TileType.Empty;
        room.brokenTiles.add(`${col},${row}`);
        bus.emit('world:wall_broken', {
          col,
          row,
          x: col * TILE_SIZE + TILE_SIZE * 0.5,
          y: row * TILE_SIZE + TILE_SIZE * 0.5,
        });
        broken++;
      }
    }
  }
  return broken;
}

export function raycastSolid(
  room: RoomInstance,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): Vec2 {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);

  if (dist < 1e-6) {
    return {
      x: Math.max(0, Math.min(room.width, x1)),
      y: Math.max(0, Math.min(room.height, y1)),
    };
  }

  // If starting outside room bounds or inside solid terrain, stop immediately.
  if (x1 < 0 || x1 > room.width || y1 < 0 || y1 > room.height) {
    return {
      x: Math.max(0, Math.min(room.width, x1)),
      y: Math.max(0, Math.min(room.height, y1)),
    };
  }

  let col = worldToTile(x1);
  let row = worldToTile(y1);
  if (isSolidTile(getTileAt(room, col, row))) {
    return { x: x1, y: y1 };
  }

  const dirX = dx / dist;
  const dirY = dy / dist;

  const stepX = dirX > 0 ? 1 : dirX < 0 ? -1 : 0;
  const stepY = dirY > 0 ? 1 : dirY < 0 ? -1 : 0;

  const tDeltaX = stepX !== 0 ? Math.abs(TILE_SIZE / dirX) : Number.POSITIVE_INFINITY;
  const tDeltaY = stepY !== 0 ? Math.abs(TILE_SIZE / dirY) : Number.POSITIVE_INFINITY;

  let tMaxX =
    stepX > 0
      ? ((col + 1) * TILE_SIZE - x1) / dirX
      : stepX < 0
        ? (col * TILE_SIZE - x1) / dirX
        : Number.POSITIVE_INFINITY;

  let tMaxY =
    stepY > 0
      ? ((row + 1) * TILE_SIZE - y1) / dirY
      : stepY < 0
        ? (row * TILE_SIZE - y1) / dirY
        : Number.POSITIVE_INFINITY;

  const maxIterations = room.cols + room.rows + 8;

  for (let i = 0; i < maxIterations; i++) {
    let tHit: number;
    if (tMaxX < tMaxY) {
      tHit = tMaxX;
      tMaxX += tDeltaX;
      col += stepX;
    } else {
      tHit = tMaxY;
      tMaxY += tDeltaY;
      row += stepY;
    }

    if (tHit >= dist) {
      return {
        x: Math.max(0, Math.min(room.width, x2)),
        y: Math.max(0, Math.min(room.height, y2)),
      };
    }

    if (col < 0 || col >= room.cols || row < 0 || row >= room.rows) {
      return {
        x: Math.max(0, Math.min(room.width, x1 + dirX * tHit)),
        y: Math.max(0, Math.min(room.height, y1 + dirY * tHit)),
      };
    }

    if (isSolidTile(room.tiles[row][col])) {
      return {
        x: x1 + dirX * tHit,
        y: y1 + dirY * tHit,
      };
    }
  }

  return {
    x: Math.max(0, Math.min(room.width, x2)),
    y: Math.max(0, Math.min(room.height, y2)),
  };
}

export function hasLineOfSight(
  room: RoomInstance,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): boolean {
  if (isSolidTile(getTileAt(room, worldToTile(x2), worldToTile(y2)))) {
    return false;
  }
  const hit = raycastSolid(room, x1, y1, x2, y2);
  return Math.hypot(hit.x - x2, hit.y - y2) < 1.5;
}
