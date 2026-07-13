# xManager rebrand + logo theo công ty + super-admin quản lý admin — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebrand "9Chum" → "xManager" (chuỗi sản phẩm), cho admin đổi logo công ty, và cho super-admin quản lý admin đầy đủ (thêm/reset/khoá).

**Architecture:** Row-level multi-tenancy đã có. Logo = cột `Organization.logoUrl` mới, upload qua `/files/upload` sẵn có, admin tự set org mình qua endpoint riêng, hiển thị ở sidebar (fallback text "xManager"). Super-admin quản lý admin qua các route con dưới `/organizations/:id/admins` (đã có `SuperAdminGuard`). Khoá admin = toggle `status` (reuse soft-delete, login đã tự chặn `INACTIVE`).

**Tech Stack:** NestJS + Prisma (PostgreSQL) API `apps/api`, Next.js `apps/web`, shared types `packages/shared`, Jest (unit) + Playwright (e2e API).

## Global Constraints

- Schema đổi bằng `npx prisma db push` — **KHÔNG** `migrate dev` (repo chưa từng có migrations; `migrate dev` sẽ reset/mất data). Cột mới `logoUrl` nullable → không data-loss.
- Repo **KHÔNG phải git** → không có bước `git commit`. Mỗi task kết bằng **Checkpoint** (build/test pass). Không chạy lệnh git.
- `packages/shared` build ra `dist/` — api/web dùng `@9chum/shared` từ `dist`. Đổi types phải rebuild shared (`npm run build -w @9chum/shared`) rồi restart dev server.
- Chỉ đổi **chuỗi sản phẩm** "9Chum" → "xManager". KHÔNG đổi package `@9chum/shared`, KHÔNG đổi org tenant tên "9Chum" trong DB, KHÔNG đổi email `superadmin@9chum.com`.
- Tất cả chuỗi UI mới = tiếng Việt. Code/identifier = tiếng Anh.
- Dev server: API `:6002` (`npm run start:dev` trong apps/api), Web `:6001`. QA accounts: `qa1@9chum.com`/`<redacted-test-password>`, super-admin `superadmin@9chum.com`/`<redacted-test-password>`.
- Role values: `ADMIN` | `MANAGER` | `USER`. Status: `ACTIVE` | `INACTIVE`.

---

## File Structure

**Create:**
- `apps/api/src/organizations/my-organization.controller.ts` — endpoint admin tự set logo org mình (JwtAuthGuard, không SuperAdminGuard).
- `apps/api/src/organizations/organizations.service.spec.ts` — unit test cho logo + admin mgmt (fake prisma).
- `apps/api/src/auth/auth.service.spec.ts` — unit test `validateUser` trả `organization`.
- `apps/web/app/settings/company/page.tsx` — trang admin đổi logo công ty.
- `apps/web/qa-branding-admin.spec.ts` — e2e API cho logo + admin mgmt.

**Modify:**
- `prisma/schema.prisma` — `Organization.logoUrl String?`.
- `packages/shared/src/types.ts` — `UserData.organization`.
- `apps/api/src/auth/auth.service.ts` — `validateUser` giữ `organization` subset.
- `apps/api/src/organizations/organizations.service.ts` — thêm `updateCurrentLogo`, `listAdmins`, `addAdmin`, `updateAdmin`.
- `apps/api/src/organizations/organizations.controller.ts` — thêm route admins.
- `apps/api/src/organizations/organizations.module.ts` — đăng ký `MyOrganizationController`.
- `apps/web/app/layout.tsx` — title/description.
- `apps/web/app/login/page.tsx` — "Đăng nhập xManager".
- `apps/web/components/ClientLayout.tsx` — logo động + link "Cài Đặt Công Ty" (ADMIN).
- `apps/web/app/superadmin/page.tsx` — dialog quản lý admin.

---

## Task 1: Rename "9Chum" → "xManager" (chuỗi sản phẩm)

**Files:**
- Modify: `apps/web/app/layout.tsx:16-17`
- Modify: `apps/web/app/login/page.tsx:42`

**Interfaces:**
- Consumes: nothing.
- Produces: nothing (chỉ đổi text hiển thị).

- [ ] **Step 1: Đổi metadata `layout.tsx`**

Sửa 2 dòng trong `apps/web/app/layout.tsx`:

```tsx
export const metadata: Metadata = {
  title: "xManager",
  description: "Hệ thống quản lý công việc và cộng tác nội bộ xManager",
```

- [ ] **Step 2: Đổi tiêu đề login**

`apps/web/app/login/page.tsx` dòng 42:

```tsx
          <CardTitle className="text-3xl font-extrabold tracking-tight">Đăng nhập xManager</CardTitle>
```

- [ ] **Step 3: Checkpoint — build web + xác nhận không còn chuỗi sản phẩm cũ**

Run:
```bash
cd /Users/djoker/Documents/ANTIGRAVITY/WEBAPP_9CHUM_MANGEMENT && npm run build -w web
grep -rn "9Chum\|9chum Manager" apps/web/app/layout.tsx apps/web/app/login/page.tsx
```
Expected: build PASS; grep không ra kết quả (rỗng). (Import `@9chum/shared` và `9chum-logo.svg` xử lý ở Task 5, chưa đụng ở đây.)

