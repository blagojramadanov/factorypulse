import { getBackendUrl } from './config';
import type { MachineOee, MachineWithState, MetricPoint } from './types';

const REQUEST_TIMEOUT_MS = 10_000;

// Errors with a message that the dashboard can show (in German)
export class ApiError extends Error {}

// GET /api/machines: master data and latest state of all machines
export function getMachines(): Promise<MachineWithState[]> {
  return getJson<MachineWithState[]>('/api/machines');
}

// GET /api/oee?minutes=480: OEE of all machines over the last complete minutes
export function getOee(minutes: number): Promise<MachineOee[]> {
  return getJson<MachineOee[]>(`/api/oee?minutes=${minutes}`);
}

// GET /api/machines/M-01/metrics?minutes=60: saved minute values for the charts.
// encodeURIComponent: an ID with special characters (for example "/") stays one part of the path.
export function getMetrics(machineId: string, minutes: number): Promise<MetricPoint[]> {
  return getJson<MetricPoint[]>(
    `/api/machines/${encodeURIComponent(machineId)}/metrics?minutes=${minutes}`,
  );
}

async function getJson<T>(path: string): Promise<T> {
  const url = new URL(path, getBackendUrl());
  let response: Response;

  try {
    response = await fetch(url, {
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
    throw new ApiError(`Das Backend hat einen Fehler gemeldet (HTTP ${response.status}).`);
  }

  // We trust the backend to send the documented format (see types.ts).
  return (await response.json()) as T;
}
