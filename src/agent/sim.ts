import type {
  AgentAction,
  AgentCell,
  AgentConfig,
  AgentObservation,
  AgentState,
  AgentStepResult,
  TerminalReason,
} from './types.ts';

const DEFAULT_WIDTH = 16;
const DEFAULT_HEIGHT = 12;
const DEFAULT_ROUTE_GOAL = 80;
const DEFAULT_SCROLL_EVERY = 4;
const WEAPON_RANGE = 3;

function cloneCell<T extends AgentCell>(cell: T): T {
  return { ...cell };
}

function cloneList<T extends AgentCell>(items: T[]): T[] {
  return items.map(item => ({ ...item }));
}

function nextSeed(seed: number) {
  return (seed * 1664525 + 1013904223) >>> 0;
}

function randomInt(state: AgentState, max: number) {
  state.seed = nextSeed(state.seed);
  return state.seed % max;
}

function sameCell(a: AgentCell, b: AgentCell) {
  return a.x === b.x && a.y === b.y;
}

function manhattan(a: AgentCell, b: AgentCell) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function moveCell(cell: AgentCell, action: AgentAction, width: number, height: number): AgentCell {
  const next = { ...cell };
  if (action === 'up') next.y -= 1;
  if (action === 'down') next.y += 1;
  if (action === 'left') next.x -= 1;
  if (action === 'right') next.x += 1;
  next.x = clamp(next.x, 0, width - 1);
  next.y = clamp(next.y, 0, height - 1);
  return next;
}

function copyState(state: AgentState): AgentState {
  return {
    ...state,
    core: { ...state.core },
    snake: {
      ...state.snake,
      head: { ...state.snake.head },
      body: cloneList(state.snake.body),
    },
    enemies: cloneList(state.enemies),
    obstacles: cloneList(state.obstacles),
    pickups: cloneList(state.pickups),
  };
}

function shiftLeft<T extends AgentCell>(items: T[]): T[] {
  return items
    .map(item => ({ ...item, x: item.x - 1 }))
    .filter(item => item.x >= 0);
}

function makeSnake(core: AgentCell, width: number, length: number) {
  const head = {
    x: Math.min(width - 2, core.x + 5),
    y: core.y,
  };
  const body: AgentCell[] = [];
  for (let i = 0; i < length; i++) {
    body.push({ x: head.x - i, y: head.y });
  }
  return {
    head,
    body,
    health: 3,
    maxHealth: 3,
  };
}

function spawnForwardPressure(state: AgentState) {
  if (!state.spawnsEnabled) return;

  if (state.tick % 5 === 0) {
    state.enemies.push({
      id: `runner-${state.tick}`,
      x: state.width - 1,
      y: randomInt(state, state.height),
      type: 'runner',
      hp: 1,
    });
  }

  if (state.tick % 7 === 0) {
    state.obstacles.push({
      id: `block-${state.tick}`,
      x: state.width - 1,
      y: randomInt(state, state.height),
      type: 'block',
      hp: 2,
    });
  }

  if (state.tick % 9 === 0) {
    state.pickups.push({
      id: `food-${state.tick}`,
      x: state.width - 1,
      y: randomInt(state, state.height),
      type: 'food',
    });
  }
}

function moveEnemiesTowardCore(state: AgentState) {
  for (const enemy of state.enemies) {
    const dx = state.core.x - enemy.x;
    const dy = state.core.y - enemy.y;
    if (Math.abs(dx) >= Math.abs(dy) && dx !== 0) {
      enemy.x += Math.sign(dx);
    } else if (dy !== 0) {
      enemy.y += Math.sign(dy);
    }
  }
}

function resolveEnemyContacts(state: AgentState) {
  let reward = 0;
  let coreDamage = 0;

  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const enemy = state.enemies[i];
    if (sameCell(enemy, state.core)) {
      coreDamage++;
      state.enemies.splice(i, 1);
      continue;
    }

    const hitSegment = state.snake.body.findIndex(segment => sameCell(segment, enemy));
    if (hitSegment !== -1) {
      state.snake.body.splice(Math.max(1, hitSegment), 1);
      enemy.hp -= 1;
      reward -= 5;
      if (enemy.hp <= 0) {
        state.enemies.splice(i, 1);
        reward += 20;
      }
    }
  }

  if (coreDamage > 0) {
    state.core.hp = Math.max(0, state.core.hp - coreDamage);
    reward -= coreDamage * 50;
  }

  return reward;
}

function autoFire(state: AgentState) {
  let reward = 0;
  const weaponSegment = state.snake.body[1] || state.snake.head;
  let bestIdx = -1;
  let bestDistance = Infinity;

  for (let i = 0; i < state.enemies.length; i++) {
    const distance = manhattan(weaponSegment, state.enemies[i]);
    if (distance <= WEAPON_RANGE && distance < bestDistance) {
      bestDistance = distance;
      bestIdx = i;
    }
  }

  if (bestIdx !== -1) {
    const enemy = state.enemies[bestIdx];
    enemy.hp -= 1;
    if (enemy.hp <= 0) {
      state.enemies.splice(bestIdx, 1);
      reward += 20;
    }
  }

  return reward;
}

