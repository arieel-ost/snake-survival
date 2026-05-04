import type { AgentObservation, PlayerInput } from '../game/sim/types.ts';

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function turnToward(angle: number): number {
  if (Math.abs(angle) < 0.12) return 0;
  return clamp(angle / (Math.PI * 0.4), -1, 1);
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
