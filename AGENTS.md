# NEON REMNANT (霓虹残响) — Architecture & Engineering Handbook

## 1. Overview & Commands

2D cyber-samurai action-roguelite (**TypeScript 5.7** `strict` + `isolatedModules` + ESM, **Vite 6**, zero runtime deps). Source root: `neon-remnant/src/` (640×360 pixel canvas + native-DPR `HighDpiOverlay` HUD + DOM `Overlays`).

- **Typecheck / Build / Dev**: `cd neon-remnant && npm run typecheck` | `npm run build` | `npm run dev` | `npm run trailer`
- **Packaging (v1.1.0)**: `npm run icons` | `npm run dist:win` | `npm run dist:linux` | `npm run cap:sync` (Electron + Capacitor)
- **Windows PowerShell**: Use `npm.cmd` / `npx.cmd` (`;` on PS 5.1). Always use `import type` / `export type` (`isolatedModules`).

---

## 2. Module Quick-Reference (`neon-remnant/src/`, 132 files)

### `src/`, `src/types/`, `src/combat/`, `src/demo/`
- `src/main.ts` (20L): Boot entry; mounts `Game`; lazy `?trailer=1` `TrailerDirector` import.
- `src/vite-env.d.ts` (1L): Vite `import.meta.env` type reference.
- `src/Game.ts` (3880L): Main loop, FSM, cheat mode, Act gating, `hitstopInputCarry`, `attachTrailerHook`.
- `src/style.css` (1083L): Full-viewport `#touch-controls`/`#ui-overlay` safe-area layout, swap-CD ring, scaling.
- `src/types/game.ts` (2418L): Shared types, snapshots (`cheatUndying`, swap CD), `TileType`, combat/run/UI contracts.
- `src/combat/Physics.ts` (674L): Tile AABB collision (`moveBody`), one-way platforms, tile queries.
- `src/demo/TrailerTypes.ts` (99L): Trailer hook, `TrailerGameAccess`, clip marker & IPC bridge contracts.
- `src/demo/TrailerRecorder.ts` (338L): 1080p60 3× composite canvas, scanlines, glitch cuts, 2.8s outro, `MediaRecorder`.
- `src/demo/TrailerScenes.ts` (266L): 4-act trailer build/arena/boss/wave presets & silent undying setup.
- `src/demo/TrailerCombatBot.ts` (547L): 60Hz Cyber-Samurai AI (48ms deflect, 8-way dash-slash, pogo, morph, Lv.1–3 charge).
- `src/demo/TrailerDirector.ts` (319L): 4-act trailer orchestrator, audio-ready wait, clip markers & export trigger.

### `src/core/`
- `Config.ts` (523L): Core display/physics/combo/deflect/AI/juice/pose constants + `src/data/*` facade.
- `EventBus.ts` (72L): Typed pub/sub `EventBus` (`GameEventName`) decoupling gameplay/VFX/audio/HUD.
- `Input.ts` (2207L): Keyboard/mouse/gamepad polling, mobile haptics, `touchScale`, keybind migration.
- `TouchControls.ts` (755L): Mobile stick, `--tc-scale`, swap-CD ring & buttons (`VirtualTouchInput`).
- `ViewportMapper.ts` (164L): 640×360 <-> DPR coordinate mapper for `HighDpiOverlay`.

### `src/data/`
- `PaletteAndCombatData.ts` (411L): `PALETTE`, `COMBAT`, soft-cap dmg, swap/charge/flask/barrier tuning.
- `BiomesAndHeatData.ts` (111L): 3-act `BIOME_DEFS`/`ACT_TO_BIOME` & `OVERCLOCK_HEAT_DEFS`.
- `EconomyAndChestsData.ts` (309L): 4-tier `CHEST_TIER_DEFS`, `ACT_DEPTH_SCALING`, rerolls, `ECONOMY`.
- `EnemiesAndCodexData.ts` (450L): 16 enemy/boss `ENEMY_STATS`, `ENEMY_CODEX_META`, `ELITE_AFFIX_DEFS`.
- `KeybindDefaults.ts` (180L): Keybind storage key, reserved keys, mouse codes, actions & presets.
- `RelicsAndSynergiesData.ts` (364L): 28 relics (`RELIC_POOL`) & 4 dual synergies (`RELIC_SYNERGIES`).
- `WeaponsAndModsData.ts` (263L): `WEAPON_BALANCE` (cap Lv.4), `WEAPON_DEFS`, forge `WEAPON_MOD_POOL`.

