import { describe, expect, it } from 'vitest';
import {
  CLOSED_LIMIT,
  EMPTY_ALARMS,
  getAlarmHint,
  getEscalationLabel,
  getEscalationProgress,
  getEventLabel,
  getHotMachineIds,
  getLevelLabel,
  mergeAlarmLists,
  upsertAlarm,
} from '../src/lib/alarms';
import type { Alarm, AlarmEventType } from '../src/lib/types';

const T = '2026-12-04T10:00:00.000Z';

// An alarm with one event per given type (the number of events marks the version)
function alarm(id: number, eventTypes: AlarmEventType[], changes: Partial<Alarm> = {}): Alarm {
  return {
    id,
    machineId: 'M-01',
    type: 'TEMPERATURE_HIGH',
    triggerValue: 84.2,
    threshold: 80,
    escalationLevel: 1,
    raisedAt: T,
    nextEscalationAt: null,
    acknowledgedAt: null,
    clearedAt: null,
    events: eventTypes.map((eventType, index) => ({
      id: id * 100 + index,
      alarmId: id,
      eventType,
      escalationLevel: 1,
      createdAt: T,
    })),
    ...changes,
  };
}

describe('upsertAlarm', () => {
  it('adds a new open alarm, newest first', () => {
    const first = upsertAlarm(EMPTY_ALARMS, alarm(1, ['RAISED']));
    const second = upsertAlarm(first, alarm(2, ['RAISED']));

    expect(second.open.map((entry) => entry.id)).toEqual([2, 1]);
    expect(second.closed).toEqual([]);
  });

  it('replaces an alarm with a version that has more events', () => {
    const lists = upsertAlarm(EMPTY_ALARMS, alarm(1, ['RAISED']));
    const newer = alarm(1, ['RAISED', 'ESCALATED'], { escalationLevel: 2 });

    expect(upsertAlarm(lists, newer).open).toEqual([newer]);
  });

  it('ignores an older or equal version (events in the wrong order)', () => {
    const newer = alarm(1, ['RAISED', 'ESCALATED'], { escalationLevel: 2 });
    const lists = upsertAlarm(EMPTY_ALARMS, newer);

    expect(upsertAlarm(lists, alarm(1, ['RAISED']))).toBe(lists);
    expect(upsertAlarm(lists, alarm(1, ['RAISED', 'ESCALATED']))).toBe(lists);
  });

  it('moves an alarm to the closed list only when it is acknowledged and cleared', () => {
    let lists = upsertAlarm(EMPTY_ALARMS, alarm(1, ['RAISED']));

    lists = upsertAlarm(lists, alarm(1, ['RAISED', 'ACKNOWLEDGED'], { acknowledgedAt: T }));
    expect(lists.open).toHaveLength(1); // acknowledged, but still too hot

    const closed = alarm(1, ['RAISED', 'ACKNOWLEDGED', 'CLEARED'], {
      acknowledgedAt: T,
      clearedAt: T,
    });
    lists = upsertAlarm(lists, closed);
    expect(lists.open).toEqual([]);
    expect(lists.closed).toEqual([closed]);
  });

  it(`keeps at most ${CLOSED_LIMIT} closed alarms`, () => {
    let lists = EMPTY_ALARMS;
    for (let id = 1; id <= CLOSED_LIMIT + 5; id++) {
      lists = upsertAlarm(
        lists,
        alarm(id, ['RAISED', 'ACKNOWLEDGED', 'CLEARED'], { acknowledgedAt: T, clearedAt: T }),
      );
    }

    expect(lists.closed).toHaveLength(CLOSED_LIMIT);
    expect(lists.closed[0]?.id).toBe(CLOSED_LIMIT + 5); // the newest stay
  });
});

describe('mergeAlarmLists', () => {
  it('keeps a shown alarm that is newer than the REST answer', () => {
    const loaded = { open: [alarm(1, ['RAISED'])], closed: [] };
    const shownAlarm = alarm(1, ['RAISED', 'ACKNOWLEDGED'], { acknowledgedAt: T });

    const result = mergeAlarmLists(loaded, { open: [shownAlarm], closed: [] });
    expect(result.open).toEqual([shownAlarm]);
  });

  it('keeps an alarm that arrived live before the REST answer', () => {
    const loaded = { open: [alarm(1, ['RAISED'])], closed: [] };
    const liveAlarm = alarm(2, ['RAISED']);

    const result = mergeAlarmLists(loaded, { open: [liveAlarm], closed: [] });
    expect(result.open.map((entry) => entry.id)).toEqual([2, 1]);
  });

  it('takes the REST answer if it is newer', () => {
    const newer = alarm(1, ['RAISED', 'CLEARED'], { clearedAt: T });
    const loaded = { open: [newer], closed: [] };

    const result = mergeAlarmLists(loaded, { open: [alarm(1, ['RAISED'])], closed: [] });
    expect(result.open).toEqual([newer]);
  });
});

