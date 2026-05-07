import test from 'node:test';
import assert from 'node:assert/strict';
import {
  enemyMobility,
} from '../../src/game/sim/director.ts';
import {
  applySnapshot,
  applyUpgrade,
  createWorld,
  getObservation,
  getSnapshot,
  skipUpgrade,
  stepWorld,
} from '../../src/game/sim/world.ts';
import { cargoOnPlayer } from '../../src/game/sim/cargo.ts';
import { hasGroundPathToCore, terrainCellAtPoint } from '../../src/game/sim/terrain.ts';
import type { PlayerInput, WorldSnapshot } from '../../src/game/sim/types.ts';

function step(world = createWorld(123), input: Partial<PlayerInput> = {}) {
  return stepWorld(world, [{
    playerId: 'p1',
    turn: 0,
    throttle: 1,
    ...input,
  }], 100);
}

function openAllTerrain(world: ReturnType<typeof createWorld>) {
  for (const cell of world.terrain) {
    cell.solid = false;
    cell.hardness = 0;
  }
}

test('creates deterministic continuous worlds from a seed', () => {
  const a = createWorld(42);
  const b = createWorld(42);

  assert.deepEqual(getSnapshot(a), getSnapshot(b));
});

test('moves the snake head continuously and advances route progress', () => {
  const world = createWorld(7);
  const before = getSnapshot(world);

  step(world, { turn: 1, throttle: 1 });
  const after = getSnapshot(world);

  assert.notEqual(after.players[0].head.x, before.players[0].head.x);
  assert.notEqual(after.players[0].head.y, before.players[0].head.y);
  assert.ok(after.routeProgress > before.routeProgress);
});

test('lets the snake travel beyond the initial viewport while escorting the route', () => {
  const world = createWorld(8);
  openAllTerrain(world);

  for (let i = 0; i < 520; i++) {
    step(world, { throttle: 1 });
  }

  assert.ok(world.core.x > world.config.width);
  assert.ok(world.players[0].head.x > world.config.width);
});

test('caps core travel when the route is complete', () => {
  const world = createWorld(10, { routeLength: 2200, survivalStopsEnabled: false });
  openAllTerrain(world);
  const routeEndX = world.core.x + world.config.routeLength;

  for (let i = 0; i < 2000; i++) {
    step(world, { throttle: 1 });
  }

  assert.equal(world.routeProgress, 1);
  assert.equal(world.core.x, routeEndX);
});

test('keeps snake body segments following at stable spacing', () => {
  const world = createWorld(9);

  for (let i = 0; i < 12; i++) {
    step(world, { turn: i < 6 ? 1 : -1, throttle: 1 });
  }

  const snake = getSnapshot(world).players[0];
  assert.ok(snake.body.length >= 5);

  const firstDistance = Math.hypot(
    snake.head.x - snake.body[0].x,
    snake.head.y - snake.body[0].y,
  );

  assert.ok(firstDistance > 8);
  assert.ok(firstDistance < 32);
});

test('eases snake speed toward the requested throttle', () => {
  const world = createWorld(24, { spawnInitialThreats: false });
  world.players[0].speed = 0;

  step(world, { throttle: 1 });
  const afterOneStep = world.players[0].speed;

  assert.ok(afterOneStep > 0);
  assert.ok(afterOneStep < world.config.snakeSpeed);

  for (let i = 0; i < 20; i++) {
    step(world, { throttle: 1 });
  }

  assert.ok(world.players[0].speed > world.config.snakeSpeed * 0.9);
});

test('braking decelerates faster than releasing to crawl', () => {
  const coastWorld = createWorld(25, { spawnInitialThreats: false });
  const brakeWorld = createWorld(25, { spawnInitialThreats: false });
  coastWorld.players[0].speed = coastWorld.config.snakeSpeed;
  brakeWorld.players[0].speed = brakeWorld.config.snakeSpeed;

  step(coastWorld, { throttle: 0.32 });
  step(brakeWorld, { throttle: 0 });

  assert.ok(brakeWorld.players[0].speed < coastWorld.players[0].speed);
});