---

## Task 2: Schema `Organization.logoUrl`

**Files:**
- Modify: `prisma/schema.prisma` (model `Organization`, sau dòng `isActive`)

**Interfaces:**
- Consumes: nothing.
- Produces: cột `Organization.logoUrl: string | null` — Task 3/4/8 dùng.

- [ ] **Step 1: Thêm cột vào model `Organization`**

Trong `prisma/schema.prisma`, model `Organization`, thêm dòng sau `isActive  Boolean  @default(true)`:

```prisma
  logoUrl   String?
```

- [ ] **Step 2: Áp schema bằng db push (KHÔNG migrate)**

Run:
```bash
cd /Users/djoker/Documents/ANTIGRAVITY/WEBAPP_9CHUM_MANGEMENT && npx prisma db push
```
Expected: "Your database is now in sync with your Prisma schema." + "Generated Prisma Client". Không có prompt data-loss (cột nullable). Nếu bị hỏi reset → DỪNG, không đồng ý.

- [ ] **Step 3: Checkpoint — client có field**

Run:
```bash
grep -n "logoUrl" node_modules/.prisma/client/index.d.ts | head -3
```
Expected: có dòng chứa `logoUrl` trong type `Organization`.

---

## Task 3: `validateUser` trả `organization` + shared type

**Files:**
- Modify: `packages/shared/src/types.ts`
- Modify: `apps/api/src/auth/auth.service.ts:24`
- Test: `apps/api/src/auth/auth.service.spec.ts` (create)

**Interfaces:**
- Consumes: `Organization.logoUrl` (Task 2).
- Produces: `UserData.organization?: { name: string; logoUrl: string | null } | null`. `validateUser()` trả object có field `organization` (subset) khi user thuộc org, `null` khi không. Task 5 (web) đọc `user.organization.logoUrl`.

- [ ] **Step 1: Viết test đỏ cho `validateUser`**

Create `apps/api/src/auth/auth.service.spec.ts`:

```ts
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';

// Fake prisma tối thiểu: chỉ cần user.findUnique. bcrypt thật (không mock).
function makeService(user: any) {
  const prisma: any = { user: { findUnique: async () => user } };
  const jwt: any = { sign: () => 'tok' };
  return new AuthService(prisma, jwt);
}

const pwHash = bcrypt.hashSync('pw', 10);

describe('AuthService.validateUser', () => {
  it('trả organization subset {name, logoUrl} và bỏ passwordHash', async () => {
    const svc = makeService({
      id: 'u1', email: 'a@b.c', passwordHash: pwHash, status: 'ACTIVE', role: 'ADMIN',
      organizationId: 'o1', isSuperAdmin: false,
      organization: { id: 'o1', name: 'Acme', logoUrl: '/uploads/x.png', isActive: true },
    });
    const res = await svc.validateUser('a@b.c', 'pw');
    expect(res.organization).toEqual({ name: 'Acme', logoUrl: '/uploads/x.png' });
    expect(res.passwordHash).toBeUndefined();
  });

  it('super-admin (không org) → organization = null', async () => {
    const svc = makeService({
      id: 's1', email: 's@b.c', passwordHash: pwHash, status: 'ACTIVE', role: 'ADMIN',
      organizationId: null, isSuperAdmin: true, organization: null,
    });
    const res = await svc.validateUser('s@b.c', 'pw');
    expect(res.organization).toBeNull();
  });

  it('công ty vô hiệu hoá → null', async () => {
    const svc = makeService({
      id: 'u2', email: 'c@b.c', passwordHash: pwHash, status: 'ACTIVE', role: 'ADMIN',
      organizationId: 'o2', isSuperAdmin: false,
      organization: { id: 'o2', name: 'Dead', logoUrl: null, isActive: false },
    });
    expect(await svc.validateUser('c@b.c', 'pw')).toBeNull();
  });
});
```

- [ ] **Step 2: Chạy test — đỏ**

Run:
```bash
cd apps/api && npx jest auth.service.spec
```
Expected: FAIL — test đầu tiên: `res.organization` là `undefined` (hiện `validateUser` strip cả `organization`).

- [ ] **Step 3: Sửa `validateUser` giữ organization subset**

`apps/api/src/auth/auth.service.ts`, thay khối dòng 23-25:

```ts
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { passwordHash, organization, ...rest } = user;
      return {
        ...rest,
        organization: organization ? { name: organization.name, logoUrl: organization.logoUrl } : null,
      };
```

- [ ] **Step 4: Thêm field vào `UserData`**

`packages/shared/src/types.ts`, thêm trong interface `UserData` (sau `isSuperAdmin?`):

```ts
  organization?: { name: string; logoUrl: string | null } | null;
```

- [ ] **Step 5: Chạy test — xanh + rebuild shared**

Run:
```bash
cd /Users/djoker/Documents/ANTIGRAVITY/WEBAPP_9CHUM_MANGEMENT
cd apps/api && npx jest auth.service.spec && cd ../.. && npm run build -w @9chum/shared
```
Expected: 3 test PASS; shared build PASS.

