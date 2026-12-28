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

// One entry of the Socket.IO event "machine:update" (backend: src/live/live.service.ts).
// The event contains a list of these, one for each machine that has changed.
export interface MachineUpdate extends LiveState {
  machineId: string;
}

// One entry of GET /api/oee (backend: src/oee/oee.service.ts and calculate-oee.ts).
// The factors are fractions: 0.8 means 80 %.
// null = cannot be calculated (for example no data), 0 = measured, and the result is 0.
export interface MachineOee {
  machineId: string;
  availability: number | null;
  performance: number | null; // not limited to 1, can be above 100 %
  quality: number | null;
  oee: number | null;
  recordedSeconds: number; // how much data the values are based on
  runningSeconds: number;
  totalParts: number;
  scrapParts: number;
}

// One entry of GET /api/machines/:id/metrics (backend: src/machines/metrics-history.service.ts).
// One point per completed minute. Minutes without data are missing (no empty points).
export interface MetricPoint {
  bucketStart: string; // start of the minute, server time in ISO format
  avgTemperature: number; // °C
  maxTemperature: number; // highest measured value in this minute, not the limit
  avgSpeed: number; // parts per minute
  runningSeconds: number;
  idleSeconds: number;
  errorSeconds: number;
  totalParts: number;
  scrapParts: number;
}

// Alarms (backend: src/alarms/alarm-counts.ts, alarm-event.entity.ts, alarm-rules.ts).
// An alarm is closed only when it is acknowledged AND cleared.
export type AlarmEventType = 'RAISED' | 'ESCALATED' | 'ACKNOWLEDGED' | 'CLEARED' | 'REACTIVATED';

// One entry of the history. Events are only added, never changed.
export interface AlarmEvent {
  id: number;
  alarmId: number;
  eventType: AlarmEventType;
  escalationLevel: number; // level after this event
  createdAt: string; // ISO format
}

// The events are not part of the alarm. They are loaded on demand.
export interface Alarm {
  id: number;
  machineId: string;
  type: 'TEMPERATURE_HIGH';
  triggerValue: number; // measured value that raised the alarm, °C
  threshold: number; // limit when the alarm was raised, °C
  escalationLevel: number; // 1 to 3
  raisedAt: string;
  nextEscalationAt: string | null; // null = no further escalation
  acknowledgedAt: string | null; // a person has seen it
  clearedAt: string | null; // the machine is cool again
  eventCount: number; // grows with every change, so a higher number is a newer version
  repeatCount: number; // how often the machine became too hot again
}

// main = raised, escalated, acknowledged. repeats = cooled down, too hot again.
export type AlarmEventKind = 'main' | 'repeats';

// One page of a longer list (backend: src/config/page.ts)
export interface Page<T> {
  items: T[];
  page: number; // starts at 1
  pageSize: number;
  total: number; // entries on all pages together
}

// One entry of GET /api/machines (backend: src/machines/machines.controller.ts)
export interface MachineWithState {
  id: string;
  name: string;
  idealRatePerMin: number;
  maxTemperature: number; // alarm limit in °C
  live: LiveState | null; // null until the backend has received data after its start
}
