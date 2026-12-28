import type { IncomingMessage } from 'node:http';
import { ExecutionContext, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { InjectThrottlerOptions, InjectThrottlerStorage, ThrottlerGuard } from '@nestjs/throttler';
import type { ThrottlerModuleOptions, ThrottlerStorage } from '@nestjs/throttler';
import { createApiKeyCheck } from '../config/api-key.js';
import type { Env } from '../config/env.js';

// Limits how many requests one visitor (IP address) can send per minute and endpoint.
// Above the limit, the answer is 429 (Too Many Requests).
// The counting itself is done by ThrottlerGuard from @nestjs/throttler.
@Injectable()
export class RateLimitGuard extends ThrottlerGuard {
  private readonly isCorrectKey: (value: unknown) => boolean;
  private readonly clientIpHeader: string | undefined;

  constructor(
    @InjectThrottlerOptions() options: ThrottlerModuleOptions,
    @InjectThrottlerStorage() storage: ThrottlerStorage,
    reflector: Reflector,
    config: ConfigService<Env, true>,
  ) {
    super(options, storage, reflector);
    this.isCorrectKey = createApiKeyCheck(config.get('TELEMETRY_API_KEY', { infer: true }));
    this.clientIpHeader = config.get('CLIENT_IP_HEADER', { infer: true });
  }

  // The simulator sends data every second and must never be blocked. It is recognised
  // by its API key. Requests with a wrong key are counted, so nobody can try many keys.
  protected override async shouldSkip(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<IncomingMessage>();
    return this.isCorrectKey(request.headers['x-api-key']);
  }

  // Behind a proxy, the connection always comes from the proxy, so all visitors would
  // share one limit. The proxy writes the real address into a header.
  protected override async getTracker(request: IncomingMessage): Promise<string> {
    const headerValue = this.clientIpHeader ? request.headers[this.clientIpHeader] : undefined;
    if (typeof headerValue === 'string' && headerValue !== '') return headerValue;
    return request.socket.remoteAddress ?? 'unknown';
  }
}