- [ ] **Step 6: Checkpoint — build api**

Run: `cd /Users/djoker/Documents/ANTIGRAVITY/WEBAPP_9CHUM_MANGEMENT && npm run build -w api`
Expected: PASS.

---

## Task 4: Endpoint admin tự đổi logo org mình

**Files:**
- Modify: `apps/api/src/organizations/organizations.service.ts`
- Create: `apps/api/src/organizations/my-organization.controller.ts`
- Modify: `apps/api/src/organizations/organizations.module.ts`
- Test: `apps/api/src/organizations/organizations.service.spec.ts` (create)

**Interfaces:**
- Consumes: `Organization.logoUrl` (Task 2), `OrganizationsService` (đã có).
- Produces:
  - `OrganizationsService.updateCurrentLogo(organizationId: string, logoUrl: string | null): Promise<{ id: string; logoUrl: string | null }>`
  - Route `PATCH /my-organization/logo` body `{ logoUrl: string | null }` → `{ logoUrl }`. Guard `JwtAuthGuard`; chặn nếu `role !== 'ADMIN'` hoặc không có `organizationId` → 403.

- [ ] **Step 1: Viết test đỏ cho `updateCurrentLogo`**

Create `apps/api/src/organizations/organizations.service.spec.ts`:

```ts
import { OrganizationsService } from './organizations.service';

// Fake prisma: mỗi test bơm hàm cần thiết.
function svcWith(prisma: any) {
  return new OrganizationsService(prisma as any);
}

describe('OrganizationsService.updateCurrentLogo', () => {
  it('update logoUrl đúng org', async () => {
    const update = jest.fn().mockResolvedValue({ id: 'o1', logoUrl: '/uploads/l.png' });
    const svc = svcWith({ organization: { update } });
    const res = await svc.updateCurrentLogo('o1', '/uploads/l.png');
    expect(update).toHaveBeenCalledWith({
      where: { id: 'o1' },
      data: { logoUrl: '/uploads/l.png' },
      select: { id: true, logoUrl: true },
    });
    expect(res.logoUrl).toBe('/uploads/l.png');
  });
});
```

- [ ] **Step 2: Chạy test — đỏ**

Run: `cd apps/api && npx jest organizations.service.spec`
Expected: FAIL — `svc.updateCurrentLogo is not a function`.

- [ ] **Step 3: Thêm `updateCurrentLogo` vào service**

`apps/api/src/organizations/organizations.service.ts`, thêm method trong class (trước `}` cuối):

```ts
  // Admin công ty tự set/gỡ logo org mình. organizationId lấy từ token (không nhận từ body).
  async updateCurrentLogo(organizationId: string, logoUrl: string | null) {
    return this.prisma.organization.update({
      where: { id: organizationId },
      data: { logoUrl },
      select: { id: true, logoUrl: true },
    });
  }
```

- [ ] **Step 4: Tạo `MyOrganizationController`**

Create `apps/api/src/organizations/my-organization.controller.ts`:

```ts
import { Controller, Patch, Body, UseGuards, Req, ForbiddenException } from '@nestjs/common';
import { OrganizationsService } from './organizations.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { Request } from 'express';

// Self-service cho ADMIN công ty (KHÔNG super-admin). Base path riêng để tránh
// đụng SuperAdminGuard cấp class của OrganizationsController.
@UseGuards(JwtAuthGuard)
@Controller('my-organization')
export class MyOrganizationController {
  constructor(private readonly organizationsService: OrganizationsService) {}

  @Patch('logo')
  async updateLogo(@Body() body: { logoUrl?: string | null }, @Req() req: Request) {
    const user = req.user as any;
    if (user?.role !== 'ADMIN' || !user?.organizationId) {
      throw new ForbiddenException('Chỉ admin công ty mới đổi được logo');
    }
    return this.organizationsService.updateCurrentLogo(user.organizationId, body.logoUrl ?? null);
  }
}
```

- [ ] **Step 5: Đăng ký controller trong module**

`apps/api/src/organizations/organizations.module.ts`:

```ts
import { Module } from '@nestjs/common';
import { OrganizationsService } from './organizations.service';
import { OrganizationsController } from './organizations.controller';
import { MyOrganizationController } from './my-organization.controller';
import { PrismaService } from '../prisma.service';

@Module({
  controllers: [OrganizationsController, MyOrganizationController],
  providers: [OrganizationsService, PrismaService],
})
export class OrganizationsModule {}
```

- [ ] **Step 6: Chạy test — xanh + build**

Run:
```bash
cd apps/api && npx jest organizations.service.spec && cd /Users/djoker/Documents/ANTIGRAVITY/WEBAPP_9CHUM_MANGEMENT && npm run build -w api
```
Expected: test PASS; build PASS.

---

## Task 5: Logo động ở sidebar + trang `/settings/company` + nav link

**Files:**
- Modify: `apps/web/components/ClientLayout.tsx:6-7,169` + block ADMIN nav
- Create: `apps/web/app/settings/company/page.tsx`

**Interfaces:**
- Consumes: `UserData.organization` (Task 3), route `PATCH /my-organization/logo` (Task 4), `POST /files/upload` (đã có, trả `{ url }`).
- Produces: nothing (UI).

