import type { AddressInfo } from 'node:net';
import { Logger, Module, NotFoundException } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { FindOperator } from 'typeorm';
import type { Repository } from 'typeorm';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AlarmWithCounts } from '../src/alarms/alarm-counts.js';
import type { AlarmEvent } from '../src/alarms/alarm-event.entity.js';
import {
  acknowledge,
  checkTemperature,
  clear,
  createAlarmState,
  escalate,
  ESCALATION_DELAY_MS,
  reactivate,
} from '../src/alarms/alarm-rules.js';
import { AlarmQueriesService } from '../src/alarms/alarm-queries.service.js';
import { Alarm } from '../src/alarms/alarm.entity.js';
import { AlarmsController } from '../src/alarms/alarms.controller.js';
import { AlarmsService } from '../src/alarms/alarms.service.js';
import { setupApp } from '../src/config/setup-app.js';
import type { LiveGateway } from '../src/live/live.gateway.js';
import type { MachinesService } from '../src/machines/machines.service.js';
import type { ReadingDto } from '../src/telemetry/telemetry.dto.js';

const START = new Date('2026-01-01T10:00:00Z');

function minutesLater(minutes: number): Date {
  return new Date(START.getTime() + minutes * 60_000);
}

describe('alarm rules', () => {
  describe('checkTemperature (limit 80 °C)', () => {
    it.each([
      [80, false, null], // exactly at the limit: no alarm yet
      [80.1, false, 'START'],
      [80.1, true, null], // already has an alarm
      [79.9, true, null], // just below the limit: not cleared yet
      [75.1, true, null],
      [75, true, 'CLEAR'], // exactly limit - 5 °C
      [75, false, null], // nothing to clear
    ])('%f °C with isHot = %s → %s', (temperature, isHot, expected) => {
      expect(checkTemperature(temperature, 80, isHot)).toBe(expected);
    });
  });

  it('creates an alarm at level 1 that escalates after 2 minutes', () => {
    expect(createAlarmState(START)).toEqual({
      escalationLevel: 1,
      nextEscalationAt: minutesLater(2),
      acknowledgedAt: null,
      clearedAt: null,
    });
  });

  it('acknowledging stops the escalation but does not clear the alarm', () => {
    const alarm = createAlarmState(START);

    expect(acknowledge(alarm, minutesLater(1))).toBe('ACKNOWLEDGED');
    expect(alarm).toMatchObject({
      acknowledgedAt: minutesLater(1),
      nextEscalationAt: null,
      clearedAt: null,
    });
    expect(escalate(alarm, minutesLater(10))).toBeNull();

    // The second time changes nothing.
    expect(acknowledge(alarm, minutesLater(5))).toBeNull();
    expect(alarm.acknowledgedAt).toEqual(minutesLater(1));
  });

  it('clearing does not acknowledge the alarm or stop the escalation', () => {
    const alarm = createAlarmState(START);

    expect(clear(alarm, minutesLater(1))).toBe('CLEARED');
    expect(clear(alarm, minutesLater(1.5))).toBeNull();
    expect(alarm).toMatchObject({ clearedAt: minutesLater(1), acknowledgedAt: null });
    expect(escalate(alarm, minutesLater(2))).toBe('ESCALATED');
  });

  it('reactivates a cleared alarm and keeps its level and escalation time', () => {
    const alarm = createAlarmState(START);
    escalate(alarm, minutesLater(2));
    expect(reactivate(alarm)).toBeNull(); // not cleared yet

    clear(alarm, minutesLater(3));
    expect(reactivate(alarm)).toBe('REACTIVATED');
    expect(alarm).toEqual({
      escalationLevel: 2,
      nextEscalationAt: minutesLater(4),
      acknowledgedAt: null,
      clearedAt: null,
    });
  });

  it('never reactivates a closed alarm', () => {
    const alarm = createAlarmState(START);
    acknowledge(alarm, START);
    clear(alarm, START);

    expect(reactivate(alarm)).toBeNull();
    expect(alarm.clearedAt).toEqual(START);
  });

  it('escalates every 2 minutes and stops at level 3', () => {
    const alarm = createAlarmState(START);

    expect(escalate(alarm, new Date(minutesLater(2).getTime() - 1))).toBeNull();
    expect(escalate(alarm, minutesLater(2))).toBe('ESCALATED');
    expect(alarm).toMatchObject({ escalationLevel: 2, nextEscalationAt: minutesLater(4) });

    expect(escalate(alarm, minutesLater(4))).toBe('ESCALATED');
    expect(alarm).toMatchObject({ escalationLevel: 3, nextEscalationAt: null });

    expect(escalate(alarm, minutesLater(60))).toBeNull();
  });

  it('only goes up one level after a long outage', () => {
    const alarm = createAlarmState(START);

    expect(escalate(alarm, minutesLater(30))).toBe('ESCALATED');
    expect(alarm).toMatchObject({ escalationLevel: 2, nextEscalationAt: minutesLater(32) });
    expect(escalate(alarm, minutesLater(30))).toBeNull();
  });
});