test('analog turn settles near the desired direction without full-rate twitching', () => {
  const world = createWorld(26, { spawnInitialThreats: false });
  world.players[0].angle = -1.35;

  step(world, { turn: -0.2, throttle: 0.32 });

  assert.ok(world.players[0].angle < -1.35);
  assert.ok(world.players[0].angle > -1.45);
});

test('circle formation smoothly gathers body segments around the core', () => {
  const world = createWorld(22, { spawnInitialThreats: false });

  for (let i = 0; i < 80; i++) {
    step(world, { throttle: 0, formation: 'circle' });
  }

  const distances = world.players[0].body.map(segment => Math.hypot(segment.x - world.core.x, segment.y - world.core.y));
  const averageDistance = distances.reduce((sum, value) => sum + value, 0) / distances.length;

  assert.ok(averageDistance > 48);
  assert.ok(averageDistance < 105);
  assert.ok(world.players[0].formationMode === 'circle');
});

test('front arc formation places most body segments ahead of the core', () => {
  const world = createWorld(23, { spawnInitialThreats: false });

  for (let i = 0; i < 80; i++) {
    step(world, { throttle: 0, formation: 'frontArc' });
  }

  const aheadCount = world.players[0].body.filter(segment => segment.x > world.core.x).length;

  assert.ok(aheadCount >= Math.ceil(world.players[0].body.length * 0.75));
  assert.ok(world.players[0].formationMode === 'frontArc');
});

test('formation transitions preserve readable segment spacing', () => {
  const world = createWorld(27, { spawnInitialThreats: false });

  for (let i = 0; i < 30; i++) {
    step(world, { throttle: 0.32, formation: 'circle' });
  }

  const body = world.players[0].body;
  for (let index = 1; index < body.length; index++) {
    const gap = Math.hypot(body[index - 1].x - body[index].x, body[index - 1].y - body[index].y);
    assert.ok(gap > world.config.segmentSpacing * 0.45);
    assert.ok(gap < world.config.segmentSpacing * 2.4);
  }
});

test('collecting a pickup increases score and snake length', () => {
  const world = createWorld(1, { spawnInitialThreats: false });
  world.pickups = [{
    id: 'food-test',
    kind: 'food',
    x: world.players[0].head.x + 6,
    y: world.players[0].head.y,
    radius: 12,
  }];

  const beforeLength = world.players[0].body.length;
  const result = step(world);

  assert.equal(world.score, 25);
  assert.equal(world.players[0].body.length, beforeLength + 1);
  assert.ok(result.events.some(event => event.type === 'pickup_collected'));
});

test('starts with a weapon mounted on the first body segment', () => {
  const world = createWorld(11, { spawnInitialThreats: false });

  assert.equal(world.players[0].body[0].weapon?.kind, 'pea');
});

test('mounted weapons fire friendly projectiles at enemies in range', () => {
  const world = createWorld(12, { spawnInitialThreats: false });
  const segment = world.players[0].body[0];
  world.enemies = [{
    id: 'target-test',
    kind: 'chaser',
    x: segment.x + 72,
    y: segment.y,
    vx: 0,
    vy: 0,
    hp: 2,
    maxHp: 2,
    radius: 13,
    speed: 0,
    fireCooldownMs: 0,
    slowMs: 0,
    slowFactor: 1,
  }];

  step(world, { throttle: 0 });

  assert.ok(world.projectiles.some(projectile => projectile.friendly));
});

test('friendly projectiles damage enemies and award score on kill', () => {
  const world = createWorld(13, { spawnInitialThreats: false });
  world.projectiles = [{
    id: 'projectile-test',
    x: world.core.x + 60,
    y: world.core.y,
    vx: 0,
    vy: 0,
    radius: 5,
    damage: 2,
    friendly: true,
    color: '#66ff66',
    lifeMs: 300,
  }];
  world.enemies = [{
    id: 'target-test',
    kind: 'chaser',
    x: world.core.x + 60,
    y: world.core.y,
    vx: 0,
    vy: 0,
    hp: 2,
    maxHp: 2,
    radius: 13,
    speed: 0,
    fireCooldownMs: 0,
    slowMs: 0,
    slowFactor: 1,
  }];

  const result = step(world, { throttle: 0 });

  assert.equal(world.enemies.length, 0);
  assert.equal(world.score, 40);
  assert.ok(result.events.some(event => event.type === 'enemy_destroyed'));
});

