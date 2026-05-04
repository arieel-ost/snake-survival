import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applySnapshot,
  createWorld,
  getObservation,
  getSnapshot,
  stepWorld,
} from '../../src/game/sim/world.ts';
import type { PlayerInput, WorldSnapshot } from '../../src/game/sim/types.ts';

function step(world = createWorld(123), input: Partial<PlayerInput> = {}) {
  return stepWorld(world, [{
    playerId: 'p1',
    turn: 0,
    throttle: 1,
    ...input,
  }], 100);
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

  for (let i = 0; i < 520; i++) {
    step(world, { throttle: 1 });
  }

  assert.ok(world.core.x > world.config.width);
  assert.ok(world.players[0].head.x > world.config.width);
});

test('caps core travel when the route is complete', () => {
  const world = createWorld(10, { routeLength: 2200 });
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

test('long route does not complete during a normal multi-minute prototype window', () => {
  const world = createWorld(18, { spawnInitialThreats: false });

  for (let i = 0; i < 3200; i++) {
    step(world, { throttle: 0 });
  }

  assert.ok(world.routeProgress < 1);
  assert.ok(world.routeDistance > 5000);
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
