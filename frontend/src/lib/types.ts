// Copies of the response types of the backend.
// If the backend changes its responses, these types must be changed too.

export type MachineStatus = 'running' | 'idle' | 'error';

// Latest state of a machine (backend: src/live/live.service.ts)
export interface LiveState {
  status: MachineStatus;
  temperature: number; // °C
  speed: number; // parts per minute
  updatedAt: string; // server time in ISO format, for example "2026-12-02T13:32:05.000Z"
}

// One entry of GET /api/machines (backend: src/machines/machines.controller.ts)
export interface MachineWithState {
  id: string;
  name: string;
  idealRatePerMin: number;
  maxTemperature: number; // alarm limit in °C
  live: LiveState | null; // null until the backend has received data after its start
}
