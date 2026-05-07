// ============================================================
// TERRAIN — labyrinth, BFS flow field, dig
// ============================================================
//
// The arena is a 26×26 grid layered with terrain cells:
//   - 'walkable' — empty corridor; snake/walker enemies/core path through here.
//   - 'soft'     — fillable dirt; blocks the convoy and walkers.
//                  Snake head moving into a soft cell digs it out (1 tick).
//                  May contain a buried fruit/weapon (revealed on dig).
//   - 'crystal'  — special soft cell that GLOWS through the dirt (visible loot).
//                  Always contains a buried item (weapon-biased).
//
// Convoy scroll halts when the column directly ahead of the nest contains
// any non-walkable cells in the nest's row range. Players must dig to clear.
//
// Walker enemies follow a flow field (BFS from nest through walkable cells).
// Flyer enemies ignore terrain and lerp directly toward the nest center.

import type {
  Cell,
  BuriedItem,
  GameState,
  Nest,
  FruitType,
  WeaponType,
} from "./types";
import {
  COLS,
  ROWS,
  STARTING_POCKET_COLS,
  TERRAIN_SOFT_DENSITY,
  NEST_ROW_DENSITY_MULT,
  OUTER_ROW_DENSITY_MULT,
  BURIED_FRUIT_CHANCE,
  BURIED_WEAPON_CHANCE,
  CRYSTAL_CHANCE,
  CRYSTAL_FRUIT_SHARE,
  TIER_BEDROCK_OUTER,
  TIER_HARD_OUTER,
  TIER_MEDIUM_OUTER,
  TIER_HARD_MID,
  TIER_MEDIUM_MID,
  FRUITS,
  WEAPONS,
} from "./constants";

// ============================================================
// SEEDED RNG (deterministic per wave)
// ============================================================

export interface Rng {
  next(): number;
  pick<T>(arr: T[]): T;
  chance(p: number): boolean;
  range(min: number, max: number): number;
  intRange(min: number, max: number): number;
}

export function createRng(seed: number): Rng {
  let s = seed >>> 0;
  if (s === 0) s = 1;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    pick: <T>(arr: T[]) => arr[Math.floor(next() * arr.length)],
    chance: (p: number) => next() < p,
    range: (min: number, max: number) => min + next() * (max - min),
    intRange: (min: number, max: number) =>
      Math.floor(min + next() * (max - min)),
  };
}

// ============================================================
// CELL CONSTRUCTORS
// ============================================================

export function makeWalkable(): Cell {
  return { kind: "walkable" };
}

export function makeSoft(buried?: BuriedItem): Cell {
  return buried ? { kind: "soft", buried } : { kind: "soft" };
}

export function makeMedium(): Cell {
  return { kind: "medium" };
}

export function makeHard(): Cell {
  return { kind: "hard" };
}

export function makeBedrock(): Cell {
  return { kind: "bedrock" };
}

export function makeCrystal(buried: BuriedItem): Cell {
  return { kind: "crystal", buried };
}

export function isWalkable(cell: Cell | undefined): boolean {
  return !cell || cell.kind === "walkable";
}

export function isFilled(cell: Cell | undefined): boolean {
  return !!cell && cell.kind !== "walkable";
}

// ============================================================
// BURIED LOOT
// ============================================================

// Buried fruit pool: Wassermelone (+3 segments) excluded — it makes the worm
// runaway-balloon when dug. Debuff fruits also excluded so dig rewards never
// punish the digger.
const BURIED_FRUIT_POOL: FruitType[] = FRUITS.filter(
  (f) =>
    f.name !== "Wassermelone" &&
    f.effect !== "shrink" &&
    f.effect !== "slowDown",
);

function pickBuriedItem(rng: Rng): BuriedItem | undefined {
  if (rng.chance(BURIED_FRUIT_CHANCE)) {
    const fruit = BURIED_FRUIT_POOL[
      Math.floor(rng.next() * BURIED_FRUIT_POOL.length)
    ] as FruitType;
    return { type: "fruit", payload: fruit };
  }
  if (rng.chance(BURIED_WEAPON_CHANCE / (1 - BURIED_FRUIT_CHANCE))) {
    const wpn = WEAPONS[Math.floor(rng.next() * WEAPONS.length)] as WeaponType;
    return { type: "weapon", payload: wpn };
  }
  return undefined;
}

