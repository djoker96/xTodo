import { UsersService } from './users.service';

describe('UsersService session revocation', () => {
  it('increments sessionVersion when an administrator changes a role or status', async () => {
    const update = jest.fn().mockResolvedValue({ id: 'u1' });
    const service = new UsersService({
      user: {
        findFirst: jest.fn().mockResolvedValue({ id: 'u1' }),
        update,
      },
    } as any);

    await service.update('u1', { status: 'INACTIVE' });

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'INACTIVE',
          sessionVersion: { increment: 1 },
        }),
      }),
    );
  });

  it('hard-deletes a user and transfers their tasks to the deleting admin', async () => {
    const tx = {
      chatMessage: {
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn(),
        deleteMany: jest.fn(),
      },
      reminder: { deleteMany: jest.fn() },
      mention: { deleteMany: jest.fn() },
      chatAttachment: { deleteMany: jest.fn() },
      task: { updateMany: jest.fn() },
      taskAssignee: { deleteMany: jest.fn() },
      taskComment: { deleteMany: jest.fn() },
      taskActivityLog: { deleteMany: jest.fn() },
      chatWorkspaceMember: { deleteMany: jest.fn() },
      chatThreadMember: { deleteMany: jest.fn() },
      notification: { deleteMany: jest.fn() },
      attachment: { deleteMany: jest.fn() },
      auditLog: { updateMany: jest.fn() },
      user: { delete: jest.fn() },
    };
    const service = new UsersService({
      user: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce({ id: 'u1', organizationId: 'o1' })
          .mockResolvedValueOnce({ id: 'admin1' }),
      },
      task: { count: jest.fn().mockResolvedValue(1) },
      $transaction: jest.fn((callback) => callback(tx)),
    } as any);

    await service.remove('u1', 'admin1');

    expect(tx.task.updateMany).toHaveBeenCalledWith({
      where: { ownerId: 'u1' },
      data: { ownerId: 'admin1' },
    });
    expect(tx.user.delete).toHaveBeenCalledWith({ where: { id: 'u1' } });
  });

  it('rejects an avatar URL that is not owned by the user', async () => {
    const update = jest.fn();
    const service = new UsersService({
      user: { findFirst: jest.fn().mockResolvedValue({ id: 'u1' }), update },
      attachment: { findFirst: jest.fn().mockResolvedValue(null) },
    } as any);

    await expect(
      service.update('u1', { avatarUrl: '/uploads/foreign.png' }),
    ).rejects.toThrow('Ảnh đại diện phải là tệp do chính bạn tải lên');
    expect(update).not.toHaveBeenCalled();
  });
});
