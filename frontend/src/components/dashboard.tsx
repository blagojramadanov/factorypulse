'use client'; // runs in the browser, because it loads data and has state

import { useState } from 'react';
import { getHotMachineIds } from '@/lib/alarms';
import { ClosedAlarms, OpenAlarms } from './alarm-list';
import { ConnectionStatus } from './connection-status';
import { MachineCard } from './machine-card';
import type { CardOee } from './machine-card';
import { MachineCharts } from './machine-charts';
import { DEFAULT_PERIOD, getPeriodLabel, PeriodSelect } from './period-select';
import type { PeriodMinutes } from './period-select';
import { useLiveData } from './use-live-data';
import { useOee } from './use-oee';
import type { OeeResult } from './use-oee';

// OEE of one machine for its card
function getCardOee(oee: OeeResult, machineId: string): CardOee {
  if (oee.byMachine) return { kind: 'ready', value: oee.byMachine.get(machineId) };
  return oee.failed ? { kind: 'error' } : { kind: 'loading' };
}

// Arranges the sections. The data logic is in the hooks:
// useLiveData (REST + Socket.IO: machines, alarms, connection) and useOee.
export function Dashboard() {
  const { state, connection, alarms, retry, acknowledge } = useLiveData();
  const [period, setPeriod] = useState<PeriodMinutes>(DEFAULT_PERIOD);

  // Loaded separately from the machines: if the OEE fails, the live data still works.
  const oee = useOee(period);

  if (state.kind === 'error') {
    return (
      <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
        <p className="font-medium">Die Daten konnten nicht geladen werden.</p>
        <p className="mt-1 text-sm">{state.message}</p>
        <button
          type="button"
          onClick={retry}
          className="mt-3 rounded-md bg-red-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-800"
        >
          Erneut versuchen
        </button>
      </div>
    );
  }

  if (state.kind === 'starting') {
    return (
      // role="status": screen readers read the message aloud; no alarm tone, it is not an error.
      <div
        role="status"
        className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-900"
      >
        <p className="font-medium">Backend startet …</p>
        <p className="mt-1 text-sm">
          Das Backend antwortet noch nicht. In der Live-Version läuft es auf einem kostenlosen
          Server, der nach 15 Minuten ohne Besucher schläft. Das Aufwachen dauert etwa eine Minute.
          Die Daten erscheinen danach von selbst.
        </p>
      </div>
    );
  }

  const header = (
    // flex-wrap: on narrow screens the period buttons move below the status
    <div className="flex flex-wrap items-center justify-between gap-3">
      <ConnectionStatus state={connection} />
      <PeriodSelect value={period} onChange={setPeriod} />
    </div>
  );

  if (state.kind === 'loading') {
    return (
      <div className="space-y-4">
        {header}
        <p className="text-slate-600">Daten werden geladen …</p>
      </div>
    );
  }

  if (state.machines.length === 0) {
    return (
      <div className="space-y-4">
        {header}
        <p className="text-slate-600">
          Es sind keine Maschinen angelegt. Bitte <code>backend/database/seed.sql</code> ausführen
          und das Backend neu starten.
        </p>
      </div>
    );
  }

  const machineNames = new Map(state.machines.map((machine) => [machine.id, machine.name]));
  const hotMachineIds = getHotMachineIds(alarms.lists);
  const periodLabel = getPeriodLabel(period);

  return (
    <div className="space-y-6">
      {header}

      <OpenAlarms
        alarms={alarms}
        machineNames={machineNames}
        now={state.receivedAt}
        onAcknowledge={acknowledge}
      />

      {oee.failed && (
        <p className="text-sm text-amber-800">
          OEE konnte nicht geladen werden. Nächster Versuch in 10 Sekunden.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {state.machines.map((machine) => (
          <MachineCard
            key={machine.id}
            machine={machine}
            now={state.receivedAt}
            oee={getCardOee(oee, machine.id)}
            periodLabel={periodLabel}
            isHot={hotMachineIds.has(machine.id)}
          />
        ))}
      </div>

      <MachineCharts machines={state.machines} minutes={period} periodLabel={periodLabel} />

      <ClosedAlarms alarms={alarms} machineNames={machineNames} now={state.receivedAt} />
    </div>
  );
}
