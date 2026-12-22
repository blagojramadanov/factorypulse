import { useEffect, useState } from 'react';

// The simulator sends every second, so 10 seconds without new values mean that it has stopped.
const STALE_AFTER_MS = 10_000;

// Says whether the live values are up to date. The live connection alone does not show this:
// if only the simulator stops, the backend stays connected and keeps the last values.
// newestUpdate = time of the newest value (see getNewestUpdate). We only watch whether it
// changes and never compare it with the clock of the browser, because that clock can be wrong.
export function useIsCurrent(newestUpdate: string | null): boolean {
  const [staleUpdate, setStaleUpdate] = useState<string | null>(null);

  useEffect(() => {
    // A new value starts the effect again, and the cleanup stops the old timer.
    // So the timer only ends when no new value has arrived in time.
    const timer = setTimeout(() => setStaleUpdate(newestUpdate), STALE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [newestUpdate]);

  return newestUpdate !== null && newestUpdate !== staleUpdate;
}