- [ ] **Step 1: Sidebar logo động — sửa import + render**

`apps/web/components/ClientLayout.tsx`:

Xoá dòng 6-7:
```tsx
import Image from 'next/image';
import logoSvg from '@/app/9chum-logo.svg';
```
(Nếu `Image` còn dùng chỗ khác trong file thì giữ dòng import `Image`; hiện chỉ dùng ở logo nên xoá cả hai an toàn.)

Thay block logo (dòng ~168-170):
```tsx
        <div className="h-16 flex items-center px-6 border-b">
          {user?.organization?.logoUrl ? (
            <img src={user.organization.logoUrl} alt="Logo" style={{ maxWidth: '110px', maxHeight: '40px', width: 'auto', height: 'auto' }} />
          ) : (
            <span className="text-2xl font-extrabold tracking-tight">xManager</span>
          )}
        </div>
```
(`<img>` thường: URL `/uploads/...` được `next.config` rewrite sang API `:6002`. `next/image` cần config domain — over-engineer.)

- [ ] **Step 2: Thêm nav link "Cài Đặt Công Ty" cho ADMIN**

`apps/web/components/ClientLayout.tsx`, trong block `{user?.role === 'ADMIN' && (` (sau link `/admin/users`, trước `</>`):

```tsx
          <Link href="/settings/company" className={`flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors ${pathname === '/settings/company' ? 'bg-primary/10 text-primary font-medium' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}>
            <Gear className="w-5 h-5" />
            <span>Cài Đặt Công Ty</span>
          </Link>
```
(`Gear` đã có trong import dòng 19.)

- [ ] **Step 3: Tạo trang `/settings/company`**

Create `apps/web/app/settings/company/page.tsx`:

```tsx
'use client';

import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/axios';
import { useAuthStore } from '@/lib/auth-store';

