import type { Game } from '../Game';
import type { InputState, RoomInstance, WorldGraph } from '../types/game';
import { TrailerCombatBot } from './TrailerCombatBot';
import { TrailerRecorder } from './TrailerRecorder';
import { TRAILER_SCENES, type SceneSpec } from './TrailerScenes';
import type { TrailerClipMarker, TrailerGameAccess } from './TrailerTypes';

const OUTRO_DURATION_SEC = 2.8;

export class TrailerDirector {
  private readonly access: TrailerGameAccess;
  private readonly bot = new TrailerCombatBot();
  private readonly recorder = new TrailerRecorder();

  private active = false;
  private sceneIndex = -1;
  private sceneElapsed = 0;
  private act3BossKilledAt = -1;
  private finalBossKilledAt = -1;
  private inOutro = false;
  private outroElapsed = 0;
  private finishing = false;
  private clipMarkers: TrailerClipMarker[] = [];
  private currentClipStartSec = 0;
  private lastLogSec = -1;
  private baseVolume = 0.92;

  private readonly idleInput: InputState = {
    left: false, right: false, up: false, down: false,
    downPressed: false, downAnalogDrop: false, moveAxisX: 0, moveAxisY: 0,
    activeDevice: 'keyboard', jumpHeld: false, jumpPressed: false, jumpReleased: false,
    attackPressed: false, attackHeld: false, attackReleased: false,
    dashPressed: false, swapWeaponPressed: false, useFlaskPressed: false,
    interactPressed: false, pausePressed: false, slowMoTogglePressed: false,
  };

  constructor(game: Game) {
    this.access = game.attachTrailerHook({
      overrideInput: (dt) => this.onStepInput(dt),
      afterRender: (gameCanvas, hiDpiCanvas, dt) => this.recorder.compositeFrame(gameCanvas, hiDpiCanvas, dt),
      suppressEndScreen: true,
      cleanHud: true,
    });
  }

  public async boot(): Promise<void> {
    try {
      this.log('Initializing 1080p60 trailer mode...');
      this.access.overlays.hide();
      this.access.input.setTouchControlsMode('off');
      const touchEl = document.getElementById('touch-controls');
      if (touchEl) touchEl.style.display = 'none';

      this.access.viewportMapper?.setForcedRenderSize(
        this.recorder.getWidth(),
        this.recorder.getHeight(),
      );

      const muteSpeakers = new URLSearchParams(window.location.search).get('mute') === '1';
      this.access.audio.setMuted(false);
      this.access.audio.setMasterVolume(this.baseVolume);
      this.access.audio.setSfxVolume(1.0);
      this.access.audio.setAmbientVolume(0.76);

      const audioStream = this.access.audio.createCaptureAudioStream(muteSpeakers);
      this.log('Waiting for WebAudio offline impact baker & CC0 samples...');
      await this.access.audio.waitForAudioReady(7000);
      this.log('WebAudio assets & Darksynth BGM sequencer ready.');

      this.enterScene(0);
      await this.waitAnimationFrames(6);

      const mime = await this.recorder.startRecording(audioStream);
      this.log(`MediaRecorder active (${mime || 'default'}), starting 4-act choreography.`);
      this.currentClipStartSec = 0;
      this.active = true;
    } catch (err) {
      const msg = err instanceof Error ? err.stack || err.message : String(err);
      this.log(`FATAL: ${msg}`);
      window.neonTrailerBridge?.reportError?.(msg);
    }
  }

