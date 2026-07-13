import {
  Injectable,
  NotFoundException,
  Inject,
  forwardRef,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma.service';
import {
  TaskStatus,
  TaskPriority,
  occursOn,
  isValidRecurrence,
  Recurrence,
} from '@9chum/shared';
import { Cron, CronExpression } from '@nestjs/schedule';
import { NotificationsService } from '../notifications/notifications.service';
import { randomUUID } from 'node:crypto';
import { createObjectCsvStringifier } from 'csv-writer';
import type { Response } from 'express';
import {
  enumValue,
  optionalDate,
  optionalString,
  requiredString,
  uniqueStringArray,
} from '../common/validation';

const TASK_USER_SELECT = {
  id: true,
  email: true,
  fullName: true,
  role: true,
  status: true,
  avatarUrl: true,
} as const;

@Injectable()
export class TasksService {
  private readonly logger = new Logger(TasksService.name);

  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => NotificationsService))
    private notificationsService: NotificationsService,
  ) {}

  // Atomic upsert prevents duplicate counters when tasks are created concurrently.
  private async generateTaskCode(organizationId: string) {
    const rows = await this.prisma.$queryRaw<Array<{ count: number }>>`
      INSERT INTO "Setting" ("id", "organizationId", "key", "value", "createdAt", "updatedAt")
      VALUES (${randomUUID()}, ${organizationId}, 'TASK_COUNTER', '2', NOW(), NOW())
      ON CONFLICT ("organizationId", "key") DO UPDATE
      SET "value" = (CAST("Setting"."value" AS INTEGER) + 1)::text,
          "updatedAt" = NOW()
      RETURNING CAST("value" AS INTEGER) - 1 AS "count"
    `;
    const count = rows[0]?.count;
    if (!Number.isInteger(count) || count < 1) {
      throw new BadRequestException('Không thể tạo mã công việc');
    }
    return `TC-${count.toString().padStart(3, '0')}`;
  }

  private async validateAssignees(
    assigneeIds: unknown,
    organizationId: string,
  ) {
    const ids = uniqueStringArray(assigneeIds, 'Người thực hiện');
    if (!ids.length) return ids;
    const count = await this.prisma.user.count({
      where: { id: { in: ids }, organizationId, status: 'ACTIVE' },
    });
    if (count !== ids.length) {
      throw new BadRequestException(
        'Người thực hiện không hợp lệ hoặc không cùng công ty',
      );
    }
    return ids;
  }

  async create(data: any, ownerId: string, organizationId: string) {
    if (!organizationId)
      throw new BadRequestException('Tài khoản chưa thuộc công ty');
    const title = requiredString(data.title, 'Tiêu đề', 200);
    const descriptionText =
      optionalString(data.descriptionText, 'Mô tả', 100_000) ?? '';
    const status =
      data.status === undefined
        ? TaskStatus.OPEN
        : enumValue(data.status, Object.values(TaskStatus), 'Trạng thái');
    const priority =
      data.priority === undefined
        ? TaskPriority.MEDIUM
        : enumValue(data.priority, Object.values(TaskPriority), 'Độ ưu tiên');
    const startDate = optionalDate(data.startDate, 'Ngày bắt đầu') ?? null;
    const dueDate = optionalDate(data.dueDate, 'Hạn hoàn thành') ?? null;
    const assigneeIds = await this.validateAssignees(
      data.assigneeIds,
      organizationId,
    );

    const recurrence: Recurrence | null = data.recurrence ?? null;
    if (recurrence && !isValidRecurrence(recurrence)) {
      throw new BadRequestException('Tần suất lặp lại không hợp lệ');
    }
    const code = await this.generateTaskCode(organizationId);

    const task = await this.prisma.task.create({
      data: {
        code,
        title,
        descriptionJson: data.descriptionJson || {},
        descriptionText,
        status,
        priority,
        startDate,
        // Task lặp lại không có ngày kết thúc
        dueDate: recurrence ? null : dueDate,
        recurrence: recurrence
          ? (recurrence as unknown as Prisma.InputJsonValue)
          : undefined,
        ownerId,
        organizationId,
        assignees: {
          create: assigneeIds.map((userId) => ({ userId })),
        },
      },
      include: {
        owner: { select: TASK_USER_SELECT },
        assignees: { include: { user: { select: TASK_USER_SELECT } } },
      },
    });

    for (const assignee of task.assignees) {
      if (assignee.userId !== ownerId) {
        await this.notificationsService.createNotification(
          assignee.userId,
          'TASK_ASSIGNED',
          'Công việc mới',
          `${task.owner.fullName} đã giao công việc mới: "${task.title}"`,
          task.id,
          `/tasks/${task.id}`,
        );
      }
    }

    return task;
  }

  async findAll(userId?: string) {
    return this.prisma.task.findMany({
      where: { isDeleted: false },
      include: {
        owner: { select: TASK_USER_SELECT },
        assignees: { include: { user: { select: TASK_USER_SELECT } } },
        // Chỉ nhắc hẹn CỦA người gọi — icon chuông là per-user
        ...(userId
          ? { reminders: { where: { userId }, select: { id: true } } }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 1_000,
    });
  }

  async findAllTrash() {
    return this.prisma.task.findMany({
      where: { isDeleted: true },
      include: {
        owner: { select: TASK_USER_SELECT },
        assignees: { include: { user: { select: TASK_USER_SELECT } } },
      },
      orderBy: { deletedAt: 'desc' },
      take: 1_000,
    });
  }

  async findAllArchived() {
    return this.prisma.task.findMany({
      where: { isDeleted: false, isArchived: true },
      include: {
        owner: { select: TASK_USER_SELECT },
        assignees: { include: { user: { select: TASK_USER_SELECT } } },
      },
      orderBy: { archivedAt: 'desc' },
      take: 1_000,
    });
  }

  async searchTasks(query: string) {
    const safeQuery = typeof query === 'string' ? query.trim() : '';
    if (safeQuery.length < 2) return [];
    if (safeQuery.length > 200)
      throw new BadRequestException('Từ khóa quá dài');
    return this.prisma.task.findMany({
      where: {
        isDeleted: false,
        OR: [
          { title: { contains: safeQuery, mode: 'insensitive' } },
          { code: { contains: safeQuery, mode: 'insensitive' } },
        ],
      },
      take: 10,
    });
  }

  // findFirst (không findUnique) để Prisma tenant middleware chèn được organizationId
  // → task công ty khác trả null → NotFound. Mọi mutation (update/delete/comment)
  // đi qua đây nên được guard cross-org tập trung tại 1 chỗ.
  async findOne(id: string, userId?: string) {
    const task = await this.prisma.task.findFirst({
      where: { id },
      include: {
        owner: { select: TASK_USER_SELECT },
        assignees: { include: { user: { select: TASK_USER_SELECT } } },
        activityLogs: true,
        ...(userId ? { reminders: { where: { userId } } } : {}),
      },
    });
    if (!task) throw new NotFoundException('Task not found');
    return task;
  }

  async updateStatus(id: string, status: any, userId: string) {
    const validStatus = enumValue(
      status,
      Object.values(TaskStatus),
      'Trạng thái',
    );
    const existing = await this.findOne(id);
    await this.prisma.task.update({
      where: { id },
      data: { status: validStatus, isArchived: false, archivedAt: null },
    });
    await this.prisma.taskActivityLog.create({
      data: {
        taskId: id,
        userId: userId,
        action: 'UPDATE_STATUS',
        details: { oldValue: existing.status, newValue: validStatus },
      },
    });

    return { success: true };
  }

  async update(id: string, data: any, userId: string) {
    const existing = await this.findOne(id);
    const title =
      data.title === undefined
        ? undefined
        : requiredString(data.title, 'Tiêu đề', 200);
    const descriptionText = optionalString(
      data.descriptionText,
      'Mô tả',
      100_000,
    );
    const status =
      data.status === undefined
        ? undefined
        : enumValue(data.status, Object.values(TaskStatus), 'Trạng thái');
    const priority =
      data.priority === undefined
        ? undefined
        : enumValue(data.priority, Object.values(TaskPriority), 'Độ ưu tiên');
    const startDate = optionalDate(data.startDate, 'Ngày bắt đầu');
    const dueDate = optionalDate(data.dueDate, 'Hạn hoàn thành');

    let recurrenceUpdate:
      Prisma.InputJsonValue | typeof Prisma.DbNull | undefined = undefined;
    if (data.recurrence !== undefined) {
      if (data.recurrence === null) {
        recurrenceUpdate = Prisma.DbNull; // Json? nullable: bắt buộc DbNull, không truyền null trực tiếp
      } else if (isValidRecurrence(data.recurrence)) {
        recurrenceUpdate = data.recurrence as unknown as Prisma.InputJsonValue;
      } else {
        throw new BadRequestException('Tần suất lặp lại không hợp lệ');
      }
    }
    // Derive from the resulting state (existing DB value when this request doesn't touch
    // recurrence), not just the request body — otherwise a dueDate-only PUT on an
    // already-recurring task would silently reinstate a due date.
    const isRecurring =
      data.recurrence !== undefined
        ? data.recurrence !== null
        : !!existing.recurrence;

    await this.prisma.task.update({
      where: { id },
      data: {
        title,
        descriptionJson: data.descriptionJson,
        descriptionText,
        status,
        priority,
        startDate,
        dueDate: isRecurring
          ? null // task lặp lại không có ngày kết thúc
          : dueDate,
        recurrence: recurrenceUpdate,
        isArchived: status !== undefined ? false : undefined,
        archivedAt: status !== undefined ? null : undefined,
      },
    });

    if (status && status !== existing.status) {
      await this.prisma.taskActivityLog.create({
        data: {
          taskId: existing.id,
          userId,
          action: 'STATUS_CHANGE',
          details: { oldStatus: existing.status, newStatus: status },
        },
      });
    }

    if (data.assigneeIds !== undefined) {
      if (!existing.organizationId)
        throw new BadRequestException('Công việc chưa thuộc công ty');
      const assigneeIds = await this.validateAssignees(
        data.assigneeIds,
        existing.organizationId,
      );
      const oldIds = new Set(existing.assignees.map((a) => a.userId));
      await this.prisma.taskAssignee.deleteMany({ where: { taskId: id } });
      if (assigneeIds.length > 0) {
        await this.prisma.taskAssignee.createMany({
          data: assigneeIds.map((uid) => ({ taskId: id, userId: uid })),
        });
      }
      // Báo cho người MỚI được thêm (≠ người đang sửa)
      const addedIds = assigneeIds.filter(
        (uid) => !oldIds.has(uid) && uid !== userId,
      );
      if (addedIds.length > 0) {
        const actor = await this.prisma.user.findUnique({
          where: { id: userId },
          select: { fullName: true },
        });
        const title = data.title || existing.title;
        for (const uid of addedIds) {
          await this.notificationsService.createNotification(
            uid,
            'TASK_ASSIGNED',
            'Công việc mới',
            `${actor?.fullName ?? 'Ai đó'} đã giao công việc mới: "${title}"`,
            id,
            `/tasks/${id}`,
          );
        }
      }
    }

    const updatedTask = await this.findOne(id, userId);

    return updatedTask;
  }

  async softDelete(id: string, userId: string) {
    const task = await this.findOne(id);

    await this.prisma.taskActivityLog.create({
      data: {
        taskId: task.id,
        userId,
        action: 'SOFT_DELETE',
      },
    });

    return this.prisma.task.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
      },
    });
  }

  async restore(id: string, userId: string) {
    const task = await this.findOne(id);

    await this.prisma.taskActivityLog.create({
      data: {
        taskId: task.id,
        userId,
        action: 'RESTORE',
      },
    });

    return this.prisma.task.update({
      where: { id },
      data: {
        isDeleted: false,
        deletedAt: null,
      },
    });
  }

  async getComments(taskId: string) {
    await this.findOne(taskId); // guard: 404 nếu task thuộc công ty khác
    return this.prisma.taskComment.findMany({
      where: { taskId },
      include: {
        user: {
          select: { id: true, fullName: true, email: true, avatarUrl: true },
        },
      },
      orderBy: { createdAt: 'asc' },
      take: 500,
    });
  }

  async createComment(
    taskId: string,
    userId: string,
    contentJson: any,
    contentText: string,
    mentions?: string[],
  ) {
    const task = await this.findOne(taskId);
    const safeContentText = requiredString(
      contentText,
      'Nội dung bình luận',
      20_000,
    );
    const requestedMentions = uniqueStringArray(
      mentions,
      'Danh sách đề cập',
      100,
    );
    const validMentions =
      task.organizationId && requestedMentions.length
        ? await this.prisma.user.findMany({
            where: {
              id: { in: requestedMentions },
              organizationId: task.organizationId,
              status: 'ACTIVE',
            },
            select: { id: true },
          })
        : [];
    const mentionIds = validMentions.map((user) => user.id);

    const comment = await this.prisma.taskComment.create({
      data: {
        taskId,
        userId,
        contentJson,
        contentText: safeContentText,
      },
      include: {
        user: {
          select: { id: true, fullName: true, email: true, avatarUrl: true },
        },
      },
    });

    await this.prisma.taskActivityLog.create({
      data: {
        taskId: task.id,
        userId,
        action: 'COMMENT',
      },
    });

    // Notify mentioned users
    if (mentionIds.length > 0) {
      for (const mId of mentionIds) {
        if (mId !== userId) {
          await this.notificationsService.createNotification(
            mId,
            'MENTION',
            `Đề cập trong ${task.code}`,
            `${comment.user.fullName} đã đề cập bạn trong bình luận`,
            comment.id,
            `/tasks/${task.id}?comment=${comment.id}`,
          );
        }
      }
    }

    // Notify task owner if someone else commented
    if (task.ownerId !== userId && !mentionIds.includes(task.ownerId)) {
      await this.notificationsService.createNotification(
        task.ownerId,
        'CHAT_MESSAGE',
        `New comment in Task ${task.code}`,
        `${comment.user.fullName} commented on your task.`,
        task.id,
        `/tasks/${task.id}`,
      );
    }

    return comment;
  }

  async hardDelete(id: string, verifyAccess = true) {
    if (verifyAccess) await this.findOne(id);
    await this.prisma.$transaction([
      this.prisma.reminder.deleteMany({ where: { taskId: id } }),
      this.prisma.taskActivityLog.deleteMany({ where: { taskId: id } }),
      this.prisma.taskComment.deleteMany({ where: { taskId: id } }),
      this.prisma.taskAssignee.deleteMany({ where: { taskId: id } }),
      this.prisma.taskThreadLink.deleteMany({ where: { taskId: id } }),
      this.prisma.task.delete({ where: { id } }),
    ]);
    return { message: 'Task permanently deleted' };
  }

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async cleanupOldTrash() {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const oldTasks = await this.prisma.task.findMany({
      where: {
        isDeleted: true,
        deletedAt: {
          lt: thirtyDaysAgo,
        },
      },
      select: { id: true },
    });

    for (const task of oldTasks) {
      try {
        await this.hardDelete(task.id, false);
        this.logger.log(`Cleaned up old task ${task.id}`);
      } catch (error) {
        this.logger.error(
          `Failed to cleanup task ${task.id}`,
          error instanceof Error ? error.stack : undefined,
        );
      }
    }
  }

  // Task đang ở cột Hoàn thành khi qua ngày mới thì được đưa vào lưu trữ,
  // để cột Hoàn thành trên Kanban không bị đầy task cũ.
  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async archiveCompletedTasks() {
    const result = await this.prisma.task.updateMany({
      where: {
        isDeleted: false,
        isArchived: false,
        status: TaskStatus.COMPLETE,
      },
      data: { isArchived: true, archivedAt: new Date() },
    });
    if (result.count > 0) {
      this.logger.log(`Archived ${result.count} completed task(s)`);
    }
  }

  // Task lặp lại chỉ có 1 card trên kanban: đến kỳ lặp mà đang Hoàn thành/Huỷ thì mở lại
  @Cron('5 0 * * *', { timeZone: 'Asia/Ho_Chi_Minh' }) // 00:05 giờ Việt Nam
  async resetRecurringTasks() {
    // "Hôm nay" phải tính theo giờ Việt Nam khớp với cron ở trên — process chạy ở TZ khác
    // (vd UTC trên server) thì toYMD(new Date()) sẽ lệch ngày vào khoảng 00:00-07:00 giờ VN
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(new Date());
    const candidates = await this.prisma.task.findMany({
      where: {
        isDeleted: false,
        status: { in: [TaskStatus.COMPLETE, TaskStatus.CANCELLED] },
      },
      select: { id: true, recurrence: true },
    });
    // ponytail: lọc recurrence != null bằng JS thay vì Json filter — số task COMPLETE/CANCELLED nhỏ
    const ids = candidates
      .filter(
        (t) =>
          t.recurrence &&
          occursOn(t.recurrence as unknown as Recurrence, today),
      )
      .map((t) => t.id);
    if (ids.length > 0) {
      await this.prisma.task.updateMany({
        where: { id: { in: ids } },
        data: { status: TaskStatus.OPEN, isArchived: false, archivedAt: null },
      });
      this.logger.log(`Reset ${ids.length} recurring task(s) to OPEN`);
    }
  }

  @Cron('0 8 * * *') // Every day at 8:00 AM
  async checkDeadlineWarnings() {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

    const tasksDueSoon = await this.prisma.task.findMany({
      where: {
        isDeleted: false,
        status: { not: TaskStatus.COMPLETE },
        dueDate: {
          lte: tomorrow,
          gte: new Date(),
        },
      },
      include: { assignees: true },
    });

    for (const task of tasksDueSoon) {
      for (const assignee of task.assignees) {
        await this.notificationsService.createNotification(
          assignee.userId,
          'DEADLINE_WARNING',
          `Deadline approaching for ${task.code}`,
          `Task "${task.title}" is due soon.`,
          task.id,
          `/tasks/${task.id}`,
        );
      }
    }
  }

  async exportTasksToCsv(res: Response) {
    const csvStringifier = createObjectCsvStringifier({
      header: [
        { id: 'code', title: 'Task Code' },
        { id: 'title', title: 'Title' },
        { id: 'status', title: 'Status' },
        { id: 'priority', title: 'Priority' },
        { id: 'owner', title: 'Owner' },
        { id: 'assignees', title: 'Assignees' },
        { id: 'createdAt', title: 'Created At' },
        { id: 'dueDate', title: 'Due Date' },
      ],
    });

    const safeCell = (value: string) =>
      /^[=+\-@]/.test(value) ? `'${value}` : value;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="tasks.csv"');
    res.write('\uFEFF');
    res.write(csvStringifier.getHeaderString());

    let cursor: string | undefined;
    do {
      const tasks = await this.prisma.task.findMany({
        where: { isDeleted: false },
        include: {
          owner: { select: TASK_USER_SELECT },
          assignees: { include: { user: { select: TASK_USER_SELECT } } },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 500,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      });
      const records = tasks.map((task) => ({
        code: safeCell(task.code),
        title: safeCell(task.title),
        status: task.status,
        priority: task.priority,
        owner: safeCell(task.owner.fullName),
        assignees: safeCell(
          task.assignees.map((assignee) => assignee.user.fullName).join(', '),
        ),
        createdAt: task.createdAt.toISOString(),
        dueDate: task.dueDate?.toISOString() ?? '',
      }));
      res.write(csvStringifier.stringifyRecords(records));
      cursor = tasks.length === 500 ? tasks.at(-1)?.id : undefined;
    } while (cursor);
    res.end();
  }
}
