import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { RateLimitGuard } from './rate-limit.guard.js';

// The dashboard needs only a few requests per minute and endpoint, so 120 is far above
// normal use. The counters are in memory: we run one process, and after a restart
// it is fine to start at zero.
@Module({
  imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }])],
  providers: [{ provide: APP_GUARD, useClass: RateLimitGuard }], // for all REST endpoints
})
export class RateLimitModule {}
