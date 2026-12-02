# NEON REMNANT (霓虹残响) — Architecture & Engineering Handbook

## 1. Overview & Commands

2D cyber-samurai action-roguelite (**TypeScript 5.7** `strict` + `isolatedModules` + ESM, **Vite 6**, zero runtime deps). Source root: `neon-remnant/src/` (640×360 pixel canvas + native-DPR `HighDpiOverlay` HUD + DOM `Overlays`).

- **Typecheck / Build / Dev**: `cd neon-remnant && npm run typecheck` | `npm run build` | `npm run dev`
- **Packaging (v1.0.0)**: `npm run icons` | `npm run dist:win` | `npm run dist:linux` | `npm run cap:sync` (Electron + Capacitor Android; see `RELEASE_BUILD_GUIDE.md`)
- **Windows PowerShell**: Always use `npm.cmd` / `npx.cmd` (`;` on PS 5.1). Always use `import type` / `export type` (`isolatedModules: true`).

---

## 2. Module Quick-Reference (`neon-remnant/src/`, 125 files)

### `src/`, `src/types/`, `src/combat/`
- `src/main.ts` (14L): Boot entry; imports `style.css` and mounts `Game`.
- `src/vite-env.d.ts` (1L): Vite client `import.meta.env` type reference.
- `src/Game.ts` (3800L): Main loop, FSM, cheat mode, lifecycle/back handlers, `hitstopInputCarry`, wiring.
- `src/style.css` (1065L): Full-viewport `#touch-controls`/`#ui-overlay` safe-area layout, canvas scaling.
- `src/types/game.ts` (2396L): Shared types, snapshots (`cheatUndying`), `TileType`, combat/run/UI contracts.
- `src/combat/Physics.ts` (674L): Tile AABB collision (`moveBody`), one-way platforms, tile queries.

### `src/core/`
- `Config.ts` (523L): Core display/physics/combo/deflect/AI/juice/pose constants + `src/data/*` facade.
- `EventBus.ts` (72L): Typed pub/sub `EventBus` (`GameEventName`) decoupling gameplay/VFX/audio/HUD.
- `Input.ts` (2207L): Keyboard/mouse/gamepad polling, mobile haptics, `touchScale`, keybind migration.
- `TouchControls.ts` (718L): Mobile virtual stick, `--tc-scale` scaling & action buttons (`VirtualTouchInput`).
- `ViewportMapper.ts` (164L): 640×360 <-> DPR canvas coordinate mapper for `HighDpiOverlay`.

### `src/data/`
- `PaletteAndCombatData.ts` (373L): Leaf `PALETTE`, `COMBAT`, charge/flask/dash-slash/air-spin/barrier tuning.
- `BiomesAndHeatData.ts` (111L): 3-act `BIOME_DEFS`/`ACT_TO_BIOME` & `OVERCLOCK_HEAT_DEFS`.
- `EconomyAndChestsData.ts` (310L): 4-tier `CHEST_TIER_DEFS`, `ACT_DEPTH_SCALING`, rerolls, `ECONOMY`.
- `EnemiesAndCodexData.ts` (450L): 16 enemy/boss `ENEMY_STATS`, `ENEMY_CODEX_META`, `ELITE_AFFIX_DEFS`.
- `KeybindDefaults.ts` (180L): Keybind storage key, reserved keys, mouse codes, action lists & presets.
- `RelicsAndSynergiesData.ts` (365L): 28 relics (`RELIC_POOL`) & 4 dual synergies (`RELIC_SYNERGIES`).
- `WeaponsAndModsData.ts` (263L): `WEAPON_BALANCE`, `WEAPON_DEFS`, and forge `WEAPON_MOD_POOL`.

### `src/roguelike/` & `src/world/`
- `src/roguelike/BuildSystem.ts` (1157L): Run build/relic/forge/shop/altar + `grantFullCheatBuild()`; re-exports data pools.
- `src/roguelike/MetaSave.ts` (625L): `localStorage` persistence (`SAVE_VERSION`), `META_UPGRADES`, unlocks.
- `src/world/Camera.ts` (189L): Lookahead camera, room clamping, trauma screen shake.
- `src/world/MapGenerator.ts` (2102L): 3-act node graph, room instantiation, lockdowns, wave/chest spawns.
- `src/world/Minimap.ts` (838L): 158×100 fog-of-war minimap, current-room reticle, oversized Boss node & fog beacon.
- `src/world/RoomTemplates.ts` (1600L): ASCII `ROOM_BLUEPRINTS` & validator across all 3 biomes.

