import type { SynthAudio } from '../audio/SynthAudio';
import type { EventBus } from '../core/EventBus';
import type { Input } from '../core/Input';
import type { ViewportMapper } from '../core/ViewportMapper';
import type { EnemyManager } from '../entities/Enemies';
import type { Player } from '../entities/Player';
import type { BuildSystem } from '../roguelike/BuildSystem';
import type {
  ActNumber,
  EnemySpawnPoint,
  InputState,
  RoomInstance,
  WorldGraph,
} from '../types/game';
import type { Overlays } from '../ui/Overlays';
import type { ParticleSystem } from '../vfx/ParticleSystem';
import type { TimeScaleController } from '../vfx/TimeScaleController';
import type { Camera } from '../world/Camera';
import type { MapGenerator } from '../world/MapGenerator';

export interface TrailerHook {
  overrideInput?: (dt: number) => InputState | null;
  afterRender?: (
    gameCanvas: HTMLCanvasElement,
    hiDpiCanvas: HTMLCanvasElement | null,
    dt: number,
  ) => void;
  suppressEndScreen?: boolean;
  cleanHud?: boolean;
}

export interface TrailerSceneLoadOptions {
  act: ActNumber;
  room: RoomInstance;
  world: WorldGraph;
  spawnX: number;
  spawnY: number;
  emitBanner?: boolean;
}

export interface TrailerGameAccess {
  readonly canvas: HTMLCanvasElement;
  readonly viewportMapper: ViewportMapper | null;
  readonly bus: EventBus;
  readonly audio: SynthAudio;
  readonly build: BuildSystem;
  readonly mapGen: MapGenerator;
  readonly player: Player;
  readonly enemies: EnemyManager;
  readonly camera: Camera;
  readonly particles: ParticleSystem;
  readonly timeScale: TimeScaleController;
  readonly overlays: Overlays;
  readonly input: Input;
  getWorld(): WorldGraph;
  getRoom(): RoomInstance;
  syncPlayerBuildStats(): void;
  clearHudToasts(): void;
  loadTrailerScene(opts: TrailerSceneLoadOptions): void;
  setPlayingPhase(): void;
}

export interface TrailerClipMarker {
  id: string;
  filename: string;
  title: string;
  startSec: number;
  endSec: number;
}

export interface TrailerScenePreset {
  id: string;
  filename: string;
  title: string;
  subtitle: string;
  act: ActNumber;
  blueprintId: string;
  durationSec: number;
  spawns?: EnemySpawnPoint[];
}

export interface TrailerElectronBridge {
  isTrailerRunner?: boolean;
  log?: (message: string) => void;
  beginRecording?: (meta: { mimeType: string; width: number; height: number; fps: number }) => Promise<void>;
  pushChunk?: (chunk: ArrayBuffer) => Promise<void>;
  finishRecording?: (payload: {
    durationSec: number;
    clips: TrailerClipMarker[];
    mimeType: string;
  }) => Promise<void>;
  reportError?: (message: string) => void;
}

declare global {
  interface Window {
    neonTrailerBridge?: TrailerElectronBridge;
  }
}