test('enemy kills award run score but not upgrade gold credits', () => {
  const world = createWorld(44, { spawnInitialThreats: false });
  world.projectiles = [{
    id: 'projectile-test',
    x: world.core.x + 60,
    y: world.core.y,
    vx: 0,
    vy: 0,
    radius: 5,
    damage: 2,
    friendly: true,
    color: '#66ff66',
    lifeMs: 300,
  }];
  world.enemies = [{
    id: 'target-test',
    kind: 'chaser',
    x: world.core.x + 60,
    y: world.core.y,
    vx: 0,
    vy: 0,
    hp: 2,
    maxHp: 2,
    radius: 13,
    speed: 0,
    fireCooldownMs: 0,
    slowMs: 0,
    slowFactor: 1,
  }];

  step(world, { throttle: 0 });

  assert.equal(world.score, 40);
  assert.equal(world.goldCredits, 0);
});

test('shield and fire-speed pickups apply buffs', () => {
  const world = createWorld(14, { spawnInitialThreats: false });
  const head = world.players[0].head;
  world.pickups = [
    { id: 'shield-test', kind: 'shield', x: head.x + 4, y: head.y, radius: 12 },
    { id: 'speed-test', kind: 'fireSpeed', x: head.x + 5, y: head.y, radius: 12 },
  ];

  step(world, { throttle: 0 });

  assert.equal(world.players[0].buffs.shieldStacks, 3);
  assert.ok(world.players[0].buffs.fireSpeedMs > 0);
});

test('shooter enemies fire hostile projectiles toward the core', () => {
  const world = createWorld(15, { spawnInitialThreats: false });
  world.enemies = [{
    id: 'shooter-test',
    kind: 'shooter',
    x: world.core.x + 150,
    y: world.core.y,
    vx: 0,
    vy: 0,
    hp: 3,
    maxHp: 3,
    radius: 14,
    speed: 0,
    fireCooldownMs: 0,
    slowMs: 0,
    slowFactor: 1,
  }];

  step(world, { throttle: 0 });

  assert.ok(world.projectiles.some(projectile => !projectile.friendly));
});

test('snake body intercepts hostile projectiles before they hit the core', () => {
  const world = createWorld(19, { spawnInitialThreats: false });
  const segment = world.players[0].body[0];
  const bodyLengthBefore = world.players[0].body.length;
  const secondSegmentStart = { x: world.players[0].body[1].x, y: world.players[0].body[1].y };
  world.projectiles = [{
    id: 'hostile-shot-test',
    x: segment.x,
    y: segment.y,
    vx: 0,
    vy: 0,
    radius: 5,
    damage: 1,
    friendly: false,
    color: '#ff9b48',
    lifeMs: 300,
  }];

  const result = step(world, { throttle: 0 });

  assert.equal(world.core.hp, world.core.maxHp);
  assert.equal(world.projectiles.length, 0);
  assert.equal(world.players[0].body.length, bodyLengthBefore - 1);
  assert.equal(world.players[0].body[0].x, secondSegmentStart.x);
  assert.equal(world.players[0].body[0].y, secondSegmentStart.y);
  assert.ok(result.events.some(event => event.type === 'body_intercepted_projectile'));
  assert.ok(result.events.some(event => event.type === 'body_segment_destroyed'));
});

test('enemy body interception destroys the hit segment', () => {
  const world = createWorld(21, { spawnInitialThreats: false });
  const segment = world.players[0].body[0];
  const bodyLengthBefore = world.players[0].body.length;
  const secondSegmentStart = { x: world.players[0].body[1].x, y: world.players[0].body[1].y };
  world.enemies = [{
    id: 'tail-damage-test',
    kind: 'chaser',
    x: segment.x,
    y: segment.y,
    vx: 0,
    vy: 0,
    hp: 2,
    maxHp: 2,
    radius: 13,
    speed: 0,
    fireCooldownMs: 0,
    slowMs: 0,
    slowFactor: 1,
  }];

  const result = step(world, { throttle: 0 });

  assert.equal(world.players[0].body.length, bodyLengthBefore - 1);
  assert.equal(world.players[0].body[0].x, secondSegmentStart.x);
  assert.equal(world.players[0].body[0].y, secondSegmentStart.y);
  assert.equal(world.enemies.length, 0);
  assert.ok(result.events.some(event => event.type === 'body_segment_destroyed'));
});

