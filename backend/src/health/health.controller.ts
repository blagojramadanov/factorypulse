import { Controller, Get, Logger, ServiceUnavailableException } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(private readonly dataSource: DataSource) {}

  // GET /api/health
  @Get()
  async check() {
    try {
      await this.dataSource.query('SELECT 1');
    } catch (error) {
      // Details are only logged on the server, not sent to the client.
      // Some connection errors have an empty message, so we log the stack.
      this.logger.error(
        'Database check failed',
        error instanceof Error ? error.stack : String(error),
      );
      throw new ServiceUnavailableException({ status: 'error', database: 'disconnected' });
    }

    return { status: 'ok', database: 'connected' };
  }
}