export default function CompanySettingsPage() {
  const { user, setUser } = useAuthStore();
  const [uploading, setUploading] = useState(false);
  const logoUrl = user?.organization?.logoUrl || '';

  // Cập nhật logo trong store để sidebar đổi ngay, không cần re-login.
  const applyLogo = (newLogoUrl: string | null) => {
    if (!user) return;
    setUser({
      ...user,
      organization: { name: user.organization?.name || '', logoUrl: newLogoUrl },
    });
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0]) return;
    try {
      setUploading(true);
      const formData = new FormData();
      formData.append('file', e.target.files[0]);
      const up = await api.post('/files/upload', formData);
      const url = up.data.url;
      await api.patch('/my-organization/logo', { logoUrl: url });
      applyLogo(url);
      alert('Đã cập nhật logo công ty!');
    } catch (err: any) {
      alert('Tải logo thất bại: ' + (err.response?.data?.message || err.message));
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = async () => {
    try {
      setUploading(true);
      await api.patch('/my-organization/logo', { logoUrl: null });
      applyLogo(null);
    } catch (err: any) {
      alert('Gỡ logo thất bại: ' + (err.response?.data?.message || err.message));
    } finally {
      setUploading(false);
    }
  };

  if (user?.role !== 'ADMIN') {
    return <div className="p-8 text-muted-foreground">Chỉ admin công ty mới truy cập được trang này.</div>;
  }

  return (
    <div className="p-8 max-w-2xl mx-auto w-full">
      <h1 className="text-3xl font-bold tracking-tight mb-6">Cài đặt Công ty</h1>
      <Card className="p-6">
        <h2 className="text-xl font-semibold mb-4">Logo công ty</h2>
        <p className="text-sm text-muted-foreground mb-4">
          Logo hiển thị ở thanh bên sau khi đăng nhập. Chưa đặt sẽ hiện chữ &quot;xManager&quot;.
        </p>
        <div className="flex items-center gap-6 mb-6">
          <div className="h-20 w-40 flex items-center justify-center border rounded-md bg-muted/30">
            {logoUrl ? (
              <img src={logoUrl} alt="Logo" style={{ maxWidth: '100%', maxHeight: '100%' }} />
            ) : (
              <span className="text-xl font-extrabold">xManager</span>
            )}
          </div>
          <div className="space-x-2">
            <Label htmlFor="logo-upload" className="cursor-pointer">
              <div className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80 h-9 px-4 py-2">
                {uploading ? 'Đang tải lên...' : 'Đổi logo'}
              </div>
            </Label>
            <input id="logo-upload" type="file" accept="image/*" className="hidden" onChange={handleUpload} disabled={uploading} />
            {logoUrl && (
              <Button variant="outline" onClick={handleRemove} disabled={uploading}>Gỡ logo</Button>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
```

- [ ] **Step 4: Checkpoint — build web**

Run: `cd /Users/djoker/Documents/ANTIGRAVITY/WEBAPP_9CHUM_MANGEMENT && npm run build -w web`
Expected: PASS. Nếu lỗi "Image imported but not used" → xoá dòng `import Image` (Step 1).

---

## Task 6: Super-admin quản lý admin (backend)

**Files:**
- Modify: `apps/api/src/organizations/organizations.service.ts`
- Modify: `apps/api/src/organizations/organizations.controller.ts`
- Test: `apps/api/src/organizations/organizations.service.spec.ts` (thêm)

**Interfaces:**
- Consumes: `OrganizationsService`, `PrismaService`.
- Produces:
  - `listAdmins(orgId): Promise<AdminView[]>` — `AdminView = { id, email, fullName, status, mustChangePassword }`.
  - `addAdmin(orgId, { email, fullName?, password? }): Promise<AdminView>`.
  - `updateAdmin(orgId, userId, { password?, status? }): Promise<AdminView>`.
  - Routes (SuperAdminGuard): `GET /organizations/:id/admins`, `POST /organizations/:id/admins`, `PATCH /organizations/:id/admins/:userId`.

- [ ] **Step 1: Viết test đỏ cho admin mgmt**

Thêm vào `apps/api/src/organizations/organizations.service.spec.ts`:

```ts
const ADMIN_SELECT = { id: true, email: true, fullName: true, status: true, mustChangePassword: true };

describe('OrganizationsService admin mgmt', () => {
  it('addAdmin: tạo ADMIN gắn org, mustChangePassword=true', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'a1', email: 'x@y.z', fullName: 'X', status: 'ACTIVE', mustChangePassword: true });
    const prisma: any = {
      organization: { findUnique: jest.fn().mockResolvedValue({ id: 'o1', isActive: true }) },
      user: { findUnique: jest.fn().mockResolvedValue(null), create },
    };
    const svc = svcWith(prisma);
    const res = await svc.addAdmin('o1', { email: 'x@y.z', fullName: 'X' });
    const arg = create.mock.calls[0][0];
    expect(arg.data.organizationId).toBe('o1');
    expect(arg.data.role).toBe('ADMIN');
    expect(arg.data.mustChangePassword).toBe(true);
    expect(res.email).toBe('x@y.z');
  });

  it('addAdmin: email trùng → throw', async () => {
    const prisma: any = {
      organization: { findUnique: jest.fn().mockResolvedValue({ id: 'o1', isActive: true }) },
      user: { findUnique: jest.fn().mockResolvedValue({ id: 'dup' }), create: jest.fn() },
    };
    await expect(svcWith(prisma).addAdmin('o1', { email: 'dup@y.z' })).rejects.toThrow();
  });

  it('updateAdmin: user không thuộc org → throw (404)', async () => {
    const prisma: any = { user: { findFirst: jest.fn().mockResolvedValue(null), update: jest.fn() } };
    await expect(svcWith(prisma).updateAdmin('o1', 'uX', { status: 'INACTIVE' })).rejects.toThrow();
  });

  it('updateAdmin: toggle status gọi update đúng', async () => {
    const update = jest.fn().mockResolvedValue({ id: 'a1', email: 'x@y.z', fullName: 'X', status: 'INACTIVE', mustChangePassword: false });
    const prisma: any = {
      user: { findFirst: jest.fn().mockResolvedValue({ id: 'a1' }), update },
    };
    const res = await svcWith(prisma).updateAdmin('o1', 'a1', { status: 'INACTIVE' });
    expect(update).toHaveBeenCalledWith({ where: { id: 'a1' }, data: { status: 'INACTIVE' }, select: ADMIN_SELECT });
    expect(res.status).toBe('INACTIVE');
  });
});
```

- [ ] **Step 2: Chạy test — đỏ**

Run: `cd apps/api && npx jest organizations.service.spec`
Expected: FAIL — `addAdmin`/`updateAdmin` chưa tồn tại.

- [ ] **Step 3: Thêm 3 method vào service**

`apps/api/src/organizations/organizations.service.ts`, thêm trong class:

```ts
  private readonly adminSelect = { id: true, email: true, fullName: true, status: true, mustChangePassword: true };

  async listAdmins(orgId: string) {
    const org = await this.prisma.organization.findUnique({ where: { id: orgId } });
    if (!org) throw new NotFoundException('Không tìm thấy công ty');
    return this.prisma.user.findMany({
      where: { organizationId: orgId, role: 'ADMIN' },
      select: this.adminSelect,
      orderBy: { createdAt: 'asc' },
    });
  }

  async addAdmin(orgId: string, data: { email: string; fullName?: string; password?: string }) {
    const org = await this.prisma.organization.findUnique({ where: { id: orgId } });
    if (!org) throw new NotFoundException('Không tìm thấy công ty');
    if (!org.isActive) throw new BadRequestException('Công ty đang bị vô hiệu hoá');
    const email = data.email?.trim();
    if (!email) throw new BadRequestException('Email là bắt buộc');
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new BadRequestException('Email đã được sử dụng');
    const passwordHash = await bcrypt.hash(data.password || '123456', 10);
    return this.prisma.user.create({
      data: {
        email,
        fullName: data.fullName?.trim() || email,
        role: 'ADMIN',
        organizationId: orgId,
        passwordHash,
        mustChangePassword: true,
        status: 'ACTIVE',
      },
      select: this.adminSelect,
    });
  }

  async updateAdmin(orgId: string, userId: string, data: { password?: string; status?: 'ACTIVE' | 'INACTIVE' }) {
    const target = await this.prisma.user.findFirst({ where: { id: userId, organizationId: orgId, role: 'ADMIN' } });
    if (!target) throw new NotFoundException('Không tìm thấy admin trong công ty này');
    const patch: any = {};
    if (data.password) {
      patch.passwordHash = await bcrypt.hash(data.password, 10);
      patch.mustChangePassword = true;
    }
    if (data.status === 'ACTIVE' || data.status === 'INACTIVE') patch.status = data.status;
    return this.prisma.user.update({ where: { id: userId }, data: patch, select: this.adminSelect });
  }
```

- [ ] **Step 4: Thêm routes vào controller**

`apps/api/src/organizations/organizations.controller.ts`, thêm imports `Delete`? không cần. Thêm methods trong class:

```ts
  @Get(':id/admins')
  listAdmins(@Param('id') id: string) {
    return this.organizationsService.listAdmins(id);
  }

  @Post(':id/admins')
  addAdmin(@Param('id') id: string, @Body() body: any) {
    return this.organizationsService.addAdmin(id, body);
  }

  @Patch(':id/admins/:userId')
  updateAdmin(@Param('id') id: string, @Param('userId') userId: string, @Body() body: any) {
    return this.organizationsService.updateAdmin(id, userId, body);
  }
```

- [ ] **Step 5: Chạy test — xanh + build**

Run:
```bash
cd apps/api && npx jest organizations.service.spec && cd /Users/djoker/Documents/ANTIGRAVITY/WEBAPP_9CHUM_MANGEMENT && npm run build -w api
```
Expected: tất cả test PASS; build PASS. (`NotFoundException`/`BadRequestException`/`bcrypt` đã import sẵn ở đầu service.)

---

## Task 7: Super-admin UI — dialog quản lý admin

**Files:**
- Modify: `apps/web/app/superadmin/page.tsx`

**Interfaces:**
- Consumes: `GET/POST /organizations/:id/admins`, `PATCH /organizations/:id/admins/:userId` (Task 6).
- Produces: nothing (UI).

- [ ] **Step 1: Thêm state + hàm gọi API quản lý admin**

`apps/web/app/superadmin/page.tsx`, thêm sau state `creating` (dòng 29):

```tsx
  const [adminOrg, setAdminOrg] = useState<any>(null); // org đang mở dialog quản lý admin
  const [admins, setAdmins] = useState<any[]>([]);
  const [newAdmin, setNewAdmin] = useState({ email: '', fullName: '', password: '' });

  const openAdmins = async (org: any) => {
    setAdminOrg(org);
    setNewAdmin({ email: '', fullName: '', password: '' });
    try {
      const res = await api.get(`/organizations/${org.id}/admins`);
      setAdmins(res.data);
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Không tải được danh sách admin');
    }
  };

  const addAdmin = async () => {
    try {
      await api.post(`/organizations/${adminOrg.id}/admins`, {
        email: newAdmin.email.trim(),
        fullName: newAdmin.fullName.trim(),
        password: newAdmin.password || undefined,
      });
      toast.success('Đã thêm admin');
      openAdmins(adminOrg);
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Thêm admin thất bại');
    }
  };

  const resetAdminPassword = async (admin: any) => {
    const pw = prompt(`Mật khẩu mới cho ${admin.email}:`);
    if (!pw) return;
    try {
      await api.patch(`/organizations/${adminOrg.id}/admins/${admin.id}`, { password: pw });
      toast.success('Đã reset mật khẩu');
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Reset thất bại');
    }
  };

  const toggleAdminStatus = async (admin: any) => {
    const next = admin.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await api.patch(`/organizations/${adminOrg.id}/admins/${admin.id}`, { status: next });
      toast.success(next === 'INACTIVE' ? 'Đã khoá admin' : 'Đã mở khoá admin');
      openAdmins(adminOrg);
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Cập nhật thất bại');
    }
  };