test('shield stacks absorb body interception damage from enemies', () => {
  const world = createWorld(20, { spawnInitialThreats: false });
  const segment = world.players[0].body[0];
  const bodyLengthBefore = world.players[0].body.length;
  world.players[0].buffs.shieldStacks = 1;
  world.enemies = [{
    id: 'body-block-test',
    kind: 'chaser',
    x: segment.x,
    y: segment.y,
    vx: 0,
    vy: 0,
    hp: 2,
    maxHp: 2,
    radius: 13,
    speed: 0,
    fireCooldownMs: 0,
    slowMs: 0,
    slowFactor: 1,
  }];

  const result = step(world, { throttle: 0 });

  assert.equal(world.players[0].body.length, bodyLengthBefore);
  assert.equal(world.players[0].buffs.shieldStacks, 0);
  assert.equal(world.enemies.length, 0);
  assert.ok(result.events.some(event => event.type === 'enemy_blocked'));
});

test('ongoing director keeps spawning enemies after the starting encounter', () => {
  const world = createWorld(16, { spawnInitialThreats: false });

  for (let i = 0; i < 80; i++) {
    step(world, { throttle: 0 });
  }

  assert.ok(world.enemies.length > 0);
  assert.ok(world.director.spawnSerial > 0);
});

test('ongoing director keeps pickups available through longer runs', () => {
  const world = createWorld(17, { spawnInitialThreats: false });

  for (let i = 0; i < 140; i++) {
    step(world, { throttle: 0 });
  }

  assert.ok(world.pickups.length > 0);
  assert.ok(world.pickups.some(pickup => pickup.x > world.core.x));
});

test('opening thirty seconds start with light pressure and nearby help', () => {
  const world = createWorld(39);

  assert.ok(world.enemies.length <= 1);
  assert.ok(world.enemies.every(enemy => enemyMobility(enemy) === 'ground'));
  assert.ok(world.enemies.every(enemy => enemy.kind === 'chaser'));
  assert.ok(world.pickups.length >= 3);
  assert.ok(world.pickups.some(pickup => pickup.kind === 'food'));
  assert.ok(world.pickups.some(pickup => pickup.kind === 'shield'));
  assert.ok(world.pickups.every(pickup => pickup.x - world.players[0].head.x < 260));
});

test('opening director delays heavy pressure during the first thirty seconds', () => {
  const world = createWorld(40);

  for (let i = 0; i < 300; i++) {
    step(world, { throttle: 0 });
  }

  assert.ok(world.enemies.length <= 3);
  assert.ok(world.enemies.every(enemy => enemy.kind !== 'brute' && enemy.kind !== 'shooter'));
  assert.ok(world.enemies.every(enemy => enemyMobility(enemy) === 'ground'));
});

test('crawl phase switches to an anchor survival phase at the destination', () => {
  const world = createWorld(41, {
    spawnInitialThreats: false,
    survivalStopInterval: 1,
    upgradeStopsEnabled: false,
  });

  const result = step(world, { throttle: 0 });

  assert.equal(world.runPhase, 'survival');
  assert.equal(world.survivalWave, 1);
  assert.ok(world.survivalSpawnRemaining > 0);
  assert.ok(result.events.some(event => event.type === 'survival_start' && event.wave === 1));
});

test('anchor survival phase stops core crawl and spawns from multiple directions', () => {
  const world = createWorld(42, {
    spawnInitialThreats: false,
    survivalStopInterval: 1,
    upgradeStopsEnabled: false,
  });
  openAllTerrain(world);
  step(world, { throttle: 0 });
  const coreX = world.core.x;
  const routeDistance = world.routeDistance;

  for (let i = 0; i < 18; i++) {
    step(world, { throttle: 0 });
  }

  assert.equal(world.runPhase, 'survival');
  assert.equal(world.core.x, coreX);
  assert.equal(world.routeDistance, routeDistance);
  assert.ok(world.enemies.some(enemy => enemy.x < world.core.x));
  assert.ok(world.enemies.some(enemy => enemy.x > world.core.x));
});

