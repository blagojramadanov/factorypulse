import { getBackendUrl } from './config';
import type { Alarm, AlarmLists, MachineOee, MachineWithState, MetricPoint } from './types';

const REQUEST_TIMEOUT_MS = 10_000;

// Errors with a message that the dashboard can show (in German)
export class ApiError extends Error {}

// GET /api/machines: master data and latest state of all machines
export function getMachines(): Promise<MachineWithState[]> {
  return requestJson<MachineWithState[]>('/api/machines');
}

// GET /api/oee?minutes=480: OEE of all machines over the last complete minutes
export function getOee(minutes: number): Promise<MachineOee[]> {
  return requestJson<MachineOee[]>(`/api/oee?minutes=${minutes}`);
}

// GET /api/machines/M-01/metrics?minutes=60: saved minute values for the charts.
// encodeURIComponent: an ID with special characters (for example "/") stays one part of the path.
export function getMetrics(machineId: string, minutes: number): Promise<MetricPoint[]> {
  return requestJson<MetricPoint[]>(
    `/api/machines/${encodeURIComponent(machineId)}/metrics?minutes=${minutes}`,
  );
}

// GET /api/alarms: open alarms and the 50 newest closed alarms (backend default)
export function getAlarms(): Promise<AlarmLists> {
  return requestJson<AlarmLists>('/api/alarms');
}

// POST /api/alarms/1/acknowledge: returns the changed alarm.
// Safe to repeat: a second acknowledge changes nothing.
// The browser sends the Origin header itself; the backend checks it (OriginGuard).
export function acknowledgeAlarm(id: number): Promise<Alarm> {
  return requestJson<Alarm>(`/api/alarms/${id}/acknowledge`, {
    method: 'POST',
    statusMessages: {
      403: 'Quittieren von dieser Adresse nicht erlaubt (FRONTEND_URL im Backend prüfen).',
      404: 'Den Alarm gibt es nicht mehr.',
    },
  });
}

interface RequestOptions {
  method?: 'GET' | 'POST';
  // Own messages for some HTTP status codes, for example 403
  statusMessages?: Partial<Record<number, string>>;
}

async function requestJson<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const url = new URL(path, getBackendUrl());
  let response: Response;

  try {
    response = await fetch(url, {
      method: options.method ?? 'GET',
      // Stops waiting if the backend does not answer.
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: 'no-store', // always ask the backend for current data
    });
  } catch (error) {
    // fetch() only fails here if there is no answer at all.
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new ApiError('Das Backend antwortet nicht (Zeitüberschreitung).');
    }
    throw new ApiError('Das Backend ist nicht erreichbar. Läuft es auf dem richtigen Port?');
  }

  // fetch() does not treat answers such as 404 or 500 as errors, so we check this ourselves.
  if (!response.ok) {
    throw new ApiError(
      options.statusMessages?.[response.status] ??
        `Das Backend hat einen Fehler gemeldet (HTTP ${response.status}).`,
    );
  }

  // We trust the backend to send the documented format (see types.ts).
  return (await response.json()) as T;
}
