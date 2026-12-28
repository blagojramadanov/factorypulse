import { describe, expect, it } from 'vitest';
import {
  applyAlarm,
  applyRestAnswer,
  EMPTY_ALARMS,
  getAlarmHint,
  getEscalationLabel,
  getEscalationProgress,
  getEventLabel,
  getHistoryEntries,
  getHotMachineIds,
  getLevelLabel,
  getStatusLabel,
} from '../src/lib/alarms';
import type { LiveAlarms } from '../src/lib/alarms';
import type { Alarm, AlarmEvent, AlarmEventType } from '../src/lib/types';

const T = '2026-12-04T10:00:00.000Z';

// eventCount marks the version of the alarm
function alarm(id: number, eventCount = 1, changes: Partial<Alarm> = {}): Alarm {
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
    eventCount,
    repeatCount: 0,
    ...changes,
  };
}

function event(id: number, eventType: AlarmEventType, createdAt = T): AlarmEvent {
  return { id, alarmId: 1, eventType, escalationLevel: 1, createdAt };
}

function open(...alarms: Alarm[]): LiveAlarms {
  return { ...EMPTY_ALARMS, open: alarms };
}

const CLOSED = { acknowledgedAt: T, clearedAt: T };

describe('applyAlarm', () => {
  it('adds a new open alarm, newest first', () => {
    const result = applyAlarm(open(alarm(1)), alarm(2));
    expect(result.open.map((entry) => entry.id)).toEqual([2, 1]);
  });

  it('replaces an alarm with a newer version', () => {
    const newer = alarm(1, 2, { escalationLevel: 2 });
    expect(applyAlarm(open(alarm(1)), newer).open).toEqual([newer]);
  });

  it('ignores an older or equal version (events in the wrong order)', () => {
    const alarms = open(alarm(1, 2));
    expect(applyAlarm(alarms, alarm(1, 1))).toBe(alarms);
    expect(applyAlarm(alarms, alarm(1, 2))).toBe(alarms);
  });

  it('removes an alarm only when it is acknowledged and cleared', () => {
    let alarms = applyAlarm(open(alarm(1)), alarm(1, 2, { acknowledgedAt: T }));
    expect(alarms.open).toHaveLength(1); // acknowledged, but still too hot

    alarms = applyAlarm(alarms, alarm(1, 3, CLOSED));
    expect(alarms.open).toEqual([]);
  });

  it('never opens a closed alarm again', () => {
    const alarms = applyAlarm(open(alarm(1)), alarm(1, 3, CLOSED));
    expect(applyAlarm(alarms, alarm(1, 2))).toBe(alarms); // late event
    expect(applyAlarm(alarms, alarm(1, 3, CLOSED))).toBe(alarms); // same event twice
  });
});

describe('applyRestAnswer', () => {
  it('removes alarms that were closed while the page was not connected', () => {
    expect(applyRestAnswer(open(alarm(1), alarm(2)), [alarm(2)], []).open).toEqual([alarm(2)]);
  });

  it('keeps live changes that are newer than the answer', () => {
    const changed = alarm(1, 2, { acknowledgedAt: T });
    const result = applyRestAnswer(open(changed), [alarm(1)], [changed, alarm(3)]);
    expect(result.open).toEqual([alarm(3), changed]);
  });

  it('does not show an alarm again that was closed live', () => {
    const closed = alarm(1, 3, CLOSED);
    const alarms = applyAlarm(open(alarm(1)), closed);
    expect(applyRestAnswer(alarms, [alarm(1)], [closed]).open).toEqual([]);
  });
});

describe('getHotMachineIds', () => {
  it('contains only machines whose alarm is not cleared', () => {
    const alarms = [alarm(1), alarm(2, 2, { machineId: 'M-02', clearedAt: T })];
    expect([...getHotMachineIds(alarms)]).toEqual(['M-01']);
  });
});

