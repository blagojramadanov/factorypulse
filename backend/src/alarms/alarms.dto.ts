import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

// Query of GET /api/alarms?limit=50
export class AlarmsQueryDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit: number = 50; // only for closed alarms, open alarms are always included
}

// The ID in POST /api/alarms/:id/acknowledge
export class AlarmIdDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2_147_483_647) // largest "integer" in PostgreSQL
  id: number;
}
