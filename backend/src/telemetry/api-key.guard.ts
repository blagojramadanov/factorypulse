import { createHash, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';

// Only lets requests with the correct x-api-key header through.
@Injectable()
export class ApiKeyGuard implements CanActivate {
  private readonly expectedHash: Buffer;

  constructor(config: ConfigService<Env, true>) {
    this.expectedHash = hash(config.get('TELEMETRY_API_KEY', { infer: true }));
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<IncomingMessage>();
    const apiKey = request.headers['x-api-key'];

    // A normal comparison (===) can stop at the first difference, so its
    // duration could reveal parts of the key. timingSafeEqual prevents this.
    // It needs values of equal length, so we compare hashes of the keys.
    if (typeof apiKey !== 'string' || !timingSafeEqual(hash(apiKey), this.expectedHash)) {
      throw new UnauthorizedException('Invalid or missing API key');
    }

    return true;
  }
}

function hash(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}
