import { distance } from './math.ts';
import type { GameEvent, SnakePlayer, World } from './types.ts';

export const WAGON_CAPACITY = 3;
export const GOLD_SCORE = 25;
export const GOLD_CREDIT_VALUE = 25;

export function cargoOnPlayer(player: SnakePlayer) {
  return player.body.reduce((sum, segment) => sum + (segment.cargoGold ?? 0), 0);
}

export function cargoCapacityOnPlayer(player: SnakePlayer, wagonCapacity = WAGON_CAPACITY) {
  return player.body.reduce((sum, segment) => {
    if (segment.weapon) return sum;
    return sum + Math.max(0, wagonCapacity - (segment.cargoGold ?? 0));
  }, 0);
}

export function loadCargoFromDugTerrain(player: SnakePlayer, dugCells: number, gold: number, wagonCapacity: number, events: GameEvent[]) {
  void dugCells;
  let remaining = gold;
  let loaded = 0;

  for (const segment of player.body) {
    if (remaining <= 0) break;
    if (segment.weapon) continue;

    const current = segment.cargoGold ?? 0;
    const space = wagonCapacity - current;
    if (space <= 0) continue;

    const amount = Math.min(space, remaining);
    segment.cargoGold = current + amount;
    remaining -= amount;
    loaded += amount;
  }

  if (loaded > 0) {
    events.push({ type: 'gold_loaded', playerId: player.id, amount: loaded });
  }
}

export function resolveCargoDeposits(world: World, events: GameEvent[]) {
  for (const player of world.players) {
    for (const segment of player.body) {
      const cargo = segment.cargoGold ?? 0;
      if (cargo <= 0) continue;
      if (distance(segment, world.core) > segment.radius + world.core.radius + 10 + world.upgrades.depositRadiusBonus) continue;

      segment.cargoGold = 0;
      world.score += cargo * GOLD_SCORE;
      world.goldCredits += cargo * GOLD_CREDIT_VALUE;
      events.push({
        type: 'gold_deposited',
        playerId: player.id,
        amount: cargo,
        score: cargo * GOLD_SCORE,
        credits: cargo * GOLD_CREDIT_VALUE,
      });
    }
  }
}
