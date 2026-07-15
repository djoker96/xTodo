import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import * as bcrypt from 'bcrypt';
import { assertStrongPassword, temporaryPassword } from '../auth/password';
import { Role, UserStatus } from '@prisma/client';
import {
  emailAddress,
  enumValue,
  optionalDate,
  requiredSecret,
  requiredString,
} from '../common/validation';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    return this.prisma.user.findMany({
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        status: true,
        createdAt: true,
      },
      take: 1_000,
    });
  }

  async getDirectory() {
    return this.prisma.user.findMany({
      where: { status: 'ACTIVE' },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isSuperAdmin: true,
        avatarUrl: true,
        dateOfBirth: true,
        joinDate: true,
      },
      orderBy: { fullName: 'asc' },
      take: 1_000,
    });
  }

  // findFirst → tenant middleware chèn organizationId → user công ty khác trả null.
  async findOne(id: string) {
    return this.prisma.user.findFirst({
      where: { id },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        status: true,
      },
    });
  }

  async create(data: any, organizationId: string) {
    if (!organizationId)
      throw new BadRequestException('Tài khoản admin chưa thuộc công ty');
    const email = emailAddress(data.email);
    const fullName = requiredString(data.fullName, 'Họ tên', 200);
    const role = enumValue(data.role, Object.values(Role), 'Vai trò');
    const dateOfBirth = optionalDate(data.dateOfBirth, 'Ngày sinh') ?? null;
    const joinDate = optionalDate(data.joinDate, 'Ngày tham gia') ?? null;
    // email unique toàn cục (1 tài khoản = 1 công ty) → check toàn cục là đúng
    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });
    if (existingUser) {
      throw new BadRequestException('Email đã được sử dụng');
    }
    const generatedPassword = data.password ? null : temporaryPassword();
    const password = data.password || generatedPassword;
    assertStrongPassword(password);
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await this.prisma.user.create({
      data: {
        email,
        fullName,
        role,
        organizationId,
        passwordHash,
        mustChangePassword: true,
        dateOfBirth,
        joinDate,
      },
    });
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { passwordHash: _, ...result } = user;
    return {
      ...result,
      ...(generatedPassword ? { temporaryPassword: generatedPassword } : {}),
    };
  }

  async update(id: string, data: any) {
    const user = await this.prisma.user.findFirst({ where: { id } });
    if (!user) throw new NotFoundException('User not found');

    const invalidatesSessions =
      data.password !== undefined ||
      data.role !== undefined ||
      data.status !== undefined;

    if (data.fullName !== undefined)
      data.fullName = requiredString(data.fullName, 'Họ tên', 200);
    if (data.role !== undefined)
      data.role = enumValue(data.role, Object.values(Role), 'Vai trò');
    if (data.status !== undefined)
      data.status = enumValue(
        data.status,
        Object.values(UserStatus),
        'Trạng thái',
      );
    if (data.dateOfBirth !== undefined)
      data.dateOfBirth = optionalDate(data.dateOfBirth, 'Ngày sinh');
    if (data.joinDate !== undefined)
      data.joinDate = optionalDate(data.joinDate, 'Ngày tham gia');
    if (data.avatarUrl) {
      const attachment = await this.prisma.attachment.findFirst({
        where: { url: data.avatarUrl, uploaderId: id },
        select: { id: true },
      });
      if (!attachment) {
        throw new BadRequestException(
          'Ảnh đại diện phải là tệp do chính bạn tải lên',
        );
      }
    }
    if (data.password) {
      assertStrongPassword(data.password);
      data.passwordHash = await bcrypt.hash(data.password, 10);
      delete data.password;
    }
    if (invalidatesSessions) data.sessionVersion = { increment: 1 };

    const updated = await this.prisma.user.update({
      where: { id },
      data,
    });
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { passwordHash: _, ...result } = updated;
    return result;
  }

  async remove(id: string, replacementOwnerId: string) {
    const user = await this.prisma.user.findFirst({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    const requestedReplacement = await this.prisma.user.findFirst({
      where: { id: replacementOwnerId, organizationId: user.organizationId },
      select: { id: true },
    });
    const replacement =
      requestedReplacement ??
      (await this.prisma.user.findFirst({
        where: { id: { not: id }, organizationId: user.organizationId },
        select: { id: true },
        orderBy: { createdAt: 'asc' },
      }));
    const ownedTaskCount = await this.prisma.task.count({
      where: { ownerId: id },
    });
    if (ownedTaskCount > 0 && !replacement) {
      throw new BadRequestException(
        'Không thể xoá người dùng cuối cùng khi họ còn sở hữu công việc',
      );
    }
    await this.prisma.$transaction(async (tx) => {
      const messageIds = (
        await tx.chatMessage.findMany({
          where: { userId: id },
          select: { id: true },
        })
      ).map((message) => message.id);

      if (messageIds.length) {
        await tx.chatMessage.updateMany({
          where: {
            OR: [
              { parentId: { in: messageIds } },
              { quotedMessageId: { in: messageIds } },
            ],
          },
          data: { parentId: null, quotedMessageId: null },
        });
        await tx.reminder.deleteMany({
          where: { messageId: { in: messageIds } },
        });
        await tx.mention.deleteMany({
          where: { messageId: { in: messageIds } },
        });
        await tx.chatAttachment.deleteMany({
          where: { messageId: { in: messageIds } },
        });
        await tx.chatMessage.deleteMany({ where: { id: { in: messageIds } } });
      }

      // Công việc vẫn được giữ lại và chuyển quyền sở hữu cho admin thực hiện xoá.
      if (ownedTaskCount > 0) {
        await tx.task.updateMany({
          where: { ownerId: id },
          data: { ownerId: replacement!.id },
        });
      }
      await tx.taskAssignee.deleteMany({ where: { userId: id } });
      await tx.taskComment.deleteMany({ where: { userId: id } });
      await tx.taskActivityLog.deleteMany({ where: { userId: id } });
      await tx.chatWorkspaceMember.deleteMany({ where: { userId: id } });
      await tx.chatThreadMember.deleteMany({ where: { userId: id } });
      await tx.notification.deleteMany({ where: { userId: id } });
      await tx.attachment.deleteMany({ where: { uploaderId: id } });
      await tx.reminder.deleteMany({ where: { userId: id } });
      await tx.mention.deleteMany({ where: { userId: id } });
      await tx.auditLog.updateMany({
        where: { userId: id },
        data: { userId: null },
      });
      await tx.user.delete({ where: { id } });
    });
    return { success: true };
  }

  async resetPassword(id: string) {
    const user = await this.prisma.user.findFirst({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    const password = temporaryPassword();
    const passwordHash = await bcrypt.hash(password, 10);
    await this.prisma.user.update({
      where: { id },
      data: {
        passwordHash,
        mustChangePassword: true,
        sessionVersion: { increment: 1 },
      },
    });
    return { success: true, temporaryPassword: password };
  }

  async changePassword(userId: string, oldPass: string, newPass: string) {
    const currentPassword = requiredSecret(oldPass, 'Mật khẩu cũ');
    const nextPassword = requiredSecret(newPass, 'Mật khẩu mới');
    const user = await this.prisma.user.findFirst({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      throw new BadRequestException('Mật khẩu cũ không chính xác');
    }

    assertStrongPassword(nextPassword);
    const passwordHash = await bcrypt.hash(nextPassword, 10);
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash,
        mustChangePassword: false,
        sessionVersion: { increment: 1 },
      },
      select: { sessionVersion: true },
    });
    return { success: true, sessionVersion: updated.sessionVersion };
  }
}
