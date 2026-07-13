import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaClient, Prisma } from '@prisma/client';
import { getTenant } from './common/tenant-context';

// Model có cột organizationId cần auto-scope khi liệt kê.
// Setting KHÔNG nằm đây: chỉ truy cập bằng key (counter mã task = compound
// [organizationId, key]; ALLOWED_DOMAIN = global org=null) — không nơi nào findMany;
// auto-scope sẽ phá việc đọc setting global.
const TENANT_MODELS = new Set<string>([
  'User',
  'Task',
  'ChatWorkspace',
  'AuditLog',
]);

// Chỉ scope các thao tác liệt kê/tổng hợp. Bỏ findUnique/update/delete: Prisma
// cấm thêm field non-unique vào where của findUnique; các path đó địa chỉ bằng
// UUID (không đoán được) + được check org explicit ở service chỗ nhạy cảm.
const SCOPED_ACTIONS = new Set<Prisma.PrismaAction>([
  'findMany',
  'findFirst',
  'findFirstOrThrow',
  'count',
  'aggregate',
  'groupBy',
]);

// Belt-and-suspenders: khi có ngữ cảnh request (không phải super-admin), tự chèn
// where organizationId cho các model tenant. Đây là lớp phòng thủ thứ 2; filter
// explicit ở service là nguồn đúng chính. Cron/auth (không có store) → no-op.
export const tenantMiddleware: Prisma.Middleware = async (params, next) => {
  const store = getTenant();
  if (
    store &&
    !store.isSuperAdmin &&
    store.organizationId &&
    params.model &&
    TENANT_MODELS.has(params.model) &&
    SCOPED_ACTIONS.has(params.action)
  ) {
    params.args = params.args ?? {};
    params.args.where = {
      AND: [params.args.where ?? {}, { organizationId: store.organizationId }],
    };
  }
  return next(params);
};

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  async onModuleInit() {
    this.$use(tenantMiddleware);
    await this.$connect();
  }
}
