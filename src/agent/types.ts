export type AgentAction = 'up' | 'down' | 'left' | 'right' | 'stay';

export type TerminalReason = 'core_destroyed' | 'snake_dead' | 'route_complete';

export interface AgentConfig {
  seed?: number;
  width?: number;
  height?: number;
  coreHp?: number;
  snakeLength?: number;
  routeGoal?: number;
  scrollEvery?: number;
  spawnsEnabled?: boolean;
}

export interface AgentCell {
  x: number;
  y: number;
}

export interface AgentCore extends AgentCell {
  hp: number;
  maxHp: number;
}

export interface AgentSnake {
  head: AgentCell;
  body: AgentCell[];
  health: number;
  maxHealth: number;
}

export interface AgentEnemy extends AgentCell {
  id: string;
  type: 'runner' | 'brute';
  hp: number;
}

export interface AgentObstacle extends AgentCell {
  id: string;
  type: 'block' | 'turret' | 'mine';
  hp?: number;
}

export interface AgentPickup extends AgentCell {
  id: string;
  type: 'food' | 'repair' | 'weapon';
}

export interface AgentState {
  width: number;
  height: number;
  tick: number;
  seed: number;
  scrollEvery: number;
  routeProgress: number;
  routeGoal: number;
  spawnsEnabled: boolean;
  core: AgentCore;
  snake: AgentSnake;
  enemies: AgentEnemy[];
  obstacles: AgentObstacle[];
  pickups: AgentPickup[];
}

export interface AgentObservation {
  tick: number;
  width: number;
  height: number;
  routeProgress: number;
  routeGoal: number;
  core: AgentCore;
  snake: AgentSnake & { length: number };
  enemies: AgentEnemy[];
  obstacles: AgentObstacle[];
  pickups: AgentPickup[];
}

export interface AgentStepResult {
  state: AgentState;
  observation: AgentObservation;
  reward: number;
  done: boolean;
  info: {
    reason?: TerminalReason;
  };
}