describe('getHistoryEntries', () => {
  const main = [event(1, 'RAISED'), event(5, 'ACKNOWLEDGED', '2026-12-04T10:10:00.000Z')];

  it('puts the cooling down at the right time', () => {
    const cleared = alarm(1, 3, { ...CLOSED, clearedAt: '2026-12-04T10:05:00.000Z' });
    expect(getHistoryEntries(main, cleared).map((entry) => entry.label)).toEqual([
      'Ausgelöst',
      'Behoben (wieder unter der Grenze)',
      'Quittiert',
    ]);
  });

  it('says that it is only the last time if there were repeats', () => {
    const repeated = alarm(1, 603, { clearedAt: '2026-12-05T10:00:00.000Z', repeatCount: 299 });
    expect(getHistoryEntries(main, repeated).at(-1)?.label).toBe(
      'Zuletzt behoben (wieder unter der Grenze)',
    );
  });

  it('adds nothing while the machine is still too hot', () => {
    expect(getHistoryEntries(main, alarm(1))).toHaveLength(2);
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
    expect(getEventLabel({ ...event(1, 'ESCALATED'), escalationLevel: 2 })).toBe(
      'Eskaliert auf Stufe 2 – Schichtleiter',
    );
  });

  it.each([
    [{}, 'Nicht quittiert, zu heiß'],
    [{ clearedAt: T }, 'Nicht quittiert, abgekühlt'],
    [{ acknowledgedAt: T }, 'Quittiert, noch zu heiß'],
    [CLOSED, 'Geschlossen'],
  ])('names the status %#', (changes, label) => {
    expect(getStatusLabel(alarm(1, 1, changes))).toBe(label);
  });

  it('says what is still missing before the alarm is closed', () => {
    expect(getAlarmHint(alarm(1, 1))).toBeNull();
    expect(getAlarmHint(alarm(1, 1, { acknowledgedAt: T }))).toMatch(/Abkühlung/);
    expect(getAlarmHint(alarm(1, 1, { clearedAt: T }))).toMatch(/quittieren/);
  });
});

describe('getEscalationLabel', () => {
  it('names the level and the time of the next one', () => {
    const waiting = alarm(1, 1, { nextEscalationAt: '2026-12-04T10:02:00.000Z' });
    expect(getEscalationLabel(waiting, 'UTC')).toBe(
      'Stufe 1 – Maschinenbediener · nächste Stufe um 10:02 Uhr',
    );
  });

  it('says when the highest level is reached', () => {
    const highest = alarm(1, 3, { escalationLevel: 3 });
    expect(getEscalationLabel(highest)).toBe(
      'Stufe 3 – Produktionsleiter · höchste Stufe erreicht',
    );
  });

  it('only names the level after acknowledging', () => {
    const acknowledged = alarm(1, 2, { acknowledgedAt: T });
    expect(getEscalationLabel(acknowledged)).toBe('Stufe 1 – Maschinenbediener');
  });
});

describe('getEscalationProgress', () => {
  const waiting = alarm(1, 1, { nextEscalationAt: '2026-12-04T10:02:00.000Z' });

  it('grows from 0 to 1 until the next level', () => {
    expect(getEscalationProgress(waiting, new Date(T))).toBe(0);
    expect(getEscalationProgress(waiting, new Date('2026-12-04T10:00:30.000Z'))).toBe(0.25);
  });

  it('starts again when a new level is reached', () => {
    const escalated = alarm(1, 3, {
      raisedAt: '2026-12-04T09:58:00.000Z',
      nextEscalationAt: '2026-12-04T10:02:00.000Z',
    });
    // Level 2 was reached at 10:00, so half of the two minutes is over at 10:01.
    expect(getEscalationProgress(escalated, new Date('2026-12-04T10:01:00.000Z'))).toBe(0.5);
  });

  it('stays between 0 and 1 when the clock of the browser is wrong', () => {
    expect(getEscalationProgress(waiting, new Date('2026-12-04T09:00:00.000Z'))).toBe(0);
    expect(getEscalationProgress(waiting, new Date('2026-12-04T11:00:00.000Z'))).toBe(1);
  });

  it('is 0 when no further level follows', () => {
    expect(getEscalationProgress(alarm(1, 1), new Date(T))).toBe(0);
  });
});