describe('getHotMachineIds', () => {
  it('contains only machines whose alarm is not cleared', () => {
    const lists = {
      open: [
        alarm(1, ['RAISED'], { machineId: 'M-01' }),
        alarm(2, ['RAISED', 'CLEARED'], { machineId: 'M-02', clearedAt: T }),
      ],
      closed: [],
    };

    expect([...getHotMachineIds(lists)]).toEqual(['M-01']);
  });
});

describe('labels', () => {
  it('names the escalation levels', () => {
    expect(getLevelLabel(1)).toBe('Stufe 1 – Maschinenbediener');
    expect(getLevelLabel(2)).toBe('Stufe 2 – Schichtleiter');
    expect(getLevelLabel(3)).toBe('Stufe 3 – Produktionsleiter');
    expect(getLevelLabel(4)).toBe('Stufe 4');
  });

  it('describes the events', () => {
    const [event] = alarm(1, ['ESCALATED']).events;
    expect(event && getEventLabel({ ...event, escalationLevel: 2 })).toBe(
      'Eskaliert auf Stufe 2 – Schichtleiter',
    );
  });

  it('says what is still missing before the alarm is closed', () => {
    expect(getAlarmHint(alarm(1, ['RAISED']))).toBeNull();
    expect(getAlarmHint(alarm(1, ['RAISED'], { acknowledgedAt: T }))).toMatch(/Abkühlung/);
    expect(getAlarmHint(alarm(1, ['RAISED'], { clearedAt: T }))).toMatch(/quittieren/);
  });
});

describe('getEscalationLabel', () => {
  it('names the level and the time of the next one', () => {
    const waiting = alarm(1, ['RAISED'], { nextEscalationAt: '2026-12-04T10:02:00.000Z' });
    expect(getEscalationLabel(waiting, 'UTC')).toBe(
      'Stufe 1 – Maschinenbediener · nächste Stufe um 10:02 Uhr',
    );
  });

  it('says when the highest level is reached', () => {
    const highest = alarm(1, ['RAISED', 'ESCALATED', 'ESCALATED'], { escalationLevel: 3 });
    expect(getEscalationLabel(highest)).toBe(
      'Stufe 3 – Produktionsleiter · höchste Stufe erreicht',
    );
  });

  it('only names the level after acknowledging', () => {
    const acknowledged = alarm(1, ['RAISED', 'ACKNOWLEDGED'], { acknowledgedAt: T });
    expect(getEscalationLabel(acknowledged)).toBe('Stufe 1 – Maschinenbediener');
  });
});

describe('getEscalationProgress', () => {
  const waiting = alarm(1, ['RAISED'], { nextEscalationAt: '2026-12-04T10:02:00.000Z' });

  it('grows from 0 to 1 until the next level', () => {
    expect(getEscalationProgress(waiting, new Date(T))).toBe(0);
    expect(getEscalationProgress(waiting, new Date('2026-12-04T10:00:30.000Z'))).toBe(0.25);
  });

  it('starts again when a new level is reached', () => {
    const escalated = alarm(1, ['RAISED', 'ESCALATED', 'CLEARED'], {
      raisedAt: '2026-12-04T09:58:00.000Z',
      nextEscalationAt: '2026-12-04T10:02:00.000Z',
    });
    // The second event is at 10:00, so half of the two minutes is over at 10:01.
    expect(getEscalationProgress(escalated, new Date('2026-12-04T10:01:00.000Z'))).toBe(0.5);
  });

  it('stays between 0 and 1 when the clock of the browser is wrong', () => {
    expect(getEscalationProgress(waiting, new Date('2026-12-04T09:00:00.000Z'))).toBe(0);
    expect(getEscalationProgress(waiting, new Date('2026-12-04T11:00:00.000Z'))).toBe(1);
  });

  it('is 0 when no further level follows', () => {
    expect(getEscalationProgress(alarm(1, ['RAISED']), new Date(T))).toBe(0);
  });
});
