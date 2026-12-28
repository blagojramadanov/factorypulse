import { ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import helmet from 'helmet';

// Settings for all HTTP requests. Used by main.ts and by the tests,
// so the tests check exactly the settings of the real backend.
export function setupApp(app: INestApplication, frontendUrl: string): void {
  // All REST addresses start with /api.
  app.setGlobalPrefix('api');

  // Security headers, for example "nosniff" and "do not show this in a frame".
  // It also removes the header "X-Powered-By: Express".
  // HTTPS is handled by the hosting platform, so we do not send HSTS here.
  app.use(helmet({ strictTransportSecurity: false }));

  // Checks incoming data against the DTO classes.
  // Unknown fields are rejected, and valid data becomes a DTO object.
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );

  // CORS: browsers only let our frontend read the responses.
  app.enableCors({ origin: frontendUrl });
}
