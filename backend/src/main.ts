import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import type { Env } from './config/env.js';
import { SocketIoAdapter } from './live/socket-io.adapter.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  // All REST addresses start with /api.
  app.setGlobalPrefix('api');

  // Checks incoming data against the DTO classes.
  // Unknown fields are rejected, and valid data becomes a DTO object.
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );

  // CORS: browsers only let our frontend read the responses.
  const frontendUrl = config.get('FRONTEND_URL', { infer: true });
  app.enableCors({ origin: frontendUrl });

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
