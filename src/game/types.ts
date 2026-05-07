// ============================================================
// TYPES
// ============================================================

export interface Vec2 {
  x: number;
  y: number;
}

export interface FruitType {
  name: string;
  points: number;
  color: string;
  effect:
    | "speedUp"
    | "bonus"
    | "growOne"
    | "slowDown"
    | "shrink"
    | "grow"
    | "heal"
    | null;
  chance: number;
  desc?: string;
}

export interface WeaponType {
  name: string;
  color: string;
  glow: string;
  range: number;
  damage: number;
  rateMs: number;
  projSpeed: number;
  projSize: number;
  segSize: number;
  double?: boolean;
  pierce?: boolean;
  splash?: number;
  slow?: boolean;
  homing?: boolean;
  chain?: number;
  dot?: boolean;
  targetPriority?: "enemy" | "barrier";
}

export interface EnemyType {
  name: string;
  hp: number;
  speed: number;
  color: string;
  size: number;
  score: number;
  shoots?: boolean;
  fireRateMs?: number;
  projDmg?: number;
  explodes?: boolean;
  explodeRadius?: number;
  explodeDmg?: number;
  phases?: boolean;
  splits?: boolean;
  /** 'walker' = must follow walkable terrain; 'flyer' = ignores terrain. Defaults to flyer for back-compat. */
  layer?: "walker" | "flyer";
}

// ============================================================
// TERRAIN
// ============================================================

export type CellKind =
  | "walkable"
  | "soft"
  | "medium"
  | "hard"
  | "bedrock"
  | "crystal";

export interface BuriedItem {
  type: "fruit" | "weapon";
  payload: FruitType | WeaponType;
}

export interface Cell {
  kind: CellKind;
  buried?: BuriedItem;
  /** Snake-tick progress on chewing this filled cell. 0 = untouched, fills to
   *  the cell's chewRequired threshold, then converts to walkable. */
  chewProgress?: number;
}

export interface WeaponInstance {
  type: WeaponType;
  cooldown: number;
  angle: number;
  main: boolean;
}

export interface Segment extends Vec2 {
  weapon: WeaponInstance | null;
  armor?: number;
}

export interface PlayerColor {
  body: [number, number, number];
  glow: string;
  name: string;
}

export interface Buff {
  expires: number;
  desc: string;
  stacks?: number;
  multiplier?: number;
}

export interface Player {
  snake: Segment[];
  dir: Vec2;
  nextDir: Vec2;
  alive: boolean;
  health: number;
  maxHealth: number;
  color: PlayerColor;
  idx: number;
  respawnTimer: number;
  buffs: Record<string, Buff>;
  pendingGrowth: number;
  _slowTick: number;
  _fastTick: number;
}

export interface Food extends Vec2 {
  fruit: FruitType;
  age: number;
  maxAge: number;
}

export interface Bomb extends Vec2 {
  age: number;
  maxAge: number;
}

export interface WeaponPickup extends Vec2 {
  weapon: WeaponType;
  age: number;
  maxAge: number;
}

export type PowerPickupType = "shield" | "fireSpeed";

export interface PowerPickup extends Vec2 {
  type: PowerPickupType;
  age: number;
  maxAge: number;
}

export interface Barrier extends Vec2 {
  hp: number;
  maxHp: number;
  flashTimer: number;
}

export interface EnemyTower extends Vec2 {
  hp: number;
  maxHp: number;
  fireCooldown: number;
  flashTimer: number;
}

export interface Nest extends Vec2 {
  size: number;
  hp: number;
  maxHp: number;
  flashTimer: number;
}

export interface Enemy {
  x: number;
  y: number;
  type: EnemyType;
  hp: number;
  maxHp: number;
  fireCooldown: number;
  contactCooldown: number;
  slowed: boolean;
  slowTimer: number;
  flashTimer: number;
  phased?: boolean;
  _phaseTimer?: number;
  dotTimer?: number;
  dotDmg?: number;
  _dotTick?: number;
}

export interface Projectile {
  x: number;
  y: number;
  dx: number;
  dy: number;
  damage: number;
  size: number;
  color: string;
  friendly: boolean;
  life: number;
  owner?: number;
  pierce?: boolean;
  splash?: number;
  slow?: boolean;
  homing?: Enemy | Barrier | EnemyTower | null;
  chain?: number;
  dot?: boolean;
  targetPriority?: "enemy" | "barrier";
}

export interface Particle {
  x: number;
  y: number;
  dx: number;
  dy: number;
  life: number;
  color: string;
  size: number;
  text?: string;
}

export interface GameState {
  players: Player[];
  nest: Nest;
  foods: Food[];
  bombs: Bomb[];
  barriers: Barrier[];
  enemyTowers: EnemyTower[];
  weaponPickups: WeaponPickup[];
  powerPickups: PowerPickup[];
  enemies: Enemy[];
  projectiles: Projectile[];
  particles: Particle[];
  teamScore: number;
  wave: number;
  running: boolean;
  speed: number;
  highscore: number;
  waveRecord: number;
  newWaveRecord: boolean;
  snakeAccum: number;
  waveEnemyQueue: EnemyType[];
  nextFoodSpawn: number;
  nextBombSpawn: number;
  nextEnemySpawn: number;
  nextBarrierSpawn: number;
  nextTowerSpawn: number;
  nextConvoyScroll: number;
  routeDistance: number;
  routeGoal: number;
  waveTargetsTotal: number;
  waveTargetsDestroyed: number;
  waveTowerSpawnsRemaining: number;

  // Terrain layer: visible-grid cells. Indexed [y][x] (rows × cols).
  terrain: Cell[][];
  // Flow field for walker pathing toward the core. Indexed [y][x].
  // Each cell stores the next-step direction; null = unreachable.
  flowField: ({ dx: number; dy: number } | null)[][];
  // True when convoy scroll is gated by filled terrain in front of the nest.
  coreBlocked: boolean;
  // Per-wave terrain seed (deterministic gen).
  terrainSeed: number;

  // Death wall — slow-advancing kill zone from the left edge. Convoy scroll
  // pushes it back; stalls let it close in on the core.
  deathWallX: number;
  nextDeathWallTick: number;

  // Hitstop pause: when > 0, smoothUpdate + snakeTick freeze for that many ms.
  // Triggered on snake damage, big enemy kills, boss kills.
  hitstopMs: number;

  // Per-wave route progress checkpoint. Wave clears when routeDistance
  // exceeds this by WAVE_ROUTE_LENGTH cells (escort fantasy) — restores
  // a destination feel even on light-enemy waves.
  waveRouteStart: number;
}
