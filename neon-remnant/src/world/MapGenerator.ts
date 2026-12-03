import { ACT_TO_BIOME, CHEST_TIER_DEFS, PHYSICS, TILE_SIZE } from '../core/Config';
import {
  TileType,
  type AbilityId,
  type ActNumber,
  type BiomeId,
  type ChestTier,
  type CrumbleTileState,
  type DoorConnection,
  type DoorSide,
  type EliteAffix,
  type EnemySpawnPoint,
  type EnemyType,
  type InteractableEntity,
  type LockdownTileAnchor,
  type RoomBlueprint,
  type RoomInstance,
  type Vec2,
  type WorldGraph,
} from '../types/game';
import { getBlueprintById } from './RoomTemplates';

// ============================================================================
// NEON REMNANT — Seeded 3-Act Campaign World Graph & Room Instantiator (v5.0)
//   - Act I  (wasteland): Hub + 10 wasteland relay rooms + V-09 Arbiter Boss
//   - Act II (refinery):  10 Bio-Acid Refinery rooms + CHIMERA-04 Boss
//   - Act III (spire):    11 Skyline Neural Spire rooms + SERAPH-PRIME Boss
// Guarantees 0-ability main path from startRoomId -> bossRoomId, full room
// reachability, unique grid coordinates, sealed unused exits, physical
// LockedDoor anchors, biome-tuned multi-wave & 3-wave Trial spawns, JumpPad
// & CrumbleFloor initialization, and safe floor-aligned door entryPoints.
// ============================================================================

const ELITE_AFFIX_POOL: readonly EliteAffix[] = [
  'overclocked',
  'armored',
  'volatile',
  'vampiric',
  'frost_matrix',
];

const V4_COMBAT_POOL: readonly string[] = [
  'combat_acid_foundry',
  'combat_voltaic_track',
  'combat_phantom_gallery',
  'combat_aegis_bastion',
];

const ELITE_ROOM_POOL: readonly string[] = [
  'elite_overclock_arena',
  'elite_shadow_sanctum',
];

const REFINERY_COMBAT_POOL: readonly string[] = [
  'refinery_vat_corridor',
  'refinery_crumble_foundry',
  'refinery_turret_catwalk',
];

const SPIRE_COMBAT_POOL: readonly string[] = [
  'spire_ronin_dojo',
  'spire_gravity_atrium',
  'spire_medibot_ward',
  'spire_prism_walkway',
];

interface BiomeWavePool {
  leaders: readonly EnemyType[];
  groundSupport: readonly EnemyType[];
  airSupport: readonly EnemyType[];
}

const BIOME_WAVE_POOLS: Record<BiomeId, BiomeWavePool> = {
  wasteland: {
    leaders: ['phase_assassin', 'voltaic_roller', 'riot_enforcer'],
    groundSupport: ['acid_bomber', 'phase_assassin', 'voltaic_roller', 'scrap_stalker'],
    airSupport: ['aegis_pylon', 'sniper_drone'],
  },
  refinery: {
    leaders: ['flame_purifier', 'voltaic_roller', 'riot_enforcer'],
    groundSupport: ['spore_kamikaze', 'acid_bomber', 'flame_purifier'],
    airSupport: ['sniper_drone', 'aegis_pylon'],
  },
  spire: {
    leaders: ['cyber_ronin', 'flame_purifier', 'phase_assassin'],
    groundSupport: ['cyber_ronin', 'phase_assassin', 'spore_kamikaze'],
    airSupport: ['gravity_weaver', 'necrotech_medibot', 'aegis_pylon'],
  },
};

/**
 * Toggles physical combat lockdown barriers on a room.
 * Replaces every connected door anchor tile with `TileType.LockedDoor` when locked
 * (unphaseable solid wall/floor deck) and restores its original tile when unlocked.
 */
export function applyRoomLockdown(room: RoomInstance, locked: boolean): void {
  room.lockdownActive = locked;
  for (const door of room.doors) {
    door.locked = locked;
  }
  const anchors = room.lockdownTiles;
  if (!anchors || anchors.length === 0) return;
  for (const anchor of anchors) {
    const row = room.tiles[anchor.row];
    if (!row || anchor.col < 0 || anchor.col >= room.cols) continue;
    row[anchor.col] = locked ? TileType.LockedDoor : anchor.originalTile;
  }
}

const DROP_CHEST_W = 26;
const DROP_CHEST_H = 24;
let dropChestSeq = 0;

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

/**
 * v6.0 Locates a safe walkable floor position near a room's horizontal/vertical center
 * for spawning a 26x24 orbital drop-pod chest interactable:
 * - Stands directly on `Solid` or `OneWay` floor (never `HazardSpike`, `JumpPad`, or `CrumbleFloor`)
 * - Has at least 2 `Empty` tiles directly above the floor (chest cell + headroom above)
 * - Reachable from `room.playerSpawn` (never inside sealed `%` CrackedWall / `|` LaserGate alcoves)
 * - Clear of walls, door openings, door entry points, and existing interactables
 */
export function findSafeRoomCenterFloor(room: RoomInstance): Vec2 {
  const { tiles, cols, rows } = room;

  const isPassable = (c: number, r: number): boolean => {
    if (c <= 0 || c >= cols - 1 || r <= 0 || r >= rows - 1) return false;
    const t = tiles[r]?.[c];
    return (
      t === TileType.Empty ||
      t === TileType.OneWay ||
      t === TileType.JumpPad ||
      t === TileType.CrumbleFloor
    );
  };

  // Flood-fill passable interior from playerSpawn (or first door entry) so sealed alcoves are excluded
  const reachable = new Set<string>();
  const q: Array<[number, number]> = [];
  const enqueue = (c: number, r: number): void => {
    if (!isPassable(c, r)) return;
    const key = `${c},${r}`;
    if (reachable.has(key)) return;
    reachable.add(key);
    q.push([c, r]);
  };

  const seedPoint = room.playerSpawn ?? room.doors[0]?.entryPoint;
  if (seedPoint) {
    const sc = Math.max(
      1,
      Math.min(cols - 2, Math.floor((seedPoint.x + PHYSICS.PLAYER_WIDTH * 0.5) / TILE_SIZE)),
    );
    const sr = Math.max(
      1,
      Math.min(rows - 2, Math.floor((seedPoint.y + PHYSICS.PLAYER_HEIGHT * 0.5) / TILE_SIZE)),
    );
    enqueue(sc, sr);
    if (q.length === 0) {
      enqueue(sc, sr - 1);
      enqueue(sc + 1, sr);
      enqueue(sc - 1, sr);
    }
  }
  for (const door of room.doors) {
    if (q.length > 0) break;
    const dc = Math.max(
      1,
      Math.min(cols - 2, Math.floor((door.entryPoint.x + PHYSICS.PLAYER_WIDTH * 0.5) / TILE_SIZE)),
    );
    const dr = Math.max(
      1,
      Math.min(rows - 2, Math.floor((door.entryPoint.y + PHYSICS.PLAYER_HEIGHT * 0.5) / TILE_SIZE)),
    );
    enqueue(dc, dr);
  }

  let head = 0;
  while (head < q.length) {
    const [c, r] = q[head++];
    enqueue(c + 1, r);
    enqueue(c - 1, r);
    enqueue(c, r + 1);
    enqueue(c, r - 1);
  }

  const centerCol = (cols - 1) * 0.5;
  const centerRow = (rows - 1) * 0.55;
  const lockdownAnchors = room.lockdownTiles ?? [];

  const isNearDoorOrLockdown = (c: number, r: number, x: number, y: number): boolean => {
    for (const door of room.doors) {
      if (
        rectsOverlap(
          x,
          y,
          DROP_CHEST_W,
          DROP_CHEST_H,
          door.rect.x - 34,
          door.rect.y - 24,
          door.rect.w + 68,
          door.rect.h + 48,
        )
      ) {
        return true;
      }
      if (
        rectsOverlap(
          x,
          y,
          DROP_CHEST_W,
          DROP_CHEST_H,
          door.entryPoint.x - 18,
          door.entryPoint.y - 12,
          PHYSICS.PLAYER_WIDTH + 36,
          PHYSICS.PLAYER_HEIGHT + 20,
        )
      ) {
        return true;
      }
    }
    for (const anchor of lockdownAnchors) {
      if (Math.abs(c - anchor.col) <= 1 && Math.abs(r - anchor.row) <= 1) {
        return true;
      }
    }
    return false;
  };

  const evaluatePass = (requireReachable: boolean, requireDoorClearance: boolean): Vec2 | null => {
    let bestPos: Vec2 | null = null;
    let bestScore = Number.POSITIVE_INFINITY;

    const minCol = requireDoorClearance ? 2 : 1;
    const maxCol = requireDoorClearance ? cols - 3 : cols - 2;

    for (let r = 2; r <= rows - 2; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        if (requireReachable && reachable.size > 0 && !reachable.has(`${c},${r}`)) {
          continue;
        }
        // Must have 2 empty tiles above the supporting floor: (c, r) and (c, r - 1)
        if (tiles[r]?.[c] !== TileType.Empty) continue;
        if (tiles[r - 1]?.[c] !== TileType.Empty) continue;

        // Supporting floor directly underneath must be Solid or OneWay (never HazardSpike/JumpPad/CrumbleFloor)
        const below = tiles[r + 1]?.[c];
        if (below !== TileType.Solid && below !== TileType.OneWay) continue;

        const leftTile = tiles[r]?.[c - 1];
        const rightTile = tiles[r]?.[c + 1];
        if (leftTile === TileType.LaserGate || rightTile === TileType.LaserGate) continue;

        const x = Math.round((c + 0.5) * TILE_SIZE - DROP_CHEST_W / 2);
        const y = (r + 1) * TILE_SIZE - DROP_CHEST_H;

        if (requireDoorClearance && isNearDoorOrLockdown(c, r, x, y)) {
          continue;
        }

        let score = Math.abs(c - centerCol) * 1.45 + Math.abs(r - centerRow) * 1.0;

        // Bonus for generous vertical clearance (3rd tile empty for orbital drop-pod beam)
        if (r >= 3 && tiles[r - 2]?.[c] === TileType.Empty) {
          score -= 0.65;
        }

        // Bonus for stable platform footing on both sides; penalize adjacent spikes or cramped walls
        const belowLeft = tiles[r + 1]?.[c - 1];
        const belowRight = tiles[r + 1]?.[c + 1];
        if (
          (belowLeft === TileType.Solid || belowLeft === TileType.OneWay) &&
          (belowRight === TileType.Solid || belowRight === TileType.OneWay)
        ) {
          score -= 0.45;
        }
        if (belowLeft === TileType.HazardSpike || belowRight === TileType.HazardSpike) {
          score += 4.0;
        }
        if (leftTile === TileType.Solid || rightTile === TileType.Solid) {
          score += 1.5;
        }

        // Strongly avoid overlapping existing interactables (Trial Obelisk, Heal Pod, etc.)
        const overlapsExisting = room.interactables.some((item) =>
          rectsOverlap(
            x - 10,
            y - 4,
            DROP_CHEST_W + 20,
            DROP_CHEST_H + 8,
            item.x,
            item.y,
            item.w,
            item.h,
          ),
        );
        if (overlapsExisting) {
          score += 80;
        }

        if (score < bestScore) {
          bestScore = score;
          bestPos = { x, y };
        }
      }
    }

    return bestPos;
  };

  return (
    evaluatePass(true, true) ??
    evaluatePass(true, false) ??
    evaluatePass(false, false) ?? {
      x: Math.round(room.playerSpawn.x + (PHYSICS.PLAYER_WIDTH - DROP_CHEST_W) * 0.5),
      y: Math.round(room.playerSpawn.y + PHYSICS.PLAYER_HEIGHT - DROP_CHEST_H),
    }
  );
}

