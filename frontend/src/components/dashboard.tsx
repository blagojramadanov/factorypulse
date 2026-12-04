'use client'; // runs in the browser, because it loads data and has state

import { useEffect, useState } from 'react';
import { getMachines } from '@/lib/api';
import { applyMachineUpdates, keepNewerLive } from '@/lib/live';
import { createLiveSocket } from '@/lib/socket';
import type { LiveSocket } from '@/lib/socket';
import type { MachineWithState } from '@/lib/types';
import { ConnectionStatus } from './connection-status';
import type { ConnectionState } from './connection-status';
import { MachineCard } from './machine-card';
import type { CardOee } from './machine-card';
import { MachineCharts } from './machine-charts';
import { DEFAULT_PERIOD, getPeriodLabel, PeriodSelect } from './period-select';
import type { PeriodMinutes } from './period-select';
import { useOee } from './use-oee';
import type { OeeResult } from './use-oee';

// Exactly one of these states applies at any time.
// receivedAt = when the browser last received data (REST or live).
type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; machines: MachineWithState[]; receivedAt: Date };

// Result of one REST request. It never throws an error.
type LoadResult =
  | { kind: 'error'; message: string }
  | { kind: 'ready'; machines: MachineWithState[]; receivedAt: Date };

async function loadMachines(): Promise<LoadResult> {
  try {
    const machines = await getMachines();
    return { kind: 'ready', machines, receivedAt: new Date() };
  } catch (error) {
    // ApiError and ConfigError have a German message for the user.
    const message = error instanceof Error ? error.message : 'Unbekannter Fehler.';
    return { kind: 'error', message };
  }
}

// Decides how a REST result changes the shown state.
// - Success: take the new list, but keep live values that are newer (see keepNewerLive).
// - Error: only shown if there is no data yet. A failed reload must not hide machines
//   that are already shown; the connection status already says that something is wrong.
function withLoadResult(current: LoadState, result: LoadResult): LoadState {
  if (result.kind === 'error') {
    return current.kind === 'ready' ? current : result;
  }
  const machines =
    current.kind === 'ready' ? keepNewerLive(result.machines, current.machines) : result.machines;
  return { ...result, machines };
}

// OEE of one machine for its card
function getCardOee(oee: OeeResult, machineId: string): CardOee {
  if (oee.byMachine) return { kind: 'ready', value: oee.byMachine.get(machineId) };
  return oee.failed ? { kind: 'error' } : { kind: 'loading' };
}

export function Dashboard() {
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const [connection, setConnection] = useState<ConnectionState>('connecting');
  const [period, setPeriod] = useState<PeriodMinutes>(DEFAULT_PERIOD);

  // Loaded separately from the machines: if the OEE fails, the live data still works.
  const oee = useOee(period);

  // Runs once, after the page has appeared in the browser:
  // loads the start data via REST and opens the live connection.
  useEffect(() => {
    // Becomes false when the page is left or the effect runs again.
    // So an old answer cannot replace newer data.
    let isCurrent = true;

    function reload(): void {
      void loadMachines().then((result) => {
        if (isCurrent) setState((current) => withLoadResult(current, result));
      });
    }

    // Start data. Also loaded without a live connection, so the page shows something
    // (or a clear error) even if Socket.IO cannot connect.
    reload();

    let socket: LiveSocket;
    try {
      socket = createLiveSocket();
    } catch {
      // Backend address missing: reload() already shows this error.
      return () => {
        isCurrent = false;
      };
    }

    socket.on('connect', () => {
      setConnection('connected');
      // Events that were sent while we were not connected are lost.
      // So we load the current state again after every (re)connect.
      // (At the start this is a second request, which is cheap and keeps the code simple.)
      reload();
    });

    socket.on('connect_error', () => {
      setConnection('disconnected'); // Socket.IO tries again by itself
    });

    socket.on('disconnect', (reason) => {
      setConnection('disconnected');
      // Only after "io server disconnect" (the server closed the connection on purpose)
      // does Socket.IO not reconnect by itself. Our backend does not do this,
      // but this way the dashboard never stays offline for good.
      if (reason === 'io server disconnect') socket.connect();
    });

    socket.on('machine:update', (updates) => {
      const receivedAt = new Date();
      setState((current) =>
        // While the start data is still loading, there are no cards to update yet.
        // This update is then lost, but the next one follows one second later.
        current.kind === 'ready'
          ? { ...current, machines: applyMachineUpdates(current.machines, updates), receivedAt }
          : current,
      );
    });

    return () => {
      isCurrent = false; // cleanup function
      socket.disconnect(); // also removes the listeners above, so no more setState calls
    };
  }, []);

  // Runs after a click, so it may set the loading state directly.
  function retry(): void {
    setState({ kind: 'loading' });
    void loadMachines().then((result) => setState((current) => withLoadResult(current, result)));
  }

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

  return (
    <div className="space-y-4">
      {/* flex-wrap: on narrow screens the period buttons move below the status */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ConnectionStatus state={connection} />
        <PeriodSelect value={period} onChange={setPeriod} />
      </div>

      {oee.failed && (
        <p className="text-sm text-amber-800">
          OEE konnte nicht geladen werden. Nächster Versuch in einer Minute.
        </p>
      )}

      {state.kind === 'loading' && <p className="text-slate-600">Daten werden geladen …</p>}

      {state.kind === 'ready' && state.machines.length === 0 && (
        <p className="text-slate-600">
          Es sind keine Maschinen angelegt. Bitte <code>backend/database/seed.sql</code> ausführen
          und das Backend neu starten.
        </p>
      )}

      {state.kind === 'ready' && state.machines.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {state.machines.map((machine) => (
            <MachineCard
              key={machine.id}
              machine={machine}
              now={state.receivedAt}
              oee={getCardOee(oee, machine.id)}
              periodLabel={getPeriodLabel(period)}
            />
          ))}
        </div>
      )}

      {state.kind === 'ready' && state.machines.length > 0 && (
        <MachineCharts
          machines={state.machines}
          minutes={period}
          periodLabel={getPeriodLabel(period)}
        />
      )}
    </div>
  );
}
