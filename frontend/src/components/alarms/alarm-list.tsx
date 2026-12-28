import { ALARMS_PER_PAGE, hasFilters } from '@/lib/alarm-filters';
import { formatCount } from '@/lib/format';
import { useAlarmPage } from '@/hooks/use-alarm-page';
import { useAlarmView } from '@/hooks/use-alarm-view';
import { LoadError } from '../ui/load-error';
import { Pagination } from '../ui/pagination';
import { AlarmFilterBar } from './alarm-filter-bar';
import { AlarmTable } from './alarm-table';

interface AlarmListProps {
  changeCount: number; // goes up with every live change, see useAlarmPage
  machineNames: Map<string, string>; // machine ID → name
  now: Date;
}

// All alarms with filters and pages. The backend filters, so the browser never loads
// more than one page.
export function AlarmList({ changeCount, machineNames, now }: AlarmListProps) {
  const { filters, page, setFilters, setPage, reset } = useAlarmView();
  const { data, failed, isLoading, retry } = useAlarmPage({ filters, page }, changeCount, setPage);

  return (
    <section aria-labelledby="alarm-list-title" aria-busy={isLoading}>
      <h2 id="alarm-list-title" className="font-heading text-[32px] leading-[1.1] font-semibold">
        Alarmliste
      </h2>
      <AlarmFilterBar
        filters={filters}
        machineNames={machineNames}
        onChange={setFilters}
        onReset={reset}
      />

      {failed && <LoadError text="Die Alarme konnten nicht geladen werden." onRetry={retry} />}
      {!data && !failed && <p className="mt-3 text-mute">Alarme werden geladen …</p>}

      {data && (
        // While another page is loading, the old rows stay visible, but paler.
        <div className={isLoading ? 'opacity-60' : ''}>
          {/* role="status": screen readers say how many alarms a filter has found. */}
          <p role="status" className="mt-4 text-[15px] text-mute">
            {getResultText(data.total, hasFilters(filters))}
          </p>
          {data.items.length > 0 && (
            <AlarmTable alarms={data.items} machineNames={machineNames} now={now} />
          )}
          <Pagination
            label="Seiten der Alarmliste"
            page={page}
            pageSize={ALARMS_PER_PAGE}
            total={data.total}
            onChange={setPage}
          />
        </div>
      )}
    </section>
  );
}

function getResultText(total: number, isFiltered: boolean): string {
  if (total === 1) return '1 Alarm';
  if (total > 1) return `${formatCount(total)} Alarme`;
  return isFiltered
    ? 'Kein Alarm passt zu diesen Filtern. Filter ändern oder zurücksetzen.'
    : 'Bisher wurde kein Alarm geschlossen.';
}