// ---------- AlarmsService with a fake database ----------

type Where = Record<string, unknown>;

// Supports only the conditions that AlarmsService uses.
function matchesValue(value: unknown, condition: unknown): boolean {
  if (!(condition instanceof FindOperator)) return value === condition;
  switch (condition.type) {
    case 'isNull':
      return value === null;
    case 'lessThanOrEqual':
      return value !== null && (value as Date) <= (condition.value as Date);
    default:
      throw new Error(`Unknown condition: ${condition.type}`);
  }
}

// Fields in one object are combined with AND, several objects with OR.
function matches(row: object, where: Where | Where[]): boolean {
  return [where]
    .flat()
    .some((conditions) =>
      Object.entries(conditions).every(([field, condition]) =>
        matchesValue((row as Where)[field], condition),
      ),
    );
}

// Keeps rows in memory and undoes all changes if a transaction fails.
// It does not run real SQL and cannot test real locks.
function createFakeDatabase() {
  let alarms: Alarm[] = [];
  let events: AlarmEvent[] = [];

  const insertEvent = vi.fn(async (_entity: unknown, event: Omit<AlarmEvent, 'id'>) => {
    events.push({ ...event, id: events.length + 1 } as AlarmEvent);
  });
  const findOne = vi.fn(
    async (_entity: unknown, options: { where: Where | Where[]; lock?: unknown }) => {
      const alarm = alarms.find((row) => matches(row, options.where));
      return alarm ? structuredClone(alarm) : null;
    },
  );

  // Stands for the query in addEventCounts(). Like PostgreSQL, it returns the counts as text.
  function createCountQuery() {
    let alarmIds: number[] = [];
    const query = {
      select: () => query,
      addSelect: () => query,
      where: (_sql: string, values: { alarmIds: number[] }) => {
        alarmIds = values.alarmIds;
        return query;
      },
      groupBy: () => query,
      getRawMany: async () =>
        alarmIds.map((alarmId) => {
          const own = events.filter((event) => event.alarmId === alarmId);
          const repeats = own.filter((event) => event.eventType === 'REACTIVATED');
          return { alarmId, eventCount: `${own.length}`, repeatCount: `${repeats.length}` };
        }),
    };
    return query;
  }

  const manager = {
    create: (_entity: unknown, values: Partial<Alarm>) => ({ ...values }),
    findOne,
    save: async (_entity: unknown, alarm: Alarm) => {
      alarm.id ??= alarms.length + 1;
      alarms = [...alarms.filter((row) => row.id !== alarm.id), structuredClone(alarm)];
    },
    insert: insertEvent,
    createQueryBuilder: createCountQuery,
  };

  const transaction = vi.fn(async (work: (entityManager: typeof manager) => Promise<unknown>) => {
    const before = structuredClone({ alarms, events });
    try {
      return await work(manager);
    } catch (error) {
      ({ alarms, events } = before); // rollback
      throw error;
    }
  });

  const find = vi.fn(async (options: { where: Where | Where[] }) =>
    structuredClone(alarms.filter((row) => matches(row, options.where))),
  );

  return {
    repository: { find, manager: { transaction } } as unknown as Repository<Alarm>,
    find,
    findOne,
    insertEvent,
    transaction,
    getAlarms: () => alarms,
    getEventTypes: () => events.map((event) => event.eventType),
  };
}

