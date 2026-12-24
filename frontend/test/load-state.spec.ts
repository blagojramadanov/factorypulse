import { describe, expect, it } from 'vitest';
import { getShownConnection, withLoadResult, withSlowAnswer } from '../src/lib/load-state';
import type { LoadState } from '../src/lib/load-state';
import type { MachineWithState } from '../src/lib/types';

const T1 = '2026-12-24T10:00:01.000Z';
const T2 = '2026-12-24T10:00:02.000Z';

function machine(temperature: number, updatedAt: string): MachineWithState {
  return {
    id: 'M-01',
    name: 'CNC-Fräse 1',
    idealRatePerMin: 12,
    maxTemperature: 80,
    live: { status: 'running', temperature, speed: 11, updatedAt },
  };
}

function ready(temperature = 60, updatedAt = T1) {
  return {
    kind: 'ready' as const,
    machines: [machine(temperature, updatedAt)],
    receivedAt: new Date(updatedAt),
  };
}

const loading: LoadState = { kind: 'loading' };
const starting = { kind: 'starting' as const };
const error = { kind: 'error' as const, message: 'Das Backend ist nicht erreichbar.' };

describe('withSlowAnswer', () => {
  it('changes "loading" to "starting"', () => {
    expect(withSlowAnswer(loading)).toEqual(starting);
  });

  it('never replaces data, an error or "starting"', () => {
    for (const state of [ready(), error, starting]) {
      expect(withSlowAnswer(state)).toBe(state);
    }
  });
});

describe('withLoadResult', () => {
  it('shows every result while there is no data yet', () => {
    expect(withLoadResult(loading, starting)).toEqual(starting);
    expect(withLoadResult(starting, error)).toEqual(error);
    expect(withLoadResult(starting, ready())).toEqual(ready());
    expect(withLoadResult(error, ready())).toEqual(ready());
  });

  it('keeps the shown machines when a reload fails', () => {
    const shown = ready();
    expect(withLoadResult(shown, error)).toBe(shown);
    expect(withLoadResult(shown, starting)).toBe(shown);
  });

  it('keeps a live value that is newer than the REST answer', () => {
    const result = withLoadResult(ready(65, T2), ready(60, T1));
    expect(result).toMatchObject({ kind: 'ready', machines: [{ live: { temperature: 65 } }] });
  });
});

describe('getShownConnection', () => {
  it('shows a failed connection as "connecting" while waiting for the first data', () => {
    expect(getShownConnection('loading', 'disconnected')).toBe('connecting');
    expect(getShownConnection('starting', 'disconnected')).toBe('connecting');
  });

  it('shows the lost connection after the time limit and after data was shown', () => {
    expect(getShownConnection('error', 'disconnected')).toBe('disconnected');
    expect(getShownConnection('ready', 'disconnected')).toBe('disconnected');
  });

  it('shows no other status next to an error', () => {
    expect(getShownConnection('error', 'connecting')).toBeNull();
    expect(getShownConnection('error', 'connected')).toBeNull();
  });

  it('does not change the other states', () => {
    expect(getShownConnection('starting', 'connected')).toBe('connected');
    expect(getShownConnection('loading', 'paused')).toBe('paused');
    expect(getShownConnection('ready', 'connecting')).toBe('connecting');
  });
});
