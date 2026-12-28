import { formatClock } from './format';
import type { Alarm, AlarmEvent } from './types';

// Rules for alarms. No React and no network here, so Vitest can test them easily.
// They never change the given lists; they always return new ones.

// The open alarms on the page. closedIds = alarms that were closed while the page is open.
// A closed alarm never opens again, so an older event about it can be ignored.
export interface LiveAlarms {
  open: Alarm[]; // newest first
  closedIds: ReadonlySet<number>;
}

export const EMPTY_ALARMS: LiveAlarms = { open: [], closedIds: new Set() };

// Closed = acknowledged (a person has seen it) AND cleared (the machine is cool again).
function isClosed(alarm: Alarm): boolean {
  return alarm.acknowledgedAt !== null && alarm.clearedAt !== null;
}

// Applies one live change. Every change adds exactly one event, so the version with more
// events is the newer one. This also works when live events arrive in the wrong order (rare).
// Returns the same object if nothing has changed.
export function applyAlarm(alarms: LiveAlarms, alarm: Alarm): LiveAlarms {
  if (alarms.closedIds.has(alarm.id)) return alarms;

  const existing = alarms.open.find((entry) => entry.id === alarm.id);
  if (existing && alarm.eventCount <= existing.eventCount) return alarms; // same or older

  const others = alarms.open.filter((entry) => entry.id !== alarm.id);
  if (isClosed(alarm)) {
    return { open: others, closedIds: new Set([...alarms.closedIds, alarm.id]) };
  }
  // IDs grow with time, so the highest ID is the newest alarm.
  return { ...alarms, open: [...others, alarm].toSorted((a, b) => b.id - a.id) };
}

// Takes a new REST answer. It is the truth: alarms that are missing there have been closed
// while we were not connected. Only changes that arrived live after the request was sent
// can be newer, so they are applied again.
export function applyRestAnswer(
  alarms: LiveAlarms,
  loaded: Alarm[],
  changesSinceRequest: Alarm[],
): LiveAlarms {
  const base: LiveAlarms = {
    ...alarms,
    open: loaded.filter((alarm) => !alarms.closedIds.has(alarm.id)),
  };
  return changesSinceRequest.reduce(applyAlarm, base);
}

// Machines with an alarm that is not cleared yet (the machine is still too hot)
export function getHotMachineIds(openAlarms: Alarm[]): Set<string> {
  return new Set(
    openAlarms.filter((alarm) => alarm.clearedAt === null).map((alarm) => alarm.machineId),
  );
}

export function getStatusLabel(alarm: Alarm): string {
  if (isClosed(alarm)) return 'Geschlossen';
  if (alarm.acknowledgedAt !== null) return 'Quittiert, noch zu heiß';
  return alarm.clearedAt === null ? 'Nicht quittiert, zu heiß' : 'Nicht quittiert, abgekühlt';
}

export interface HistoryEntry {
  key: string;
  time: string; // ISO format
  label: string;
}

// The lines of the history, oldest first. The main events do not say when the machine cooled
// down, because this can happen hundreds of times. The alarm itself knows the last time.
export function getHistoryEntries(mainEvents: AlarmEvent[], alarm: Alarm): HistoryEntry[] {
  const entries = mainEvents.map((event) => ({
    key: String(event.id),
    time: event.createdAt,
    label: getEventLabel(event),
  }));
  if (alarm.clearedAt !== null) {
    entries.push({
      key: 'cleared',
      time: alarm.clearedAt,
      label: alarm.repeatCount > 0 ? 'Zuletzt behoben (wieder unter der Grenze)' : CLEARED_LABEL,
    });
  }
  return entries.toSorted((a, b) => Date.parse(a.time) - Date.parse(b.time));
}

const CLEARED_LABEL = 'Behoben (wieder unter der Grenze)';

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
      return CLEARED_LABEL;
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

// Time between two levels, as in the backend (ESCALATION_DELAY_MS in alarm-rules.ts)
const ESCALATION_DELAY_MS = 2 * 60_000;

// How much of the time until the next level is over: 0 = just started, 1 = over.
export function getEscalationProgress(alarm: Alarm, now: Date): number {
  if (alarm.nextEscalationAt === null) return 0;
  const remaining = Date.parse(alarm.nextEscalationAt) - now.getTime();
  // Limited, because the clock of the browser can differ from the clock of the server
  return Math.min(1, Math.max(0, 1 - remaining / ESCALATION_DELAY_MS));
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
