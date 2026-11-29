import { Logger } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MachineMetric } from '../src/telemetry/machine-metric.entity.js';
import { MAX_WAITING_SUMMARIES, MetricsService } from '../src/telemetry/metrics.service.js';
import { getMinuteStart, MinuteSummary } from '../src/telemetry/minute-summary.js';
import type { MetricSummary } from '../src/telemetry/minute-summary.js';
import type { ReadingDto } from '../src/telemetry/telemetry.dto.js';

function createReading(changes: Partial<ReadingDto> = {}): ReadingDto {
  return {
    machineId: 'M-01',
    status: 'running',
    temperature: 60,
    speed: 12,
    partsProduced: 1,
    scrapParts: 0,
    ...changes,
  };
}

// Replaces the real database. Each call to execute() is one attempt to save.
function createFakeDatabase() {
  const attempts: MetricSummary[][] = [];
  const execute = vi.fn(async () => {});
  const query = {
    insert: () => query,
    values: (batch: MetricSummary[]) => {
      attempts.push(batch);
      return query;
    },
    orIgnore: () => query,
    updateEntity: () => query,
    execute,
  };
  const repository = { createQueryBuilder: () => query };

  return { attempts, execute, repository: repository as unknown as Repository<MachineMetric> };
}

describe('MinuteSummary', () => {
  it('finds the start of the minute', () => {
    expect(getMinuteStart(new Date('2026-01-01T10:15:42.999Z'))).toEqual(
      new Date('2026-01-01T10:15:00.000Z'),
    );
  });

  it('calculates averages, maximum, seconds and parts', () => {
    const minuteStart = new Date('2026-01-01T10:15:00Z');
    const summary = new MinuteSummary('M-01', minuteStart);

    summary.add(createReading({ temperature: 60, speed: 12, partsProduced: 2, scrapParts: 1 }));
    summary.add(createReading({ temperature: 70, speed: 9, partsProduced: 1 }));
    summary.add(createReading({ status: 'idle', temperature: 50, speed: 0, partsProduced: 0 }));
    summary.add(createReading({ status: 'error', temperature: 40, speed: 0, partsProduced: 0 }));

    expect(summary.finish()).toMatchObject({
      machineId: 'M-01',
      bucketStart: minuteStart,
      avgTemperature: 55,
      maxTemperature: 70,
      avgSpeed: 5.25,
      runningSeconds: 2,
      idleSeconds: 1,
      errorSeconds: 1,
      totalParts: 3,
      scrapParts: 1,
    });
  });
});

describe('MetricsService', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-01-01T10:00:10Z') });
    Logger.overrideLogger(false); // hide expected error messages
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('only saves a minute after it has ended', async () => {
    const database = createFakeDatabase();
    const service = new MetricsService(database.repository);
    service.add([createReading(), createReading({ machineId: 'M-02' })], new Date());

    await service.saveFinishedMinutes();
    expect(database.attempts).toHaveLength(0);

    vi.setSystemTime(new Date('2026-01-01T10:01:00Z'));
    await service.saveFinishedMinutes();
    await service.saveFinishedMinutes(); // must not save the same data again

    expect(database.attempts).toHaveLength(1);
    expect(database.attempts[0]?.map((summary) => summary.machineId)).toEqual(['M-01', 'M-02']);
  });

  it('tries again with the same summary ID if saving fails', async () => {
    const database = createFakeDatabase();
    database.execute.mockRejectedValueOnce(new Error('Database offline'));
    const service = new MetricsService(database.repository);
    service.add([createReading()], new Date());

    vi.setSystemTime(new Date('2026-01-01T10:01:00Z'));
    await service.saveFinishedMinutes();
    await service.saveFinishedMinutes();

    expect(database.attempts).toHaveLength(2);
    expect(database.attempts[0]?.[0]?.summaryId).toBeTruthy();
    expect(database.attempts[1]?.[0]?.summaryId).toBe(database.attempts[0]?.[0]?.summaryId);
  });

  it('keeps summaries that are added while a save is running', async () => {
    const database = createFakeDatabase();
    let finishSave = () => {};
    database.execute.mockImplementationOnce(
      () => new Promise<void>((resolve) => (finishSave = resolve)),
    );
    const service = new MetricsService(database.repository);
    service.add([createReading()], new Date());

    vi.setSystemTime(new Date('2026-01-01T10:01:00Z'));
    const firstSave = service.saveFinishedMinutes();
    service.add([createReading()], new Date());

    vi.setSystemTime(new Date('2026-01-01T10:02:00Z'));
    const secondCall = service.saveFinishedMinutes();
    expect(database.attempts).toHaveLength(1); // no second save at the same time

    finishSave();
    await Promise.all([firstSave, secondCall]);
    await service.saveFinishedMinutes();

    expect(database.attempts).toHaveLength(2);
    expect(database.attempts[1]?.map((summary) => summary.bucketStart)).toEqual([
      new Date('2026-01-01T10:01:00Z'),
    ]);
  });

  it('saves the unfinished minute on shutdown', async () => {
    const database = createFakeDatabase();
    const service = new MetricsService(database.repository);
    service.add([createReading()], new Date());

    await service.beforeApplicationShutdown();

    expect(database.attempts).toHaveLength(1);
    expect(database.attempts[0]?.[0]?.runningSeconds).toBe(1);
  });

  it('removes the oldest summaries if too many are waiting', async () => {
    const database = createFakeDatabase();
    const service = new MetricsService(database.repository);
    const start = Date.now();

    // The last minute is not finished, so one finished summary is too many.
    for (let minute = 0; minute <= MAX_WAITING_SUMMARIES + 1; minute++) {
      vi.setSystemTime(start + minute * 60_000);
      service.add([createReading()], new Date());
    }
    await service.saveFinishedMinutes();

    expect(database.attempts[0]).toHaveLength(MAX_WAITING_SUMMARIES);
    expect(database.attempts[0]?.[0]?.bucketStart).toEqual(new Date('2026-01-01T10:01:00Z'));
  });
});