### `src/entities/`
- `MotionJuice.ts` (244L): `SquashSpring2D` spring & 7-node `VerletScarf` physics solver.
- `Player.ts` (751L): Thin `Player` facade: `update()`, public API, `setCheatUndying()`, `getSnapshot()`.
- `Enemies.ts` (8L): Compatibility facade re-exporting `EnemyManager` & runtime types.

### `src/entities/player/`
- `PlayerAttackDefs.ts` (389L): Static attack step tables, `PlayerUpdateContext`, shared constants.
- `PlayerState.ts` (588L): Runtime fields (`cheatUndying`), physics bridge, super-armor/lock checks, cancel/reset.
- `PlayerMovementSystem.ts` (783L): 8-way phase dash, jump gravity, drop-through, wall slide/jump, pads.
- `PlayerCombatAndCharge.ts` (633L): Combat FSM (`updateCombat`), `triggerPogoBounce`, barrel exports.
- `PlayerAttackExecution.ts` (611L): `beginAttack`/`DashSlash`/`Morph`, multi-hit follow-ups, bounce.
- `PlayerAttackActivation.ts` (605L): Active hitbox activation (`activateAttackFrames`) & hammer charge FX.
- `PlayerChargeAndUltimate.ts` (761L): Moving charge, Lv.1–3 katana release, hammer 360° air spin-slam.
- `PlayerHitboxAndProjectiles.ts` (830L): Hitbox sync, ground probes, echoes, waves, pillars, shockwaves.
- `PlayerComboAndResources.ts` (800L): Nano-Flask, Action Combo, Deflect Capacitor, 1 HP cheat lock, barrier.
- `PlayerAnimAndJuice.ts` (710L): Auto-sheathe FSM, lean/tilt, dead update, 73-pose map, afterimages.
- `PlayerScarfAndVisor.ts` (311L): Neck/visor pose anchors, 6-point visor ribbon, Verlet scarf step.

### `src/entities/enemies/`
- `EnemyManager.ts` (722L): Orchestrator: enemy/projectile/laser/wave pools, `EnemyContext`, `update()`.
- `EnemyRuntimeTypes.ts` (551L): `EnemyRuntime`, `EnemyContext`, `DamageOptions`, classifiers, math.
- `EnemySpawnerAndSnapshot.ts` (552L): Spawning, dynamic waves, teleport beacons, `toSnapshot`.
- `EnemyStatusSystem.ts` (339L): Timers, Volatile, Frost Matrix, Aegis expiry, poise regen, Acid DoT.
- `EnemyTelegraphSystem.ts` (539L): Telegraph scaling, unparryable rolls, wall raycasts, roller previews.
- `EnemyMobilitySystem.ts` (753L): Enemy physics, trap unstuck, jump pads, platform pathing, blink rects.
- `EnemyAntiAirSystem.ts` (428L): Melee LoS, graze danger rects, agile/heavy anti-air counter FSM.
- `EnemyCombatAndParry.ts` (711L): Damage scaling, wakeup hyperarmor, deflection, `applyPlayerAttack`, graze.
- `EnemyDamageSystem.ts` (813L): `damageEnemy`: shields, crits, poise/stagger breaks, hitstop, lightning.
- `EnemyOnHitAndDrops.ts` (662L): Pre-hit hooks (Spore/Ronin/Riot), pogo counter, Boss P2, drops.
- `EnemyProjectileSystem.ts` (743L): `spawnAcidPool` & `updateProjectiles` (projectiles, wells, hazards).
- `WastelandEnemies.ts` (19L): Barrel re-exporting Act 1 Wasteland AI (`Melee`/`Ranged`/`Special`).
- `WastelandEnemiesMelee.ts` (654L): Act 1 melee AI: `ScrapStalker`, `RiotEnforcer`, `VoltaicRoller`.
- `WastelandEnemiesRanged.ts` (465L): Act 1 ranged AI: `SniperDrone`, `AcidBomber`.
- `WastelandEnemiesSpecial.ts` (596L): Act 1 tactical AI: `PhaseAssassin` (blink), `AegisPylon` (links).
- `RefineryEnemies.ts` (731L): Act 2 Refinery AI: `SporeKamikaze`, `FlamePurifier`, `RailTurret`.
- `SpireEnemies.ts` (755L): Act 3 Spire AI: `CyberRonin`, `GravityWeaver`, `NecrotechMedibot`.
- `bosses/BossV09.ts` (969L): Act 1 Boss V-09 AI, sweeping laser, canopy discharge, leap slam.
- `bosses/BossChimera.ts` (693L): Act 2 Boss Chimera-04 AI, canisters, bio-core orbs, toxic leap.
- `bosses/BossSeraph.ts` (888L): Act 3 Boss Seraph-Prime AI, crescents, prism lasers, judgment, blinks.

