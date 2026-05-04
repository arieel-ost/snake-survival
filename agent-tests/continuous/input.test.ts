import test from 'node:test';
import assert from 'node:assert/strict';
import { makeDirectionalPlayerInput } from '../../src/game/input/directController.ts';

test('maps right/up/down directional keys to turn decisions from current angle', () => {
  assert.deepEqual(makeDirectionalPlayerInput(['KeyD'], 0), {
    playerId: 'p1',
    turn: 0,
    throttle: 1,
    ability: undefined,
    formation: 'follow',
  });

  assert.equal(makeDirectionalPlayerInput(['KeyW'], 0).turn, -1);
  assert.equal(makeDirectionalPlayerInput(['KeyS'], 0).turn, 1);
});

test('uses space for braking instead of stealing down movement', () => {
  assert.equal(makeDirectionalPlayerInput(['KeyS'], 0).throttle, 1);
  assert.equal(makeDirectionalPlayerInput(['Space'], 0).throttle, 0.25);
});

test('does not keep pushing forward when no direction is held', () => {
  assert.equal(makeDirectionalPlayerInput([], 0).throttle, 0);
  assert.equal(makeDirectionalPlayerInput([], 0).turn, 0);
});

test('maps formation perk keys to smooth tail formation modes', () => {
  assert.equal(makeDirectionalPlayerInput(['KeyQ'], 0).formation, 'circle');
  assert.equal(makeDirectionalPlayerInput(['KeyE'], 0).formation, 'frontArc');
  assert.equal(makeDirectionalPlayerInput(['KeyQ', 'KeyE'], 0).formation, 'frontArc');
});
