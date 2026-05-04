import type { World } from '../sim/types.ts';

export type CameraState = {
  x: number;
  y: number;
};

export function createCamera(): CameraState {
  return { x: 0, y: 0 };
}

export function updateCamera(camera: CameraState, world: World, viewportWidth: number, viewportHeight: number) {
  const player = world.players[0];
  const focusX = player ? world.core.x * 0.56 + player.head.x * 0.44 : world.core.x;
  const focusY = player ? world.core.y * 0.58 + player.head.y * 0.42 : world.core.y;
  const targetX = focusX - viewportWidth * 0.42;
  const targetY = focusY - viewportHeight * 0.5;
  camera.x += (targetX - camera.x) * 0.1;
  camera.y += (targetY - camera.y) * 0.1;
}

export function worldToScreen(camera: CameraState, x: number, y: number) {
  return {
    x: x - camera.x,
    y: y - camera.y,
  };
}
