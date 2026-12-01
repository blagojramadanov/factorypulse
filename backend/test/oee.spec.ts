import type { AddressInfo } from 'node:net';
import { Module, ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { Repository } from 'typeorm';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Machine } from '../src/machines/machine.entity.js';
import { MachinesService } from '../src/machines/machines.service.js';
import { calculateOee } from '../src/oee/calculate-oee.js';
import type { OeeTotals } from '../src/oee/calculate-oee.js';
import { OeeController } from '../src/oee/oee.controller.js';
import { OeeService } from '../src/oee/oee.service.js';
import type { MachineMetric } from '../src/telemetry/machine-metric.entity.js';
import { getLastCompleteMinutes } from '../src/telemetry/minute-summary.js';

function createTotals(changes: Partial<OeeTotals> = {}): OeeTotals {
  return {
    runningSeconds: 0,
    idleSeconds: 0,
    errorSeconds: 0,
    totalParts: 0,
    scrapParts: 0,
    ...changes,
  };
}

describe('calculateOee', () => {
  // 60 minutes recorded, 48 minutes running, ideal rate: 12 parts per minute
  const example = createTotals({
    runningSeconds: 48 * 60,
    idleSeconds: 8 * 60,
    errorSeconds: 4 * 60,
    totalParts: 540,
    scrapParts: 27,
  });

  it('calculates the example: 80 % × 93.75 % × 95 % = 71.25 %', () => {
    const result = calculateOee(example, 12);

    expect(result.availability).toBeCloseTo(0.8, 10);
    expect(result.performance).toBeCloseTo(0.9375, 10);
    expect(result.quality).toBeCloseTo(0.95, 10);
    expect(result.oee).toBeCloseTo(0.7125, 10);
  });

  it('gives the same result as good parts ÷ possible parts in the recorded time', () => {
    const goodParts = 540 - 27;
    const possibleParts = 12 * 60;

    expect(calculateOee(example, 12).oee).toBeCloseTo(goodParts / possibleParts, 10);
  });

  it.each([
    {
      name: 'no data',
      totals: {},
      expected: { availability: null, performance: null, quality: null, oee: null },
    },
    {
      name: 'zero running time and zero parts',
      totals: { idleSeconds: 30, errorSeconds: 30 },
      expected: { availability: 0, performance: null, quality: null, oee: 0 },
    },
    {
      name: 'running, but zero parts',
      totals: { runningSeconds: 30, idleSeconds: 30 },
      expected: { availability: 0.5, performance: 0, quality: null, oee: 0 },
    },
    {
      name: 'only scrap',
      totals: { runningSeconds: 60, totalParts: 6, scrapParts: 6 },
      expected: { availability: 1, performance: 0.5, quality: 0, oee: 0 },
    },
    {
      name: 'parts without running time',
      totals: { idleSeconds: 60, totalParts: 4, scrapParts: 1 },
      expected: { availability: 0, performance: null, quality: 0.75, oee: 0 },
    },
    {
      name: 'performance above 100 % (not limited)',
      totals: { runningSeconds: 60, totalParts: 18 },
      expected: { availability: 1, performance: 1.5, quality: 1, oee: 1.5 },
    },
  ])('handles this case: $name', ({ totals, expected }) => {
    // toEqual does not accept NaN or Infinity instead of null or 0.
    expect(calculateOee(createTotals(totals), 12)).toEqual(expected);
  });

  it('must add up first, because the average of the percentages is wrong', () => {
    // Quality: 0 % with 1 part, 100 % with 9 parts
    const minute1 = createTotals({ runningSeconds: 60, totalParts: 1, scrapParts: 1 });
    const minute2 = createTotals({ runningSeconds: 60, totalParts: 9, scrapParts: 0 });
    const sum = createTotals({ runningSeconds: 120, totalParts: 10, scrapParts: 1 });

    const wrongAverage =
      ((calculateOee(minute1, 12).quality ?? 0) + (calculateOee(minute2, 12).quality ?? 0)) / 2;

    expect(wrongAverage).toBe(0.5);
    expect(calculateOee(sum, 12).quality).toBe(0.9); // 9 of 10 parts are good
  });
});

describe('getLastCompleteMinutes', () => {
  it('ends before the current minute', () => {
    expect(getLastCompleteMinutes(new Date('2026-01-01T10:15:42Z'), 2)).toEqual({
      start: new Date('2026-01-01T10:13:00Z'),
      end: new Date('2026-01-01T10:15:00Z'),
    });
  });
});

const machine1: Machine = { id: 'M-01', name: 'A', idealRatePerMin: 12, maxTemperature: 80 };
const machine2: Machine = { id: 'M-02', name: 'B', idealRatePerMin: 24, maxTemperature: 80 };
const machine3: Machine = { id: 'M-03', name: 'C', idealRatePerMin: 30, maxTemperature: 70 };

