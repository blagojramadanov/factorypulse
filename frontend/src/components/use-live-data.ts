// No 'use client' needed: this hook is only used by Dashboard, which is already a client component.

import { useEffect, useRef, useState } from 'react';
import { acknowledgeAlarm, getAlarms, getMachines } from '@/lib/api';
import { EMPTY_ALARMS, mergeAlarmLists, upsertAlarm } from '@/lib/alarms';
import { applyMachineUpdates, keepNewerLive } from '@/lib/live';
import { createLiveSocket } from '@/lib/socket';
import type { LiveSocket } from '@/lib/socket';
import type { Alarm, AlarmLists, MachineWithState } from '@/lib/types';
import { shouldWaitForWakeUp, WAKE_UP_RETRY_MS } from '@/lib/wake-up';
import type { ConnectionState } from './connection-status';

// The live connection is closed when the tab has been in the background this long.
// Short switches between tabs do not interrupt it. This saves data volume
// (the free backend includes 5 GB per month) and lets the backend sleep.
const PAUSE_AFTER_MS = 60_000;

// Exactly one of these states applies at any time.
// starting = the backend does not answer yet, probably because it is waking up.
// receivedAt = when the browser last received data (REST or live).
export type LoadState =
  | { kind: 'loading' }
  | { kind: 'starting' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; machines: MachineWithState[]; receivedAt: Date };

// Result of one REST request. It never throws an error.
type LoadResult =
  | { kind: 'starting' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; machines: MachineWithState[]; receivedAt: Date };

// Alarms. The lists are kept even before the first REST answer, so a live event
// that arrives early is not lost (the REST answer is merged with it later).
export interface AlarmsState {
  lists: AlarmLists;
  loaded: boolean; // the first REST answer has arrived
  failed: boolean; // the last REST request failed
}

// waitingSince = time of the first try. Until WAKE_UP_LIMIT_MS later, a backend
// without an answer counts as "starting" instead of as an error.
async function loadMachines(waitingSince: number): Promise<LoadResult> {
  try {
    const machines = await getMachines();
    return { kind: 'ready', machines, receivedAt: new Date() };
  } catch (error) {
    if (shouldWaitForWakeUp(error, waitingSince, Date.now())) return { kind: 'starting' };
    // ApiError and ConfigError have a German message for the user.
    const message = error instanceof Error ? error.message : 'Unbekannter Fehler.';
    return { kind: 'error', message };
  }
}

// Decides how a REST result changes the shown state.
// - Success: take the new list, but keep live values that are newer (see keepNewerLive).
// - Error or "starting": only shown if there is no data yet. A failed reload must not
//   hide machines that are already shown; the connection status already says that
//   something is wrong.
function withLoadResult(current: LoadState, result: LoadResult): LoadState {
  if (result.kind !== 'ready') {
    return current.kind === 'ready' ? current : result;
  }
  const machines =
    current.kind === 'ready' ? keepNewerLive(result.machines, current.machines) : result.machines;
  return { ...result, machines };
}

// Everything that comes from the backend in real time: machines, alarms and the
// connection status. REST loads the full state, Socket.IO sends the changes.
export function useLiveData() {
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const [connection, setConnection] = useState<ConnectionState>('connecting');
  const [alarms, setAlarms] = useState<AlarmsState>({
    lists: EMPTY_ALARMS,
    loaded: false,
    failed: false,
  });
  // Set by the effect below, used by the "Erneut versuchen" button.
  const restartRef = useRef<() => void>(null);

  // Runs once, after the page has appeared in the browser:
  // loads the start data via REST and opens the live connection.
  useEffect(() => {
    // Becomes false when the page is left or the effect runs again.
    // So an old answer cannot replace newer data.
    let isCurrent = true;
    let waitingSince = Date.now(); // see loadMachines
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    function reload(): void {
      void loadMachines(waitingSince).then((result) => {
        if (!isCurrent) return;
        setState((current) => withLoadResult(current, result));
        // The backend is probably waking up: try again soon.
        // Only one timer at a time, even if several reloads end like this.
        if (result.kind === 'starting' && retryTimer === undefined) {
          retryTimer = setTimeout(() => {
            retryTimer = undefined;
            reload();
          }, WAKE_UP_RETRY_MS);
        }
      });

      getAlarms().then(
        (loaded) => {
          if (!isCurrent) return;
          // Per alarm, the version with more events wins (see mergeAlarmLists).
          setAlarms((current) => ({
            lists: mergeAlarmLists(loaded, current.lists),
            loaded: true,
            failed: false,
          }));
        },
        () => {
          // Keep the shown alarms; the next try comes with the next (re)connect.
          if (isCurrent) setAlarms((current) => ({ ...current, failed: true }));
        },
      );
    }

    // After "Erneut versuchen": wait for a starting backend again, from now on.
    restartRef.current = () => {
      waitingSince = Date.now();
      reload();
    };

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
        clearTimeout(retryTimer);
      };
    }

    // Pause in background tabs: after PAUSE_AFTER_MS hidden, close the live connection.
    // When the tab is visible again, connect again. The "connect" handler below then
    // loads everything that was missed, like after any other lost connection.
    let paused = false;
    let pauseTimer: ReturnType<typeof setTimeout> | undefined;

    function onVisibilityChange(): void {
      if (document.visibilityState === 'hidden') {
        clearTimeout(pauseTimer);
        pauseTimer = setTimeout(() => {
          paused = true;
          socket.disconnect();
          setConnection('paused');
        }, PAUSE_AFTER_MS);
        return;
      }
      clearTimeout(pauseTimer);
      if (paused) {
        paused = false;
        setConnection('connecting');
        socket.connect();
      }
    }
    document.addEventListener('visibilitychange', onVisibilityChange);
    // The page can also be opened in a background tab.
    if (document.visibilityState === 'hidden') onVisibilityChange();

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
      if (paused) return; // closed on purpose, the status already says "paused"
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

    // A new alarm and a changed alarm are handled the same way.
    function onAlarm(alarm: Alarm): void {
      setAlarms((current) => ({ ...current, lists: upsertAlarm(current.lists, alarm) }));
    }
    socket.on('alarm:created', onAlarm);
    socket.on('alarm:updated', onAlarm);

    return () => {
      isCurrent = false; // cleanup function
      clearTimeout(retryTimer);
      clearTimeout(pauseTimer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      socket.disconnect(); // also removes the listeners above, so no more setState calls
    };
  }, []);

  // Runs after a click, so it may set the loading state directly.
  function retry(): void {
    setState({ kind: 'loading' });
    restartRef.current?.();
  }

  // Throws ApiError with a German message; the alarm list shows it.
  // The answer goes into the list at once, without waiting for the live event.
  // Both go through upsertAlarm, so the alarm never appears twice.
  async function acknowledge(alarmId: number): Promise<void> {
    const alarm = await acknowledgeAlarm(alarmId);
    setAlarms((current) => ({ ...current, lists: upsertAlarm(current.lists, alarm) }));
  }

  return { state, connection, alarms, retry, acknowledge };
}
