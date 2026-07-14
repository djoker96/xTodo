import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma.service';
import * as bcrypt from 'bcrypt';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async validateUser(email: string, pass: string): Promise<any> {
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { organization: true },
    });
    if (
      user &&
      user.status === 'ACTIVE' &&
      (await bcrypt.compare(pass, user.passwordHash))
    ) {
      // Chặn đăng nhập nếu công ty bị vô hiệu hoá (super-admin không thuộc org nào → luôn cho qua)
      if (user.organization && !user.organization.isActive) {
        return null;
      }
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { passwordHash, organization, ...rest } = user;
      return {
        ...rest,
        organization: organization
          ? { name: organization.name, logoUrl: organization.logoUrl }
          : null,
      };
    }
    return null;
  }

  async login(user: any) {
    const { sessionVersion, ...safeUser } = user;
    const payload = {
      email: safeUser.email,
      sub: safeUser.id,
      role: safeUser.role,
      organizationId: safeUser.organizationId ?? null,
      isSuperAdmin: !!safeUser.isSuperAdmin,
      sv: sessionVersion,
    };
    return {
      access_token: this.jwtService.sign(payload),
      user: safeUser,
    };
  }

  async revokeSessionForToken(token?: string): Promise<string | null> {
    if (!token) return null;

    try {
      const payload = await this.jwtService.verifyAsync<{
        sub?: unknown;
        sv?: unknown;
      }>(token);
      if (
        typeof payload.sub !== 'string' ||
        typeof payload.sv !== 'number' ||
        !Number.isInteger(payload.sv)
      ) {
        return null;
      }

      const result = await this.prisma.user.updateMany({
        where: { id: payload.sub, sessionVersion: payload.sv },
        data: { sessionVersion: { increment: 1 } },
      });
      return result.count === 1 ? payload.sub : null;
    } catch {
      // Logout must still clear a malformed, expired, or already-revoked cookie.
      return null;
    }
  }
}
