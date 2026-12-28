import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LiveModule } from '../live/live.module.js';
import { MachinesModule } from '../machines/machines.module.js';
import { AlarmEvent } from './alarm-event.entity.js';
import { AlarmQueriesService } from './alarm-queries.service.js';
import { Alarm } from './alarm.entity.js';
import { AlarmsController } from './alarms.controller.js';
import { AlarmsService } from './alarms.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Alarm, AlarmEvent]), MachinesModule, LiveModule],
  controllers: [AlarmsController],
  providers: [AlarmsService, AlarmQueriesService],
  exports: [AlarmsService],
})
export class AlarmsModule {}
