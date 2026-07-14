import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ForbiddenException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { Prisma } from '@prisma/client';
import {
  emailAddress,
  optionalString,
  requiredString,
  uploadPath,
  uniqueStringArray,
} from '../common/validation';

const DEFAULT_FREQUENT_EMOJIS = ['👍', '❤️', '😂'];

export type ChatActor = {
  id: string;
  role: string;
  organizationId: string | null;
  isSuperAdmin: boolean;
};

@Injectable()
export class ChatService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => NotificationsService))
    private notificationsService: NotificationsService,
  ) {}

  private async requireWorkspaceAccess(workspaceId: string, actor: ChatActor) {
    const workspace = await this.prisma.chatWorkspace.findFirst({
      where: {
        id: workspaceId,
        ...(actor.isSuperAdmin
          ? {}
          : {
              organizationId: actor.organizationId,
              members: { some: { userId: actor.id } },
            }),
      },
      select: { id: true, organizationId: true },
    });
    if (!workspace) throw new NotFoundException('Workspace not found');
    return workspace;
  }

  async requireThreadAccess(threadId: string, actor: ChatActor) {
    const thread = await this.prisma.chatThread.findFirst({
      where: {
        id: threadId,
        deletedAt: null,
        ...(actor.isSuperAdmin
          ? {}
          : {
              workspace: { organizationId: actor.organizationId },
              members: { some: { userId: actor.id } },
            }),
      },
      select: {
        id: true,
        workspaceId: true,
        creatorId: true,
        workspace: { select: { organizationId: true } },
      },
    });
    if (!thread) throw new NotFoundException('Thread not found');
    return thread;
  }

  private async requireMessageAccess(messageId: string, actor: ChatActor) {
    const message = await this.prisma.chatMessage.findFirst({
      where: {
        id: messageId,
        ...(actor.isSuperAdmin
          ? {}
          : {
              thread: {
                workspace: { organizationId: actor.organizationId },
                members: { some: { userId: actor.id } },
              },
            }),
      },
      select: { id: true, threadId: true, userId: true, reactions: true },
    });
    if (!message) throw new NotFoundException('Message not found');
    return message;
  }

  private frequentEmojis(usage: unknown): string[] {
    const counts =
      usage && typeof usage === 'object' && !Array.isArray(usage)
        ? (usage as Record<string, unknown>)
        : {};
    const ranked = Object.entries(counts)
      .filter(
        (entry): entry is [string, number] =>
          typeof entry[1] === 'number' && entry[1] > 0,
      )
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([emoji]) => emoji);
    return [...new Set([...ranked, ...DEFAULT_FREQUENT_EMOJIS])].slice(0, 3);
  }

  private filterReadReceipts(threads: any[], requesterEnabled: boolean) {
    return threads.map((thread) => ({
      ...thread,
      members: thread.members.map((member: any) => {
        const { readReceiptsEnabled, ...safeUser } = member.user;
        return {
          ...member,
          lastReadMessageId:
            requesterEnabled && readReceiptsEnabled
              ? member.lastReadMessageId
              : null,
          user: safeUser,
        };
      }),
    }));
  }

  async getChatPreferences(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { readReceiptsEnabled: true, emojiUsage: true },
    });
    if (!user) throw new NotFoundException('User not found');
    return {
      readReceiptsEnabled: user.readReceiptsEnabled,
      frequentEmojis: this.frequentEmojis(user.emojiUsage),
    };
  }

  async updateChatPreferences(userId: string, readReceiptsEnabled: boolean) {
    if (typeof readReceiptsEnabled !== 'boolean') {
      throw new BadRequestException('readReceiptsEnabled must be a boolean');
    }
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { readReceiptsEnabled },
      select: {
        readReceiptsEnabled: true,
        emojiUsage: true,
        chatThreads: { select: { threadId: true } },
      },
    });
    return {
      readReceiptsEnabled: user.readReceiptsEnabled,
      frequentEmojis: this.frequentEmojis(user.emojiUsage),
      threadIds: user.chatThreads.map((membership) => membership.threadId),
    };
  }

  async getWorkspaces(userId: string, isSuperAdmin = false) {
    return this.prisma.chatWorkspace.findMany({
      where: isSuperAdmin
        ? {}
        : {
            members: {
              some: { userId },
            },
          },
      include: {
        threads: { where: { deletedAt: null } },
        members: {
          where: { userId, user: { isSuperAdmin: false } },
        },
      },
    });
  }

  async createWorkspace(name: string, userId: string, organizationId: string) {
    if (!organizationId)
      throw new BadRequestException('Tài khoản phải thuộc một công ty');
    const safeName = requiredString(name, 'Tên workspace', 200);
    return this.prisma.chatWorkspace.create({
      data: {
        name: safeName,
        organizationId,
        members: {
          create: {
            userId,
            role: 'ADMIN',
          },
        },
      },
    });
  }

  async addMember(
    workspaceId: string,
    adminUserId: string,
    memberEmail: string,
  ) {
    const email = emailAddress(memberEmail);
    // verify admin status
    const adminMembership = await this.prisma.chatWorkspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: adminUserId } },
    });
    if (!adminMembership || adminMembership.role !== 'ADMIN') {
      throw new NotFoundException('Only admins can add members to workspace');
    }

    // Chỉ thêm được user CÙNG công ty với workspace (chặn kéo user công ty khác qua email).
    // Không tiết lộ user tồn tại ở công ty khác → cùng thông báo "User not found".
    const workspace = await this.prisma.chatWorkspace.findUnique({
      where: { id: workspaceId },
      select: { organizationId: true },
    });
    const newMember = await this.prisma.user.findUnique({ where: { email } });
    if (
      !newMember ||
      newMember.status !== 'ACTIVE' ||
      newMember.isSuperAdmin ||
      newMember.organizationId !== workspace?.organizationId
    ) {
      throw new NotFoundException('User not found');
    }

    return this.prisma.chatWorkspaceMember.upsert({
      where: { workspaceId_userId: { workspaceId, userId: newMember.id } },
      update: {},
      create: {
        workspaceId,
        userId: newMember.id,
        role: 'MEMBER',
      },
    });
  }

  private async deleteThreadsPermanently(
    tx: Prisma.TransactionClient,
    threadIds: string[],
  ) {
    if (!threadIds.length) return;
    const messages = await tx.chatMessage.findMany({
      where: { threadId: { in: threadIds } },
      select: { id: true },
    });
    const messageIds = messages.map(({ id }) => id);
    if (messageIds.length) {
      await tx.chatMessage.updateMany({
        where: { parentId: { in: messageIds }, id: { notIn: messageIds } },
        data: { parentId: null },
      });
      await tx.chatMessage.updateMany({
        where: {
          quotedMessageId: { in: messageIds },
          id: { notIn: messageIds },
        },
        data: { quotedMessageId: null },
      });
      await tx.reminder.deleteMany({
        where: { messageId: { in: messageIds } },
      });
      await tx.chatAttachment.deleteMany({
        where: { messageId: { in: messageIds } },
      });
      await tx.mention.deleteMany({ where: { messageId: { in: messageIds } } });
      await tx.chatMessage.deleteMany({ where: { id: { in: messageIds } } });
    }
    await tx.reminder.deleteMany({ where: { threadId: { in: threadIds } } });
    await tx.taskThreadLink.deleteMany({
      where: { threadId: { in: threadIds } },
    });
    await tx.chatThreadMember.deleteMany({
      where: { threadId: { in: threadIds } },
    });
    await tx.chatThread.deleteMany({ where: { id: { in: threadIds } } });
  }

  async deleteWorkspace(workspaceId: string, actor: ChatActor) {
    await this.requireWorkspaceAccess(workspaceId, actor);
    const adminMembership = await this.prisma.chatWorkspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: actor.id } },
    });
    if (!actor.isSuperAdmin && adminMembership?.role !== 'ADMIN') {
      throw new NotFoundException('Unauthorized to delete workspace');
    }

    return this.prisma.$transaction(async (tx) => {
      const threads = await tx.chatThread.findMany({
        where: { workspaceId },
        select: { id: true },
      });
      await this.deleteThreadsPermanently(
        tx,
        threads.map(({ id }) => id),
      );
      await tx.chatWorkspaceMember.deleteMany({ where: { workspaceId } });
      return tx.chatWorkspace.delete({ where: { id: workspaceId } });
    });
  }

  // User thường chỉ thấy luồng đã tham gia; super admin thấy mọi luồng mà
  // không cần (và không được tạo) membership.
  async getUserThreads(userId: string, isSuperAdmin = false) {
    const [requester, threads] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { readReceiptsEnabled: true },
      }),
      this.prisma.chatThread.findMany({
        where: {
          deletedAt: null,
          ...(isSuperAdmin
            ? {}
            : {
                members: {
                  some: { userId },
                },
              }),
        },
        include: {
          members: {
            where: { user: { isSuperAdmin: false } },
            select: {
              userId: true,
              lastReadMessageId: true,
              user: {
                select: {
                  fullName: true,
                  avatarUrl: true,
                  readReceiptsEnabled: true,
                },
              },
            },
          },
        },
        orderBy: [{ isPinned: 'desc' }, { updatedAt: 'desc' }],
      }),
    ]);
    return this.filterReadReceipts(
      threads,
      requester?.readReceiptsEnabled ?? false,
    );
  }

  async getThreads(workspaceId: string, userId: string, isSuperAdmin = false) {
    const [requester, threads] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { readReceiptsEnabled: true },
      }),
      this.prisma.chatThread.findMany({
        where: {
          workspaceId,
          deletedAt: null,
          ...(isSuperAdmin
            ? {}
            : {
                members: {
                  some: { userId },
                },
              }),
        },
        include: {
          members: {
            where: { user: { isSuperAdmin: false } },
            select: {
              userId: true,
              lastReadMessageId: true,
              user: {
                select: {
                  fullName: true,
                  avatarUrl: true,
                  readReceiptsEnabled: true,
                },
              },
            },
          },
        },
        orderBy: [{ isPinned: 'desc' }, { updatedAt: 'desc' }],
      }),
    ]);
    return this.filterReadReceipts(
      threads,
      requester?.readReceiptsEnabled ?? false,
    );
  }

  async updateThread(
    id: string,
    title: string,
    icon: string,
    actor: ChatActor,
  ) {
    await this.requireThreadAccess(id, actor);
    const safeTitle = requiredString(title, 'Tên luồng', 200);
    const safeIcon = optionalString(icon, 'Biểu tượng', 32) ?? '';
    return this.prisma.chatThread.update({
      where: { id },
      data: { title: safeTitle, icon: safeIcon },
    });
  }

  async addThreadMember(
    threadId: string,
    userIdToAdd: string,
    actor: ChatActor,
  ) {
    const thread = await this.requireThreadAccess(threadId, actor);
    const user = await this.prisma.user.findFirst({
      where: {
        id: userIdToAdd,
        isSuperAdmin: false,
        organizationId: thread.workspace.organizationId,
      },
      select: { id: true },
    });
    if (!user) throw new NotFoundException('User not found');
    await this.prisma.chatWorkspaceMember.upsert({
      where: {
        workspaceId_userId: {
          workspaceId: thread.workspaceId,
          userId: userIdToAdd,
        },
      },
      update: {},
      create: { workspaceId: thread.workspaceId, userId: userIdToAdd },
    });
    return this.prisma.chatThreadMember.upsert({
      where: { threadId_userId: { threadId, userId: userIdToAdd } },
      update: {},
      create: { threadId, userId: userIdToAdd },
    });
  }

  async removeThreadMember(
    threadId: string,
    userIdToRemove: string,
    requesterId: string,
  ) {
    const requester = await this.prisma.user.findUnique({
      where: { id: requesterId },
    });
    if (!requester) throw new NotFoundException('User not found');
    const actor: ChatActor = {
      id: requester.id,
      role: requester.role,
      organizationId: requester.organizationId,
      isSuperAdmin: requester.isSuperAdmin,
    };
    const thread = await this.requireThreadAccess(threadId, actor);

    // Users can remove themselves, but to remove OTHERS, they must be the thread creator or an admin
    if (userIdToRemove !== requesterId) {
      const isAdmin = requester.role === 'ADMIN' || requester.isSuperAdmin;
      if (thread.creatorId !== requesterId && !isAdmin) {
        throw new ForbiddenException(
          'Chỉ người tạo luồng mới có quyền xóa thành viên khác khỏi luồng.',
        );
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const member = await tx.chatThreadMember.delete({
        where: { threadId_userId: { threadId, userId: userIdToRemove } },
      });
      await tx.reminder.updateMany({
        where: { userId: userIdToRemove, threadId, isActive: true },
        data: { isActive: false },
      });
      return member;
    });
  }

  async createThread(
    workspaceId: string,
    title: string,
    icon: string,
    memberIds: string[],
    actor: ChatActor,
  ) {
    const workspace = await this.requireWorkspaceAccess(workspaceId, actor);
    const safeTitle = requiredString(title, 'Tên luồng', 200);
    const safeIcon = optionalString(icon, 'Biểu tượng', 32) ?? '';
    const requestedIds = uniqueStringArray(
      [...memberIds, actor.id],
      'Thành viên',
      100,
    );
    const addableUsers = await this.prisma.user.findMany({
      where: {
        id: { in: requestedIds },
        isSuperAdmin: false,
        organizationId: workspace.organizationId,
      },
      select: { id: true },
    });
    const expectedCount = actor.isSuperAdmin
      ? requestedIds.length - 1
      : requestedIds.length;
    if (addableUsers.length !== expectedCount) {
      throw new BadRequestException(
        'Danh sách thành viên có tài khoản không hợp lệ hoặc khác công ty',
      );
    }
    await this.prisma.chatWorkspaceMember.createMany({
      data: addableUsers.map(({ id }) => ({ workspaceId, userId: id })),
      skipDuplicates: true,
    });

    return this.prisma.chatThread.create({
      data: {
        workspaceId,
        creatorId: actor.id,
        title: safeTitle,
        icon: safeIcon,
        members: {
          create: addableUsers.map(({ id }) => ({ userId: id })),
        },
      },
      include: { members: { select: { userId: true } } },
    });
  }

  async getMessages(threadId: string, actor: ChatActor) {
    await this.requireThreadAccess(threadId, actor);
    const messages = await this.prisma.chatMessage.findMany({
      where: { threadId, parentId: null }, // Only fetch top-level messages for the main chat
      include: {
        user: {
          select: { id: true, fullName: true, email: true, avatarUrl: true },
        },
        mentions: true,
        quotedMessage: {
          include: {
            user: { select: { fullName: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return messages.reverse().map((msg) => {
      if (msg.deletedAt) {
        return {
          ...msg,
          contentJson: null,
          contentText: 'This message was deleted.',
          fileUrl: null,
        };
      }
      return msg;
    });
  }

  async getMessageReplies(messageId: string, actor: ChatActor) {
    await this.requireMessageAccess(messageId, actor);
    const messages = await this.prisma.chatMessage.findMany({
      where: { parentId: messageId },
      include: {
        user: {
          select: { id: true, fullName: true, email: true, avatarUrl: true },
        },
        mentions: true,
      },
      orderBy: { createdAt: 'asc' },
      take: 200,
    });

    return messages.map((msg) => {
      if (msg.deletedAt) {
        return {
          ...msg,
          contentJson: null,
          contentText: 'This message was deleted.',
          fileUrl: null,
        };
      }
      return msg;
    });
  }

  async saveMessage(
    threadId: string,
    actor: ChatActor,
    contentJson: any,
    contentText: string,
    mentions?: string[],
    parentId?: string,
    quotedMessageId?: string,
  ) {
    await this.requireThreadAccess(threadId, actor);
    const safeContentText = requiredString(
      contentText,
      'Nội dung tin nhắn',
      20_000,
    );
    if (contentJson?.fileUrl !== undefined) {
      const fileUrl = uploadPath(contentJson.fileUrl, 'Tệp chat');
      if (!fileUrl) throw new BadRequestException('Tệp chat không hợp lệ');
      const attachment = await this.prisma.attachment.findFirst({
        where: { url: fileUrl, uploaderId: actor.id },
        select: { id: true },
      });
      if (!attachment) {
        throw new BadRequestException('Tệp chat phải là tệp do bạn tải lên');
      }
    }
    if (parentId) {
      const parent = await this.prisma.chatMessage.findFirst({
        where: { id: parentId, threadId },
      });
      if (!parent) throw new BadRequestException('Tin nhắn cha không hợp lệ');
    }
    if (quotedMessageId) {
      const quoted = await this.prisma.chatMessage.findFirst({
        where: { id: quotedMessageId, threadId },
      });
      if (!quoted)
        throw new BadRequestException('Tin nhắn trích dẫn không hợp lệ');
    }
    const requestedMentions = uniqueStringArray(
      mentions,
      'Danh sách đề cập',
      100,
    ).filter((id) => id !== actor.id);
    const validMentions = requestedMentions.length
      ? await this.prisma.chatThreadMember.findMany({
          where: { threadId, userId: { in: requestedMentions } },
          select: { userId: true },
        })
      : [];
    const mentionIds = validMentions.map(({ userId }) => userId);
    const message = await this.prisma.chatMessage.create({
      data: {
        threadId,
        userId: actor.id,
        contentJson,
        contentText: safeContentText,
        parentId,
        quotedMessageId,
        mentions:
          mentionIds.length > 0
            ? {
                create: mentionIds.map((mId) => ({ userId: mId })),
              }
            : undefined,
      },
      include: {
        user: {
          select: { id: true, fullName: true, email: true, avatarUrl: true },
        },
        mentions: true,
        thread: {
          select: { title: true },
        },
        quotedMessage: {
          include: {
            user: { select: { fullName: true } },
          },
        },
      },
    });

    if (parentId) {
      await this.prisma.chatMessage.update({
        where: { id: parentId },
        data: { replyCount: { increment: 1 } },
      });
    }

    for (const mId of mentionIds) {
      await this.notificationsService.createNotification(
        mId,
        'MENTION',
        `Đề cập trong ${message.thread.title}`,
        `${message.user.fullName} đã đề cập bạn trong luồng ${message.thread.title}`,
        message.id,
        `/chat?thread=${threadId}&msg=${message.id}`,
      );
    }

    return message;
  }

  async toggleThreadPin(id: string, actor: ChatActor) {
    await this.requireThreadAccess(id, actor);
    const thread = await this.prisma.chatThread.findUnique({ where: { id } });
    if (!thread) throw new NotFoundException('Thread not found');
    return this.prisma.chatThread.update({
      where: { id },
      data: { isPinned: !thread.isPinned },
    });
  }

  async toggleMessagePin(id: string, actor: ChatActor) {
    await this.requireMessageAccess(id, actor);
    const message = await this.prisma.chatMessage.findUnique({ where: { id } });
    if (!message) throw new NotFoundException('Message not found');
    return this.prisma.chatMessage.update({
      where: { id },
      data: { isPinned: !message.isPinned },
    });
  }

  async pinMessage(id: string, isPinned: boolean, actor: ChatActor) {
    await this.requireMessageAccess(id, actor);
    return this.prisma.chatMessage.update({
      where: { id },
      data: { isPinned },
    });
  }

  async deleteMessage(id: string, actor: ChatActor) {
    const msg = await this.requireMessageAccess(id, actor);
    if (msg.userId !== actor.id && !actor.isSuperAdmin) {
      throw new ForbiddenException('Bạn không có quyền xóa tin nhắn này');
    }

    return this.prisma.chatMessage.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async deleteThread(id: string, actor: ChatActor) {
    const thread = await this.requireThreadAccess(id, actor);
    const isAdmin = actor.role === 'ADMIN' || actor.isSuperAdmin;
    if (thread.creatorId && thread.creatorId !== actor.id && !isAdmin) {
      throw new ForbiddenException(
        'Chỉ người tạo luồng mới có quyền xóa luồng này.',
      );
    }

    return this.prisma.chatThread.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async cleanupDeletedChatData() {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    await this.prisma.$transaction(async (tx) => {
      const deletedThreads = await tx.chatThread.findMany({
        where: { deletedAt: { lte: thirtyDaysAgo } },
        select: { id: true },
      });
      await this.deleteThreadsPermanently(
        tx,
        deletedThreads.map(({ id }) => id),
      );

      const deletedMessages = await tx.chatMessage.findMany({
        where: { deletedAt: { lte: thirtyDaysAgo } },
        select: { id: true },
      });
      const messageIds = deletedMessages.map(({ id }) => id);
      if (!messageIds.length) return;
      await tx.chatMessage.updateMany({
        where: { parentId: { in: messageIds }, id: { notIn: messageIds } },
        data: { parentId: null },
      });
      await tx.chatMessage.updateMany({
        where: {
          quotedMessageId: { in: messageIds },
          id: { notIn: messageIds },
        },
        data: { quotedMessageId: null },
      });
      await tx.reminder.deleteMany({
        where: { messageId: { in: messageIds } },
      });
      await tx.chatAttachment.deleteMany({
        where: { messageId: { in: messageIds } },
      });
      await tx.mention.deleteMany({ where: { messageId: { in: messageIds } } });
      await tx.chatMessage.deleteMany({ where: { id: { in: messageIds } } });
    });
  }

  async searchMessages(workspaceId: string, query: string, actor: ChatActor) {
    await this.requireWorkspaceAccess(workspaceId, actor);
    const safeQuery = requiredString(query, 'Từ khóa', 200);
    return this.prisma.chatMessage.findMany({
      where: {
        thread: {
          workspaceId,
          ...(actor.isSuperAdmin
            ? {}
            : { members: { some: { userId: actor.id } } }),
        },
        contentText: { contains: safeQuery, mode: 'insensitive' },
      },
      include: {
        user: { select: { id: true, fullName: true } },
        thread: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async linkTaskToThread(threadId: string, taskId: string, actor: ChatActor) {
    const thread = await this.requireThreadAccess(threadId, actor);
    const task = await this.prisma.task.findFirst({
      where: { id: taskId, organizationId: thread.workspace.organizationId },
      select: { id: true },
    });
    if (!task) throw new NotFoundException('Task not found');
    return this.prisma.taskThreadLink.create({
      data: { threadId, taskId },
      include: { task: true },
    });
  }

  async toggleReaction(messageId: string, actor: ChatActor, emoji: string) {
    const message = await this.requireMessageAccess(messageId, actor);
    const userId = actor.id;
    const safeEmoji = requiredString(emoji, 'Emoji', 32);
    if (['__proto__', 'prototype', 'constructor'].includes(safeEmoji)) {
      throw new BadRequestException('Emoji không hợp lệ');
    }
    const reactions: Record<string, string[]> = Object.create(null);
    if (
      message.reactions &&
      typeof message.reactions === 'object' &&
      !Array.isArray(message.reactions)
    ) {
      for (const [key, value] of Object.entries(message.reactions)) {
        if (Array.isArray(value) && value.every((id) => typeof id === 'string'))
          reactions[key] = value;
      }
    }
    let usersWithEmoji = reactions[safeEmoji] || [];

    const added = !usersWithEmoji.includes(userId);
    if (!added) {
      usersWithEmoji = usersWithEmoji.filter((id) => id !== userId);
    } else {
      usersWithEmoji.push(userId);
    }

    if (usersWithEmoji.length === 0) {
      delete reactions[safeEmoji];
    } else {
      reactions[safeEmoji] = usersWithEmoji;
    }

    const updatedMessage = await this.prisma.chatMessage.update({
      where: { id: messageId },
      data: { reactions },
      include: {
        user: {
          select: { id: true, fullName: true, email: true },
        },
      },
    });

    let frequentEmojis = DEFAULT_FREQUENT_EMOJIS;
    if (added) {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { emojiUsage: true },
      });
      const usage =
        user?.emojiUsage &&
        typeof user.emojiUsage === 'object' &&
        !Array.isArray(user.emojiUsage)
          ? { ...(user.emojiUsage as Record<string, number>) }
          : {};
      usage[safeEmoji] = (usage[safeEmoji] || 0) + 1;
      const updatedUser = await this.prisma.user.update({
        where: { id: userId },
        data: { emojiUsage: usage },
        select: { emojiUsage: true },
      });
      frequentEmojis = this.frequentEmojis(updatedUser.emojiUsage);
    }

    return { message: updatedMessage, added, frequentEmojis };
  }

  async markThreadRead(threadId: string, actor: ChatActor, messageId: string) {
    await this.requireThreadAccess(threadId, actor);
    const userId = actor.id;
    const reader = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { readReceiptsEnabled: true, isSuperAdmin: true },
    });
    if (reader?.isSuperAdmin) return [];

    const message = await this.prisma.chatMessage.findFirst({
      where: { id: messageId, threadId },
    });
    if (!message)
      throw new BadRequestException('Tin nhắn không thuộc luồng này');
    await this.prisma.chatThreadMember.update({
      where: {
        threadId_userId: {
          threadId,
          userId,
        },
      },
      data: {
        lastReadMessageId: messageId,
        lastReadAt: new Date(),
      },
    });
    if (!reader?.readReceiptsEnabled) return [];
    const recipients = await this.prisma.chatThreadMember.findMany({
      where: {
        threadId,
        userId: { not: userId },
        user: { readReceiptsEnabled: true },
      },
      select: { userId: true },
    });
    return recipients.map((member) => member.userId);
  }
}
