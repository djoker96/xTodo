import { NotFoundException } from '@nestjs/common';
import { NotificationsService } from './notifications.service';

describe('NotificationsService', () => {
  it('only marks notifications owned by the authenticated user', async () => {
    const prisma = {
      notification: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    };
    const service = new NotificationsService(prisma as any, {} as any);

    await expect(service.markAsRead('n1', 'u1')).resolves.toEqual({
      success: true,
    });
    expect(prisma.notification.updateMany).toHaveBeenCalledWith({
      where: { id: 'n1', userId: 'u1' },
      data: { isRead: true },
    });

    prisma.notification.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.markAsRead('n1', 'u2')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
