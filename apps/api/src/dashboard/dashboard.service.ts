import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';

@Injectable()
export class DashboardService {
  constructor(private prisma: PrismaService) {}

  async getUserDashboard(userId: string) {
    const [
      tasksAssigned,
      tasksDone,
      tasksTodo,
      tasksInProgress,
      workspaces,
      recentActivity,
    ] = await Promise.all([
      this.prisma.taskAssignee.count({ where: { userId } }),
      this.prisma.task.count({
        where: {
          assignees: { some: { userId } },
          status: 'COMPLETE',
          isDeleted: false,
        },
      }),
      this.prisma.task.count({
        where: {
          assignees: { some: { userId } },
          status: 'OPEN',
          isDeleted: false,
        },
      }),
      this.prisma.task.count({
        where: {
          assignees: { some: { userId } },
          status: 'IN_PROGRESS',
          isDeleted: false,
        },
      }),
      this.prisma.chatWorkspaceMember.count({ where: { userId } }),
      this.prisma.taskActivityLog.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: { task: { select: { title: true } } },
      }),
    ]);

    return {
      overview: {
        totalTasks: tasksAssigned,
        tasksDone,
        tasksTodo,
        tasksInProgress,
        workspaces,
      },
      recentActivity,
    };
  }

  // User/Task/ChatWorkspace count + groupBy được tenant middleware auto-scope theo org.
  // ChatMessage KHÔNG có cột organizationId → lọc tay qua quan hệ thread→workspace.
  async getAdminDashboard(organizationId: string) {
    const [
      totalUsers,
      totalWorkspaces,
      totalTasks,
      totalMessages,
      tasksByStatus,
    ] = await Promise.all([
      this.prisma.user.count({ where: { status: 'ACTIVE' } }),
      this.prisma.chatWorkspace.count(),
      this.prisma.task.count({ where: { isDeleted: false } }),
      this.prisma.chatMessage.count({
        where: { isDeleted: false, thread: { workspace: { organizationId } } },
      }),
      this.prisma.task.groupBy({
        by: ['status'],
        _count: { status: true },
        where: { isDeleted: false },
      }),
    ]);

    return {
      systemOverview: {
        totalUsers,
        totalWorkspaces,
        totalTasks,
        totalMessages,
      },
      tasksByStatus,
    };
  }

  async getAuditLogs() {
    return this.prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        user: { select: { fullName: true, email: true } },
      },
    });
  }
}
