import type { GameEvent, PlayerInput, WorldSnapshot } from '../sim/types.ts';

export type NetworkMessage =
  | ClientInputMessage
  | ServerSnapshotMessage;

export type ClientInputMessage = {
  kind: 'client_input';
  protocolVersion: 1;
  roomId: string;
  input: PlayerInput;
};

export type ServerSnapshotMessage = {
  kind: 'server_snapshot';
  protocolVersion: 1;
  roomId: string;
  snapshot: WorldSnapshot;
  events: GameEvent[];
};
