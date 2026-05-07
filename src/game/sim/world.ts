import { angleDelta, angleTo, createRng, distance } from './math.ts';
import { resolveEnemyBodyBlocks, resolveCoreHits, resolvePickups, stepEnemyWeapons, stepProjectiles, stepWeapons } from './combat.ts';
import { resolveCargoDeposits } from './cargo.ts';
import { makeEnemy, stepDirector } from './director.ts';
import { stepBuffs, stepCore, stepEnemies, stepPlayers } from './movement.ts';
import { generateTerrain, getTerrainPathY, openTerrainDisc, seedOpeningGoldVein, tickTerrain } from './terrain.ts';
import { applyUpgradeChoice, maybeTriggerUpgradeStop, skipUpgradeChoice } from './upgrades.ts';
import type {
  AgentObservation,
  BodySegment,
  EnemyState,
  GameEvent,
  PickupState,
  PlayerInput,
  ProjectileState,
  SnakePlayer,
  TerrainCell,
  StepResult,
  TacticalObservation,
  UpgradeChoice,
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
  terrainCellSize: 36,
  upgradeStopsEnabled: false,
  upgradeStopInterval: 1800,
  survivalStopsEnabled: true,
  survivalStopInterval: 860,
};

const OPENING_ENEMY_DELAY_MS = 7200;
const OPENING_PICKUP_DELAY_MS = 850;
const ANCHOR_CAVERN_RADIUS = 230;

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

function cloneTerrain(terrain: TerrainCell[]): TerrainCell[] {
  return terrain.map(cell => ({ ...cell }));
}

