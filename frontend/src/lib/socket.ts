import { io } from 'socket.io-client';
import type { Socket } from 'socket.io-client';
import { getBackendUrl } from './config';
import type { Alarm, MachineUpdate } from './types';

// Events that the backend sends to us (backend: src/live/live.gateway.ts).
// With this type, TypeScript checks the event name and the data in socket.on().
interface ServerToClientEvents {
  'machine:update': (updates: MachineUpdate[]) => void;
  'alarm:created': (alarm: Alarm) => void; // sent only after the database commit
  'alarm:updated': (alarm: Alarm) => void;
}

// The dashboard only listens, it sends no events of its own.
type ClientToServerEvents = Record<string, never>;

export type LiveSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

// Opens a connection to the backend (same address and port as the REST API).
// Socket.IO reconnects by itself after a lost connection and waits a little longer
// after each failed try (about 1 s, 2 s, 4 s, then at most 5 s; slightly random,
// so that many dashboards do not all retry at the same moment).
// Throws ConfigError if NEXT_PUBLIC_BACKEND_URL is missing.
export function createLiveSocket(): LiveSocket {
  return io(getBackendUrl());
}
