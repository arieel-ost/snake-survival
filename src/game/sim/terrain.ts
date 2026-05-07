import { angleTo, distance } from './math.ts';
import type { EnemyState, TerrainCell, World, WorldConfig } from './types.ts';

type Rng = {
  next(): number;
};

const CARVE_RADIUS_CELLS = 0;
const MUD_HARDNESS = 10;
const VEIN_HARDNESS = 16;
const PLUG_HARDNESS = 18;

function terrainCols(config: WorldConfig) {
  return Math.ceil((config.width + config.routeLength) / config.terrainCellSize) + 8;
}

function terrainRows(config: WorldConfig) {
  return Math.ceil(config.height / config.terrainCellSize);
}

function indexFor(world: Pick<World, 'config'>, x: number, y: number) {
  return x * terrainRows(world.config) + y;
}

function cellCenter(config: WorldConfig, x: number, y: number) {
  const size = config.terrainCellSize;
  return {
    x: x * size + size / 2,
    y: y * size + size / 2,
  };
}

function pointToCell(config: WorldConfig, x: number, y: number) {
  return {
    x: Math.max(0, Math.min(terrainCols(config) - 1, Math.floor(x / config.terrainCellSize))),
    y: Math.max(0, Math.min(terrainRows(config) - 1, Math.floor(y / config.terrainCellSize))),
  };
}

function carveCell(cells: TerrainCell[], config: WorldConfig, x: number, y: number) {
  if (x < 0 || x >= terrainCols(config) || y < 0 || y >= terrainRows(config)) return;
  const cell = cells[x * terrainRows(config) + y];
  if (cell) {
    cell.solid = false;
    cell.hardness = 0;
  }
}

function carveDisc(cells: TerrainCell[], config: WorldConfig, x: number, y: number, radiusCells: number) {
  for (let dy = -radiusCells; dy <= radiusCells; dy++) {
    for (let dx = -radiusCells; dx <= radiusCells; dx++) {
      if (Math.hypot(dx, dy) > radiusCells + 0.2) continue;
      carveCell(cells, config, x + dx, y + dy);
    }
  }
}

function openCell(cell: TerrainCell | undefined) {
  if (!cell) return;
  cell.solid = false;
  cell.hardness = 0;
  cell.freshMs = Math.max(cell.freshMs, 420);
}

export function generateTerrain(rng: Rng, config: WorldConfig): { terrain: TerrainCell[]; terrainPath: number[] } {
  const cols = terrainCols(config);
  const rows = terrainRows(config);
  const path: number[] = [];
  const cells: TerrainCell[] = [];
  let pathY = Math.floor(rows / 2);
  let drift = 0;
  const minPathY = Math.max(3, Math.floor(rows * 0.22));
  const maxPathY = Math.min(rows - 4, Math.ceil(rows * 0.78));

  for (let x = 0; x < cols; x++) {
    if (x % 3 === 0) {
      drift += rng.next() < 0.5 ? -1 : 1;
      drift = Math.max(-1, Math.min(1, drift));
    }
    if (rng.next() < 0.28) drift = 0;
    const previousPathY = pathY;
    pathY = Math.max(minPathY, Math.min(maxPathY, pathY + drift));
    path[x] = pathY;

    for (let y = 0; y < rows; y++) {
      const connectorMinY = Math.min(previousPathY, pathY);
      const connectorMaxY = Math.max(previousPathY, pathY);
      const isMainTunnel = Math.abs(y - pathY) <= CARVE_RADIUS_CELLS || (y >= connectorMinY && y <= connectorMaxY);
      const branchNoise = rng.next();
      const branch = x % 11 === 0 && branchNoise > 0.55 && Math.abs(y - pathY) >= 2 && Math.abs(y - pathY) <= 3;
      const gold = !isMainTunnel && !branch && x > 10 && x % 13 === 0 && Math.abs(y - pathY) >= 3 && rng.next() > 0.78
        ? 4 + Math.floor(rng.next() * 5)
        : 0;
      cells.push({
        x,
        y,
        solid: !(isMainTunnel || branch),
        hardness: gold > 0 ? VEIN_HARDNESS : MUD_HARDNESS,
        freshMs: 0,
        gold,
      });
    }
  }

  for (let x = 8; x < cols - 8; x += 19) {
    if (rng.next() < 0.36) continue;
    const plugY = path[x];
    for (const y of [plugY - 1, plugY + 1]) {
      const plug = cells[x * rows + y];
      if (plug) {
        plug.solid = true;
        plug.hardness = PLUG_HARDNESS;
      }
    }
  }

  const startX = Math.floor((config.width * 0.32) / config.terrainCellSize);
  const headX = Math.floor((config.width * 0.42) / config.terrainCellSize);
  for (let x = Math.max(0, startX - 2); x <= headX + 1; x++) {
    carveDisc(cells, config, x, path[x] ?? Math.floor(rows / 2), 1);
  }

  return { terrain: cells, terrainPath: path };
}

