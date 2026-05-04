import type { Player, Food, Bomb, FruitType, Segment, Vec2, WeaponPickup, PowerPickup, Barrier, EnemyTower } from './types';
import { CELL, COLS, ROWS, FRUITS } from './constants';

export function allSegments(players: Player[]): Segment[] {
  return players.flatMap(p => p.snake);
}

export function isCellOccupied(
  x: number,
  y: number,
  players: Player[],
  foods: Food[],
  bombs: Bomb[],
  barriers: Barrier[] = [],
  enemyTowers: EnemyTower[] = [],
  weaponPickups: WeaponPickup[] = [],
  powerPickups: PowerPickup[] = [],
): boolean {
  if (allSegments(players).some(s => s.x === x && s.y === y)) return true;
  if (foods.some(f => f.x === x && f.y === y)) return true;
  if (bombs.some(b => b.x === x && b.y === y)) return true;
  if (barriers.some(b => b.x === x && b.y === y)) return true;
  if (enemyTowers.some(t => t.x === x && t.y === y)) return true;
  if (weaponPickups.some(w => w.x === x && w.y === y)) return true;
  if (powerPickups.some(p => p.x === x && p.y === y)) return true;
  return false;
}

export function randomFreeCell(
  players: Player[],
  foods: Food[],
  bombs: Bomb[],
  barriers: Barrier[] = [],
  enemyTowers: EnemyTower[] = [],
  weaponPickups: WeaponPickup[] = [],
  powerPickups: PowerPickup[] = [],
): Vec2 {
  let pos: Vec2;
  let tries = 0;
  do {
    pos = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS) };
    tries++;
  } while (isCellOccupied(pos.x, pos.y, players, foods, bombs, barriers, enemyTowers, weaponPickups, powerPickups) && tries < 200);
  return pos;
}

export function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

export function cellCenter(cx: number, cy: number): { px: number; py: number } {
  return { px: cx * CELL + CELL / 2, py: cy * CELL + CELL / 2 };
}

export function pickFruit(): FruitType {
  const r = Math.random();
  let c = 0;
  for (const f of FRUITS) {
    c += f.chance;
    if (r <= c) return f;
  }
  return FRUITS[0];
}
