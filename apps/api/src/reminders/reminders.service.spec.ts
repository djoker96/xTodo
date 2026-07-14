import { RemindersService } from './reminders.service';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

describe('RemindersService', () => {
  let prisma: any;
  let notifications: any;
  let service: RemindersService;

  beforeEach(() => {
    prisma = {
      reminder: {
        create: jest.fn().mockResolvedValue({ id: 'r1' }),
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn(),
        update: jest.fn().mockResolvedValue({ id: 'r1' }),
        delete: jest.fn().mockResolvedValue({ id: 'r1' }),
      },
      task: { findFirst: jest.fn() },
      chatMessage: { findFirst: jest.fn() },
    };
    notifications = { createNotification: jest.fn() };
    service = new RemindersService(prisma, notifications);
  });

  it('create: từ chối tiêu đề rỗng, remindAt hỏng, recurrence/notifyBefore sai', async () => {
    await expect(
      service.create({ title: ' ', remindAt: new Date().toISOString() }, 'u1'),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.create({ title: 'x', remindAt: 'not-a-date' }, 'u1'),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.create(
        {
          title: 'x',
          remindAt: new Date().toISOString(),
          recurrence: { type: 'BOGUS' },
        },
        'u1',
      ),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.create(
        {
          title: 'x',
          remindAt: new Date().toISOString(),
          notifyBefore: { value: 0, unit: 'DAY' },
        },
        'u1',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('create: từ chối gắn đồng thời task và message; message phải tồn tại', async () => {
    await expect(
      service.create(
        {
          title: 'x',
          remindAt: new Date().toISOString(),
          taskId: 't1',
          messageId: 'm1',
        },
        'u1',
      ),
    ).rejects.toThrow(BadRequestException);
    prisma.chatMessage.findFirst.mockResolvedValue(null);
    await expect(
      service.create(
        { title: 'x', remindAt: new Date().toISOString(), messageId: 'm1' },
        'u1',
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('create: chỉ gắn tin nhắn thuộc thread người dùng là thành viên (chống IDOR)', async () => {
    prisma.chatMessage.findFirst.mockResolvedValue(null); // tin nhắn ngoài thread → không thấy
    await expect(
      service.create(
        { title: 'x', remindAt: new Date().toISOString(), messageId: 'm1' },
        'u1',
      ),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.chatMessage.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'm1',
        thread: { members: { some: { userId: 'u1' } } },
      },
    });
  });

  it('findAllForUser ẩn reminder gắn với thread mà người dùng đã bị gỡ', async () => {
    await service.findAllForUser('u1');

    expect(prisma.reminder.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: 'u1',
          OR: [
            { messageId: null },
            {
              message: {
                thread: { members: { some: { userId: 'u1' } } },
              },
            },
          ],
        },
      }),
    );
  });

  it('create: task phải tồn tại và chưa xóa', async () => {
    prisma.task.findFirst.mockResolvedValue(null);
    await expect(
      service.create(
        { title: 'x', remindAt: new Date().toISOString(), taskId: 't1' },
        'u1',
      ),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.task.findFirst).toHaveBeenCalledWith({
      where: { id: 't1', isDeleted: false },
    });
  });

  it('create: lấy threadId từ message', async () => {
    prisma.chatMessage.findFirst.mockResolvedValue({
      id: 'm1',
      threadId: 'th1',
    });
    await service.create(
      { title: 'x', remindAt: new Date().toISOString(), messageId: 'm1' },
      'u1',
    );
    expect(prisma.reminder.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 'u1',
          messageId: 'm1',
          threadId: 'th1',
        }),
      }),
    );
  });

  it('update/remove: chặn người không sở hữu', async () => {
    prisma.reminder.findUnique.mockResolvedValue({ id: 'r1', userId: 'owner' });
    await expect(
      service.update('r1', { title: 'y' }, 'intruder'),
    ).rejects.toThrow(ForbiddenException);
    await expect(service.remove('r1', 'intruder')).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('cho chủ sở hữu xóa reminder private đã mất quyền truy cập', async () => {
    prisma.reminder.findUnique.mockResolvedValue({
      id: 'r1',
      userId: 'u1',
      messageId: 'm1',
    });

    await expect(service.remove('r1', 'u1')).resolves.toEqual({
      success: true,
    });

    expect(prisma.chatMessage.findFirst).not.toHaveBeenCalled();
    expect(prisma.reminder.delete).toHaveBeenCalledWith({
      where: { id: 'r1' },
    });
  });

  it('vô hiệu hóa reminder private mất quyền trước khi cron gửi thông báo', async () => {
    prisma.reminder.findMany.mockResolvedValue([
      { id: 'r1', userId: 'u1', messageId: 'm1' },
    ]);
    prisma.chatMessage.findFirst.mockResolvedValue(null);

    await service.fireReminders();

    expect(prisma.reminder.update).toHaveBeenCalledWith({
      where: { id: 'r1' },
      data: { isActive: false },
    });
    expect(notifications.createNotification).not.toHaveBeenCalled();
  });

  it('update: re-arm — reset marker bắn và isActive', async () => {
    prisma.reminder.findUnique.mockResolvedValue({ id: 'r1', userId: 'u1' });
    await service.update('r1', { title: 'y' }, 'u1');
    expect(prisma.reminder.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          isActive: true,
          lastFiredYmd: null,
          lastPreFiredYmd: null,
        }),
      }),
    );
  });
});
