import { AsyncLocalStorage } from 'async_hooks';

// Ngữ cảnh tenant cho mỗi HTTP request. TenantContextInterceptor mở scope này
// sau khi JwtAuthGuard set req.user; Prisma middleware đọc nó để auto-scope query.
// Ngoài request (cron, auth trước khi đăng nhập) → getStore() trả undefined → no-op.
export interface TenantStore {
  organizationId: string | null;
  isSuperAdmin: boolean;
}

export const tenantStorage = new AsyncLocalStorage<TenantStore>();

export function getTenant(): TenantStore | undefined {
  return tenantStorage.getStore();
}
