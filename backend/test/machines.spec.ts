import type { AddressInfo } from 'node:net';
import { Module, ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { And, LessThan, MoreThanOrEqual } from 'typeorm';
import type { Repository } from 'typeorm';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { LiveService } from '../src/live/live.service.js';
import { MachinesController } from '../src/machines/machines.controller.js';
import { MachinesService } from '../src/machines/machines.service.js';
import {
  mergeSameMinutes,
  MetricsHistoryService,
} from '../src/machines/metrics-history.service.js';
import type { MachineMetric } from '../src/telemetry/machine-metric.entity.js';

function createMetric(changes: Partial<MachineMetric> = {}): MachineMetric {
  return {
    id: 1,
    summaryId: '00000000-0000-4000-8000-000000000001',
    machineId: 'M-01',
    bucketStart: new Date('2026-01-01T10:00:00Z'),
    avgTemperature: 60,
    maxTemperature: 62,
    avgSpeed: 12,
    runningSeconds: 60,
    idleSeconds: 0,
    errorSeconds: 0,
    totalParts: 12,
    scrapParts: 1,
    ...changes,
  };
}

describe('mergeSameMinutes', () => {
  it('combines rows of the same minute with weighted averages', () => {
    const points = mergeSameMinutes([
      // 45 seconds before the restart (the seconds of all statuses count)
      createMetric({
        avgTemperature: 60,
        maxTemperature: 85,
        avgSpeed: 12,
        runningSeconds: 30,
        idleSeconds: 10,
        errorSeconds: 5,
        totalParts: 6,
        scrapParts: 1,
      }),
      // 15 seconds after the restart
      createMetric({
        id: 2,
        avgTemperature: 80,
        maxTemperature: 81,
        avgSpeed: 4,
        runningSeconds: 15,
        totalParts: 1,
        scrapParts: 0,
      }),
    ]);

    // toEqual also checks that the internal IDs are missing.
    expect(points).toEqual([
      {
        bucketStart: new Date('2026-01-01T10:00:00Z'),
        avgTemperature: 65,
        maxTemperature: 85,
        avgSpeed: 10,
        runningSeconds: 45,
        idleSeconds: 10,
        errorSeconds: 5,
        totalParts: 7,
        scrapParts: 1,
      },
    ]);
  });

  it('also combines three rows correctly', () => {
    const points = mergeSameMinutes([
      createMetric({ avgTemperature: 60, runningSeconds: 30 }),
      createMetric({ avgTemperature: 70, runningSeconds: 20 }),
      createMetric({ avgTemperature: 80, runningSeconds: 10 }),
    ]);

    expect(points).toHaveLength(1);
    expect(points[0]?.avgTemperature).toBeCloseTo(4000 / 60);
  });

  it('keeps different minutes separate and leaves gaps empty', () => {
    const first = new Date('2026-01-01T10:00:00Z');
    const later = new Date('2026-01-01T10:05:00Z');

    const points = mergeSameMinutes([
      createMetric({ bucketStart: first }),
      createMetric({ bucketStart: later }),
    ]);

    expect(points.map((point) => point.bucketStart)).toEqual([first, later]);
    expect(points[0]).not.toHaveProperty('id');
    expect(points[0]).not.toHaveProperty('summaryId');
    expect(points[0]).not.toHaveProperty('machineId');
    expect(mergeSameMinutes([])).toEqual([]);
  });
});

describe('MetricsHistoryService', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-01-01T10:15:42Z') });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('loads the last full minutes of one machine, oldest first', async () => {
    const find = vi.fn(async () => [createMetric()]);
    const service = new MetricsHistoryService({ find } as unknown as Repository<MachineMetric>);

    expect(await service.getHistory('M-01', 60)).toHaveLength(1);
    expect(find).toHaveBeenCalledExactlyOnceWith({
      where: {
        machineId: 'M-01',
        bucketStart: And(
          MoreThanOrEqual(new Date('2026-01-01T09:15:00Z')),
          LessThan(new Date('2026-01-01T10:15:00Z')),
        ),
      },
      order: { bucketStart: 'ASC' },
    });
  });
});

const machine1 = { id: 'M-01', name: 'CNC-Fräse 1', idealRatePerMin: 12, maxTemperature: 80 };
const machine2 = { id: 'M-02', name: 'Drehmaschine 1', idealRatePerMin: 15, maxTemperature: 80 };
const liveState = {
  status: 'running',
  temperature: 60,
  speed: 12,
  updatedAt: '2026-01-01T10:00:00.000Z',
};
const getHistory = vi.fn(async () => []);

// The real controller with fake services, so no database is needed
@Module({
  controllers: [MachinesController],
  providers: [
    {
      provide: MachinesService,
      useValue: {
        findAll: () => [machine1, machine2],
        findById: (id: string) => [machine1, machine2].find((machine) => machine.id === id),
      },
    },
    {
      provide: LiveService,
      useValue: { getState: (id: string) => (id === 'M-01' ? liveState : null) },
    },
    { provide: MetricsHistoryService, useValue: { getHistory } },
  ],
})
class MachinesTestModule {}

// Sends real HTTP requests to test the addresses, validation and status codes.
describe('Machines REST API', () => {
  let app: INestApplication;
  let machinesUrl: string;

  beforeAll(async () => {
    app = await NestFactory.create(MachinesTestModule, { logger: false });
    // Same settings as in main.ts
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.listen(0, '127.0.0.1'); // 0 = any free port
    const { port } = app.getHttpServer().address() as AddressInfo;
    machinesUrl = `http://127.0.0.1:${port}/api/machines`;
  });

  beforeEach(() => {
    getHistory.mockClear();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns all machines with their latest state, or null without data', async () => {
    const response = await fetch(machinesUrl);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([
      { ...machine1, live: liveState },
      { ...machine2, live: null },
    ]);
  });

  it.each([
    ['', 60],
    ['?minutes=1', 1],
    ['?minutes=1440', 1440],
  ])('accepts the metrics query "%s"', async (query, minutes) => {
    const response = await fetch(`${machinesUrl}/M-01/metrics${query}`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([]);
    expect(getHistory).toHaveBeenCalledExactlyOnceWith('M-01', minutes);
  });

  it.each([
    '?minutes=0',
    '?minutes=1441',
    '?minutes=-5',
    '?minutes=1.5',
    '?minutes=abc',
    '?minutes=',
    '?minutes=10&minutes=20',
    '?hours=1',
  ])('rejects the metrics query "%s"', async (query) => {
    const response = await fetch(`${machinesUrl}/M-01/metrics${query}`);

    expect(response.status).toBe(400);
    expect(getHistory).not.toHaveBeenCalled();
  });

  it('returns 404 for an unknown machine', async () => {
    const response = await fetch(`${machinesUrl}/M-99/metrics`);

    expect(response.status).toBe(404);
    expect(getHistory).not.toHaveBeenCalled();
  });
});
