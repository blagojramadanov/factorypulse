import { useCallback } from 'react';
import { getHistoryEntries } from '@/lib/alarms';
import { getAlarmEvents } from '@/lib/api';
import { formatCount, formatUpdatedAt } from '@/lib/format';
import { useLoaded } from '@/hooks/use-loaded';
import type { Alarm } from '@/lib/types';
import { Disclosure } from '../ui/disclosure';
import { LoadError } from '../ui/load-error';
import { AlarmRepeats } from './alarm-repeats';

interface AlarmHistoryProps {
  alarm: Alarm;
  now: Date; // used to decide whether a date is shown
}

// The important events of an alarm, oldest first. An open alarm can get hot and cool down
// hundreds of times. These repeats are only one line, which opens the single events.
// The events are loaded when this component appears, and again when a new event happens.
export function AlarmHistory({ alarm, now }: AlarmHistoryProps) {
  const load = useCallback(() => getAlarmEvents(alarm.id, 'main', 1), [alarm.id]);
  const { data, failed, retry } = useLoaded(load, alarm.eventCount);

  if (failed && !data) {
    return <LoadError text="Der Verlauf konnte nicht geladen werden." onRetry={retry} />;
  }
  if (!data) return <p className="py-1 text-mute">Verlauf wird geladen …</p>;

  return (
    <div className="mt-1 border-l-2 border-line pl-3">
      <ol className="grid gap-1">
        {getHistoryEntries(data.items, alarm).map((entry) => (
          <li key={entry.key}>
            <span className="text-mute tabular-nums">{formatUpdatedAt(entry.time, now)}</span>{' '}
            {entry.label}
          </li>
        ))}
      </ol>
      {alarm.repeatCount > 0 && (
        <Disclosure label={`${formatCount(alarm.repeatCount)}-mal wieder zu heiß geworden`}>
          <AlarmRepeats alarm={alarm} now={now} />
        </Disclosure>
      )}
    </div>
  );
}
