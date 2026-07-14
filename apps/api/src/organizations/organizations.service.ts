import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import * as bcrypt from 'bcrypt';
import { assertStrongPassword, temporaryPassword } from '../auth/password';
import { emailAddress, requiredString, uploadPath } from '../common/validation';

// Quản lý công ty — chỉ super-admin gọi (request context isSuperAdmin=true → tenant
// middleware bỏ qua, nên tạo user khác org / liệt kê mọi org đều không bị scope).
@Injectable()
export class OrganizationsService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    return this.prisma.organization.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { users: true, tasks: true } } },
      take: 1_000,
    });
  }

  // Tạo công ty + tài khoản admin đầu tiên (một giao dịch: rollback org nếu tạo admin lỗi).
  async create(data: {
    name: string;
    adminEmail: string;
    adminFullName?: string;
    adminPassword?: string;
  }) {
    const name = requiredString(data.name, 'Tên công ty', 200);
    const adminEmail = emailAddress(data.adminEmail, 'Email admin');

    const existing = await this.prisma.user.findUnique({
      where: { email: adminEmail },
    });
    if (existing) throw new BadRequestException('Email đã được sử dụng');

    const suppliedPassword = data.adminPassword;
    const password = suppliedPassword || temporaryPassword();
    const generatedPassword = suppliedPassword ? null : password;
    assertStrongPassword(password);
    const passwordHash = await bcrypt.hash(password, 10);
    const [org, admin] = await this.prisma.$transaction(async (tx) => {
      const org = await tx.organization.create({ data: { name } });
      const admin = await tx.user.create({
        data: {
          email: adminEmail,
          fullName: data.adminFullName?.trim() || adminEmail,
          role: 'ADMIN',
          organizationId: org.id,
          passwordHash,
          mustChangePassword: true,
        },
        select: { id: true, email: true, fullName: true, role: true },
      });
      return [org, admin] as const;
    });
    return {
      organization: org,
      admin,
      ...(generatedPassword ? { temporaryPassword: generatedPassword } : {}),
    };
  }

  async update(id: string, data: { name?: string; isActive?: boolean }) {
    const org = await this.prisma.organization.findUnique({ where: { id } });
    if (!org) throw new NotFoundException('Không tìm thấy công ty');
    const updateData = {
      name:
        data.name === undefined
          ? undefined
          : requiredString(data.name, 'Tên công ty', 200),
      isActive: typeof data.isActive === 'boolean' ? data.isActive : undefined,
    };
    if (!(org.isActive && data.isActive === false)) {
      return this.prisma.organization.update({
        where: { id },
        data: updateData,
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const organization = await tx.organization.update({
        where: { id },
        data: updateData,
      });
      await tx.user.updateMany({
        where: { organizationId: id },
        data: { sessionVersion: { increment: 1 } },
      });
      return organization;
    });
  }

  // Admin công ty tự set/gỡ logo org mình. organizationId lấy từ token (không nhận từ body).
  async updateCurrentLogo(
    organizationId: string,
    userId: string,
    logoUrl: string | null,
  ) {
    const safeLogoUrl = uploadPath(logoUrl, 'Logo');
    if (safeLogoUrl) {
      const attachment = await this.prisma.attachment.findFirst({
        where: { url: safeLogoUrl, uploaderId: userId },
        select: { id: true },
      });
      if (!attachment) {
        throw new BadRequestException('Logo phải là tệp do chính bạn tải lên');
      }
    }
    return this.prisma.organization.update({
      where: { id: organizationId },
      data: { logoUrl: safeLogoUrl },
      select: { id: true, logoUrl: true },
    });
  }

  private readonly adminSelect = {
    id: true,
    email: true,
    fullName: true,
    status: true,
    mustChangePassword: true,
  };

  async listAdmins(orgId: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id: orgId },
    });
    if (!org) throw new NotFoundException('Không tìm thấy công ty');
    return this.prisma.user.findMany({
      where: { organizationId: orgId, role: 'ADMIN' },
      select: this.adminSelect,
      orderBy: { createdAt: 'asc' },
      take: 1_000,
    });
  }

  async addAdmin(
    orgId: string,
    data: { email: string; fullName?: string; password?: string },
  ) {
    const org = await this.prisma.organization.findUnique({
      where: { id: orgId },
    });
    if (!org) throw new NotFoundException('Không tìm thấy công ty');
    if (!org.isActive)
      throw new BadRequestException('Công ty đang bị vô hiệu hoá');
    const email = emailAddress(data.email);
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new BadRequestException('Email đã được sử dụng');
    const suppliedPassword = data.password;
    const password = suppliedPassword || temporaryPassword();
    const generatedPassword = suppliedPassword ? null : password;
    assertStrongPassword(password);
    const passwordHash = await bcrypt.hash(password, 10);
    const admin = await this.prisma.user.create({
      data: {
        email,
        fullName: data.fullName
          ? requiredString(data.fullName, 'Họ tên', 200)
          : email,
        role: 'ADMIN',
        organizationId: orgId,
        passwordHash,
        mustChangePassword: true,
        status: 'ACTIVE',
      },
      select: this.adminSelect,
    });
    return {
      ...admin,
      ...(generatedPassword ? { temporaryPassword: generatedPassword } : {}),
    };
  }

  async updateAdmin(
    orgId: string,
    userId: string,
    data: { password?: string; status?: 'ACTIVE' | 'INACTIVE' },
  ) {
    const target = await this.prisma.user.findFirst({
      where: { id: userId, organizationId: orgId, role: 'ADMIN' },
    });
    if (!target)
      throw new NotFoundException('Không tìm thấy admin trong công ty này');
    const patch: any = {};
    let invalidatesSessions = false;
    if (data.password) {
      assertStrongPassword(data.password);
      patch.passwordHash = await bcrypt.hash(data.password, 10);
      patch.mustChangePassword = true;
      invalidatesSessions = true;
    }
    if (data.status === 'ACTIVE' || data.status === 'INACTIVE') {
      patch.status = data.status;
      invalidatesSessions = true;
    }
    if (invalidatesSessions) patch.sessionVersion = { increment: 1 };
    return this.prisma.user.update({
      where: { id: userId },
      data: patch,
      select: this.adminSelect,
    });
  }
}