/** Crystals are visible loot — guaranteed reward, with a mix of fruit + weapon variants. */
function pickCrystalItem(rng: Rng): BuriedItem {
  if (rng.chance(CRYSTAL_FRUIT_SHARE)) {
    const fruit = BURIED_FRUIT_POOL[
      Math.floor(rng.next() * BURIED_FRUIT_POOL.length)
    ] as FruitType;
    return { type: "fruit", payload: fruit };
  }
  const wpn = WEAPONS[Math.floor(rng.next() * WEAPONS.length)] as WeaponType;
  return { type: "weapon", payload: wpn };
}

// ============================================================
// COLUMN GENERATION
// ============================================================

/** Build the rows of one new column with row-banded density AND hardness tiers.
 *
 *  Nest band (rows ±1 from core's row): only soft + crystal — NEVER medium/hard/
 *  bedrock. The convoy must always be able to clear its forward path with effort.
 *
 *  Mid band (rows ±2..±4): mostly soft, occasional medium/hard, no bedrock.
 *
 *  Outer band (rows ±5+): full mix of all hardness tiers — soft, medium, hard,
 *  bedrock. These shape the labyrinth and create dead ends, but never block
 *  the convoy's main path.
 *
 *  Guarantees at least one walkable row per column so walker spawns don't starve.
 */
function generateColumn(
  rng: Rng,
  nestRowCenter: number,
  density: number,
): Cell[] {
  const col: Cell[] = [];
  let walkableCount = 0;
  for (let y = 0; y < ROWS; y++) {
    const distFromNest = Math.abs(y - nestRowCenter);
    let localDensity: number;
    let pBedrock = 0;
    let pHard = 0;
    let pMedium = 0;
    let allowCrystal = true;
    if (distFromNest <= 1) {
      // Nest band — soft only. NO crystals (crystals are detour-only loot, never
      // sit in the convoy's path), NO medium/hard/bedrock.
      localDensity = density * NEST_ROW_DENSITY_MULT;
      allowCrystal = false;
    } else if (distFromNest <= 4) {
      // Mid band — mostly soft, some medium/hard, no bedrock. Crystals OK.
      localDensity = density;
      pHard = TIER_HARD_MID;
      pMedium = TIER_MEDIUM_MID;
    } else {
      // Outer band — full mix incl. bedrock + crystals.
      localDensity = density * OUTER_ROW_DENSITY_MULT;
      pBedrock = TIER_BEDROCK_OUTER;
      pHard = TIER_HARD_OUTER;
      pMedium = TIER_MEDIUM_OUTER;
    }

    if (rng.chance(Math.min(0.92, localDensity))) {
      if (allowCrystal && rng.chance(CRYSTAL_CHANCE)) {
        col.push(makeCrystal(pickCrystalItem(rng)));
      } else if (pBedrock > 0 && rng.chance(pBedrock)) {
        col.push(makeBedrock());
      } else if (pHard > 0 && rng.chance(pHard)) {
        col.push(makeHard());
      } else if (pMedium > 0 && rng.chance(pMedium)) {
        col.push(makeMedium());
      } else {
        col.push(makeSoft(pickBuriedItem(rng)));
      }
    } else {
      col.push(makeWalkable());
      walkableCount++;
    }
  }
  // Safety: never return a fully-walled column — punch a corridor in an outer row.
  if (walkableCount === 0) {
    const y = (nestRowCenter + 6 + rng.intRange(0, 8)) % ROWS;
    col[y] = makeWalkable();
  }
  return col;
}

// ============================================================
// INITIAL TERRAIN (per wave)
// ============================================================

