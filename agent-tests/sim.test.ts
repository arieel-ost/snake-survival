import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createAgentState,
  getObservation,
  renderAscii,
  stepAgent,
} from '../src/agent/sim.ts';

test('scrolls the route and shifts world objects left on scroll ticks', () => {
  const state = createAgentState({
    seed: 1,
    width: 12,
    height: 8,
    scrollEvery: 1,
    routeGoal: 5,
    spawnsEnabled: false,
  });
  state.obstacles.push({ id: 'block-1', x: 10, y: 3, type: 'block', hp: 2 });

  const result = stepAgent(state, 'right');

  assert.equal(result.observation.routeProgress, 1);
  assert.equal(result.state.routeProgress, result.observation.routeProgress);
  assert.equal(result.observation.obstacles[0].x, 9);
  assert.equal(result.done, false);
});

test('collecting food grows the snake and returns positive reward', () => {
  const state = createAgentState({
    seed: 2,
    width: 12,
    height: 8,
    scrollEvery: 99,
    spawnsEnabled: false,
  });
  const startLength = state.snake.body.length;
  state.pickups.push({ id: 'food-1', x: state.snake.head.x + 1, y: state.snake.head.y, type: 'food' });

  const result = stepAgent(state, 'right');

  assert.equal(result.observation.snake.length, startLength + 1);
  assert.equal(result.observation.pickups.length, 0);
  assert.ok(result.reward > 0);
});

test('staying in place preserves the snake body shape', () => {
  const state = createAgentState({
    seed: 6,
    width: 12,
    height: 8,
    scrollEvery: 99,
    spawnsEnabled: false,
  });
  const before = state.snake.body.map(segment => ({ ...segment }));

  const result = stepAgent(state, 'stay');

  assert.deepEqual(result.observation.snake.body, before);
});

test('enemies that reach the core damage it and can end the route', () => {
  const state = createAgentState({
    seed: 3,
    width: 12,
    height: 8,
    coreHp: 1,
    scrollEvery: 99,
    spawnsEnabled: false,
  });
  state.enemies.push({ id: 'runner-1', x: state.core.x + 1, y: state.core.y, type: 'runner', hp: 1 });

  const result = stepAgent(state, 'up');

  assert.equal(result.done, true);
  assert.equal(result.info.reason, 'core_destroyed');
  assert.equal(result.observation.core.hp, 0);
  assert.ok(result.reward < 0);
});

test('route completes when the convoy reaches its route goal', () => {
  const state = createAgentState({
    seed: 4,
    width: 12,
    height: 8,
    scrollEvery: 1,
    routeGoal: 1,
    spawnsEnabled: false,
  });

  const result = stepAgent(state, 'right');

  assert.equal(result.done, true);
  assert.equal(result.info.reason, 'route_complete');
  assert.ok(result.reward > 100);
});

test('ascii rendering exposes the simple playfield for agents and humans', () => {
  const state = createAgentState({
    seed: 5,
    width: 10,
    height: 6,
    spawnsEnabled: false,
  });

  const ascii = renderAscii(getObservation(state));

  assert.match(ascii, /C/);
  assert.match(ascii, /S/);
  assert.equal(ascii.split('\n').length, 6);
});
