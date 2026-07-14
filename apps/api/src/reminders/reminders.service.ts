import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { NotificationType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  Recurrence,
  isValidRecurrence,
  NotifyBefore,
  isValidNotifyBefore,
  checkReminderFire,
  describeNotifyBefore,
} from '@9chum/shared';
import {
  optionalDate,
  optionalString,
  requiredString,
} from '../common/validation';

const REMINDER_INCLUDE = {
  task: { select: { id: true, code: true, title: true } },
  message: {
    select: {
      id: true,
      threadId: true,
      contentText: true,
      user: { select: { fullName: true } },
    },
  },
} as const;

@Injectable()
export class RemindersService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => NotificationsService))
    private notificationsService: NotificationsService,
  ) {}

  private validate(data: any) {
    if (data.title !== undefined) requiredString(data.title, 'Tiêu đề', 200);
    if (data.description !== undefined)
      optionalString(data.description, 'Mô tả', 5_000);
    if (data.remindAt !== undefined)
      optionalDate(data.remindAt, 'Thời gian nhắc hẹn');
    if (data.recurrence != null && !isValidRecurrence(data.recurrence)) {
      throw new BadRequestException('Kiểu lặp lại không hợp lệ');
    }
    if (data.notifyBefore != null && !isValidNotifyBefore(data.notifyBefore)) {
      throw new BadRequestException('Thông báo trước không hợp lệ');
    }
    if (data.taskId && data.messageId) {
      throw new BadRequestException(
        'Nhắc hẹn chỉ gắn với công việc hoặc tin nhắn, không cả hai',
      );
    }
  }

  async create(data: any, userId: string) {
    this.validate({
      ...data,
      title: data.title ?? '',
      remindAt: data.remindAt ?? 'missing',
    });
    const title = requiredString(data.title, 'Tiêu đề', 200);
    const description =
      optionalString(data.description, 'Mô tả', 5_000) || null;
    const remindAt = optionalDate(data.remindAt, 'Thời gian nhắc hẹn');
    if (!remindAt)
      throw new BadRequestException('Thời gian nhắc hẹn là bắt buộc');

    let threadId: string | null = null;
    if (data.taskId) {
      const task = await this.prisma.task.findFirst({
        where: { id: data.taskId, isDeleted: false },
      });
      if (!task) throw new NotFoundException('Không tìm thấy công việc');
    }
    if (data.messageId) {
      // Chỉ cho gắn tin nhắn thuộc thread mà người dùng là thành viên (chống IDOR đọc lén tin nhắn riêng)
      const msg = await this.prisma.chatMessage.findFirst({
        where: {
          id: data.messageId,
          thread: { members: { some: { userId } } },
        },
      });
      if (!msg) throw new NotFoundException('Không tìm thấy tin nhắn');
      threadId = msg.threadId;
    }

    return this.prisma.reminder.create({
      data: {
        userId,
        title,
        description,
        remindAt,
        recurrence: data.recurrence
          ? (data.recurrence as unknown as Prisma.InputJsonValue)
          : undefined,
        notifyBefore: data.notifyBefore
          ? (data.notifyBefore as unknown as Prisma.InputJsonValue)
          : undefined,
        taskId: data.taskId || null,
        messageId: data.messageId || null,
        threadId,
      },
      include: REMINDER_INCLUDE,
    });
  }

  findAllForUser(userId: string) {
    return this.prisma.reminder.findMany({
      where: {
        userId,
        OR: [
          { messageId: null },
          { message: { thread: { members: { some: { userId } } } } },
        ],
      },
      orderBy: { remindAt: 'asc' },
      include: REMINDER_INCLUDE,
      take: 500,
    });
  }

  private async findOwned(
    id: string,
    userId: string,
    requireMessageAccess = true,
  ) {
    const reminder = await this.prisma.reminder.findUnique({ where: { id } });
    if (!reminder) throw new NotFoundException('Không tìm thấy nhắc hẹn');
    if (reminder.userId !== userId)
      throw new ForbiddenException('Không có quyền với nhắc hẹn này');
    if (requireMessageAccess && reminder.messageId) {
      const message = await this.prisma.chatMessage.findFirst({
        where: {
          id: reminder.messageId,
          thread: { members: { some: { userId } } },
        },
        select: { id: true },
      });
      if (!message) throw new NotFoundException('Không tìm thấy nhắc hẹn');
    }
    return reminder;
  }

  async update(id: string, data: any, userId: string) {
    await this.findOwned(id, userId);
    this.validate(data);
    const remindAt =
      data.remindAt !== undefined
        ? optionalDate(data.remindAt, 'Thời gian nhắc hẹn')
        : undefined;
    if (remindAt === null)
      throw new BadRequestException('Thời gian nhắc hẹn không hợp lệ');
    const jsonField = (
      v: any,
    ): Prisma.InputJsonValue | typeof Prisma.DbNull | undefined =>
      v === undefined
        ? undefined
        : v === null
          ? Prisma.DbNull
          : (v as unknown as Prisma.InputJsonValue);

    return this.prisma.reminder.update({
      where: { id },
      data: {
        title:
          data.title !== undefined
            ? requiredString(data.title, 'Tiêu đề', 200)
            : undefined,
        description:
          data.description !== undefined
            ? optionalString(data.description, 'Mô tả', 5_000) || null
            : undefined,
        remindAt,
        recurrence: jsonField(data.recurrence),
        notifyBefore: jsonField(data.notifyBefore),
        // Sửa là "lên dây cót" lại: reset marker để chu kỳ mới có hiệu lực
        isActive: true,
        lastFiredYmd: null,
        lastPreFiredYmd: null,
      },
      include: REMINDER_INCLUDE,
    });
  }

  async remove(id: string, userId: string) {
    await this.findOwned(id, userId, false);
    await this.prisma.reminder.delete({ where: { id } });
    return { success: true };
  }

  private targetUrlOf(r: {
    taskId: string | null;
    messageId: string | null;
    threadId: string | null;
  }): string {
    if (r.taskId) return `/tasks/${r.taskId}`;
    if (r.messageId && r.threadId)
      return `/chat?thread=${r.threadId}&msg=${r.messageId}`;
    return '/reminders';
  }

  // Giờ Việt Nam — cùng lý do với resetRecurringTasks: process có thể chạy ở TZ khác
  private static vnYmd = (d: Date) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(
      d,
    );
  private static vnHm = (d: Date) =>
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Ho_Chi_Minh',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(d);

  @Cron(CronExpression.EVERY_MINUTE)
  async fireReminders() {
    const now = new Date();
    const todayYmd = RemindersService.vnYmd(now);
    const nowHm = RemindersService.vnHm(now);
    // ponytail: quét toàn bộ reminder active mỗi phút — số lượng nhỏ; chuyển điều kiện vào SQL khi dữ liệu lớn
    const reminders = await this.prisma.reminder.findMany({
      where: { isActive: true },
    });

    for (const r of reminders) {
      if (r.messageId) {
        const message = await this.prisma.chatMessage.findFirst({
          where: {
            id: r.messageId,
            thread: { members: { some: { userId: r.userId } } },
          },
          select: { id: true },
        });
        if (!message) {
          await this.prisma.reminder.update({
            where: { id: r.id },
            data: { isActive: false },
          });
          continue;
        }
      }
      const recurrence = (r.recurrence as unknown as Recurrence) ?? null;
      const notifyBefore = (r.notifyBefore as unknown as NotifyBefore) ?? null;
      const { fireMain, firePre } = checkReminderFire({
        remindAtYmd: RemindersService.vnYmd(r.remindAt),
        remindAtHm: RemindersService.vnHm(r.remindAt),
        recurrence,
        notifyBefore,
        todayYmd,
        nowHm,
        lastFiredYmd: r.lastFiredYmd,
        lastPreFiredYmd: r.lastPreFiredYmd,
      });

      try {
        if (firePre && notifyBefore) {
          await this.notificationsService.createNotification(
            r.userId,
            NotificationType.REMINDER,
            `Sắp đến hẹn: ${r.title}`,
            `${describeNotifyBefore(notifyBefore)} — ${r.description || r.title}`,
            r.id,
            this.targetUrlOf(r),
          );
          await this.prisma.reminder.update({
            where: { id: r.id },
            data: { lastPreFiredYmd: todayYmd },
          });
        }
        if (fireMain) {
          await this.notificationsService.createNotification(
            r.userId,
            NotificationType.REMINDER,
            `🔔 Nhắc hẹn: ${r.title}`,
            r.description || r.title,
            r.id,
            this.targetUrlOf(r),
          );
          await this.prisma.reminder.update({
            where: { id: r.id },
            // Nhắc một lần: bắn xong thì tắt; nhắc lặp giữ active cho kỳ sau
            data: {
              lastFiredYmd: todayYmd,
              ...(recurrence ? {} : { isActive: false }),
            },
          });
        }
      } catch (error) {
        console.error(`Failed to fire reminder ${r.id}`, error);
      }
    }
  }
}
