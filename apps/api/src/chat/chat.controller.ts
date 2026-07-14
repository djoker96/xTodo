import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ChatActor, ChatService } from './chat.service';
import { ChatGateway } from './chat.gateway';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller('chat')
export class ChatController {
  constructor(
    private readonly chatService: ChatService,
    private readonly chatGateway: ChatGateway,
  ) {}

  @Get('workspaces')
  getWorkspaces(@Request() req) {
    return this.chatService.getWorkspaces(req.user.id, !!req.user.isSuperAdmin);
  }

  @Post('workspaces')
  createWorkspace(@Body('name') name: string, @Request() req) {
    return this.chatService.createWorkspace(
      name,
      req.user.id,
      req.user.organizationId,
    );
  }

  @Post('workspaces/:id/members')
  addMember(
    @Param('id') workspaceId: string,
    @Body('email') email: string,
    @Request() req,
  ) {
    return this.chatService.addMember(workspaceId, req.user.id, email);
  }

  @Delete('workspaces/:id')
  deleteWorkspace(@Param('id') id: string, @Request() req) {
    return this.chatService.deleteWorkspace(id, req.user as ChatActor);
  }

  @Get('threads')
  getUserThreads(@Request() req) {
    return this.chatService.getUserThreads(
      req.user.id,
      !!req.user.isSuperAdmin,
    );
  }

  @Get('preferences')
  getPreferences(@Request() req) {
    return this.chatService.getChatPreferences(req.user.id);
  }

  @Patch('preferences')
  async updatePreferences(
    @Body('readReceiptsEnabled') readReceiptsEnabled: boolean,
    @Request() req,
  ) {
    const result = await this.chatService.updateChatPreferences(
      req.user.id,
      readReceiptsEnabled,
    );
    for (const threadId of result.threadIds) {
      this.chatGateway.server
        .to(threadId)
        .emit('readReceiptVisibilityChanged', {
          userId: req.user.id,
          enabled: result.readReceiptsEnabled,
        });
    }
    return {
      readReceiptsEnabled: result.readReceiptsEnabled,
      frequentEmojis: result.frequentEmojis,
    };
  }

  @Get('workspaces/:id/threads')
  getThreads(@Param('id') id: string, @Request() req) {
    return this.chatService.getThreads(
      id,
      req.user.id,
      !!req.user.isSuperAdmin,
    );
  }

  @Put('threads/:id')
  updateThread(
    @Param('id') id: string,
    @Body('title') title: string,
    @Body('icon') icon: string,
    @Request() req,
  ) {
    return this.chatService.updateThread(
      id,
      title,
      icon,
      req.user as ChatActor,
    );
  }

  @Post('threads/:id/members')
  async addThreadMember(
    @Param('id') id: string,
    @Body('userId') userId: string,
    @Request() req,
  ) {
    const member = await this.chatService.addThreadMember(
      id,
      userId,
      req.user as ChatActor,
    );
    // Notify the added user so their thread list refreshes in realtime
    this.chatGateway.server
      .to(`user_${userId}`)
      .emit('threadCreated', { threadId: id });
    return member;
  }

  @Delete('threads/:id/members/:userId')
  async removeThreadMember(
    @Param('id') id: string,
    @Param('userId') userId: string,
    @Request() req,
  ) {
    const member = await this.chatService.removeThreadMember(
      id,
      userId,
      req.user.id,
    );
    this.chatGateway.evictUserFromThread(id, userId);
    return member;
  }

  @Delete('threads/:id')
  deleteThread(@Param('id') id: string, @Request() req) {
    return this.chatService.deleteThread(id, req.user as ChatActor);
  }

  @Post('workspaces/:workspaceId/threads')
  async createThread(
    @Request() req: any,
    @Param('workspaceId') workspaceId: string,
    @Body('title') title: string,
    @Body('icon') icon?: string,
    @Body('memberIds') memberIds?: string[],
  ) {
    const thread = await this.chatService.createThread(
      workspaceId,
      title,
      icon || '',
      memberIds || [],
      req.user as ChatActor,
    );
    // Notify every member so their thread list refreshes in realtime
    const allMemberIds = Array.from(
      new Set([...thread.members.map((member) => member.userId), req.user.id]),
    );
    for (const memberId of allMemberIds) {
      this.chatGateway.server
        .to(`user_${memberId}`)
        .emit('threadCreated', thread);
    }
    return thread;
  }

  @Get('threads/:id/messages')
  async getMessages(@Param('id') threadId: string, @Request() req) {
    return this.chatService.getMessages(threadId, req.user as ChatActor);
  }

  @UseGuards(JwtAuthGuard)
  @Get('messages/:id/replies')
  async getMessageReplies(@Param('id') messageId: string, @Request() req) {
    return this.chatService.getMessageReplies(messageId, req.user as ChatActor);
  }

  @Put('threads/:id/pin')
  toggleThreadPin(@Param('id') id: string, @Request() req) {
    return this.chatService.toggleThreadPin(id, req.user as ChatActor);
  }

  @Put('messages/:id/pin')
  toggleMessagePin(@Param('id') id: string, @Request() req) {
    return this.chatService.toggleMessagePin(id, req.user as ChatActor);
  }

  @Get('workspaces/:id/search')
  searchMessages(@Param('id') id: string, @Request() req) {
    const q = req.query.q as string;
    return this.chatService.searchMessages(id, q || '', req.user as ChatActor);
  }

  @Post('threads/:id/tasks')
  linkTaskToThread(
    @Param('id') id: string,
    @Body('taskId') taskId: string,
    @Request() req,
  ) {
    return this.chatService.linkTaskToThread(id, taskId, req.user as ChatActor);
  }
}