function collectPickup(state: AgentState) {
  const idx = state.pickups.findIndex(pickup => sameCell(pickup, state.snake.head));
  if (idx === -1) return 0;

  const pickup = state.pickups[idx];
  state.pickups.splice(idx, 1);
  if (pickup.type === 'food') {
    const tail = state.snake.body[state.snake.body.length - 1];
    state.snake.body.push(cloneCell(tail));
    return 15;
  }
  if (pickup.type === 'repair') {
    state.core.hp = Math.min(state.core.maxHp, state.core.hp + 2);
    return 12;
  }
  return 8;
}

function applyScroll(state: AgentState) {
  state.routeProgress++;
  state.enemies = shiftLeft(state.enemies);
  state.obstacles = shiftLeft(state.obstacles);
  state.pickups = shiftLeft(state.pickups);
}

function terminalReason(state: AgentState): TerminalReason | undefined {
  if (state.core.hp <= 0) return 'core_destroyed';
  if (state.snake.body.length <= 1 || state.snake.health <= 0) return 'snake_dead';
  if (state.routeProgress >= state.routeGoal) return 'route_complete';
}

export function createAgentState(config: AgentConfig = {}): AgentState {
  const width = config.width ?? DEFAULT_WIDTH;
  const height = config.height ?? DEFAULT_HEIGHT;
  const core = {
    x: 3,
    y: Math.floor(height / 2),
    hp: config.coreHp ?? 10,
    maxHp: config.coreHp ?? 10,
  };

  return {
    width,
    height,
    tick: 0,
    seed: config.seed ?? 1,
    scrollEvery: config.scrollEvery ?? DEFAULT_SCROLL_EVERY,
    routeProgress: 0,
    routeGoal: config.routeGoal ?? DEFAULT_ROUTE_GOAL,
    spawnsEnabled: config.spawnsEnabled ?? true,
    core,
    snake: makeSnake(core, width, config.snakeLength ?? 4),
    enemies: [],
    obstacles: [],
    pickups: [],
  };
}

export function getObservation(state: AgentState): AgentObservation {
  return {
    tick: state.tick,
    width: state.width,
    height: state.height,
    routeProgress: state.routeProgress,
    routeGoal: state.routeGoal,
    core: { ...state.core },
    snake: {
      head: { ...state.snake.head },
      body: cloneList(state.snake.body),
      health: state.snake.health,
      maxHealth: state.snake.maxHealth,
      length: state.snake.body.length,
    },
    enemies: cloneList(state.enemies),
    obstacles: cloneList(state.obstacles),
    pickups: cloneList(state.pickups),
  };
}

export function stepAgent(inputState: AgentState, action: AgentAction): AgentStepResult {
  const state = copyState(inputState);
  let reward = -1;
  state.tick++;

  const nextHead = moveCell(state.snake.head, action, state.width, state.height);
  const hitObstacle = state.obstacles.find(obstacle => sameCell(obstacle, nextHead));
  if (action !== 'stay' && !hitObstacle && !sameCell(nextHead, state.core)) {
    state.snake.head = nextHead;
    state.snake.body.unshift({ ...nextHead });
    state.snake.body.pop();
  } else if (action !== 'stay') {
    reward -= 3;
  }

  reward += collectPickup(state);
  moveEnemiesTowardCore(state);
  reward += resolveEnemyContacts(state);
  reward += autoFire(state);

  if (state.tick % state.scrollEvery === 0) {
    applyScroll(state);
    reward += 1;
  }

  spawnForwardPressure(state);

  const reason = terminalReason(state);
  if (reason === 'route_complete') reward += 500;
  if (reason === 'core_destroyed' || reason === 'snake_dead') reward -= 500;

  return {
    state,
    observation: getObservation(state),
    reward,
    done: reason !== undefined,
    info: { reason },
  };
}

export function renderAscii(observation: AgentObservation): string {
  const rows = Array.from({ length: observation.height }, () => Array.from({ length: observation.width }, () => '.'));

  for (const obstacle of observation.obstacles) rows[obstacle.y][obstacle.x] = '#';
  for (const pickup of observation.pickups) rows[pickup.y][pickup.x] = pickup.type === 'food' ? 'F' : 'P';
  for (const enemy of observation.enemies) rows[enemy.y][enemy.x] = 'E';
  for (const segment of observation.snake.body.slice(1)) rows[segment.y][segment.x] = 's';
  rows[observation.snake.head.y][observation.snake.head.x] = 'S';
  rows[observation.core.y][observation.core.x] = 'C';

  return rows.map(row => row.join('')).join('\n');
}
