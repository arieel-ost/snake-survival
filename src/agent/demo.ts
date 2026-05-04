import { chooseHeuristicAction } from './heuristic-agent.ts';
import { createAgentState, getObservation, renderAscii, stepAgent } from './sim.ts';

let state = createAgentState({ seed: 42, routeGoal: 24 });
let observation = getObservation(state);

for (let i = 0; i < 80; i++) {
  const action = chooseHeuristicAction(observation);
  const result = stepAgent(state, action);
  observation = result.observation;
  state = result.state;

  console.log(`Tick ${observation.tick} Route ${observation.routeProgress}/${observation.routeGoal} Core ${observation.core.hp}/${observation.core.maxHp}`);
  console.log(renderAscii(observation));
  console.log(`Action: ${action} Reward: ${result.reward}`);
  console.log('');

  if (result.done) {
    console.log(`Done: ${result.info.reason}`);
    break;
  }
}
