import { describe, expect, it } from 'vitest';
import {
  getDrawingClass,
  getHeadline,
  getMachineCondition,
  getNewestUpdate,
  getSpeedShare,
  getTemperatureShare,
  getTotalSpeed,
  WAITING_MACHINES,
} from '../src/lib/hall';
import type { LiveState, MachineStatus, MachineWithState } from '../src/lib/types';

const T1 = '2026-12-23T10:00:01.000Z';
const T2 = '2026-12-23T10:00:02.000Z';

function live(status: MachineStatus, updatedAt = T1): LiveState {
  return { status, temperature: 60, speed: status === 'running' ? 11.5 : 0, updatedAt };
}

// One machine per entry
function line(...states: (LiveState | null)[]): MachineWithState[] {
  return states.map((state, index) => ({
    id: `M-0${index + 1}`,
    name: `Maschine ${index + 1}`,
    idealRatePerMin: 12,
    maxTemperature: 80,
    live: state,
  }));
}

const running = live('running');
const idle = live('idle');
const error = live('error');

describe('WAITING_MACHINES', () => {
  it('stand still, have no lamp on and show no values', () => {
    for (const machine of WAITING_MACHINES) {
      expect(machine.live).toBeNull();
      expect(getSpeedShare(machine, true)).toBe(0);
      expect(getDrawingClass(machine.live, false, true)).toBe('machine');
      expect(getMachineCondition(machine.live, false, true).label).toBe('Keine Daten');
    }
  });
});

describe('getHeadline', () => {
  it('says that all machines are running, with the real number', () => {
    expect(getHeadline(line(running, running, running, running, running), true)).toBe(
      'Alle fünf Maschinen laufen',
    );
    expect(getHeadline(line(running, running, running), true)).toBe('Alle drei Maschinen laufen');
  });

  it('uses digits when there is no number word', () => {
    expect(getHeadline(line(...Array<LiveState>(20).fill(running)), true)).toBe(
      'Alle 20 Maschinen laufen',
    );
  });

  it('counts the running machines, with the right verb', () => {
    expect(getHeadline(line(running, running, idle), true)).toBe('2 von 3 Maschinen laufen');
    expect(getHeadline(line(running, idle, error), true)).toBe('1 von 3 Maschinen läuft');
  });

  it('does not count a machine without data as running', () => {
    expect(getHeadline(line(running, running, null), true)).toBe('2 von 3 Maschinen laufen');
  });

  it('says that the line has stopped', () => {
    expect(getHeadline(line(idle, error), true)).toBe('Die Linie steht');
  });

  it('works with a single machine', () => {
    expect(getHeadline(line(running), true)).toBe('Die Maschine läuft');
  });

  it('claims nothing without current data', () => {
    expect(getHeadline(line(running, running), false)).toBe('Keine aktuellen Daten');
  });
});

describe('getTotalSpeed', () => {
  it('adds the speeds and ignores machines without data', () => {
    expect(getTotalSpeed(line(running, idle, running, null))).toBe(23);
  });
});

describe('getNewestUpdate', () => {
  it('returns the newest time, no matter in which order', () => {
    expect(getNewestUpdate(line(live('idle', T2), null, live('idle', T1)))).toBe(T2);
  });

  it('returns null when no machine has data', () => {
    expect(getNewestUpdate(line(null, null))).toBeNull();
  });
});

describe('getTemperatureShare', () => {
  it('is the share of the limit, between 0 and 1', () => {
    expect(getTemperatureShare(40, 80)).toBe(0.5);
    expect(getTemperatureShare(95, 80)).toBe(1);
    expect(getTemperatureShare(-5, 80)).toBe(0);
  });
});

describe('getMachineCondition', () => {
  it('shows the status', () => {
    expect(getMachineCondition(idle, false, true)).toEqual({ label: 'Leerlauf', tone: 'idle' });
  });

  it('shows a machine that is too hot in red, even while it is running', () => {
    expect(getMachineCondition(running, true, true)).toEqual({
      label: 'Läuft, zu heiß',
      tone: 'error',
    });
  });

  it('does not show an old status as the current one', () => {
    expect(getMachineCondition(running, true, false)).toEqual({
      label: 'Keine aktuellen Daten',
      tone: 'none',
    });
  });

  it('says when the machine has never sent data', () => {
    expect(getMachineCondition(null, false, false)).toEqual({ label: 'Keine Daten', tone: 'none' });
  });
});

describe('getSpeedShare', () => {
  const share = (state: LiveState | null, isCurrent = true) =>
    getSpeedShare(
      { id: 'M-01', name: 'CNC-Fräse 1', idealRatePerMin: 12, maxTemperature: 80, live: state },
      isCurrent,
    );

  it('is the share of the ideal speed', () => {
    expect(share({ ...running, speed: 9 })).toBe(0.75);
  });

  it('is 0 when the machine does not run or the data is not current', () => {
    expect(share(idle)).toBe(0);
    expect(share({ ...error, speed: 9 })).toBe(0);
    expect(share(running, false)).toBe(0);
    expect(share(null)).toBe(0);
  });
});

describe('getDrawingClass', () => {
  it('names the status, and also that the machine is too hot', () => {
    expect(getDrawingClass(idle, false, true)).toBe('machine is-idle');
    expect(getDrawingClass(running, true, true)).toBe('machine is-running is-hot');
  });

  it('switches everything off without current data', () => {
    expect(getDrawingClass(running, true, false)).toBe('machine');
    expect(getDrawingClass(null, false, true)).toBe('machine');
  });
});
