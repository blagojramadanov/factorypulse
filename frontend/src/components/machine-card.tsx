import {
  formatDuration,
  formatPercent,
  formatSpeed,
  formatTemperature,
  formatUpdatedAt,
  getStatusKey,
  STATUS_LABELS,
} from '@/lib/format';
import type { StatusKey } from '@/lib/format';
import type { MachineOee, MachineWithState } from '@/lib/types';

// OEE of one card. "ready" with value undefined = the machine is missing in the answer.
export type CardOee =
  { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; value: MachineOee | undefined };

// Tailwind only includes classes that appear in full somewhere in the code,
// so each colour is written out here instead of being put together.
const STATUS_STYLES: Record<StatusKey, string> = {
  running: 'bg-green-100 text-green-800',
  idle: 'bg-amber-100 text-amber-800',
  error: 'bg-red-100 text-red-800',
  none: 'bg-slate-100 text-slate-600',
};

interface MachineCardProps {
  machine: MachineWithState;
  now: Date; // used to decide whether the date of the last update is shown
  oee: CardOee;
  periodLabel: string; // for example "8 h"
  isHot: boolean; // has an alarm that is not cleared yet
}

export function MachineCard({ machine, now, oee, periodLabel, isHot }: MachineCardProps) {
  const { live } = machine;
  const status = getStatusKey(live);

  return (
    // h-full + flex-col: every card fills the height of its grid row,
    // and mt-auto pushes the last line to the bottom of the card.
    // A red border shows at a glance which machine has the alarm.
    <article
      className={`flex h-full flex-col rounded-lg border bg-white p-4 shadow-sm ${
        isHot ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'
      }`}
    >
      {/* The ID and badge share the first line, and the name gets the full width below.
          With five columns, a name next to the badge would break in the middle of a word. */}
      <header>
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-slate-500">{machine.id}</p>
          {/* shrink-0 + whitespace-nowrap: the badge keeps its full width and one line. */}
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-sm font-medium whitespace-nowrap ${STATUS_STYLES[status]}`}
          >
            {STATUS_LABELS[status]}
          </span>
        </div>
        {/* Only for names that are wider than the whole card: break instead of overflowing. */}
        <h2 className="mt-1 font-semibold break-words text-slate-900">{machine.name}</h2>
        {/* Text as well as the border colour */}
        {isHot && <p className="mt-1 text-sm font-medium text-red-700">Alarm aktiv</p>}
      </header>

      <dl className="mt-4 space-y-2 text-sm">
        <div className="flex justify-between">
          <dt className="text-slate-500">Temperatur</dt>
          <dd className="font-medium text-slate-900">
            {live ? formatTemperature(live.temperature) : '–'}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-slate-500">Grenze</dt>
          <dd className="text-slate-700">{formatTemperature(machine.maxTemperature)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-slate-500">Geschwindigkeit</dt>
          <dd className="font-medium text-slate-900">{live ? formatSpeed(live.speed) : '–'}</dd>
        </div>
      </dl>

      <OeeSection oee={oee} periodLabel={periodLabel} />

      <p className="mt-auto pt-4 text-xs text-slate-500">
        {live
          ? `Aktualisiert: ${formatUpdatedAt(live.updatedAt, now)}`
          : 'Seit dem Start des Backends wurden noch keine Daten empfangen.'}
      </p>
    </article>
  );
}

// OEE part of the card, below a line
function OeeSection({ oee, periodLabel }: { oee: CardOee; periodLabel: string }) {
  // The numbers, if there are any. oee = null means: no data in this period.
  const data = oee.kind === 'ready' && oee.value?.oee != null ? oee.value : null;

  // Text instead of numbers
  let note = 'Keine Daten im Zeitraum';
  if (oee.kind === 'loading') note = 'lädt …';
  if (oee.kind === 'error') note = 'nicht verfügbar';

  return (
    <section className="mt-4 border-t border-slate-200 pt-3 text-sm">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-slate-500">OEE ({periodLabel})</h3>
        {data ? (
          <p className="text-lg font-semibold text-slate-900">{formatPercent(data.oee)}</p>
        ) : (
          <p className="text-right text-slate-500">{note}</p>
        )}
      </div>

      {data && (
        <dl className="mt-2 space-y-1">
          <div className="flex justify-between">
            <dt className="text-slate-500">Verfügbarkeit</dt>
            <dd className="text-slate-700">{formatPercent(data.availability)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-500">Leistung</dt>
            <dd className="text-slate-700">{formatPercent(data.performance)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-500">Qualität</dt>
            <dd className="text-slate-700">{formatPercent(data.quality)}</dd>
          </div>
          <div className="flex justify-between">
            {/* Shows when "1 h" is really based on only a few minutes of data */}
            <dt className="text-slate-500">Datenbasis</dt>
            <dd className="text-slate-700">{formatDuration(data.recordedSeconds)}</dd>
          </div>
        </dl>
      )}
    </section>
  );
}
