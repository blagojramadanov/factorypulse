// No 'use client' needed: this hook is only used inside client components.

import { useEffect, useState } from 'react';

// The backend saves a new minute only once per minute, so a faster reload brings nothing new.
const RELOAD_INTERVAL_MS = 60_000;
// After an error, try again sooner, for example while the free backend wakes up.
const RETRY_AFTER_ERROR_MS = 10_000;

// What the hook remembers. Each value also stores the key it belongs to,
// so data for an old key (for example the old period) is never shown for a new one.
interface Stored<T> {
  loaded: { key: string; data: T } | null;
  failedFor: string | null; // key of the last failed request, null = no error
}

export interface PeriodicResult<T> {
  data: T | null; // null = not (yet) loaded for this key
  failed: boolean; // the last request for this key failed
}

// Loads data at once and then every minute (10 s after an error). Used for the OEE
// and the charts. Nothing is loaded while the tab is in the background; when it is
// visible again, a due reload runs at once.
// - key: describes what is loaded (for example "480" or "M-01|60"). A new key loads at once.
// - load: must only change together with the key. Callers create it with useCallback.
export function usePeriodicLoad<T>(key: string, load: () => Promise<T>): PeriodicResult<T> {
  const [stored, setStored] = useState<Stored<T>>({ loaded: null, failedFor: null });

  useEffect(() => {
    // Becomes false when the key changes or the page is left.
    // So the late answer of an old key cannot replace the new one.
    let isCurrent = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let dueWhileHidden = false;

    // The next load is planned only after the answer, so requests never overlap.
    function run(): void {
      if (document.visibilityState === 'hidden') {
        dueWhileHidden = true;
        return;
      }
      void load().then(
        (data) => {
          if (!isCurrent) return;
          setStored({ loaded: { key, data }, failedFor: null });
          timer = setTimeout(run, RELOAD_INTERVAL_MS);
        },
        () => {
          if (!isCurrent) return;
          // Keep the old values and try again soon.
          setStored((current) => ({ ...current, failedFor: key }));
          timer = setTimeout(run, RETRY_AFTER_ERROR_MS);
        },
      );
    }

    function onVisibilityChange(): void {
      if (document.visibilityState === 'visible' && dueWhileHidden) {
        dueWhileHidden = false;
        run();
      }
    }

    document.addEventListener('visibilitychange', onVisibilityChange);
    run();

    return () => {
      isCurrent = false; // cleanup function
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [key, load]);

  return {
    data: stored.loaded?.key === key ? stored.loaded.data : null,
    failed: stored.failedFor === key,
  };
}
