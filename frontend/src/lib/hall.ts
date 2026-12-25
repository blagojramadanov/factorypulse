import { STATUS_LABELS } from './format';
import type { LiveState, MachineWithState } from './types';

// Rules for the production hall and the headline. No React here, so Vitest can test them easily.
// isCurrent = the live values are up to date (see useIsCurrent). Old values must not look
// like current ones, so without current data nothing is said about the line.

// Width of one machine in the SVG of the hall
export const MACHINE_WIDTH = 320;

// ID of the drawing in the page. The close-up uses it to show the same drawing again.
export function getDrawingId(machineId: string): string {
  return `drawing-${machineId}`;
}

// The hall that is shown until the first data arrives. Hard-coded, because only the backend
// knows the real machines, and it does not answer yet. Five places match the seed data, so
// the page does not jump when the real list replaces this one.
const WAITING_MACHINE_IDS = ['M-01', 'M-02', 'M-03', 'M-04', 'M-05'];

// live = null: the drawings stand still without a lamp, and the plates say "Keine Daten".
// Ideal rate and limit are unknown. 0 is never shown, because there is no live value.
export const WAITING_MACHINES: MachineWithState[] = WAITING_MACHINE_IDS.map((id) => ({
  id,
  name: id,
  idealRatePerMin: 0,
  maxTemperature: 0,
  live: null,
}));

const NO_CURRENT_DATA = 'Keine aktuellen Daten';

const NUMBER_WORDS = ['null', 'eine', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht'];

export function getHeadline(machines: MachineWithState[], isCurrent: boolean): string {
  if (!isCurrent) return NO_CURRENT_DATA;

  const total = machines.length;
  const running = machines.filter((machine) => machine.live?.status === 'running').length;

  if (running === 0) return 'Die Linie steht';
  if (total === 1) return 'Die Maschine läuft';
  if (running === total) return `Alle ${NUMBER_WORDS[total] ?? total} Maschinen laufen`;
  return `${running} von ${total} Maschinen ${running === 1 ? 'läuft' : 'laufen'}`;
}

// Parts per minute of the whole line. Machines without data count as 0.
export function getTotalSpeed(machines: MachineWithState[]): number {
  return machines.reduce((sum, machine) => sum + (machine.live?.speed ?? 0), 0);
}

// Time of the newest live value of all machines. null = no machine has data yet.
// ISO times in the same format can be compared as text.
export function getNewestUpdate(machines: MachineWithState[]): string | null {
  let newest: string | null = null;
  for (const { live } of machines) {
    if (live && (newest === null || live.updatedAt > newest)) newest = live.updatedAt;
  }
  return newest;
}

// Length of the temperature bar: 0 = 0 °C, 1 = the alarm limit or above
export function getTemperatureShare(temperature: number, limit: number): number {
  return Math.min(1, Math.max(0, temperature / limit));
}

// Text and colour of a machine always come together, so they can never contradict each other.
export interface MachineCondition {
  label: string;
  tone: 'running' | 'idle' | 'error' | 'none';
}

// isHot = the machine has an alarm that is not cleared yet (see getHotMachineIds)
export function getMachineCondition(
  live: LiveState | null,
  isHot: boolean,
  isCurrent: boolean,
): MachineCondition {
  if (live === null) return { label: STATUS_LABELS.none, tone: 'none' };
  if (!isCurrent) return { label: NO_CURRENT_DATA, tone: 'none' };

  const label = STATUS_LABELS[live.status];
  return isHot ? { label: `${label}, zu heiß`, tone: 'error' } : { label, tone: live.status };
}

// How fast the drawing moves: 1 = ideal speed, 0 = it stands still.
// Without current data it always stands still, because we do not know what the machine does.
export function getSpeedShare(machine: MachineWithState, isCurrent: boolean): number {
  const { live, idealRatePerMin } = machine;
  if (!isCurrent || live?.status !== 'running' || idealRatePerMin <= 0) return 0;
  return live.speed / idealRatePerMin;
}

// CSS classes of the drawing (see globals.css). They switch the lamps, the light and the smoke.
// Without current data there is no class for a status, so all lamps are off.
export function getDrawingClass(
  live: LiveState | null,
  isHot: boolean,
  isCurrent: boolean,
): string {
  if (live === null || !isCurrent) return 'machine';
  return isHot ? `machine is-${live.status} is-hot` : `machine is-${live.status}`;
}
