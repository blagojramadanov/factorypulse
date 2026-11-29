import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import type { Env } from './config/env.js';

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
  app.enableCors({ origin: config.get('FRONTEND_URL', { infer: true }) });

  // Lets NestJS clean up before it stops, for example close database connections.
  app.enableShutdownHooks();

  const port = config.get('PORT', { infer: true });
  await app.listen(port);
  new Logger('Bootstrap').log(`Backend is running on port ${port}`);
}

await bootstrap();
