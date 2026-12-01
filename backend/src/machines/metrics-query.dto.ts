import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

// Query of GET /api/machines/:id/metrics?minutes=60
export class MetricsQueryDto {
  // Query values arrive as text, so "60" is first converted to the number 60.
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1440) // 24 hours
  minutes: number = 60; // used if the query does not contain "minutes"
}
