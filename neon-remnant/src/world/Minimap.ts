import { BIOME_DEFS, LOGICAL_WIDTH, PALETTE } from '../core/Config';
import type { BiomeId, RoomInstance, WorldGraph } from '../types/game';

// ============================================================================
// NEON REMNANT v9.0 — High-Clarity Cyber-Neon Fog-of-War Minimap
// - Expanded 158×100 layout with crisp 14×10 nodes & 18×13 oversized Boss node.
// - Instant 0.1s current-room lock: high-contrast glowing fill + animated 4-corner
//   target reticle `[ ]` + always-visible room icon (never obscured!).
// - Unmistakable Boss Room: dual-border crimson-gold frame + pixel horned skull +
//   map-wide Boss threat beacon (topological or edge-clamped radar) + zero-GC
//   marker handoff for native-DPR `BOSS` micro-tag in HighDpiOverlay.
// ============================================================================

interface RoomStyle {
  fill: string;
  stroke: string;
  pip?: string;
}

interface BiomeMinimapTheme {
  accent: string;
  headerBg: string;
  border: string;
  separator: string;
  haloRgb: string;
  headerLabel: string;
}

export interface MinimapBossMarker {
  visible: boolean;
  discovered: boolean;
  cleared: boolean;
  clampedEdge: boolean;
  x: number;
  y: number;
  nodeH: number;
  bodyTop: number;
  bodyBottom: number;
}

const SECRET_PURPLE = '#C84BFF';
const SECRET_FILL = '#2B143D';
const HUB_CYAN = '#6CF7FF';
const ELITE_CRIMSON = '#FF385C';
const LOCKDOWN_CRIMSON = '#FF2942';
const TRIAL_ORANGE = '#FF5A2A';
const TRIAL_GLOW = '#FF9C4D';
const TRIAL_DONE_STROKE = '#B85A3A';
const FORGE_GOLD = '#FFB703';
const FORGE_BRIGHT = '#FFE066';
const FORGE_FILL = '#3A230B';
const BOSS_CRIMSON = '#FF2A85';
const BOSS_GOLD_RED = '#FF8A5B';

const BIOME_THEMES: Record<BiomeId, BiomeMinimapTheme> = {
  wasteland: {
    accent: BIOME_DEFS.wasteland.accentColor,
    headerBg: 'rgba(18, 28, 44, 0.94)',
    border: '#3C5678',
    separator: '#283A54',
    haloRgb: '0, 240, 255',
    headerLabel: 'ACT I MAP',
  },
  refinery: {
    accent: BIOME_DEFS.refinery.accentColor,
    headerBg: 'rgba(26, 20, 42, 0.94)',
    border: '#5A783C',
    separator: '#3B2C59',
    haloRgb: '184, 255, 0',
    headerLabel: 'ACT II MAP',
  },
  spire: {
    accent: BIOME_DEFS.spire.accentColor,
    headerBg: 'rgba(32, 42, 64, 0.94)',
    border: '#9C8A52',
    separator: '#586887',
    haloRgb: '255, 216, 89',
    headerLabel: 'ACT III MAP',
  },
};

// Module-scoped reusable Boss marker for zero-GC handoff to HighDpiOverlay
const sharedBossMarker: MinimapBossMarker = {
  visible: false,
  discovered: false,
  cleared: false,
  clampedEdge: false,
  x: 0,
  y: 0,
  nodeH: 13,
  bodyTop: 21,
  bodyBottom: 94,
};

export function getLastMinimapBossMarker(): Readonly<MinimapBossMarker> {
  return sharedBossMarker;
}

export class Minimap {
  public static readonly PANEL_W = 158;
  public static readonly PANEL_H = 100;
  public static readonly MARGIN = 8;
  public static readonly HEADER_H = 13;
  public static readonly FOOTER_H = 12;

  private static readonly CELL_X = 19;
  private static readonly CELL_Y = 14;
  private static readonly NODE_W = 14;
  private static readonly NODE_H = 10;
  private static readonly BOSS_W = 18;
  private static readonly BOSS_H = 13;

  // Reusable per-instance sets/arrays to guarantee zero per-frame GC allocations
  private readonly visitedIds = new Set<string>();
  private readonly adjacentIds = new Set<string>();
  private readonly visibleRooms: RoomInstance[] = [];
  private readonly drawnLinks = new Set<string>();

