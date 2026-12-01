import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AlarmsModule } from '../alarms/alarms.module.js';
import { LiveModule } from '../live/live.module.js';
import { MachinesModule } from '../machines/machines.module.js';
import { MachineMetric } from './machine-metric.entity.js';
import { MetricsService } from './metrics.service.js';
import { TelemetryController } from './telemetry.controller.js';
import { TelemetryService } from './telemetry.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([MachineMetric]), MachinesModule, LiveModule, AlarmsModule],
  controllers: [TelemetryController],
  providers: [TelemetryService, MetricsService],
})
export class TelemetryModule {}