export function getTerrainPathY(world: World, x: number) {
  const cellX = pointToCell(world.config, x, 0).x;
  const pathY = world.terrainPath[cellX] ?? Math.floor(terrainRows(world.config) / 2);
  return cellCenter(world.config, cellX, pathY).y;
}

export function seedOpeningGoldVein(world: World) {
  const player = world.players[0];
  if (!player) return;

  const targetX = player.head.x + world.config.terrainCellSize * 5;
  const cellX = pointToCell(world.config, targetX, 0).x;
  const pathY = world.terrainPath[cellX] ?? Math.floor(terrainRows(world.config) / 2);
  const offsets = [3, -3, 2, -2, 4, -4];

  for (const offset of offsets) {
    const y = pathY + offset;
    if (y < 0 || y >= terrainRows(world.config)) continue;
    const cell = world.terrain[indexFor(world, cellX, y)];
    if (!cell) continue;
    cell.solid = true;
    cell.hardness = VEIN_HARDNESS;
    cell.gold = Math.max(cell.gold ?? 0, 5);
    return;
  }
}

export function terrainCellAtPoint(world: World, x: number, y: number) {
  const cell = pointToCell(world.config, x, y);
  return world.terrain[indexFor(world, cell.x, cell.y)] ?? null;
}

export function isTerrainSolidAtPoint(world: World, x: number, y: number) {
  return terrainCellAtPoint(world, x, y)?.solid ?? false;
}

export function hasSolidTerrainInDisc(world: World, x: number, y: number, radiusPx: number) {
  const center = pointToCell(world.config, x, y);
  const radiusCells = Math.max(0, Math.ceil(radiusPx / world.config.terrainCellSize));

  for (let dy = -radiusCells; dy <= radiusCells; dy++) {
    for (let dx = -radiusCells; dx <= radiusCells; dx++) {
      const cx = center.x + dx;
      const cy = center.y + dy;
      if (cx < 0 || cx >= terrainCols(world.config) || cy < 0 || cy >= terrainRows(world.config)) continue;
      const cell = world.terrain[indexFor(world, cx, cy)];
      if (!cell?.solid) continue;
      const centerPoint = cellCenter(world.config, cx, cy);
      if (distance({ x, y }, centerPoint) <= radiusPx + world.config.terrainCellSize * 0.38) return true;
    }
  }

  return false;
}

export function digTerrainAt(world: World, x: number, y: number, radiusPx: number, power = 1) {
  const center = pointToCell(world.config, x, y);
  const radiusCells = Math.max(0, Math.ceil(radiusPx / world.config.terrainCellSize));
  let dug = 0;
  let gold = 0;

  for (let dy = -radiusCells; dy <= radiusCells; dy++) {
    for (let dx = -radiusCells; dx <= radiusCells; dx++) {
      const cx = center.x + dx;
      const cy = center.y + dy;
      if (cx < 0 || cx >= terrainCols(world.config) || cy < 0 || cy >= terrainRows(world.config)) continue;
      const cell = world.terrain[indexFor(world, cx, cy)];
      if (!cell?.solid) continue;
      const centerPoint = cellCenter(world.config, cx, cy);
      if (distance({ x, y }, centerPoint) > radiusPx + world.config.terrainCellSize * 0.38) continue;
      cell.hardness = Math.max(0, cell.hardness - power);
      if (cell.hardness > 0) {
        cell.freshMs = Math.max(cell.freshMs, 160);
        continue;
      }
      cell.solid = false;
      cell.freshMs = 520;
      gold += cell.gold ?? 0;
      cell.gold = 0;
      dug++;
    }
  }

  return { cells: dug, gold };
}

