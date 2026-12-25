import { describe, expect, it } from 'vitest';
import { getAxisTicks, getTimeRange, getTimeTicks, toChartPoints } from '../src/lib/chart-data';
import type { MetricPoint } from '../src/lib/types';

function point(bucketStart: string, avgTemperature: number): MetricPoint {
  return {
    bucketStart,
    avgTemperature,
    maxTemperature: avgTemperature + 1,
    avgSpeed: 12,
    runningSeconds: 60,
    idleSeconds: 0,
    errorSeconds: 0,
    totalParts: 12,
    scrapParts: 0,
  };
}

const at = (time: string) => Date.parse(`2026-12-04T${time}Z`);

describe('toChartPoints', () => {
  it('keeps minutes without gaps as they are', () => {
    const result = toChartPoints([
      point('2026-12-04T10:00:00Z', 60),
      point('2026-12-04T10:01:00Z', 61),
    ]);

    expect(result).toEqual([
      { time: at('10:00:00'), avgTemperature: 60, maxTemperature: 61, avgSpeed: 12 },
      { time: at('10:01:00'), avgTemperature: 61, maxTemperature: 62, avgSpeed: 12 },
    ]);
  });

  it('adds one empty point after a gap, so the line breaks', () => {
    const result = toChartPoints([
      point('2026-12-04T10:00:00Z', 60),
      point('2026-12-04T10:20:00Z', 70),
    ]);

    expect(result).toHaveLength(3);
    expect(result[1]).toEqual({
      time: at('10:01:00'),
      avgTemperature: null,
      maxTemperature: null,
      avgSpeed: null,
    });
    expect(result[2]?.time).toBe(at('10:20:00'));
  });

  it('returns an empty list without data', () => {
    expect(toChartPoints([])).toEqual([]);
  });
});

describe('getTimeRange', () => {
  it('covers the last complete minutes, like the backend', () => {
    const range = getTimeRange(new Date('2026-12-04T14:32:40.500Z'), 60);

    expect(range).toEqual({ start: at('13:32:00'), end: at('14:32:00') });
  });
});

describe('getTimeTicks', () => {
  it('uses 10-minute steps for one hour', () => {
    const ticks = getTimeTicks({ start: at('13:32:00'), end: at('14:32:00') });

    expect(ticks).toEqual(
      ['13:40', '13:50', '14:00', '14:10', '14:20', '14:30'].map((time) => at(`${time}:00`)),
    );
  });

  it('uses hourly steps for 8 hours and 4-hour steps for 24 hours', () => {
    expect(getTimeTicks({ start: at('06:32:00'), end: at('14:32:00') })).toHaveLength(8);

    const day = getTimeTicks({ start: at('00:00:00') - 86_400_000, end: at('00:00:00') });
    expect(day).toHaveLength(7); // 00:00, 04:00 ... 24:00 (both ends included)
  });
});

describe('getAxisTicks', () => {
  it('starts and ends at round numbers around the values', () => {
    expect(getAxisTicks(20, 81, 20)).toEqual([20, 40, 60, 80, 100]);
    expect(getAxisTicks(0, 13, 5)).toEqual([0, 5, 10, 15]);
  });

  it('gets longer when a value is lower than the usual start', () => {
    expect(getAxisTicks(12.4, 66, 20)).toEqual([0, 20, 40, 60, 80]);
  });
});
