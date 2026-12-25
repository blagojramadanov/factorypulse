import { describe, expect, it } from 'vitest';
import { parseBackendUrl } from '../src/lib/config';
import {
  formatClock,
  formatCount,
  formatDuration,
  formatPercent,
  formatSpeed,
  formatTemperature,
  formatUpdatedAt,
  getStatusKey,
  STATUS_LABELS,
} from '../src/lib/format';

describe('number formats', () => {
  it('uses a German decimal comma and always one decimal place', () => {
    expect(formatTemperature(62.34)).toBe('62,3 °C');
    expect(formatTemperature(80)).toBe('80,0 °C');
    expect(formatTemperature(-3.25)).toBe('-3,3 °C');
    expect(formatSpeed(11.2)).toBe('11,2 Teile/min');
    expect(formatSpeed(0)).toBe('0,0 Teile/min');
  });
});

describe('formatPercent', () => {
  it('shows a fraction as a percentage with one decimal place', () => {
    expect(formatPercent(0.724)).toBe('72,4 %');
    expect(formatPercent(1)).toBe('100,0 %');
  });

  it('shows 0 as a real result, but null as "–"', () => {
    expect(formatPercent(0)).toBe('0,0 %');
    expect(formatPercent(null)).toBe('–');
  });

  it('does not limit values above 100 %', () => {
    expect(formatPercent(1.042)).toBe('104,2 %');
  });
});

describe('formatDuration', () => {
  it.each([
    [0, '0 min'],
    [49, 'unter 1 min'],
    [720, '12 min'],
    [3600, '1 h'],
    [28_680, '7 h 58 min'],
    [86_400, '24 h'],
    [119, '1 min'], // only full minutes
  ])('shows %i seconds as "%s"', (seconds, text) => {
    expect(formatDuration(seconds)).toBe(text);
  });
});

describe('status', () => {
  it.each([
    ['running', 'Läuft'],
    ['idle', 'Leerlauf'],
    ['error', 'Störung'],
  ] as const)('shows %s as "%s"', (status, label) => {
    const live = { status, temperature: 60, speed: 12, updatedAt: '2026-12-02T13:00:00Z' };
    expect(STATUS_LABELS[getStatusKey(live)]).toBe(label);
  });

  it('shows "Keine Daten" without live data', () => {
    expect(STATUS_LABELS[getStatusKey(null)]).toBe('Keine Daten');
  });
});

describe('formatClock', () => {
  it('shows hours and minutes in the given time zone', () => {
    expect(formatClock(Date.parse('2026-12-02T13:05:00Z'), 'Europe/Berlin')).toBe('14:05');
  });
});

describe('formatUpdatedAt', () => {
  const now = new Date('2026-12-02T15:00:00Z');

  it('shows only the time for today, in the given time zone', () => {
    expect(formatUpdatedAt('2026-12-02T13:32:05.000Z', now, 'Europe/Berlin')).toBe('14:32:05');
  });

  it('also shows the date for older data', () => {
    expect(formatUpdatedAt('2026-12-01T13:32:05.000Z', now, 'Europe/Berlin')).toBe(
      '01.12.2026, 14:32:05',
    );
  });

  it('decides "today" in the given time zone, not in UTC', () => {
    // 23:30 UTC on 1 December is already 00:30 on 2 December in Berlin.
    expect(formatUpdatedAt('2026-12-01T23:30:00.000Z', now, 'Europe/Berlin')).toBe('00:30:00');
  });
});

describe('parseBackendUrl', () => {
  it('accepts an http(s) address and removes a slash at the end', () => {
    expect(parseBackendUrl('http://localhost:3001/')).toBe('http://localhost:3001');
    expect(parseBackendUrl(' https://api.example.com ')).toBe('https://api.example.com');
  });

  it.each([undefined, '', 'localhost:3001', 'ftp://example.com', 'http://'])(
    'rejects %j with a hint for the user',
    (value) => {
      expect(() => parseBackendUrl(value)).toThrow('frontend/.env.local');
    },
  );
});

describe('formatCount', () => {
  it('writes whole numbers with a dot for thousands', () => {
    expect(formatCount(0)).toBe('0');
    expect(formatCount(12500)).toBe('12.500');
  });
});
