import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';

// ALLOWED_DOMAIN là setting cấp nền tảng (organizationId = null). Dùng findFirst +
// update theo id thay vì findUnique/upsert theo compound key: Postgres coi NULL là
// distinct nên compound where có null không match được qua findUnique.
const GLOBAL_KEY = 'ALLOWED_DOMAIN';

@Injectable()
export class SettingsService {
  constructor(private prisma: PrismaService) {}

  async getDomain() {
    let setting = await this.prisma.setting.findFirst({
      where: { organizationId: null, key: GLOBAL_KEY },
    });
    if (!setting) {
      setting = await this.prisma.setting.create({
        data: { organizationId: null, key: GLOBAL_KEY, value: '9chum.vn' },
      });
    }
    return setting;
  }

  async setDomain(domain: string) {
    const safeDomain =
      typeof domain === 'string' ? domain.trim().toLowerCase() : '';
    if (
      !safeDomain ||
      safeDomain.length > 253 ||
      !/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(
        safeDomain,
      )
    ) {
      throw new BadRequestException('Tên miền không hợp lệ');
    }
    const existing = await this.prisma.setting.findFirst({
      where: { organizationId: null, key: GLOBAL_KEY },
    });
    if (existing) {
      return this.prisma.setting.update({
        where: { id: existing.id },
        data: { value: safeDomain },
      });
    }
    return this.prisma.setting.create({
      data: { organizationId: null, key: GLOBAL_KEY, value: safeDomain },
    });
  }
}
