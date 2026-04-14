import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { SendMessageDto } from './dto/send-message.dto';
import { ChatService } from './chat.service';

@WebSocketGateway({
  namespace: '/chat',
  cors: { origin: process.env.CORS_ORIGIN || '*' },
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(ChatGateway.name);

  constructor(
    private readonly chatService: ChatService,
    private readonly jwtService: JwtService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const token =
        (client.handshake.auth?.token as string | undefined) ||
        extractBearer(client.handshake.headers?.authorization);
      if (!token) {
        client.disconnect(true);
        return;
      }
      const payload = await this.jwtService.verifyAsync<{ sub: string }>(token);
      const userId = payload.sub;
      client.data.userId = userId;
      const convIds = await this.chatService.listConversationIdsForUser(userId);
      for (const cid of convIds) {
        await client.join(roomName(cid));
      }
    } catch (e) {
      this.logger.warn(`WS auth failed: ${e}`);
      client.disconnect(true);
    }
  }

  /** Broadcast after HTTP or WS send so all participants in the room receive `message:new`. */
  emitMessageNew(wire: {
    _id: string;
    conversationId: string;
    senderId: string;
    text: string;
    createdAt: string;
  }): void {
    this.server.to(roomName(wire.conversationId)).emit('message:new', wire);
  }

  handleDisconnect(client: Socket) {
    client.rooms?.forEach((room) => {
      if (room !== client.id) void client.leave(room);
    });
  }

  @SubscribeMessage('joinConversation')
  async joinConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { conversationId?: string },
  ) {
    const userId = client.data.userId as string | undefined;
    if (!userId) throw new WsException('Unauthorized');
    const conversationId = body?.conversationId?.trim();
    if (!conversationId) throw new WsException('conversationId required');

    const ok = await this.chatService.verifyParticipant(userId, conversationId);
    if (!ok) throw new WsException('Forbidden');

    await client.join(roomName(conversationId));
    return { ok: true };
  }

  @SubscribeMessage('leaveConversation')
  async leaveConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { conversationId?: string },
  ) {
    const conversationId = body?.conversationId?.trim();
    if (conversationId) await client.leave(roomName(conversationId));
    return { ok: true };
  }

  @SubscribeMessage('sendMessage')
  async sendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { conversationId?: string; text?: string },
  ) {
    const userId = client.data.userId as string | undefined;
    if (!userId) throw new WsException('Unauthorized');
    const conversationId = body?.conversationId?.trim();
    const text = body?.text?.trim();
    if (!conversationId || !text) throw new WsException('conversationId and text required');

    const dto: SendMessageDto = { text };
    const message = await this.chatService.sendMessage(userId, conversationId, dto);
    const wire = this.chatService.toWireMessage(message);

    this.emitMessageNew(wire);
    return { ok: true, message: wire };
  }
}

function roomName(conversationId: string) {
  return `conv:${conversationId}`;
}

function extractBearer(authHeader: unknown): string | undefined {
  if (typeof authHeader !== 'string') return undefined;
  const m = authHeader.match(/^Bearer\s+(.+)$/i);
  return m?.[1];
}
