import { describe, expect, it } from 'vitest';
import { applyMachineUpdates, keepNewerLive } from '../src/lib/live';
import type { LiveState, MachineUpdate, MachineWithState } from '../src/lib/types';

function live(updatedAt: string, temperature = 60): LiveState {
  return { status: 'running', temperature, speed: 12, updatedAt };
}

function machine(id: string, state: LiveState | null): MachineWithState {
  return { id, name: `Maschine ${id}`, idealRatePerMin: 12, maxTemperature: 80, live: state };
}

function update(machineId: string, updatedAt: string, temperature: number): MachineUpdate {
  return { machineId, ...live(updatedAt, temperature) };
}

const T1 = '2026-12-03T10:00:01.000Z';
const T2 = '2026-12-03T10:00:02.000Z';
const T3 = '2026-12-03T10:00:03.000Z';

describe('applyMachineUpdates', () => {
  it('changes only the machines in the event', () => {
    const machines = [machine('M1', live(T1)), machine('M2', live(T1))];

    const result = applyMachineUpdates(machines, [update('M1', T2, 70)]);

    expect(result[0]?.live).toEqual(live(T2, 70));
    expect(result[1]).toBe(machines[1]); // unchanged machine = same object
  });

  it('fills a machine that had no live data yet', () => {
    const result = applyMachineUpdates([machine('M1', null)], [update('M1', T1, 65)]);
    expect(result[0]?.live).toEqual(live(T1, 65));
  });

  it('ignores updates that are older than or as old as the shown values', () => {
    const machines = [machine('M1', live(T2))];

    expect(applyMachineUpdates(machines, [update('M1', T1, 99)])[0]).toBe(machines[0]);
    expect(applyMachineUpdates(machines, [update('M1', T2, 99)])[0]).toBe(machines[0]);
  });

  it('ignores updates for unknown machines', () => {
    const machines = [machine('M1', live(T1))];
    expect(applyMachineUpdates(machines, [update('M9', T2, 70)])).toEqual(machines);
  });

  it('does not change the given list', () => {
    const machines = [machine('M1', live(T1))];
    applyMachineUpdates(machines, [update('M1', T2, 70)]);
    expect(machines[0]?.live).toEqual(live(T1));
  });
});

describe('keepNewerLive', () => {
  it('keeps a shown live value that is newer than the REST answer', () => {
    const loaded = [machine('M1', live(T1, 60))];
    const shown = [machine('M1', live(T3, 70))];

    expect(keepNewerLive(loaded, shown)[0]?.live).toEqual(live(T3, 70));
  });

  it('takes the REST answer if it is newer', () => {
    const loaded = [machine('M1', live(T3, 70))];
    const shown = [machine('M1', live(T1, 60))];

    expect(keepNewerLive(loaded, shown)[0]).toBe(loaded[0]);
  });

  it('takes "no data" from the REST answer (backend restarted)', () => {
    const loaded = [machine('M1', null)];
    const shown = [machine('M1', live(T3))];

    expect(keepNewerLive(loaded, shown)[0]?.live).toBeNull();
  });

  it('takes master data from the REST answer and adds new machines', () => {
    const loaded = [{ ...machine('M1', live(T1)), name: 'Neuer Name' }, machine('M2', null)];
    const shown = [machine('M1', live(T3))];

    const result = keepNewerLive(loaded, shown);

    expect(result[0]?.name).toBe('Neuer Name');
    expect(result[0]?.live).toEqual(live(T3));
    expect(result[1]).toBe(loaded[1]);
  });
});