/**
 * v6.0 Creates a room-clear orbital drop-pod chest interactable cleanly configured
 * for `ChestTier` rendering, animation, and interaction in `Game.ts`.
 */
export function createDropChestInteractable(
  room: RoomInstance,
  tier: ChestTier,
  pos: Vec2,
): InteractableEntity {
  const def = CHEST_TIER_DEFS[tier];
  dropChestSeq += 1;
  return {
    id: `${room.id}_drop_chest_${dropChestSeq}_${tier}`,
    type: 'chest',
    x: Math.round(pos.x),
    y: Math.round(pos.y),
    w: DROP_CHEST_W,
    h: DROP_CHEST_H,
    used: false,
    label: def.name,
    promptKey: 'E',
    chestTier: tier,
    highTier: tier === 'golden' || tier === 'epic',
    isDropPod: true,
    dropAnimTimer: 0.55,
    dropAnimDuration: 0.55,
  };
}

interface PlannedRoom {
  id: string;
  blueprint: RoomBlueprint;
  gridX: number;
  gridY: number;
  abilityAltarId?: AbilityId;
}

interface PlannedEdge {
  fromId: string;
  fromSide: DoorSide;
  toId: string;
  toSide: DoorSide;
}

interface DoorAnchor {
  side: DoorSide;
  minCol: number;
  maxCol: number;
  minRow: number;
  maxRow: number;
}

interface SpawnCellBuckets {
  groundCells: Array<{ c: number; r: number }>;
  airCells: Array<{ c: number; r: number }>;
}

const OPPOSITE_SIDE: Record<DoorSide, DoorSide> = {
  left: 'right',
  right: 'left',
  top: 'bottom',
  bottom: 'top',
};

const SIDE_CHAR: Record<DoorSide, string> = {
  left: '<',
  right: '>',
  top: 'U',
  bottom: 'D',
};

const SIDE_DELTA: Record<DoorSide, { dx: number; dy: number }> = {
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
  top: { dx: 0, dy: -1 },
  bottom: { dx: 0, dy: 1 },
};

/** Fast deterministic Mulberry32 PRNG */
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickRandom<T>(items: readonly T[], rng: () => number): T {
  return items[Math.floor(rng() * items.length)];
}

function shuffleArray<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function mustGetBlueprint(id: string): RoomBlueprint {
  const bp = getBlueprintById(id);
  if (!bp) {
    throw new Error(`Missing required room blueprint: ${id}`);
  }
  return bp;
}

export class MapGenerator {
  /**
   * Backward-compatible entry point: generates Act I (Rust Wasteland) with Cryo-Hub.
   */
  public instantiateBlueprintRoom(
    blueprintId: string,
    act: ActNumber,
    roomId = `showcase_${blueprintId}`,
    seed = 20260401,
  ): RoomInstance | null {
    const blueprint = getBlueprintById(blueprintId);
    if (!blueprint) return null;
    const biome = blueprint.biome ?? ACT_TO_BIOME[act];
    const rng = createRng(seed >>> 0);
    return this.buildRoomInstance(
      { id: roomId, blueprint, gridX: 2, gridY: 0 },
      [],
      3,
      act,
      biome,
      roomId,
      new Set<AbilityId>(['thruster_jump', 'phase_dash']),
      rng,
    );
  }

  public generate(seed?: number, unlockedAbilities: AbilityId[] = []): WorldGraph {
    return this.generateAct(1, seed, unlockedAbilities, true);
  }

