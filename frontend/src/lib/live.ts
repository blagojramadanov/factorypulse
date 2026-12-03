import type { LiveState, MachineUpdate, MachineWithState } from './types';

// Rules for combining live data. No React and no network here, so Vitest can test them easily.
// They never change the given arrays; they always return new ones (React needs this
// to notice a change).

// "Newer" is decided by the server time (updatedAt), not by the order in which data arrives.
// Example: a REST answer can arrive after a live event, but still contain older values.
// Equal times count as "not newer", because then the values are the same.
function isNewer(candidate: LiveState, existing: LiveState | null): boolean {
  if (existing === null) return true;
  return Date.parse(candidate.updatedAt) > Date.parse(existing.updatedAt);
}

// Applies one "machine:update" event to the machine list.
// - Only the machines in the event change; all others stay the same.
// - An update that is older than the shown values is ignored.
// - An update for an unknown machine ID is ignored (the list comes from GET /api/machines).
export function applyMachineUpdates(
  machines: MachineWithState[],
  updates: MachineUpdate[],
): MachineWithState[] {
  // Map = find the update of a machine by its ID without searching the whole list
  const updateById = new Map(updates.map((update) => [update.machineId, update]));

  return machines.map((machine) => {
    const update = updateById.get(machine.id);
    if (!update || !isNewer(update, machine.live)) return machine;

    // Copy only the LiveState fields (machineId is not part of it).
    const live: LiveState = {
      status: update.status,
      temperature: update.temperature,
      speed: update.speed,
      updatedAt: update.updatedAt,
    };
    return { ...machine, live };
  });
}

// Combines a new REST answer with the machines that are already shown.
// The REST answer is the base (master data such as name and limit come from there),
// but if a shown live value is newer, it stays.
// If the REST answer has no live data (live = null), it wins: then the backend was
// restarted and has no data yet. Showing the old status there would be misleading.
export function keepNewerLive(
  loaded: MachineWithState[],
  shown: MachineWithState[],
): MachineWithState[] {
  const shownById = new Map(shown.map((machine) => [machine.id, machine]));

  return loaded.map((machine) => {
    const shownLive = shownById.get(machine.id)?.live ?? null;
    if (machine.live === null || shownLive === null || !isNewer(shownLive, machine.live)) {
      return machine;
    }
    return { ...machine, live: shownLive };
  });
}
