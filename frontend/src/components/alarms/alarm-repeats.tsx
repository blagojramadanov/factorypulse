import { useCallback, useState } from 'react';
import { getEventLabel } from '@/lib/alarms';
import { getAlarmEvents } from '@/lib/api';
import { formatUpdatedAt } from '@/lib/format';
import { useLoaded } from '@/hooks/use-loaded';
import type { Alarm } from '@/lib/types';
import { LoadError } from '../ui/load-error';
import { Pagination } from '../ui/pagination';

interface AlarmRepeatsProps {
  alarm: Alarm;
  now: Date;
}

// Every single time the machine cooled down or got too hot again, newest first, page by page
export function AlarmRepeats({ alarm, now }: AlarmRepeatsProps) {
  const [page, setPage] = useState(1);
  const load = useCallback(() => getAlarmEvents(alarm.id, 'repeats', page), [alarm.id, page]);
  const { data, failed, isLoading, retry } = useLoaded(load, alarm.eventCount);

  return (
    <div aria-busy={isLoading}>
      {failed && <LoadError text="Die Einträge konnten nicht geladen werden." onRetry={retry} />}
      {!data && !failed && <p className="py-1 text-mute">Einträge werden geladen …</p>}
      {data && (
        <>
          <ol className={`grid gap-1 ${isLoading ? 'opacity-60' : ''}`}>
            {data.items.map((event) => (
              <li key={event.id}>
                <span className="text-mute tabular-nums">
                  {formatUpdatedAt(event.createdAt, now)}
                </span>{' '}
                {getEventLabel(event)}
              </li>
            ))}
          </ol>
          <Pagination
            label="Seiten der Einträge"
            page={page}
            pageSize={data.pageSize}
            total={data.total}
            onChange={setPage}
          />
        </>
      )}
    </div>
  );
}