### `src/assets/`
- `PixelUtils.ts` (185L): Offscreen canvas factory, `px`/`drawMatrix`, tint/sprite baking, PRNG.
- `EnemySprites.ts` (2048L): Procedural 32×32 enemy & 64×64 boss baker (`bakeAllEnemySprites`).
- `PlayerSprites.ts` (269L): Facade aggregating all 73 64×48 poses (`bakeAllPlayerPoses`).
- `SpriteBaker.ts` (137L): Thin `SpriteBaker` (`PlayerSpriteProvider`) facade -> `src/render/*`.
- `sprites/PlayerWeaponPrimitives.ts` (432L): Palette, `drawPixelLine`, `drawPlasmaKatana`, `drawRailHammer`, glints.
- `sprites/PlayerAnatomyPrimitives.ts` (534L): Samurai head/pauldron/thruster/scabbard/coat/limbs + weapon re-exports.
- `sprites/PlayerLocomotionSprites.ts` (799L): 9 sheathed + 9 drawn katana locomotion poses + `bakeDead`.
- `sprites/PlayerKatanaAttackSprites.ts` (5L): Barrel re-exporting katana `Combo`/`Directional`/`Charge` poses.
- `sprites/PlayerKatanaComboSprites.ts` (783L): Neon Blade 5-hit combo + `blade5Chiburi` poses.
- `sprites/PlayerKatanaDirectionalSprites.ts` (870L): Air slashes, 8-way dash-slash, vertical up/down + alt poses.
- `sprites/PlayerKatanaChargeSprites.ts` (783L): Morph slash, charge hold/run/air, 180° cleave, releases, sheathe.
- `sprites/PlayerHammerSprites.ts` (382L): 8 Rail Hammer locomotion poses + re-export of attack poses.
- `sprites/PlayerHammerAttackSprites.ts` (849L): Hammer 2-hit combo, air 360° spin/dive, morph slam, charge poses.

### `src/render/`
- `RenderCache.ts` (41L): Shared `CameraBoundsState` & zero-GC `WeakMap` `RenderTintCache`.
- `WorldTileBaker.ts` (404L): Room tile pass, parallax delegation, camera bounds tracking.
- `WorldTileTextures.ts` (545L): Offline 32×32 biome solid/one-way, pad, crumble, cracked, spike, door bakers.
- `WorldParallaxBaker.ts` (570L): Offline 3-biome 640×360 parallax baking & `renderParallaxBackground`.
- `InteractableRenderer.ts` (802L): Terminals, portals, 4-tier chests + rarity beacons, shops, pods, anvils.
- `InteractableSprites.ts` (496L): Offline procedural baking (`bakeInteractableSprites`) for interactables.
- `PlayerRenderer.ts` (541L): Body draw, charge rim/echoes, hammer spin ring, flask shimmer, tints.
- `PlayerAccessoryRenderer.ts` (514L): Pose/frame resolvers, visor ribbon, Verlet scarf renderer.
- `PlayerWeaponOverlayRenderer.ts` (475L): `renderPlayerWeaponExtensions` & 48ms `renderActiveParryFlash`.
- `EnemyRenderer.ts` (860L): Enemy/boss body draw & Codex portrait cache (`getEnemyPortraitDataUrl`).
- `EnemyCombatOverlays.ts` (662L): Wakeup, counter, riot shield, boss overdrive/stagger, parry, Seraph wings.
- `EnemyStatusOverlays.ts` (472L): Acid, mini HP/poise bar, elite aura, volatile, Aegis, anti-air, stagger.
- `TelegraphRenderer.ts` (784L): World telegraph dispatch, blink beacons, sniper aim, edge-clamped `!`.
- `TelegraphWorldRenderer.ts` (734L): `renderCountdownCircle`, dash trails, roller bounce, leap/gravity/dome.
- `ProjectileAndLaserRenderer.ts` (527L): `renderProjectile` (deflected/biocore/unparryable), `renderLaserBeam`, beacons.
- `ProjectileKindRenderers.ts` (577L): Core projectile renderers (`sniper_bolt`..`flame_jet`).
- `ProjectileSpecialRenderers.ts` (640L): Special/boss projectile renderers (`turret_plasma`..`orbital_pillar`).

