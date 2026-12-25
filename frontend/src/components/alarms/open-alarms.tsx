import type { AlarmsState } from '../use-live-data';
import { OpenAlarmCard } from './open-alarm-card';

interface OpenAlarmsProps {
  alarms: AlarmsState;
  machineNames: Map<string, string>; // machine ID → name
  now: Date;
  onAcknowledge: (alarmId: number) => Promise<void>;
}

// All open alarms, or a text while there are none to show
export function OpenAlarms({ alarms, machineNames, now, onAcknowledge }: OpenAlarmsProps) {
  const { open } = alarms.lists;

  return (
    <section aria-labelledby="open-alarms-title">
      <h2 id="open-alarms-title" className="font-heading text-[32px] leading-[1.1] font-semibold">
        Offene Alarme
      </h2>

      {alarms.failed && (
        <p className="mt-3 text-warn">
          Die Alarme konnten nicht geladen werden. In wenigen Sekunden wird es erneut versucht.
        </p>
      )}
      {!alarms.loaded && !alarms.failed && open.length === 0 && (
        <p className="mt-3 text-mute">Alarme werden geladen …</p>
      )}

      {/* aria-live: screen readers read new and changed alarms aloud. */}
      <div aria-live="polite">
        {alarms.loaded && open.length === 0 && (
          <p className="mt-3 text-mute">Keine offenen Alarme.</p>
        )}
        {open.length > 0 && (
          <ul className="mt-4.5 grid gap-3.5">
            {open.map((alarm) => (
              <li key={alarm.id}>
                <OpenAlarmCard
                  alarm={alarm}
                  machineName={machineNames.get(alarm.machineId) ?? alarm.machineId}
                  now={now}
                  onAcknowledge={onAcknowledge}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