```

- [ ] **Step 2: Thêm nút "Quản lý admin" vào mỗi dòng công ty**

Trong `<TableCell className="text-right">` chứa nút toggleActive (dòng ~118-122), thêm nút trước nó:

```tsx
                    <TableCell className="text-right space-x-2">
                      <Button variant="outline" size="sm" onClick={() => openAdmins(org)}>
                        Quản lý admin
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => toggleActive(org)}>
                        {org.isActive ? 'Vô hiệu hoá' : 'Kích hoạt'}
                      </Button>
                    </TableCell>
```

- [ ] **Step 3: Thêm Dialog quản lý admin**

Trước `</div>` cuối cùng của return (sau Dialog tạo công ty, dòng ~171), thêm:

```tsx
      <Dialog open={!!adminOrg} onOpenChange={(o) => !o && setAdminOrg(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Quản lý admin — {adminOrg?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {admins.map((a) => (
              <div key={a.id} className="flex items-center justify-between border rounded-md p-3">
                <div>
                  <p className="text-sm font-medium">{a.fullName}</p>
                  <p className="text-xs text-muted-foreground">{a.email} · {a.status === 'ACTIVE' ? 'Hoạt động' : 'Đã khoá'}</p>
                </div>
                <div className="space-x-2">
                  <Button variant="outline" size="sm" onClick={() => resetAdminPassword(a)}>Reset mật khẩu</Button>
                  <Button variant="outline" size="sm" onClick={() => toggleAdminStatus(a)}>
                    {a.status === 'ACTIVE' ? 'Khoá' : 'Mở khoá'}
                  </Button>
                </div>
              </div>
            ))}
            {admins.length === 0 && <p className="text-sm text-muted-foreground">Chưa có admin.</p>}
            <div className="border-t pt-3 space-y-2">
              <Label>Thêm admin mới</Label>
              <Input placeholder="Email" value={newAdmin.email} onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })} />
              <Input placeholder="Họ tên" value={newAdmin.fullName} onChange={(e) => setNewAdmin({ ...newAdmin, fullName: e.target.value })} />
              <Input placeholder="Mật khẩu (bỏ trống = 123456)" type="password" value={newAdmin.password} onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAdminOrg(null)}>Đóng</Button>
            <Button onClick={addAdmin} disabled={!newAdmin.email.trim()}>Thêm admin</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
