import type { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { Server, ServerOptions } from 'socket.io';
import { isAllowedOrigin } from '../config/origin.js';

// Sets up Socket.IO so that only websites from our frontend can connect.
export class SocketIoAdapter extends IoAdapter {
  constructor(
    app: INestApplicationContext,
    private readonly frontendUrl: string,
  ) {
    super(app);
  }

  override createIOServer(port: number, options?: ServerOptions): Server {
    return super.createIOServer(port, {
      ...options,

      // Socket.IO can use normal HTTP requests (long-polling) or WebSocket.
      // CORS covers the HTTP requests, but not WebSocket connections.
      cors: { origin: this.frontendUrl },

      // So we also check the origin of every new connection ourselves.
      allowRequest: (request, callback) => {
        callback(null, isAllowedOrigin(request.headers.origin, this.frontendUrl));
      },
    } as ServerOptions);
  }
}
