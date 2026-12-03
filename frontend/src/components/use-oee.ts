// No 'use client' needed: this hook is only used by Dashboard, which is already a client component.

import { useEffect, useState } from 'react';
import { getOee } from '@/lib/api';
import type { MachineOee } from '@/lib/types';

// The backend saves a new minute only once per minute, so a faster reload brings nothing new.
const RELOAD_INTERVAL_MS = 60_000;

// What the hook remembers. Each value also stores the period it belongs to,
// so values of the old period are never shown for a new one.
interface StoredOee {
  loaded: { minutes: number; byMachine: Map<string, MachineOee> } | null;
  failedFor: number | null; // period of the last failed request, null = no error
}

// What the dashboard gets: only data for the currently selected period.
export interface OeeResult {
  byMachine: Map<string, MachineOee> | null; // null = not (yet) loaded for this period
  failed: boolean; // the last request for this period failed
}

// Own hook (a function that uses other hooks), so the dashboard stays short.
// Loads the OEE at once and then every minute. A new period loads at once.
export function useOee(minutes: number): OeeResult {
  const [stored, setStored] = useState<StoredOee>({ loaded: null, failedFor: null });

  useEffect(() => {
    // Becomes false when the period changes or the page is left.
    // So the late answer of an old period cannot replace the new one.
    let isCurrent = true;

    function load(): void {
      void getOee(minutes).then(
        (list) => {
          if (!isCurrent) return;
          // Map = find the OEE of a machine by its ID
          const byMachine = new Map(list.map((entry) => [entry.machineId, entry]));
          setStored({ loaded: { minutes, byMachine }, failedFor: null });
        },
        () => {
          // Keep the old values; the next try comes with the next minute.
          if (isCurrent) setStored((current) => ({ ...current, failedFor: minutes }));
        },
      );
    }

    load();
    const timer = setInterval(load, RELOAD_INTERVAL_MS);

    return () => {
      isCurrent = false; // cleanup function
      clearInterval(timer);
    };
  }, [minutes]);

  return {
    byMachine: stored.loaded?.minutes === minutes ? stored.loaded.byMachine : null,
    failed: stored.failedFor === minutes,
  };
}