  /**
   * Generates a complete interconnected WorldGraph for Campaign Act 1, 2, or 3.
   */
  public generateAct(
    act: ActNumber,
    seed?: number,
    unlockedAbilities: AbilityId[] = [],
    includeHub?: boolean,
  ): WorldGraph {
    const finalSeed =
      seed !== undefined ? (seed >>> 0) : (Date.now() ^ 0x5f3759df) >>> 0;
    const rng = createRng(finalSeed);
    const unlockedSet = new Set<AbilityId>(unlockedAbilities);
    const withHub = includeHub ?? act === 1;
    const biome = ACT_TO_BIOME[act];

    const plannedRooms = new Map<string, PlannedRoom>();
    const occupied = new Set<string>();
    const edges: PlannedEdge[] = [];

    const addPlanned = (room: PlannedRoom): void => {
      const key = `${room.gridX},${room.gridY}`;
      if (occupied.has(key)) {
        throw new Error(
          `Duplicate minimap grid coordinate ${key} for room ${room.id} (act ${act})`,
        );
      }
      occupied.add(key);
      plannedRooms.set(room.id, room);
    };

    const connect = (fromId: string, fromSide: DoorSide, toId: string): void => {
      const a = plannedRooms.get(fromId);
      const b = plannedRooms.get(toId);
      if (!a || !b) {
        throw new Error(`Cannot connect missing rooms ${fromId} -> ${toId}`);
      }
      const toSide = OPPOSITE_SIDE[fromSide];
      if (!a.blueprint.openings.includes(fromSide)) {
        throw new Error(
          `Blueprint ${a.blueprint.id} does not support opening '${fromSide}'`,
        );
      }
      if (!b.blueprint.openings.includes(toSide)) {
        throw new Error(
          `Blueprint ${b.blueprint.id} does not support opening '${toSide}'`,
        );
      }
      const delta = SIDE_DELTA[fromSide];
      if (a.gridX + delta.dx !== b.gridX || a.gridY + delta.dy !== b.gridY) {
        throw new Error(
          `Non-adjacent room link ${fromId} (${a.gridX},${a.gridY}) --${fromSide}--> ${toId} (${b.gridX},${b.gridY})`,
        );
      }
      const alreadyExists = edges.some(
        (e) =>
          (e.fromId === fromId && e.toId === toId) ||
          (e.fromId === toId && e.toId === fromId),
      );
      if (!alreadyExists) {
        edges.push({ fromId, fromSide, toId, toSide });
      }
    };

    const hubRoomId = withHub ? 'hub' : '';
    const bossRoomId = 'boss';
    let startRoomId = 'relay_0';

    if (withHub) {
      addPlanned({
        id: hubRoomId,
        blueprint: mustGetBlueprint('hub_cryo_bay'),
        gridX: -1,
        gridY: 0,
      });
    }

    if (act === 1) {
      startRoomId = this.planAct1Wasteland(addPlanned, connect, bossRoomId, rng);
    } else if (act === 2) {
      startRoomId = this.planAct2Refinery(addPlanned, connect, bossRoomId, rng);
    } else {
      startRoomId = this.planAct3Spire(addPlanned, connect, bossRoomId, rng);
    }

    // Compute BFS depths from startRoomId
    const adjacency = new Map<
      string,
      Array<{ side: DoorSide; targetId: string; targetSide: DoorSide }>
    >();
    for (const id of plannedRooms.keys()) {
      adjacency.set(id, []);
    }
    for (const edge of edges) {
      adjacency.get(edge.fromId)!.push({
        side: edge.fromSide,
        targetId: edge.toId,
        targetSide: edge.toSide,
      });
      adjacency.get(edge.toId)!.push({
        side: edge.toSide,
        targetId: edge.fromId,
        targetSide: edge.fromSide,
      });
    }

    const depths = new Map<string, number>();
    if (withHub) {
      depths.set(hubRoomId, 0);
    }
    depths.set(startRoomId, 0);
    const queue: string[] = [startRoomId];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      const currDepth = depths.get(curr) ?? 0;
      for (const link of adjacency.get(curr) ?? []) {
        if (!depths.has(link.targetId)) {
          depths.set(link.targetId, currDepth + 1);
          queue.push(link.targetId);
        }
      }
    }

    // Verify Boss & EVERY dungeon room are reachable from startRoomId
    if (!depths.has(bossRoomId)) {
      throw new Error(
        `World generation invariant violated (act ${act}): bossRoomId unreachable from ${startRoomId}`,
      );
    }
    for (const roomId of plannedRooms.keys()) {
      if (roomId !== hubRoomId && !depths.has(roomId)) {
        throw new Error(
          `World generation invariant violated (act ${act}): room '${roomId}' unreachable from ${startRoomId}`,
        );
      }
    }

    // Instantiate concrete RoomInstance objects with tiles, crumble tiles, doors, spawns & interactables
    const rooms = new Map<string, RoomInstance>();
    for (const planned of plannedRooms.values()) {
      const links = adjacency.get(planned.id) ?? [];
      const depth = depths.get(planned.id) ?? 0;
      const instance = this.buildRoomInstance(
        planned,
        links,
        depth,
        act,
        biome,
        startRoomId,
        unlockedSet,
        rng,
      );
      rooms.set(planned.id, instance);
    }

    // Sort orderedRoomIds: hub first, then dungeon rooms ascending by depth, boss last
    const orderedRoomIds = Array.from(rooms.values())
      .sort((a, b) => {
        if (a.isHub) return -1;
        if (b.isHub) return 1;
        if (a.isBossRoom) return 1;
        if (b.isBossRoom) return -1;
        if (a.depth !== b.depth) return a.depth - b.depth;
        return a.gridX - b.gridX || a.gridY - b.gridY;
      })
      .map((r) => r.id);

