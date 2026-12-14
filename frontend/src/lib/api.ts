import { getBackendUrl } from './config';
import type { Alarm, AlarmLists, MachineOee, MachineWithState, MetricPoint } from './types';

const REQUEST_TIMEOUT_MS = 10_000;

// HTTP codes that a proxy sends while the backend itself is not running yet
// (for example while Render wakes up the free service).
const UNAVAILABLE_STATUS = new Set([502, 503, 504]);

// Errors with a message that the dashboard can show (in German).
// backendUnavailable = no answer from the backend itself (not reachable, timeout,
// 502/503/504 or no JSON). The backend may be starting, so waiting can help.
export class ApiError extends Error {
  constructor(
    message: string,
    readonly backendUnavailable = false,
  ) {
    super(message);
  }
}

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
    // A sleeping backend on Render can also look like this: the waiting page
    // during the start has no CORS header, so the browser blocks the answer.
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new ApiError('Das Backend antwortet nicht (Zeitüberschreitung).', true);
    }
    throw new ApiError('Das Backend ist nicht erreichbar.', true);
  }

  // fetch() does not treat answers such as 404 or 500 as errors, so we check this ourselves.
  if (!response.ok) {
    const unavailable = UNAVAILABLE_STATUS.has(response.status);
    throw new ApiError(
      options.statusMessages?.[response.status] ??
        (unavailable
          ? `Das Backend ist gerade nicht verfügbar (HTTP ${response.status}).`
          : `Das Backend hat einen Fehler gemeldet (HTTP ${response.status}).`),
      unavailable,
    );
  }

  // Our backend always answers with JSON. Anything else (for example an HTML
  // waiting page) did not come from the backend itself.
  if (!response.headers.get('content-type')?.includes('application/json')) {
    await response.body?.cancel();
    throw new ApiError('Das Backend ist gerade nicht verfügbar (unerwartete Antwort).', true);
  }

  // We trust the backend to send the documented format (see types.ts).
  return (await response.json()) as T;
}
