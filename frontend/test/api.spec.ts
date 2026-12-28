import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  acknowledgeAlarm,
  ApiError,
  getAlarmEvents,
  getAlarmPage,
  getMachines,
  getMetrics,
  getOee,
  getOpenAlarms,
} from '../src/lib/api';
import { ConfigError } from '../src/lib/config';

const machines = [
  { id: 'M-01', name: 'CNC-Fräse 1', idealRatePerMin: 12, maxTemperature: 80, live: null },
];

// Replaces the real fetch(), so no backend is needed.
const fetchMock = vi.fn<typeof fetch>();

describe('getMachines', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_BACKEND_URL', 'http://localhost:3001/');
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('loads the machines from the backend', async () => {
    fetchMock.mockResolvedValue(Response.json(machines));

    expect(await getMachines()).toEqual(machines);
    const [url, options] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBeInstanceOf(URL);
    expect((url as URL).href).toBe('http://localhost:3001/api/machines');
    expect(options?.signal).toBeInstanceOf(AbortSignal); // a timeout is set
  });

  it('reports an error answer of the backend', async () => {
    fetchMock.mockResolvedValue(new Response('error', { status: 500 }));

    await expect(getMachines()).rejects.toThrow(
      new ApiError('Das Backend hat einen Fehler gemeldet (HTTP 500).'),
    );
  });

  it('reports a backend that is not reachable', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));

    await expect(getMachines()).rejects.toThrow(/nicht erreichbar/);
  });

  it('reports a timeout', async () => {
    fetchMock.mockRejectedValue(new DOMException('The operation timed out.', 'TimeoutError'));

    await expect(getMachines()).rejects.toThrow(/Zeitüberschreitung/);
  });

  // backendUnavailable = the backend itself did not answer, so it may be starting.
  it.each([
    ['not reachable', () => fetchMock.mockRejectedValue(new TypeError('fetch failed'))],
    ['a timeout', () => fetchMock.mockRejectedValue(new DOMException('timed out', 'TimeoutError'))],
    ['HTTP 502', () => fetchMock.mockResolvedValue(new Response('', { status: 502 }))],
    ['HTTP 503', () => fetchMock.mockResolvedValue(new Response('', { status: 503 }))],
    [
      'an HTML page instead of JSON',
      () =>
        fetchMock.mockResolvedValue(
          new Response('<html>waking up</html>', { headers: { 'content-type': 'text/html' } }),
        ),
    ],
  ])('marks the backend as unavailable for %s', async (_name, prepare) => {
    prepare();

    const error: unknown = await getMachines().catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).backendUnavailable).toBe(true);
  });

  it('does not mark a real error answer of the backend as unavailable', async () => {
    fetchMock.mockResolvedValue(new Response('error', { status: 500 }));

    const error: unknown = await getMachines().catch((caught: unknown) => caught);
    expect((error as ApiError).backendUnavailable).toBe(false);
  });

  it('does not call the backend without a valid address', async () => {
    vi.stubEnv('NEXT_PUBLIC_BACKEND_URL', '');

    await expect(getMachines()).rejects.toThrow(ConfigError);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('getOee', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_BACKEND_URL', 'http://localhost:3001');
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('asks for the chosen period', async () => {
    const oee = [
      {
        machineId: 'M-01',
        availability: null,
        performance: null,
        quality: null,
        oee: null,
        recordedSeconds: 0,
        runningSeconds: 0,
        totalParts: 0,
        scrapParts: 0,
      },
    ];
    fetchMock.mockResolvedValue(Response.json(oee));

    expect(await getOee(60)).toEqual(oee);
    const [url] = fetchMock.mock.calls[0] ?? [];
    expect((url as URL).href).toBe('http://localhost:3001/api/oee?minutes=60');
  });
});

describe('getMetrics', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_BACKEND_URL', 'http://localhost:3001');
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(Response.json([]));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('asks for the machine and the period', async () => {
    expect(await getMetrics('M-01', 480)).toEqual([]);
    const [url] = fetchMock.mock.calls[0] ?? [];
    expect((url as URL).href).toBe('http://localhost:3001/api/machines/M-01/metrics?minutes=480');
  });

  it('sends GET for normal requests', async () => {
    await getMetrics('M-01', 60);
    const [, options] = fetchMock.mock.calls[0] ?? [];
    expect(options?.method).toBe('GET');
  });

  it('encodes special characters in the machine ID', async () => {
    await getMetrics('A/B', 60);
    const [url] = fetchMock.mock.calls[0] ?? [];
    expect((url as URL).pathname).toBe('/api/machines/A%2FB/metrics');
  });
});

describe('alarms', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_BACKEND_URL', 'http://localhost:3001');
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it.each([
    [() => getOpenAlarms(), '/api/alarms/open'],
    [() => getAlarmPage('page=2&status=closed'), '/api/alarms?page=2&status=closed'],
    [() => getAlarmEvents(7, 'repeats', 3), '/api/alarms/7/events?kind=repeats&page=3'],
  ])('loads alarms and events from the right address (%#)', async (load, path) => {
    fetchMock.mockResolvedValue(Response.json([]));

    await load();
    const [url] = fetchMock.mock.calls[0] ?? [];
    expect((url as URL).href).toBe(`http://localhost:3001${path}`);
  });

  it('sends a POST request for the alarm and returns the changed alarm', async () => {
    const alarm = { id: 7, acknowledgedAt: '2026-12-04T10:00:00.000Z' };
    fetchMock.mockResolvedValue(Response.json(alarm));

    expect(await acknowledgeAlarm(7)).toEqual(alarm);
    const [url, options] = fetchMock.mock.calls[0] ?? [];
    expect((url as URL).href).toBe('http://localhost:3001/api/alarms/7/acknowledge');
    expect(options?.method).toBe('POST');
  });

  it.each([
    [403, /nicht erlaubt/],
    [404, /gibt es nicht mehr/],
    [429, /Zu viele Anfragen/],
    [500, /HTTP 500/],
  ])('shows a clear message for HTTP %i', async (status, message) => {
    fetchMock.mockResolvedValue(new Response('error', { status }));

    await expect(acknowledgeAlarm(7)).rejects.toThrow(message);
  });
});
