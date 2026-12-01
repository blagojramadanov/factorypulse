import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LiveModule } from '../live/live.module.js';
import { MachineMetric } from '../telemetry/machine-metric.entity.js';
import { Machine } from './machine.entity.js';
import { MachinesController } from './machines.controller.js';
import { MachinesService } from './machines.service.js';
import { MetricsHistoryService } from './metrics-history.service.js';

@Module({
  // We use the MachineMetric entity directly instead of importing TelemetryModule.
  // TelemetryModule already imports this module, so that would be a circular import.
  imports: [TypeOrmModule.forFeature([Machine, MachineMetric]), LiveModule],
  controllers: [MachinesController],
  providers: [MachinesService, MetricsHistoryService],
  exports: [MachinesService], // other modules may use this service
})
export class MachinesModule {}
