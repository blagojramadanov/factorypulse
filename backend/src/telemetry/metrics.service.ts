import { BeforeApplicationShutdown, Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MachineMetric } from './machine-metric.entity.js';
import { getMinuteStart, MinuteSummary } from './minute-summary.js';
import type { MetricSummary } from './minute-summary.js';
import type { ReadingDto } from './telemetry.dto.js';

const SAVE_INTERVAL_MS = 5_000;

// Limits the memory used during a long database outage.
// 300 summaries = 5 machines × 60 minutes.
export const MAX_WAITING_SUMMARIES = 300;

// Turns readings into minute summaries and saves them in the database.
@Injectable()
export class MetricsService implements BeforeApplicationShutdown {
  private readonly logger = new Logger(MetricsService.name);

  // The current minute of each machine (key = machine ID)
  private readonly currentMinutes = new Map<string, MinuteSummary>();

  // Finished summaries that are not saved yet
  private waiting: MetricSummary[] = [];

  // The save that is currently running, if there is one
  private runningSave: Promise<void> | null = null;

  constructor(
    @InjectRepository(MachineMetric)
    private readonly metricRepository: Repository<MachineMetric>,
  ) {}

  add(readings: ReadingDto[], receivedAt: Date): void {
    this.finishOtherMinutes(receivedAt);

    const minuteStart = getMinuteStart(receivedAt);
    for (const reading of readings) {
      let minute = this.currentMinutes.get(reading.machineId);
      if (!minute) {
        minute = new MinuteSummary(reading.machineId, minuteStart);
        this.currentMinutes.set(reading.machineId, minute);
      }
      minute.add(reading);
    }
  }

  // Also finishes the last minute if the simulator stops sending data.
  @Interval(SAVE_INTERVAL_MS)
  async saveFinishedMinutes(): Promise<void> {
    this.finishOtherMinutes(new Date());
    await this.saveWaiting();
  }

  // Runs on a normal shutdown, while the database is still connected.
  async beforeApplicationShutdown(): Promise<void> {
    await this.runningSave; // wait for a save that has already started
    this.finishAllMinutes();
    await this.saveWaiting();

    if (this.waiting.length > 0) {
      this.logger.error(`${this.waiting.length} summaries were lost during shutdown`);
    }
  }

  // Finishes every summary that does not belong to the minute of "now".
  private finishOtherMinutes(now: Date): void {
    const currentStart = getMinuteStart(now).getTime();
    for (const [machineId, minute] of this.currentMinutes) {
      if (minute.minuteStart.getTime() !== currentStart) {
        this.finishMinute(machineId, minute);
      }
    }
  }

  private finishAllMinutes(): void {
    for (const [machineId, minute] of this.currentMinutes) {
      this.finishMinute(machineId, minute);
    }
  }

  private finishMinute(machineId: string, minute: MinuteSummary): void {
    this.waiting.push(minute.finish());
    this.currentMinutes.delete(machineId);

    if (this.waiting.length > MAX_WAITING_SUMMARIES) {
      this.waiting.shift(); // remove the oldest summary
      this.logger.warn('Too many unsaved summaries. The oldest one was removed.');
    }
  }

  // Makes sure that only one save runs at a time.
  private saveWaiting(): Promise<void> {
    this.runningSave ??= this.insertWaiting().finally(() => {
      this.runningSave = null;
    });
    return this.runningSave;
  }

  private async insertWaiting(): Promise<void> {
    if (this.waiting.length === 0) return;

    // New summaries can be added while we wait for the database.
    // This copy tells us exactly which ones belong to this save.
    const batch = [...this.waiting];

    try {
      // orIgnore() = ON CONFLICT DO NOTHING: if an earlier attempt was saved
      // but its reply got lost, the same summary_id is not saved again.
      await this.metricRepository
        .createQueryBuilder()
        .insert()
        .values(batch)
        .orIgnore()
        .updateEntity(false)
        .execute();

      const saved = new Set(batch);
      this.waiting = this.waiting.filter((summary) => !saved.has(summary));
    } catch (error) {
      // The summaries stay in the list, so the next run tries again.
      this.logger.error(
        `Could not save ${batch.length} summaries`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
