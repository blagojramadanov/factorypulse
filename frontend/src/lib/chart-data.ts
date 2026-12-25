import type { MetricPoint } from './types';

// Prepares the minute values for the charts. No React here, so Vitest can test it easily.

const MINUTE_MS = 60_000;

// One point in a chart. null = no data (the line breaks there).
export interface ChartPoint {
  time: number; // start of the minute in milliseconds (a number axis needs numbers)
  avgTemperature: number | null;
  maxTemperature: number | null;
  avgSpeed: number | null;
}

// Time range of a chart, in milliseconds
export interface TimeRange {
  start: number;
  end: number;
}

// The same range as the backend uses (getLastCompleteMinutes):
// the last complete minutes, so the current, unfinished minute is not included.
// Example at 14:32:40 with 60 minutes: 13:32:00 to 14:32:00
export function getTimeRange(now: Date, minutes: number): TimeRange {
  const end = Math.floor(now.getTime() / MINUTE_MS) * MINUTE_MS;
  return { start: end - minutes * MINUTE_MS, end };
}

// Converts the minute values into chart points and marks gaps.
// Minutes without data are missing in the answer. Without a marker, the chart would draw
// a straight line across the gap, which looks like real data. One empty point (null)
// after the last minute before the gap is enough: the line stops there and starts again
// with the next real value.
// The points must be sorted by time (the backend sends them like this).
export function toChartPoints(points: MetricPoint[]): ChartPoint[] {
  const result: ChartPoint[] = [];

  for (const point of points) {
    const time = Date.parse(point.bucketStart);
    const previous = result.at(-1);

    if (previous && time - previous.time > MINUTE_MS) {
      result.push({
        time: previous.time + MINUTE_MS,
        avgTemperature: null,
        maxTemperature: null,
        avgSpeed: null,
      });
    }

    result.push({
      time,
      avgTemperature: point.avgTemperature,
      maxTemperature: point.maxTemperature,
      avgSpeed: point.avgSpeed,
    });
  }

  return result;
}

// Ticks on the time axis at "round" times: every 10 min (1 h), every hour (8 h),
// every 4 hours (24 h). Otherwise the chart library picks odd times such as 13:37.
export function getTimeTicks(range: TimeRange): number[] {
  const minutes = (range.end - range.start) / MINUTE_MS;
  let stepMinutes = 240;
  if (minutes <= 60) stepMinutes = 10;
  else if (minutes <= 480) stepMinutes = 60;

  const step = stepMinutes * MINUTE_MS;
  const ticks: number[] = [];
  for (let tick = Math.ceil(range.start / step) * step; tick <= range.end; tick += step) {
    ticks.push(tick);
  }
  return ticks;
}

// Round numbers for the vertical axis, from low to high, for example 20, 40, 60, 80, 100.
// The first and the last tick are also the ends of the axis, so nothing is cut off.
export function getAxisTicks(low: number, high: number, step: number): number[] {
  const first = Math.floor(low / step);
  const last = Math.ceil(high / step);
  return Array.from({ length: last - first + 1 }, (_, index) => (first + index) * step);
}