export function openTerrainDisc(world: World, x: number, y: number, radiusPx: number) {
  const center = pointToCell(world.config, x, y);
  const radiusCells = Math.max(0, Math.ceil(radiusPx / world.config.terrainCellSize));

  for (let dy = -radiusCells; dy <= radiusCells; dy++) {
    for (let dx = -radiusCells; dx <= radiusCells; dx++) {
      const cx = center.x + dx;
      const cy = center.y + dy;
      if (cx < 0 || cx >= terrainCols(world.config) || cy < 0 || cy >= terrainRows(world.config)) continue;
      const centerPoint = cellCenter(world.config, cx, cy);
      if (distance({ x, y }, centerPoint) > radiusPx) continue;
      openCell(world.terrain[indexFor(world, cx, cy)]);
    }
  }
}

export function tickTerrain(world: World, dtMs: number) {
  for (const cell of world.terrain) {
    if (cell.freshMs > 0) cell.freshMs = Math.max(0, cell.freshMs - dtMs);
  }
}

export function coreTerrainPressure(world: World) {
  const sampleX = world.core.x + world.core.radius + world.config.terrainCellSize * 0.35;
  const samples = [
    { x: sampleX, y: world.core.y },
    { x: sampleX, y: world.core.y - world.core.radius * 1.05 },
    { x: sampleX, y: world.core.y + world.core.radius * 1.05 },
  ];
  return samples.some(sample => isTerrainSolidAtPoint(world, sample.x, sample.y));
}

function isOpenCell(world: World, x: number, y: number) {
  if (x < 0 || x >= terrainCols(world.config) || y < 0 || y >= terrainRows(world.config)) return false;
  return !(world.terrain[indexFor(world, x, y)]?.solid ?? true);
}

function firstStepTowardCore(world: World, startX: number, startY: number) {
  const start = pointToCell(world.config, startX, startY);
  const goal = pointToCell(world.config, world.core.x, world.core.y);
  const cols = terrainCols(world.config);
  const rows = terrainRows(world.config);
  const minX = Math.max(0, Math.min(start.x, goal.x) - 4);
  const maxX = Math.min(cols - 1, Math.max(start.x, goal.x) + 4);
  const queue: Array<{ x: number; y: number }> = [start];
  const seen = new Set<string>([`${start.x},${start.y}`]);
  const parent = new Map<string, string>();

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.x === goal.x && current.y === goal.y) {
      let key = `${current.x},${current.y}`;
      let prev = parent.get(key);
      while (prev && prev !== `${start.x},${start.y}`) {
        key = prev;
        prev = parent.get(key);
      }
      const [x, y] = key.split(',').map(Number);
      return cellCenter(world.config, x, y);
    }

    const neighbors = [
      { x: current.x - 1, y: current.y },
      { x: current.x + 1, y: current.y },
      { x: current.x, y: current.y - 1 },
      { x: current.x, y: current.y + 1 },
    ];
    for (const next of neighbors) {
      if (next.x < minX || next.x > maxX || next.y < 0 || next.y >= rows) continue;
      const key = `${next.x},${next.y}`;
      if (seen.has(key) || !isOpenCell(world, next.x, next.y)) continue;
      seen.add(key);
      parent.set(key, `${current.x},${current.y}`);
      queue.push(next);
    }
  }

  return null;
}

export function hasGroundPathToCore(world: World, x: number, y: number) {
  return firstStepTowardCore(world, x, y) !== null;
}

export function groundWaypointTowardCore(world: World, enemy: EnemyState) {
  return firstStepTowardCore(world, enemy.x, enemy.y) ?? world.core;
}

export function findTerrainSpawn(world: World, mobility: EnemyState['mobility'], nextRandom: () => number) {
  const x = world.core.x + world.config.width * (0.7 + nextRandom() * 0.25);
  if (mobility !== 'ground') {
    return {
      x,
      y: 58 + nextRandom() * (world.config.height - 116),
    };
  }

  for (let attempt = 0; attempt < 16; attempt++) {
    const cellX = pointToCell(world.config, x, 0).x;
    const pathY = world.terrainPath[cellX] ?? Math.floor(terrainRows(world.config) / 2);
    const y = cellCenter(world.config, cellX, pathY + Math.floor(nextRandom() * 3) - 1).y;
    if (hasGroundPathToCore(world, x, y)) return { x, y };
  }

  return null;
}

export function terrainAwareEnemyAngle(world: World, enemy: EnemyState) {
  if (enemy.mobility === 'ground') {
    return angleTo(enemy, groundWaypointTowardCore(world, enemy));
  }
  return angleTo(enemy, world.core);
}
