import { useState } from 'react';
import { ESCALATION_ROLES } from '@/lib/alarms';
import { formatTemperature, formatUpdatedAt } from '@/lib/format';
import type { Alarm } from '@/lib/types';
import { AlarmHistory } from './alarm-history';

interface ClosedAlarmRowProps {
  alarm: Alarm;
  machineName: string;
  now: Date; // used to decide whether a date is shown
}

// One closed alarm. The button opens a second row with its history, because the history
// needs the full width of the table.
export function ClosedAlarmRow({ alarm, machineName, now }: ClosedAlarmRowProps) {
  const [isOpen, setIsOpen] = useState(false);
  const raisedAt = formatUpdatedAt(alarm.raisedAt, now);
  const role = ESCALATION_ROLES[alarm.escalationLevel - 1];

  return (
    <>
      <tr className={isOpen ? '' : 'border-b border-line'}>
        <td className="py-2.75 pr-3 max-[600px]:pr-1.5">
          {machineName}
          <span className="block text-mute min-[720px]:hidden">{raisedAt}</span>
        </td>
        <td className="py-2.75 pr-3 max-[720px]:hidden">{raisedAt}</td>
        <td className="py-2.75 pr-3 max-[600px]:pr-1.5">{formatTemperature(alarm.triggerValue)}</td>
        <td className="py-2.75 pr-3 max-[600px]:pr-1.5">
          {alarm.escalationLevel}
          {role && <span className="max-[600px]:hidden">, {role}</span>}
        </td>
        <td>
          <button
            type="button"
            aria-expanded={isOpen}
            aria-label={`Verlauf von ${machineName}, ${raisedAt}`}
            onClick={() => setIsOpen(!isOpen)}
            className="h-11 cursor-pointer underline underline-offset-4"
          >
            {isOpen ? 'Schließen' : 'Anzeigen'}
          </button>
        </td>
      </tr>
      {isOpen && (
        <tr className="border-b border-line">
          <td colSpan={5} className="pb-4">
            <AlarmHistory events={alarm.events} now={now} />
          </td>
        </tr>
      )}
    </>
  );
}
