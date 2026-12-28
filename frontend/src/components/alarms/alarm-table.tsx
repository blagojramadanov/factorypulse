import type { Alarm } from '@/lib/types';
import { AlarmRow } from './alarm-row';

interface AlarmTableProps {
  alarms: Alarm[];
  machineNames: Map<string, string>; // machine ID → name
  now: Date;
}

// Table with one page of alarms, newest first.
// Six columns need about 720 px. Below that, time and status stand under the machine name.
export function AlarmTable({ alarms, machineNames, now }: AlarmTableProps) {
  return (
    <table className="mt-1 w-full text-left tabular-nums max-[600px]:text-[13px]">
      <thead className="text-[15px] text-mute max-[600px]:text-[13px]">
        <tr className="border-b border-line">
          <th className="py-2.75 pr-3 font-medium max-[600px]:pr-1.5">
            Maschine<span className="min-[720px]:hidden">, ausgelöst, Status</span>
          </th>
          <th className="py-2.75 pr-3 font-medium max-[719px]:hidden">Ausgelöst</th>
          <th className="py-2.75 pr-3 font-medium max-[719px]:hidden">Status</th>
          <th className="py-2.75 pr-3 font-medium max-[600px]:pr-1.5">
            <span className="max-[600px]:hidden">Auslösewert</span>
            <span className="min-[601px]:hidden">Wert</span>
          </th>
          <th className="py-2.75 pr-3 font-medium max-[600px]:pr-1.5">
            <span className="max-[600px]:hidden">Höchste </span>Stufe
          </th>
          <th className="py-2.75 font-medium">Verlauf</th>
        </tr>
      </thead>
      <tbody>
        {alarms.map((alarm) => (
          <AlarmRow
            key={alarm.id}
            alarm={alarm}
            machineName={machineNames.get(alarm.machineId) ?? alarm.machineId}
            now={now}
          />
        ))}
      </tbody>
    </table>
  );
}