describe('AlarmsService', () => {
  let database: ReturnType<typeof createFakeDatabase>;
  const sendAlarmCreated = vi.fn<(alarm: AlarmWithCounts) => void>();
  const sendAlarmUpdated = vi.fn<(alarm: AlarmWithCounts) => void>();
  let service: AlarmsService;

  function createService(): AlarmsService {
    return new AlarmsService(
      database.repository,
      { findById: () => ({ maxTemperature: 80 }) } as unknown as MachinesService,
      { sendAlarmCreated, sendAlarmUpdated } as unknown as LiveGateway,
    );
  }

  // Sends one temperature and waits until the alarm check is finished.
  async function measure(temperature: number, machineId = 'M-01'): Promise<void> {
    service.checkReadings([{ machineId, temperature } as ReadingDto], new Date());
    await vi.advanceTimersByTimeAsync(0);
  }

  beforeEach(() => {
    vi.useFakeTimers({ now: START });
    Logger.overrideLogger(false); // hide expected error messages
    sendAlarmCreated.mockReset();
    sendAlarmUpdated.mockReset();
    database = createFakeDatabase();
    service = createService();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('creates an alarm with its event and sends it', async () => {
    await measure(85);

    expect(database.getAlarms()).toMatchObject([
      {
        machineId: 'M-01',
        type: 'TEMPERATURE_HIGH',
        triggerValue: 85,
        threshold: 80,
        raisedAt: START,
        escalationLevel: 1,
        nextEscalationAt: minutesLater(2),
      },
    ]);
    expect(sendAlarmCreated).toHaveBeenCalledOnce();
    expect(sendAlarmCreated.mock.calls[0]?.[0]).toMatchObject({ eventCount: 1, repeatCount: 0 });
    expect(database.getEventTypes()).toEqual(['RAISED']);
    expect(sendAlarmUpdated).not.toHaveBeenCalled();
  });

  it('does not use the database for normal temperatures', async () => {
    await measure(62);
    await measure(80);

    expect(database.transaction).not.toHaveBeenCalled();
  });

  it('creates only one alarm if the temperature moves around the limit', async () => {
    for (const temperature of [80.2, 79.8, 80.3, 79.7, 80.1]) {
      await measure(temperature);
    }

    expect(database.getEventTypes()).toEqual(['RAISED']);
  });

  it('keeps alarms of different machines separate', async () => {
    await measure(85, 'M-01');
    await measure(85, 'M-02');
    await measure(75, 'M-01');

    expect(database.getAlarms()).toHaveLength(2);
    expect(database.getAlarms().find((alarm) => alarm.machineId === 'M-02')?.clearedAt).toBeNull();
  });

  it('reactivates the alarm if nobody has acknowledged it', async () => {
    await measure(85);
    await measure(75);
    await measure(85);

    expect(database.getAlarms()).toHaveLength(1);
    expect(database.getAlarms()[0]?.clearedAt).toBeNull();
    expect(database.getEventTypes()).toEqual(['RAISED', 'CLEARED', 'REACTIVATED']);
    expect(sendAlarmUpdated).toHaveBeenCalledTimes(2);
  });

  it('sends only the number of events, never the events themselves', async () => {
    await measure(85);
    for (let round = 0; round < 300; round++) {
      await measure(75);
      await measure(85);
    }

    const alarm = sendAlarmUpdated.mock.lastCall?.[0];
    expect(alarm).toMatchObject({ eventCount: 601, repeatCount: 300 });
    expect(alarm).not.toHaveProperty('events');
  });

  it.each(['acknowledge first', 'clear first'])(
    'creates a new alarm after the old one is closed (%s)',
    async (order) => {
      await measure(85);
      if (order === 'acknowledge first') {
        await service.acknowledge(1);
        await measure(75);
      } else {
        await measure(75);
        await service.acknowledge(1);
      }
      const closedAlarm = structuredClone(database.getAlarms()[0]);
      expect(closedAlarm?.acknowledgedAt).not.toBeNull();
      expect(closedAlarm?.clearedAt).not.toBeNull();

      await measure(85);

      expect(database.getAlarms()).toHaveLength(2);
      expect(database.getAlarms().find((alarm) => alarm.id === 1)).toEqual(closedAlarm);
      expect(sendAlarmCreated).toHaveBeenCalledTimes(2);
    },
  );

  it('only saves and sends an acknowledgement once', async () => {
    await measure(85);
    const first = await service.acknowledge(1);
    vi.setSystemTime(minutesLater(1));
    const second = await service.acknowledge(1);

    expect(second.acknowledgedAt).toEqual(first.acknowledgedAt);
    expect(second.eventCount).toBe(2);
    expect(database.getEventTypes()).toEqual(['RAISED', 'ACKNOWLEDGED']);
    expect(sendAlarmUpdated).toHaveBeenCalledOnce();
  });

  it('reports an unknown alarm', async () => {
    await expect(service.acknowledge(99)).rejects.toThrow(NotFoundException);
  });

  it('asks for a row lock before it changes an alarm', async () => {
    await measure(85);
    database.findOne.mockClear();
    await service.acknowledge(1);

    expect(database.findOne).toHaveBeenCalledExactlyOnceWith(Alarm, {
      where: { id: 1 },
      lock: { mode: 'pessimistic_write' },
    });
  });

  it('escalates due alarms, even after the machine has cooled down', async () => {
    await measure(85);
    await measure(75);
    await service.escalateDueAlarms();
    expect(database.getEventTypes()).toEqual(['RAISED', 'CLEARED']);

    for (const minutes of [2, 4, 6]) {
      vi.setSystemTime(minutesLater(minutes));
      await service.escalateDueAlarms();
    }

    expect(database.getAlarms()[0]).toMatchObject({ escalationLevel: 3, nextEscalationAt: null });
    expect(database.getEventTypes()).toEqual(['RAISED', 'CLEARED', 'ESCALATED', 'ESCALATED']);
  });

  it('does not escalate if the alarm is acknowledged after the search', async () => {
    await measure(85);
    vi.setSystemTime(minutesLater(2));

    // The search still finds the alarm, but then someone acknowledges it.
    database.find.mockImplementationOnce(async () => {
      const dueAlarms = structuredClone(database.getAlarms());
      await service.acknowledge(1);
      return dueAlarms;
    });
    await service.escalateDueAlarms();

    expect(database.getAlarms()[0]?.escalationLevel).toBe(1);
    expect(database.getEventTypes()).toEqual(['RAISED', 'ACKNOWLEDGED']);
  });

  it('runs only one escalation check at a time and continues after an error', async () => {
    await measure(85);
    vi.setSystemTime(minutesLater(2));
    database.find.mockRejectedValueOnce(new Error('Database offline'));

    await Promise.all([service.escalateDueAlarms(), service.escalateDueAlarms()]);
    expect(database.find).toHaveBeenCalledOnce();

    await service.escalateDueAlarms();
    expect(database.getAlarms()[0]?.escalationLevel).toBe(2);
  });

  it('undoes everything if saving the event fails, then tries again', async () => {
    database.insertEvent.mockRejectedValueOnce(new Error('Database offline'));

    await measure(85);
    expect(database.getAlarms()).toEqual([]);
    expect(sendAlarmCreated).not.toHaveBeenCalled();

    await measure(86);
    expect(database.getAlarms()).toHaveLength(1);
    expect(sendAlarmCreated).toHaveBeenCalledOnce();

    // The same for changes to an existing alarm
    database.insertEvent.mockRejectedValueOnce(new Error('Database offline'));
    await measure(75);
    expect(database.getAlarms()[0]?.clearedAt).toBeNull();
    expect(sendAlarmUpdated).not.toHaveBeenCalled();

    await measure(74);
    expect(database.getAlarms()[0]?.clearedAt).toEqual(START);
    expect(sendAlarmUpdated).toHaveBeenCalledOnce();
  });

  it('runs only one alarm check per machine at a time', async () => {
    let continueTransaction = () => {};
    database.transaction.mockImplementationOnce(async () => {
      await new Promise<void>((resolve) => (continueTransaction = resolve));
      return null; // no open alarm found
    });

    await measure(85);
    await measure(86); // must be skipped
    expect(database.transaction).toHaveBeenCalledOnce();

    continueTransaction();
    await vi.advanceTimersByTimeAsync(0);
    expect(database.getEventTypes()).toEqual(['RAISED']);
  });

  it('remembers hot machines after a restart', async () => {
    await measure(85);
    service = createService();
    await service.onModuleInit();

    await measure(85); // no duplicate
    await measure(75); // can still be cleared
    expect(database.getEventTypes()).toEqual(['RAISED', 'CLEARED']);
  });

  it('uses the agreed escalation delay of 2 minutes', () => {
    expect(ESCALATION_DELAY_MS).toBe(120_000);
  });
});

// ---------- REST API ----------

const findPage = vi.fn(async () => ({ items: [], page: 1, pageSize: 10, total: 0 }));
const findOpen = vi.fn(async () => []);
const findEvents = vi.fn(async () => ({ items: [], page: 1, pageSize: 20, total: 0 }));
const acknowledgeAlarm = vi.fn(async (id: number) => {
  if (id !== 1) throw new NotFoundException('Alarm not found');
  return { id };
});

// The real controller and OriginGuard with a fake service, so no database is needed
@Module({
  controllers: [AlarmsController],
  providers: [
    { provide: AlarmsService, useValue: { acknowledge: acknowledgeAlarm } },
    { provide: AlarmQueriesService, useValue: { findPage, findOpen, findEvents } },
    { provide: ConfigService, useValue: { get: () => 'http://localhost:3000' } },
  ],
})
class AlarmsTestModule {}

describe('Alarms REST API', () => {
  let app: INestApplication;
  let alarmsUrl: string;

  beforeAll(async () => {
    app = await NestFactory.create(AlarmsTestModule, { logger: false });
    setupApp(app, 'http://localhost:3000');
    await app.listen(0, '127.0.0.1'); // 0 = any free port
    const { port } = app.getHttpServer().address() as AddressInfo;
    alarmsUrl = `http://127.0.0.1:${port}/api/alarms`;
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterAll(async () => {
    await app.close();
  });

  function postAcknowledge(id: string, origin?: string): Promise<Response> {
    return fetch(`${alarmsUrl}/${id}/acknowledge`, {
      method: 'POST',
      headers: origin ? { origin } : {},
    });
  }

  it('uses the first page with 10 alarms if the query is empty', async () => {
    const response = await fetch(alarmsUrl);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ items: [], page: 1, pageSize: 10, total: 0 });
    expect(findPage).toHaveBeenCalledExactlyOnceWith({ page: 1, pageSize: 10 });
  });

  it('passes all filters on, with numbers as numbers', async () => {
    const query =
      '?page=2&pageSize=50&q=%20Fr%C3%A4se%20&machineId=M-01&level=3&status=closed' +
      '&from=2026-12-01T00:00:00.000Z&to=2026-12-24T00:00:00.000Z';

    expect((await fetch(`${alarmsUrl}${query}`)).status).toBe(200);
    expect(findPage).toHaveBeenCalledExactlyOnceWith({
      page: 2,
      pageSize: 50,
      q: 'Fräse', // without the spaces
      machineId: 'M-01',
      level: 3,
      status: 'closed',
      from: '2026-12-01T00:00:00.000Z',
      to: '2026-12-24T00:00:00.000Z',
    });
  });

  it.each([
    '?page=0',
    '?page=1.5',
    '?pageSize=0',
    '?pageSize=51', // above the limit
    '?pageSize=abc',
    '?level=4',
    '?status=unknown',
    '?from=yesterday',
    '?to=2026-02-30',
    `?q=${'x'.repeat(51)}`,
    '?q=a&q=b', // a list instead of a text
    '?limit=50', // old parameter
  ])('rejects the query "%s"', async (query) => {
    expect((await fetch(`${alarmsUrl}${query}`)).status).toBe(400);
    expect(findPage).not.toHaveBeenCalled();
  });

  it('returns the open alarms', async () => {
    expect(await (await fetch(`${alarmsUrl}/open`)).json()).toEqual([]);
    expect(findOpen).toHaveBeenCalledOnce();
  });

  it.each([
    ['', { kind: 'main', page: 1, pageSize: 20 }],
    ['?kind=repeats&page=3&pageSize=50', { kind: 'repeats', page: 3, pageSize: 50 }],
  ])('returns events for the query "%s"', async (query, expected) => {
    expect((await fetch(`${alarmsUrl}/7/events${query}`)).status).toBe(200);
    expect(findEvents).toHaveBeenCalledExactlyOnceWith(7, expected);
  });

  it.each(['7/events?pageSize=51', '7/events?kind=all', 'abc/events'])(
    'rejects "%s"',
    async (path) => {
      expect((await fetch(`${alarmsUrl}/${path}`)).status).toBe(400);
      expect(findEvents).not.toHaveBeenCalled();
    },
  );

  it('acknowledges with the origin of the dashboard', async () => {
    const response = await postAcknowledge('1', 'http://localhost:3000');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id: 1 });
  });

  it.each([undefined, 'http://evil.example'])('rejects the origin %s', async (origin) => {
    expect((await postAcknowledge('1', origin)).status).toBe(403);
    expect(acknowledgeAlarm).not.toHaveBeenCalled();
  });

  it.each(['abc', '0', '1.5', '2147483648'])('rejects the invalid ID "%s"', async (id) => {
    expect((await postAcknowledge(id, 'http://localhost:3000')).status).toBe(400);
    expect(acknowledgeAlarm).not.toHaveBeenCalled();
  });

  it('returns 404 for an unknown alarm', async () => {
    expect((await postAcknowledge('99', 'http://localhost:3000')).status).toBe(404);
  });
});
