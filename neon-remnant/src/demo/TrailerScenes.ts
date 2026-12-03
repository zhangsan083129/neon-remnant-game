import { COMBAT, FLASK_CONFIG, PALETTE } from '../core/Config';
import type {
  ActNumber,
  EnemySpawnPoint,
  MetaSaveData,
  OverclockHeatLevel,
  WeaponModId,
} from '../types/game';
import type { TrailerBotMode } from './TrailerCombatBot';
import type { TrailerGameAccess } from './TrailerTypes';

export interface SceneSpec {
  id: string;
  filename: string;
  kicker: string;
  title: string;
  subtitle: string;
  accent: string;
  act: ActNumber;
  heat: OverclockHeatLevel;
  blueprintId: string;
  useWorldBossRoom?: boolean;
  durationSec: number;
  botMode: TrailerBotMode;
  spawnPos: { x: number; y: number };
  setupBuild: (access: TrailerGameAccess) => void;
  spawns?: EnemySpawnPoint[];
  bossSetup?: {
    maxHpMult?: number;
    hpRatio: number;
    forcePhase2: boolean;
    staggerRatio: number;
    poiseRatio: number;
    forcePattern?: number;
    stateTimer?: number;
  };
}

const DEMO_META: MetaSaveData = {
  version: 2,
  shards: 1200,
  unlockedAbilities: ['thruster_jump', 'phase_dash'],
  upgrades: { max_hp: 3, base_atk: 3, start_shards: 2, max_shield: 2, nano_heal: 2, market_vip: 2 },
  bestDepth: 12,
  bestAct: 3,
  bossDefeatedCount: 6,
  totalRuns: 18,
  totalKills: 420,
  heatLevel: 2,
  highestHeatCleared: 3,
  codex: { enemyKills: {}, discoveredEnemies: [], discoveredRelics: [], discoveredSynergies: [] },
};

function resetAndGrantBuild(
  access: TrailerGameAccess,
  opts: {
    relics: Array<[string, number]>;
    weaponMods: WeaponModId[];
    bladeLv: number;
    hammerLv: number;
    shards: number;
    fullGod?: boolean;
  },
): void {
  const { build, player } = access;
  build.resetForRun(DEMO_META);

  if (opts.fullGod) {
    build.grantFullCheatBuild();
  } else {
    for (const [id, stacks] of opts.relics) {
      for (let i = 0; i < stacks; i++) build.addRelic(id);
    }
    for (const mod of opts.weaponMods) build.applyWeaponMod(mod);
    for (let i = 1; i < opts.bladeLv; i++) build.upgradeWeapon('neon_blade');
    for (let i = 1; i < opts.hammerLv; i++) build.upgradeWeapon('rail_hammer');
  }

  const mods = build.getComputedModifiers(1, opts.shards);
  player.resetForRun({
    maxHp: COMBAT.PLAYER_BASE_HP + mods.maxHpBonus,
    maxShield: COMBAT.PLAYER_BASE_SHIELD_CAP + mods.maxShieldBonus,
    unlockedAbilities: ['thruster_jump', 'phase_dash'],
    shards: opts.shards,
  });
  // Silent 1HP safety net: zero `[作弊·锁血]` badge or lock floating text
  player.setCheatUndying(true, true);
  access.syncPlayerBuildStats();

  const snap = player.getSnapshot();
  player.heal(snap.maxHp * 2);
  if (snap.maxShield > 0) player.addShield(Math.round(snap.maxShield * 0.85));
  player.refillFlask(FLASK_CONFIG.maxCharges, 'reset');
}