test('clearing anchor survival resumes the next crawl screen', () => {
  const world = createWorld(43, {
    spawnInitialThreats: false,
    survivalStopInterval: 200,
    upgradeStopsEnabled: false,
  });
  openAllTerrain(world);
  world.nextSurvivalDistance = 1;
  step(world, { throttle: 0 });
  while (world.runPhase !== 'survival') {
    step(world, { throttle: 0 });
  }
  world.enemies = [];
  world.survivalSpawnRemaining = 0;

  for (let i = 0; i < 12; i++) {
    step(world, { throttle: 0 });
  }

  assert.equal(world.runPhase, 'crawl');
  assert.ok(world.nextSurvivalDistance > 1);
});

test('solid terrain resists the first bite before opening', () => {
  const world = createWorld(28, { spawnInitialThreats: false });
  const solidCell = world.terrain.find(cell => cell.solid && !cell.gold);
  assert.ok(solidCell);
  world.players[0].head.x = solidCell.x * world.config.terrainCellSize + world.config.terrainCellSize / 2;
  world.players[0].head.y = solidCell.y * world.config.terrainCellSize + world.config.terrainCellSize / 2;

  step(world, { throttle: 0 });

  assert.equal(solidCell.solid, true);
  for (let i = 0; i < 16; i++) {
    step(world, { throttle: 0 });
  }
  assert.equal(solidCell.solid, false);
});

test('chewing solid terrain slows snake movement to one fifth speed', () => {
  const openWorld = createWorld(37, { spawnInitialThreats: false });
  openAllTerrain(openWorld);
  openWorld.players[0].angle = 0;
  openWorld.players[0].speed = openWorld.config.snakeSpeed;
  const openStartX = openWorld.players[0].head.x;

  step(openWorld, { throttle: 1 });
  const openTravel = openWorld.players[0].head.x - openStartX;

  const blockedWorld = createWorld(37, { spawnInitialThreats: false });
  openAllTerrain(blockedWorld);
  blockedWorld.players[0].angle = 0;
  blockedWorld.players[0].speed = blockedWorld.config.snakeSpeed;
  const biteX = blockedWorld.players[0].head.x + blockedWorld.players[0].radius;
  const blockingCell = terrainCellAtPoint(blockedWorld, biteX, blockedWorld.players[0].head.y);
  assert.ok(blockingCell);
  blockingCell.solid = true;
  blockingCell.hardness = 10;
  const blockedStartX = blockedWorld.players[0].head.x;

  step(blockedWorld, { throttle: 1 });
  const blockedTravel = blockedWorld.players[0].head.x - blockedStartX;

  assert.ok(openTravel > 0);
  assert.ok(Math.abs(blockedTravel - openTravel / 5) < 0.001);
});

test('snake slows before the first full-speed step into a wall', () => {
  const world = createWorld(38, { spawnInitialThreats: false });
  openAllTerrain(world);
  const player = world.players[0];
  player.angle = 0;
  player.speed = world.config.snakeSpeed;
  const openTravel = world.config.snakeSpeed * 0.1;
  const biteRadius = player.radius + world.config.terrainCellSize * 0.42;
  const blockingCell = terrainCellAtPoint(world, player.head.x + openTravel + biteRadius * 0.5, player.head.y);
  assert.ok(blockingCell);
  blockingCell.solid = true;
  blockingCell.hardness = 10;
  const startX = player.head.x;

  step(world, { throttle: 1 });

  assert.ok(player.head.x - startX <= openTravel / 5 + 0.001);
});

