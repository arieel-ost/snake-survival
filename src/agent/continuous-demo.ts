import { chooseContinuousHeuristicAction } from './continuous-agent.ts';
import { createWorld, getObservation, stepWorld } from '../game/sim/world.ts';

const world = createWorld(20260504);

for (let tick = 0; tick < 180; tick++) {
  const observation = getObservation(world, 'p1');
  const input = chooseContinuousHeuristicAction(observation);
  const result = stepWorld(world, [input], 1000 / 30);

  if (tick % 15 === 0 || result.events.length > 0) {
    const eventText = result.events.map(event => event.type).join(', ') || 'none';
    console.log(
      `tick=${world.tick} route=${Math.floor(world.routeProgress * 100)}% core=${world.core.hp}/${world.core.maxHp} score=${world.score} action=${input.turn}/${input.throttle} events=${eventText}`,
    );
  }

  if (world.core.hp <= 0 || world.routeProgress >= 1) break;
}
