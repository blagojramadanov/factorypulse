import { randomUUID } from 'node:crypto';
import type { MachineMetric } from './machine-metric.entity.js';
import type { ReadingDto } from './telemetry.dto.js';

// A finished summary. The database creates the "id" when it is saved.
export type MetricSummary = Omit<MachineMetric, 'id'>;

const MINUTE_MS = 60_000;

// Example: 10:15:42 becomes 10:15:00
export function getMinuteStart(time: Date): Date {
  return new Date(Math.floor(time.getTime() / MINUTE_MS) * MINUTE_MS);
}

// Returns the time range of the last complete minutes ("end" is not included).
// The current minute is not complete yet, so the range ends before it.
// This matters after a restart, when part of it may already be saved.
// Example: 2 minutes at 10:15:42 → from 10:13:00 up to, but not including, 10:15:00
export function getLastCompleteMinutes(now: Date, minutes: number): { start: Date; end: Date } {
  const end = getMinuteStart(now);
  const start = new Date(end.getTime() - minutes * MINUTE_MS);
  return { start, end };
}

// Collects the readings of one machine during one minute.
// It only stores running totals, not every single reading.
export class MinuteSummary {
  private readings = 0;
  private temperatureSum = 0;
  private maxTemperature = -Infinity;
  private speedSum = 0;
  private readonly seconds = { running: 0, idle: 0, error: 0 };
  private totalParts = 0;
  private scrapParts = 0;

  constructor(
    private readonly machineId: string,
    readonly minuteStart: Date,
  ) {}

  add(reading: ReadingDto): void {
    this.readings++;
    this.temperatureSum += reading.temperature;
    this.maxTemperature = Math.max(this.maxTemperature, reading.temperature);
    this.speedSum += reading.speed;
    this.seconds[reading.status]++; // one reading counts as one second
    this.totalParts += reading.partsProduced;
    this.scrapParts += reading.scrapParts;
  }

  // Call this once, after at least one reading has been added.
  finish(): MetricSummary {
    return {
      summaryId: randomUUID(), // stays the same if saving has to be repeated
      machineId: this.machineId,
      bucketStart: this.minuteStart,
      avgTemperature: this.temperatureSum / this.readings,
      maxTemperature: this.maxTemperature,
      avgSpeed: this.speedSum / this.readings,
      runningSeconds: this.seconds.running,
      idleSeconds: this.seconds.idle,
      errorSeconds: this.seconds.error,
      totalParts: this.totalParts,
      scrapParts: this.scrapParts,
    };
  }
}