export function initTerrain(
  seed: number,
  nest: Nest,
): { terrain: Cell[][]; flowField: ({ dx: number; dy: number } | null)[][] } {
  const rng = createRng(seed);
  const terrain: Cell[][] = Array.from({ length: ROWS }, () =>
    Array(COLS).fill(null).map(makeWalkable),
  );
  const nestRowCenter = nest.y + Math.floor(nest.size / 2);

  // Cols 0 .. STARTING_POCKET_COLS-1: all walkable (player + nest spawn pocket).
  // Cols STARTING_POCKET_COLS+ : procedural soft dirt.
  for (let x = STARTING_POCKET_COLS; x < COLS; x++) {
    const col = generateColumn(rng, nestRowCenter, TERRAIN_SOFT_DENSITY);
    for (let y = 0; y < ROWS; y++) terrain[y][x] = col[y];
  }

  // Carve nest's 2x2 footprint walkable just to be safe.
  for (let y = nest.y; y < nest.y + nest.size; y++) {
    for (let x = nest.x; x < nest.x + nest.size; x++) {
      if (y >= 0 && y < ROWS && x >= 0 && x < COLS)
        terrain[y][x] = makeWalkable();
    }
  }

  return { terrain, flowField: [] };
}

/** Generate one new column to enter from the right edge after a convoy scroll. */
export function generateScrollColumn(
  seed: number,
  scrollIndex: number,
  nest: Nest,
): Cell[] {
  const rng = createRng((seed ^ ((scrollIndex * 0x9e3779b1) | 0)) >>> 0);
  const nestRowCenter = nest.y + Math.floor(nest.size / 2);
  // Slightly increase density as we go (later route = harder).
  const density = Math.min(0.78, TERRAIN_SOFT_DENSITY + scrollIndex * 0.0015);
  return generateColumn(rng, nestRowCenter, density);
}

// ============================================================
// SCROLL / SHIFT
// ============================================================

export function shiftTerrainLeft(state: GameState) {
  const seed = state.terrainSeed;
  const newCol = generateScrollColumn(seed, state.routeDistance, state.nest);
  for (let y = 0; y < ROWS; y++) {
    state.terrain[y].shift();
    state.terrain[y].push(newCol[y]);
  }
}

// ============================================================
// CORE BLOCKED CHECK
// ============================================================

/**
 * Returns true if the convoy CANNOT advance — the column entering the nest's
 * footprint after the next scroll has any filled cell in the nest's row range.
 *
 * Geometry: nest occupies cols [nest.x, nest.x + nest.size). After a left-shift,
 * old col [nest.x + nest.size] becomes the new rightmost cell of the nest's
 * footprint. So we check that column's cells in nest row range.
 */
export function isCoreBlocked(state: GameState): boolean {
  const checkX = state.nest.x + state.nest.size;
  if (checkX >= COLS) return false;
  for (let y = state.nest.y; y < state.nest.y + state.nest.size; y++) {
    if (y < 0 || y >= ROWS) continue;
    const cell = state.terrain[y]?.[checkX];
    if (!cell || cell.kind === "walkable") continue;
    // Soft is plowable — convoy auto-clears it during scroll, no stall.
    if (cell.kind === "soft") continue;
    // Anything else (medium/hard/bedrock/crystal) actually blocks. With the
    // current generator nest-band only spawns soft, so this rarely fires.
    return true;
  }
  return false;
}

/** Convoy plows soft dirt that lands inside the nest's footprint after a scroll. */
export function plowNestSoftCells(
  state: GameState,
): { x: number; y: number }[] {
  const plowed: { x: number; y: number }[] = [];
  for (let y = state.nest.y; y < state.nest.y + state.nest.size; y++) {
    for (let x = state.nest.x; x < state.nest.x + state.nest.size; x++) {
      const cell = state.terrain[y]?.[x];
      if (!cell || cell.kind === "walkable") continue;
      if (cell.kind === "soft") {
        state.terrain[y][x] = makeWalkable();
        plowed.push({ x, y });
      }
    }
  }
  return plowed;
}

// ============================================================
// FLOW FIELD (BFS toward nest)
// ============================================================

/**
 * Build a flow field: for each walkable cell, store a unit-step direction
 * toward the nest along the shortest walkable path. Cells that can't reach
 * the nest get null (walker enemies idle there).
 *
 * Cheap on a 26×26 grid; recompute on terrain changes (dig / scroll).
 */
