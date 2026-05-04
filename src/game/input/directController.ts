import { angleDelta } from '../sim/math.ts';
import type { FormationMode, PlayerInput } from '../sim/types.ts';

function hasAny(codes: Set<string>, values: string[]) {
  return values.some(value => codes.has(value));
}

function turnToward(currentAngle: number, desiredAngle: number): -1 | 0 | 1 {
  const delta = angleDelta(currentAngle, desiredAngle);
  if (Math.abs(delta) < 0.08) return 0;
  return delta < 0 ? -1 : 1;
}

export function makeDirectionalPlayerInput(codesIterable: Iterable<string>, currentAngle: number): PlayerInput {
  const codes = codesIterable instanceof Set ? codesIterable : new Set(codesIterable);
  const left = hasAny(codes, ['ArrowLeft', 'KeyA']);
  const right = hasAny(codes, ['ArrowRight', 'KeyD']);
  const up = hasAny(codes, ['ArrowUp', 'KeyW']);
  const down = hasAny(codes, ['ArrowDown', 'KeyS']);
  const dx = (right ? 1 : 0) - (left ? 1 : 0);
  const dy = (down ? 1 : 0) - (up ? 1 : 0);
  const hasDirection = dx !== 0 || dy !== 0;
  const desiredAngle = hasDirection ? Math.atan2(dy, dx) : currentAngle;
  const braking = codes.has('Space');
  const formation: FormationMode = codes.has('KeyE') ? 'frontArc' : codes.has('KeyQ') ? 'circle' : 'follow';

  return {
    playerId: 'p1',
    turn: hasDirection ? turnToward(currentAngle, desiredAngle) : 0,
    throttle: braking ? 0.25 : hasDirection ? 1 : 0,
    ability: hasAny(codes, ['ShiftLeft', 'ShiftRight']) ? 'dash' : undefined,
    formation,
  };
}

export function isDirectionalGameKey(code: string) {
  return [
    'ArrowLeft',
    'ArrowRight',
    'ArrowUp',
    'ArrowDown',
    'KeyA',
    'KeyD',
    'KeyW',
    'KeyS',
    'KeyQ',
    'KeyE',
    'Space',
    'ShiftLeft',
    'ShiftRight',
  ].includes(code);
}
