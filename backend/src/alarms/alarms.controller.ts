import { Controller, Get, HttpCode, Param, Post, Query, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { OriginGuard } from '../config/origin.guard.js';
import type { Page } from '../config/page.js';
import type { AlarmWithCounts } from './alarm-counts.js';
import type { AlarmEvent } from './alarm-event.entity.js';
import { AlarmQueriesService } from './alarm-queries.service.js';
import { AlarmEventsQueryDto, AlarmIdDto, AlarmsQueryDto } from './alarms.dto.js';
import { AlarmsService } from './alarms.service.js';

@Controller('alarms')
export class AlarmsController {
  constructor(
    private readonly alarmsService: AlarmsService,
    private readonly alarmQueries: AlarmQueriesService,
  ) {}

  // GET /api/alarms?page=1&pageSize=10&status=closed
  @Get()
  findPage(@Query() query: AlarmsQueryDto): Promise<Page<AlarmWithCounts>> {
    return this.alarmQueries.findPage(query);
  }

  // GET /api/alarms/open
  @Get('open')
  findOpen(): Promise<AlarmWithCounts[]> {
    return this.alarmQueries.findOpen();
  }

  // GET /api/alarms/1/events?kind=main
  @Get(':id/events')
  findEvents(
    @Param() params: AlarmIdDto,
    @Query() query: AlarmEventsQueryDto,
  ): Promise<Page<AlarmEvent>> {
    return this.alarmQueries.findEvents(params.id, query);
  }

  // POST /api/alarms/1/acknowledge
  // Acknowledging an alarm twice is safe: the second request changes nothing.
  // This is the only endpoint where visitors change data, so its limit is stricter.
  @Post(':id/acknowledge')
  @HttpCode(200)
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @UseGuards(OriginGuard)
  acknowledge(@Param() params: AlarmIdDto): Promise<AlarmWithCounts> {
    return this.alarmsService.acknowledge(params.id);
  }
}
