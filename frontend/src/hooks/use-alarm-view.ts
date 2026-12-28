import { useSearchParams } from 'next/navigation';
import { changeFilters, DEFAULT_FILTERS, parseAlarmView, toUrlParams } from '@/lib/alarm-filters';
import type { AlarmFilters, AlarmView } from '@/lib/alarm-filters';

// Filters and page of the alarm list. The address of the page is the only place where they
// are stored, so there is no second state that could be different.
export function useAlarmView() {
  const view = parseAlarmView(new URLSearchParams(useSearchParams()));

  // Read again at the moment of the change: the search field waits a little before it reports
  // a text, and another filter may have changed in the meantime.
  function getCurrentView(): AlarmView {
    return parseAlarmView(new URLSearchParams(window.location.search));
  }

  // replaceState changes the address without loading the page. Next.js notices it and
  // useSearchParams returns the new values.
  function save(next: AlarmView): void {
    const query = toUrlParams(next).toString();
    window.history.replaceState(null, '', query ? `?${query}` : window.location.pathname);
  }

  return {
    ...view,
    setFilters: (changes: Partial<AlarmFilters>) => save(changeFilters(getCurrentView(), changes)),
    setPage: (page: number) => save({ ...getCurrentView(), page }),
    reset: () => save({ filters: DEFAULT_FILTERS, page: 1 }),
  };
}
