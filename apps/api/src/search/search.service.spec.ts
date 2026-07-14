import { SearchService } from './search.service';

describe('SearchService', () => {
  it('only searches chat messages in threads the requester belongs to', async () => {
    const prisma: any = {
      user: { findMany: jest.fn().mockResolvedValue([]) },
      task: { findMany: jest.fn().mockResolvedValue([]) },
      chatMessage: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const service = new SearchService(prisma);

    await service.globalSearch('private', 'user-1');

    expect(prisma.chatMessage.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          thread: { members: { some: { userId: 'user-1' } } },
        }),
      }),
    );
  });

  it('lets a super admin search chat messages without thread membership', async () => {
    const prisma: any = {
      user: { findMany: jest.fn().mockResolvedValue([]) },
      task: { findMany: jest.fn().mockResolvedValue([]) },
      chatMessage: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const service = new SearchService(prisma);

    await service.globalSearch('private', 'super-admin', true);

    expect(prisma.chatMessage.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ thread: {} }),
      }),
    );
  });
});
