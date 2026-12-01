import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MachinesModule } from '../machines/machines.module.js';
import { MachineMetric } from '../telemetry/machine-metric.entity.js';
import { OeeController } from './oee.controller.js';
import { OeeService } from './oee.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([MachineMetric]), MachinesModule],
  controllers: [OeeController],
  providers: [OeeService],
})
export class OeeModule {}
