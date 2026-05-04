import type { AgentAction, AgentObservation } from './types.ts';

function moveToward(from: { x: number; y: number }, to: { x: number; y: number }): AgentAction {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy) && dx !== 0) return dx > 0 ? 'right' : 'left';
  if (dy !== 0) return dy > 0 ? 'down' : 'up';
  return 'stay';
}

export function chooseHeuristicAction(observation: AgentObservation): AgentAction {
  const head = observation.snake.head;
  const dangerousEnemy = observation.enemies
    .filter(enemy => Math.abs(enemy.x - observation.core.x) + Math.abs(enemy.y - observation.core.y) <= 4)
    .sort((a, b) => a.x - b.x)[0];

  if (dangerousEnemy) {
    return moveToward(head, dangerousEnemy);
  }

  const nearestPickup = observation.pickups
    .slice()
    .sort((a, b) => {
      const da = Math.abs(a.x - head.x) + Math.abs(a.y - head.y);
      const db = Math.abs(b.x - head.x) + Math.abs(b.y - head.y);
      return da - db;
    })[0];

  if (nearestPickup) {
    return moveToward(head, nearestPickup);
  }

  if (head.x < observation.core.x + 4) return 'right';
  if (head.y < observation.core.y) return 'down';
  if (head.y > observation.core.y) return 'up';
  return 'stay';
}
