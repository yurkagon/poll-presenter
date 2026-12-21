import { ConfigService } from '@nestjs/config';
import { OnGatewayInit, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import type { Server } from 'socket.io';

import { POLL_UPDATED } from '../../../shared/types';

@WebSocketGateway({ transports: ['websocket'] })
export class RealtimeGateway implements OnGatewayInit {
  @WebSocketServer()
  private server: Server;

  constructor(private readonly config: ConfigService) {}

  afterInit(server: Server) {
    const origins = this.config.getOrThrow<string>('CORS_ORIGINS').split(',').map(origin => origin.trim());
    server.engine.opts.allowRequest = (request, callback) => {
      const origin = request.headers.origin;
      callback(null, !origin || origins.includes(origin));
    };
  }

  notifyPollUpdated() {
    this.server.emit(POLL_UPDATED);
  }
}
