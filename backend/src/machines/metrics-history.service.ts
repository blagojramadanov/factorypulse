import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { And, LessThan, MoreThanOrEqual, Repository } from 'typeorm';
import { MachineMetric } from '../telemetry/machine-metric.entity.js';
import { getMinuteStart } from '../telemetry/minute-summary.js';

// One point in a chart. The dashboard does not need the internal IDs.
export type MetricPoint = Omit<MachineMetric, 'id' | 'summaryId' | 'machineId'>;

const MINUTE_MS = 60_000;

// Loads saved minute summaries for the charts.
@Injectable()
export class MetricsHistoryService {
  constructor(
    @InjectRepository(MachineMetric)
    private readonly metricRepository: Repository<MachineMetric>,
  ) {}

  async getHistory(machineId: string, minutes: number): Promise<MetricPoint[]> {
    // The current minute is not complete yet, so the time range ends before it.
    // This matters after a restart, when part of it may already be saved.
    const end = getMinuteStart(new Date());
    const start = new Date(end.getTime() - minutes * MINUTE_MS);

    const rows = await this.metricRepository.find({
      where: { machineId, bucketStart: And(MoreThanOrEqual(start), LessThan(end)) },
      order: { bucketStart: 'ASC' },
    });

    return mergeSameMinutes(rows);
  }
}

// After a restart, one minute can have several rows. A chart needs one point
// per minute, so we combine them. The rows must be sorted by time.
export function mergeSameMinutes(rows: MachineMetric[]): MetricPoint[] {
  const points: MetricPoint[] = [];

  for (const row of rows) {
    const previous = points.at(-1);

    if (previous && previous.bucketStart.getTime() === row.bucketStart.getTime()) {
      points[points.length - 1] = mergePoints(previous, row);
    } else {
      points.push(toPoint(row));
    }
  }

  return points;
}

// Copies everything except the internal IDs.
function toPoint(row: MachineMetric): MetricPoint {
  const { id: _id, summaryId: _summaryId, machineId: _machineId, ...point } = row;
  return point;
}

function mergePoints(a: MetricPoint, b: MetricPoint): MetricPoint {
  const secondsA = countSeconds(a);
  const secondsB = countSeconds(b);

  // Weighted average: a row that covers more seconds counts more.
  // Example: 45 s at 60 °C and 15 s at 80 °C
  // (60 × 45 + 80 × 15) ÷ (45 + 15) = 65 °C, not 70 °C
  // Every saved row covers at least one second, so we never divide by zero.
  const weightedAverage = (valueA: number, valueB: number): number =>
    (valueA * secondsA + valueB * secondsB) / (secondsA + secondsB);

  return {
    bucketStart: a.bucketStart,
    avgTemperature: weightedAverage(a.avgTemperature, b.avgTemperature),
    maxTemperature: Math.max(a.maxTemperature, b.maxTemperature),
    avgSpeed: weightedAverage(a.avgSpeed, b.avgSpeed),
    runningSeconds: a.runningSeconds + b.runningSeconds,
    idleSeconds: a.idleSeconds + b.idleSeconds,
    errorSeconds: a.errorSeconds + b.errorSeconds,
    totalParts: a.totalParts + b.totalParts,
    scrapParts: a.scrapParts + b.scrapParts,
  };
}

// One reading counts as one second, so this is also the number of readings.
function countSeconds(point: MetricPoint): number {
  return point.runningSeconds + point.idleSeconds + point.errorSeconds;
}