export function rebuildFlowField(state: GameState) {
  const ff: ({ dx: number; dy: number } | null)[][] = Array.from(
    { length: ROWS },
    () => Array(COLS).fill(null),
  );
  const dist: number[][] = Array.from({ length: ROWS }, () =>
    Array(COLS).fill(Number.POSITIVE_INFINITY),
  );

  // ⚡ Body-as-wall: snake body segments BLOCK the flow field. Walker enemies
  // route around them, which means parking your tail across a corridor is a
  // real wall — the game's signature pillar. Skip head (segment 0) so walkers
  // can still approach to deal contact damage at the front.
  const blockedBySnake: boolean[][] = Array.from({ length: ROWS }, () =>
    Array(COLS).fill(false),
  );
  for (const player of state.players) {
    if (!player.alive) continue;
    for (let s = 1; s < player.snake.length; s++) {
      const seg = player.snake[s];
      if (seg.x >= 0 && seg.x < COLS && seg.y >= 0 && seg.y < ROWS) {
        blockedBySnake[seg.y][seg.x] = true;
      }
    }
  }

  type QItem = { x: number; y: number };
  const q: QItem[] = [];
  for (let y = state.nest.y; y < state.nest.y + state.nest.size; y++) {
    for (let x = state.nest.x; x < state.nest.x + state.nest.size; x++) {
      if (y < 0 || y >= ROWS || x < 0 || x >= COLS) continue;
      dist[y][x] = 0;
      q.push({ x, y });
    }
  }

  const NEIGHBORS = [
    { dx: 1, dy: 0 },
    { dx: -1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 0, dy: -1 },
  ];
  let head = 0;
  while (head < q.length) {
    const { x, y } = q[head++];
    for (const n of NEIGHBORS) {
      const nx = x + n.dx;
      const ny = y + n.dy;
      if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) continue;
      if (!isWalkable(state.terrain[ny][nx])) continue;
      if (blockedBySnake[ny][nx]) continue;
      if (dist[ny][nx] !== Number.POSITIVE_INFINITY) continue;
      dist[ny][nx] = dist[y][x] + 1;
      ff[ny][nx] = { dx: -n.dx, dy: -n.dy };
      q.push({ x: nx, y: ny });
    }
  }

  state.flowField = ff;
}

/** Look up next-step direction for a walker at (cellX, cellY). */
export function flowAt(
  state: GameState,
  cellX: number,
  cellY: number,
): { dx: number; dy: number } | null {
  if (cellY < 0 || cellY >= ROWS || cellX < 0 || cellX >= COLS) return null;
  const row = state.flowField[cellY];
  if (!row) return null;
  return row[cellX] ?? null;
}

// ============================================================
// SPAWN VALIDATION
// ============================================================

/**
 * For walker spawns: BFS from spawn cell, checking that some walkable path
 * exists to any nest cell. Cheap O(N) check using flow field — if the spawn
 * cell has a flow direction, it can reach the nest.
 *
 * Spawn cell at the right edge — typical x=COLS-1.
 */
export function walkerCanReachNest(
  state: GameState,
  cellX: number,
  cellY: number,
): boolean {
  if (!isWalkable(state.terrain[cellY]?.[cellX])) return false;
  return (
    flowAt(state, cellX, cellY) !== null ||
    (cellX >= state.nest.x &&
      cellX < state.nest.x + state.nest.size &&
      cellY >= state.nest.y &&
      cellY < state.nest.y + state.nest.size)
  );
}

/** Pick a row at the right edge that's walkable and reachable. Returns null if none. */
export function findWalkerSpawnRow(state: GameState): number | null {
  const x = COLS - 1;
  // Try a few random rows then fall through deterministically.
  const candidates: number[] = [];
  for (let y = 0; y < ROWS; y++) candidates.push(y);
  // Shuffle
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  for (const y of candidates) {
    if (walkerCanReachNest(state, x, y)) return y;
  }
  return null;
}

// ============================================================
// DIG (snake/explosion clears a soft cell)
// ============================================================

/**
 * Dig out a soft/crystal cell. Returns the buried item (caller spawns it).
 * No-op for already-walkable cells. Pure terrain mutation; flow field
 * rebuild is the caller's responsibility (call after a batch of digs).
 */
export function digCell(
  state: GameState,
  cellX: number,
  cellY: number,
): BuriedItem | null {
  if (cellY < 0 || cellY >= ROWS || cellX < 0 || cellX >= COLS) return null;
  const cell = state.terrain[cellY][cellX];
  if (!cell || cell.kind === "walkable") return null;
  const buried = cell.buried ?? null;
  state.terrain[cellY][cellX] = makeWalkable();
  return buried;
}
