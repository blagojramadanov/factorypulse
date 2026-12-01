// All rules for temperature alarms. There is no database code in this file.
//
// An alarm has two independent questions:
//   acknowledgedAt: has a person seen the alarm?
//   clearedAt:      has the machine cooled down?
//
//   acknowledged | cleared | meaning
//   -------------|---------|-------------------------------------------
//   no           | no      | open: too hot, nobody has confirmed it
//   yes          | no      | open: seen, but the machine is still too hot
//   no           | yes     | open: cooled down, but nobody has confirmed it
//   yes          | yes     | closed: never changes again
//
// Only alarms that are not acknowledged can escalate.

export type AlarmEventType = 'RAISED' | 'ESCALATED' | 'ACKNOWLEDGED' | 'CLEARED' | 'REACTIVATED';

// The part of an alarm that the rules can change
export interface AlarmState {
  escalationLevel: number; // 1 = operator, 2 = shift lead, 3 = production manager
  nextEscalationAt: Date | null; // null = no more escalation
  acknowledgedAt: Date | null; // null = not acknowledged yet
  clearedAt: Date | null; // null = not cooled down yet
}

// Hysteresis: an alarm starts above the limit, but only clears 5 °C below it.
// The sensor noise is only ±0.3 °C, so noise alone cannot switch an alarm on and off.
// Normal temperatures are even lower, so every machine can reach this value.
export const CLEAR_DISTANCE = 5; // °C

export const ESCALATION_DELAY_MS = 2 * 60_000; // 2 minutes
export const MAX_ESCALATION_LEVEL = 3;

// Decides if a new temperature changes anything.
// isHot = the machine already has an alarm that is not cleared.
// Example with a limit of 80 °C:
//   above 80 °C    → start an alarm, unless the machine is already hot
//   75 °C or less  → clear the alarm, if the machine is hot
//   in between     → change nothing
export function checkTemperature(
  temperature: number,
  limit: number,
  isHot: boolean,
): 'START' | 'CLEAR' | null {
  if (!isHot && temperature > limit) return 'START';
  if (isHot && temperature <= limit - CLEAR_DISTANCE) return 'CLEAR';
  return null;
}

// Start values of a new alarm (event: RAISED)
export function createAlarmState(now: Date): AlarmState {
  return {
    escalationLevel: 1,
    nextEscalationAt: getNextEscalation(now),
    acknowledgedAt: null,
    clearedAt: null,
  };
}

// Each rule below changes the alarm and returns the event for the history.
// If nothing needs to change, it returns null. Calling a rule again is
// therefore safe (idempotent) and does not create a second event.

// Too hot again: an open alarm that had already cleared becomes active again.
// It keeps its level and escalation time, because nobody has confirmed it yet.
// An alarm that is both acknowledged and cleared is closed, so it stays closed.
export function reactivate(alarm: AlarmState): AlarmEventType | null {
  if (alarm.clearedAt === null || alarm.acknowledgedAt !== null) return null;

  alarm.clearedAt = null;
  return 'REACTIVATED';
}

// Cooled down: this does not stop the escalation, because nobody may have noticed.
export function clear(alarm: AlarmState, now: Date): AlarmEventType | null {
  if (alarm.clearedAt !== null) return null;

  alarm.clearedAt = now;
  return 'CLEARED';
}

// A person has seen the alarm: this stops the escalation, but does not
// clear the alarm, because the machine may still be too hot.
export function acknowledge(alarm: AlarmState, now: Date): AlarmEventType | null {
  if (alarm.acknowledgedAt !== null) return null;

  alarm.acknowledgedAt = now;
  alarm.nextEscalationAt = null;
  return 'ACKNOWLEDGED';
}

// Nobody has reacted in time: go up exactly one level.
// The next delay starts now. So after a long outage, the alarm does not jump
// straight to level 3, and every level gets 2 minutes to react.
export function escalate(alarm: AlarmState, now: Date): AlarmEventType | null {
  const isDue = alarm.nextEscalationAt !== null && alarm.nextEscalationAt <= now;
  const canEscalate = alarm.acknowledgedAt === null && alarm.escalationLevel < MAX_ESCALATION_LEVEL;
  if (!isDue || !canEscalate) return null;

  alarm.escalationLevel++;
  alarm.nextEscalationAt =
    alarm.escalationLevel < MAX_ESCALATION_LEVEL ? getNextEscalation(now) : null;
  return 'ESCALATED';
}

function getNextEscalation(now: Date): Date {
  return new Date(now.getTime() + ESCALATION_DELAY_MS);
}
