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

  it('increments sessionVersion when a user is deactivated', async () => {
    const update = jest.fn().mockResolvedValue({ id: 'u1' });
    const service = new UsersService({
      user: {
        findFirst: jest.fn().mockResolvedValue({ id: 'u1' }),
        update,
      },
    } as any);

    await service.remove('u1');

    expect(update).toHaveBeenCalledWith({
      where: { id: 'u1' },
      data: { status: 'INACTIVE', sessionVersion: { increment: 1 } },
    });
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