### `src/roguelike/` & `src/world/`
- `src/roguelike/BuildSystem.ts` (787L): Run build, stack diminishing, crit caps, Act charge gate, cheat build.
- `src/roguelike/BuildOffersAndPools.ts` (486L): Chest/altar/shop/forge offer rolling, Act II+ gates & rerolls.
- `src/roguelike/MetaSave.ts` (624L): `localStorage` persistence (`SAVE_VERSION`), `META_UPGRADES`, unlocks.
- `src/world/Camera.ts` (189L): Lookahead camera, room clamping, trauma screen shake.
- `src/world/MapGenerator.ts` (2102L): 3-act node graph, room instantiation, lockdowns, wave/chest spawns.
- `src/world/Minimap.ts` (838L): 158×100 fog-of-war minimap, current-room reticle, oversized Boss node & fog beacon.
- `src/world/RoomTemplates.ts` (1600L): ASCII `ROOM_BLUEPRINTS` & validator across all 3 biomes.

### `src/entities/`
- `MotionJuice.ts` (244L): `SquashSpring2D` spring & 7-node `VerletScarf` physics solver.
- `Player.ts` (794L): Thin `Player` facade: `update()`, 1.2s/2.5s swap CD & attack-only morph, `getSnapshot()`.
- `Enemies.ts` (8L): Compatibility facade re-exporting `EnemyManager` & runtime types.

### `src/entities/player/`
- `PlayerAttackDefs.ts` (388L): Static attack step tables, `PlayerUpdateContext`, shared constants.
- `PlayerState.ts` (604L): Runtime fields (`cheatUndying`, swap CD, ICDs, up-slash chain), physics, reset.
- `PlayerMovementSystem.ts` (789L): 8-way dash, jump gravity, drop-through, wall slide/jump, pads.
- `PlayerCombatAndCharge.ts` (640L): Combat FSM (`updateCombat`), `triggerPogoBounce` (1.2s ICD), exports.
- `PlayerAttackExecution.ts` (602L): `beginAttack`/`DashSlash`/`Morph`, up-slash cadence, follow-ups.
- `PlayerAttackActivation.ts` (617L): Active hitbox activation (`activateAttackFrames`) & hammer FX.
- `PlayerChargeAndUltimate.ts` (741L): Moving charge (min floor, 0.65s CD), Lv.1–3 release, hammer air spin.
- `PlayerHitboxAndProjectiles.ts` (846L): Hitbox sync, ground probes, secondary-proc echoes/waves/pillars.
- `PlayerComboAndResources.ts` (802L): Nano-Flask, Combo (1.22x cap), Capacitor, 1 HP cheat lock, barrier.
- `PlayerAnimAndJuice.ts` (710L): Auto-sheathe FSM, lean/tilt, dead update, 73-pose map, afterimages.
- `PlayerScarfAndVisor.ts` (311L): Neck/visor pose anchors, 6-point visor ribbon, Verlet scarf step.