```

- [ ] **Step 4: Checkpoint — build web**

Run: `cd /Users/djoker/Documents/ANTIGRAVITY/WEBAPP_9CHUM_MANGEMENT && npm run build -w web`
Expected: PASS.

---

## Task 8: E2E API — logo + quản lý admin

**Files:**
- Create: `apps/web/qa-branding-admin.spec.ts`

**Interfaces:**
- Consumes: tất cả endpoint Task 3/4/6. Cần API `:6002` chạy + super-admin từ backfill.

- [ ] **Step 1: Restart dev server để nạp code mới**

Rebuild shared đã làm ở Task 3. Restart API (nạp schema + controller mới):
```bash
cd /Users/djoker/Documents/ANTIGRAVITY/WEBAPP_9CHUM_MANGEMENT
pkill -f "nest start" 2>/dev/null; sleep 2
cd apps/api && (npm run start:dev > /tmp/xmgr-api.log 2>&1 &) 
```
Đợi tới khi `curl -s -o /dev/null -w "%{http_code}" http://localhost:6002/auth/me` trả `401` (server lên).

- [ ] **Step 2: Viết e2e spec**

Create `apps/web/qa-branding-admin.spec.ts`:

```ts
import { test, expect, request as pwRequest, APIRequestContext } from '@playwright/test';

const API = 'http://localhost:6002';
const SUPER = { email: 'superadmin@9chum.com', password: '<redacted-test-password>' };

async function loginCtx(email: string, password: string): Promise<APIRequestContext> {
  const ctx = await pwRequest.newContext({ baseURL: API });
  const res = await ctx.post('/auth/login', { data: { email, password } });
  expect(res.ok(), `login ${email} (${res.status()})`).toBeTruthy();
  return ctx;
}

test.describe('Branding logo + quản lý admin', () => {
  test.describe.configure({ mode: 'serial' });
  test.setTimeout(60000);

  const stamp = Date.now();
  const emailA = `ba-admin-${stamp}@tenant.test`;
  const PASS = 'pass1234';
  let sa: APIRequestContext;
  let orgId = '';

  test.beforeAll(async () => {
    sa = await loginCtx(SUPER.email, SUPER.password);
    const r = await sa.post('/organizations', {
      data: { name: `OrgA ${stamp}`, adminEmail: emailA, adminFullName: 'Admin A', adminPassword: PASS },
    });
    expect(r.ok()).toBeTruthy();
    orgId = (await r.json()).organization.id;
  });

  test.afterAll(async () => { await sa?.dispose(); });

  test('admin set logo → login trả organization.logoUrl', async () => {
    const a = await loginCtx(emailA, PASS);
    const patch = await a.patch('/my-organization/logo', { data: { logoUrl: '/uploads/test-logo.png' } });
    expect(patch.ok()).toBeTruthy();
    // login lại → user.organization.logoUrl phản ánh
    const re = await pwRequest.newContext({ baseURL: API });
    const lr = await re.post('/auth/login', { data: { email: emailA, password: PASS } });
    const body = await lr.json();
    expect(body.user.organization.logoUrl).toBe('/uploads/test-logo.png');
    await re.dispose();
    await a.dispose();
  });

  test('super-admin thêm admin thứ 2 → login được; reset pass; khoá chặn login', async () => {
    const email2 = `ba-admin2-${stamp}@tenant.test`;
    const add = await sa.post(`/organizations/${orgId}/admins`, { data: { email: email2, fullName: 'Admin 2', password: PASS } });
    expect(add.ok()).toBeTruthy();
    const admin2 = await add.json();

    // login được
    let ctx = await pwRequest.newContext({ baseURL: API });
    expect((await ctx.post('/auth/login', { data: { email: email2, password: PASS } })).ok()).toBeTruthy();
    await ctx.dispose();

    // reset pass → pass cũ hỏng, pass mới OK
    const newPass = 'newpass99';
    expect((await sa.patch(`/organizations/${orgId}/admins/${admin2.id}`, { data: { password: newPass } })).ok()).toBeTruthy();
    ctx = await pwRequest.newContext({ baseURL: API });
    expect((await ctx.post('/auth/login', { data: { email: email2, password: PASS } })).status()).toBe(401);
    expect((await ctx.post('/auth/login', { data: { email: email2, password: newPass } })).ok()).toBeTruthy();
    await ctx.dispose();

    // khoá (INACTIVE) → login 401
    expect((await sa.patch(`/organizations/${orgId}/admins/${admin2.id}`, { data: { status: 'INACTIVE' } })).ok()).toBeTruthy();
    ctx = await pwRequest.newContext({ baseURL: API });
    expect((await ctx.post('/auth/login', { data: { email: email2, password: newPass } })).status()).toBe(401);
    await ctx.dispose();
  });

  test('non-super-admin gọi /organizations/:id/admins → 403', async () => {
    const a = await loginCtx(emailA, PASS);
    const res = await a.get(`/organizations/${orgId}/admins`);
    expect(res.status()).toBe(403);
    await a.dispose();
  });

  test('admin không phải super-admin: PATCH /my-organization/logo chỉ sửa org mình', async () => {
    // Admin A đổi logo — không có tham số orgId nào để trỏ org khác (endpoint lấy từ token)
    const a = await loginCtx(emailA, PASS);
    const res = await a.patch('/my-organization/logo', { data: { logoUrl: null } });
    expect(res.ok()).toBeTruthy();
    expect((await res.json()).logoUrl).toBeNull();
    await a.dispose();
  });
});
```

