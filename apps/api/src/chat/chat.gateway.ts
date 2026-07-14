import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  WsException,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { ChatActor, ChatService } from './chat.service';
import { PrismaService } from '../prisma.service';
import { isAllowedOrigin } from '../common/cors';

type SocketJwtPayload = { sub: string; sv: number; exp: number };

@WebSocketGateway({
  cors: {
    origin: (origin, callback) => callback(null, isAllowedOrigin(origin)),
    credentials: true,
  },
})
export class ChatGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  constructor(
    private chatService: ChatService,
    private jwtService: JwtService,
    private prisma: PrismaService,
  ) {}

  afterInit(server: Server) {
    server.use(async (client, next) => {
      try {
        const cookieHeader = client.handshake.headers.cookie ?? '';
        const cookieToken = cookieHeader
          .split(';')
          .map((part) => part.trim().split('='))
          .find(([name]) => name === 'auth_token')
          ?.slice(1)
          .join('=');
        const token = client.handshake.auth?.token || cookieToken;
        if (!token) throw new Error('Missing token');

        const payload = await this.jwtService.verifyAsync<SocketJwtPayload>(
          decodeURIComponent(token),
        );
        if (!Number.isInteger(payload.sv) || !Number.isInteger(payload.exp)) {
          throw new Error('Invalid token');
        }
        const user = await this.prisma.user.findUnique({
          where: { id: payload.sub },
          select: {
            id: true,
            role: true,
            status: true,
            mustChangePassword: true,
            sessionVersion: true,
            organizationId: true,
            isSuperAdmin: true,
            organization: { select: { isActive: true } },
          },
        });
        if (
          !user ||
          user.status !== 'ACTIVE' ||
          user.mustChangePassword ||
          user.sessionVersion !== payload.sv ||
          user.organization?.isActive === false
        ) {
          throw new Error('Inactive user');
        }
        client.data.actor = {
          id: user.id,
          role: user.role,
          organizationId: user.organizationId,
          isSuperAdmin: user.isSuperAdmin,
        } satisfies ChatActor;
        client.data.sessionVersion = payload.sv;
        client.data.expiresAt = payload.exp;
        client.data.expiryTimer = setTimeout(
          () => client.disconnect(true),
          Math.max(0, payload.exp * 1_000 - Date.now()),
        );
        client.use((_event, eventNext) => {
          const now = Date.now();
          const windowStartedAt = Number(client.data.rateWindowStartedAt ?? 0);
          if (now - windowStartedAt >= 1000) {
            client.data.rateWindowStartedAt = now;
            client.data.rateCount = 0;
          }
          client.data.rateCount = Number(client.data.rateCount ?? 0) + 1;
          eventNext(
            client.data.rateCount > 50
              ? new Error('Rate limit exceeded')
              : undefined,
          );
        });
        next();
      } catch {
        next(new Error('Unauthorized'));
      }
    });
  }

  private async actor(client: Socket): Promise<ChatActor> {
    const actor = client.data.actor as ChatActor | undefined;
    const sessionVersion = client.data.sessionVersion;
    const expiresAt = client.data.expiresAt;
    if (
      !actor ||
      !Number.isInteger(sessionVersion) ||
      !Number.isInteger(expiresAt) ||
      expiresAt * 1_000 <= Date.now()
    ) {
      client.disconnect(true);
      throw new WsException('Unauthorized');
    }

    return actor;
  }

  handleConnection(client: Socket) {
    const actor = client.data.actor as ChatActor | undefined;
    if (!actor) return client.disconnect(true);
    client.join(`user_${actor.id}`);
  }

  handleDisconnect(client: Socket) {
    const expiryTimer = client.data.expiryTimer as
      ReturnType<typeof setTimeout> | undefined;
    if (expiryTimer) clearTimeout(expiryTimer);
  }

  disconnectUser(userId: string) {
    this.server?.in(`user_${userId}`).disconnectSockets(true);
  }

  disconnectOrganization(organizationId: string) {
    if (!this.server) return;
    for (const socket of this.server.sockets.sockets.values()) {
      const actor = socket.data.actor as ChatActor | undefined;
      if (actor?.organizationId === organizationId) socket.disconnect(true);
    }
  }

  evictUserFromThread(threadId: string, userId: string) {
    if (!this.server) return;
    for (const socket of this.server.sockets.sockets.values()) {
      const actor = socket.data.actor as ChatActor | undefined;
      if (actor?.id !== userId) continue;
      socket.leave(threadId);
      socket.emit('threadAccessRevoked', { threadId });
    }
  }

  @SubscribeMessage('joinThread')
  async handleJoinThread(
    @MessageBody() data: { threadId: string },
    @ConnectedSocket() client: Socket,
  ) {
    await this.chatService.requireThreadAccess(
      data.threadId,
      await this.actor(client),
    );
    client.join(data.threadId);
  }

  @SubscribeMessage('leaveThread')
  async handleLeaveThread(
    @MessageBody() data: { threadId: string },
    @ConnectedSocket() client: Socket,
  ) {
    await this.actor(client);
    client.leave(data.threadId);
  }

  @SubscribeMessage('sendMessage')
  async handleSendMessage(
    @MessageBody()
    data: {
      threadId: string;
      contentJson: any;
      contentText: string;
      mentions?: string[];
      parentId?: string;
      quotedMessageId?: string;
    },
    @ConnectedSocket() client: Socket,
  ) {
    const message = await this.chatService.saveMessage(
      data.threadId,
      await this.actor(client),
      data.contentJson,
      data.contentText,
      data.mentions,
      data.parentId,
      data.quotedMessageId,
    );

    // Broadcast to everyone in the room
    this.server.to(data.threadId).emit('newMessage', message);

    // If it's a reply, also emit a general update to refresh thread counters
    if (data.parentId) {
      this.server
        .to(data.threadId)
        .emit('messageUpdated', { id: data.parentId, replyAdded: true });
    }
  }

  @SubscribeMessage('pinMessage')
  async handlePinMessage(
    @MessageBody() data: { messageId: string; isPinned: boolean },
    @ConnectedSocket() client: Socket,
  ) {
    const message = await this.chatService.pinMessage(
      data.messageId,
      data.isPinned,
      await this.actor(client),
    );
    this.server.to(message.threadId).emit('messagePinned', message);
  }

  @SubscribeMessage('deleteMessage')
  async handleDeleteMessage(
    @MessageBody() data: { messageId: string },
    @ConnectedSocket() client: Socket,
  ) {
    const message = await this.chatService.deleteMessage(
      data.messageId,
      await this.actor(client),
    );
    if (message) {
      this.server.to(message.threadId).emit('messageDeleted', message);
    }
  }

  @SubscribeMessage('deleteThread')
  async handleDeleteThread(
    @MessageBody() data: { threadId: string },
    @ConnectedSocket() client: Socket,
  ) {
    const thread = await this.chatService.deleteThread(
      data.threadId,
      await this.actor(client),
    );
    if (thread) {
      // In a real app we might broadcast to the workspace room
      // Since we don't have workspace rooms yet, broadcast to thread room
      this.server.to(data.threadId).emit('threadDeleted', thread);
    }
  }
  @SubscribeMessage('toggleReaction')
  async handleToggleReaction(
    @MessageBody() data: { messageId: string; emoji: string },
    @ConnectedSocket() client: Socket,
  ) {
    const actor = await this.actor(client);
    const result = await this.chatService.toggleReaction(
      data.messageId,
      actor,
      data.emoji,
    );
    if (result) {
      this.server
        .to(result.message.threadId)
        .emit('messageReacted', result.message);
      if (result.added) {
        this.server
          .to(`user_${actor.id}`)
          .emit('frequentEmojisUpdated', result.frequentEmojis);
      }
    }
  }

  @SubscribeMessage('typingStarted')
  async handleTypingStarted(
    @MessageBody() data: { threadId: string },
    @ConnectedSocket() client: Socket,
  ) {
    const actor = await this.actor(client);
    await this.chatService.requireThreadAccess(data.threadId, actor);
    client
      .to(data.threadId)
      .emit('userTyping', { userId: actor.id, isTyping: true });
  }

  @SubscribeMessage('typingStopped')
  async handleTypingStopped(
    @MessageBody() data: { threadId: string },
    @ConnectedSocket() client: Socket,
  ) {
    const actor = await this.actor(client);
    await this.chatService.requireThreadAccess(data.threadId, actor);
    client
      .to(data.threadId)
      .emit('userTyping', { userId: actor.id, isTyping: false });
  }

  @SubscribeMessage('markThreadRead')
  async handleMarkThreadRead(
    @MessageBody() data: { threadId: string; messageId: string },
    @ConnectedSocket() client: Socket,
  ) {
    const actor = await this.actor(client);
    const recipients = await this.chatService.markThreadRead(
      data.threadId,
      actor,
      data.messageId,
    );
    for (const recipientId of recipients) {
      this.server.to(`user_${recipientId}`).emit('threadRead', {
        threadId: data.threadId,
        userId: actor.id,
        messageId: data.messageId,
      });
    }
  }
}
