import { BadRequestException, Injectable } from '@nestjs/common';
import { MachinesService } from '../machines/machines.service.js';
import { MetricsService } from './metrics.service.js';
import type { ReadingDto } from './telemetry.dto.js';

// Decides what happens with new readings.
@Injectable()
export class TelemetryService {
  constructor(
    private readonly machinesService: MachinesService,
    private readonly metricsService: MetricsService,
  ) {}

  process(readings: ReadingDto[]): void {
    // Check everything first. One invalid reading rejects the whole request.
    for (const reading of readings) {
      this.checkReading(reading);
    }

    // We use the server's time, so a wrong clock on the sender does not matter.
    this.metricsService.add(readings, new Date());
  }

  // These rules compare values with other data, so simple DTO rules are not enough.
  private checkReading(reading: ReadingDto): void {
    if (!this.machinesService.findById(reading.machineId)) {
      throw new BadRequestException(`Unknown machine: ${reading.machineId}`);
    }
    if (reading.scrapParts > reading.partsProduced) {
      throw new BadRequestException(
        `${reading.machineId}: scrapParts must not be greater than partsProduced`,
      );
    }
  }
}
