import type { AddressInfo } from 'node:net';
import { Global, Module } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AlarmQueriesService } from '../src/alarms/alarm-queries.service.js';
import { AlarmsController } from '../src/alarms/alarms.controller.js';
import { AlarmsService } from '../src/alarms/alarms.service.js';
import { setupApp } from '../src/config/setup-app.js';
import { RateLimitModule } from '../src/rate-limit/rate-limit.module.js';
import { TelemetryController } from '../src/telemetry/telemetry.controller.js';
import { TelemetryService } from '../src/telemetry/telemetry.service.js';

const FRONTEND_URL = 'http://localhost:3000';
const API_KEY = 'test-key';
const READING = {
  machineId: 'M-01',
  status: 'running',
  temperature: 60,
  speed: 12,
  partsProduced: 1,
  scrapParts: 0,
};

const settings: Record<string, string | undefined> = {
  FRONTEND_URL,
  TELEMETRY_API_KEY: API_KEY,
  CLIENT_IP_HEADER: 'cf-connecting-ip',
};

// In the real app, ConfigModule is global too.
@Global()
@Module({
  providers: [{ provide: ConfigService, useValue: { get: (name: string) => settings[name] } }],
  exports: [ConfigService],
})
class TestConfigModule {}

// The real controllers and guards with fake services, so no database is needed
@Module({
  imports: [TestConfigModule, RateLimitModule],
  controllers: [AlarmsController, TelemetryController],
  providers: [
    { provide: AlarmsService, useValue: { acknowledge: vi.fn(async () => ({ id: 1 })) } },
    { provide: AlarmQueriesService, useValue: { findOpen: async () => [] } },
    { provide: TelemetryService, useValue: { process: vi.fn() } },
  ],
})
class RateLimitTestModule {}

describe('rate limit and security headers', () => {
  let app: INestApplication;
  let url: string;

  // A new app for every test, so all counters start at zero
  beforeEach(async () => {
    app = await NestFactory.create(RateLimitTestModule, { logger: false });
    setupApp(app, FRONTEND_URL);
    await app.listen(0, '127.0.0.1'); // 0 = any free port
    url = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}/api`;
  });

  afterEach(async () => {
    await app.close();
  });

  // Sends the requests one after another and returns how often each status came.
  async function countStatus(times: number, send: () => Promise<Response>) {
    const counts: Record<number, number> = {};
    for (let i = 0; i < times; i++) {
      const { status } = await send();
      counts[status] = (counts[status] ?? 0) + 1;
    }
    return counts;
  }

  function acknowledge(ip: string): Promise<Response> {
    return fetch(`${url}/alarms/1/acknowledge`, {
      method: 'POST',
      headers: { origin: FRONTEND_URL, 'cf-connecting-ip': ip },
    });
  }

  function sendTelemetry(apiKey: string): Promise<Response> {
    return fetch(`${url}/telemetry`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': apiKey },
      body: JSON.stringify({ readings: [READING] }),
    });
  }

  it('allows 10 acknowledgements per minute and visitor', async () => {
    expect(await countStatus(12, () => acknowledge('203.0.113.1'))).toEqual({ 200: 10, 429: 2 });
    expect((await acknowledge('203.0.113.2')).status).toBe(200); // another visitor
  });

  it('allows 120 other requests per minute', async () => {
    expect(await countStatus(121, () => fetch(`${url}/alarms/open`))).toEqual({ 200: 120, 429: 1 });
  });

  it('lets the dashboard read a 429 answer (CORS)', async () => {
    await countStatus(10, () => acknowledge('203.0.113.1'));
    const response = await acknowledge('203.0.113.1');
    expect(response.headers.get('access-control-allow-origin')).toBe(FRONTEND_URL);
    expect(Number(response.headers.get('retry-after'))).toBeGreaterThan(0);
  });

  it('never blocks the simulator', async () => {
    expect(await countStatus(300, () => sendTelemetry(API_KEY))).toEqual({ 204: 300 });
  });

  it('limits requests with a wrong API key', async () => {
    expect(await countStatus(121, () => sendTelemetry('wrong'))).toEqual({ 401: 120, 429: 1 });
  });

  it('sends security headers and hides the framework', async () => {
    const { headers } = await fetch(`${url}/alarms/open`);
    expect(headers.get('x-content-type-options')).toBe('nosniff');
    expect(headers.get('content-security-policy')).toContain("default-src 'self'");
    expect(headers.has('x-powered-by')).toBe(false);
    expect(headers.has('strict-transport-security')).toBe(false); // see setup-app.ts
  });
});
