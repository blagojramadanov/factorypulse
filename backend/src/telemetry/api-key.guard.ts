import type { IncomingMessage } from 'node:http';
import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createApiKeyCheck } from '../config/api-key.js';
import type { Env } from '../config/env.js';

// Only lets requests with the correct x-api-key header through.
@Injectable()
export class ApiKeyGuard implements CanActivate {
  private readonly isCorrectKey: (value: unknown) => boolean;

  constructor(config: ConfigService<Env, true>) {
    this.isCorrectKey = createApiKeyCheck(config.get('TELEMETRY_API_KEY', { infer: true }));
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<IncomingMessage>();

    if (!this.isCorrectKey(request.headers['x-api-key'])) {
      throw new UnauthorizedException('Invalid or missing API key');
    }
    return true;
  }
}
