import { getEventLabel } from '@/lib/alarms';
import { formatUpdatedAt } from '@/lib/format';
import type { AlarmEvent } from '@/lib/types';

interface AlarmHistoryProps {
  events: AlarmEvent[];
  now: Date; // used to decide whether a date is shown
}

// Everything that happened to an alarm (table alarm_events), oldest event first
export function AlarmHistory({ events, now }: AlarmHistoryProps) {
  return (
    <ol className="mt-1 grid gap-1 border-l-2 border-line pl-3">
      {events.map((event) => (
        <li key={event.id}>
          <span className="text-mute tabular-nums">{formatUpdatedAt(event.createdAt, now)}</span>{' '}
          {getEventLabel(event)}
        </li>
      ))}
    </ol>
  );
}
