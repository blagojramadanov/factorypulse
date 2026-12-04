// No 'use client' needed: this hook is only used by Dashboard, which is already a client component.

import { useCallback } from 'react';
import { getOee } from '@/lib/api';
import type { MachineOee } from '@/lib/types';
import { usePeriodicLoad } from './use-periodic-load';

// What the dashboard gets: only data for the currently selected period.
export interface OeeResult {
  byMachine: Map<string, MachineOee> | null; // null = not (yet) loaded for this period
  failed: boolean; // the last request for this period failed
}

// Loads the OEE of all machines at once and then every minute.
export function useOee(minutes: number): OeeResult {
  // useCallback: the function only changes when the period changes (see usePeriodicLoad).
  const load = useCallback(async () => {
    const list = await getOee(minutes);
    // Map = find the OEE of a machine by its ID
    return new Map(list.map((entry) => [entry.machineId, entry]));
  }, [minutes]);

  const { data, failed } = usePeriodicLoad(String(minutes), load);
  return { byMachine: data, failed };
}
