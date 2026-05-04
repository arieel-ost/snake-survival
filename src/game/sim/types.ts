export type Vec2 = {
  x: number;
  y: number;
};

export type PlayerInput = {
  playerId: string;
  turn: number;
  throttle: number;
  ability?: 'dash' | 'coil' | 'shield';
  formation?: FormationMode;
};

export type FormationMode = 'follow' | 'circle' | 'frontArc';

export type WorldConfig = {
  width: number;
  height: number;
  routeLength: number;
  coreSpeed: number;
  snakeSpeed: number;
  snakeTurnRate: number;
  segmentSpacing: number;
  spawnInitialThreats: boolean;
  enemySpawnBaseMs: number;
  pickupSpawnBaseMs: number;
  maxEnemies: number;
  maxPickups: number;
};

export type RunDirector = {
  enemySpawnMs: number;
  pickupSpawnMs: number;
  spawnSerial: number;
};

export type CoreState = Vec2 & {
  hp: number;
  maxHp: number;
  radius: number;
};

export type BodySegment = Vec2 & {
  radius: number;
  weapon?: WeaponInstance | null;
  hp: number;
  maxHp: number;
};

export type WeaponKind = 'pea' | 'frost' | 'laser' | 'kanone' | 'blitz' | 'rakete';

export type WeaponInstance = {
  kind: WeaponKind;
  cooldownMs: number;
  angle: number;
};

export type PlayerBuffs = {
  shieldStacks: number;
  fireSpeedMs: number;
};

export type SnakePlayer = {
  id: string;
  head: Vec2;
  angle: number;
  speed: number;
  radius: number;
  formationMode: FormationMode;
  body: BodySegment[];
  buffs: PlayerBuffs;
};

export type EnemyState = Vec2 & {
  id: string;
  kind: 'chaser' | 'shooter' | 'brute' | 'schwarm' | 'bomber' | 'geist' | 'splitter';
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  radius: number;
  speed: number;
  fireCooldownMs: number;
  slowMs: number;
  slowFactor: number;
};

export type PickupState = Vec2 & {
  id: string;
  kind: 'food' | 'weapon' | 'shield' | 'fireSpeed';
  radius: number;
  weaponKind?: WeaponKind;
};

export type ProjectileState = Vec2 & {
  id: string;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  friendly: boolean;
  color: string;
  lifeMs: number;
  pierce?: number;
  splash?: number;
  slowFactor?: number;
  slowDurationMs?: number;
  chain?: number;
  chainRange?: number;
  homing?: number;
  targetId?: string;
};

export type GameEvent =
  | { type: 'pickup_collected'; playerId: string; pickupId: string }
  | { type: 'weapon_mounted'; playerId: string; pickupId: string; weaponKind: WeaponKind }
  | { type: 'buff_applied'; playerId: string; pickupId: string; buff: 'shield' | 'fireSpeed' }
  | { type: 'weapon_fired'; playerId: string; weaponKind: WeaponKind }
  | { type: 'enemy_destroyed'; enemyId: string }
  | { type: 'body_intercepted_projectile'; playerId: string; projectileId: string }
  | { type: 'body_segment_destroyed'; playerId: string; segmentIndex: number; hadWeapon: boolean }
  | { type: 'weapon_lost'; playerId: string; weaponKind: WeaponKind }
  | { type: 'core_damaged'; enemyId: string; damage: number }
  | { type: 'enemy_blocked'; enemyId: string; playerId: string };

export type World = {
  seed: number;
  rngState: number;
  tick: number;
  timeMs: number;
  config: WorldConfig;
  core: CoreState;
  players: SnakePlayer[];
  enemies: EnemyState[];
  pickups: PickupState[];
  projectiles: ProjectileState[];
  director: RunDirector;
  score: number;
  routeDistance: number;
  routeProgress: number;
};

export type CoreSnapshot = CoreState;
export type PlayerSnapshot = SnakePlayer;
export type EnemySnapshot = EnemyState;
export type PickupSnapshot = PickupState;
export type ProjectileSnapshot = ProjectileState;

export type WorldSnapshot = {
  version: 1;
  seed: number;
  rngState: number;
  tick: number;
  timeMs: number;
  config: WorldConfig;
  core: CoreSnapshot;
  players: PlayerSnapshot[];
  enemies: EnemySnapshot[];
  pickups: PickupSnapshot[];
  projectiles: ProjectileSnapshot[];
  director: RunDirector;
  score: number;
  routeDistance: number;
  routeProgress: number;
};

export type TacticalObservation = {
  nearestEnemyAngle: number;
  nearestEnemyDistance: number;
  nearestPickupAngle: number;
  nearestPickupDistance: number;
  coreThreatLevel: number;
  bodyCoverageFront: number;
  bodyCoverageBack: number;
  routeProgress: number;
};

export type AgentObservation = {
  playerId: string;
  core: CoreSnapshot;
  snake: {
    headX: number;
    headY: number;
    angle: number;
    speed: number;
    length: number;
    formationMode: FormationMode;
  };
  body: BodySegment[];
  enemies: EnemySnapshot[];
  pickups: PickupSnapshot[];
  projectiles: ProjectileSnapshot[];
  routeProgress: number;
  tactical: TacticalObservation;
};

export type StepResult = {
  events: GameEvent[];
  snapshot: WorldSnapshot;
};
