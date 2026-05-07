import type { FruitType, WeaponType, EnemyType } from "./types";

export const CELL = 25;
export const CANVAS_SIZE = 650;
export const COLS = CANVAS_SIZE / CELL;
export const ROWS = CANVAS_SIZE / CELL;
// Snake tick interval in ms. 50% slower than original 150 — gives players more
// time to read the field and make tactical choices instead of twitch reactions.
// Wave-scaled minimum: max(75, 225 - (wave-1)*8) → wave 10 = 153ms.
export const BASE_SPEED = 225;

// Per-wave route progress (in cells of convoy advance) needed to clear the
// wave by escort completion alone. With CONVOY_SCROLL_MS=850, ~16 cells = ~14s
// of unbroken forward motion — fast enough to feel like a destination, slow
// enough that combat still resolves before route ends.
export const WAVE_ROUTE_LENGTH = 16;
export const MAX_WAVES = 10;
export const BUFF_DURATION = 5000;
export const PLAYER_MAX_HEALTH = 4;
export const NEST_MAX_HEALTH = 24;
export const CONVOY_SCROLL_MS = 850;
export const ROUTE_GOAL_CELLS = 160;
export const WEAPON_DROP_CHANCE = 0.14;
export const POWER_DROP_CHANCE = 0.14;
export const BARRIER_HP = 7;
export const ENEMY_TOWER_HP = 9;
export const ENEMY_TOWER_FIRE_RATE = 1400;
export const ENEMY_TOWER_LIMIT = 5;

// ============================================================
// TERRAIN
// ============================================================

/** Cols at the left of the arena that are always carved walkable at wave start
 *  (player + nest spawn pocket). */
export const STARTING_POCKET_COLS = 12;
/** Base density of filled cells (0..1). Tuned LOW so the arena reads as mostly
 *  open underground with strategic dirt patches — the original combat loop is
 *  the focus, terrain is environment + occasional tactical cover. */
export const TERRAIN_SOFT_DENSITY = 0.25;
/** Nest-band density multiplier. ~1.0 = standard density (no special pressure
 *  at the front since the convoy plows through soft cells automatically). */
export const NEST_ROW_DENSITY_MULT = 1.0;
/** Outer-row density multiplier (corridors + cover). */
export const OUTER_ROW_DENSITY_MULT = 0.4;
/** Chance that a generated crystal gets a stationary Waechter guard nearby. */
export const POI_GUARD_CHANCE = 0.55;
/** Soft cells have a small chance of buried fruit/weapon — restores the
 *  "every dig is a question" pillar. Crystals stay rare so they read as
 *  landmarks rather than constants. */
export const BURIED_FRUIT_CHANCE = 0.05;
export const BURIED_WEAPON_CHANCE = 0.02;
/** Chance that a soft cell is upgraded to a glowing crystal (visible loot).
 *  Lowered so crystals feel like landmarks (~7/wave instead of ~20). */
export const CRYSTAL_CHANCE = 0.008;
/** Of crystals, share that contain fruit (red glow) vs weapons (purple glow). */
export const CRYSTAL_FRUIT_SHARE = 0.45;

// Chew costs in snake ticks. 1 tick ≈ state.speed ms (225ms base → 153ms wave 10).
// Hard at 30 ticks = 6.75s base / 4.6s late — costly but no longer a softlock
// vector under death wall pressure (was 50/11.25s).
export const CHEW_TICKS_SOFT = 5;
export const CHEW_TICKS_MEDIUM = 15;
export const CHEW_TICKS_HARD = 30;
export const CHEW_TICKS_CRYSTAL = 8;

// Hardness tier colors — distinct so the player reads danger at a glance.
// SOFT_COLOR / SOFT_HIGHLIGHT defined above (brown earth).
export const MEDIUM_COLOR = "#3a3242";
export const MEDIUM_HIGHLIGHT = "#5a4f5e";
export const HARD_COLOR = "#262630";
export const HARD_HIGHLIGHT = "#404050";
export const BEDROCK_COLOR = "#0a0a14";
export const BEDROCK_HIGHLIGHT = "#1c1c28";
export const BEDROCK_SPARK = "#5566aa";

/** Crystal weapon-variant glow. */
export const CRYSTAL_WEAPON_COLOR = "#a86bff";
/** Crystal fruit-variant glow. */
export const CRYSTAL_FRUIT_COLOR = "#ff5577";

