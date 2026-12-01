import type { AddressInfo } from 'node:net';
import { BadRequestException, Module } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { io } from 'socket.io-client';
import type { Socket } from 'socket.io-client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AlarmsService } from '../src/alarms/alarms.service.js';
import type { LiveGateway } from '../src/live/live.gateway.js';
import { LiveModule } from '../src/live/live.module.js';
import { LiveService, SEND_INTERVAL_MS } from '../src/live/live.service.js';
import type { MachineUpdate } from '../src/live/live.service.js';
import { SocketIoAdapter } from '../src/live/socket-io.adapter.js';
import type { MachinesService } from '../src/machines/machines.service.js';
import type { MetricsService } from '../src/telemetry/metrics.service.js';
import type { ReadingDto } from '../src/telemetry/telemetry.dto.js';
import { TelemetryService } from '../src/telemetry/telemetry.service.js';

function createReading(changes: Partial<ReadingDto> = {}): ReadingDto {
  return {
    machineId: 'M-01',
    status: 'running',
    temperature: 60,
    speed: 12,
    partsProduced: 1,
    scrapParts: 0,
    ...changes,
  };
}

describe('LiveService', () => {
  const now = '2026-01-01T10:00:00.000Z';
  let sendMachineUpdates: ReturnType<typeof vi.fn<(updates: MachineUpdate[]) => void>>;
  let service: LiveService;

  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(now) });
    sendMachineUpdates = vi.fn<(updates: MachineUpdate[]) => void>();
    service = new LiveService({ sendMachineUpdates } as unknown as LiveGateway);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('sends the first update immediately, as one list with only the needed fields', () => {
    service.update([createReading(), createReading({ machineId: 'M-02' })], new Date());

    const state = { status: 'running', temperature: 60, speed: 12, updatedAt: now };
    expect(sendMachineUpdates.mock.calls).toEqual([
      [
        [
          { machineId: 'M-01', ...state },
          { machineId: 'M-02', ...state },
        ],
      ],
    ]);
    expect(service.getState('M-01')).toEqual(state);
    expect(service.getState('M-03')).toBeNull();
  });

  it('sends at most once per second and keeps the newest values', () => {
    service.update([createReading({ temperature: 60 })], new Date());
    service.update([createReading({ temperature: 61 })], new Date());
    service.update([createReading({ machineId: 'M-02' })], new Date());
    vi.advanceTimersByTime(SEND_INTERVAL_MS - 5);
    service.update([createReading({ temperature: 62 })], new Date());
    expect(sendMachineUpdates).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(5);
    expect(sendMachineUpdates).toHaveBeenCalledTimes(2);
    expect(sendMachineUpdates.mock.calls[1]?.[0]).toMatchObject([
      { machineId: 'M-01', temperature: 62 },
      { machineId: 'M-02', temperature: 60 },
    ]);

    // The delayed event also starts a new one-second wait.
    service.update([createReading({ temperature: 63 })], new Date());
    vi.advanceTimersByTime(SEND_INTERVAL_MS - 1);
    expect(sendMachineUpdates).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(1);
    expect(sendMachineUpdates).toHaveBeenCalledTimes(3);
  });

  it('sends nothing without new data and sends immediately after a break', () => {
    service.update([createReading()], new Date());
    vi.advanceTimersByTime(SEND_INTERVAL_MS * 3);
    expect(sendMachineUpdates).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);

    service.update([createReading()], new Date());
    expect(sendMachineUpdates).toHaveBeenCalledTimes(2);
  });

  it('stops the timer on shutdown', () => {
    service.update([createReading()], new Date());
    expect(vi.getTimerCount()).toBe(1);

    service.onApplicationShutdown();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('TelemetryService', () => {
  const add = vi.fn();
  const update = vi.fn();
  const checkReadings = vi.fn();
  const service = new TelemetryService(
    { findById: (id: string) => (id === 'M-01' ? {} : undefined) } as unknown as MachinesService,
    { add } as unknown as MetricsService,
    { update } as unknown as LiveService,
    { checkReadings } as unknown as AlarmsService,
  );

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('passes valid readings on with the same time', () => {
    const readings = [createReading()];
    service.process(readings);

    expect(update).toHaveBeenCalledExactlyOnceWith(readings, expect.any(Date));
    expect(add.mock.calls).toEqual(update.mock.calls);
    expect(checkReadings.mock.calls).toEqual(update.mock.calls);
  });

  it.each([
    ['an unknown machine', createReading({ machineId: 'M-99' })],
    ['more scrap than parts', createReading({ scrapParts: 2 })],
  ])('passes nothing on if one reading has %s', (_name, invalidReading) => {
    expect(() => service.process([createReading(), invalidReading])).toThrow(BadRequestException);

    expect(add).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
    expect(checkReadings).not.toHaveBeenCalled();
  });
});

@Module({ imports: [LiveModule] })
class LiveTestModule {}

// Uses a real server and client, but no .env file and no database.
describe.each(['websocket', 'polling'])('Socket.IO connection (%s)', (transport) => {
  const frontendUrl = 'http://localhost:3000';
  let app: INestApplication;
  let backendUrl: string;
  let client: Socket | undefined;

  beforeAll(async () => {
    app = await NestFactory.create(LiveTestModule, { logger: false });
    app.useWebSocketAdapter(new SocketIoAdapter(app, frontendUrl));
    await app.listen(0, '127.0.0.1'); // 0 = any free port
    const { port } = app.getHttpServer().address() as AddressInfo;
    backendUrl = `http://127.0.0.1:${port}`;
  });

  afterEach(() => {
    client?.disconnect();
  });

  afterAll(async () => {
    await app.close();
  });

  function createClient(origin?: string): Socket {
    client = io(backendUrl, {
      transports: [transport],
      extraHeaders: origin ? { origin } : {},
      reconnection: false,
      forceNew: true,
      autoConnect: false,
    });
    return client;
  }

  function connect(socket: Socket): Promise<'connected' | 'rejected'> {
    return new Promise((resolve) => {
      socket.once('connect', () => resolve('connected'));
      socket.once('connect_error', () => resolve('rejected'));
      socket.connect();
    });
  }

  it('lets our frontend connect and sends it live data', async () => {
    const socket = createClient(frontendUrl);
    const received = new Promise((resolve) => socket.once('machine:update', resolve));
    expect(await connect(socket)).toBe('connected');

    app.get(LiveService).update([createReading()], new Date('2026-01-01T10:00:00Z'));

    expect(await received).toEqual([
      {
        machineId: 'M-01',
        status: 'running',
        temperature: 60,
        speed: 12,
        updatedAt: '2026-01-01T10:00:00.000Z',
      },
    ]);
  });

  it('lets clients without an origin connect', async () => {
    expect(await connect(createClient())).toBe('connected');
  });

  it('rejects other websites', async () => {
    expect(await connect(createClient('http://evil.example'))).toBe('rejected');
  });
});
