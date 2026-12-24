'use client'; // runs in the browser, because it loads data and has state

import { useState } from 'react';
import { useIsCurrent } from '@/hooks/use-is-current';
import { getHotMachineIds } from '@/lib/alarms';
import { getHeadline, getNewestUpdate, getTotalSpeed, WAITING_MACHINES } from '@/lib/hall';
import { getShownConnection } from '@/lib/load-state';
import type { LoadState } from '@/lib/load-state';
import { ClosedAlarms, OpenAlarms } from './alarm-list';
import { DashboardHeader } from './dashboard/dashboard-header';
import { LoadMessage } from './dashboard/load-message';
import { ProductionSummary } from './dashboard/production-summary';
import { FactoryHall } from './hall/factory-hall';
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

// The page always has a headline, even before there are machines to talk about.
function getPageHeadline(state: LoadState, isCurrent: boolean): string {
  switch (state.kind) {
    case 'loading':
      return 'Daten werden geladen …';
    case 'starting':
      return 'Backend startet …';
    case 'error':
      return 'Die Daten konnten nicht geladen werden';
    case 'ready':
      if (state.machines.length === 0) return 'Es sind keine Maschinen angelegt';
      return getHeadline(state.machines, isCurrent);
  }
}

// Arranges the sections. The data logic is in the hooks:
// useLiveData (REST + Socket.IO: machines, alarms, connection) and useOee.
export function Dashboard() {
  const { state, connection, alarms, retry, acknowledge } = useLiveData();
  const [period, setPeriod] = useState<PeriodMinutes>(DEFAULT_PERIOD);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Loaded separately from the machines: if the OEE fails, the live data still works.
  const oee = useOee(period);

  const isReady = state.kind === 'ready';
  const machines = isReady ? state.machines : [];
  // Only the hall gets the placeholders. Everything that counts or adds up uses `machines`.
  const hallMachines = isReady ? machines : WAITING_MACHINES;
  // Without a choice (or if the chosen machine no longer exists): the first machine
  const selected = machines.find((machine) => machine.id === selectedId) ?? machines[0];

  // "connecting" is not a lost connection: at the start, the REST data is already up to date.
  const isConnectionLost = connection === 'disconnected' || connection === 'paused';
  const hasNewValues = useIsCurrent(getNewestUpdate(machines));
  const isCurrent = hasNewValues && !isConnectionLost;

  const machineNames = new Map(machines.map((machine) => [machine.id, machine.name]));
  const hotMachineIds = getHotMachineIds(alarms.lists);
  const periodLabel = getPeriodLabel(period);

  return (
    <>
      {/* --focus-ring: yellow is easy to see on the dark hall colour */}
      <header className="bg-hall text-on-hall [--focus-ring:var(--color-on-hall-warn)]">
        <div className="mx-auto max-w-[1360px] px-4 min-[601px]:px-6">
          <DashboardHeader connection={getShownConnection(state.kind, connection)} />
          <ProductionSummary
            headline={getPageHeadline(state, isCurrent)}
            partsPerMinute={isCurrent ? getTotalSpeed(machines) : null}
            openAlarmCount={alarms.loaded ? alarms.lists.open.length : null}
          />
        </div>
        {hallMachines.length > 0 && (
          <FactoryHall
            machines={hallMachines}
            hotMachineIds={hotMachineIds}
            isCurrent={isCurrent}
            selectedId={selected?.id}
            onSelect={isReady ? setSelectedId : undefined}
          />
        )}
      </header>

      <main className="mx-auto max-w-[1360px] space-y-6 px-4 pt-8 pb-12 min-[601px]:px-6">
        {state.kind !== 'ready' || !selected ? (
          <LoadMessage state={state} onRetry={retry} />
        ) : (
          <>
            <PeriodSelect value={period} onChange={setPeriod} />

            <OpenAlarms
              alarms={alarms}
              machineNames={machineNames}
              now={state.receivedAt}
              onAcknowledge={acknowledge}
            />

            {oee.failed && (
              <p className="text-sm text-warn">
                OEE konnte nicht geladen werden. Nächster Versuch in 10 Sekunden.
              </p>
            )}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              {machines.map((machine) => (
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

            <MachineCharts
              machines={machines}
              machine={selected}
              onSelect={setSelectedId}
              minutes={period}
              periodLabel={periodLabel}
            />

            <ClosedAlarms alarms={alarms} machineNames={machineNames} now={state.receivedAt} />
          </>
        )}
      </main>
    </>
  );
}