// Per-tier appearance ratios used by the column generator. Nest band intentionally
// excludes hard/bedrock so the convoy can ALWAYS clear a path with effort.
// Within the "filled" share of a column, rolls are made in this order: crystal,
// then bedrock, then hard, then medium, with the rest as soft.
export const TIER_BEDROCK_OUTER = 0.08;
export const TIER_HARD_OUTER = 0.16;
export const TIER_MEDIUM_OUTER = 0.28;
export const TIER_HARD_MID = 0.07;
export const TIER_MEDIUM_MID = 0.22;
export const TIER_MEDIUM_NEST = 0.0; // nest band: soft + crystal only
export const TIER_HARD_NEST = 0.0;
export const TIER_BEDROCK_NEST = 0.0;

// ============================================================
// DEATH WALL
// ============================================================

/** Death wall ticks right (toward core) every N ms when convoy is stalled.
 *  Tightened from 2400 — old wave-4 first-engagement was too gentle. */
export const DEATH_WALL_ADVANCE_MS = 1800;
/** Initial column position of the death wall (off-screen left). */
export const DEATH_WALL_START_X = -3;
/** Maximum cells the wall can recede past the left edge (don't let it stack infinitely). */
export const DEATH_WALL_MIN_X = -4;
/** Damage dealt to a snake segment that touches the wall. */
export const DEATH_WALL_SNAKE_DMG = 1;
/** Damage dealt to the core when the wall reaches it. */
export const DEATH_WALL_CORE_DMG = 4;
/** Visual color of the death wall. */
export const DEATH_WALL_COLOR = "#ff0033";
export const DEATH_WALL_GLOW = "#ff5577";
/** Soft-cell tile color base. */
export const SOFT_COLOR = "#3a261a";
export const SOFT_HIGHLIGHT = "#5a3924";
export const CRYSTAL_COLOR = "#a86bff";

export const FRUITS: FruitType[] = [
  { name: "Apfel", points: 1, color: "#ff3344", effect: null, chance: 0.28 },
  {
    name: "Banane",
    points: 1,
    color: "#ffe033",
    effect: "speedUp",
    chance: 0.08,
    desc: "Schnell!",
  },
  {
    name: "Traube",
    points: 3,
    color: "#aa44ff",
    effect: "bonus",
    chance: 0.05,
    desc: "+3!",
  },
  { name: "Orange", points: 2, color: "#ff8800", effect: null, chance: 0.18 },
  {
    name: "Kirsche",
    points: 1,
    color: "#cc0033",
    effect: "growOne",
    chance: 0.06,
    desc: "+1 Block",
  },
  {
    name: "Zitrone",
    points: 1,
    color: "#eedd00",
    effect: "slowDown",
    chance: 0.13,
    desc: "Langsam!",
  },
  {
    name: "Blaubeere",
    points: 1,
    color: "#3366ff",
    effect: "shrink",
    chance: 0.1,
    desc: "Schrumpf!",
  },
  {
    name: "Wassermelone",
    points: 2,
    color: "#33cc44",
    effect: "grow",
    chance: 0.05,
    desc: "Wachstum!",
  },
  {
    name: "Herz",
    points: 0,
    color: "#ff4488",
    effect: "heal",
    chance: 0.03,
    desc: "+3 Heal",
  },
];

// Normalize chances
const totalChance = FRUITS.reduce((s, f) => s + f.chance, 0);
FRUITS.forEach((f) => (f.chance /= totalChance));