  private enterScene(index: number): void {
    const spec = TRAILER_SCENES[index];
    if (!spec) return;

    const nowSec = this.recorder.getElapsedSec();
    if (this.sceneIndex >= 0 && this.sceneIndex < TRAILER_SCENES.length) {
      const prev = TRAILER_SCENES[this.sceneIndex];
      this.clipMarkers.push({
        id: prev.id,
        filename: prev.filename,
        title: prev.title,
        startSec: this.currentClipStartSec,
        endSec: nowSec,
      });
    }

    this.sceneIndex = index;
    this.sceneElapsed = 0;
    this.act3BossKilledAt = -1;
    this.finalBossKilledAt = -1;
    this.currentClipStartSec = nowSec;
    this.lastLogSec = -1;

    this.access.enemies.setHeatLevel(spec.heat);
    spec.setupBuild(this.access);

    const world = this.buildActWorldWithRoom(spec);
    const room = this.resolveTargetRoom(world, spec);

    room.cleared = false;
    if (spec.spawns) {
      room.enemySpawns = spec.spawns.map((s) => ({ ...s }));
      room.totalWaves = Math.max(1, ...spec.spawns.map((s) => s.wave ?? 1));
    }

    this.access.setPlayingPhase();
    this.access.loadTrailerScene({
      act: spec.act,
      world,
      room,
      spawnX: spec.spawnPos.x,
      spawnY: spec.spawnPos.y,
      emitBanner: true,
    });

    if (spec.bossSetup) {
      this.access.enemies.configureBossForShowcase(spec.bossSetup);
      if (spec.bossSetup.forcePhase2) this.access.audio.setBossPhase2(true);
    } else {
      this.access.audio.setBossPhase2(false);
    }
    this.access.clearHudToasts();

    this.bot.reset(spec.botMode);
    if (index > 0) this.recorder.triggerSceneTransition(spec.accent, 0.28);
    this.recorder.showActCard(spec.kicker, spec.title, spec.subtitle, spec.accent, 2.25);
    this.log(`Scene ${index + 1}/${TRAILER_SCENES.length} started: ${spec.title}`);
  }

  private buildActWorldWithRoom(spec: SceneSpec): WorldGraph {
    const world = this.access.mapGen.generateAct(
      spec.act,
      20260401 + spec.act * 97,
      ['thruster_jump', 'phase_dash'],
      false,
    );
    let marked = 0;
    for (const r of world.rooms.values()) {
      if (marked < 5) {
        r.visited = true;
        marked += 1;
      }
    }
    return world;
  }

  private resolveTargetRoom(world: WorldGraph, spec: SceneSpec): RoomInstance {
    if (spec.useWorldBossRoom) {
      const bossRoom = world.rooms.get(world.bossRoomId);
      if (bossRoom) return bossRoom;
    }
    for (const r of world.rooms.values()) {
      if (r.blueprintId === spec.blueprintId) return r;
    }
    const custom = this.access.mapGen.instantiateBlueprintRoom(
      spec.blueprintId,
      spec.act,
      world.startRoomId,
      20260401 + spec.act * 31,
    );
    if (custom) {
      const existing = world.rooms.get(world.startRoomId);
      if (existing) {
        custom.gridX = existing.gridX;
        custom.gridY = existing.gridY;
        custom.depth = 3;
      }
      world.rooms.set(custom.id, custom);
      return custom;
    }
    return world.rooms.get(world.startRoomId)!;
  }