### `src/entities/enemies/`
- `EnemyManager.ts` (779L): Orchestrator: enemy/proj/laser/wave pools, thunder ICD, `EnemyContext`.
- `EnemyRuntimeTypes.ts` (561L): `EnemyRuntime` (hitstun chain), `EnemyContext`, `DamageOptions`.
- `EnemySpawnerAndSnapshot.ts` (554L): Spawning, dynamic waves, teleport beacons, `toSnapshot`.
- `EnemyStatusSystem.ts` (353L): Timers, hitstun decay, Volatile, Frost, Aegis, poise regen, Acid DoT.
- `EnemyTelegraphSystem.ts` (539L): Telegraph scaling, unparryable rolls, raycasts, roller previews.
- `EnemyMobilitySystem.ts` (753L): Enemy physics, trap unstuck, jump pads, platform pathing, blinks.
- `EnemyAntiAirSystem.ts` (427L): Melee LoS, overlap-safe danger rects, anti-air counter FSM.
- `EnemyCombatAndParry.ts` (730L): Damage scaling, universal/anti-air wakeup hyperarmor, deflect, graze.
- `EnemyDamageSystem.ts` (806L): `damageEnemy`: soft-cap pool, secondary procs, light/heavy poise breaks.
- `EnemyOnHitAndDrops.ts` (810L): Pre-hit hooks, pogo counter, poise nova, thunder ICD, Boss P2, drops.
- `EnemyProjectileSystem.ts` (748L): `spawnAcidPool` & `updateProjectiles` (projectiles, wells, hazards).
- `WastelandEnemies.ts` (18L): Barrel re-exporting Act 1 Wasteland AI (`Melee`/`Ranged`/`Special`).
- `WastelandEnemiesMelee.ts` (687L): Act 1 melee: `ScrapStalker`, `RiotEnforcer` (overlap-safe), `VoltaicRoller`.
- `WastelandEnemiesRanged.ts` (475L): Act 1 ranged: `SniperDrone`, `AcidBomber` (close-range lob).
- `WastelandEnemiesSpecial.ts` (595L): Act 1 tactical: `PhaseAssassin` (blink), `AegisPylon` (links).
- `RefineryEnemies.ts` (746L): Act 2 Refinery: `SporeKamikaze`, `FlamePurifier` (overlap-safe), `RailTurret`.
- `SpireEnemies.ts` (754L): Act 3 Spire: `CyberRonin`, `GravityWeaver`, `NecrotechMedibot`.
- `bosses/BossV09.ts` (646L): Act 1 Boss V-09 FSM, slash/discharge; re-exports `BossV09Attacks`.
- `bosses/BossV09Attacks.ts` (345L): Boss V-09 pattern selector, sweeping laser & leap slam.
- `bosses/BossChimera.ts` (692L): Act 2 Boss Chimera-04 AI, canisters, bio-core orbs, toxic leap.
- `bosses/BossSeraph.ts` (886L): Act 3 Boss Seraph-Prime AI, crescents, prism lasers, judgment, blinks.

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
- `src/audio/SamplePlayer.ts` (237L): Preloaded WebAudio bank (`SFX_MANIFEST`) + `waitUntilReady()`.
- `src/audio/SynthAudio.ts` (282L): Acoustic facade, `createCaptureAudioStream()`, `waitForAudioReady()`, EventBus router.
- `src/audio/AudioMasteringGraph.ts` (487L): Bus routing, 10ms limiter, ducking, pause LPF, `createCaptureAudioStream()`.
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
- `hud/TopLeftStatusHud.ts` (825L): Top-left HP/shield/weapon (swap CD bar)/shard cluster; re-exports widgets.
- `hud/TopLeftWidgetsHud.ts` (834L): Nano-Flask, Charge badge, Barrier, Capacitor, `[作弊·锁血]` & folded relics.
- `hud/ComboAndBossHud.ts` (808L): Action Combo gauge, Boss HP/stagger bar, lockdown & trial banners.
- `hud/ScreenBannersAndTelemetryHud.ts` (688L): Banners, toasts, minimap header/footer/BOSS tag, hints, telemetry, slow-mo.
- `Overlays.ts` (324L): Thin DOM modal facade (`nr-touch-only`, back hook) -> `src/ui/modals/*`.
- `overlays.css` (2542L): Cyber-Neon modal CSS, cheat confirm, touch-scroll & `max-height:520px` landscape rules.
- `modals/modalHelpers.ts` (249L): `OverlayHost`, modal option types, escaping, formatters, inline SVGs.
- `modals/TitleAndEndModal.ts` (428L): Title (`showTitle`, touch guide, settings CTA) & run-end (`cheatUsed` banner).
- `modals/PauseModal.ts` (613L): 3-tab pause (`系统设置`/`当前构筑` + live stats/`出招指南`), Q/E & LB/RB switching.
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

1. **No Blind Reads (>800L)**: Use Section 2 + grep, then read targeted ranges only. Never dump >800L files (`Game.ts`, `Input.ts`, `types/game.ts`, `MapGenerator.ts`, `RoomTemplates.ts`, `EnemySprites.ts`, `ParticleSystem.ts`, `style.css`, `overlays.css`).
2. **Single-File Ceiling (≤900L)**: Never create >900L monoliths. Place new modules under `entities/enemies[/bosses]/`, `ui/modals/`, `ui/hud/`, `data/`, `audio/`, `render/`, `demo/`. Keep thin facades (`Config.ts`, `Player.ts`, `Enemies.ts`, `PlayerSprites.ts`, `SpriteBaker.ts`, `SynthAudio.ts`, `Overlays.ts`, `HighDpiOverlay.ts`).
3. **Audio & Art Assets**: Add SFX to `public/sfx/` via `SFX_MANIFEST` or `src/audio/*`; split sprites under `src/assets/sprites/`.
4. **Engine Invariants**:
   - **Instant-Press Keys**: Wire in `KeybindDefaults.ts` + `Input.ts`, `TouchControls.ts`, and `Game.ts` `hitstopInputCarry`.
   - **Single UI Architecture**: Use ONLY `HighDpiOverlay` (`src/ui/hud/*`) + DOM `Overlays` (`src/ui/modals/*` + `overlays.css`).
   - **Zero Per-Frame Allocations**: No per-frame `Canvas` or large array allocations; use baking, `WeakMap`, pools & `Float32Array`.
5. **Handbook Sync**: Any module add/move/rename/delete under `neon-remnant/src/` MUST update `AGENTS.md` (`< 16 KB`).
