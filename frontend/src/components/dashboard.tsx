'use client'; // runs in the browser, because it loads data and has state

import { useEffect, useState } from 'react';
import { getMachines } from '@/lib/api';
import type { MachineWithState } from '@/lib/types';
import { MachineCard } from './machine-card';

// Exactly one of these states applies at any time.
type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; machines: MachineWithState[]; loadedAt: Date };

// Loads the machines and returns the new state. It never throws an error.
async function loadMachines(): Promise<LoadState> {
  try {
    const machines = await getMachines();
    return { kind: 'ready', machines, loadedAt: new Date() };
  } catch (error) {
    // ApiError and ConfigError have a German message for the user.
    const message = error instanceof Error ? error.message : 'Unbekannter Fehler.';
    return { kind: 'error', message };
  }
}

export function Dashboard() {
  const [state, setState] = useState<LoadState>({ kind: 'loading' });

  // Loads the data once, after the page has appeared in the browser.
  useEffect(() => {
    // Becomes false when the page is left or the effect runs again.
    // So an old answer cannot replace newer data.
    let isCurrent = true;

    void loadMachines().then((newState) => {
      if (isCurrent) setState(newState);
    });

    return () => {
      isCurrent = false; // cleanup function
    };
  }, []);

  // Runs after a click, so it may set the loading state directly.
  function retry(): void {
    setState({ kind: 'loading' });
    void loadMachines().then(setState);
  }

  if (state.kind === 'loading') {
    return <p className="text-slate-600">Daten werden geladen …</p>;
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

  if (state.machines.length === 0) {
    return (
      <p className="text-slate-600">
        Es sind keine Maschinen angelegt. Bitte <code>backend/database/seed.sql</code> ausführen und
        das Backend neu starten.
      </p>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {state.machines.map((machine) => (
        <MachineCard key={machine.id} machine={machine} now={state.loadedAt} />
      ))}
    </div>
  );
}
