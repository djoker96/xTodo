# Quản Lý Tệp Tin (File Manager + 500MB Quota) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rename the "Quản lý tài liệu" page to "Quản lý tệp tin", scope it to the current user's own files, enforce a 500MB per-user upload quota, and add delete (single + bulk), two view modes (preview grid / compact list), and date/size sorting.

**Architecture:** All server changes live in the existing `FilesController` (NestJS, no service layer exists for this module — keep it that way). Quota is computed on demand with a Prisma `SUM(size)` aggregate over the user's `Attachment` rows — **no schema change needed**. The web page (`apps/web/app/files/page.tsx`) is rewritten as a single client component using existing shadcn ui components (Card, Button, Checkbox, Select, Table) and sonner toasts. Sorting and view-mode are pure client state.

**Tech Stack:** NestJS 11 (jest + ts-jest for unit tests), Next.js 16 (App Router), Prisma (postgres, docker `9chum_postgres` on :5434), multer diskStorage → `apps/api/uploads/`, Playwright e2e in `apps/web/*.spec.ts`, sonner, @phosphor-icons/react.

## Global Constraints

Spec requirements (verbatim from the request, translated):

- Page name changes from "quản lý tài liệu" to **"quản lý tệp tin"** (page title AND sidebar nav label).
- Each user account has **500MB** (`500 * 1024 * 1024` bytes) for uploaded files.
- The page allows **deleting uploaded files** to free quota for further use.
- When quota is full, every upload attempt must show the exact message: **"Dung lượng của bạn không còn trống để lưu trữ tệp tin."**
- Files uploaded by **other users must NOT appear** on this page — only your own files and your own usage.
- UI has **2 view modes**: (1) preview (grid with image thumbnails), (2) compact list. Has **bulk edit** (select multiple files to delete), **sort by date**, **sort by size**.

Environment constraints:

- **This repo is NOT a git repository.** There are no commit steps in this plan. Final task logs the work in `HANDOVER.md` Daily Log (project convention).
- **Rule (user, 2026-07-12): repo without git ⇒ prod-mode OFF.** Run both servers in dev/watch mode so changes hot-reload — no rebuild+restart cycle: Web = `npm run dev` (next dev -p 6001) from `apps/web`; API = `npm run dev` (nest start --watch, port 6002 from `.env`) from `apps/api`. If prod-mode processes are running, kill them first (`lsof -ti:6001,6002 | xargs kill`).
- `apps/web/AGENTS.md` warning: this Next.js version has breaking changes — if unsure about a Next API, read `apps/web/node_modules/next/dist/docs/` first. (This plan touches no Next-specific APIs beyond a plain client component, already the existing pattern.)
- QA accounts for e2e: `qa1@9chum.com` / `qa2@9chum.com`, password `<redacted-test-password>`.
- All API routes are behind `JwtAuthGuard`; the user id is `(req.user as any).id` (existing pattern).
- The Next config rewrites `/uploads/:path*` to the API server, so relative `file.url` values (e.g. `/uploads/123.png`) work directly in `<img src>` and `window.open` from the web app.
- Other upload call sites (`apps/web/app/chat/page.tsx:502`, `apps/web/app/settings/profile/page.tsx:98`) hit the same `POST /files/upload` endpoint. Their uploads count toward the quota and will receive the quota-full error — chat already surfaces `error.response?.data?.message`; Task 5 fixes the profile page to do the same.

Key existing code facts (for engineers with zero context):

- `prisma/schema.prisma` `Attachment` model: `id String @id`, `filename String`, `url String`, `size Int?` (nullable!), `mimetype String?`, `uploaderId String`, `createdAt DateTime`. Treat null size as 0 everywhere.
- `ChatAttachment` is a **separate** model storing its own `fileUrl` copy — deleting `Attachment` rows never breaks chat message rows. Deleting the disk file makes old chat links 404; the spec explicitly wants delete-to-free-space, so this is accepted behavior.
- API jest config: in `apps/api/package.json`, `rootDir: "src"`, `testRegex: ".*\\.spec\\.ts$"`. Run a single file with `npm test -- files.controller` from `apps/api`.
- Playwright config (`apps/web/playwright.config.ts`): `testDir './'`, `baseURL http://localhost:6001`, headless, 1 worker. Run a single spec: `npx playwright test qa-files.spec.ts` from `apps/web`.

---

### Task 1: API — `GET /files` returns only the requester's files + usage info

**Files:**
- Modify: `apps/api/src/files/files.controller.ts`
- Test (create): `apps/api/src/files/files.controller.spec.ts`

