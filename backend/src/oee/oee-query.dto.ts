import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

// Query of GET /api/oee?minutes=480 and GET /api/machines/:id/oee?minutes=480
export class OeeQueryDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1440) // 24 hours
  minutes: number = 480; // 8 hours = a typical shift length
}
