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
    const payload = {
      email: user.email,
      sub: user.id,
      role: user.role,
      organizationId: user.organizationId ?? null,
      isSuperAdmin: !!user.isSuperAdmin,
    };
    return {
      access_token: this.jwtService.sign(payload),
      user,
    };
  }
}
