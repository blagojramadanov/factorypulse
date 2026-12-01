import { Controller, Get, NotFoundException, Param, Query } from '@nestjs/common';
import { LiveService } from '../live/live.service.js';
import type { LiveState } from '../live/live.service.js';
import type { Machine } from './machine.entity.js';
import { MachinesService } from './machines.service.js';
import { MetricsHistoryService } from './metrics-history.service.js';
import type { MetricPoint } from './metrics-history.service.js';
import { MetricsQueryDto } from './metrics-query.dto.js';

// After a restart, "live" is null until the first reading arrives.
type MachineWithState = Machine & { live: LiveState | null };

// The dashboard loads its first data here. Socket.IO then sends the changes.
@Controller('machines')
export class MachinesController {
  constructor(
    private readonly machinesService: MachinesService,
    private readonly liveService: LiveService,
    private readonly metricsHistoryService: MetricsHistoryService,
  ) {}

  // GET /api/machines
  @Get()
  findAll(): MachineWithState[] {
    return this.machinesService.findAll().map((machine) => ({
      id: machine.id,
      name: machine.name,
      idealRatePerMin: machine.idealRatePerMin,
      maxTemperature: machine.maxTemperature,
      live: this.liveService.getState(machine.id),
    }));
  }

  // GET /api/machines/M-01/metrics?minutes=60
  @Get(':id/metrics')
  async getMetrics(
    @Param('id') id: string,
    @Query() query: MetricsQueryDto,
  ): Promise<MetricPoint[]> {
    if (!this.machinesService.findById(id)) {
      throw new NotFoundException('Machine not found');
    }
    return this.metricsHistoryService.getHistory(id, query.minutes);
  }
}