  private onStepInput(dt: number): InputState | null {
    if (!this.active || this.finishing) return null;

    const spec = TRAILER_SCENES[this.sceneIndex];
    const room = this.access.getRoom();
    const playerSnap = this.access.player.getSnapshot();
    const enemyList = this.access.enemies.getEnemies();
    const projectiles = this.access.enemies.getProjectiles();
    const lasers = this.access.enemies.getLaserBeams();

    if (this.inOutro) {
      this.outroElapsed += dt;
      const remain = Math.max(0, OUTRO_DURATION_SEC - this.outroElapsed);
      if (remain < 0.85) {
        this.access.audio.setMasterVolume(this.baseVolume * Math.max(0, remain / 0.85));
      }
      if (this.outroElapsed >= OUTRO_DURATION_SEC && !this.finishing) {
        void this.completeTrailer();
      }
      return this.idleInput;
    }

    this.sceneElapsed += dt;
    const wholeSec = Math.floor(this.sceneElapsed);
    if (wholeSec !== this.lastLogSec && wholeSec % 3 === 0) {
      this.lastLogSec = wholeSec;
      const aliveCount = enemyList.filter((e) => !e.dead).length;
      this.log(
        `[${spec.id}] t=${this.sceneElapsed.toFixed(1)}s/${spec.durationSec}s | enemies=${aliveCount} | combo=${playerSnap.actionCombo ?? 0}(${playerSnap.comboRank || '-'}) | frames=${this.recorder.getRenderedFrames()}`,
      );
    }

    if (
      (spec.id === 'act1' || spec.id === 'act2') &&
      !this.access.enemies.hasRemainingEnemies() &&
      this.sceneElapsed < spec.durationSec - 1.5
    ) {
      const freshSpawns = (spec.spawns ?? [])
        .filter((s) => (s.wave ?? 1) === 1)
        .map((s) => ({ ...s, wave: 1 }));
      if (freshSpawns.length > 0) this.access.enemies.startDynamicWaves(freshSpawns, room);
    }

    if (spec.id === 'act3') {
      const bossAlive = enemyList.some((e) => !e.dead && e.type.startsWith('boss_'));
      if (!bossAlive && this.act3BossKilledAt < 0 && this.sceneElapsed > 3.0) {
        this.act3BossKilledAt = this.sceneElapsed;
        this.log(`V-09 defeated at ${this.sceneElapsed.toFixed(2)}s! Holding slow-mo beat...`);
      }
      if (this.act3BossKilledAt >= 0 && this.sceneElapsed - this.act3BossKilledAt >= 0.85) {
        this.enterScene(this.sceneIndex + 1);
        return this.idleInput;
      }
    }

    if (spec.id === 'act4') {
      const bossAlive = enemyList.some((e) => !e.dead && e.type.startsWith('boss_'));
      if (!bossAlive && this.finalBossKilledAt < 0 && this.sceneElapsed > 2.0) {
        this.finalBossKilledAt = this.sceneElapsed;
        this.log(`SERAPH-PRIME defeated at ${this.sceneElapsed.toFixed(2)}s! Holding slow-mo climax...`);
      }
      if (this.finalBossKilledAt >= 0 && this.sceneElapsed - this.finalBossKilledAt >= 1.15) {
        this.enterOutroPhase();
        return this.idleInput;
      }
    }

    if (this.sceneElapsed >= spec.durationSec) {
      if (this.sceneIndex + 1 < TRAILER_SCENES.length) this.enterScene(this.sceneIndex + 1);
      else this.enterOutroPhase();
      return this.idleInput;
    }

    return this.bot.step(dt, playerSnap, enemyList, projectiles, lasers, room);
  }

  private enterOutroPhase(): void {
    if (this.inOutro) return;
    const nowSec = this.recorder.getElapsedSec();
    const lastSpec = TRAILER_SCENES[this.sceneIndex];
    if (lastSpec) {
      this.clipMarkers.push({
        id: lastSpec.id,
        filename: lastSpec.filename,
        title: lastSpec.title,
        startSec: this.currentClipStartSec,
        endSec: nowSec,
      });
    }
    this.inOutro = true;
    this.outroElapsed = 0;
    this.recorder.beginOutro(OUTRO_DURATION_SEC);
    this.log(`Entering ${OUTRO_DURATION_SEC.toFixed(1)}s NEON REMNANT logo outro...`);
  }

  private async completeTrailer(): Promise<void> {
    if (this.finishing) return;
    this.finishing = true;
    this.active = false;
    try {
      const frames = this.recorder.getRenderedFrames();
      const durationSec = await this.recorder.stopRecording(this.clipMarkers);
      const avgFps = durationSec > 0 ? frames / durationSec : 0;
      this.log(`Capture complete! Duration=${durationSec.toFixed(2)}s, Frames=${frames}, AvgFPS=${avgFps.toFixed(1)}`);
    } catch (err) {
      const msg = err instanceof Error ? err.stack || err.message : String(err);
      this.log(`FINISH ERROR: ${msg}`);
      window.neonTrailerBridge?.reportError?.(msg);
    }
  }

  private waitAnimationFrames(count: number): Promise<void> {
    return new Promise((resolve) => {
      let left = Math.max(1, count);
      const tick = () => {
        if (--left <= 0) resolve();
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  private log(msg: string): void {
    if (window.neonTrailerBridge?.log) window.neonTrailerBridge.log(msg);
    else console.log(`[TRAILER] ${msg}`);
  }
}

export function startTrailerMode(game: Game): TrailerDirector {
  const director = new TrailerDirector(game);
  void director.boot();
  return director;
}