describe('OeeService', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-01-01T10:15:42Z') });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // Replaces the real database. It does not run real SQL.
  function createFakeDatabase(rows: object[]) {
    const parameters = {};
    const addParameters = (_condition: string, values: object) => {
      Object.assign(parameters, values);
      return query;
    };
    const query = {
      select: () => query,
      addSelect: () => query,
      where: addParameters,
      andWhere: addParameters,
      groupBy: () => query,
      getRawMany: async () => rows,
    };
    const createQueryBuilder = vi.fn(() => query);
    const repository = { createQueryBuilder } as unknown as Repository<MachineMetric>;

    return { parameters, createQueryBuilder, service: new OeeService(repository) };
  }

  it('converts text to numbers, uses each ideal rate and includes machines without data', async () => {
    const totals = {
      runningSeconds: '60',
      idleSeconds: '30',
      errorSeconds: '30',
      totalParts: '12',
      scrapParts: '3',
    };
    // The order is different from the order of the machines.
    const { service, createQueryBuilder } = createFakeDatabase([
      { machineId: 'M-02', ...totals },
      { machineId: 'M-01', ...totals },
    ]);

    const values = { recordedSeconds: 120, runningSeconds: 60, totalParts: 12, scrapParts: 3 };
    expect(await service.getOee([machine1, machine2, machine3], 60)).toEqual([
      {
        machineId: 'M-01',
        availability: 0.5,
        performance: 1,
        quality: 0.75,
        oee: 0.375,
        ...values,
      },
      {
        machineId: 'M-02',
        availability: 0.5,
        performance: 0.5,
        quality: 0.75,
        oee: 0.1875,
        ...values,
      },
      {
        machineId: 'M-03',
        availability: null,
        performance: null,
        quality: null,
        oee: null,
        recordedSeconds: 0,
        runningSeconds: 0,
        totalParts: 0,
        scrapParts: 0,
      },
    ]);
    expect(createQueryBuilder).toHaveBeenCalledOnce(); // one query for all machines
  });

  it('asks for the right machines and the last complete minutes', async () => {
    const { service, parameters } = createFakeDatabase([]);
    await service.getOee([machine1, machine2], 480);

    expect(parameters).toEqual({
      machineIds: ['M-01', 'M-02'],
      start: new Date('2026-01-01T02:15:00Z'),
      end: new Date('2026-01-01T10:15:00Z'),
    });
  });

  it('does not use the database if there are no machines', async () => {
    const { service, createQueryBuilder } = createFakeDatabase([]);

    expect(await service.getOee([], 480)).toEqual([]);
    expect(createQueryBuilder).not.toHaveBeenCalled();
  });
});

const getOee = vi.fn(async (machines: Machine[]) =>
  machines.map((machine) => ({ machineId: machine.id })),
);

// The real controller with fake services, so no database is needed
@Module({
  controllers: [OeeController],
  providers: [
    {
      provide: MachinesService,
      useValue: {
        findAll: () => [machine1, machine2],
        findById: (id: string) => [machine1, machine2].find((machine) => machine.id === id),
      },
    },
    { provide: OeeService, useValue: { getOee } },
  ],
})
class OeeTestModule {}

describe('OEE REST API', () => {
  let app: INestApplication;
  let apiUrl: string;

  beforeAll(async () => {
    app = await NestFactory.create(OeeTestModule, { logger: false });
    // Same settings as in main.ts
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.listen(0, '127.0.0.1'); // 0 = any free port
    const { port } = app.getHttpServer().address() as AddressInfo;
    apiUrl = `http://127.0.0.1:${port}/api`;
  });

  beforeEach(() => {
    getOee.mockClear();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns a list for all machines', async () => {
    const response = await fetch(`${apiUrl}/oee`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([{ machineId: 'M-01' }, { machineId: 'M-02' }]);
    expect(getOee).toHaveBeenCalledExactlyOnceWith([machine1, machine2], 480);
  });

  it('returns one object for one machine', async () => {
    const response = await fetch(`${apiUrl}/machines/M-02/oee`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ machineId: 'M-02' });
    expect(getOee).toHaveBeenCalledExactlyOnceWith([machine2], 480);
  });

  describe.each(['/oee', '/machines/M-01/oee'])('GET /api%s', (path) => {
    it.each([1, 1440])('accepts minutes=%i', async (minutes) => {
      const response = await fetch(`${apiUrl}${path}?minutes=${minutes}`);

      expect(response.status).toBe(200);
      expect(getOee).toHaveBeenCalledExactlyOnceWith(expect.any(Array), minutes);
    });

    it.each(['0', '1441', '1.5', 'abc', ''])('rejects minutes="%s"', async (minutes) => {
      const response = await fetch(`${apiUrl}${path}?minutes=${minutes}`);

      expect(response.status).toBe(400);
      expect(getOee).not.toHaveBeenCalled();
    });
  });

  it('returns 404 for an unknown machine', async () => {
    const response = await fetch(`${apiUrl}/machines/M-99/oee`);

    expect(response.status).toBe(404);
    expect(getOee).not.toHaveBeenCalled();
  });
});
