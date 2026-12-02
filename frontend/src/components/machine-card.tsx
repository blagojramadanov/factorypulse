import {
  formatSpeed,
  formatTemperature,
  formatUpdatedAt,
  getStatusKey,
  STATUS_LABELS,
} from '@/lib/format';
import type { StatusKey } from '@/lib/format';
import type { MachineWithState } from '@/lib/types';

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
}

export function MachineCard({ machine, now }: MachineCardProps) {
  const { live } = machine;
  const status = getStatusKey(live);

  return (
    // h-full + flex-col: every card fills the height of its grid row,
    // and mt-auto pushes the last line to the bottom of the card.
    <article className="flex h-full flex-col rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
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

      <p className="mt-auto pt-4 text-xs text-slate-500">
        {live
          ? `Aktualisiert: ${formatUpdatedAt(live.updatedAt, now)}`
          : 'Seit dem Start des Backends wurden noch keine Daten empfangen.'}
      </p>
    </article>
  );
}