export const WEAPONS: WeaponType[] = [
  {
    name: "Erbse",
    color: "#66ff66",
    glow: "#22cc22",
    range: 4,
    damage: 1,
    rateMs: 300,
    projSpeed: 7,
    projSize: 3,
    segSize: 1,
    targetPriority: "enemy",
  },
  {
    name: "Doppel",
    color: "#88ff44",
    glow: "#55cc22",
    range: 4,
    damage: 1,
    rateMs: 250,
    projSpeed: 7,
    projSize: 3,
    segSize: 1,
    double: true,
    targetPriority: "enemy",
  },
  {
    name: "Laser",
    color: "#ff4444",
    glow: "#ff0000",
    range: 8,
    damage: 2,
    rateMs: 600,
    projSpeed: 12,
    projSize: 2,
    segSize: 2,
    pierce: true,
    targetPriority: "barrier",
  },
  {
    name: "Kanone",
    color: "#ff8800",
    glow: "#ff6600",
    range: 5,
    damage: 5,
    rateMs: 1100,
    projSpeed: 5,
    projSize: 6,
    segSize: 3,
    splash: 1.5,
    targetPriority: "barrier",
  },
  {
    name: "Frost",
    color: "#44ddff",
    glow: "#00aaff",
    range: 5,
    damage: 1,
    rateMs: 450,
    projSpeed: 6,
    projSize: 4,
    segSize: 1,
    slow: true,
    targetPriority: "enemy",
  },
  {
    name: "Rakete",
    color: "#ff44ff",
    glow: "#cc00cc",
    range: 9,
    damage: 6,
    rateMs: 1800,
    projSpeed: 4,
    projSize: 7,
    segSize: 4,
    splash: 2.0,
    homing: true,
    targetPriority: "barrier",
  },
  {
    name: "Blitz",
    color: "#ffff00",
    glow: "#cccc00",
    range: 4,
    damage: 2,
    rateMs: 300,
    projSpeed: 14,
    projSize: 2,
    segSize: 2,
    chain: 2,
    targetPriority: "enemy",
  },
  {
    name: "Flamme",
    color: "#ff6622",
    glow: "#ff4400",
    range: 3,
    damage: 1,
    rateMs: 80,
    projSpeed: 5,
    projSize: 3,
    segSize: 2,
    dot: true,
    targetPriority: "enemy",
  },
];

export const EVIL_UNICORN_BOSS: EnemyType = {
  name: "Nacht-Einhorn",
  hp: 60,
  speed: 0.22,
  color: "#4b157d",
  size: 3.1,
  score: 16,
  shoots: true,
  fireRateMs: 900,
  projDmg: 2,
};

// Layer tags drive terrain interaction:
//  - 'walker': pathfinds via flow field through walkable cells (slides on dirt)
//  - 'flyer':  ignores terrain, lerps straight toward the core
// Phasing enemies (Geist) are flyers — they ignore both walls and terrain.
export const ENEMY_TYPES: EnemyType[] = [
  {
    name: "Kriecher",
    hp: 2,
    speed: 1.0,
    color: "#ff2266",
    size: 0.7,
    score: 1,
    layer: "walker",
  },
  {
    name: "Schuetze",
    hp: 3,
    speed: 0.5,
    color: "#ff8822",
    size: 0.8,
    score: 2,
    shoots: true,
    fireRateMs: 1800,
    projDmg: 1,
    layer: "walker",
  },
  {
    name: "Panzer",
    hp: 8,
    speed: 0.3,
    color: "#aa22ff",
    size: 1.1,
    score: 3,
    layer: "walker",
  },
  {
    name: "Schwarm",
    hp: 1,
    speed: 1.6,
    color: "#ff44aa",
    size: 0.45,
    score: 1,
    layer: "flyer",
  },
  {
    name: "Riese",
    hp: 20,
    speed: 0.2,
    color: "#cc0044",
    size: 1.8,
    score: 6,
    shoots: true,
    fireRateMs: 1200,
    projDmg: 2,
    layer: "walker",
  },
  {
    name: "Bomber",
    hp: 4,
    speed: 0.7,
    color: "#ffaa00",
    size: 0.75,
    score: 2,
    explodes: true,
    explodeRadius: 2.5,
    explodeDmg: 2,
    layer: "walker",
  },
  {
    name: "Geist",
    hp: 3,
    speed: 0.9,
    color: "#8866cc",
    size: 0.65,
    score: 2,
    phases: true,
    layer: "flyer",
  },
  {
    name: "Splitter",
    hp: 5,
    speed: 0.45,
    color: "#22ccaa",
    size: 1.0,
    score: 3,
    splits: true,
    layer: "walker",
  },
  // Waechter — stationary POI guard. Doesn't move, doesn't shoot. Just sits near
  // a crystal and damages whoever tries to dig it out.
  {
    name: "Waechter",
    hp: 5,
    speed: 0,
    color: "#557755",
    size: 0.9,
    score: 2,
    layer: "walker",
  },
  EVIL_UNICORN_BOSS,
];

// Boss flies — labyrinth doesn't help against it.
EVIL_UNICORN_BOSS.layer = "flyer";
