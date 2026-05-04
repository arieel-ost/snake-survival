import type { ClientInputMessage, ServerSnapshotMessage } from './types.ts';
import type { GameEvent, PlayerInput, WorldSnapshot } from '../sim/types.ts';

export function makeClientInputMessage(roomId: string, input: PlayerInput): ClientInputMessage {
  return {
    kind: 'client_input',
    protocolVersion: 1,
    roomId,
    input,
  };
}

export function makeServerSnapshotMessage(
  roomId: string,
  snapshot: WorldSnapshot,
  events: GameEvent[],
): ServerSnapshotMessage {
  return {
    kind: 'server_snapshot',
    protocolVersion: 1,
    roomId,
    snapshot,
    events,
  };
}
