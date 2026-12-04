import type { Alarm, AlarmEvent, AlarmLists } from './types';

// Rules for the alarm list. No React and no network here, so Vitest can test them easily.
// They never change the given lists; they always return new ones.

// The backend sends at most 50 closed alarms (GET /api/alarms), so we keep the same number.
export const CLOSED_LIMIT = 50;

export const EMPTY_ALARMS: AlarmLists = { open: [], closed: [] };

// Closed = acknowledged (a person has seen it) AND cleared (the machine is cool again).
export function isClosed(alarm: Alarm): boolean {
  return alarm.acknowledgedAt !== null && alarm.clearedAt !== null;
}

// Every change of an alarm adds exactly one event, and events are never removed.
// So the version with more events is the newer one. This also works when live events
// arrive in the wrong order (rare), or a REST answer is older than a live event.
function isNewerVersion(candidate: Alarm, existing: Alarm): boolean {
  return candidate.events.length > existing.events.length;
}

const newestFirst = (a: Alarm, b: Alarm) => b.id - a.id; // IDs grow with time

// Adds a new alarm or replaces an older version of it.
// The alarm moves to the right list (open or closed) by itself.
export function upsertAlarm(lists: AlarmLists, alarm: Alarm): AlarmLists {
  const existing = [...lists.open, ...lists.closed].find((entry) => entry.id === alarm.id);
  if (existing && !isNewerVersion(alarm, existing)) return lists; // same or older: ignore

  const open = lists.open.filter((entry) => entry.id !== alarm.id);
  const closed = lists.closed.filter((entry) => entry.id !== alarm.id);
  if (isClosed(alarm)) closed.push(alarm);
  else open.push(alarm);

  return {
    open: open.toSorted(newestFirst),
    closed: closed.toSorted(newestFirst).slice(0, CLOSED_LIMIT),
  };
}

// Combines a new REST answer with the alarms that are already shown:
// per alarm, the version with more events wins.
export function mergeAlarmLists(loaded: AlarmLists, shown: AlarmLists): AlarmLists {
  let result = loaded;
  for (const alarm of [...shown.open, ...shown.closed]) {
    result = upsertAlarm(result, alarm);
  }
  return result;
}

// Machines with an alarm that is not cleared yet (the machine is still too hot)
export function getHotMachineIds(lists: AlarmLists): Set<string> {
  return new Set(
    lists.open.filter((alarm) => alarm.clearedAt === null).map((alarm) => alarm.machineId),
  );
}

// Escalation levels as in the backend (alarm-rules.ts)
const ROLES: Partial<Record<number, string>> = {
  1: 'Maschinenbediener',
  2: 'Schichtleiter',
  3: 'Produktionsleiter',
};

export function getLevelLabel(level: number): string {
  const role = ROLES[level];
  return role ? `Stufe ${level} – ${role}` : `Stufe ${level}`;
}

export function getEventLabel(event: AlarmEvent): string {
  switch (event.eventType) {
    case 'RAISED':
      return 'Ausgelöst';
    case 'ESCALATED':
      return `Eskaliert auf ${getLevelLabel(event.escalationLevel)}`;
    case 'ACKNOWLEDGED':
      return 'Quittiert';
    case 'CLEARED':
      return 'Behoben (wieder unter der Grenze)';
    case 'REACTIVATED':
      return 'Wieder zu heiß (reaktiviert)';
  }
}

// What still has to happen before an open alarm is closed. null = nothing to say.
export function getAlarmHint(alarm: Alarm): string | null {
  const acknowledged = alarm.acknowledgedAt !== null;
  const cleared = alarm.clearedAt !== null;

  if (acknowledged && !cleared) return 'Quittiert – wartet auf Abkühlung.';
  if (!acknowledged && cleared)
    return 'Wieder abgekühlt – bitte quittieren, um den Alarm zu schließen.';
  return null;
}
