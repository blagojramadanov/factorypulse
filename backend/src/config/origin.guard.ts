import type { IncomingMessage } from 'node:http';
import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from './env.js';
import { isAllowedOrigin } from './origin.js';

// Stops other websites from changing our data through a visitor's browser.
// CORS is not enough: it stops them from reading the response,
// but a simple POST request can still reach the backend and change data.
@Injectable()
export class OriginGuard implements CanActivate {
  private readonly frontendUrl: string;

  constructor(config: ConfigService<Env, true>) {
    this.frontendUrl = config.get('FRONTEND_URL', { infer: true });
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<IncomingMessage>();

    if (!isAllowedOrigin(request.headers.origin, this.frontendUrl)) {
      throw new ForbiddenException('Origin not allowed');
    }
    return true;
  }
}
