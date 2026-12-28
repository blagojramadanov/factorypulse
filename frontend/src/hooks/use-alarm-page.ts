import { useCallback, useEffect } from 'react';
import { getAlarmPage } from '@/lib/api';
import { ALARMS_PER_PAGE, toApiParams } from '@/lib/alarm-filters';
import type { AlarmView } from '@/lib/alarm-filters';
import { getPageCount } from '@/lib/pagination';
import type { Alarm, Page } from '@/lib/types';
import { useLoaded } from './use-loaded';
import type { Loaded } from './use-loaded';

// Loads one page of the alarm list.
// changeCount goes up with every live change of an alarm. Then the same page is loaded again
// with the same filters, so a live event never moves the user to another page.
export function useAlarmPage(
  view: AlarmView,
  changeCount: number,
  setPage: (page: number) => void,
): Loaded<Page<Alarm>> {
  // As text, because useCallback compares values: an object would be new every time.
  const query = toApiParams(view).toString();
  const load = useCallback(() => getAlarmPage(query), [query]);
  const loaded = useLoaded(load, changeCount);

  // The page can be too high, for example in an old link. Then go to the last page.
  const { data, failed, isLoading } = loaded;
  const lastPage = data && getPageCount(data.total, ALARMS_PER_PAGE);
  const isTooHigh = !isLoading && !failed && lastPage !== null && view.page > lastPage;
  useEffect(() => {
    if (isTooHigh && lastPage !== null) setPage(lastPage);
  });

  return loaded;
}
