import { NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AlarmEvent } from '../src/alarms/alarm-event.entity.js';
import { AlarmQueriesService } from '../src/alarms/alarm-queries.service.js';
import type { Alarm } from '../src/alarms/alarm.entity.js';
import type { AlarmsQueryDto } from '../src/alarms/alarms.dto.js';
import type { MachinesService } from '../src/machines/machines.service.js';

const MACHINES = [
  { id: 'M-01', name: 'CNC-Fräse 1' },
  { id: 'M-02', name: 'Drehmaschine 1' },
];

// Remembers what the service adds to the query. It does not run real SQL.
const andWhere = vi.fn<(sql: string, values?: object) => void>();
const skip = vi.fn<(count: number) => void>();
const take = vi.fn<(count: number) => void>();
const builder = {
  andWhere,
  orderBy: () => builder,
  addOrderBy: () => builder,
  skip: (count: number) => (skip(count), builder),
  take: (count: number) => (take(count), builder),
  getManyAndCount: async () => [[], 42],
};
const existsBy = vi.fn(async () => true);
const findAndCount = vi.fn(async (_options: object) => [[], 0]);

const service = new AlarmQueriesService(
  { createQueryBuilder: () => builder, existsBy, manager: {} } as unknown as Repository<Alarm>,
  { findAndCount } as unknown as Repository<AlarmEvent>,
  { findAll: () => MACHINES } as unknown as MachinesService,
);

function findPage(filters: Partial<AlarmsQueryDto>) {
  return service.findPage({ page: 1, pageSize: 10, ...filters });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('AlarmQueriesService.findPage', () => {
  it('returns the page together with the total number', async () => {
    expect(await findPage({ page: 3, pageSize: 20 })).toEqual({
      items: [],
      page: 3,
      pageSize: 20,
      total: 42,
    });
    expect(skip).toHaveBeenCalledWith(40);
    expect(take).toHaveBeenCalledWith(20);
    expect(andWhere).not.toHaveBeenCalled(); // no filter
  });

  it.each([
    ['fräse', ['M-01'], null], // upper and lower case do not matter
    ['m-02', ['M-02'], null],
    ['30', [], 30],
    ['#30', [], 30],
    ['1', ['M-01', 'M-02'], 1], // part of both names, and an alarm number
    ['99999999999', [], null], // too large for the database
    ["' OR 1=1 --", [], null],
    ['%', [], null], // no wildcard
  ])('searches for "%s"', async (q, machineIds, alarmId) => {
    await findPage({ q });
    expect(andWhere.mock.lastCall?.[1]).toEqual({ machineIds, alarmId });
  });

  it('never puts the search text into the SQL text', async () => {
    await findPage({ q: "' OR 1=1 --", machineId: "'; DROP TABLE alarms" });
    for (const [sql] of andWhere.mock.calls) {
      expect(sql).not.toMatch(/1=1|DROP/);
    }
  });

  it('combines all filters', async () => {
    await findPage({
      machineId: 'M-01',
      level: 3,
      status: 'closed',
      from: '2026-12-01T00:00:00Z',
      to: '2026-12-24T00:00:00Z',
    });
    expect(andWhere).toHaveBeenCalledTimes(5);
    expect(andWhere).toHaveBeenCalledWith('alarm.raisedAt < :to', {
      to: new Date('2026-12-24T00:00:00Z'),
    });
  });
});

describe('AlarmQueriesService.findEvents', () => {
  it.each([
    ['main', ['RAISED', 'ESCALATED', 'ACKNOWLEDGED'], 'ASC'],
    ['repeats', ['CLEARED', 'REACTIVATED'], 'DESC'],
  ] as const)('loads one page of %s events', async (kind, eventTypes, direction) => {
    await service.findEvents(7, { kind, page: 2, pageSize: 20 });

    expect(findAndCount.mock.lastCall?.[0]).toMatchObject({
      where: { alarmId: 7, eventType: { value: eventTypes } },
      order: { createdAt: direction, id: direction },
      skip: 20,
      take: 20,
    });
  });

  it('reports an unknown alarm', async () => {
    existsBy.mockResolvedValueOnce(false);
    await expect(service.findEvents(99, { kind: 'main', page: 1, pageSize: 20 })).rejects.toThrow(
      NotFoundException,
    );
  });
});
