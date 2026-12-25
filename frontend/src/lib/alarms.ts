import { formatClock } from './format';
import type { Alarm, AlarmEvent, AlarmLists } from './types';

// Rules for the alarm list. No React and no network here, so Vitest can test them easily.
// They never change the given lists; they always return new ones.

// The backend sends at most 50 closed alarms (GET /api/alarms), so we keep the same number.
export const CLOSED_LIMIT = 50;

export const EMPTY_ALARMS: AlarmLists = { open: [], closed: [] };

// Closed = acknowledged (a person has seen it) AND cleared (the machine is cool again).
function isClosed(alarm: Alarm): boolean {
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

// Who is responsible at which escalation level, as in the backend (alarm-rules.ts).
// Level 1 is the first entry.
export const ESCALATION_ROLES = ['Maschinenbediener', 'Schichtleiter', 'Produktionsleiter'];

export function getLevelLabel(level: number): string {
  const role = ESCALATION_ROLES[level - 1];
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

// The current level and what comes next. After acknowledging, nothing comes next.
export function getEscalationLabel(alarm: Alarm, timeZone?: string): string {
  const label = getLevelLabel(alarm.escalationLevel);
  if (alarm.acknowledgedAt !== null) return label;
  if (alarm.nextEscalationAt === null) return `${label} · höchste Stufe erreicht`;
  const time = formatClock(Date.parse(alarm.nextEscalationAt), timeZone);
  return `${label} · nächste Stufe um ${time} Uhr`;
}

// How much of the time until the next level is over: 0 = just started, 1 = over.
// The time starts when the alarm reached its current level.
export function getEscalationProgress(alarm: Alarm, now: Date): number {
  if (alarm.nextEscalationAt === null) return 0;
  const levelEvent = alarm.events.findLast(
    (event) => event.eventType === 'RAISED' || event.eventType === 'ESCALATED',
  );
  const start = Date.parse(levelEvent?.createdAt ?? alarm.raisedAt);
  const end = Date.parse(alarm.nextEscalationAt);
  if (end <= start) return 1;
  // Limited, because the clock of the browser can differ from the clock of the server
  return Math.min(1, Math.max(0, (now.getTime() - start) / (end - start)));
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
