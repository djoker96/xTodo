import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';

@Injectable()
export class SearchService {
  constructor(private prisma: PrismaService) {}

  async globalSearch(query: string, userId: string, isSuperAdmin = false) {
    const safeQuery = typeof query === 'string' ? query.trim() : '';
    if (!safeQuery || safeQuery.length < 2)
      return { users: [], tasks: [], chat: [] };
    if (safeQuery.length > 200)
      throw new BadRequestException('Từ khóa quá dài');

    // Search Users
    const users = await this.prisma.user.findMany({
      where: {
        OR: [
          { fullName: { contains: safeQuery, mode: 'insensitive' } },
          { email: { contains: safeQuery, mode: 'insensitive' } },
        ],
      },
      select: { id: true, fullName: true, email: true },
      take: 5,
    });

    // Search Tasks (only those visible to the user: owned, assigned, or just open tasks depending on logic. I'll search all non-deleted)
    const tasks = await this.prisma.task.findMany({
      where: {
        isDeleted: false,
        OR: [
          { title: { contains: safeQuery, mode: 'insensitive' } },
          { code: { contains: safeQuery, mode: 'insensitive' } },
          { descriptionText: { contains: safeQuery, mode: 'insensitive' } },
        ],
      },
      select: { id: true, title: true, code: true, status: true },
      take: 5,
    });

    // Search Chat Messages (only in threads the user is a member of)
    const chat = await this.prisma.chatMessage.findMany({
      where: {
        isDeleted: false,
        contentText: { contains: safeQuery, mode: 'insensitive' },
        thread: {
          ...(isSuperAdmin ? {} : { members: { some: { userId } } }),
        },
      },
      select: {
        id: true,
        contentText: true,
        thread: { select: { id: true, title: true } },
        user: { select: { id: true, fullName: true } },
      },
      take: 5,
    });

    return { users, tasks, chat };
  }
}