function cloneUpgradeChoices(choices: UpgradeChoice[]): UpgradeChoice[] {
  return choices.map(choice => ({ ...choice }));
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

function addOpeningEnemy(world: World) {
  const x = world.core.x + world.config.width * 0.72;
  world.enemies.push(makeEnemy('opening-chaser-0', 'chaser', x, getTerrainPathY(world, x), 0.72));
}

function addOpeningPickups(world: World) {
  const player = world.players[0];
  if (!player) return;

  const specs: Array<{ kind: PickupState['kind']; offsetX: number; offsetY: number; weaponKind?: PickupState['weaponKind'] }> = [
    { kind: 'food', offsetX: 78, offsetY: 0 },
    { kind: 'shield', offsetX: 140, offsetY: -28 },
    { kind: 'weapon', offsetX: 205, offsetY: 28, weaponKind: 'frost' },
  ];

  for (const [index, spec] of specs.entries()) {
    const x = player.head.x + spec.offsetX;
    world.pickups.push({
      id: `opening-${spec.kind}-${index}`,
      kind: spec.kind,
      x,
      y: getTerrainPathY(world, x) + spec.offsetY,
      radius: 12,
      weaponKind: spec.weaponKind,
    });
  }
}

function startSurvivalPhase(world: World, events: GameEvent[]) {
  world.runPhase = 'survival';
  world.survivalWave += 1;
  world.survivalSpawnRemaining = 4 + world.survivalWave;
  world.survivalClearMs = 0;
  world.director.survivalSpawnMs = 250;
  openTerrainDisc(world, world.core.x, world.core.y, ANCHOR_CAVERN_RADIUS);
  events.push({ type: 'survival_start', wave: world.survivalWave });
}

function maybeStartSurvivalPhase(world: World, events: GameEvent[]) {
  if (!world.config.survivalStopsEnabled || world.runPhase !== 'crawl' || world.pausedForUpgrade) return;
  if (world.routeDistance < world.nextSurvivalDistance) return;
  startSurvivalPhase(world, events);
}

export function createWorld(seed: number, configOverrides: Partial<WorldConfig> = {}): World {
  const config = { ...DEFAULT_CONFIG, ...configOverrides };
  const rng = createRng(seed);
  const { terrain, terrainPath } = generateTerrain(rng, config);
  const coreStartX = config.width * 0.32;
  const coreStartCellX = Math.floor(coreStartX / config.terrainCellSize);
  const coreStartCellY = terrainPath[coreStartCellX] ?? Math.floor(config.height / config.terrainCellSize / 2);
  const coreStartY = coreStartCellY * config.terrainCellSize + config.terrainCellSize / 2;
  const core = {
    x: coreStartX,
    y: coreStartY,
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
    terrain,
    terrainPath,
    runPhase: 'crawl',
    nextSurvivalDistance: config.survivalStopInterval,
    survivalWave: 0,
    survivalSpawnRemaining: 0,
    survivalClearMs: 0,
    pausedForUpgrade: false,
    nextUpgradeDistance: config.upgradeStopInterval,
    upgradeChoices: [],
    upgrades: {
      wagonCapacity: 3,
      digRadiusBonus: 0,
      depositRadiusBonus: 0,
    },
    director: {
      enemySpawnMs: OPENING_ENEMY_DELAY_MS,
      pickupSpawnMs: OPENING_PICKUP_DELAY_MS,
      survivalSpawnMs: 0,
      spawnSerial: 0,
    },
    score: 0,
    goldCredits: 0,
    routeDistance: 0,
    routeProgress: 0,
  };

  seedOpeningGoldVein(world);

  if (config.spawnInitialThreats) {
    addOpeningEnemy(world);
    addOpeningPickups(world);
  }

  return world;
}

export function stepWorld(world: World, inputs: PlayerInput[], dtMs: number): StepResult {
  const dt = Math.min(0.05, Math.max(0, dtMs / 1000));
  const events: GameEvent[] = [];

  if (world.pausedForUpgrade) {
    return {
      events,
      snapshot: getSnapshot(world),
    };
  }

  world.tick += 1;
  world.timeMs += dtMs;
  tickTerrain(world, dtMs);
  stepBuffs(world, dtMs);
  stepCore(world, dt);
  maybeStartSurvivalPhase(world, events);
  stepDirector(world, dtMs, events);
  resolveCargoDeposits(world, events);
  stepPlayers(world, inputs, dt, events);
  resolveCargoDeposits(world, events);
  resolvePickups(world, events);
  stepEnemies(world, dt, dtMs);
  stepEnemyWeapons(world, dtMs);
  stepWeapons(world, events, dtMs);
  stepProjectiles(world, events, dtMs);
  resolveCoreHits(world, events);
  resolveEnemyBodyBlocks(world, events);
  cleanupRunObjects(world);
  maybeTriggerUpgradeStop(world, events);

  return {
    events,
    snapshot: getSnapshot(world),
  };
}

export function applyUpgrade(world: World, choiceId: string) {
  return applyUpgradeChoice(world, choiceId);
}

export function skipUpgrade(world: World) {
  return skipUpgradeChoice(world);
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
    terrain: cloneTerrain(world.terrain),
    terrainPath: [...world.terrainPath],
    runPhase: world.runPhase,
    nextSurvivalDistance: world.nextSurvivalDistance,
    survivalWave: world.survivalWave,
    survivalSpawnRemaining: world.survivalSpawnRemaining,
    survivalClearMs: world.survivalClearMs,
    pausedForUpgrade: world.pausedForUpgrade,
    nextUpgradeDistance: world.nextUpgradeDistance,
    upgradeChoices: cloneUpgradeChoices(world.upgradeChoices),
    upgrades: { ...world.upgrades },
    director: { ...world.director },
    score: world.score,
    goldCredits: world.goldCredits,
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
  world.terrain = cloneTerrain(snapshot.terrain);
  world.terrainPath = [...snapshot.terrainPath];
  world.runPhase = snapshot.runPhase;
  world.nextSurvivalDistance = snapshot.nextSurvivalDistance;
  world.survivalWave = snapshot.survivalWave;
  world.survivalSpawnRemaining = snapshot.survivalSpawnRemaining;
  world.survivalClearMs = snapshot.survivalClearMs;
  world.pausedForUpgrade = snapshot.pausedForUpgrade;
  world.nextUpgradeDistance = snapshot.nextUpgradeDistance;
  world.upgradeChoices = cloneUpgradeChoices(snapshot.upgradeChoices);
  world.upgrades = { ...snapshot.upgrades };
  world.director = { ...snapshot.director };
  world.score = snapshot.score;
  world.goldCredits = snapshot.goldCredits;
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
