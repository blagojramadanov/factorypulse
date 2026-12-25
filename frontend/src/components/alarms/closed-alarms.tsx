import { useState } from 'react';
import type { AlarmsState } from '../use-live-data';
import { ClosedAlarmRow } from './closed-alarm-row';

// The backend sends up to 50 closed alarms. The newest ones are enough at first.
const SHOWN_AT_FIRST = 8;

interface ClosedAlarmsProps {
  alarms: AlarmsState;
  machineNames: Map<string, string>; // machine ID → name
  now: Date;
}

// Table of the closed alarms, newest first
export function ClosedAlarms({ alarms, machineNames, now }: ClosedAlarmsProps) {
  const [showAll, setShowAll] = useState(false);
  const { closed } = alarms.lists;
  if (!alarms.loaded) return null;

  const shown = showAll ? closed : closed.slice(0, SHOWN_AT_FIRST);

  return (
    <section aria-labelledby="closed-alarms-title">
      <h2 id="closed-alarms-title" className="font-heading text-[32px] leading-[1.1] font-semibold">
        Geschlossene Alarme
      </h2>

      {closed.length === 0 ? (
        <p className="mt-3 text-mute">Bisher wurde kein Alarm geschlossen.</p>
      ) : (
        // On a phone, the columns have fixed widths that fit the longest machine name and a date.
        <table className="mt-3.5 w-full text-left tabular-nums max-[600px]:table-fixed max-[600px]:text-[13px]">
          <thead className="text-[15px] text-mute max-[600px]:text-[13px]">
            <tr className="border-b border-line">
              <th className="py-2.75 pr-3 font-medium max-[600px]:w-[38.5%] max-[600px]:pr-1.5">
                Maschine
              </th>
              <th className="py-2.75 pr-3 font-medium max-[600px]:w-[21%] max-[600px]:pr-1.5">
                Ausgelöst
              </th>
              <th className="py-2.75 pr-3 font-medium max-[600px]:pr-1.5">
                <span className="max-[600px]:hidden">Auslösewert</span>
                <span className="min-[601px]:hidden">Wert</span>
              </th>
              <th className="py-2.75 pr-3 font-medium max-[600px]:w-[10%] max-[600px]:pr-1.5">
                <span className="max-[600px]:hidden">Höchste </span>Stufe
              </th>
              <th className="py-2.75 font-medium max-[600px]:w-[16.5%]">Verlauf</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((alarm) => (
              <ClosedAlarmRow
                key={alarm.id}
                alarm={alarm}
                machineName={machineNames.get(alarm.machineId) ?? alarm.machineId}
                now={now}
              />
            ))}
          </tbody>
        </table>
      )}

      {closed.length > SHOWN_AT_FIRST && (
        <button
          type="button"
          aria-expanded={showAll}
          onClick={() => setShowAll(!showAll)}
          className="mt-4 h-11 cursor-pointer rounded-lg border border-line px-4 hover:bg-soft"
        >
          {showAll ? 'Weniger anzeigen' : `Alle ${closed.length} anzeigen`}
        </button>
      )}
    </section>
  );
}
