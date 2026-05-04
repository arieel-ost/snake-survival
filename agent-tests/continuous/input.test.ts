import test from 'node:test';
import assert from 'node:assert/strict';
import { makeDirectionalPlayerInput } from '../../src/game/input/directController.ts';

test('maps directional keys to analog turn decisions from current angle', () => {
  assert.deepEqual(makeDirectionalPlayerInput(['KeyD'], 0), {
    playerId: 'p1',
    turn: 0,
    throttle: 1,
    ability: undefined,
    formation: 'follow',
  });

  assert.equal(makeDirectionalPlayerInput(['KeyW'], 0).turn, -1);
  assert.equal(makeDirectionalPlayerInput(['KeyS'], 0).turn, 1);
  assert.ok(makeDirectionalPlayerInput(['KeyW'], -1.35).turn < 0);
  assert.ok(makeDirectionalPlayerInput(['KeyW'], -1.35).turn > -0.35);
});

test('uses space as a true brake instead of stealing down movement', () => {
  assert.equal(makeDirectionalPlayerInput(['KeyS'], 0).throttle, 1);
  assert.equal(makeDirectionalPlayerInput(['Space'], 0).throttle, 0);
});

test('keeps a low crawl when no direction is held', () => {
  assert.equal(makeDirectionalPlayerInput([], 0).throttle, 0.32);
  assert.equal(makeDirectionalPlayerInput([], 0).turn, 0);
});

test('maps formation perk keys to smooth tail formation modes', () => {
  assert.equal(makeDirectionalPlayerInput(['KeyQ'], 0).formation, 'circle');
  assert.equal(makeDirectionalPlayerInput(['KeyE'], 0).formation, 'frontArc');
  assert.equal(makeDirectionalPlayerInput(['KeyQ', 'KeyE'], 0).formation, 'frontArc');
});
