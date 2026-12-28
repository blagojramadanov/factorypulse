// No 'use client' needed: this hook is only used by Dashboard, which is already a client component.

import { useEffect, useRef, useState } from 'react';
import { acknowledgeAlarm, getMachines, getOpenAlarms } from '@/lib/api';
import { applyAlarm, applyRestAnswer, EMPTY_ALARMS } from '@/lib/alarms';
import type { LiveAlarms } from '@/lib/alarms';
import { applyMachineUpdates } from '@/lib/live';
import { withLoadResult, withSlowAnswer } from '@/lib/load-state';
import type { ConnectionState, LoadResult, LoadState } from '@/lib/load-state';
import { createRetryTimer } from '@/lib/retry-timer';
import { createLiveSocket } from '@/lib/socket';
import type { LiveSocket } from '@/lib/socket';
import type { Alarm } from '@/lib/types';
import { shouldWaitForWakeUp, SLOW_ANSWER_MS, WAKE_UP_RETRY_MS } from '@/lib/wake-up';

// The live connection is closed when the tab has been in the background this long.
// Short switches between tabs do not interrupt it. This saves data volume
// (the free backend includes 5 GB per month) and lets the backend sleep.
const PAUSE_AFTER_MS = 60_000;

// Pause before the alarms are requested again after an error
const ALARM_RETRY_MS = 5_000;

// The open alarms. All other alarms are loaded page by page (see AlarmList).
export interface AlarmsState extends LiveAlarms {
  loaded: boolean; // the first REST answer has arrived
  failed: boolean; // the last REST request failed
  changeCount: number; // goes up when any alarm may have changed, so the alarm list reloads
}

// Applies a live change or the answer to "acknowledge"
function withAlarm(current: AlarmsState, alarm: Alarm): AlarmsState {
  const next = applyAlarm(current, alarm);
  if (next === current) return current; // nothing new
  return { ...current, ...next, changeCount: current.changeCount + 1 };
}

// waitingSince = time of the first try. Until WAKE_UP_LIMIT_MS later, a backend
// without an answer counts as "starting" instead of as an error. Never throws an error.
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

// Everything that comes from the backend in real time: machines, alarms and the
// connection status. REST loads the full state, Socket.IO sends the changes.
export function useLiveData() {
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const [connection, setConnection] = useState<ConnectionState>('connecting');
  const [alarms, setAlarms] = useState<AlarmsState>({
    ...EMPTY_ALARMS,
    loaded: false,
    failed: false,
    changeCount: 0,
  });
  // Alarms that changed since the last REST request was sent (see applyRestAnswer)
  const changesSinceRequest = useRef<Alarm[]>([]);
  // Set by the effect below, used by the "Erneut versuchen" button.
  const restartRef = useRef<() => void>(null);

  // Runs once, after the page has appeared in the browser:
  // loads the start data via REST and opens the live connection.
  useEffect(() => {
    // Becomes false when the page is left or the effect runs again.
    // So an old answer cannot replace newer data.
    let isCurrent = true;
    let waitingSince = Date.now(); // see loadMachines
    let paused = false; // the live connection is closed on purpose, see below
    const machineRetry = createRetryTimer(); // loads machines and alarms again
    const alarmRetry = createRetryTimer(); // loads only the alarms again
    let alarmRequest = 0; // number of the newest request for the alarms
    let slowTimer: ReturnType<typeof setTimeout> | undefined;

    // Explains the waiting before the first request has timed out (10 s).
    // The request itself goes on.
    function startSlowTimer(): void {
      clearTimeout(slowTimer);
      slowTimer = setTimeout(() => setState(withSlowAnswer), SLOW_ANSWER_MS);
    }

    function loadAlarms(): void {
      // Only the answer to the newest request counts, an older one may be out of date.
      const request = ++alarmRequest;
      changesSinceRequest.current = [];
      getOpenAlarms().then(
        (loaded) => {
          if (!isCurrent || request !== alarmRequest) return;
          const changes = changesSinceRequest.current;
          setAlarms((current) => ({
            ...applyRestAnswer(current, loaded, changes),
            loaded: true,
            failed: false,
            changeCount: current.changeCount + 1, // closed alarms may have changed too
          }));
        },
        () => {
          if (!isCurrent || request !== alarmRequest) return;
          setAlarms((current) => ({ ...current, failed: true })); // keep the shown alarms
          // No own retry if the alarms are requested again anyway: together with the
          // machines, or with the connect after the pause.
          if (!paused && !machineRetry.isWaiting()) alarmRetry.start(loadAlarms, ALARM_RETRY_MS);
        },
      );
    }

    function reload(): void {
      alarmRetry.cancel(); // the alarms are requested right here
      void loadMachines(waitingSince).then((result) => {
        if (!isCurrent) return;
        clearTimeout(slowTimer); // there is an answer, so nothing to explain
        setState((current) => withLoadResult(current, result));
        // The backend is probably waking up: try again soon.
        if (result.kind === 'starting') {
          machineRetry.start(reload, WAKE_UP_RETRY_MS);
          alarmRetry.cancel(); // the alarms may have failed first; reload() includes them
        }
      });
      loadAlarms();
    }

    // After "Erneut versuchen": wait for a starting backend again, from now on.
    restartRef.current = () => {
      waitingSince = Date.now();
      startSlowTimer();
      reload();
    };

    // Start data. Also loaded without a live connection, so the page shows something
    // (or a clear error) even if Socket.IO cannot connect.
    startSlowTimer();
    reload();

    let socket: LiveSocket;
    try {
      socket = createLiveSocket();
    } catch {
      // Backend address missing: reload() already shows this error.
      return () => {
        isCurrent = false;
        machineRetry.cancel();
        alarmRetry.cancel();
        clearTimeout(slowTimer);
      };
    }

    // Pause in background tabs: after PAUSE_AFTER_MS hidden, close the live connection.
    // When the tab is visible again, connect again. The "connect" handler below then
    // loads everything that was missed, like after any other lost connection.
    let pauseTimer: ReturnType<typeof setTimeout> | undefined;

    function onVisibilityChange(): void {
      if (document.visibilityState === 'hidden') {
        clearTimeout(pauseTimer);
        pauseTimer = setTimeout(() => {
          paused = true;
          alarmRetry.cancel();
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
      changesSinceRequest.current.push(alarm);
      setAlarms((current) => withAlarm(current, alarm));
    }
    socket.on('alarm:created', onAlarm);
    socket.on('alarm:updated', onAlarm);

    return () => {
      isCurrent = false; // cleanup function
      machineRetry.cancel();
      alarmRetry.cancel();
      clearTimeout(slowTimer);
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
  // Both go through withAlarm, so the alarm never appears twice.
  async function acknowledge(alarmId: number): Promise<void> {
    const alarm = await acknowledgeAlarm(alarmId);
    changesSinceRequest.current.push(alarm);
    setAlarms((current) => withAlarm(current, alarm));
  }

  return { state, connection, alarms, retry, acknowledge };
}