    return {
      seed: finalSeed,
      act,
      biome,
      hubRoomId,
      startRoomId,
      bossRoomId,
      rooms,
      orderedRoomIds,
    };
  }

  // --------------------------------------------------------------------------
  // ACT I TOPOLOGY — Rust Wasteland Relay (10 Wasteland Rooms + V-09 Boss)
  // Spine (6): entry -> early combat -> thruster altar -> reactor shaft ->
  //            late combat -> shop -> V-09 boss
  // Branches (4): elite arena, cursed wasteland vault, trial obelisk, forge anvil
  // --------------------------------------------------------------------------
  private planAct1Wasteland(
    addPlanned: (room: PlannedRoom) => void,
    connect: (fromId: string, fromSide: DoorSide, toId: string) => void,
    bossRoomId: string,
    rng: () => number,
  ): string {
    const startRoomId = 'relay_0';
    const goNorth = rng() < 0.5;
    const upperY = goNorth ? -1 : 1;
    const shaftExitSide: DoorSide = goNorth ? 'top' : 'bottom';

    const combatEarlyPool = [
      ...V4_COMBAT_POOL,
      'combat_scrap_yard',
      'combat_riot_checkpoint',
      'combat_acid_vats',
      'combat_conduit_tunnel',
    ];
    const combatEarlyId = pickRandom(combatEarlyPool, rng);

    const earlyIsV4 = V4_COMBAT_POOL.includes(combatEarlyId);
    const combatLateCandidates = earlyIsV4
      ? [
          ...V4_COMBAT_POOL,
          ...(goNorth
            ? [
                'combat_laser_corridor',
                'combat_sniper_gantry',
                'combat_acid_vats',
                'combat_conduit_tunnel',
              ]
            : [
                'combat_scrap_yard',
                'combat_riot_checkpoint',
                'combat_acid_vats',
                'combat_conduit_tunnel',
              ]),
        ]
      : [...V4_COMBAT_POOL];
    const combatLateId = pickRandom(
      combatLateCandidates.filter((id) => id !== combatEarlyId),
      rng,
    );

    // Main 0-ability spine
    addPlanned({
      id: startRoomId,
      blueprint: mustGetBlueprint('combat_entry_bridge'),
      gridX: 0,
      gridY: 0,
    });

    addPlanned({
      id: 'relay_1',
      blueprint: mustGetBlueprint(combatEarlyId),
      gridX: 1,
      gridY: 0,
    });
    connect(startRoomId, 'right', 'relay_1');

    addPlanned({
      id: 'relay_2',
      blueprint: mustGetBlueprint('altar_thruster_01'),
      gridX: 2,
      gridY: 0,
      abilityAltarId: 'thruster_jump',
    });
    connect('relay_1', 'right', 'relay_2');

    addPlanned({
      id: 'relay_3',
      blueprint: mustGetBlueprint('combat_reactor_shaft'),
      gridX: 3,
      gridY: 0,
    });
    connect('relay_2', 'right', 'relay_3');

    addPlanned({
      id: 'relay_4',
      blueprint: mustGetBlueprint(combatLateId),
      gridX: 3,
      gridY: upperY,
    });
    connect('relay_3', shaftExitSide, 'relay_4');

    addPlanned({
      id: 'relay_5',
      blueprint: mustGetBlueprint('shop_relay_01'),
      gridX: 4,
      gridY: upperY,
    });
    connect('relay_4', 'right', 'relay_5');

    addPlanned({
      id: bossRoomId,
      blueprint: mustGetBlueprint('boss_arena_v09'),
      gridX: 5,
      gridY: upperY,
    });
    connect('relay_5', 'right', bossRoomId);

    // Branch 1: Dedicated Elite Challenge Arena perched above pre-Boss Shop
    addPlanned({
      id: 'elite_arena',
      blueprint: mustGetBlueprint(pickRandom(ELITE_ROOM_POOL, rng)),
      gridX: 4,
      gridY: upperY - 1,
    });
    connect('relay_5', 'top', 'elite_arena');

    // Branch 2: Cursed Wasteland Secret Vault (high-risk cursed chest + cracked wall heal pod)
    const cursedAboveStart = !goNorth && rng() < 0.35;
    addPlanned({
      id: 'secret_cursed',
      blueprint: mustGetBlueprint('secret_cursed_wasteland'),
      gridX: cursedAboveStart ? 0 : 1,
      gridY: -1,
    });
    connect(cursedAboveStart ? startRoomId : 'relay_1', 'top', 'secret_cursed');

    // Branches 3 & 4: Trial Obelisk Arena + Weapon Forge Anvil (seed-randomized placement)
    const swapSpecials = rng() < 0.5;
    const southSpec = swapSpecials
      ? { id: 'forge_bay', bpId: 'forge_wasteland_anvil' }
      : { id: 'trial_arena', bpId: 'trial_wasteland_arena' };
    const shaftSpec = swapSpecials
      ? { id: 'trial_arena', bpId: 'trial_wasteland_arena' }
      : { id: 'forge_bay', bpId: 'forge_wasteland_anvil' };

    addPlanned({
      id: southSpec.id,
      blueprint: mustGetBlueprint(southSpec.bpId),
      gridX: 2,
      gridY: 1,
    });
    connect('relay_2', 'bottom', southSpec.id);

    if (goNorth) {
      addPlanned({
        id: shaftSpec.id,
        blueprint: mustGetBlueprint(shaftSpec.bpId),
        gridX: 4,
        gridY: 0,
      });
      connect('relay_3', 'right', shaftSpec.id);
    } else {
      addPlanned({
        id: shaftSpec.id,
        blueprint: mustGetBlueprint(shaftSpec.bpId),
        gridX: 3,
        gridY: -1,
      });
      connect('relay_3', 'top', shaftSpec.id);
    }

    return startRoomId;
  }

  // --------------------------------------------------------------------------
  // ACT II TOPOLOGY — Bio-Acid Refinery (10 Refinery Rooms + CHIMERA-04 Boss)
  // Spine (6): entry bridge -> combat 1 -> jump shaft -> combat 2 -> combat 3 -> shop -> Chimera
  // Branches (4): elite vat, trial crucible, forge bay, cursed vault
  // --------------------------------------------------------------------------
  private planAct2Refinery(
    addPlanned: (room: PlannedRoom) => void,
    connect: (fromId: string, fromSide: DoorSide, toId: string) => void,
    bossRoomId: string,
    rng: () => number,
  ): string {
    const startRoomId = 'refinery_0';
    const goNorth = rng() < 0.5;
    const upperY = goNorth ? -1 : 1;
    const shaftExitSide: DoorSide = goNorth ? 'top' : 'bottom';
    const oppositeSide: DoorSide = goNorth ? 'bottom' : 'top';

    const [c1, c2, c3] = shuffleArray(REFINERY_COMBAT_POOL, rng);

    addPlanned({
      id: startRoomId,
      blueprint: mustGetBlueprint('refinery_entry_bridge'),
      gridX: 0,
      gridY: 0,
    });

    addPlanned({
      id: 'refinery_1',
      blueprint: mustGetBlueprint(c1),
      gridX: 1,
      gridY: 0,
    });
    connect(startRoomId, 'right', 'refinery_1');

    addPlanned({
      id: 'refinery_2',
      blueprint: mustGetBlueprint('refinery_jump_shaft'),
      gridX: 2,
      gridY: 0,
    });
    connect('refinery_1', 'right', 'refinery_2');

    addPlanned({
      id: 'refinery_3',
      blueprint: mustGetBlueprint(c2),
      gridX: 2,
      gridY: upperY,
    });
    connect('refinery_2', shaftExitSide, 'refinery_3');

    addPlanned({
      id: 'refinery_4',
      blueprint: mustGetBlueprint(c3),
      gridX: 3,
      gridY: upperY,
    });
    connect('refinery_3', 'right', 'refinery_4');

    addPlanned({
      id: 'refinery_shop',
      blueprint: mustGetBlueprint('refinery_shop_01'),
      gridX: 4,
      gridY: upperY,
    });
    connect('refinery_4', 'right', 'refinery_shop');

    addPlanned({
      id: bossRoomId,
      blueprint: mustGetBlueprint('boss_arena_chimera'),
      gridX: 5,
      gridY: upperY,
    });
    connect('refinery_shop', 'right', bossRoomId);

    // Branch 1: Refinery Elite Vat perched above pre-Boss Shop
    addPlanned({
      id: 'refinery_elite',
      blueprint: mustGetBlueprint('refinery_elite_vat'),
      gridX: 4,
      gridY: upperY - 1,
    });
    connect('refinery_shop', 'top', 'refinery_elite');

    // Branch 2: Cursed Bio-Relic Vault (with 50% shortcut loop into refinery_3)
    addPlanned({
      id: 'refinery_cursed',
      blueprint: mustGetBlueprint('refinery_cursed_vault'),
      gridX: 1,
      gridY: upperY,
    });
    connect('refinery_1', shaftExitSide, 'refinery_cursed');
    if (rng() < 0.5) {
      connect('refinery_cursed', 'right', 'refinery_3');
    }

    // Branches 3 & 4: Trial Crucible + Weapon Forge Bay (seed-swapped)
    const swapSpecials = rng() < 0.5;
    const earlySpec = swapSpecials
      ? { id: 'refinery_trial', bpId: 'refinery_trial_crucible' }
      : { id: 'refinery_forge', bpId: 'refinery_forge_bay' };
    const shaftSpec = swapSpecials
      ? { id: 'refinery_forge', bpId: 'refinery_forge_bay' }
      : { id: 'refinery_trial', bpId: 'refinery_trial_crucible' };

    addPlanned({
      id: earlySpec.id,
      blueprint: mustGetBlueprint(earlySpec.bpId),
      gridX: 1,
      gridY: -upperY,
    });
    connect('refinery_1', oppositeSide, earlySpec.id);

    if (goNorth) {
      addPlanned({
        id: shaftSpec.id,
        blueprint: mustGetBlueprint(shaftSpec.bpId),
        gridX: 3,
        gridY: 0,
      });
      connect('refinery_2', 'right', shaftSpec.id);
    } else {
      addPlanned({
        id: shaftSpec.id,
        blueprint: mustGetBlueprint(shaftSpec.bpId),
        gridX: 2,
        gridY: -1,
      });
      connect('refinery_2', 'top', shaftSpec.id);
    }

    return startRoomId;
  }

  // --------------------------------------------------------------------------
  // ACT III TOPOLOGY — Skyline Neural Spire (11 Spire Rooms + SERAPH-PRIME Boss)
  // Spine (7): entry skybridge -> c1 -> c2 -> ascension tower -> c3 -> c4 -> shop -> Seraph
  // Branches (4): elite sanctum, trial apex, forge sanctum, cursed vault
  // --------------------------------------------------------------------------
  private planAct3Spire(
    addPlanned: (room: PlannedRoom) => void,
    connect: (fromId: string, fromSide: DoorSide, toId: string) => void,
    bossRoomId: string,
    rng: () => number,
  ): string {
    const startRoomId = 'spire_0';
    const goNorth = rng() < 0.5;
    const upperY = goNorth ? -1 : 1;
    const shaftExitSide: DoorSide = goNorth ? 'top' : 'bottom';
    const oppositeSide: DoorSide = goNorth ? 'bottom' : 'top';

    const [c1, c2, c3, c4] = shuffleArray(SPIRE_COMBAT_POOL, rng);

    addPlanned({
      id: startRoomId,
      blueprint: mustGetBlueprint('spire_entry_skybridge'),
      gridX: 0,
      gridY: 0,
    });

    addPlanned({
      id: 'spire_1',
      blueprint: mustGetBlueprint(c1),
      gridX: 1,
      gridY: 0,
    });
    connect(startRoomId, 'right', 'spire_1');

    addPlanned({
      id: 'spire_2',
      blueprint: mustGetBlueprint(c2),
      gridX: 2,
      gridY: 0,
    });
    connect('spire_1', 'right', 'spire_2');

    addPlanned({
      id: 'spire_3',
      blueprint: mustGetBlueprint('spire_ascension_tower'),
      gridX: 3,
      gridY: 0,
    });
    connect('spire_2', 'right', 'spire_3');

    addPlanned({
      id: 'spire_4',
      blueprint: mustGetBlueprint(c3),
      gridX: 3,
      gridY: upperY,
    });
    connect('spire_3', shaftExitSide, 'spire_4');

    addPlanned({
      id: 'spire_5',
      blueprint: mustGetBlueprint(c4),
      gridX: 4,
      gridY: upperY,
    });
    connect('spire_4', 'right', 'spire_5');

    addPlanned({
      id: 'spire_shop',
      blueprint: mustGetBlueprint('spire_shop_01'),
      gridX: 5,
      gridY: upperY,
    });
    connect('spire_5', 'right', 'spire_shop');

    addPlanned({
      id: bossRoomId,
      blueprint: mustGetBlueprint('boss_arena_seraph'),
      gridX: 6,
      gridY: upperY,
    });
    connect('spire_shop', 'right', bossRoomId);

    // Branch 1: Skyline Elite Sanctum above pre-Boss Shop
    addPlanned({
      id: 'spire_elite',
      blueprint: mustGetBlueprint('spire_elite_sanctum'),
      gridX: 5,
      gridY: upperY - 1,
    });
    connect('spire_shop', 'top', 'spire_elite');

    // Branch 2: Spire Cursed Vault (with 50% shortcut loop into spire_4)
    addPlanned({
      id: 'spire_cursed',
      blueprint: mustGetBlueprint('spire_cursed_vault'),
      gridX: 2,
      gridY: upperY,
    });
    connect('spire_2', shaftExitSide, 'spire_cursed');
    if (rng() < 0.5) {
      connect('spire_cursed', 'right', 'spire_4');
    }

    // Branches 3 & 4: Trial Apex + Forge Sanctum (seed-swapped)
    const swapSpecials = rng() < 0.5;
    const earlySpec = swapSpecials
      ? { id: 'spire_trial', bpId: 'spire_trial_apex' }
      : { id: 'spire_forge', bpId: 'spire_forge_sanctum' };
    const towerSpec = swapSpecials
      ? { id: 'spire_forge', bpId: 'spire_forge_sanctum' }
      : { id: 'spire_trial', bpId: 'spire_trial_apex' };

    addPlanned({
      id: earlySpec.id,
      blueprint: mustGetBlueprint(earlySpec.bpId),
      gridX: 1,
      gridY: -upperY,
    });
    connect('spire_1', oppositeSide, earlySpec.id);

    if (goNorth) {
      addPlanned({
        id: towerSpec.id,
        blueprint: mustGetBlueprint(towerSpec.bpId),
        gridX: 4,
        gridY: 0,
      });
      connect('spire_3', 'right', towerSpec.id);
    } else {
      addPlanned({
        id: towerSpec.id,
        blueprint: mustGetBlueprint(towerSpec.bpId),
        gridX: 3,
        gridY: -1,
      });
      connect('spire_3', 'top', towerSpec.id);
    }

    return startRoomId;
  }

  private buildRoomInstance(
    planned: PlannedRoom,
    links: Array<{ side: DoorSide; targetId: string; targetSide: DoorSide }>,
    depth: number,
    act: ActNumber,
    actBiome: BiomeId,
    startRoomId: string,
    unlockedAbilities: Set<AbilityId>,
    rng: () => number,
  ): RoomInstance {
    const { blueprint } = planned;
    const { cols, rows } = blueprint;
    const width = cols * TILE_SIZE;
    const height = rows * TILE_SIZE;

    const connectedSides = new Set<DoorSide>(links.map((l) => l.side));
    const tiles: TileType[][] = [];
    const crumbleTiles = new Map<string, CrumbleTileState>();
    const enemySpawns: EnemySpawnPoint[] = [];
    const interactables: InteractableEntity[] = [];
    const lockdownTiles: LockdownTileAnchor[] = [];

    const anchors = new Map<DoorSide, DoorAnchor>();
    const recordDoorAnchor = (side: DoorSide, col: number, row: number): void => {
      const existing = anchors.get(side);
      if (!existing) {
        anchors.set(side, {
          side,
          minCol: col,
          maxCol: col,
          minRow: row,
          maxRow: row,
        });
      } else {
        existing.minCol = Math.min(existing.minCol, col);
        existing.maxCol = Math.max(existing.maxCol, col);
        existing.minRow = Math.min(existing.minRow, row);
        existing.maxRow = Math.max(existing.maxRow, row);
      }
    };

    const pushEnemySpawn = (type: EnemyType, c: number, r: number): void => {
      enemySpawns.push({
        type,
        x: (c + 0.5) * TILE_SIZE,
        y: (r + 1) * TILE_SIZE,
        wave: 1,
      });
    };

    let explicitPlayerSpawn: Vec2 | null = null;
    let hasCrackedOrLaser = false;
    let interactableIdx = 0;
    const staticChests: Array<{ item: InteractableEntity; col: number; row: number }> = [];

    for (let r = 0; r < rows; r++) {
      const rowTiles: TileType[] = [];
      const rowStr = blueprint.grid[r];

      for (let c = 0; c < cols; c++) {
        const ch = rowStr[c];
        let tile = TileType.Empty;

        switch (ch) {
          case '#':
            tile = TileType.Solid;
            break;
          case '=':
            tile = TileType.OneWay;
            break;
          case '|':
            tile = TileType.LaserGate;
            hasCrackedOrLaser = true;
            break;
          case '%':
            tile = TileType.CrackedWall;
            hasCrackedOrLaser = true;
            break;
          case '^':
            tile = TileType.HazardSpike;
            break;
          case '!':
            tile = TileType.JumpPad;
            break;
          case '~':
            tile = TileType.CrumbleFloor;
            crumbleTiles.set(`${c},${r}`, {
              col: c,
              row: r,
              state: 'intact',
              timer: 0,
            });
            break;

          // Door opening markers: open (Empty) if connected, sealed (Solid) if unused!
          // Connected opening tiles are registered in lockdownTiles for physical combat lockdown.
          case '<':
          case '>':
          case 'U':
          case 'D': {
            const side = (Object.keys(SIDE_CHAR) as DoorSide[]).find(
              (s) => SIDE_CHAR[s] === ch,
            )!;
            recordDoorAnchor(side, c, r);
            if (connectedSides.has(side)) {
              tile = TileType.Empty;
              lockdownTiles.push({
                col: c,
                row: r,
                side,
                originalTile: tile,
              });
            } else {
              tile = TileType.Solid;
            }
            break;
          }

          // Player spawn marker
          case 'S': {
            explicitPlayerSpawn = {
              x: Math.round((c + 0.5) * TILE_SIZE - PHYSICS.PLAYER_WIDTH / 2),
              y: (r + 1) * TILE_SIZE - PHYSICS.PLAYER_HEIGHT,
            };
            tile = TileType.Empty;
            break;
          }

          // Enemy & Boss spawn markers (world pixel center-bottom of spawn tile, Wave 1)
          case '1':
            pushEnemySpawn('scrap_stalker', c, r);
            break;
          case '2':
            pushEnemySpawn('sniper_drone', c, r);
            break;
          case '3':
            pushEnemySpawn('riot_enforcer', c, r);
            break;
          case '4':
            pushEnemySpawn('acid_bomber', c, r);
            break;
          case '5':
            pushEnemySpawn('voltaic_roller', c, r);
            break;
          case '6':
            pushEnemySpawn('phase_assassin', c, r);
            break;
          case '7':
            pushEnemySpawn('aegis_pylon', c, r);
            break;
          case '8':
            pushEnemySpawn('spore_kamikaze', c, r);
            break;
          case '9':
            pushEnemySpawn('flame_purifier', c, r);
            break;
          case 't':
            pushEnemySpawn('rail_turret', c, r);
            break;
          case 'r':
            pushEnemySpawn('cyber_ronin', c, r);
            break;
          case 'g':
            pushEnemySpawn('gravity_weaver', c, r);
            break;
          case 'm':
            pushEnemySpawn('necrotech_medibot', c, r);
            break;
          case 'B':
            pushEnemySpawn('boss_v09', c, r);
            break;
          case 'M':
            pushEnemySpawn('boss_chimera', c, r);
            break;
          case 'Z':
            pushEnemySpawn('boss_seraph', c, r);
            break;

          // Interactable markers
          case 'H': {
            const healPod = this.createInteractable(
              `${planned.id}_heal_${interactableIdx++}`,
              'heal_pod',
              c,
              r,
              26,
              38,
              '纳米修复舱',
            );
            healPod.healAmount = 45;
            interactables.push(healPod);
            break;
          }
          case 'T':
            interactables.push(
              this.createInteractable(
                `${planned.id}_terminal_${interactableIdx++}`,
                'terminal',
                c,
                r,
                32,
                40,
                '休眠舱升级终端',
              ),
            );
            break;
          case 'O':
            interactables.push(
              this.createInteractable(
                `${planned.id}_portal_${interactableIdx++}`,
                'portal',
                c,
                r,
                36,
                52,
                '废土中继传送门',
              ),
            );
            break;
          case 'C': {
            const chest = this.createInteractable(
              `${planned.id}_chest_${interactableIdx++}`,
              'chest',
              c,
              r,
              28,
              22,
              CHEST_TIER_DEFS.standard.name,
            );
            chest.chestTier = 'standard';
            interactables.push(chest);
            staticChests.push({ item: chest, col: c, row: r });
            break;
          }
          case 'X': {
            const cursedChest = this.createInteractable(
              `${planned.id}_cursed_${interactableIdx++}`,
              'cursed_chest',
              c,
              r,
              30,
              24,
              '诅咒遗物箱',
            );
            cursedChest.highTier = true;
            interactables.push(cursedChest);
            break;
          }
          case 'K': {
            const obelisk = this.createInteractable(
              `${planned.id}_trial_${interactableIdx++}`,
              'trial_obelisk',
              c,
              r,
              28,
              48,
              '血战试炼方尖碑',
            );
            obelisk.trialActive = false;
            obelisk.trialCompleted = false;
            interactables.push(obelisk);
            break;
          }
          case 'F':
            interactables.push(
              this.createInteractable(
                `${planned.id}_forge_${interactableIdx++}`,
                'weapon_anvil',
                c,
                r,
                34,
                30,
                '武器重铸铁砧',
              ),
            );
            break;
          case 'P':
            interactables.push(
              this.createInteractable(
                `${planned.id}_shop_${interactableIdx++}`,
                'shop_item',
                c,
                r,
                26,
                32,
                '数据终端',
              ),
            );
            break;
          case 'A': {
            const abilityId: AbilityId =
              planned.abilityAltarId ??
              (blueprint.gateTag === 'phase_dash' ? 'phase_dash' : 'thruster_jump');

            const isAlreadyUnlocked = unlockedAbilities.has(abilityId);
            const label = isAlreadyUnlocked
              ? abilityId === 'thruster_jump'
                ? '高阶芯片祭坛 · 生命强化'
                : '高阶芯片祭坛 · 暴击超频'
              : abilityId === 'thruster_jump'
                ? '推进器符文祭坛'
                : '相位符文祭坛';

            const altar = this.createInteractable(
              `${planned.id}_altar_${abilityId}_${interactableIdx++}`,
              'altar',
              c,
              r,
              32,
              40,
              label,
            );
            altar.abilityId = abilityId;
            interactables.push(altar);
            break;
          }

          default:
            tile = TileType.Empty;
            break;
        }

        rowTiles.push(tile);
      }
      tiles.push(rowTiles);
    }

    // Build exact DoorConnection trigger rects & safe floor-aligned entryPoints
    const doors: DoorConnection[] = links.map((link) => {
      const anchor = anchors.get(link.side);
      if (!anchor) {
        throw new Error(
          `Room ${planned.id} (${blueprint.id}) missing anchor tiles for side '${link.side}'`,
        );
      }
      return this.buildDoorConnection(
        anchor,
        link.targetId,
        link.targetSide,
        tiles,
        cols,
        rows,
      );
    });

    const playerSpawn =
      explicitPlayerSpawn ??
      (doors.length > 0
        ? { ...doors[0].entryPoint }
        : this.findSafeFallbackSpawn(tiles, cols, rows));

    // v6.0 Assign sensible ChestTier & tier-matched labels to all remaining static 'C' chests
    for (const entry of staticChests) {
      const behindCracked = this.isCellBehindCrackedWall(
        tiles,
        cols,
        rows,
        entry.col,
        entry.row,
        playerSpawn,
      );
      let tier: ChestTier;
      if (blueprint.type === 'secret' || behindCracked) {
        tier = 'golden';
      } else if (blueprint.type === 'relic') {
        tier = act >= 2 || depth >= 4 ? 'golden' : 'standard';
      } else {
        tier = act >= 2 ? 'golden' : 'standard';
      }
      entry.item.chestTier = tier;
      entry.item.label = CHEST_TIER_DEFS[tier].name;
      entry.item.highTier = tier === 'golden';
    }

    const hasTreasure = interactables.some(
      (item) =>
        item.type === 'chest' ||
        item.type === 'cursed_chest' ||
        item.type === 'altar',
    );
    const hasSecret = blueprint.type === 'secret' || hasCrackedOrLaser;
    const isHub = blueprint.type === 'hub';
    const isBossRoom = blueprint.type === 'boss';
    const isEliteRoom = blueprint.type === 'elite';
    const isTrialRoom =
      blueprint.type === 'trial' ||
      interactables.some((item) => item.type === 'trial_obelisk');
    const roomBiome: BiomeId = isHub ? 'wasteland' : (blueprint.biome ?? actBiome);

    // v5.0 Trial Obelisk 3-wave ambush spawns:
    // Trial rooms start cleared (enemySpawns = []) so they do NOT auto-lock on entry;
    // combat lockdown & waves start when the player activates the Trial Obelisk in Game.ts.
    let trialSpawns: EnemySpawnPoint[] | undefined;
    let totalWaves = 1;

    if (isTrialRoom) {
      enemySpawns.length = 0;
      trialSpawns = this.generateTrialWaveSpawns(
        tiles,
        cols,
        rows,
        playerSpawn,
        roomBiome,
        rng,
      );
      totalWaves = 3;
    } else {
      // Multi-wave & Elite Affix setup:
      //  - Entry room (startRoomId / depth 0) stays 1 wave so entry feels welcoming.
      //  - Mid/deep combat rooms (depth >= 2) and dedicated elite rooms run 2 waves
      //    with validated biome-appropriate interior spawns and elite champions.
      const shouldConfigureMultiWave =
        enemySpawns.length > 0 &&
        planned.id !== startRoomId &&
        (isEliteRoom || (blueprint.type === 'combat' && depth >= 2));

      if (shouldConfigureMultiWave) {
        let wave1Affix: EliteAffix | undefined;
        if (isEliteRoom) {
          wave1Affix = pickRandom(ELITE_AFFIX_POOL, rng);
          const championIdx = this.pickEliteChampionIndex(enemySpawns);
          if (championIdx >= 0) {
            enemySpawns[championIdx].eliteAffix = wave1Affix;
          }
        }

        const wave2Spawns = this.generateWave2Spawns(
          tiles,
          cols,
          rows,
          playerSpawn,
          depth,
          roomBiome,
          isEliteRoom,
          wave1Affix,
          rng,
        );
        if (wave2Spawns.length > 0) {
          enemySpawns.push(...wave2Spawns);
          totalWaves = 2;
        }
      }
    }

    const instance: RoomInstance = {
      id: planned.id,
      blueprintId: blueprint.id,
      name: blueprint.name,
      subtitle: blueprint.subtitle,
      type: blueprint.type,
      biome: roomBiome,
      act,
      gridX: planned.gridX,
      gridY: planned.gridY,
      cols,
      rows,
      width,
      height,
      tiles,
      brokenTiles: new Set<string>(),
      crumbleTiles,
      doors,
      playerSpawn,
      enemySpawns,
      interactables,
      visited: isHub,
      cleared: isTrialRoom ? true : enemySpawns.length === 0,
      hasTreasure,
      hasSecret,
      isBossRoom,
      isHub,
      depth,
      lockdownTiles,
      lockdownActive: false,
      totalWaves,
      isEliteRoom,
    };

    if (trialSpawns) {
      instance.trialSpawns = trialSpawns;
    }

    return instance;
  }

  private pickEliteChampionIndex(spawns: readonly EnemySpawnPoint[]): number {
    const preferredOrder: readonly EnemyType[] = [
      'cyber_ronin',
      'flame_purifier',
      'riot_enforcer',
      'voltaic_roller',
      'phase_assassin',
      'gravity_weaver',
      'acid_bomber',
      'rail_turret',
      'spore_kamikaze',
      'scrap_stalker',
    ];
    for (const kind of preferredOrder) {
      const idx = spawns.findIndex((s) => s.type === kind);
      if (idx >= 0) return idx;
    }
    return spawns.length > 0 ? 0 : -1;
  }

  /**
   * Flood-fills open passable interior from `playerSpawn` and returns validated
   * ground and air spawn cells strictly outside sealed `%`/`|` alcoves and hazards.
   */
  private collectReachableSpawnCells(
    tiles: TileType[][],
    cols: number,
    rows: number,
    playerSpawn: Vec2,
  ): SpawnCellBuckets {
    const startCol = Math.max(
      1,
      Math.min(
        cols - 2,
        Math.floor((playerSpawn.x + PHYSICS.PLAYER_WIDTH * 0.5) / TILE_SIZE),
      ),
    );
    const startRow = Math.max(
      1,
      Math.min(
        rows - 2,
        Math.floor((playerSpawn.y + PHYSICS.PLAYER_HEIGHT * 0.5) / TILE_SIZE),
      ),
    );

    const isPassable = (c: number, r: number): boolean => {
      if (c <= 0 || c >= cols - 1 || r <= 0 || r >= rows - 1) return false;
      const t = tiles[r][c];
      return (
        t === TileType.Empty ||
        t === TileType.OneWay ||
        t === TileType.JumpPad ||
        t === TileType.CrumbleFloor
      );
    };

    const reachable = new Set<string>();
    const q: Array<[number, number]> = [];
    const enqueue = (c: number, r: number): void => {
      if (!isPassable(c, r)) return;
      const key = `${c},${r}`;
      if (reachable.has(key)) return;
      reachable.add(key);
      q.push([c, r]);
    };

    enqueue(startCol, startRow);
    if (q.length === 0) {
      for (let r = 2; r < rows - 1 && q.length === 0; r++) {
        for (let c = 2; c < cols - 2 && q.length === 0; c++) {
          if (tiles[r][c] === TileType.Empty) enqueue(c, r);
        }
      }
    }

    let head = 0;
    while (head < q.length) {
      const [c, r] = q[head++];
      enqueue(c + 1, r);
      enqueue(c - 1, r);
      enqueue(c, r + 1);
      enqueue(c, r - 1);
    }

    const groundCells: Array<{ c: number; r: number }> = [];
    const airCells: Array<{ c: number; r: number }> = [];

    for (let r = 2; r <= rows - 2; r++) {
      for (let c = 3; c <= cols - 4; c++) {
        if (!reachable.has(`${c},${r}`)) continue;
        if (tiles[r][c] !== TileType.Empty) continue;

        const below = tiles[r + 1]?.[c];
        const above = tiles[r - 1]?.[c];
        const left = tiles[r]?.[c - 1];
        const right = tiles[r]?.[c + 1];

        if (
          r >= 3 &&
          (below === TileType.Solid || below === TileType.OneWay) &&
          (above === TileType.Empty || above === TileType.OneWay)
        ) {
          groundCells.push({ c, r });
        }

        if (
          r <= Math.max(3, rows - 4) &&
          below !== TileType.HazardSpike &&
          below !== TileType.JumpPad &&
          above !== TileType.Solid &&
          left !== TileType.Solid &&
          right !== TileType.Solid
        ) {
          airCells.push({ c, r });
        }
      }
    }

    return { groundCells, airCells };
  }

  /**
   * Selects well-separated cells for a single combat wave.
   */
  private placeWaveRoster(
    roster: ReadonlyArray<{ type: EnemyType; air: boolean; affix?: EliteAffix }>,
    wave: number,
    buckets: SpawnCellBuckets,
    rng: () => number,
  ): EnemySpawnPoint[] {
    const { groundCells, airCells } = buckets;
    if (groundCells.length === 0 && airCells.length === 0) return [];

    const chosen: Array<{ c: number; r: number }> = [];
    const pickCell = (
      candidates: Array<{ c: number; r: number }>,
    ): { c: number; r: number } | null => {
      if (candidates.length === 0) return null;
      const far = candidates.filter((cand) =>
        chosen.every((u) => Math.abs(u.c - cand.c) + Math.abs(u.r - cand.r) >= 4),
      );
      const pool =
        far.length > 0
          ? far
          : candidates.filter((cand) =>
              chosen.every((u) => u.c !== cand.c || u.r !== cand.r),
            );
      const finalPool = pool.length > 0 ? pool : candidates;
      const picked = pickRandom(finalPool, rng);
      chosen.push(picked);
      return picked;
    };

    const result: EnemySpawnPoint[] = [];
    for (const member of roster) {
      const cell = member.air
        ? (pickCell(airCells) ?? pickCell(groundCells))
        : (pickCell(groundCells) ?? pickCell(airCells));
      if (!cell) continue;
      const spawn: EnemySpawnPoint = {
        type: member.type,
        x: (cell.c + 0.5) * TILE_SIZE,
        y: (cell.r + 1) * TILE_SIZE,
        wave,
      };
      if (member.affix) {
        spawn.eliteAffix = member.affix;
      }
      result.push(spawn);
    }
    return result;
  }

  /**
   * Computes interior ground and air Wave 2 spawns tailored to the current Biome.
   */
  private generateWave2Spawns(
    tiles: TileType[][],
    cols: number,
    rows: number,
    playerSpawn: Vec2,
    depth: number,
    biome: BiomeId,
    isEliteRoom: boolean,
    wave1Affix: EliteAffix | undefined,
    rng: () => number,
  ): EnemySpawnPoint[] {
    const buckets = this.collectReachableSpawnCells(tiles, cols, rows, playerSpawn);
    if (buckets.groundCells.length === 0 && buckets.airCells.length === 0) {
      return [];
    }

    const pool = BIOME_WAVE_POOLS[biome];
    const affixPool = wave1Affix
      ? ELITE_AFFIX_POOL.filter((a) => a !== wave1Affix)
      : ELITE_AFFIX_POOL;
    const wave2Affix = pickRandom(affixPool, rng);

    const roster: Array<{ type: EnemyType; air: boolean; affix?: EliteAffix }> = [];
    if (isEliteRoom) {
      const eliteLeader = pickRandom(pool.leaders, rng);
      const supportOptions = pool.groundSupport.filter((t) => t !== eliteLeader);
      const supportGround = pickRandom(
        supportOptions.length > 0 ? supportOptions : pool.groundSupport,
        rng,
      );
      const airSupport = pickRandom(pool.airSupport, rng);
      roster.push(
        { type: eliteLeader, air: false, affix: wave2Affix },
        { type: supportGround, air: false },
        { type: airSupport, air: true },
      );
    } else if (depth >= 4) {
      const leader = pickRandom(pool.leaders, rng);
      const secondary = pickRandom(pool.groundSupport, rng);
      const airUnit = pickRandom(pool.airSupport, rng);
      roster.push(
        { type: leader, air: false, affix: wave2Affix },
        { type: secondary, air: false },
        { type: airUnit, air: true },
      );
    } else {
      const groundUnit = pickRandom(pool.groundSupport, rng);
      const airUnit = pickRandom(pool.airSupport, rng);
      roster.push(
        { type: groundUnit, air: false, affix: depth >= 3 ? wave2Affix : undefined },
        { type: airUnit, air: true },
      );
    }

    return this.placeWaveRoster(roster, 2, buckets, rng);
  }

  /**
   * Generates 3 dense biome-appropriate combat waves (3-4 enemies per wave,
   * with elite champions in Waves 2 & 3) for a Trial Obelisk room.
   */
  private generateTrialWaveSpawns(
    tiles: TileType[][],
    cols: number,
    rows: number,
    playerSpawn: Vec2,
    biome: BiomeId,
    rng: () => number,
  ): EnemySpawnPoint[] {
    const buckets = this.collectReachableSpawnCells(tiles, cols, rows, playerSpawn);
    if (buckets.groundCells.length === 0 && buckets.airCells.length === 0) {
      return [];
    }

    const pool = BIOME_WAVE_POOLS[biome];
    const shuffledAffixes = shuffleArray(ELITE_AFFIX_POOL, rng);

    // Wave 1: 3-4 aggressive vanguard enemies
    const w1Roster: Array<{ type: EnemyType; air: boolean; affix?: EliteAffix }> = [
      { type: pickRandom(pool.groundSupport, rng), air: false },
      { type: pickRandom(pool.leaders, rng), air: false },
      { type: pickRandom(pool.airSupport, rng), air: true },
    ];
    if (biome !== 'wasteland') {
      w1Roster.push({ type: pickRandom(pool.groundSupport, rng), air: false });
    }

    // Wave 2: 4 enemies led by an affixed elite champion
    const w2Leader = pickRandom(pool.leaders, rng);
    const w2Roster: Array<{ type: EnemyType; air: boolean; affix?: EliteAffix }> = [
      { type: w2Leader, air: false, affix: shuffledAffixes[0] },
      { type: pickRandom(pool.groundSupport, rng), air: false },
      { type: pickRandom(pool.groundSupport, rng), air: false },
      { type: pickRandom(pool.airSupport, rng), air: true },
    ];

    // Wave 3: 4 climax enemies with TWO distinct elite champions
    const w3LeaderA = pickRandom(pool.leaders, rng);
    const w3LeaderBOptions = pool.leaders.filter((t) => t !== w3LeaderA);
    const w3LeaderB = pickRandom(
      w3LeaderBOptions.length > 0 ? w3LeaderBOptions : pool.leaders,
      rng,
    );
    const w3Roster: Array<{ type: EnemyType; air: boolean; affix?: EliteAffix }> = [
      { type: w3LeaderA, air: false, affix: shuffledAffixes[1] },
      { type: w3LeaderB, air: false, affix: shuffledAffixes[2] },
      { type: pickRandom(pool.groundSupport, rng), air: false },
      { type: pickRandom(pool.airSupport, rng), air: true },
    ];

    return [
      ...this.placeWaveRoster(w1Roster, 1, buckets, rng),
      ...this.placeWaveRoster(w2Roster, 2, buckets, rng),
      ...this.placeWaveRoster(w3Roster, 3, buckets, rng),
    ];
  }

  private isCellBehindCrackedWall(
    tiles: TileType[][],
    cols: number,
    rows: number,
    cellCol: number,
    cellRow: number,
    playerSpawn: Vec2,
  ): boolean {
    const spawnCol = Math.max(
      1,
      Math.min(cols - 2, Math.floor((playerSpawn.x + PHYSICS.PLAYER_WIDTH * 0.5) / TILE_SIZE)),
    );
    const spawnRow = Math.max(
      1,
      Math.min(rows - 2, Math.floor((playerSpawn.y + PHYSICS.PLAYER_HEIGHT * 0.5) / TILE_SIZE)),
    );

    const visited = new Set<string>();
    const q: Array<[number, number]> = [[cellCol, cellRow]];
    visited.add(`${cellCol},${cellRow}`);

    let touchesCrackedWall = false;
    let reachedSpawn = false;
    let head = 0;

    while (head < q.length) {
      const [c, r] = q[head++];
      if (Math.abs(c - spawnCol) <= 1 && Math.abs(r - spawnRow) <= 1) {
        reachedSpawn = true;
      }
      const neighbors: ReadonlyArray<[number, number]> = [
        [c + 1, r],
        [c - 1, r],
        [c, r + 1],
        [c, r - 1],
      ];
      for (const [nc, nr] of neighbors) {
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const t = tiles[nr]?.[nc];
        if (t === TileType.CrackedWall) {
          touchesCrackedWall = true;
          continue;
        }
        if (
          t === TileType.Solid ||
          t === TileType.LaserGate ||
          t === TileType.LockedDoor
        ) {
          continue;
        }
        const key = `${nc},${nr}`;
        if (!visited.has(key)) {
          visited.add(key);
          q.push([nc, nr]);
        }
      }
    }

    return touchesCrackedWall && !reachedSpawn;
  }

  private createInteractable(
    id: string,
    type: InteractableEntity['type'],
    col: number,
    row: number,
    w: number,
    h: number,
    label: string,
  ): InteractableEntity {
    return {
      id,
      type,
      x: Math.round((col + 0.5) * TILE_SIZE - w / 2),
      y: (row + 1) * TILE_SIZE - h,
      w,
      h,
      used: false,
      label,
      promptKey: 'E',
    };
  }

  private buildDoorConnection(
    anchor: DoorAnchor,
    targetRoomId: string,
    targetSide: DoorSide,
    tiles: TileType[][],
    cols: number,
    rows: number,
  ): DoorConnection {
    const roomW = cols * TILE_SIZE;
    const roomH = rows * TILE_SIZE;
    const triggerDepth = 18;
    const safeInset = 44;

    if (anchor.side === 'left') {
      const spanRows = anchor.maxRow - anchor.minRow + 1;
      const floorY = (anchor.maxRow + 1) * TILE_SIZE;
      return {
        side: 'left',
        targetRoomId,
        targetSide,
        rect: {
          x: 0,
          y: anchor.minRow * TILE_SIZE,
          w: triggerDepth,
          h: spanRows * TILE_SIZE,
        },
        entryPoint: {
          x: safeInset,
          y: floorY - PHYSICS.PLAYER_HEIGHT,
        },
        locked: false,
      };
    }

    if (anchor.side === 'right') {
      const spanRows = anchor.maxRow - anchor.minRow + 1;
      const floorY = (anchor.maxRow + 1) * TILE_SIZE;
      return {
        side: 'right',
        targetRoomId,
        targetSide,
        rect: {
          x: roomW - triggerDepth,
          y: anchor.minRow * TILE_SIZE,
          w: triggerDepth,
          h: spanRows * TILE_SIZE,
        },
        entryPoint: {
          x: roomW - safeInset - PHYSICS.PLAYER_WIDTH,
          y: floorY - PHYSICS.PLAYER_HEIGHT,
        },
        locked: false,
      };
    }

    if (anchor.side === 'top') {
      const spanCols = anchor.maxCol - anchor.minCol + 1;
      const centerCol = Math.floor((anchor.minCol + anchor.maxCol) / 2);
      const centerX = Math.round(
        ((anchor.minCol + anchor.maxCol + 1) * TILE_SIZE) / 2 -
          PHYSICS.PLAYER_WIDTH / 2,
      );

      // Snap onto the landing '=' platform below 'U' (typically row 2) while guaranteeing
      // entryY stays strictly below the row-0 border lockdownTiles (>= TILE_SIZE + 4).
      let entryY = Math.max(safeInset, TILE_SIZE + 12);
      for (let r = 2; r < Math.min(rows, 5); r++) {
        const t = tiles[r][centerCol];
        if (
          t === TileType.OneWay ||
          t === TileType.Solid ||
          t === TileType.CrumbleFloor
        ) {
          const snappedY = r * TILE_SIZE - PHYSICS.PLAYER_HEIGHT;
          if (snappedY >= TILE_SIZE + 4) {
            entryY = snappedY;
          }
          break;
        }
      }

      return {
        side: 'top',
        targetRoomId,
        targetSide,
        rect: {
          x: anchor.minCol * TILE_SIZE + 4,
          y: 0,
          w: spanCols * TILE_SIZE - 8,
          h: 16,
        },
        entryPoint: {
          x: centerX,
          y: entryY,
        },
        locked: false,
      };
    }

    // Bottom door ('D'): place entryPoint safely on adjacent solid floor next to the hatch
    // so arriving from below stands cleanly above the bottom border row & never overlaps lockdownTiles!
    const spanCols = anchor.maxCol - anchor.minCol + 1;
    const floorRow = rows - 1;
    const candidateCols = [
      anchor.minCol - 1,
      anchor.maxCol + 1,
      anchor.minCol - 2,
      anchor.maxCol + 2,
      anchor.minCol - 3,
      anchor.maxCol + 3,
    ];

    let safeCol = Math.floor((anchor.minCol + anchor.maxCol) / 2);
    for (const c of candidateCols) {
      if (
        c >= 1 &&
        c <= cols - 2 &&
        tiles[floorRow][c] === TileType.Solid &&
        tiles[floorRow - 1][c] === TileType.Empty &&
        (tiles[floorRow - 2]?.[c] === TileType.Empty ||
          tiles[floorRow - 2]?.[c] === TileType.OneWay ||
          tiles[floorRow - 2]?.[c] === TileType.CrumbleFloor)
      ) {
        safeCol = c;
        break;
      }
    }

    return {
      side: 'bottom',
      targetRoomId,
      targetSide,
      rect: {
        x: anchor.minCol * TILE_SIZE + 4,
        y: roomH - triggerDepth,
        w: spanCols * TILE_SIZE - 8,
        h: triggerDepth,
      },
      entryPoint: {
        x: Math.round((safeCol + 0.5) * TILE_SIZE - PHYSICS.PLAYER_WIDTH / 2),
        y: floorRow * TILE_SIZE - PHYSICS.PLAYER_HEIGHT,
      },
      locked: false,
    };
  }

  private findSafeFallbackSpawn(
    tiles: TileType[][],
    cols: number,
    rows: number,
  ): Vec2 {
    for (let r = rows - 1; r >= 2; r--) {
      for (let c = 2; c < cols - 2; c++) {
        if (
          tiles[r][c] === TileType.Solid &&
          tiles[r - 1][c] === TileType.Empty &&
          tiles[r - 2][c] === TileType.Empty
        ) {
          return {
            x: Math.round((c + 0.5) * TILE_SIZE - PHYSICS.PLAYER_WIDTH / 2),
            y: r * TILE_SIZE - PHYSICS.PLAYER_HEIGHT,
          };
        }
      }
    }
    return {
      x: TILE_SIZE * 2,
      y: Math.max(TILE_SIZE, (rows - 2) * TILE_SIZE - PHYSICS.PLAYER_HEIGHT),
    };
  }
}
