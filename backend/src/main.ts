import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import type { Env } from './config/env.js';
import { setupApp } from './config/setup-app.js';
import { SocketIoAdapter } from './live/socket-io.adapter.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  const frontendUrl = config.get('FRONTEND_URL', { infer: true });
  setupApp(app, frontendUrl);

  // Live data uses the same CORS rule, plus an origin check for WebSocket connections.
  app.useWebSocketAdapter(new SocketIoAdapter(app, frontendUrl));

  // Lets NestJS clean up before it stops, for example close database connections.
  app.enableShutdownHooks();

  const port = config.get('PORT', { infer: true });
  const host = config.get('HOST', { infer: true });
  // Without HOST, Node.js listens on all addresses (IPv4 and IPv6), as before.
  if (host) {
    await app.listen(port, host);
  } else {
    await app.listen(port);
  }
  new Logger('Bootstrap').log(`Backend is running on ${host ?? 'all addresses'}, port ${port}`);
}

await bootstrap();
