import { Controller, Get, HttpCode, Param, Post, Query, UseGuards } from '@nestjs/common';
import { OriginGuard } from '../config/origin.guard.js';
import type { Alarm } from './alarm.entity.js';
import { AlarmIdDto, AlarmsQueryDto } from './alarms.dto.js';
import { AlarmsService } from './alarms.service.js';
import type { AlarmLists } from './alarms.service.js';

@Controller('alarms')
export class AlarmsController {
  constructor(private readonly alarmsService: AlarmsService) {}

  // GET /api/alarms?limit=50
  @Get()
  findAll(@Query() query: AlarmsQueryDto): Promise<AlarmLists> {
    return this.alarmsService.findAll(query.limit);
  }

  // POST /api/alarms/1/acknowledge
  // Acknowledging an alarm twice is safe: the second request changes nothing.
  @Post(':id/acknowledge')
  @HttpCode(200)
  @UseGuards(OriginGuard)
  acknowledge(@Param() params: AlarmIdDto): Promise<Alarm> {
    return this.alarmsService.acknowledge(params.id);
  }
}
