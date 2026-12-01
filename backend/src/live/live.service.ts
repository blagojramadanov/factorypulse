import { Injectable, OnApplicationShutdown } from '@nestjs/common';
import type { MachineStatus, ReadingDto } from '../telemetry/telemetry.dto.js';
import { LiveGateway } from './live.gateway.js';

export const SEND_INTERVAL_MS = 1_000;

// Only the fields the dashboard needs, not the whole reading
export interface LiveState {
  status: MachineStatus;
  temperature: number;
  speed: number;
  updatedAt: string; // server time in ISO format
}

export interface MachineUpdate extends LiveState {
  machineId: string;
}

// Remembers the latest state of each machine and sends changes to the dashboard.
// The states are only kept in memory, so they are empty after a restart.
@Injectable()
export class LiveService implements OnApplicationShutdown {
  // Latest state of each machine (key = machine ID)
  private readonly states = new Map<string, LiveState>();

  // Machines with new values since the last event.
  // A newer update replaces the older one, so we always send the newest values.
  private readonly changes = new Map<string, MachineUpdate>();

  // Runs for one second after every event. While it runs, we must not send.
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly liveGateway: LiveGateway) {}

  getState(machineId: string): LiveState | null {
    return this.states.get(machineId) ?? null;
  }

  update(readings: ReadingDto[], receivedAt: Date): void {
    const updatedAt = receivedAt.toISOString();

    for (const { machineId, status, temperature, speed } of readings) {
      const state: LiveState = { status, temperature, speed, updatedAt };
      this.states.set(machineId, state);
      this.changes.set(machineId, { machineId, ...state });
    }

    // No timer = the last event was at least one second ago, so send now.
    // Otherwise, the timer sends these changes when the second is over.
    if (!this.timer) {
      this.sendChanges();
    }
  }

  // Runs after the server has closed, so no new request can start the timer again.
  onApplicationShutdown(): void {
    if (this.timer) clearTimeout(this.timer);
  }

  private sendChanges(): void {
    this.timer = null;
    if (this.changes.size === 0) return; // nothing new, so no new timer

    this.liveGateway.sendMachineUpdates([...this.changes.values()]);
    this.changes.clear();

    // Wait one second. Then send the changes that arrived in the meantime.
    this.timer = setTimeout(() => this.sendChanges(), SEND_INTERVAL_MS);
  }
}