export const TRAILER_SCENES: readonly SceneSpec[] = [
  {
    id: 'act1',
    filename: '01_废土居合弹反.mp4',
    kicker: 'ACT 01 // RUST WASTELAND RELAY',
    title: '废土疾风 · 极限弹反与居合五连',
    subtitle: '48ms 精准弹幕偏折  ·  八向相位瞬斩  ·  超频断空绝闪与振血收刀',
    accent: PALETTE.NEON_CYAN,
    act: 1,
    heat: 2,
    blueprintId: 'combat_sniper_gantry',
    durationSec: 12.5,
    botMode: 'act1_katana',
    spawnPos: { x: 416, y: 384 },
    setupBuild: (access) => {
      resetAndGrantBuild(access, {
        relics: [
          ['deflect_prism', 2],
          ['monomolecular_edge', 2],
          ['dash_arc', 2],
          ['phase_reload', 1],
          ['crit_chain', 1],
          ['kill_shield', 2],
          ['phase_barrier', 1],
        ],
        weaponMods: ['blade_phantom_wave'],
        bladeLv: 2,
        hammerLv: 1,
        shards: 340,
      });
    },
    spawns: [
      { type: 'scrap_stalker', x: 326, y: 416, wave: 1 },
      { type: 'scrap_stalker', x: 518, y: 416, wave: 1 },
      { type: 'sniper_drone', x: 245, y: 204, wave: 1 },
      { type: 'sniper_drone', x: 640, y: 204, wave: 1 },
      { type: 'sniper_drone', x: 556, y: 274, wave: 1 },
      { type: 'acid_bomber', x: 292, y: 320, wave: 1 },
      { type: 'scrap_stalker', x: 356, y: 416, wave: 2 },
      { type: 'scrap_stalker', x: 540, y: 416, wave: 2 },
      { type: 'sniper_drone', x: 260, y: 200, wave: 2 },
      { type: 'sniper_drone', x: 628, y: 200, wave: 2 },
      { type: 'acid_bomber', x: 560, y: 320, wave: 2 },
      { type: 'phase_assassin', x: 452, y: 416, wave: 2 },
    ],
  },
  {
    id: 'act2',
    filename: '02_空战重锤破盾.mp4',
    kicker: 'ACT 02 // BIO-ACID REFINERY',
    title: '生化炼狱 · 空战踩头与重锤破盾',
    subtitle: '立体下劈踩头弹跳  ·  切武变形跃砸碎盾  ·  空中 360° 回旋陨星落雷',
    accent: PALETTE.ACID_GREEN,
    act: 2,
    heat: 2,
    blueprintId: 'refinery_turret_catwalk',
    durationSec: 12.5,
    botMode: 'act2_aerial_hammer',
    spawnPos: { x: 256, y: 352 },
    setupBuild: (access) => {
      resetAndGrantBuild(access, {
        relics: [
          ['pogo_thruster', 2],
          ['sky_dancer', 2],
          ['morph_link', 2],
          ['heavy_aftershock', 2],
          ['thunder_fuse', 2],
          ['poise_breaker', 2],
          ['titan_plating', 1],
          ['hyper_capacitor', 2],
          ['charge_evolution_core', 1],
        ],
        weaponMods: ['hammer_plasma_wake', 'hammer_orbital_strike', 'hammer_aegis_charge'],
        bladeLv: 2,
        hammerLv: 2,
        shards: 680,
      });
    },
    spawns: [
      { type: 'riot_enforcer', x: 432, y: 384, wave: 1, eliteAffix: 'overclocked' },
      { type: 'riot_enforcer', x: 590, y: 384, wave: 1 },
      { type: 'spore_kamikaze', x: 352, y: 384, wave: 1 },
      { type: 'spore_kamikaze', x: 506, y: 384, wave: 1 },
      { type: 'flame_purifier', x: 320, y: 288, wave: 1 },
      { type: 'flame_purifier', x: 528, y: 224, wave: 1 },
      { type: 'riot_enforcer', x: 448, y: 384, wave: 2, eliteAffix: 'volatile' },
      { type: 'flame_purifier', x: 332, y: 384, wave: 2 },
      { type: 'flame_purifier', x: 564, y: 384, wave: 2 },
      { type: 'spore_kamikaze', x: 400, y: 288, wave: 2 },
      { type: 'rail_turret', x: 204, y: 160, wave: 2 },
    ],
  },
  {
    id: 'act3',
    filename: '03_首领擦弹破韧.mp4',
    kicker: 'ACT 03 // ARBITER OVERDRIVE',
    title: '巨兽交锋 · 激光擦弹与首领破韧',
    subtitle: '相位偏导穿波无伤擦弹  ·  二阶 180° 半月重奏斩轰碎韧性  ·  S 级连击暴走',
    accent: PALETTE.NEON_AMBER,
    act: 1,
    heat: 3,
    blueprintId: 'boss_arena_v09',
    useWorldBossRoom: true,
    durationSec: 14.0,
    botMode: 'act3_boss_stagger',
    spawnPos: { x: 224, y: 352 },
    setupBuild: (access) => {
      resetAndGrantBuild(access, {
        relics: [
          ['phase_barrier', 2],
          ['phase_reload', 2],
          ['hyper_capacitor', 2],
          ['monomolecular_edge', 3],
          ['neural_surge', 2],
          ['poise_breaker', 2],
          ['deflect_prism', 2],
          ['crit_overdrive', 2],
          ['crit_chain', 2],
          ['dash_arc', 2],
          ['charge_evolution_core', 1],
        ],
        weaponMods: ['blade_phantom_wave', 'blade_crimson_iai', 'blade_twin_crescent'],
        bladeLv: 2,
        hammerLv: 2,
        shards: 1120,
      });
    },
    bossSetup: {
      maxHpMult: 3.65,
      hpRatio: 0.98,
      forcePhase2: true,
      staggerRatio: 0.66,
      poiseRatio: 0.32,
      forcePattern: 3,
      stateTimer: 0.28,
    },
  },
  {
    id: 'act4',
    filename: '04_炽天使满月终局.mp4',
    kicker: 'FINAL ACT // SERAPH-PRIME APEX',
    title: '天穹终局 · 三阶次元满月神装暴走',
    subtitle: '四大共鸣全开  ·  双联交叉裂风巨浪  ·  双满月赤红次元斩与双轨道落雷柱',
    accent: PALETTE.SPIRE_CRIMSON,
    act: 3,
    heat: 3,
    blueprintId: 'boss_arena_seraph',
    useWorldBossRoom: true,
    durationSec: 14.5,
    botMode: 'act4_seraph_god',
    spawnPos: { x: 232, y: 384 },
    setupBuild: (access) => {
      resetAndGrantBuild(access, {
        relics: [],
        weaponMods: [],
        bladeLv: 3,
        hammerLv: 3,
        shards: 2880,
        fullGod: true,
      });
    },
    bossSetup: {
      maxHpMult: 24.0,
      hpRatio: 0.98,
      forcePhase2: true,
      staggerRatio: 0.44,
      poiseRatio: 0.5,
      stateTimer: 0.2,
    },
  },
];
