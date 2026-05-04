import { angleDelta, angleTo, createRng, distance } from './math.ts';
import { resolveEnemyBodyBlocks, resolveCoreHits, resolvePickups, stepEnemyWeapons, stepProjectiles, stepWeapons } from './combat.ts';
import { random, spawnInitialEnemy, spawnInitialPickup, stepDirector } from './director.ts';
import { stepBuffs, stepCore, stepEnemies, stepPlayers } from './movement.ts';
import type {
  AgentObservation,
  BodySegment,
  EnemyState,
  GameEvent,
  PickupState,
  PlayerInput,
  ProjectileState,
  SnakePlayer,
  StepResult,
  TacticalObservation,
  World,
  WorldConfig,
  WorldSnapshot,
} from './types.ts';

const DEFAULT_CONFIG: WorldConfig = {
  width: 960,
  height: 540,
  routeLength: 30000,
  coreSpeed: 34,
  snakeSpeed: 128,
  snakeTurnRate: Math.PI * 1.35,
  segmentSpacing: 18,
  spawnInitialThreats: true,
  enemySpawnBaseMs: 1800,
  pickupSpawnBaseMs: 2600,
  maxEnemies: 9,
  maxPickups: 7,
};

function cloneBody(body: BodySegment[]): BodySegment[] {
  return body.map(segment => ({ ...segment }));
}

function cloneEnemies(enemies: EnemyState[]): EnemyState[] {
  return enemies.map(enemy => ({ ...enemy }));
}

function clonePickups(pickups: PickupState[]): PickupState[] {
  return pickups.map(pickup => ({ ...pickup }));
}

function cloneProjectiles(projectiles: ProjectileState[]): ProjectileState[] {
  return projectiles.map(projectile => ({ ...projectile }));
}

function clonePlayer(player: SnakePlayer): SnakePlayer {
  return {
    ...player,
    head: { ...player.head },
    body: cloneBody(player.body),
    buffs: { ...player.buffs },
  };
}

function makeInitialBody(headX: number, headY: number, spacing: number): BodySegment[] {
  return Array.from({ length: 6 }, (_, index) => ({
    x: headX - spacing * (index + 1),
    y: headY,
    radius: 8,
    weapon: index === 0 ? { kind: 'pea' as const, cooldownMs: 0, angle: 0 } : null,
    hp: 1,
    maxHp: 1,
  }));
}

function cleanupRunObjects(world: World) {
  const backLimit = world.core.x - 420;
  world.pickups = world.pickups.filter(pickup => pickup.x > backLimit);
  world.enemies = world.enemies.filter(enemy => enemy.x > backLimit && enemy.y > -120 && enemy.y < world.config.height + 120);
  world.projectiles = world.projectiles.filter(projectile => projectile.x > backLimit && projectile.y > -160 && projectile.y < world.config.height + 160);
}

export function createWorld(seed: number, configOverrides: Partial<WorldConfig> = {}): World {
  const config = { ...DEFAULT_CONFIG, ...configOverrides };
  const rng = createRng(seed);
  const core = {
    x: config.width * 0.32,
    y: config.height * 0.5,
    hp: 10,
    maxHp: 10,
    radius: 24,
  };
  const head = {
    x: core.x + 92,
    y: core.y,
  };

  const world: World = {
    seed,
    rngState: rng.getState(),
    tick: 0,
    timeMs: 0,
    config,
    core,
    players: [{
      id: 'p1',
      head,
      angle: 0,
      speed: 0,
      radius: 10,
      formationMode: 'follow',
      body: makeInitialBody(head.x, head.y, config.segmentSpacing),
      buffs: {
        shieldStacks: 0,
        fireSpeedMs: 0,
      },
    }],
    enemies: [],
    pickups: [],
    projectiles: [],
    director: {
      enemySpawnMs: 1000,
      pickupSpawnMs: 1400,
      spawnSerial: 0,
    },
    score: 0,
    routeDistance: 0,
    routeProgress: 0,
  };

  if (config.spawnInitialThreats) {
    world.enemies = [spawnInitialEnemy(rng, config, 0), spawnInitialEnemy(rng, config, 1), spawnInitialEnemy(rng, config, 2)];
    world.pickups = [
      spawnInitialPickup(rng, config, 0),
      spawnInitialPickup(rng, config, 1),
      spawnInitialPickup(rng, config, 2),
    ];
  }

  world.rngState = rng.getState();
  return world;
}