- [ ] **Step 3: Chạy e2e**

Run:
```bash
cd /Users/djoker/Documents/ANTIGRAVITY/WEBAPP_9CHUM_MANGEMENT/apps/web && npx playwright test qa-branding-admin.spec.ts --reporter=list
```
Expected: 4 test PASS. Nếu login super-admin fail → chạy `npx tsx prisma/backfill_orgs.ts` từ root trước.

- [ ] **Step 4: Dọn org test**

Run: `cd /Users/djoker/Documents/ANTIGRAVITY/WEBAPP_9CHUM_MANGEMENT && npx tsx prisma/cleanup_test_orgs.ts`
Expected: "Đã xoá 1 org test..." (org `OrgA <stamp>`). (Mẫu tên `OrgA ` khớp `cleanup_test_orgs.ts`.)

---

## Task 9: Full build + live verify + cập nhật docs

**Files:**
- Modify: `HANDOVER.md`
- Modify: memory `9chum-multitenancy.md` (nếu cần ghi chú xManager/logo)

**Interfaces:**
- Consumes: mọi task trên.

- [ ] **Step 1: Full build monorepo**

Run: `cd /Users/djoker/Documents/ANTIGRAVITY/WEBAPP_9CHUM_MANGEMENT && npm run build`
Expected: turbo shared+api+web đều PASS.

- [ ] **Step 2: Chạy toàn bộ unit test api**

Run: `cd apps/api && npx jest`
Expected: các spec mới PASS; `prisma.middleware.spec` 7/7 PASS. (2 spec `notifications.*` fail sẵn từ trước — không phải regression.)

- [ ] **Step 3: Live verify tay (theo memory 9chum-local-run-setup)**

- Web `:6001` → trang login hiện "Đăng nhập xManager"; tab title "xManager".
- Login `qa1@9chum.com` (ADMIN org "9Chum") → sidebar hiện "xManager" (chưa có logo) → vào "Cài Đặt Công Ty" → upload 1 ảnh → sidebar đổi logo ngay. Reload trang → logo giữ (persist store). Đăng xuất/đăng nhập lại → logo vẫn đúng (login trả `organization.logoUrl`).
- Login `superadmin@9chum.com` → `/superadmin` → "Quản lý admin" 1 công ty → thêm admin, reset mật khẩu, khoá → thử đăng nhập admin đó xác nhận hành vi.

- [ ] **Step 4: Cập nhật HANDOVER.md**

Thêm mục nhật ký ngày 2026-07-13 (tiếng Việt) mô tả: rename xManager, cột `Organization.logoUrl` + `PATCH /my-organization/logo`, super-admin admin mgmt (`/organizations/:id/admins`), file mới/đổi. Ghi rõ đã `db push` (không migrate) + cần backfill trên env mới.

- [ ] **Step 5: Checkpoint cuối**

Xác nhận: build PASS, unit test mới PASS, e2e `qa-branding-admin` PASS, org test đã dọn, 2 dev server chạy. Báo cáo hoàn tất cho user (tiếng Việt).

---

## Notes

- **Existing logged-in admins:** user persist trong localStorage từ trước KHÔNG có field `organization` → thấy fallback "xManager" tới khi đăng nhập lại. Chấp nhận (không cần migration client-side).
- **Token còn hạn sau khi khoá admin:** JWT stateless, token cũ dùng được tới khi hết hạn (7 ngày) — nhưng `JwtStrategy.validate` load lại user và chặn `status !== 'ACTIVE'` mỗi request, nên khoá có hiệu lực NGAY ở mọi request tiếp theo (không chỉ lúc login). Không cần blacklist.
- **`9chum-logo.svg`:** không còn import sau Task 5. Để nguyên trên đĩa (xoá tuỳ ý, không bắt buộc).