### `src/vfx/` & `src/audio/`
- `src/vfx/ParticleSystem.ts` (5150L): Zero-GC pooled particles, afterimages, rings, ripples, cracks, bolts, EventBus.
- `src/vfx/SlashSmearRenderers.ts` (603L): Stateless `renderSlashes` (crescents + dispatch) & `renderSlashCuts`.
- `src/vfx/smears/SlashSmearPrimitives.ts` (161L): `SlashArc`/`SlashCut`, needle tables, module `Float32Array` buffers, fills.
- `src/vfx/smears/SlashBeamSmears.ts` (572L): Iai, dash, 8-way dash, charge Iai, rising column, combo-5 beams.
- `src/vfx/smears/SlashSpecialSmears.ts` (425L): Meteor, 360° spin ring, X-cross, half-moon cleave, hammer windmill.
- `src/vfx/PostFX.ts` (209L): `ChromaticAberrationFX` RGB channel split & impact flash post-FX.
- `src/vfx/TimeScaleController.ts` (237L): Hitstop freeze frames, parry/kill slow-mo curves, time scaling.
- `src/audio/SamplePlayer.ts` (227L): Preloaded WebAudio bank (`SFX_MANIFEST`) for `public/sfx/` clips.
- `src/audio/SynthAudio.ts` (255L): Thin acoustic facade (`AudioMixerController`, `suspend`/`resume`) & EventBus router.
- `src/audio/AudioMasteringGraph.ts` (453L): Bus routing, 10ms limiter, sidechain ducking, pause LPF, bg suspend/resume.
- `src/audio/AudioSynthPrimitives.ts` (226L): Stateless WebAudio voice, noise, FM, crackle & buffer helpers.
- `src/audio/OfflineImpactBaker.ts` (522L): Async `OfflineAudioContext` Round-Robin impact/parry/kill/IR baker.
- `src/audio/CyberBgmSequencer.ts` (522L): Lookahead adaptive Darksynth BGM (Hub/Explore/Battle/Combo/Boss P1–P2).
- `src/audio/PlayerCombatSfx.ts` (796L): Swings, hits, escalating parries, morph/charge sync, footsteps & wall-slide Foley.
- `src/audio/EnemyAndWorldSfx.ts` (607L): Mechanical telegraphs, enemy/boss strikes, core-overload kills & world SFX.
- `src/audio/UiSfx.ts` (103L): Dry tactical terminal UI nav, confirm, click & reroll cues.