test('forward route starts as a narrow seam that must be widened for the core', () => {
  const world = createWorld(36, { spawnInitialThreats: false });
  const head = world.players[0].head;
  const aheadX = head.x + world.config.terrainCellSize * 2;
  const aheadCellX = Math.floor(aheadX / world.config.terrainCellSize);
  const pathY = (world.terrainPath[aheadCellX] ?? 0) * world.config.terrainCellSize + world.config.terrainCellSize / 2;
  const center = terrainCellAtPoint(world, aheadX, pathY);
  const upperShoulder = terrainCellAtPoint(world, aheadX, pathY - world.config.terrainCellSize);
  const lowerShoulder = terrainCellAtPoint(world, aheadX, pathY + world.config.terrainCellSize);

  assert.ok(center);
  assert.ok(upperShoulder);
  assert.ok(lowerShoulder);
  assert.equal(center.solid, false);
  assert.ok(upperShoulder.solid || lowerShoulder.solid);
});

test('plain mud does not fill empty body wagons with cargo', () => {
  const world = createWorld(31, { spawnInitialThreats: false });
  const solidCell = world.terrain.find(cell => cell.solid && !cell.gold);
  assert.ok(solidCell);
  world.players[0].head.x = solidCell.x * world.config.terrainCellSize + world.config.terrainCellSize / 2;
  world.players[0].head.y = solidCell.y * world.config.terrainCellSize + world.config.terrainCellSize / 2;

  for (let i = 0; i < 8; i++) {
    step(world, { throttle: 0 });
  }

  assert.equal(cargoOnPlayer(world.players[0]), 0);
});

test('gold veins load cargo only after grinding through them', () => {
  const world = createWorld(33, { spawnInitialThreats: false });
  const vein = world.terrain.find(cell => cell.solid);
  assert.ok(vein);
  vein.gold = 6;
  world.players[0].head.x = vein.x * world.config.terrainCellSize + world.config.terrainCellSize / 2;
  world.players[0].head.y = vein.y * world.config.terrainCellSize + world.config.terrainCellSize / 2;

  step(world, { throttle: 0 });
  assert.equal(cargoOnPlayer(world.players[0]), 0);

  for (let i = 0; i < 28; i++) {
    step(world, { throttle: 0 });
  }
  assert.ok(cargoOnPlayer(world.players[0]) >= 6);
});

test('loaded body wagons deposit gold when they reach the core', () => {
  const world = createWorld(32, { spawnInitialThreats: false });
  const wagon = world.players[0].body[1];
  wagon.x = world.core.x;
  wagon.y = world.core.y;
  wagon.weapon = null;
  wagon.cargoGold = 2;

  const result = step(world, { throttle: 0 });

  assert.equal(wagon.cargoGold, 0);
  assert.equal(world.score, 50);
  assert.equal(world.goldCredits, 50);
  assert.ok(result.events.some(event => event.type === 'gold_deposited' && event.amount === 2));
});

test('early route guarantees a visible gold vein before the first shop', () => {
  const world = createWorld(45, {
    spawnInitialThreats: false,
    upgradeStopsEnabled: true,
    upgradeStopInterval: 900,
  });
  const player = world.players[0];
  const nearbyGold = world.terrain.filter(cell => {
    if (!cell.solid || (cell.gold ?? 0) <= 0) return false;
    const x = cell.x * world.config.terrainCellSize + world.config.terrainCellSize / 2;
    const y = cell.y * world.config.terrainCellSize + world.config.terrainCellSize / 2;
    return x > player.head.x + 100 && x < player.head.x + 280 && Math.abs(y - player.head.y) < world.config.terrainCellSize * 3.5;
  });

  assert.ok(nearbyGold.length > 0);
});

test('smart upgrade stops pause the route and offer three choices', () => {
  const world = createWorld(34, {
    spawnInitialThreats: false,
    upgradeStopsEnabled: true,
    upgradeStopInterval: 1,
  });

  const result = step(world, { throttle: 0 });
  const pausedDistance = world.routeDistance;
  const pausedCoreX = world.core.x;
  step(world, { throttle: 1 });

  assert.equal(world.pausedForUpgrade, true);
  assert.equal(world.upgradeChoices.length, 3);
  assert.equal(world.routeDistance, pausedDistance);
  assert.equal(world.core.x, pausedCoreX);
  assert.ok(result.events.some(event => event.type === 'upgrade_stop'));
});

