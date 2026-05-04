import type { AgentObservation, PlayerInput } from '../game/sim/types.ts';

function turnToward(angle: number): -1 | 0 | 1 {
  if (Math.abs(angle) < 0.12) return 0;
  return angle < 0 ? -1 : 1;
}

export function chooseContinuousHeuristicAction(observation: AgentObservation): PlayerInput {
  const pickup = observation.tactical.nearestPickupDistance;
  const enemy = observation.tactical.nearestEnemyDistance;
  const urgentEnemy = enemy < 180 || observation.tactical.coreThreatLevel > 0;
  const targetAngle = urgentEnemy
    ? observation.tactical.nearestEnemyAngle
    : pickup < Number.POSITIVE_INFINITY
      ? observation.tactical.nearestPickupAngle
      : 0;

  return {
    playerId: observation.playerId,
    turn: turnToward(targetAngle),
    throttle: Math.abs(targetAngle) > 1.8 ? 0.45 : 1,
    ability: urgentEnemy && enemy < 110 ? 'dash' : undefined,
  };
}