  public render(
    ctx: CanvasRenderingContext2D,
    world: WorldGraph,
    currentRoomId: string,
    time: number,
    suppressHeaderText = false,
  ): void {
    const currentRoom = world.rooms.get(currentRoomId);
    if (!currentRoom) {
      sharedBossMarker.visible = false;
      return;
    }

    const activeBiome: BiomeId = currentRoom.biome ?? world.biome ?? 'wasteland';
    const theme = BIOME_THEMES[activeBiome];

    const panelX = LOGICAL_WIDTH - Minimap.PANEL_W - Minimap.MARGIN;
    const panelY = Minimap.MARGIN;
    const panelW = Minimap.PANEL_W;
    const panelH = Minimap.PANEL_H;

    // 1. Partition rooms into visited vs. adjacent unvisited (fog of war)
    this.visitedIds.clear();
    this.adjacentIds.clear();
    this.visibleRooms.length = 0;

    let bossRoom: RoomInstance | null = null;
    for (const room of world.rooms.values()) {
      if (room.type === 'boss' || room.isBossRoom) {
        bossRoom = room;
      }
      if (room.visited || room.id === currentRoomId) {
        this.visitedIds.add(room.id);
      }
    }

    for (const id of this.visitedIds) {
      const room = world.rooms.get(id);
      if (!room) continue;
      for (const door of room.doors) {
        if (!this.visitedIds.has(door.targetRoomId)) {
          this.adjacentIds.add(door.targetRoomId);
        }
      }
    }

    if (
      world.hubRoomId &&
      this.visitedIds.has(world.hubRoomId) &&
      !this.visitedIds.has(world.startRoomId)
    ) {
      this.adjacentIds.add(world.startRoomId);
    }

    for (const room of world.rooms.values()) {
      if (this.visitedIds.has(room.id) || this.adjacentIds.has(room.id)) {
        this.visibleRooms.push(room);
      }
    }

    const bodyX = panelX + 2;
    const bodyY = panelY + Minimap.HEADER_H;
    const bodyW = panelW - 4;
    const bodyH = panelH - Minimap.HEADER_H - Minimap.FOOTER_H - 1;

    // Compute camera centering inside minimap body while keeping currentRoom in view
    let minGX = currentRoom.gridX;
    let maxGX = currentRoom.gridX;
    let minGY = currentRoom.gridY;
    let maxGY = currentRoom.gridY;
    for (let i = 0; i < this.visibleRooms.length; i++) {
      const r = this.visibleRooms[i];
      if (r.gridX < minGX) minGX = r.gridX;
      if (r.gridX > maxGX) maxGX = r.gridX;
      if (r.gridY < minGY) minGY = r.gridY;
      if (r.gridY > maxGY) maxGY = r.gridY;
    }

    const spanW = (maxGX - minGX) * Minimap.CELL_X + Minimap.BOSS_W;
    const spanH = (maxGY - minGY) * Minimap.CELL_Y + Minimap.BOSS_H;
    const focusGX = spanW <= bodyW - 14 ? (minGX + maxGX) * 0.5 : currentRoom.gridX;
    const focusGY = spanH <= bodyH - 14 ? (minGY + maxGY) * 0.5 : currentRoom.gridY;

    const originX = Math.round(bodyX + bodyW * 0.5 - focusGX * Minimap.CELL_X);
    const originY = Math.round(bodyY + bodyH * 0.5 - focusGY * Minimap.CELL_Y);

    ctx.save();

    // 2. Cyber panel backdrop, header band & bottom current-room status strip
    ctx.fillStyle = 'rgba(10, 14, 23, 0.88)';
    ctx.fillRect(panelX, panelY, panelW, panelH);

    ctx.fillStyle = theme.headerBg;
    ctx.fillRect(panelX + 1, panelY + 1, panelW - 2, Minimap.HEADER_H - 1);

    // Bottom footer backdrop for native-DPR Current Room status bar
    const footerY = panelY + panelH - Minimap.FOOTER_H;
    ctx.fillStyle = 'rgba(14, 21, 34, 0.96)';
    ctx.fillRect(panelX + 1, footerY, panelW - 2, Minimap.FOOTER_H - 1);
    ctx.fillStyle = theme.separator;
    ctx.fillRect(panelX + 1, footerY, panelW - 2, 1);

    // Top accent hairline & frame
    ctx.fillStyle = `rgba(${theme.haloRgb}, 0.3)`;
    ctx.fillRect(panelX + 5, panelY + 1, panelW - 10, 1);
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 1;
    ctx.strokeRect(panelX + 0.5, panelY + 0.5, panelW - 1, panelH - 1);

    // Header separator
    ctx.fillStyle = theme.separator;
    ctx.fillRect(panelX + 1, panelY + Minimap.HEADER_H - 1, panelW - 2, 1);

    // Tactical corner brackets
    const isLocked = Boolean(currentRoom.lockdownActive);
    const lockPulse = 0.5 + 0.5 * Math.sin(time * 9.5);
    ctx.fillStyle = isLocked
      ? lockPulse > 0.5
        ? LOCKDOWN_CRIMSON
        : PALETTE.NEON_AMBER
      : theme.accent;
    const bLen = 5;
    ctx.fillRect(panelX, panelY, bLen, 1);
    ctx.fillRect(panelX, panelY, 1, bLen);
    ctx.fillRect(panelX + panelW - bLen, panelY, bLen, 1);
    ctx.fillRect(panelX + panelW - 1, panelY, 1, bLen);
    ctx.fillRect(panelX, panelY + panelH - 1, bLen, 1);
    ctx.fillRect(panelX, panelY + panelH - bLen, 1, bLen);
    ctx.fillRect(panelX + panelW - bLen, panelY + panelH - 1, bLen, 1);
    ctx.fillRect(panelX + panelW - 1, panelY + panelH - bLen, 1, bLen);

    if (!suppressHeaderText) {
      ctx.font = 'bold 7px monospace';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = theme.accent;
      ctx.textAlign = 'left';
      ctx.fillText(currentRoom.isHub ? 'RELAY MAP' : theme.headerLabel, panelX + 5, panelY + 7);
      ctx.fillStyle = PALETTE.TEXT_DIM;
      ctx.textAlign = 'right';
      ctx.fillText(`${this.visitedIds.size}/${world.rooms.size}`, panelX + panelW - 5, panelY + 7);
    }

    // 3. Clipped map viewport
    ctx.save();
    ctx.beginPath();
    ctx.rect(bodyX, bodyY, bodyW, bodyH);
    ctx.clip();

    // Subtle tactical grid dots
    ctx.fillStyle = `rgba(${theme.haloRgb}, 0.13)`;
    for (let gx = bodyX + 7; gx < bodyX + bodyW; gx += 14) {
      for (let gy = bodyY + 6; gy < bodyY + bodyH; gy += 12) {
        ctx.fillRect(gx, gy, 1, 1);
      }
    }

    // 4. Draw corridor connectors (thicker & clearer!)
    this.drawnLinks.clear();
    for (let i = 0; i < this.visibleRooms.length; i++) {
      const room = this.visibleRooms[i];
      if (!this.visitedIds.has(room.id)) continue;
      const ax = Math.round(originX + room.gridX * Minimap.CELL_X);
      const ay = Math.round(originY + room.gridY * Minimap.CELL_Y);

      for (let d = 0; d < room.doors.length; d++) {
        const target = world.rooms.get(room.doors[d].targetRoomId);
        if (!target) continue;
        if (!this.visitedIds.has(target.id) && !this.adjacentIds.has(target.id)) continue;

        const pairKey = room.id < target.id ? `${room.id}|${target.id}` : `${target.id}|${room.id}`;
        if (this.drawnLinks.has(pairKey)) continue;
        this.drawnLinks.add(pairKey);

        const bx = Math.round(originX + target.gridX * Minimap.CELL_X);
        const by = Math.round(originY + target.gridY * Minimap.CELL_Y);
        const bothVisited = this.visitedIds.has(target.id);

        ctx.strokeStyle = bothVisited ? '#8AA4CC' : 'rgba(138, 164, 204, 0.5)';
        ctx.lineWidth = bothVisited ? 2.5 : 1.5;
        ctx.setLineDash(bothVisited ? [] : [2, 2]);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
    }

    // Dashed cyan warp link between Hub and Dungeon Entry
    const hubRoom = world.hubRoomId ? world.rooms.get(world.hubRoomId) : undefined;
    const startRoom = world.rooms.get(world.startRoomId);
    if (
      hubRoom &&
      startRoom &&
      (this.visitedIds.has(hubRoom.id) || this.adjacentIds.has(hubRoom.id)) &&
      (this.visitedIds.has(startRoom.id) || this.adjacentIds.has(startRoom.id))
    ) {
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(Math.round(originX + hubRoom.gridX * Minimap.CELL_X), Math.round(originY + hubRoom.gridY * Minimap.CELL_Y));
      ctx.lineTo(Math.round(originX + startRoom.gridX * Minimap.CELL_X), Math.round(originY + startRoom.gridY * Minimap.CELL_Y));
      ctx.stroke();
    }
    ctx.setLineDash([]);

    const pulse = 0.5 + 0.5 * Math.sin(time * 6.0);
    const bossPulse = 0.5 + 0.5 * Math.sin(time * 8.5);
    sharedBossMarker.visible = false;
    sharedBossMarker.bodyTop = bodyY;
    sharedBossMarker.bodyBottom = bodyY + bodyH;

    // 5. Draw ADJACENT UNVISITED rooms
    for (let i = 0; i < this.visibleRooms.length; i++) {
      const room = this.visibleRooms[i];
      if (!this.adjacentIds.has(room.id)) continue;
      const cx = Math.round(originX + room.gridX * Minimap.CELL_X);
      const cy = Math.round(originY + room.gridY * Minimap.CELL_Y);
      const isBoss = room.type === 'boss' || Boolean(room.isBossRoom);
      const nw = isBoss ? Minimap.BOSS_W : Minimap.NODE_W;
      const nh = isBoss ? Minimap.BOSS_H : Minimap.NODE_H;
      const rx = Math.round(cx - nw * 0.5);
      const ry = Math.round(cy - nh * 0.5);

      if (isBoss) {
        this.drawBossNode(ctx, cx, cy, nw, nh, bossPulse, false, false, false);
        this.recordBossMarker(cx, cy, nh, true, false, false);
        continue;
      }

      const isElite = room.type === 'elite' || Boolean(room.isEliteRoom);
      const isTrial = room.type === 'trial';
      const isForge = room.type === 'forge';

      ctx.fillStyle = isElite
        ? `rgba(255, 56, 92, ${0.16 + bossPulse * 0.14})`
        : isTrial
          ? `rgba(255, 90, 42, ${0.18 + bossPulse * 0.14})`
          : isForge
            ? `rgba(255, 183, 3, ${0.16 + pulse * 0.12})`
            : 'rgba(26, 34, 52, 0.62)';
      ctx.fillRect(rx, ry, nw, nh);

      ctx.strokeStyle = isElite
        ? PALETTE.NEON_AMBER
        : isTrial
          ? TRIAL_ORANGE
          : isForge
            ? FORGE_GOLD
            : 'rgba(138, 158, 184, 0.72)';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      ctx.strokeRect(rx + 0.5, ry + 0.5, nw - 1, nh - 1);
      ctx.setLineDash([]);

      if (isElite) {
        ctx.fillStyle = `rgba(255, 174, 0, ${0.65 + bossPulse * 0.35})`;
        ctx.fillRect(cx - 1, cy - 1, 2, 2);
      } else if (isTrial) {
        ctx.fillStyle = bossPulse > 0.5 ? TRIAL_GLOW : TRIAL_ORANGE;
        ctx.fillRect(cx - 2, cy - 1, 1, 1);
        ctx.fillRect(cx + 1, cy - 1, 1, 1);
        ctx.fillRect(cx - 1, cy, 2, 1);
        ctx.fillRect(cx - 2, cy + 1, 1, 1);
        ctx.fillRect(cx + 1, cy + 1, 1, 1);
      } else if (isForge) {
        ctx.fillStyle = pulse > 0.5 ? FORGE_BRIGHT : FORGE_GOLD;
        ctx.fillRect(cx - 2, cy - 1, 4, 1);
        ctx.fillStyle = FORGE_GOLD;
        ctx.fillRect(cx - 1, cy, 2, 1);
        ctx.fillRect(cx - 2, cy + 1, 4, 1);
      }
    }

    // 6. Draw VISITED rooms (non-current first, then current room ON TOP for 0.1s clarity!)
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < this.visibleRooms.length; i++) {
        const room = this.visibleRooms[i];
        if (!this.visitedIds.has(room.id)) continue;
        const isCurrent = room.id === currentRoomId;
        if ((pass === 0 && isCurrent) || (pass === 1 && !isCurrent)) continue;

        const cx = Math.round(originX + room.gridX * Minimap.CELL_X);
        const cy = Math.round(originY + room.gridY * Minimap.CELL_Y);
        const isBoss = room.type === 'boss' || Boolean(room.isBossRoom);
        const nw = isBoss ? Minimap.BOSS_W : Minimap.NODE_W;
        const nh = isBoss ? Minimap.BOSS_H : Minimap.NODE_H;
        const rx = Math.round(cx - nw * 0.5);
        const ry = Math.round(cy - nh * 0.5);

        if (isBoss) {
          this.drawBossNode(ctx, cx, cy, nw, nh, bossPulse, true, isCurrent, room.cleared);
          this.recordBossMarker(cx, cy, nh, true, room.cleared, false);
          if (isCurrent) {
            this.drawCurrentRoomReticle(ctx, rx, ry, nw, nh, isLocked, pulse, lockPulse);
          }
          continue;
        }

        const style = this.getVisitedRoomStyle(room, bossPulse);

        if (isCurrent) {
          // Ultra-high-contrast bright cyan-white breathing fill (completely distinct from visited dark slate!)
          const grad = ctx.createLinearGradient(rx, ry, rx, ry + nh);
          if (isLocked) {
            grad.addColorStop(0, lockPulse > 0.5 ? '#FF94A8' : '#FFD166');
            grad.addColorStop(1, '#9E1432');
          } else {
            grad.addColorStop(0, `rgba(210, 255, 255, ${0.88 + pulse * 0.12})`);
            grad.addColorStop(0.55, `rgba(38, 232, 255, ${0.84 + pulse * 0.14})`);
            grad.addColorStop(1, '#0F7B9E');
          }
          ctx.fillStyle = grad;
          ctx.fillRect(rx, ry, nw, nh);

          // Crisp bright white-cyan border + outer glow halo
          ctx.strokeStyle = isLocked ? '#FFE066' : PALETTE.WHITE;
          ctx.lineWidth = 1;
          ctx.strokeRect(rx + 0.5, ry + 0.5, nw - 1, nh - 1);

          // NEVER hide room icons inside current room! Draw high-contrast room cue!
          this.drawRoomCue(ctx, room, cx, cy, style, bossPulse, true);

          // Animated 4-corner tactical target reticle `[ ]` 2.5px outside the node!
          this.drawCurrentRoomReticle(ctx, rx, ry, nw, nh, isLocked, pulse, lockPulse);
        } else {
          ctx.fillStyle = style.fill;
          ctx.fillRect(rx, ry, nw, nh);
          ctx.strokeStyle = style.stroke;
          ctx.lineWidth = 1;
          ctx.strokeRect(rx + 0.5, ry + 0.5, nw - 1, nh - 1);
          this.drawRoomCue(ctx, room, cx, cy, style, bossPulse, false);
        }
      }
    }