test('buying an upgrade spends delivered gold credits, applies the upgrade, and resumes play', () => {
  const world = createWorld(35, {
    spawnInitialThreats: false,
    upgradeStopsEnabled: true,
    upgradeStopInterval: 1,
  });
  world.score = 200;
  world.goldCredits = 200;
  step(world, { throttle: 0 });
  const choice = world.upgradeChoices.find(candidate => candidate.kind === 'wagonCapacity');
  assert.ok(choice);

  const result = applyUpgrade(world, choice.id);

  assert.equal(result, true);
  assert.equal(world.pausedForUpgrade, false);
  assert.equal(world.upgrades.wagonCapacity, 4);
  assert.equal(world.score, 200);
  assert.equal(world.goldCredits, 200 - choice.cost);
  assert.equal(world.upgradeChoices.length, 0);
});

test('upgrade chamber can be skipped without buying to avoid a hard lock', () => {
  const world = createWorld(46, {
    spawnInitialThreats: false,
    upgradeStopsEnabled: true,
    upgradeStopInterval: 20,
    survivalStopsEnabled: false,
  });
  openAllTerrain(world);
  world.nextUpgradeDistance = 1;
  step(world, { throttle: 0 });
  const pausedDistance = world.routeDistance;

  const result = skipUpgrade(world);
  step(world, { throttle: 1 });

  assert.equal(result, true);
  assert.equal(world.pausedForUpgrade, false);
  assert.equal(world.upgradeChoices.length, 0);
  assert.ok(world.routeDistance > pausedDistance);
});

test('core slows down and chews when mud blocks its forward path', () => {
  const world = createWorld(29, { spawnInitialThreats: false });
  const sampleX = world.core.x + world.core.radius + world.config.terrainCellSize * 0.35;
  const blockingCell = terrainCellAtPoint(world, sampleX, world.core.y);
  assert.ok(blockingCell);
  blockingCell.solid = true;
  const expectedOpenDistance = world.config.coreSpeed * 0.1;

  step(world, { throttle: 0 });

  assert.ok(world.routeDistance < expectedOpenDistance * 0.5);
});

test('ground enemies spawn on an open path toward the core', () => {
  const world = createWorld(1);
  const groundEnemies = world.enemies.filter(enemy => enemyMobility(enemy) === 'ground');

  assert.ok(groundEnemies.length > 0);
  assert.ok(groundEnemies.every(enemy => hasGroundPathToCore(world, enemy.x, enemy.y)));
});

test('long route does not complete during a normal multi-minute prototype window', () => {
  const world = createWorld(18, { spawnInitialThreats: false });

  for (let i = 0; i < 3200; i++) {
    step(world, { throttle: 0 });
  }

  assert.ok(world.routeProgress < 1);
  assert.ok(world.routeDistance > 1000);
});

test('enemy contact damages the core and emits an event', () => {
  const world = createWorld(2, { spawnInitialThreats: false });
  world.enemies = [{
    id: 'enemy-test',
    kind: 'chaser',
    x: world.core.x + 5,
    y: world.core.y,
    vx: 0,
    vy: 0,
    hp: 1,
    maxHp: 1,
    radius: 13,
    speed: 0,
    fireCooldownMs: 0,
    slowMs: 0,
    slowFactor: 1,
  }];

  const hpBefore = world.core.hp;
  const result = step(world, { throttle: 0 });

  assert.equal(world.core.hp, hpBefore - 1);
  assert.ok(result.events.some(event => event.type === 'core_damaged'));
});

test('observation exposes continuous and tactical agent state', () => {
  const world = createWorld(3);
  const observation = getObservation(world, 'p1');

  assert.equal(observation.playerId, 'p1');
  assert.equal(typeof observation.core.x, 'number');
  assert.equal(typeof observation.snake.angle, 'number');
  assert.ok(observation.body.length > 0);
  assert.ok(observation.enemies.length > 0);
  assert.ok(observation.pickups.length > 0);
  assert.equal(typeof observation.tactical.nearestPickupDistance, 'number');
});

test('snapshots can be applied to another world for future network sync', () => {
  const source = createWorld(5);
  step(source, { turn: 1, throttle: 1 });

  const target = createWorld(99);
  const snapshot: WorldSnapshot = getSnapshot(source);
  applySnapshot(target, snapshot);

  assert.deepEqual(getSnapshot(target), snapshot);
});
