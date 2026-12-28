import type { EntityManager } from 'typeorm';
import { AlarmEvent } from './alarm-event.entity.js';
import type { Alarm } from './alarm.entity.js';

// What the dashboard gets: the alarm and how many events it has, but not the events.
export interface AlarmWithCounts extends Alarm {
  eventCount: number; // grows with every change, so the dashboard knows which version is newer
  repeatCount: number; // how often the machine became too hot again
}

// PostgreSQL returns COUNT as "bigint", and the driver passes it on as text.
interface CountRow {
  alarmId: number;
  eventCount: string;
  repeatCount: string;
}

// Counts the events of all given alarms with one query.
export async function addEventCounts(
  manager: EntityManager,
  alarms: Alarm[],
): Promise<AlarmWithCounts[]> {
  if (alarms.length === 0) return [];

  const rows = await manager
    .createQueryBuilder(AlarmEvent, 'event')
    .select('event.alarmId', 'alarmId')
    .addSelect('COUNT(*)', 'eventCount')
    .addSelect(`COUNT(*) FILTER (WHERE event.eventType = 'REACTIVATED')`, 'repeatCount')
    .where('event.alarmId IN (:...alarmIds)', { alarmIds: alarms.map((alarm) => alarm.id) })
    .groupBy('event.alarmId')
    .getRawMany<CountRow>();
  const rowByAlarm = new Map(rows.map((row) => [row.alarmId, row]));

  return alarms.map((alarm) => {
    const row = rowByAlarm.get(alarm.id);
    return Object.assign(alarm, {
      eventCount: Number(row?.eventCount ?? 0),
      repeatCount: Number(row?.repeatCount ?? 0),
    });
  });
}
