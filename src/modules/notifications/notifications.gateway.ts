import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Logger, Injectable } from '@nestjs/common';

@Injectable()
@WebSocketGateway({
  cors: {
    origin: '*', // Be more restrictive in production
  },
})
export class NotificationsGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(NotificationsGateway.name);
  private isEnabled = false;

  constructor(
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
  ) {
    this.isEnabled = this.configService.get<string>('ENABLE_SOCKETS') === 'true';
  }

  async handleConnection(client: Socket) {
    if (!this.isEnabled) {
      this.logger.debug('Socket connections are disabled. Disconnecting client.');
      client.disconnect();
      return;
    }

    try {
      const authHeader = client.handshake.headers.authorization;
      const token = authHeader?.split(' ')[1] || (client.handshake.auth?.token as string);

      if (!token) {
        throw new Error('No token provided');
      }

      const payload = this.jwtService.verify(token, {
        secret: this.configService.get<string>('jwt.access.secret'),
      });

      // Join a user-specific room
      const room = `user_${payload.sub}`;
      client.join(room);
      this.logger.log(`Client connected and joined room: ${room}`);
    } catch (error) {
      this.logger.error(`Unauthorized socket connection attempt: ${error.message}`);
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    if (this.isEnabled) {
      this.logger.log(`Client disconnected: ${client.id}`);
    }
  }

  emitToUser(userId: number, event: string, payload: any) {
    if (this.isEnabled) {
      this.server.to(`user_${userId}`).emit(event, payload);
    }
  }
}
