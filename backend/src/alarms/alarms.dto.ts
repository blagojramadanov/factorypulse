import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsISO8601, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { PageQueryDto } from '../config/page.js';
import { MAX_ESCALATION_LEVEL } from './alarm-rules.js';

export const ALARM_STATUSES = ['unacknowledged', 'acknowledged', 'open', 'closed'] as const;
export type AlarmStatus = (typeof ALARM_STATUSES)[number];

export const ALARM_EVENT_KINDS = ['main', 'repeats'] as const;
export type AlarmEventKind = (typeof ALARM_EVENT_KINDS)[number];

// Query of GET /api/alarms?page=1&pageSize=10&q=fräse&status=closed
// Every filter is optional. Without a filter, the list contains all alarms.
export class AlarmsQueryDto extends PageQueryDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(50)
  q?: string; // machine name, machine ID or number of the alarm

  @IsOptional()
  @IsString()
  @MaxLength(20)
  machineId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_ESCALATION_LEVEL)
  level?: number;

  @IsOptional()
  @IsIn(ALARM_STATUSES)
  status?: AlarmStatus;

  @IsOptional()
  @IsISO8601({ strict: true }) // strict: also rejects dates such as February 30
  from?: string; // raised at this time or later

  @IsOptional()
  @IsISO8601({ strict: true })
  to?: string; // raised before this time
}

// Query of GET /api/alarms/1/events?kind=repeats&page=1&pageSize=20
export class AlarmEventsQueryDto extends PageQueryDto {
  @IsIn(ALARM_EVENT_KINDS)
  kind: AlarmEventKind = 'main';

  override pageSize: number = 20;
}

// The ID in /api/alarms/:id/...
export class AlarmIdDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2_147_483_647) // largest "integer" in PostgreSQL
  id: number;
}
