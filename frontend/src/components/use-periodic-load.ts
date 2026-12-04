// No 'use client' needed: this hook is only used inside client components.

import { useEffect, useState } from 'react';

// The backend saves a new minute only once per minute, so a faster reload brings nothing new.
const RELOAD_INTERVAL_MS = 60_000;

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

// Loads data at once and then every minute. Used for the OEE and the charts.
// - key: describes what is loaded (for example "480" or "M-01|60"). A new key loads at once.
// - load: must only change together with the key. Callers create it with useCallback.
export function usePeriodicLoad<T>(key: string, load: () => Promise<T>): PeriodicResult<T> {
  const [stored, setStored] = useState<Stored<T>>({ loaded: null, failedFor: null });

  useEffect(() => {
    // Becomes false when the key changes or the page is left.
    // So the late answer of an old key cannot replace the new one.
    let isCurrent = true;

    function run(): void {
      void load().then(
        (data) => {
          if (isCurrent) setStored({ loaded: { key, data }, failedFor: null });
        },
        () => {
          // Keep the old values; the next try comes with the next minute.
          if (isCurrent) setStored((current) => ({ ...current, failedFor: key }));
        },
      );
    }

    run();
    const timer = setInterval(run, RELOAD_INTERVAL_MS);

    return () => {
      isCurrent = false; // cleanup function
      clearInterval(timer);
    };
  }, [key, load]);

  return {
    data: stored.loaded?.key === key ? stored.loaded.data : null,
    failed: stored.failedFor === key,
  };
}