### `src/ui/`
- `HighDpiOverlay.ts` (362L): Thin native-DPR HUD facade owning `HudOverlayState` -> `src/ui/hud/*`.
- `hud/HudDrawUtils.ts` (498L): HUD constants, `HudOverlayState`, vector primitives (`drawCyberBox`, icons).
- `hud/HudEventBindings.ts` (732L): EventBus -> HUD bindings, toasts, flawless banner, floating combat text.
- `hud/WorldDiegeticHud.ts` (865L): World-space dash/charge bars, charge gauge, interact pills, damage text.
- `hud/TopLeftStatusHud.ts` (791L): Top-left HP/shield/weapon/shard cluster, badges; re-exports widgets.
- `hud/TopLeftWidgetsHud.ts` (834L): Nano-Flask, Charge badge, Barrier, Capacitor, `[作弊·锁血]` & folded relics.
- `hud/ComboAndBossHud.ts` (808L): Action Combo gauge, Boss HP/stagger bar, lockdown & trial banners.
- `hud/ScreenBannersAndTelemetryHud.ts` (688L): Banners, toasts, minimap header/footer/BOSS tag, hints, telemetry, slow-mo.
- `Overlays.ts` (324L): Thin DOM modal facade (`nr-touch-only`, back hook) -> `src/ui/modals/*`.
- `overlays.css` (2542L): Cyber-Neon modal CSS, cheat confirm, touch-scroll & `max-height:520px` landscape rules.
- `modals/modalHelpers.ts` (249L): `OverlayHost`, modal option types, escaping, formatters, inline SVGs.
- `modals/TitleAndEndModal.ts` (428L): Title (`showTitle`, touch guide, settings CTA) & run-end (`cheatUsed` banner).
- `modals/PauseModal.ts` (601L): 3-tab pause (`系统设置`/`当前构筑`/`出招指南`), Q/E & LB/RB switching.
- `modals/SystemSettingsSection.ts` (548L): Shared audio/rumble/touch-scale/cheat settings card & title settings modal.
- `modals/CheatConfirmModal.ts` (186L): "菜就多练" cheat enable confirm & mid-run disable abort dialogs.
- `modals/ShopAndForgeModal.ts` (556L): Black Market shop (`showShop`) + rerolls; re-exports forge & relic modals.
- `modals/ForgeModal.ts` (317L): Weapon Forge & Charge Evolution Core modal (`showWeaponForge`).
- `modals/RelicChoiceModal.ts` (383L): Chest & relic 3-choice modal (`showRelicChoice`) + upgrade fallbacks.
- `modals/HubAndHeatModal.ts` (656L): Hub meta-upgrade terminal (`showHubTerminal`) & Heat selector.
- `modals/KeybindModal.ts` (625L): Grouped keyboard/mouse & clean capture-mode gamepad remapper (`showKeybindSettings`).
- `modals/CodexModal.ts` (323L): Holographic enemy & lore codex modal (`showCodex`).

---

## 3. Token-Saving Iron Rules & Anti-Rot Constitution

1. **No Blind Reads (>800L)**: Use Section 2 + grep to locate symbols, then read targeted line ranges only. Never dump large files (`Game.ts`, `Input.ts`, `types/game.ts`, `MapGenerator.ts`, `RoomTemplates.ts`, `EnemySprites.ts`, `ParticleSystem.ts`, `BuildSystem.ts`, `style.css`, `overlays.css`) in full.
2. **Hard Single-File Ceiling (≤900L)**: Never recreate >900L monoliths. Put new Bosses in `entities/enemies/bosses/`, enemies in `entities/enemies/`, modals in `ui/modals/`, HUD widgets in `ui/hud/`, data in `data/`, audio in `audio/`, renderers in `render/`. Keep thin facades (`Config.ts`, `Player.ts`, `Enemies.ts`, `PlayerSprites.ts`, `SpriteBaker.ts`, `SynthAudio.ts`, `Overlays.ts`, `HighDpiOverlay.ts`).
3. **Audio & Art Asset Policy**: Add new SFX to `public/sfx/` via `SFX_MANIFEST` (`SamplePlayer.ts`) or modular `src/audio/*`; keep procedural sprites split under `src/assets/sprites/`.
4. **Core Engine Invariants**:
   - **Instant-Press Key Sync**: Any new instant-press key MUST be wired in (1) `KeybindDefaults.ts` + `Input.ts` (lossless migration), (2) `TouchControls.ts`, and (3) `Game.ts` `hitstopInputCarry`.
   - **Single UI Architecture**: Maintain ONLY `HighDpiOverlay` (`src/ui/hud/*`) and DOM `Overlays` (`src/ui/modals/*` + `overlays.css`). Never resurrect `HUD.ts` or runtime `<style>` injection.
   - **Zero Per-Frame Render/VFX/Audio Allocations**: Never allocate offscreen `Canvas`es or large arrays per frame; use startup baking, `WeakMap` caches, object pools, and module `Float32Array` buffers.
5. **Handbook Sync**: Any module add/move/rename/delete under `neon-remnant/src/` MUST update `AGENTS.md` (`< 16 KB`).
