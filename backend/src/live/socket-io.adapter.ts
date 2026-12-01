import type { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { Server, ServerOptions } from 'socket.io';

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
      // Browsers set this header, and the code of a website cannot change it.
      // Scripts can leave it out or fake it, so this does not replace a login.
      allowRequest: (request, callback) => {
        const { origin } = request.headers;
        callback(null, origin === undefined || origin === this.frontendUrl);
      },
    } as ServerOptions);
  }
}
