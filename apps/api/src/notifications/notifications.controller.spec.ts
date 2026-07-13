import { NotificationsController } from './notifications.controller';

describe('NotificationsController', () => {
  it('passes the authenticated user to markAsRead', async () => {
    const service = {
      markAsRead: jest.fn().mockResolvedValue({ success: true }),
    };
    const controller = new NotificationsController(service as any);
    await controller.markAsRead('n1', { user: { id: 'u1' } } as any);

    expect(controller).toBeDefined();
    expect(service.markAsRead).toHaveBeenCalledWith('n1', 'u1');
  });
});