**Interfaces:**
- Consumes: existing `PrismaService` (`this.prisma.attachment.findMany/aggregate`), existing `JwtAuthGuard`.
- Produces (later tasks rely on these exact names):
  - `export const STORAGE_LIMIT_BYTES = 500 * 1024 * 1024;` (exported from `files.controller.ts`)
  - `FilesController.getFiles(req: Request)` → `Promise<{ files: Attachment[]; usedBytes: number; limitBytes: number }>`
  - `private getUsedBytes(userId: string): Promise<number>` (used by Task 2's upload check)

- [ ] **Step 1: Write the failing test**

Create `apps/api/src/files/files.controller.spec.ts`:

```ts
import { Test } from '@nestjs/testing';
import { FilesController, STORAGE_LIMIT_BYTES } from './files.controller';
import { PrismaService } from '../prisma.service';

const req = { user: { id: 'user-1' } } as any;

describe('FilesController', () => {
  let controller: FilesController;
  let prisma: {
    attachment: {
      aggregate: jest.Mock;
      create: jest.Mock;
      findMany: jest.Mock;
      deleteMany: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      attachment: {
        aggregate: jest.fn(),
        create: jest.fn(),
        findMany: jest.fn(),
        deleteMany: jest.fn(),
      },
    };
    const module = await Test.createTestingModule({
      controllers: [FilesController],
      providers: [{ provide: PrismaService, useValue: prisma }],
    }).compile();
    controller = module.get(FilesController);
  });

  describe('getFiles', () => {
    it('returns only own files with usage info', async () => {
      prisma.attachment.findMany.mockResolvedValue([{ id: 'a1' }]);
      prisma.attachment.aggregate.mockResolvedValue({ _sum: { size: 123 } });

      const res = await controller.getFiles(req);

      expect(prisma.attachment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { uploaderId: 'user-1' } }),
      );
      expect(res).toEqual({
        files: [{ id: 'a1' }],
        usedBytes: 123,
        limitBytes: STORAGE_LIMIT_BYTES,
      });
    });

    it('treats null aggregate sum as 0 used bytes', async () => {
      prisma.attachment.findMany.mockResolvedValue([]);
      prisma.attachment.aggregate.mockResolvedValue({ _sum: { size: null } });

      const res = await controller.getFiles(req);

      expect(res.usedBytes).toBe(0);
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd /Users/djoker/Documents/ANTIGRAVITY/WEBAPP_9CHUM_MANGEMENT/apps/api && npm test -- files.controller`
Expected: FAIL — `STORAGE_LIMIT_BYTES` is not exported / `getFiles` called with `req` returns old array shape (TS compile error `Expected 0 arguments, but got 1`).

- [ ] **Step 3: Implement**

In `apps/api/src/files/files.controller.ts`, add the constant and helper, and replace the existing `getFiles` (currently lines 39–49, which return ALL users' attachments with `uploader` included):

```ts
export const STORAGE_LIMIT_BYTES = 500 * 1024 * 1024; // 500MB per user
```

(placed above the `@Controller` class, after imports). Inside the class:

```ts
  private async getUsedBytes(userId: string): Promise<number> {
    const agg = await this.prisma.attachment.aggregate({
      _sum: { size: true },
      where: { uploaderId: userId },
    });
    return agg._sum.size ?? 0;
  }

  @Get()
  async getFiles(@Req() req: Request) {
    const userId = (req.user as any).id;
    const [files, usedBytes] = await Promise.all([
      this.prisma.attachment.findMany({
        where: { uploaderId: userId },
        orderBy: { createdAt: 'desc' },
      }),
      this.getUsedBytes(userId),
    ]);
    return { files, usedBytes, limitBytes: STORAGE_LIMIT_BYTES };
  }
```

Note: the `uploader` include is deliberately dropped — the page now only shows your own files, so "Tải lên bởi …" is meaningless. `apps/web/app/files/page.tsx` is the ONLY consumer of `GET /files` (verified by grep) and is rewritten in Task 4.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd /Users/djoker/Documents/ANTIGRAVITY/WEBAPP_9CHUM_MANGEMENT/apps/api && npm test -- files.controller`
Expected: PASS (2 tests).

---

### Task 2: API — enforce 500MB quota on `POST /files/upload`

**Files:**
- Modify: `apps/api/src/files/files.controller.ts` (the `uploadFile` method)
- Test: `apps/api/src/files/files.controller.spec.ts` (extend)

**Interfaces:**
- Consumes: `STORAGE_LIMIT_BYTES`, `getUsedBytes(userId)` from Task 1; multer's `Express.Multer.File` (diskStorage populates `file.path`, `file.size`).
- Produces: on quota overflow, HTTP **413** with body `{ message: 'Dung lượng của bạn không còn trống để lưu trữ tệp tin.' }` (NestJS `PayloadTooLargeException` serializes the string into `message`). Web call sites read `error.response?.data?.message`.

- [ ] **Step 1: Write the failing test**

Add to `apps/api/src/files/files.controller.spec.ts` (inside the top-level `describe('FilesController')`, alongside `describe('getFiles')`). Also add `PayloadTooLargeException` to the imports at the top of the spec:

```ts
import { PayloadTooLargeException } from '@nestjs/common';
```

```ts
  describe('uploadFile', () => {
    const makeFile = (size: number) =>
      ({
        originalname: 'a.txt',
        filename: 'x.txt',
        path: '/nonexistent/x.txt',
        size,
        mimetype: 'text/plain',
      }) as any;

    it('rejects the upload when the quota is exceeded', async () => {
      prisma.attachment.aggregate.mockResolvedValue({
        _sum: { size: STORAGE_LIMIT_BYTES },
      });

      await expect(controller.uploadFile(makeFile(1), req)).rejects.toThrow(
        PayloadTooLargeException,
      );
      await expect(controller.uploadFile(makeFile(1), req)).rejects.toThrow(
        'Dung lượng của bạn không còn trống để lưu trữ tệp tin.',
      );
      expect(prisma.attachment.create).not.toHaveBeenCalled();
    });

    it('accepts an upload that fits in the remaining quota', async () => {
      prisma.attachment.aggregate.mockResolvedValue({ _sum: { size: 1000 } });
      prisma.attachment.create.mockResolvedValue({ id: 'a1' });

      const res = await controller.uploadFile(makeFile(500), req);

      expect(prisma.attachment.create).toHaveBeenCalledWith({
        data: {
          filename: 'a.txt',
          url: '/uploads/x.txt',
          size: 500,
          mimetype: 'text/plain',
          uploaderId: 'user-1',
        },
      });
      expect(res.url).toBe('/uploads/x.txt');
    });
  });
```

(The fake `path: '/nonexistent/x.txt'` is intentional — the implementation's `unlink().catch(() => {})` swallows the ENOENT in tests.)

- [ ] **Step 2: Run test to verify it fails**

Run: `cd /Users/djoker/Documents/ANTIGRAVITY/WEBAPP_9CHUM_MANGEMENT/apps/api && npm test -- files.controller`
Expected: FAIL — the two new `uploadFile` tests fail (`rejects.toThrow` receives a resolved promise; `create` WAS called in the quota test).

- [ ] **Step 3: Implement**

In `apps/api/src/files/files.controller.ts`:

Add to the `@nestjs/common` import: `PayloadTooLargeException`. Add a new import:

```ts
import { unlink } from 'fs/promises';
```

Replace the body of `uploadFile` (keep the `@Post('upload')` + `@UseInterceptors(FileInterceptor(...))` decorators exactly as they are):

```ts
  async uploadFile(@UploadedFile() file: Express.Multer.File, @Req() req: Request) {
    const userId = (req.user as any).id;
    const used = await this.getUsedBytes(userId);
    if (used + file.size > STORAGE_LIMIT_BYTES) {
      // multer already wrote the file to disk before this handler runs — remove it
      await unlink(file.path).catch(() => {});
      throw new PayloadTooLargeException(
        'Dung lượng của bạn không còn trống để lưu trữ tệp tin.',
      );
    }
    const url = `/uploads/${file.filename}`;
    const attachment = await this.prisma.attachment.create({
      data: {
        filename: file.originalname,
        url: url,
        size: file.size,
        mimetype: file.mimetype,
        uploaderId: userId,
      },
    });
    return { url, attachment };
  }
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd /Users/djoker/Documents/ANTIGRAVITY/WEBAPP_9CHUM_MANGEMENT/apps/api && npm test -- files.controller`
Expected: PASS (4 tests).

---

### Task 3: API — `DELETE /files` bulk delete (own files only, disk cleanup)

**Files:**
- Modify: `apps/api/src/files/files.controller.ts`
- Test: `apps/api/src/files/files.controller.spec.ts` (extend)

**Interfaces:**
- Consumes: `unlink` from Task 2's import; `PrismaService`.
- Produces: `DELETE /files` with JSON body `{ ids: string[] }` → `{ deleted: number }`. Ownership enforced server-side: ids not owned by the requester are silently skipped. Web calls it via `api.delete('/files', { data: { ids } })` (axios sends a body on DELETE via `data`).

- [ ] **Step 1: Write the failing test**

Add to `apps/api/src/files/files.controller.spec.ts`:

```ts
  describe('deleteFiles', () => {
    it('deletes only files owned by the requester', async () => {
      prisma.attachment.findMany.mockResolvedValue([
        { id: 'a1', url: '/uploads/x.txt' },
      ]);
      prisma.attachment.deleteMany.mockResolvedValue({ count: 1 });

      const res = await controller.deleteFiles({ ids: ['a1', 'not-mine'] }, req);

      expect(prisma.attachment.findMany).toHaveBeenCalledWith({
        where: { id: { in: ['a1', 'not-mine'] }, uploaderId: 'user-1' },
      });
      expect(prisma.attachment.deleteMany).toHaveBeenCalledWith({
        where: { id: { in: ['a1'] } },
      });
      expect(res).toEqual({ deleted: 1 });
    });

    it('returns deleted: 0 for an empty or missing ids array', async () => {
      expect(await controller.deleteFiles({ ids: [] }, req)).toEqual({ deleted: 0 });
      expect(await controller.deleteFiles({} as any, req)).toEqual({ deleted: 0 });
      expect(prisma.attachment.deleteMany).not.toHaveBeenCalled();
    });
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd /Users/djoker/Documents/ANTIGRAVITY/WEBAPP_9CHUM_MANGEMENT/apps/api && npm test -- files.controller`
Expected: FAIL — TS compile error, `deleteFiles` does not exist on `FilesController`.

- [ ] **Step 3: Implement**

In `apps/api/src/files/files.controller.ts`:

Add to the `@nestjs/common` import: `Delete`, `Body`. Add to the `path` import: `join` (line currently reads `import { extname } from 'path';` → `import { extname, join } from 'path';`).

Add the method to the class:

```ts
  @Delete()
  async deleteFiles(@Body() body: { ids?: string[] }, @Req() req: Request) {
    const userId = (req.user as any).id;
    const ids = Array.isArray(body?.ids) ? body.ids : [];
    if (ids.length === 0) return { deleted: 0 };

    const owned = await this.prisma.attachment.findMany({
      where: { id: { in: ids }, uploaderId: userId },
    });
    if (owned.length === 0) return { deleted: 0 };

    await this.prisma.attachment.deleteMany({
      where: { id: { in: owned.map((f) => f.id) } },
    });
    // urls look like /uploads/<name>; files live at <cwd>/uploads/<name>
    await Promise.all(
      owned.map((f) => unlink(join(process.cwd(), f.url)).catch(() => {})),
    );
    return { deleted: owned.length };
  }
```

(DB rows are deleted first, unlink failures are swallowed — a missing disk file must never block freeing quota, since quota is computed from DB rows.)

- [ ] **Step 4: Run test to verify it passes**

Run: `cd /Users/djoker/Documents/ANTIGRAVITY/WEBAPP_9CHUM_MANGEMENT/apps/api && npm test -- files.controller`
Expected: PASS (6 tests).

- [ ] **Step 5: Run the full API unit suite for regressions**

Run: `cd /Users/djoker/Documents/ANTIGRAVITY/WEBAPP_9CHUM_MANGEMENT/apps/api && npm test`
Expected: PASS (all suites, including the pre-existing `app.controller.spec.ts`).

---

### Task 4: Web — rename nav + rewrite Files page (usage bar, upload, view modes, sort, bulk delete) + e2e

**Files:**
- Modify: `apps/web/components/ClientLayout.tsx:64` (nav label)
- Modify (full rewrite): `apps/web/app/files/page.tsx`
- Test (create): `apps/web/qa-files.spec.ts`

**Interfaces:**
- Consumes: `GET /files` → `{ files, usedBytes, limitBytes }` (Task 1); `POST /files/upload` → 413 + message on quota overflow (Task 2); `DELETE /files` body `{ ids: string[] }` (Task 3); existing `api` from `@/lib/axios`; shadcn components `Card`, `Button`, `Checkbox`, `Select/SelectContent/SelectItem/SelectTrigger/SelectValue`, `Table/TableHeader/TableBody/TableHead/TableRow/TableCell` (all verified exported from `@/components/ui/*`); `toast` from `sonner` (Toaster already mounted in `app/layout.tsx`).
- Produces: page at `/files` titled "Quản Lý Tệp Tin"; the e2e selectors other tests could rely on: `h1` text `Quản Lý Tệp Tin`, `button[aria-label="Chế độ xem trước"]`, `button[aria-label="Chế độ danh sách"]`, one `combobox` (sort), hidden `input[type="file"]`, delete button text `Xoá (n)`.

- [ ] **Step 1: Write the failing e2e spec**

Create `apps/web/qa-files.spec.ts`:

```ts
import { test, expect, Page } from '@playwright/test';
import { writeFileSync } from 'fs';

const login = async (page: Page, email: string) => {
  await page.goto('/login');
  await page.fill('input[placeholder="Địa chỉ email"]', email);
  await page.fill('input[placeholder="Mật khẩu"]', '<redacted-test-password>');
  await Promise.all([
    page.waitForNavigation(),
    page.click('button:has-text("Đăng nhập")'),
  ]);
};

test.describe('Quản Lý Tệp Tin', () => {
  test('upload, quota bar, view modes, sort, bulk delete', async ({ page }) => {
    const small = '/tmp/qa-files-small.txt';
    const big = '/tmp/qa-files-big.txt';
    writeFileSync(small, 'x'.repeat(10));
    writeFileSync(big, 'x'.repeat(5000));

    await login(page, 'qa1@9chum.com');
    await page.goto('/files');

    await expect(page.locator('h1')).toHaveText('Quản Lý Tệp Tin');
    await expect(page.getByText(/500 MB/)).toBeVisible();

    // upload two files (grid/preview mode is the default)
    await page.locator('input[type="file"]').setInputFiles(small);
    await expect(page.getByText('qa-files-small.txt').first()).toBeVisible();
    await page.locator('input[type="file"]').setInputFiles(big);
    await expect(page.getByText('qa-files-big.txt').first()).toBeVisible();

    // switch to compact list mode
    await page.click('button[aria-label="Chế độ danh sách"]');
    await expect(page.locator('table')).toBeVisible();

    // sort by size, largest first
    await page.getByRole('combobox').click();
    await page.getByRole('option', { name: 'Dung lượng lớn nhất' }).click();
    await expect(page.locator('tbody tr').first()).toContainText('qa-files-big.txt');

    // sort by size, smallest first
    await page.getByRole('combobox').click();
    await page.getByRole('option', { name: 'Dung lượng nhỏ nhất' }).click();
    await expect(page.locator('tbody tr').first()).toContainText('qa-files-small.txt');

    // bulk delete both
    page.on('dialog', (d) => d.accept());
    await page
      .locator('tr', { hasText: 'qa-files-small.txt' })
      .getByRole('checkbox')
      .click();
    await page
      .locator('tr', { hasText: 'qa-files-big.txt' })
      .getByRole('checkbox')
      .click();
    await page.click('button:has-text("Xoá (2)")');
    await expect(page.getByText('qa-files-small.txt')).toHaveCount(0);
    await expect(page.getByText('qa-files-big.txt')).toHaveCount(0);
  });

  test('files uploaded by other users are hidden', async ({ page, browser }) => {
    const secret = '/tmp/qa-files-privacy.txt';
    writeFileSync(secret, 'secret content');

    await login(page, 'qa1@9chum.com');
    await page.goto('/files');
    await page.locator('input[type="file"]').setInputFiles(secret);
    await expect(page.getByText('qa-files-privacy.txt').first()).toBeVisible();

    // qa2 must not see qa1's file
    const ctx = await browser.newContext();
    const page2 = await ctx.newPage();
    await login(page2, 'qa2@9chum.com');
    await page2.goto('/files');
    await expect(page2.locator('h1')).toHaveText('Quản Lý Tệp Tin');
    await expect(page2.getByText('qa-files-privacy.txt')).toHaveCount(0);
    await ctx.close();

    // cleanup as qa1 (switch to list mode to use row checkboxes)
    page.on('dialog', (d) => d.accept());
    await page.click('button[aria-label="Chế độ danh sách"]');
    await page
      .locator('tr', { hasText: 'qa-files-privacy.txt' })
      .getByRole('checkbox')
      .click();
    await page.click('button:has-text("Xoá (1)")');
    await expect(page.getByText('qa-files-privacy.txt')).toHaveCount(0);
  });
});
```

- [ ] **Step 2: Run the spec to verify it fails against the current build**

Prerequisite: dev servers running (web 6001, api 6002 — see Task 4 Step 5 for start commands). The web page is still the old one — this step only proves the spec fails before implementation.

Run: `cd /Users/djoker/Documents/ANTIGRAVITY/WEBAPP_9CHUM_MANGEMENT/apps/web && npx playwright test qa-files.spec.ts`
Expected: FAIL — `expect(page.locator('h1')).toHaveText('Quản Lý Tệp Tin')` receives `Quản Lý Tài Liệu`.

- [ ] **Step 3: Rename the sidebar nav label**

In `apps/web/components/ClientLayout.tsx` line 64, change:

```tsx
        <span>Tài Liệu</span>
```

to:

```tsx
        <span>Tệp Tin</span>
```

- [ ] **Step 4: Rewrite the Files page**

Replace the entire contents of `apps/web/app/files/page.tsx` with:

```tsx
'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { api } from '@/lib/axios';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { toast } from 'sonner';
import {
  File as FileIcon,
  FileText,
  Image as ImageIcon,
  List as ListIcon,
  SquaresFour,
  Trash,
  UploadSimple,
} from '@phosphor-icons/react';

interface Attachment {
  id: string;
  filename: string;
  url: string;
  size: number | null;
  mimetype: string | null;
  createdAt: string;
}

type SortKey = 'date-desc' | 'date-asc' | 'size-desc' | 'size-asc';

const formatSize = (bytes: number) => {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

const getIcon = (mimetype: string | null) => {
  if (!mimetype) return <FileIcon className="h-10 w-10 text-muted-foreground" />;
  if (mimetype.startsWith('image/')) return <ImageIcon className="h-10 w-10 text-blue-500" />;
  if (mimetype.includes('pdf') || mimetype.includes('document'))
    return <FileText className="h-10 w-10 text-red-500" />;
  return <FileIcon className="h-10 w-10 text-muted-foreground" />;
};

export default function FilesPage() {
  const [files, setFiles] = useState<Attachment[]>([]);
  const [usedBytes, setUsedBytes] = useState(0);
  const [limitBytes, setLimitBytes] = useState(500 * 1024 * 1024);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sortKey, setSortKey] = useState<SortKey>('date-desc');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchFiles();
  }, []);

  const fetchFiles = async () => {
    try {
      const res = await api.get('/files');
      setFiles(res.data.files);
      setUsedBytes(res.data.usedBytes);
      setLimitBytes(res.data.limitBytes);
      setSelected(new Set());
    } catch (err) {
      console.error(err);
    }
  };

  const sortedFiles = useMemo(() => {
    const list = [...files];
    switch (sortKey) {
      case 'date-asc':
        return list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      case 'size-desc':
        return list.sort((a, b) => (b.size ?? 0) - (a.size ?? 0));
      case 'size-asc':
        return list.sort((a, b) => (a.size ?? 0) - (b.size ?? 0));
      default:
        return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
  }, [files, sortKey]);

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    setSelected((prev) =>
      prev.size === files.length ? new Set() : new Set(files.map((f) => f.id)),
    );
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploading(true);
      const formData = new FormData();
      formData.append('file', file);
      await api.post('/files/upload', formData);
      toast.success('Đã tải tệp lên thành công.');
      await fetchFiles();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Tải tệp thất bại.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDeleteSelected = async () => {
    if (selected.size === 0) return;
    if (!confirm(`Xoá ${selected.size} tệp tin đã chọn?`)) return;
    try {
      setDeleting(true);
      await api.delete('/files', { data: { ids: Array.from(selected) } });
      toast.success('Đã xoá tệp tin.');
      await fetchFiles();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Xoá tệp thất bại.');
    } finally {
      setDeleting(false);
    }
  };

  const usagePercent = Math.min(100, Math.round((usedBytes / limitBytes) * 100));
  const allSelected = files.length > 0 && selected.size === files.length;

  return (
    <div className="p-8 w-full">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Quản Lý Tệp Tin</h1>
          <div className="mt-3 w-72">
            <div className="h-2 rounded-full bg-muted overflow-hidden">
              <div
                className={`h-full rounded-full ${usagePercent >= 100 ? 'bg-destructive' : 'bg-primary'}`}
                style={{ width: `${usagePercent}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Đã dùng {formatSize(usedBytes)} / {formatSize(limitBytes)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {selected.size > 0 && (
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDeleteSelected}
              disabled={deleting}
            >
              <Trash className="h-4 w-4 mr-1" /> Xoá ({selected.size})
            </Button>
          )}
          <Select value={sortKey} onValueChange={(v) => setSortKey(v as SortKey)}>
            <SelectTrigger className="w-52">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="date-desc">Mới nhất</SelectItem>
              <SelectItem value="date-asc">Cũ nhất</SelectItem>
              <SelectItem value="size-desc">Dung lượng lớn nhất</SelectItem>
              <SelectItem value="size-asc">Dung lượng nhỏ nhất</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
            size="icon"
            aria-label="Chế độ xem trước"
            onClick={() => setViewMode('grid')}
          >
            <SquaresFour className="h-5 w-5" />
          </Button>
          <Button
            variant={viewMode === 'list' ? 'secondary' : 'ghost'}
            size="icon"
            aria-label="Chế độ danh sách"
            onClick={() => setViewMode('list')}
          >
            <ListIcon className="h-5 w-5" />
          </Button>
          <Button onClick={() => fileInputRef.current?.click()} disabled={uploading}>
            <UploadSimple className="h-4 w-4 mr-1" />
            {uploading ? 'Đang tải lên...' : 'Tải tệp lên'}
          </Button>
          <input ref={fileInputRef} type="file" className="hidden" onChange={handleUpload} />
        </div>
      </div>

      {sortedFiles.length === 0 && (
        <div className="py-12 text-center text-muted-foreground">
          Bạn chưa tải lên tệp tin nào.
        </div>
      )}

      {sortedFiles.length > 0 && viewMode === 'grid' && (
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {sortedFiles.map((file) => (
            <Card
              key={file.id}
              className="relative p-4 flex flex-col items-center text-center hover:bg-muted/50 transition-colors cursor-pointer"
              onClick={() => window.open(file.url, '_blank')}
            >
              <div className="absolute top-2 left-2" onClick={(e) => e.stopPropagation()}>
                <Checkbox
                  checked={selected.has(file.id)}
                  onCheckedChange={() => toggleSelect(file.id)}
                  aria-label={`Chọn ${file.filename}`}
                />
              </div>
              <div className="mb-4 w-full flex justify-center">
                {file.mimetype?.startsWith('image/') ? (
                  <img
                    src={file.url}
                    alt={file.filename}
                    className="h-24 max-w-full object-contain rounded"
                  />
                ) : (
                  getIcon(file.mimetype)
                )}
              </div>
              <h3 className="font-semibold text-sm truncate w-full mb-1" title={file.filename}>
                {file.filename}
              </h3>
              <p className="text-xs text-muted-foreground">
                {formatSize(file.size ?? 0)} ·{' '}
                {new Date(file.createdAt).toLocaleDateString('vi-VN')}
              </p>
            </Card>
          ))}
        </div>
      )}

      {sortedFiles.length > 0 && viewMode === 'list' && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <Checkbox
                  checked={allSelected}
                  onCheckedChange={toggleSelectAll}
                  aria-label="Chọn tất cả"
                />
              </TableHead>
              <TableHead>Tên tệp</TableHead>
              <TableHead>Dung lượng</TableHead>
              <TableHead>Ngày tải lên</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedFiles.map((file) => (
              <TableRow
                key={file.id}
                className="cursor-pointer"
                onClick={() => window.open(file.url, '_blank')}
              >
                <TableCell onClick={(e) => e.stopPropagation()}>
                  <Checkbox
                    checked={selected.has(file.id)}
                    onCheckedChange={() => toggleSelect(file.id)}
                    aria-label={`Chọn ${file.filename}`}
                  />
                </TableCell>
                <TableCell className="font-medium">{file.filename}</TableCell>
                <TableCell>{formatSize(file.size ?? 0)}</TableCell>
                <TableCell>{new Date(file.createdAt).toLocaleString('vi-VN')}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
```

- [ ] **Step 5: Ensure BOTH servers run in dev/watch mode (rule: no git ⇒ prod-mode OFF)**

If dev servers are already running (started once, hot-reload picks up all code changes — nothing to rebuild), skip the kill/start lines and only run the curl checks. Otherwise:

```bash
lsof -ti:6001,6002 | xargs kill
cd /Users/djoker/Documents/ANTIGRAVITY/WEBAPP_9CHUM_MANGEMENT/apps/api && nohup npm run dev > /tmp/9chum-api.log 2>&1 &
cd /Users/djoker/Documents/ANTIGRAVITY/WEBAPP_9CHUM_MANGEMENT/apps/web && nohup npm run dev > /tmp/9chum-web.log 2>&1 &
```

Expected: `/tmp/9chum-api.log` shows Nest watch-mode compile with no TypeScript errors; `/tmp/9chum-web.log` shows `next dev` ready on 6001. Verify servers are up:
`curl -s -o /dev/null -w "%{http_code}" http://localhost:6001/login` → `200`;
`curl -s -o /dev/null -w "%{http_code}" http://localhost:6002/files` → `401` (guard active, server alive).

- [ ] **Step 6: Run the e2e spec to verify it passes**

Run: `cd /Users/djoker/Documents/ANTIGRAVITY/WEBAPP_9CHUM_MANGEMENT/apps/web && npx playwright test qa-files.spec.ts`
Expected: PASS (2 tests). If a locator fails, debug with `--headed` and fix the page markup, not the assertion intent.

---

### Task 5: Web — surface the quota-full message at the other upload call sites

The chat page (`apps/web/app/chat/page.tsx:504-508`) already shows `error.response?.data?.message` in its failure alert — the quota message from Task 2 flows through unchanged. **No chat change needed.** The profile avatar upload swallows the server message; fix that.

**Files:**
- Modify: `apps/web/app/settings/profile/page.tsx:114-116`

**Interfaces:**
- Consumes: the 413 `{ message }` body produced by Task 2.
- Produces: nothing new — user-visible alert text only.

- [ ] **Step 1: Update the catch block**

In `apps/web/app/settings/profile/page.tsx`, the `handleAvatarUpload` catch currently reads (lines 114–116):

```tsx
    } catch (err) {
      console.error(err);
      alert('Tải ảnh đại diện thất bại');
```

Change to:

```tsx
    } catch (err: any) {
      console.error(err);
      alert(
        'Tải ảnh đại diện thất bại: ' +
          (err.response?.data?.message || err.message),
      );
```

- [ ] **Step 2: Verify hot-reload picked up the change with no compile errors**

Dev mode (rule: no git ⇒ prod-mode OFF) — no rebuild. Load the page once so Next compiles it, then check the log:

Run: `curl -s -o /dev/null -w "%{http_code}" http://localhost:6001/settings/profile && tail -20 /tmp/9chum-web.log`
Expected: `200` (or `307` redirect to login) and no TypeScript/compile errors in the log tail. (Behavioral check happens in Task 6's quota verification; the alert path is exercised only when quota is full.)

---

### Task 6: Final verification — quota-full behavior end-to-end + regression pass + handover log

**Files:**
- Modify: `HANDOVER.md` (append Daily Log entry)

**Interfaces:**
- Consumes: everything above, deployed and running.

- [ ] **Step 1: Confirm dev servers are still up (no restart needed — hot reload)**

Run: `curl -s -o /dev/null -w "%{http_code}" http://localhost:6001/login && curl -s -o /dev/null -w " %{http_code}" http://localhost:6002/files`
Expected: `200 401` (web up; API up with guard active). If either is down, restart per Task 4 Step 5.

- [ ] **Step 2: Verify the quota-full message end-to-end via the API (no 500MB upload needed)**

Temporarily fill qa1's quota with a fake DB row, attempt a real upload, then remove the fake row:

```bash
cd /Users/djoker/Documents/ANTIGRAVITY/WEBAPP_9CHUM_MANGEMENT

# 1. insert a fake 500MB attachment for qa1 (no disk file — quota reads DB only)
docker exec 9chum_postgres psql -U postgres -d 9chum -c \
  "INSERT INTO \"Attachment\" (id, filename, url, size, mimetype, \"uploaderId\")
   SELECT 'qa-quota-filler', 'filler.bin', '/uploads/qa-quota-filler.bin', 524288000, 'application/octet-stream', id
   FROM \"User\" WHERE email = 'qa1@9chum.com';"

# 2. login as qa1, then attempt an upload — expect 413 + the exact Vietnamese message
curl -s -c /tmp/qa1.jar -X POST http://localhost:6002/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"qa1@9chum.com","password":"<redacted-test-password>"}' > /dev/null
echo "quota test" > /tmp/qa-quota-probe.txt
curl -s -b /tmp/qa1.jar -X POST http://localhost:6002/files/upload \
  -F 'file=@/tmp/qa-quota-probe.txt'

# 3. cleanup the fake row
docker exec 9chum_postgres psql -U postgres -d 9chum -c \
  "DELETE FROM \"Attachment\" WHERE id = 'qa-quota-filler';"
```

Expected output of the upload curl: JSON containing `"statusCode":413` and `"message":"Dung lượng của bạn không còn trống để lưu trữ tệp tin."`.

Adaptation notes: if the docker exec fails, check the actual DB name/user with `docker exec 9chum_postgres psql -U postgres -l` and the `DATABASE_URL` in `apps/api/.env`, and adjust `-U`/`-d`. If auth uses a different cookie/header shape, mirror what `apps/web/lib/axios.ts` does (`withCredentials` cookie via `/auth/login`).

- [ ] **Step 3: Full regression pass**

```bash
cd /Users/djoker/Documents/ANTIGRAVITY/WEBAPP_9CHUM_MANGEMENT/apps/api && npm test
cd /Users/djoker/Documents/ANTIGRAVITY/WEBAPP_9CHUM_MANGEMENT/apps/web && npx playwright test qa-files.spec.ts
```

Expected: API unit suite PASS; qa-files spec PASS (2 tests). Do NOT run the full `*.spec.ts` playwright set — older specs reference `qa_...@9chum.vn` accounts that no longer exist in the DB (known-broken, out of scope).

- [ ] **Step 4: Log the work in HANDOVER.md**

Append to the Daily Log section of `/Users/djoker/Documents/ANTIGRAVITY/WEBAPP_9CHUM_MANGEMENT/HANDOVER.md` (follow the existing entry format in the file):

```markdown
- 2026-07-12: Files page reworked → "Quản Lý Tệp Tin". Per-user 500MB quota (SUM of Attachment.size, enforced in POST /files/upload → 413 "Dung lượng của bạn không còn trống để lưu trữ tệp tin."). GET /files now returns ONLY the requester's files + { usedBytes, limitBytes }. New DELETE /files { ids } bulk delete (ownership-checked, unlinks disk files). Page: usage bar, upload button, grid/list view modes, date/size sort, bulk select+delete. Nav label "Tài Liệu" → "Tệp Tin". Profile avatar upload now surfaces server error message. Unit tests: apps/api/src/files/files.controller.spec.ts. E2E: apps/web/qa-files.spec.ts (uses qa1/qa2).
```

---

## Notes / deliberate simplifications (ponytail)

- No Prisma schema change: quota = `SUM(size)` aggregate per request. Add a cached `usedBytes` column only if the files table grows enough for the aggregate to show up in profiling.
- Sorting is client-side (a user's own file list is small). Add server-side sort params only if lists get paginated.
- Avatar and chat uploads share the quota (same endpoint). Deleting an Attachment whose file is referenced in an old chat message 404s that link — accepted, spec explicitly trades old links for reclaimable space.
- Quota check runs after multer writes to disk (multer can't know size beforehand); overflow files are unlinked immediately. Two concurrent uploads racing past the check can overshoot by one file — accepted; a DB-level lock is not worth it for a 500MB soft cap.