export function stepWorld(world: World, inputs: PlayerInput[], dtMs: number): StepResult {
  const dt = Math.min(0.05, Math.max(0, dtMs / 1000));
  const events: GameEvent[] = [];

  world.tick += 1;
  world.timeMs += dtMs;
  stepBuffs(world, dtMs);
  stepCore(world, dt);
  stepDirector(world, dtMs);
  stepPlayers(world, inputs, dt);
  resolvePickups(world, events);
  stepEnemies(world, dt, dtMs);
  stepEnemyWeapons(world, dtMs);
  stepWeapons(world, events, dtMs);
  stepProjectiles(world, events, dtMs);
  resolveCoreHits(world, events);
  resolveEnemyBodyBlocks(world, events);
  cleanupRunObjects(world);

  return {
    events,
    snapshot: getSnapshot(world),
  };
}

export function getSnapshot(world: World): WorldSnapshot {
  return {
    version: 1,
    seed: world.seed,
    rngState: world.rngState,
    tick: world.tick,
    timeMs: world.timeMs,
    config: { ...world.config },
    core: { ...world.core },
    players: world.players.map(clonePlayer),
    enemies: cloneEnemies(world.enemies),
    pickups: clonePickups(world.pickups),
    projectiles: cloneProjectiles(world.projectiles),
    director: { ...world.director },
    score: world.score,
    routeDistance: world.routeDistance,
    routeProgress: world.routeProgress,
  };
}

export function applySnapshot(world: World, snapshot: WorldSnapshot) {
  world.seed = snapshot.seed;
  world.rngState = snapshot.rngState;
  world.tick = snapshot.tick;
  world.timeMs = snapshot.timeMs;
  world.config = { ...snapshot.config };
  world.core = { ...snapshot.core };
  world.players = snapshot.players.map(clonePlayer);
  world.enemies = cloneEnemies(snapshot.enemies);
  world.pickups = clonePickups(snapshot.pickups);
  world.projectiles = cloneProjectiles(snapshot.projectiles);
  world.director = { ...snapshot.director };
  world.score = snapshot.score;
  world.routeDistance = snapshot.routeDistance;
  world.routeProgress = snapshot.routeProgress;
}

function nearestAngleAndDistance(origin: { x: number; y: number; angle: number }, targets: { x: number; y: number }[]) {
  if (targets.length === 0) {
    return { angle: 0, distance: Number.POSITIVE_INFINITY };
  }

  let nearest = targets[0];
  let nearestDistance = distance(origin, nearest);
  for (const target of targets.slice(1)) {
    const candidate = distance(origin, target);
    if (candidate < nearestDistance) {
      nearest = target;
      nearestDistance = candidate;
    }
  }

  return {
    angle: angleDelta(origin.angle, angleTo(origin, nearest)),
    distance: nearestDistance,
  };
}

function getTacticalObservation(world: World, player: SnakePlayer): TacticalObservation {
  const enemy = nearestAngleAndDistance({ ...player.head, angle: player.angle }, world.enemies);
  const pickup = nearestAngleAndDistance({ ...player.head, angle: player.angle }, world.pickups);
  const closeEnemies = world.enemies.filter(target => distance(target, world.core) < 180).length;
  const frontBody = player.body.filter(segment => segment.x > world.core.x).length / Math.max(1, player.body.length);

  return {
    nearestEnemyAngle: enemy.angle,
    nearestEnemyDistance: enemy.distance,
    nearestPickupAngle: pickup.angle,
    nearestPickupDistance: pickup.distance,
    coreThreatLevel: closeEnemies,
    bodyCoverageFront: frontBody,
    bodyCoverageBack: 1 - frontBody,
    routeProgress: world.routeProgress,
  };
}

export function getObservation(world: World, playerId: string): AgentObservation {
  const player = world.players.find(candidate => candidate.id === playerId) ?? world.players[0];

  return {
    playerId: player.id,
    core: { ...world.core },
    snake: {
      headX: player.head.x,
      headY: player.head.y,
      angle: player.angle,
      speed: player.speed,
      length: player.body.length + 1,
      formationMode: player.formationMode,
    },
    body: cloneBody(player.body),
    enemies: cloneEnemies(world.enemies),
    pickups: clonePickups(world.pickups),
    projectiles: cloneProjectiles(world.projectiles),
    routeProgress: world.routeProgress,
    tactical: getTacticalObservation(world, player),
  };
}
