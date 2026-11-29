import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiKeyGuard } from './api-key.guard.js';
import { TelemetryDto } from './telemetry.dto.js';
import { TelemetryService } from './telemetry.service.js';

@Controller('telemetry')
export class TelemetryController {
  constructor(private readonly telemetryService: TelemetryService) {}

  // POST /api/telemetry
  // 204 = success without a response body
  @Post()
  @HttpCode(204)
  @UseGuards(ApiKeyGuard)
  receive(@Body() body: TelemetryDto): void {
    this.telemetryService.process(body.readings);
  }
}
