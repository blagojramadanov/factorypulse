import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AlarmsModule } from './alarms/alarms.module.js';
import { createDatabaseOptions } from './config/database.js';
import { validateEnv } from './config/env.js';
import { HealthModule } from './health/health.module.js';
import { OeeModule } from './oee/oee.module.js';
import { RateLimitModule } from './rate-limit/rate-limit.module.js';
import { TelemetryModule } from './telemetry/telemetry.module.js';

@Module({
  imports: [
    // Loads the .env file and makes the checked settings available everywhere.
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: createDatabaseOptions,
    }),
    ScheduleModule.forRoot(), // needed for @Interval()
    RateLimitModule,
    HealthModule,
    AlarmsModule,
    OeeModule,
    TelemetryModule,
  ],
})
export class AppModule {}
