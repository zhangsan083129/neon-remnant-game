import type {
  AfterimageTint,
  BiomeId,
  EnemySnapshot,
  EnemyType,
  InteractableEntity,
  LaserBeamState,
  PlayerPoseKey,
  PlayerSnapshot,
  PlayerSpriteProvider,
  ProjectileEntity,
  RoomInstance,
  WaveBeacon,
} from '../types/game';
import { EnemyRenderer } from '../render/EnemyRenderer';
import { InteractableRenderer } from '../render/InteractableRenderer';
import { PlayerRenderer } from '../render/PlayerRenderer';
import {
  renderLaserBeam as renderLaserBeamPass,
  renderProjectile as renderProjectilePass,
  renderWaveBeacons as renderWaveBeaconsPass,
} from '../render/ProjectileAndLaserRenderer';
import { RenderTintCache, type CameraBoundsState } from '../render/RenderCache';
import { TelegraphRenderer } from '../render/TelegraphRenderer';
import { WorldTileBaker } from '../render/WorldTileBaker';

/**
 * Procedural 64x48 / 32x32 / 64x64 pixel-art sprite baker, 3-biome tile renderer, and parallax renderer.
 * Zero external asset URLs — every texture is baked onto offscreen HTMLCanvasElements at construction.
 *
 * Implements `PlayerSpriteProvider` for zero-GC pre-baked afterimage silhouettes.
 * Thin facade delegating specialized rendering passes to `src/render/*`.
 */
export class SpriteBaker implements PlayerSpriteProvider {
  private readonly cameraBounds: CameraBoundsState = {
    lastCameraX: 0,
    lastCameraY: 0,
    hasCameraBounds: false,
  };
  private readonly tintCache = new RenderTintCache();
  private readonly worldTileBaker: WorldTileBaker;
  private readonly interactableRenderer: InteractableRenderer;
  private readonly playerRenderer: PlayerRenderer;
  private readonly telegraphRenderer: TelegraphRenderer;
  private readonly enemyRenderer: EnemyRenderer;

  constructor() {
    this.worldTileBaker = new WorldTileBaker(this.cameraBounds);
    this.interactableRenderer = new InteractableRenderer();
    this.playerRenderer = new PlayerRenderer(this.tintCache);
    this.telegraphRenderer = new TelegraphRenderer(this.cameraBounds, this.tintCache);
    this.enemyRenderer = new EnemyRenderer(this.tintCache, this.telegraphRenderer);
  }

  public getPlayerTintedFrame(
    pose: PlayerPoseKey,
    frameIndex: number,
    tint: AfterimageTint,
  ): HTMLCanvasElement {
    return this.playerRenderer.getPlayerTintedFrame(pose, frameIndex, tint);
  }

  public getEnemyPortraitDataUrl(type: EnemyType): string {
    return this.enemyRenderer.getEnemyPortraitDataUrl(type);
  }

  public renderParallaxBackground(
    ctx: CanvasRenderingContext2D,
    cameraX: number,
    cameraY: number,
    time: number,
    isBossRoom: boolean,
    biome: BiomeId = 'wasteland',
  ): void {
    this.worldTileBaker.renderParallaxBackground(ctx, cameraX, cameraY, time, isBossRoom, biome);
  }

  public renderRoomTiles(
    ctx: CanvasRenderingContext2D,
    room: RoomInstance,
    cameraX: number,
    cameraY: number,
    time: number,
  ): void {
    this.worldTileBaker.renderRoomTiles(ctx, room, cameraX, cameraY, time);
  }

  public renderInteractable(
    ctx: CanvasRenderingContext2D,
    item: InteractableEntity,
    time: number,
    highlighted: boolean,
  ): void {
    this.interactableRenderer.renderInteractable(ctx, item, time, highlighted);
  }

  public renderPlayer(
    ctx: CanvasRenderingContext2D,
    snap: PlayerSnapshot,
    time: number,
  ): void {
    this.playerRenderer.renderPlayer(ctx, snap, time);
  }

  public renderEnemy(
    ctx: CanvasRenderingContext2D,
    snap: EnemySnapshot,
    time: number,
  ): void {
    this.enemyRenderer.renderEnemy(ctx, snap, time);
  }

  public renderProjectile(
    ctx: CanvasRenderingContext2D,
    proj: ProjectileEntity,
    time: number,
  ): void {
    renderProjectilePass(ctx, proj, time);
  }

  public renderLaserBeam(
    ctx: CanvasRenderingContext2D,
    beam: LaserBeamState,
    time: number,
  ): void {
    renderLaserBeamPass(ctx, beam, time);
  }

  public renderWaveBeacons(
    ctx: CanvasRenderingContext2D,
    beacons: readonly WaveBeacon[],
    time: number,
  ): void {
    renderWaveBeaconsPass(ctx, beacons, time);
  }
}
