import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import type { Server } from 'socket.io';
import type { AlarmWithCounts } from '../alarms/alarm-counts.js';
import type { MachineUpdate } from './live.service.js';

// Sends live data to all connected dashboards. It uses the same port as the REST API.
// Dashboards only listen: there are no events that clients can send to us.
// The allowed origin is set in SocketIoAdapter, because this decorator
// runs before the .env file is loaded.
@WebSocketGateway()
export class LiveGateway {
  @WebSocketServer()
  private readonly server: Server;

  // One event contains all changed machines.
  sendMachineUpdates(updates: MachineUpdate[]): void {
    this.server.emit('machine:update', updates);
  }

  // Alarms are rare and important, so they have no one-second limit.
  sendAlarmCreated(alarm: AlarmWithCounts): void {
    this.server.emit('alarm:created', alarm);
  }

  sendAlarmUpdated(alarm: AlarmWithCounts): void {
    this.server.emit('alarm:updated', alarm);
  }
}
