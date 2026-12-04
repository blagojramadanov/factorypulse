import { useState } from 'react';
import { getAlarmHint, getEventLabel, getLevelLabel } from '@/lib/alarms';
import { formatClock, formatTemperature, formatUpdatedAt } from '@/lib/format';
import type { Alarm } from '@/lib/types';
import type { AlarmsState } from './use-live-data';

interface OpenAlarmsProps {
  alarms: AlarmsState;
  machineNames: Map<string, string>; // machine ID → name
  now: Date; // used to decide whether a date is shown
  onAcknowledge: (alarmId: number) => Promise<void>;
}

// Open alarms at the top of the page, because they are the most important information.
export function OpenAlarms({ alarms, machineNames, now, onAcknowledge }: OpenAlarmsProps) {
  const { open } = alarms.lists;

  return (
    <section aria-labelledby="open-alarms-title" className="space-y-2">
      <h2 id="open-alarms-title" className="font-semibold text-slate-900">
        Offene Alarme {open.length > 0 && `(${open.length})`}
      </h2>

      {alarms.failed && (
        <p className="text-sm text-amber-800">
          Die Alarme konnten nicht geladen werden. Nach dem nächsten Verbinden wird es erneut
          versucht.
        </p>
      )}

      {!alarms.loaded && !alarms.failed && open.length === 0 && (
        <p className="text-sm text-slate-600">Alarme werden geladen …</p>
      )}

      {alarms.loaded && open.length === 0 && (
        <p className="text-sm text-slate-600">Keine offenen Alarme.</p>
      )}

      {open.length > 0 && (
        <ul className="space-y-2">
          {open.map((alarm) => (
            <li key={alarm.id}>
              <OpenAlarm
                alarm={alarm}
                machineName={machineNames.get(alarm.machineId)}
                now={now}
                onAcknowledge={onAcknowledge}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

interface OpenAlarmProps {
  alarm: Alarm;
  machineName: string | undefined;
  now: Date;
  onAcknowledge: (alarmId: number) => Promise<void>;
}

function OpenAlarm({ alarm, machineName, now, onAcknowledge }: OpenAlarmProps) {
  // Each alarm remembers its own request, so several alarms can be acknowledged independently.
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const acknowledged = alarm.acknowledgedAt !== null;
  const cleared = alarm.clearedAt !== null;
  const hint = getAlarmHint(alarm);

  async function handleAcknowledge(): Promise<void> {
    setIsSending(true);
    setError(null);
    try {
      await onAcknowledge(alarm.id);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unbekannter Fehler.');
    } finally {
      setIsSending(false);
    }
  }

  return (
    // Red while the machine is still too hot, otherwise amber (only acknowledging is missing)
    <article
      className={`rounded-lg border bg-white p-4 shadow-sm ${
        cleared ? 'border-amber-300' : 'border-red-300'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium text-slate-900">
            {alarm.machineId}
            {machineName && ` – ${machineName}`}
          </p>
          <p className="mt-0.5 text-sm text-slate-700">
            Temperatur zu hoch: {formatTemperature(alarm.triggerValue)} (Grenze{' '}
            {formatTemperature(alarm.threshold)})
          </p>
          <p className="mt-0.5 text-sm text-slate-500">
            Ausgelöst: {formatUpdatedAt(alarm.raisedAt, now)}
          </p>
        </div>

        {/* Status as text and colour, so it does not depend on the colour alone */}
        <div className="flex flex-wrap gap-2 text-sm font-medium">
          <span
            className={`rounded-full px-2.5 py-0.5 whitespace-nowrap ${
              acknowledged ? 'bg-slate-100 text-slate-700' : 'bg-red-100 text-red-800'
            }`}
          >
            {acknowledged ? 'Quittiert' : 'Nicht quittiert'}
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 whitespace-nowrap ${
              cleared ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
            }`}
          >
            {cleared ? 'Behoben' : 'Zu heiß'}
          </span>
        </div>
      </div>

      <p className="mt-2 text-sm text-slate-700">
        {getLevelLabel(alarm.escalationLevel)}
        {!acknowledged && alarm.nextEscalationAt !== null && (
          <> · nächste Stufe um {formatClock(Date.parse(alarm.nextEscalationAt))} Uhr</>
        )}
        {!acknowledged && alarm.nextEscalationAt === null && <> · höchste Stufe erreicht</>}
      </p>

      {hint && <p className="mt-1 text-sm text-slate-600">{hint}</p>}

      <div className="mt-3 flex flex-wrap items-center gap-3">
        {!acknowledged && (
          <button
            type="button"
            onClick={() => void handleAcknowledge()}
            disabled={isSending}
            className="rounded-md bg-red-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-800 disabled:cursor-wait disabled:opacity-60"
          >
            {isSending ? 'Wird quittiert …' : 'Quittieren'}
          </button>
        )}
        <AlarmHistory alarm={alarm} now={now} />
      </div>

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-800">
          {error}
        </p>
      )}
    </article>
  );
}

interface ClosedAlarmsProps {
  alarms: AlarmsState;
  machineNames: Map<string, string>;
  now: Date;
}

// History of closed alarms, below the charts and closed by default.
export function ClosedAlarms({ alarms, machineNames, now }: ClosedAlarmsProps) {
  const { closed } = alarms.lists;
  if (!alarms.loaded) return null;

  return (
    <details className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <summary className="cursor-pointer font-semibold text-slate-900">
        Geschlossene Alarme ({closed.length})
      </summary>

      {closed.length === 0 ? (
        <p className="mt-3 text-sm text-slate-600">Bisher wurde kein Alarm geschlossen.</p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-100">
          {closed.map((alarm) => (
            <li key={alarm.id} className="py-2 text-sm">
              <p className="text-slate-900">
                <span className="font-medium">{alarm.machineId}</span>
                {machineNames.has(alarm.machineId) && ` – ${machineNames.get(alarm.machineId)}`}
                {' · '}
                {formatTemperature(alarm.triggerValue)} (Grenze {formatTemperature(alarm.threshold)}
                )
              </p>
              <p className="text-slate-600">
                Ausgelöst {formatUpdatedAt(alarm.raisedAt, now)} · höchste{' '}
                {getLevelLabel(alarm.escalationLevel)}
              </p>
              <AlarmHistory alarm={alarm} now={now} />
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}

// The audit trail from alarm_events, oldest event first
function AlarmHistory({ alarm, now }: { alarm: Alarm; now: Date }) {
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-slate-600">Verlauf ({alarm.events.length})</summary>
      <ol className="mt-1 space-y-0.5 border-l border-slate-200 pl-3 text-slate-700">
        {alarm.events.map((event) => (
          <li key={event.id}>
            <span className="text-slate-500 tabular-nums">
              {formatUpdatedAt(event.createdAt, now)}
            </span>{' '}
            {getEventLabel(event)}
          </li>
        ))}
      </ol>
    </details>
  );
}