    // 7. MAP-WIDE BOSS THREAT BEACON (always signals Boss room even through deep fog-of-war!)
    if (
      bossRoom &&
      !currentRoom.isHub &&
      !this.visitedIds.has(bossRoom.id) &&
      !this.adjacentIds.has(bossRoom.id)
    ) {
      const rawX = Math.round(originX + bossRoom.gridX * Minimap.CELL_X);
      const rawY = Math.round(originY + bossRoom.gridY * Minimap.CELL_Y);
      const padX = 12;
      const padY = 10;
      const inBounds =
        rawX >= bodyX + padX &&
        rawX <= bodyX + bodyW - padX &&
        rawY >= bodyY + padY &&
        rawY <= bodyY + bodyH - padY;

      const bx = inBounds
        ? rawX
        : Math.max(bodyX + padX, Math.min(bodyX + bodyW - padX, rawX));
      const by = inBounds
        ? rawY
        : Math.max(bodyY + padY, Math.min(bodyY + bodyH - padY, rawY));

      this.drawBossFogBeacon(ctx, bx, by, rawX - bx, rawY - by, bossPulse, !inBounds);
      this.recordBossMarker(bx, by, Minimap.BOSS_H, false, false, !inBounds);
    }

    ctx.restore(); // end clip
    ctx.restore(); // end panel
  }

  private recordBossMarker(
    x: number,
    y: number,
    nodeH: number,
    discovered: boolean,
    cleared: boolean,
    clampedEdge: boolean,
  ): void {
    sharedBossMarker.visible = true;
    sharedBossMarker.discovered = discovered;
    sharedBossMarker.cleared = cleared;
    sharedBossMarker.clampedEdge = clampedEdge;
    sharedBossMarker.x = x;
    sharedBossMarker.y = y;
    sharedBossMarker.nodeH = nodeH;
  }

  private drawCurrentRoomReticle(
    ctx: CanvasRenderingContext2D,
    rx: number,
    ry: number,
    nw: number,
    nh: number,
    isLocked: boolean,
    pulse: number,
    lockPulse: number,
  ): void {
    // Subtle outer glow border 1px outside
    ctx.strokeStyle = isLocked
      ? `rgba(255, 41, 66, ${0.45 + lockPulse * 0.5})`
      : `rgba(0, 240, 255, ${0.42 + pulse * 0.45})`;
    ctx.lineWidth = 1;
    ctx.strokeRect(rx - 1.5, ry - 1.5, nw + 3, nh + 3);

    // 4-Corner Dynamic Target Reticle `[ ]` 2.5px-3.5px outside node
    const pad = Math.round(2.5 + pulse * 1.0);
    const left = rx - pad;
    const right = rx + nw + pad;
    const top = ry - pad;
    const bottom = ry + nh + pad;
    const arm = 3;

    ctx.fillStyle = isLocked
      ? lockPulse > 0.5
        ? '#FFE066'
        : '#FF4E6A'
      : pulse > 0.35
        ? PALETTE.WHITE
        : '#7DF9FF';
    // Top-left
    ctx.fillRect(left, top, arm, 1);
    ctx.fillRect(left, top, 1, arm);
    // Top-right
    ctx.fillRect(right - arm, top, arm, 1);
    ctx.fillRect(right - 1, top, 1, arm);
    // Bottom-left
    ctx.fillRect(left, bottom - 1, arm, 1);
    ctx.fillRect(left, bottom - arm, 1, arm);
    // Bottom-right
    ctx.fillRect(right - arm, bottom - 1, arm, 1);
    ctx.fillRect(right - 1, bottom - arm, 1, arm);
  }

  /**
   * Exclusive oversized 18×13 Boss Room node: deep crimson-black core, dual magenta +
   * gold-red borders, and crisp 7×7 pixel horned demon skull emblem.
   */
  private drawBossNode(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    nw: number,
    nh: number,
    bossPulse: number,
    visited: boolean,
    isCurrent: boolean,
    cleared: boolean,
  ): void {
    const rx = Math.round(cx - nw * 0.5);
    const ry = Math.round(cy - nh * 0.5);

    // Subtle pulsing crimson threat aura behind Boss node
    if (!cleared) {
      ctx.fillStyle = `rgba(255, 42, 133, ${0.14 + bossPulse * 0.16})`;
      ctx.fillRect(rx - 2, ry - 2, nw + 4, nh + 4);
    }

    // Deep crimson-black fill
    ctx.fillStyle = cleared
      ? '#2E1624'
      : isCurrent
        ? `rgba(148, 16, 68, ${0.9 + bossPulse * 0.1})`
        : visited
          ? `rgba(88, 10, 42, ${0.88 + bossPulse * 0.12})`
          : `rgba(54, 8, 28, ${0.72 + bossPulse * 0.18})`;
    ctx.fillRect(rx, ry, nw, nh);

    // Outer primary crimson-magenta border
    ctx.strokeStyle = cleared ? '#9E4B6C' : BOSS_CRIMSON;
    ctx.lineWidth = 1;
    if (!visited) ctx.setLineDash([3, 1.5]);
    ctx.strokeRect(rx + 0.5, ry + 0.5, nw - 1, nh - 1);
    ctx.setLineDash([]);

    // Inner secondary bright gold-red frame (dual-border signature!)
    ctx.strokeStyle = cleared
      ? 'rgba(180, 120, 140, 0.45)'
      : bossPulse > 0.5
        ? PALETTE.SPIRE_GOLD
        : BOSS_GOLD_RED;
    ctx.strokeRect(rx + 1.5, ry + 1.5, nw - 3, nh - 3);

    this.drawPixelHornedSkull(ctx, cx, cy, bossPulse, cleared ? 0.55 : 1.0);
  }

  /**
   * Semi-transparent pulsing Boss signal beacon through deep fog-of-war (or edge radar).
   */
  private drawBossFogBeacon(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    dx: number,
    dy: number,
    bossPulse: number,
    clampedEdge: boolean,
  ): void {
    const nw = clampedEdge ? 15 : Minimap.BOSS_W;
    const nh = clampedEdge ? 11 : Minimap.BOSS_H;
    const rx = Math.round(cx - nw * 0.5);
    const ry = Math.round(cy - nh * 0.5);

    ctx.save();
    ctx.globalAlpha = 0.52 + bossPulse * 0.36;
    ctx.fillStyle = 'rgba(64, 8, 32, 0.72)';
    ctx.fillRect(rx, ry, nw, nh);

    // Pulsing dual crimson frame
    ctx.strokeStyle = BOSS_CRIMSON;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 2]);
    ctx.strokeRect(rx + 0.5, ry + 0.5, nw - 1, nh - 1);
    ctx.setLineDash([]);

    ctx.strokeStyle = bossPulse > 0.5 ? PALETTE.SPIRE_GOLD : BOSS_GOLD_RED;
    ctx.strokeRect(rx - 1.5, ry - 1.5, nw + 3, nh + 3);

    this.drawPixelHornedSkull(ctx, cx, cy, bossPulse, 0.92);

    // Edge radar directional pointer chevron if Boss lies outside viewport bounds
    if (clampedEdge && (Math.abs(dx) > 1 || Math.abs(dy) > 1)) {
      const ang = Math.atan2(dy, dx);
      const px = Math.round(cx + Math.cos(ang) * (nw * 0.5 + 3));
      const py = Math.round(cy + Math.sin(ang) * (nh * 0.5 + 3));
      ctx.fillStyle = PALETTE.SPIRE_GOLD;
      ctx.fillRect(px - 1, py - 1, 2, 2);
    }
    ctx.restore();
  }

  /**
   * Crisp 7×7 pixel horned demon skull emblem (instantly distinct from Elite crown).
   */
  private drawPixelHornedSkull(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    bossPulse: number,
    alpha: number,
  ): void {
    ctx.save();
    ctx.globalAlpha *= alpha;
    // Curved demon horns (top-left & top-right)
    ctx.fillStyle = bossPulse > 0.5 ? PALETTE.SPIRE_GOLD : BOSS_GOLD_RED;
    ctx.fillRect(cx - 4, cy - 4, 1, 2);
    ctx.fillRect(cx - 3, cy - 3, 1, 1);
    ctx.fillRect(cx + 3, cy - 4, 1, 2);
    ctx.fillRect(cx + 2, cy - 3, 1, 1);

    // Cranium silhouette (bright bone-white)
    ctx.fillStyle = PALETTE.WHITE;
    ctx.fillRect(cx - 2, cy - 3, 4, 1);
    ctx.fillRect(cx - 3, cy - 2, 6, 3);
    ctx.fillRect(cx - 2, cy + 1, 4, 1);
    // Jaw / teeth
    ctx.fillRect(cx - 2, cy + 2, 1, 1);
    ctx.fillRect(cx, cy + 2, 1, 1);
    ctx.fillRect(cx + 1, cy + 2, 1, 1);

    // Dark crimson glowing eyes
    ctx.fillStyle = BOSS_CRIMSON;
    ctx.fillRect(cx - 2, cy - 1, 1, 1);
    ctx.fillRect(cx + 1, cy - 1, 1, 1);
    ctx.restore();
  }

  private getVisitedRoomStyle(room: RoomInstance, bossPulse: number): RoomStyle {
    if (room.isHub) {
      return { fill: '#163142', stroke: HUB_CYAN, pip: HUB_CYAN };
    }
    switch (room.type) {
      case 'elite':
        return {
          fill: room.cleared ? '#3B231A' : `rgba(120, 24, 34, ${0.76 + bossPulse * 0.24})`,
          stroke: room.cleared ? PALETTE.NEON_AMBER : bossPulse > 0.5 ? PALETTE.NEON_AMBER : ELITE_CRIMSON,
          pip: PALETTE.NEON_AMBER,
        };
      case 'trial': {
        const done = room.interactables.some((i) => i.type === 'trial_obelisk' && (i.used || i.trialCompleted));
        return {
          fill: done ? '#331A15' : `rgba(116, 30, 14, ${0.78 + bossPulse * 0.22})`,
          stroke: done ? TRIAL_DONE_STROKE : bossPulse > 0.5 ? TRIAL_GLOW : TRIAL_ORANGE,
          pip: done ? TRIAL_DONE_STROKE : TRIAL_GLOW,
        };
      }
      case 'forge': {
        const used = room.interactables.some((i) => i.type === 'weapon_anvil' && i.used);
        return {
          fill: FORGE_FILL,
          stroke: used ? PALETTE.NEON_AMBER_DIM : FORGE_GOLD,
          pip: used ? PALETTE.NEON_AMBER_DIM : FORGE_BRIGHT,
        };
      }
      case 'shop':
        return { fill: '#1D330C', stroke: PALETTE.ACID_GREEN, pip: PALETTE.ACID_GREEN };
      case 'relic':
      case 'altar': {
        const hasUnused = room.interactables.some(
          (i) => (i.type === 'chest' || i.type === 'cursed_chest' || i.type === 'altar') && !i.used,
        );
        return {
          fill: '#3A280A',
          stroke: hasUnused ? PALETTE.NEON_AMBER : PALETTE.NEON_AMBER_DIM,
          pip: hasUnused ? PALETTE.NEON_AMBER : PALETTE.NEON_AMBER_DIM,
        };
      }
      case 'secret':
        return { fill: SECRET_FILL, stroke: SECRET_PURPLE, pip: PALETTE.NEON_MAGENTA };
      case 'combat':
      default:
        return {
          fill: room.cleared ? '#233049' : '#1B2233',
          stroke: room.cleared ? '#58719C' : PALETTE.STEEL_LIGHT,
          pip: room.interactables.some((i) => (i.type === 'chest' || i.type === 'cursed_chest') && !i.used)
            ? PALETTE.NEON_AMBER
            : undefined,
        };
    }
  }

  private drawRoomCue(
    ctx: CanvasRenderingContext2D,
    room: RoomInstance,
    cx: number,
    cy: number,
    style: RoomStyle,
    bossPulse: number,
    isCurrent: boolean,
  ): void {
    // High-contrast dark ink plate behind icons when standing inside the bright current room
    const drawPlate = (w: number, h: number) => {
      if (!isCurrent) return;
      ctx.fillStyle = 'rgba(8, 14, 24, 0.78)';
      ctx.fillRect(cx - Math.floor(w * 0.5), cy - Math.floor(h * 0.5), w, h);
    };

    if (room.isHub) {
      drawPlate(6, 6);
      ctx.fillStyle = isCurrent ? PALETTE.WHITE : HUB_CYAN;
      ctx.fillRect(cx - 1, cy - 2, 2, 4);
      ctx.fillRect(cx - 2, cy - 1, 4, 2);
      return;
    }

    if (room.type === 'elite' || room.isEliteRoom) {
      drawPlate(8, 7);
      ctx.fillStyle = ELITE_CRIMSON;
      ctx.fillRect(cx - 3, cy - 1, 6, 3);
      ctx.fillStyle = bossPulse > 0.5 || isCurrent ? PALETTE.WHITE : PALETTE.NEON_AMBER;
      ctx.fillRect(cx - 3, cy - 2, 1, 2);
      ctx.fillRect(cx - 1, cy - 3, 2, 3);
      ctx.fillRect(cx + 2, cy - 2, 1, 2);
      ctx.fillRect(cx - 2, cy + 1, 4, 1);
      return;
    }

    if (room.type === 'trial') {
      drawPlate(7, 7);
      const done = room.interactables.some((i) => i.type === 'trial_obelisk' && (i.used || i.trialCompleted));
      ctx.fillStyle = isCurrent ? '#FF8C42' : done ? TRIAL_DONE_STROKE : TRIAL_ORANGE;
      ctx.fillRect(cx - 2, cy - 2, 1, 1);
      ctx.fillRect(cx - 1, cy - 1, 1, 1);
      ctx.fillRect(cx + 1, cy + 1, 1, 1);
      ctx.fillRect(cx + 2, cy + 2, 1, 1);
      ctx.fillRect(cx + 2, cy - 2, 1, 1);
      ctx.fillRect(cx + 1, cy - 1, 1, 1);
      ctx.fillRect(cx - 1, cy + 1, 1, 1);
      ctx.fillRect(cx - 2, cy + 2, 1, 1);
      ctx.fillStyle = isCurrent || (!done && bossPulse > 0.5) ? PALETTE.WHITE : TRIAL_GLOW;
      ctx.fillRect(cx - 1, cy, 2, 1);
      return;
    }

    if (room.type === 'forge') {
      drawPlate(8, 6);
      ctx.fillStyle = isCurrent ? FORGE_BRIGHT : (style.pip ?? FORGE_BRIGHT);
      ctx.fillRect(cx - 3, cy - 2, 6, 1);
      ctx.fillStyle = isCurrent ? FORGE_GOLD : style.stroke;
      ctx.fillRect(cx - 2, cy - 1, 5, 1);
      ctx.fillRect(cx - 1, cy, 2, 1);
      ctx.fillRect(cx - 2, cy + 1, 4, 1);
      return;
    }

    if (room.type === 'shop') {
      drawPlate(8, 6);
      ctx.fillStyle = PALETTE.ACID_GREEN;
      ctx.fillRect(cx - 3, cy - 1, 6, 2);
      ctx.fillStyle = PALETTE.WHITE;
      ctx.fillRect(cx - 1, cy - 2, 2, 4);
      return;
    }

    if (room.type === 'altar' || room.type === 'relic') {
      drawPlate(6, 6);
      ctx.fillStyle = isCurrent ? PALETTE.SPIRE_GOLD : (style.pip ?? PALETTE.NEON_AMBER);
      ctx.fillRect(cx - 1, cy - 2, 2, 4);
      ctx.fillRect(cx - 2, cy - 1, 4, 2);
      return;
    }

    if (room.type === 'secret') {
      drawPlate(6, 6);
      ctx.fillStyle = SECRET_PURPLE;
      ctx.fillRect(cx - 2, cy - 1, 4, 2);
      ctx.fillStyle = isCurrent ? PALETTE.WHITE : PALETTE.NEON_MAGENTA;
      ctx.fillRect(cx - 1, cy - 2, 2, 4);
      return;
    }

    if (isCurrent) {
      // Crisp high-contrast player chevron/diamond beacon in plain combat rooms
      ctx.fillStyle = '#091522';
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
      ctx.fillStyle = PALETTE.WHITE;
      ctx.fillRect(cx - 1, cy - 1, 2, 2);
    } else if (style.pip) {
      ctx.fillStyle = style.pip;
      ctx.fillRect(cx - 1, cy - 1, 2, 2);
    }
  }
}
