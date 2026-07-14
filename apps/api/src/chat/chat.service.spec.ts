import { ChatService } from './chat.service';

const ACTOR = {
  id: 'u1',
  role: 'USER',
  organizationId: 'o1',
  isSuperAdmin: false,
};
const SUPER_ACTOR = {
  id: 'super-admin',
  role: 'ADMIN',
  organizationId: null,
  isSuperAdmin: true,
};

// Seam under test: ChatService threaded-reply behavior ("trả lời trong chuỗi").
// Public boundary the controller (GET messages/:id/replies) and gateway (sendMessage)
// both call. Prisma + Notifications are mocked — we observe behavior through the
// service's return values and the queries it issues, per the repo's unit-test convention.
describe('ChatService — trả lời trong chuỗi (threaded replies)', () => {
  let prisma: any;
  let notifications: any;
  let service: ChatService;

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        update: jest.fn(),
      },
      chatThread: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue({
          id: 'th1',
          workspaceId: 'ws1',
          creatorId: 'u1',
          workspace: { organizationId: 'o1' },
        }),
        create: jest.fn().mockResolvedValue({}),
      },
      chatWorkspace: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'ws1', organizationId: 'o1' }),
      },
      chatWorkspaceMember: {
        upsert: jest.fn().mockResolvedValue({}),
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      chatThreadMember: {
        findMany: jest.fn().mockResolvedValue([]),
        upsert: jest.fn().mockResolvedValue({}),
        update: jest.fn().mockResolvedValue({}),
        delete: jest.fn().mockResolvedValue({ id: 'member-1' }),
      },
      reminder: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      attachment: {
        findFirst: jest.fn().mockResolvedValue({ id: 'attachment-1' }),
      },
      chatMessage: {
        create: jest.fn().mockResolvedValue({
          id: 'reply1',
          user: { fullName: 'A' },
          thread: { title: 'T' },
        }),
        update: jest.fn().mockResolvedValue({}),
        findUnique: jest.fn(),
        findFirst: jest.fn().mockResolvedValue({
          id: 'm1',
          threadId: 'th1',
          userId: 'u1',
          reactions: {},
        }),
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    prisma.$transaction = jest.fn((callback) => callback(prisma));
    notifications = { createNotification: jest.fn() };
    service = new ChatService(prisma, notifications);
  });

  it('gửi trả lời (có parentId) thì tăng replyCount của tin nhắn cha', async () => {
    await service.saveMessage(
      'th1',
      ACTOR,
      {},
      'nội dung trả lời',
      undefined,
      'parent1',
    );
    expect(prisma.chatMessage.update).toHaveBeenCalledWith({
      where: { id: 'parent1' },
      data: { replyCount: { increment: 1 } },
    });
  });

  it('gửi tin nhắn thường (không parentId) thì KHÔNG đụng tới replyCount', async () => {
    await service.saveMessage('th1', ACTOR, {}, 'tin nhắn gốc');
    expect(prisma.chatMessage.update).not.toHaveBeenCalled();
  });

  it('từ chối gắn file chat không do người gửi tải lên', async () => {
    prisma.attachment.findFirst.mockResolvedValue(null);

    await expect(
      service.saveMessage(
        'th1',
        ACTOR,
        { fileUrl: '/uploads/foreign.png' },
        'tin nhắn có tệp',
      ),
    ).rejects.toThrow('Tệp chat phải là tệp do bạn tải lên');
    expect(prisma.chatMessage.create).not.toHaveBeenCalled();
  });

  it('vô hiệu hóa reminder của thành viên vừa bị gỡ khỏi thread', async () => {
    prisma.user.findUnique.mockResolvedValue(ACTOR);

    await service.removeThreadMember('th1', 'u2', 'u1');

    expect(prisma.reminder.updateMany).toHaveBeenCalledWith({
      where: { userId: 'u2', threadId: 'th1', isActive: true },
      data: { isActive: false },
    });
  });

  it('rollback việc gỡ thành viên nếu không thể vô hiệu hóa reminder', async () => {
    prisma.user.findUnique.mockResolvedValue(ACTOR);
    prisma.reminder.updateMany.mockRejectedValueOnce(
      new Error('database unavailable'),
    );

    await expect(service.removeThreadMember('th1', 'u2', 'u1')).rejects.toThrow(
      'database unavailable',
    );

    expect(prisma.$transaction).toHaveBeenCalled();
    expect(prisma.chatThreadMember.delete).toHaveBeenCalledWith({
      where: { threadId_userId: { threadId: 'th1', userId: 'u2' } },
    });
  });

  it('getMessageReplies: chỉ lấy con của tin nhắn cha, che nội dung trả lời đã thu hồi', async () => {
    prisma.chatMessage.findMany.mockResolvedValue([
      {
        id: 'r1',
        parentId: 'parent1',
        deletedAt: null,
        contentText: 'trả lời còn lại',
        contentJson: { t: 1 },
      },
      {
        id: 'r2',
        parentId: 'parent1',
        deletedAt: new Date(),
        contentText: 'nội dung bí mật',
        contentJson: { t: 2 },
      },
    ]);
    const replies = await service.getMessageReplies('parent1', ACTOR);

    // chỉ hỏi đúng các con của parent1
    expect(prisma.chatMessage.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { parentId: 'parent1' } }),
    );
    // trả lời chưa xóa giữ nguyên; trả lời đã thu hồi bị che (không lộ nội dung)
    expect(replies[0].contentText).toBe('trả lời còn lại');
    expect(replies[1].contentText).toBe('This message was deleted.');
    expect(replies[1].contentJson).toBeNull();
  });

  it('getMessages: luồng chính chỉ hiện tin nhắn gốc, không lẫn tin trả lời', async () => {
    await service.getMessages('th1', ACTOR);
    expect(prisma.chatMessage.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { threadId: 'th1', parentId: null } }),
    );
  });

  it('từ chối đọc luồng khi người dùng không phải thành viên cùng công ty', async () => {
    prisma.chatThread.findFirst.mockResolvedValue(null);

    await expect(service.getMessages('foreign-thread', ACTOR)).rejects.toThrow(
      'Thread not found',
    );
    expect(prisma.chatThread.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'foreign-thread',
          workspace: { organizationId: 'o1' },
          members: { some: { userId: 'u1' } },
        }),
      }),
    );
    expect(prisma.chatMessage.findMany).not.toHaveBeenCalled();
  });

  it('searchMessages chỉ trả tin nhắn từ thread mà người dùng là thành viên', async () => {
    await service.searchMessages('ws1', 'bí mật', ACTOR);

    expect(prisma.chatMessage.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          thread: {
            workspaceId: 'ws1',
            members: { some: { userId: 'u1' } },
          },
        }),
      }),
    );
  });

  it('super admin searchMessages không cần là thành viên thread', async () => {
    await service.searchMessages('ws1', 'bí mật', SUPER_ACTOR);

    expect(prisma.chatMessage.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          thread: { workspaceId: 'ws1' },
        }),
      }),
    );
  });

  it('chỉ trả read receipt khi cả người xem và người đọc đều bật', async () => {
    prisma.user.findUnique.mockResolvedValue({ readReceiptsEnabled: true });
    prisma.chatThread.findMany.mockResolvedValue([
      {
        id: 'th1',
        members: [
          {
            userId: 'u2',
            lastReadMessageId: 'm1',
            user: { fullName: 'B', readReceiptsEnabled: true },
          },
          {
            userId: 'u3',
            lastReadMessageId: 'm1',
            user: { fullName: 'C', readReceiptsEnabled: false },
          },
        ],
      },
    ]);

    const visible = await service.getUserThreads('u1');
    expect(visible[0].members[0].lastReadMessageId).toBe('m1');
    expect(visible[0].members[1].lastReadMessageId).toBeNull();
    expect(visible[0].members[0].user.readReceiptsEnabled).toBeUndefined();

    prisma.user.findUnique.mockResolvedValue({ readReceiptsEnabled: false });
    const hidden = await service.getUserThreads('u1');
    expect(
      hidden[0].members.every(
        (member: any) => member.lastReadMessageId === null,
      ),
    ).toBe(true);
  });

  it('super admin xem tất cả workspace và thread mà không cần membership', async () => {
    prisma.user.findUnique.mockResolvedValue({
      readReceiptsEnabled: true,
      isSuperAdmin: true,
    });

    await service.getWorkspaces('super-admin', true);
    expect(prisma.chatWorkspace.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: {} }),
    );

    await service.getUserThreads('super-admin', true);
    expect(prisma.chatThread.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { deletedAt: null },
        include: expect.objectContaining({
          members: expect.objectContaining({
            where: { user: { isSuperAdmin: false } },
          }),
        }),
      }),
    );
  });

  it('tăng thống kê emoji khi thêm reaction nhưng không tăng khi gỡ', async () => {
    prisma.chatMessage.findFirst.mockResolvedValue({
      id: 'm1',
      threadId: 'th1',
      userId: 'u2',
      reactions: {},
    });
    prisma.chatMessage.update.mockResolvedValue({
      id: 'm1',
      reactions: { '🎉': ['u1'] },
    });
    prisma.user.findUnique.mockResolvedValue({
      emojiUsage: { '👍': 2, '🎉': 2 },
    });
    prisma.user.update.mockResolvedValue({ emojiUsage: { '👍': 2, '🎉': 3 } });

    const added = await service.toggleReaction('m1', ACTOR, '🎉');
    expect(added?.frequentEmojis[0]).toBe('🎉');
    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { emojiUsage: { '👍': 2, '🎉': 3 } },
      }),
    );

    prisma.user.update.mockClear();
    prisma.chatMessage.findFirst.mockResolvedValue({
      id: 'm1',
      threadId: 'th1',
      userId: 'u2',
      reactions: { '🎉': ['u1'] },
    });
    const removed = await service.toggleReaction('m1', ACTOR, '🎉');
    expect(removed?.added).toBe(false);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('vẫn lưu vị trí đọc khi tắt nhưng không trả người nhận sự kiện', async () => {
    prisma.user.findUnique.mockResolvedValue({ readReceiptsEnabled: false });
    expect(await service.markThreadRead('th1', ACTOR, 'm1')).toEqual([]);
    expect(prisma.chatThreadMember.update).toHaveBeenCalled();
    expect(prisma.chatThreadMember.findMany).not.toHaveBeenCalled();

    prisma.user.findUnique.mockResolvedValue({ readReceiptsEnabled: true });
    prisma.chatThreadMember.findMany.mockResolvedValue([{ userId: 'u2' }]);
    expect(await service.markThreadRead('th1', ACTOR, 'm2')).toEqual(['u2']);
  });

  it('super admin đọc tin nhắn không bị thêm vào danh sách thành viên', async () => {
    prisma.user.findUnique.mockResolvedValue({
      readReceiptsEnabled: true,
      isSuperAdmin: true,
    });

    expect(await service.markThreadRead('th1', SUPER_ACTOR, 'm1')).toEqual([]);
    expect(prisma.chatThreadMember.update).not.toHaveBeenCalled();
    expect(prisma.chatThreadMember.findMany).not.toHaveBeenCalled();
  });

  it('không tạo membership cho super admin khi tạo hoặc thêm vào luồng', async () => {
    prisma.user.findMany.mockResolvedValue([{ id: 'regular-user' }]);
    await service.createThread(
      'ws1',
      'Luồng mới',
      '#',
      ['regular-user', 'super-admin'],
      SUPER_ACTOR,
    );
    expect(prisma.chatThread.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          members: { create: [{ userId: 'regular-user' }] },
        }),
      }),
    );

    prisma.user.findFirst.mockResolvedValue(null);
    await expect(
      service.addThreadMember('th1', 'super-admin', ACTOR),
    ).rejects.toThrow('User not found');
    expect(prisma.chatThreadMember.upsert).not.toHaveBeenCalled();
  });
});
