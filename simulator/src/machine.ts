import type { MachineConfig } from './config.ts';

export type MachineStatus = 'running' | 'idle' | 'error';

// "overheating" only exists inside the simulator.
// To the outside, an overheating machine is still "running".
type Phase = MachineStatus | 'overheating';

export interface Reading {
  machineId: string;
  status: MachineStatus;
  temperature: number; // °C
  speed: number; // parts per minute
  partsProduced: number; // all new parts in this second, including scrap
  scrapParts: number; // how many of these new parts are scrap
}

// Shortest and longest duration of each phase in seconds.
// The times are short so that a demo shows every status quickly.
const PHASE_SECONDS: Record<Phase, [min: number, max: number]> = {
  running: [60, 180],
  overheating: [60, 90],
  idle: [10, 25],
  error: [15, 40],
};

const OVERHEAT_PROBABILITY = 0.15;
const ERROR_PROBABILITY = 0.25;

const ROOM_TEMPERATURE = 25;
const OVERHEAT_ABOVE_LIMIT = 15; // an overheating machine moves towards limit + 15 °C
const TEMPERATURE_CHANGE_RATE = 0.03; // covers 3 % of the remaining difference per second
const TEMPERATURE_NOISE = 0.3; // sensor noise: ±0.3 °C
const SPEED_VARIATION = 0.03; // speed varies by ±3 percentage points

export class Machine {
  private readonly config: MachineConfig;
  private phase: Phase;
  private phaseSecondsLeft: number;
  private temperature: number;
  private unfinishedPart = 0; // progress of the current part (0 to 1)

  constructor(config: MachineConfig, startOverheating = false) {
    this.config = config;
    this.phase = startOverheating ? 'overheating' : 'running';
    this.phaseSecondsLeft = randomPhaseDuration(this.phase);
    this.temperature = config.normalTemperature;
  }

  // Simulates one second and returns the new values.
  tick(): Reading {
    if (this.phaseSecondsLeft === 0) {
      this.phase = chooseNextPhase(this.phase);
      this.phaseSecondsLeft = randomPhaseDuration(this.phase);
    }
    this.phaseSecondsLeft--;

    const status: MachineStatus = this.phase === 'overheating' ? 'running' : this.phase;
    const speed = status === 'running' ? this.calculateSpeed() : 0;
    const partsProduced = this.produceParts(speed);
    this.updateTemperature();

    return {
      machineId: this.config.id,
      status,
      temperature: roundToOneDecimal(
        this.temperature + randomBetween(-TEMPERATURE_NOISE, TEMPERATURE_NOISE),
      ),
      speed: roundToOneDecimal(speed),
      partsProduced,
      scrapParts: this.countScrap(partsProduced),
    };
  }

  private calculateSpeed(): number {
    const factor = this.config.speedFactor + randomBetween(-SPEED_VARIATION, SPEED_VARIATION);
    return this.config.idealRatePerMin * factor;
  }

  // Example: 12 parts per minute = 0.2 parts per second.
  // The progress is saved until a whole part is finished.
  private produceParts(speed: number): number {
    this.unfinishedPart += speed / 60;
    const finishedParts = Math.floor(this.unfinishedPart);
    this.unfinishedPart -= finishedParts;
    return finishedParts;
  }

  private countScrap(parts: number): number {
    let scrap = 0;
    for (let i = 0; i < parts; i++) {
      if (Math.random() < this.config.scrapRate) scrap++;
    }
    return scrap;
  }

  // The temperature slowly moves towards a target, so it never jumps suddenly.
  private updateTemperature(): void {
    const target = this.getTargetTemperature();
    this.temperature += (target - this.temperature) * TEMPERATURE_CHANGE_RATE;
  }

  private getTargetTemperature(): number {
    switch (this.phase) {
      case 'running':
        return this.config.normalTemperature;
      case 'overheating':
        return this.config.maxTemperature + OVERHEAT_ABOVE_LIMIT;
      case 'idle':
      case 'error':
        return ROOM_TEMPERATURE;
    }
  }
}

function chooseNextPhase(current: Phase): Phase {
  switch (current) {
    case 'running':
      return Math.random() < ERROR_PROBABILITY ? 'error' : 'idle';
    case 'overheating':
      return 'error'; // safety shutdown: the machine stops and cools down
    case 'idle':
    case 'error':
      return Math.random() < OVERHEAT_PROBABILITY ? 'overheating' : 'running';
  }
}

function randomPhaseDuration(phase: Phase): number {
  const [min, max] = PHASE_SECONDS[phase];
  return Math.round(randomBetween(min, max));
}

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}
