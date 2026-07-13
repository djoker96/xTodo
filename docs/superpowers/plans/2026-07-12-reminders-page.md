# Nhắc Hẹn (Reminders) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a "Nhắc Hẹn" (Reminders) feature: a reminders page with filters, a create/edit reminder modal (date/time/repeat/notify-before), reminders attachable to tasks (switch on new + existing task) and to chat messages (hover icon), bell icons marking tasks that have reminders, and header-bell notifications fired by a server cron.

**Architecture:** New Prisma `Reminder` model (owner-scoped, optional `taskId`/`messageId` link) + NestJS `RemindersModule` with CRUD endpoints and a per-minute cron that fires notifications through the existing `NotificationsService` (realtime via existing `user_{id}` socket room — zero new frontend notification code). Repeat options reuse the existing shared `Recurrence` engine (`occursOn`); a new shared `reminders.ts` adds notify-before math and pure fire-decision logic (unit-testable). Frontend: one reusable `ReminderDialog` used in 4 places (reminders page, TaskForm, task detail, chat).

**Tech Stack:** Next.js 16.2.10 (client components), NestJS 11, Prisma 5 + PostgreSQL, `@nestjs/schedule` cron, shadcn/ui + @phosphor-icons/react, Playwright e2e, Jest unit tests (in `apps/api`).

## Global Constraints

- **No git repo** — this workspace is not a git repository. Every "Commit" step in the standard template is replaced by a verification step. Do not run `git` commands.
- **DB changes via `npx prisma db push` then `npx prisma generate`** (run from repo root; there is no `prisma/migrations/` dir — this project does not use migrate).
- **After editing `packages/shared/src/*`, run `cd packages/shared && npm run build`** — apps consume `dist/`.
- **Next.js caveat** (`apps/web/AGENTS.md`): Next 16.2.10 differs from training data. This plan only uses `'use client'` pages/components and patterns already present in the repo (copy them exactly). If you need any other Next API, read `apps/web/node_modules/next/dist/docs/` first.
- **Timezone:** all reminder day/time math runs in `Asia/Ho_Chi_Minh`, mirroring `resetRecurringTasks` in `apps/api/src/tasks/tasks.service.ts:365-388`.
- **UI copy is Vietnamese.** Exact strings (use verbatim): sidebar «Nhắc Hẹn», page title «Nhắc Hẹn», create button «Tạo Nhắc Hẹn», dialog titles «Tạo Nhắc Hẹn»/«Chỉnh Sửa Nhắc Hẹn», fields «Tiêu đề», «Mô tả», «Ngày nhắc», «Giờ nhắc», quick buttons «Chọn hôm nay», «Chọn bây giờ», «Kiểu lặp lại» options «Không / Hàng ngày / Ngày thường (T2–T6) / Cuối tuần (T7, CN) / Hàng tuần / Hàng tháng / Tuỳ chỉnh», «Thông báo trước» options «Không / Trước 1 ngày / Trước 2 ngày / Trước 1 tuần / Trước 2 tuần / Tuỳ chỉnh», task switch «Đặt nhắc hẹn», chat tooltip «Tạo nhắc hẹn», filter label «Loại nhắc hẹn» with kinds «Tự tạo / Công việc / Tin nhắn».
- **Reminder icon everywhere:** `Alarm` from `@phosphor-icons/react` (the repeat feature uses `ArrowsClockwise`; reminders use `Alarm`).
- **Reminders are per-user.** A reminder belongs to the user who created it (`userId`). Task bell icons show only the *requester's* reminders.
- **Dev servers already run with hot reload:** web on `http://localhost:6001`, api on `http://localhost:6002`. E2E accounts: `qa1@9chum.com` / `<redacted-test-password>`.
- Follow existing loose-DTO convention (`data: any` + manual `BadRequestException`), NOT class-validator.

---

### Task 1: Prisma schema + shared reminder helpers (+ unit tests)

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `packages/shared/src/reminders.ts`
- Modify: `packages/shared/src/enums.ts`
- Modify: `packages/shared/src/index.ts`
- Test: `apps/api/src/reminders/reminders.logic.spec.ts`

**Interfaces:**
- Consumes: `Recurrence`, `occursOn`, `toYMD`, `describeRecurrence` from `packages/shared/src/recurrence.ts` (existing).
- Produces (later tasks rely on these exact names, exported from `@9chum/shared`):
  - `type NotifyBeforeUnit = 'DAY' | 'WEEK' | 'MONTH'`
  - `interface NotifyBefore { value: number; unit: NotifyBeforeUnit }`
  - `isValidNotifyBefore(n: any): n is NotifyBefore`
  - `describeNotifyBefore(n: NotifyBefore): string` → `"Trước 2 ngày"`
  - `addToYmd(ymd: string, value: number, unit: NotifyBeforeUnit): string`
  - `reminderOccursOn(remindAtYmd: string, recurrence: Recurrence | null, ymd: string): boolean`
  - `checkReminderFire(i: ReminderFireInput): { fireMain: boolean; firePre: boolean }` with `interface ReminderFireInput { remindAtYmd: string; remindAtHm: string; recurrence: Recurrence | null; notifyBefore: NotifyBefore | null; todayYmd: string; nowHm: string; lastFiredYmd: string | null; lastPreFiredYmd: string | null }`
  - `type ReminderRepeatOption = 'NONE'|'DAILY'|'WEEKDAYS'|'WEEKEND'|'WEEKLY'|'MONTHLY'|'CUSTOM'`
  - `REMINDER_REPEAT_LABELS: Record<ReminderRepeatOption, string>`
  - `buildReminderRecurrence(option: ReminderRepeatOption, anchorYmd: string, customDates: string[]): Recurrence | null`
  - `reminderRepeatOptionOf(rec: Recurrence | null): ReminderRepeatOption`
  - `describeReminderRepeat(rec: Recurrence | null): string`
  - Prisma model `Reminder`, enum value `NotificationType.REMINDER`

- [ ] **Step 1: Add the `Reminder` model + `REMINDER` notification type to `prisma/schema.prisma`**

Append after the `AuditLog` model (keep `Webhook` last or after — position irrelevant):

```prisma
model Reminder {
  id              String   @id @default(uuid())
  userId          String
  user            User     @relation(fields: [userId], references: [id])
  title           String
  description     String?
  remindAt        DateTime
  recurrence      Json?
  notifyBefore    Json?
  taskId          String?
  task            Task?    @relation(fields: [taskId], references: [id])
  messageId       String?
  message         ChatMessage? @relation(fields: [messageId], references: [id])
  threadId        String?
  isActive        Boolean  @default(true)
  lastFiredYmd    String?
  lastPreFiredYmd String?
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
}
```

Add the back-relations (exact lines to add inside existing models):
- In `model User` (after `auditLogs AuditLog[]`): `reminders Reminder[]`
- In `model Task` (after `threadLinks TaskThreadLink[]`): `reminders Reminder[]`
- In `model ChatMessage` (after `mentions Mention[]`): `reminders Reminder[]`

Extend the enum:

```prisma
enum NotificationType {
  MENTION
  TASK_ASSIGNED
  DEADLINE_WARNING
  CHAT_MESSAGE
  REMINDER
}
```

- [ ] **Step 2: Push schema and regenerate client**

Run from repo root:
```bash
npx prisma db push && npx prisma generate
```
Expected: `Your database is now in sync with your Prisma schema.` and `Generated Prisma Client`.

- [ ] **Step 3: Add `REMINDER` to the shared enum**

In `packages/shared/src/enums.ts`, extend `NotificationType`:

```ts
export enum NotificationType {
  MENTION = 'MENTION',
  TASK_ASSIGNED = 'TASK_ASSIGNED',
  DEADLINE_WARNING = 'DEADLINE_WARNING',
  CHAT_MESSAGE = 'CHAT_MESSAGE',
  REMINDER = 'REMINDER',
}
```

- [ ] **Step 4: Write the failing unit tests**

Create `apps/api/src/reminders/reminders.logic.spec.ts` (mirrors `apps/api/src/tasks/recurrence.spec.ts` which imports from `@9chum/shared`):

```ts
import {
  addToYmd, checkReminderFire, buildReminderRecurrence,
  reminderRepeatOptionOf, describeNotifyBefore, isValidNotifyBefore,
} from '@9chum/shared';

describe('addToYmd', () => {
  it('cộng ngày / tuần / tháng', () => {
    expect(addToYmd('2026-07-12', 1, 'DAY')).toBe('2026-07-13');
    expect(addToYmd('2026-07-12', 2, 'WEEK')).toBe('2026-07-26');
    expect(addToYmd('2026-07-12', 1, 'MONTH')).toBe('2026-08-12');
    expect(addToYmd('2026-12-31', 1, 'DAY')).toBe('2027-01-01');
  });
});

describe('isValidNotifyBefore / describeNotifyBefore', () => {
  it('validate và mô tả', () => {
    expect(isValidNotifyBefore({ value: 2, unit: 'DAY' })).toBe(true);
    expect(isValidNotifyBefore({ value: 0, unit: 'DAY' })).toBe(false);
    expect(isValidNotifyBefore({ value: 1, unit: 'YEAR' })).toBe(false);
    expect(isValidNotifyBefore(null)).toBe(false);
    expect(describeNotifyBefore({ value: 1, unit: 'WEEK' })).toBe('Trước 1 tuần');
  });
});

describe('buildReminderRecurrence / reminderRepeatOptionOf', () => {
  it('map option → Recurrence và ngược lại', () => {
    expect(buildReminderRecurrence('NONE', '2026-07-12', [])).toBeNull();
    expect(buildReminderRecurrence('DAILY', '2026-07-12', [])).toEqual({ type: 'DAILY', anchorDate: '2026-07-12' });
    expect(buildReminderRecurrence('WEEKDAYS', '2026-07-12', [])).toEqual({ type: 'WEEKLY_DAYS', anchorDate: '2026-07-12', weekdays: [1, 2, 3, 4, 5] });
    expect(buildReminderRecurrence('WEEKEND', '2026-07-12', [])).toEqual({ type: 'WEEKLY_DAYS', anchorDate: '2026-07-12', weekdays: [6, 0] });
    expect(buildReminderRecurrence('WEEKLY', '2026-07-12', [])).toEqual({ type: 'WEEKLY_SAME_DAY', anchorDate: '2026-07-12' });
    expect(buildReminderRecurrence('MONTHLY', '2026-07-12', [])).toEqual({ type: 'MONTHLY_SAME_DAY', anchorDate: '2026-07-12' });
    expect(buildReminderRecurrence('CUSTOM', '2026-07-12', ['2026-07-20'])).toEqual({ type: 'CUSTOM_DATES', anchorDate: '2026-07-12', dates: ['2026-07-20'] });
    // round-trip
    for (const opt of ['NONE', 'DAILY', 'WEEKDAYS', 'WEEKEND', 'WEEKLY', 'MONTHLY', 'CUSTOM'] as const) {
      expect(reminderRepeatOptionOf(buildReminderRecurrence(opt, '2026-07-12', ['2026-07-20']))).toBe(opt);
    }
  });
});

describe('checkReminderFire', () => {
  const base = {
    remindAtYmd: '2026-07-12', remindAtHm: '09:00',
    recurrence: null, notifyBefore: null,
    todayYmd: '2026-07-12', nowHm: '09:00',
    lastFiredYmd: null, lastPreFiredYmd: null,
  };
  it('một lần: bắn đúng ngày khi đến giờ, không bắn lại cùng ngày', () => {
    expect(checkReminderFire(base).fireMain).toBe(true);
    expect(checkReminderFire({ ...base, nowHm: '08:59' }).fireMain).toBe(false);
    expect(checkReminderFire({ ...base, todayYmd: '2026-07-11' }).fireMain).toBe(false);
    expect(checkReminderFire({ ...base, lastFiredYmd: '2026-07-12' }).fireMain).toBe(false);
  });
  it('lặp hàng ngày: bắn mỗi ngày từ anchor', () => {
    const rec = { type: 'DAILY', anchorDate: '2026-07-12' } as any;
    expect(checkReminderFire({ ...base, recurrence: rec, todayYmd: '2026-07-15' }).fireMain).toBe(true);
    expect(checkReminderFire({ ...base, recurrence: rec, todayYmd: '2026-07-10' }).fireMain).toBe(false);
  });
  it('thông báo trước 1 ngày: bắn pre hôm trước, không bắn pre trùng ngày đã bắn', () => {
    const i = { ...base, notifyBefore: { value: 1, unit: 'DAY' } as any, todayYmd: '2026-07-11' };
    const r = checkReminderFire(i);
    expect(r.firePre).toBe(true);
    expect(r.fireMain).toBe(false);
    expect(checkReminderFire({ ...i, lastPreFiredYmd: '2026-07-11' }).firePre).toBe(false);
    expect(checkReminderFire({ ...i, nowHm: '08:00' }).firePre).toBe(false);
  });
  it('lặp + thông báo trước 1 tuần: pre bắn khi (hôm nay + 7 ngày) là một kỳ lặp', () => {
    const rec = { type: 'WEEKLY_SAME_DAY', anchorDate: '2026-07-12' } as any; // Chủ nhật
    const i = { ...base, recurrence: rec, notifyBefore: { value: 1, unit: 'WEEK' } as any, todayYmd: '2026-07-12' };
    const r = checkReminderFire(i); // hôm nay CN: main bắn, và CN tuần sau cũng là kỳ lặp → pre bắn
    expect(r.fireMain).toBe(true);
    expect(r.firePre).toBe(true);
  });
});
```

- [ ] **Step 5: Run tests to verify they fail**

```bash
cd apps/api && npx jest reminders.logic
```
Expected: FAIL — `@9chum/shared` has no export `addToYmd` (etc.).

- [ ] **Step 6: Implement `packages/shared/src/reminders.ts`**

```ts
import { Recurrence, occursOn, toYMD, describeRecurrence } from './recurrence';

export type NotifyBeforeUnit = 'DAY' | 'WEEK' | 'MONTH';

export interface NotifyBefore {
  value: number; // số lần
  unit: NotifyBeforeUnit;
}

export const NOTIFY_UNIT_LABELS: Record<NotifyBeforeUnit, string> = {
  DAY: 'ngày', WEEK: 'tuần', MONTH: 'tháng',
};

export function isValidNotifyBefore(n: any): n is NotifyBefore {
  return !!n && typeof n === 'object'
    && Number.isInteger(n.value) && n.value >= 1
    && (n.unit === 'DAY' || n.unit === 'WEEK' || n.unit === 'MONTH');
}

export function describeNotifyBefore(n: NotifyBefore): string {
  return `Trước ${n.value} ${NOTIFY_UNIT_LABELS[n.unit]}`;
}

function fromYMD(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d);
}

// Cộng khoảng "thông báo trước" vào một ngày YYYY-MM-DD (lịch local).
export function addToYmd(ymd: string, value: number, unit: NotifyBeforeUnit): string {
  const d = fromYMD(ymd);
  if (unit === 'DAY') d.setDate(d.getDate() + value);
  else if (unit === 'WEEK') d.setDate(d.getDate() + value * 7);
  // ponytail: JS setMonth tràn tháng (31/1 +1 tháng = 3/3) — cùng giới hạn chấp nhận như recurrence hàng tháng
  else d.setMonth(d.getMonth() + value);
  return toYMD(d);
}

// Nhắc hẹn có rơi vào ngày ymd không (không xét giờ)
export function reminderOccursOn(remindAtYmd: string, recurrence: Recurrence | null, ymd: string): boolean {
  return recurrence ? occursOn(recurrence, ymd) : remindAtYmd === ymd;
}

export interface ReminderFireInput {
  remindAtYmd: string;              // ngày mốc YYYY-MM-DD (giờ VN)
  remindAtHm: string;               // giờ nhắc trong ngày 'HH:mm' (giờ VN)
  recurrence: Recurrence | null;
  notifyBefore: NotifyBefore | null;
  todayYmd: string;
  nowHm: string;
  lastFiredYmd: string | null;
  lastPreFiredYmd: string | null;
}

// Quyết định bắn thông báo — pure để unit-test không cần DB/clock
export function checkReminderFire(i: ReminderFireInput): { fireMain: boolean; firePre: boolean } {
  const timeReached = i.nowHm >= i.remindAtHm;
  const fireMain = timeReached
    && i.lastFiredYmd !== i.todayYmd
    && reminderOccursOn(i.remindAtYmd, i.recurrence, i.todayYmd);
  let firePre = false;
  if (i.notifyBefore && timeReached && i.lastPreFiredYmd !== i.todayYmd) {
    const target = addToYmd(i.todayYmd, i.notifyBefore.value, i.notifyBefore.unit);
    firePre = reminderOccursOn(i.remindAtYmd, i.recurrence, target);
  }
  return { fireMain, firePre };
}

// ===== Tuỳ chọn "Kiểu lặp lại" của Nhắc hẹn (map lên Recurrence dùng chung) =====

export type ReminderRepeatOption =
  | 'NONE' | 'DAILY' | 'WEEKDAYS' | 'WEEKEND' | 'WEEKLY' | 'MONTHLY' | 'CUSTOM';

export const REMINDER_REPEAT_LABELS: Record<ReminderRepeatOption, string> = {
  NONE: 'Không',
  DAILY: 'Hàng ngày',
  WEEKDAYS: 'Ngày thường (T2–T6)',
  WEEKEND: 'Cuối tuần (T7, CN)',
  WEEKLY: 'Hàng tuần',
  MONTHLY: 'Hàng tháng',
  CUSTOM: 'Tuỳ chỉnh',
};

const WEEKDAYS_SET = [1, 2, 3, 4, 5];
const WEEKEND_SET = [6, 0];
const sameSet = (a: number[] = [], b: number[]) => a.length === b.length && b.every((x) => a.includes(x));

export function buildReminderRecurrence(
  option: ReminderRepeatOption, anchorYmd: string, customDates: string[],
): Recurrence | null {
  switch (option) {
    case 'NONE': return null;
    case 'DAILY': return { type: 'DAILY', anchorDate: anchorYmd };
    case 'WEEKDAYS': return { type: 'WEEKLY_DAYS', anchorDate: anchorYmd, weekdays: [...WEEKDAYS_SET] };
    case 'WEEKEND': return { type: 'WEEKLY_DAYS', anchorDate: anchorYmd, weekdays: [...WEEKEND_SET] };
    case 'WEEKLY': return { type: 'WEEKLY_SAME_DAY', anchorDate: anchorYmd };
    case 'MONTHLY': return { type: 'MONTHLY_SAME_DAY', anchorDate: anchorYmd };
    case 'CUSTOM': return { type: 'CUSTOM_DATES', anchorDate: anchorYmd, dates: [...customDates] };
  }
  return null; // không tới được — chiều lòng noImplicitReturns
}

export function reminderRepeatOptionOf(rec: Recurrence | null): ReminderRepeatOption {
  if (!rec) return 'NONE';
  switch (rec.type) {
    case 'DAILY': return 'DAILY';
    case 'WEEKLY_SAME_DAY': return 'WEEKLY';
    case 'MONTHLY_SAME_DAY': return 'MONTHLY';
    case 'CUSTOM_DATES': return 'CUSTOM';
    case 'WEEKLY_DAYS':
      if (sameSet(rec.weekdays, WEEKDAYS_SET)) return 'WEEKDAYS';
      if (sameSet(rec.weekdays, WEEKEND_SET)) return 'WEEKEND';
      return 'CUSTOM'; // không tạo được từ UI nhắc hẹn — fallback an toàn
    default: return 'CUSTOM';
  }
}

export function describeReminderRepeat(rec: Recurrence | null): string {
  const opt = reminderRepeatOptionOf(rec);
  if (opt === 'NONE') return 'Không';
  if (opt === 'WEEKDAYS' || opt === 'WEEKEND') return REMINDER_REPEAT_LABELS[opt];
  return describeRecurrence(rec as Recurrence);
}
```

- [ ] **Step 7: Export from index and rebuild shared**

`packages/shared/src/index.ts`:

```ts
export * from './enums';
export * from './types';
export * from './recurrence';
export * from './reminders';
```

```bash
cd packages/shared && npm run build
```
Expected: exits 0, `dist/reminders.js` + `dist/reminders.d.ts` exist.

- [ ] **Step 8: Run tests to verify they pass**

```bash
cd apps/api && npx jest reminders.logic
```
Expected: PASS (all suites). Also run the existing recurrence tests for regressions: `npx jest recurrence` → PASS.

---

### Task 2: Reminders API — module, CRUD, ownership (+ service tests)

**Files:**
- Create: `apps/api/src/reminders/reminders.module.ts`
- Create: `apps/api/src/reminders/reminders.controller.ts`
- Create: `apps/api/src/reminders/reminders.service.ts`
- Modify: `apps/api/src/app.module.ts`
- Test: `apps/api/src/reminders/reminders.service.spec.ts`

**Interfaces:**
- Consumes: `PrismaService` (`apps/api/src/prisma.service.ts`), `NotificationsService`/`NotificationsModule` (exported, see `apps/api/src/notifications/notifications.module.ts`), `JwtAuthGuard`, shared helpers from Task 1.
- Produces REST API (all behind JWT; `req.user.id` is the requester):
  - `GET /reminders` → requester's reminders, ordered by `remindAt` asc, each including `task: { id, code, title } | null` and `message: { id, threadId, contentText, user: { fullName } } | null`
  - `POST /reminders` body `{ title, description?, remindAt (ISO string), recurrence?: Recurrence|null, notifyBefore?: NotifyBefore|null, taskId?: string|null, messageId?: string|null }`
  - `PUT /reminders/:id` same body shape (partial ok) — re-arms the reminder (`isActive: true`, fire markers reset)
  - `DELETE /reminders/:id`
- Produces class methods (Task 3 extends this service): `create(data, userId)`, `findAllForUser(userId)`, `update(id, data, userId)`, `remove(id, userId)`, private `targetUrlOf(r)`.

- [ ] **Step 1: Write the failing service tests**

Create `apps/api/src/reminders/reminders.service.spec.ts` (mock style mirrors `apps/api/src/files/files.controller.spec.ts` / `notifications.service.spec.ts` — plain jest mocks, no Nest TestingModule needed):

```ts
import { RemindersService } from './reminders.service';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';

describe('RemindersService', () => {
  let prisma: any;
  let notifications: any;
  let service: RemindersService;

  beforeEach(() => {
    prisma = {
      reminder: {
        create: jest.fn().mockResolvedValue({ id: 'r1' }),
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn(),
        update: jest.fn().mockResolvedValue({ id: 'r1' }),
        delete: jest.fn().mockResolvedValue({ id: 'r1' }),
      },
      task: { findFirst: jest.fn() },
      chatMessage: { findUnique: jest.fn() },
    };
    notifications = { createNotification: jest.fn() };
    service = new RemindersService(prisma, notifications);
  });

  it('create: từ chối tiêu đề rỗng, remindAt hỏng, recurrence/notifyBefore sai', async () => {
    await expect(service.create({ title: ' ', remindAt: new Date().toISOString() }, 'u1')).rejects.toThrow(BadRequestException);
    await expect(service.create({ title: 'x', remindAt: 'not-a-date' }, 'u1')).rejects.toThrow(BadRequestException);
    await expect(service.create({ title: 'x', remindAt: new Date().toISOString(), recurrence: { type: 'BOGUS' } }, 'u1')).rejects.toThrow(BadRequestException);
    await expect(service.create({ title: 'x', remindAt: new Date().toISOString(), notifyBefore: { value: 0, unit: 'DAY' } }, 'u1')).rejects.toThrow(BadRequestException);
  });

  it('create: từ chối gắn đồng thời task và message; message phải tồn tại', async () => {
    await expect(service.create({ title: 'x', remindAt: new Date().toISOString(), taskId: 't1', messageId: 'm1' }, 'u1')).rejects.toThrow(BadRequestException);
    prisma.chatMessage.findUnique.mockResolvedValue(null);
    await expect(service.create({ title: 'x', remindAt: new Date().toISOString(), messageId: 'm1' }, 'u1')).rejects.toThrow(NotFoundException);
  });

  it('create: lấy threadId từ message', async () => {
    prisma.chatMessage.findUnique.mockResolvedValue({ id: 'm1', threadId: 'th1' });
    await service.create({ title: 'x', remindAt: new Date().toISOString(), messageId: 'm1' }, 'u1');
    expect(prisma.reminder.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ userId: 'u1', messageId: 'm1', threadId: 'th1' }),
    }));
  });

  it('update/remove: chặn người không sở hữu', async () => {
    prisma.reminder.findUnique.mockResolvedValue({ id: 'r1', userId: 'owner' });
    await expect(service.update('r1', { title: 'y' }, 'intruder')).rejects.toThrow(ForbiddenException);
    await expect(service.remove('r1', 'intruder')).rejects.toThrow(ForbiddenException);
  });

  it('update: re-arm — reset marker bắn và isActive', async () => {
    prisma.reminder.findUnique.mockResolvedValue({ id: 'r1', userId: 'u1' });
    await service.update('r1', { title: 'y' }, 'u1');
    expect(prisma.reminder.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ isActive: true, lastFiredYmd: null, lastPreFiredYmd: null }),
    }));
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd apps/api && npx jest reminders.service
```
Expected: FAIL — `Cannot find module './reminders.service'`.

- [ ] **Step 3: Implement `apps/api/src/reminders/reminders.service.ts`** (cron method comes in Task 3 — only CRUD here)

```ts
import {
  Injectable, BadRequestException, NotFoundException, ForbiddenException,
  Inject, forwardRef,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { Recurrence, isValidRecurrence, NotifyBefore, isValidNotifyBefore } from '@9chum/shared';

const REMINDER_INCLUDE = {
  task: { select: { id: true, code: true, title: true } },
  message: {
    select: {
      id: true, threadId: true, contentText: true,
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
    if (data.title !== undefined && !String(data.title ?? '').trim()) {
      throw new BadRequestException('Tiêu đề không được để trống');
    }
    if (data.remindAt !== undefined && isNaN(new Date(data.remindAt).getTime())) {
      throw new BadRequestException('Thời gian nhắc hẹn không hợp lệ');
    }
    if (data.recurrence != null && !isValidRecurrence(data.recurrence)) {
      throw new BadRequestException('Kiểu lặp lại không hợp lệ');
    }
    if (data.notifyBefore != null && !isValidNotifyBefore(data.notifyBefore)) {
      throw new BadRequestException('Thông báo trước không hợp lệ');
    }
    if (data.taskId && data.messageId) {
      throw new BadRequestException('Nhắc hẹn chỉ gắn với công việc hoặc tin nhắn, không cả hai');
    }
  }

  async create(data: any, userId: string) {
    this.validate({ ...data, title: data.title ?? '', remindAt: data.remindAt ?? 'missing' });

    let threadId: string | null = null;
    if (data.taskId) {
      const task = await this.prisma.task.findFirst({ where: { id: data.taskId, isDeleted: false } });
      if (!task) throw new NotFoundException('Không tìm thấy công việc');
    }
    if (data.messageId) {
      const msg = await this.prisma.chatMessage.findUnique({ where: { id: data.messageId } });
      if (!msg) throw new NotFoundException('Không tìm thấy tin nhắn');
      threadId = msg.threadId;
    }

    return this.prisma.reminder.create({
      data: {
        userId,
        title: String(data.title).trim(),
        description: data.description || null,
        remindAt: new Date(data.remindAt),
        recurrence: data.recurrence ? (data.recurrence as unknown as Prisma.InputJsonValue) : undefined,
        notifyBefore: data.notifyBefore ? (data.notifyBefore as unknown as Prisma.InputJsonValue) : undefined,
        taskId: data.taskId || null,
        messageId: data.messageId || null,
        threadId,
      },
      include: REMINDER_INCLUDE,
    });
  }

  findAllForUser(userId: string) {
    return this.prisma.reminder.findMany({
      where: { userId },
      orderBy: { remindAt: 'asc' },
      include: REMINDER_INCLUDE,
    });
  }

  private async findOwned(id: string, userId: string) {
    const reminder = await this.prisma.reminder.findUnique({ where: { id } });
    if (!reminder) throw new NotFoundException('Không tìm thấy nhắc hẹn');
    if (reminder.userId !== userId) throw new ForbiddenException('Không có quyền với nhắc hẹn này');
    return reminder;
  }

  async update(id: string, data: any, userId: string) {
    await this.findOwned(id, userId);
    this.validate(data);
    const jsonField = (v: any): Prisma.InputJsonValue | typeof Prisma.DbNull | undefined =>
      v === undefined ? undefined : v === null ? Prisma.DbNull : (v as unknown as Prisma.InputJsonValue);

    return this.prisma.reminder.update({
      where: { id },
      data: {
        title: data.title !== undefined ? String(data.title).trim() : undefined,
        description: data.description !== undefined ? (data.description || null) : undefined,
        remindAt: data.remindAt !== undefined ? new Date(data.remindAt) : undefined,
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
    await this.findOwned(id, userId);
    await this.prisma.reminder.delete({ where: { id } });
    return { success: true };
  }
}
```

- [ ] **Step 4: Implement controller `apps/api/src/reminders/reminders.controller.ts`**

```ts
import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards, Request } from '@nestjs/common';
import { RemindersService } from './reminders.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller('reminders')
export class RemindersController {
  constructor(private readonly remindersService: RemindersService) {}

  @Get()
  findAll(@Request() req) {
    return this.remindersService.findAllForUser(req.user.id);
  }

  @Post()
  create(@Body() body: any, @Request() req) {
    return this.remindersService.create(body, req.user.id);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() body: any, @Request() req) {
    return this.remindersService.update(id, body, req.user.id);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Request() req) {
    return this.remindersService.remove(id, req.user.id);
  }
}
```

- [ ] **Step 5: Implement module `apps/api/src/reminders/reminders.module.ts`** (mirrors `tasks.module.ts`)

```ts
import { Module, forwardRef } from '@nestjs/common';
import { RemindersService } from './reminders.service';
import { RemindersController } from './reminders.controller';
import { PrismaService } from '../prisma.service';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [forwardRef(() => NotificationsModule)],
  providers: [RemindersService, PrismaService],
  controllers: [RemindersController],
  exports: [RemindersService],
})
export class RemindersModule {}
```

- [ ] **Step 6: Register in `apps/api/src/app.module.ts`**

Add import `import { RemindersModule } from './reminders/reminders.module';` and append `RemindersModule,` to the `imports` array (after `SearchModule`).

- [ ] **Step 7: Run tests to verify they pass**

```bash
cd apps/api && npx jest reminders
```
Expected: PASS (logic + service suites). Then smoke the API boots: the watch server on 6002 restarts automatically — check `curl -s -o /dev/null -w '%{http_code}' http://localhost:6002/reminders` → `401` (guarded, not 404).

---

### Task 3: Reminder firing cron

**Files:**
- Modify: `apps/api/src/reminders/reminders.service.ts`

**Interfaces:**
- Consumes: `checkReminderFire`, `describeNotifyBefore`, `NotifyBefore`, `Recurrence` from `@9chum/shared`; `NotificationsService.createNotification(userId, type, title, content, targetId?, targetUrl?)` (existing, `apps/api/src/notifications/notifications.service.ts:14`); `NotificationType.REMINDER` from `@prisma/client`.
- Produces: `@Cron(EVERY_MINUTE) fireReminders()` — creates `REMINDER` notifications (realtime push already handled inside `createNotification` via `user_{id}` socket room). `targetUrlOf`: task → `/tasks/{taskId}`, message → `/chat?thread={threadId}&msg={messageId}`, standalone → `/reminders`.

- [ ] **Step 1: Add imports to `reminders.service.ts`**

Extend the existing import lines:

```ts
import { Cron, CronExpression } from '@nestjs/schedule';
import { NotificationType, Prisma } from '@prisma/client';
import {
  Recurrence, isValidRecurrence, NotifyBefore, isValidNotifyBefore,
  checkReminderFire, describeNotifyBefore,
} from '@9chum/shared';
```

- [ ] **Step 2: Add the cron + helpers to `RemindersService`** (append inside the class)

```ts
  private targetUrlOf(r: { taskId: string | null; messageId: string | null; threadId: string | null }): string {
    if (r.taskId) return `/tasks/${r.taskId}`;
    if (r.messageId && r.threadId) return `/chat?thread=${r.threadId}&msg=${r.messageId}`;
    return '/reminders';
  }

  // Giờ Việt Nam — cùng lý do với resetRecurringTasks: process có thể chạy ở TZ khác
  private static vnYmd = (d: Date) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(d);
  private static vnHm = (d: Date) =>
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);

  @Cron(CronExpression.EVERY_MINUTE)
  async fireReminders() {
    const now = new Date();
    const todayYmd = RemindersService.vnYmd(now);
    const nowHm = RemindersService.vnHm(now);
    // ponytail: quét toàn bộ reminder active mỗi phút — số lượng nhỏ; chuyển điều kiện vào SQL khi dữ liệu lớn
    const reminders = await this.prisma.reminder.findMany({ where: { isActive: true } });

    for (const r of reminders) {
      const recurrence = (r.recurrence as unknown as Recurrence) ?? null;
      const notifyBefore = (r.notifyBefore as unknown as NotifyBefore) ?? null;
      const { fireMain, firePre } = checkReminderFire({
        remindAtYmd: RemindersService.vnYmd(r.remindAt),
        remindAtHm: RemindersService.vnHm(r.remindAt),
        recurrence, notifyBefore,
        todayYmd, nowHm,
        lastFiredYmd: r.lastFiredYmd,
        lastPreFiredYmd: r.lastPreFiredYmd,
      });

      try {
        if (firePre && notifyBefore) {
          await this.notificationsService.createNotification(
            r.userId, NotificationType.REMINDER,
            `Sắp đến hẹn: ${r.title}`,
            `${describeNotifyBefore(notifyBefore)} — ${r.description || r.title}`,
            r.id, this.targetUrlOf(r),
          );
          await this.prisma.reminder.update({ where: { id: r.id }, data: { lastPreFiredYmd: todayYmd } });
        }
        if (fireMain) {
          await this.notificationsService.createNotification(
            r.userId, NotificationType.REMINDER,
            `🔔 Nhắc hẹn: ${r.title}`,
            r.description || r.title,
            r.id, this.targetUrlOf(r),
          );
          await this.prisma.reminder.update({
            where: { id: r.id },
            // Nhắc một lần: bắn xong thì tắt; nhắc lặp giữ active cho kỳ sau
            data: { lastFiredYmd: todayYmd, ...(recurrence ? {} : { isActive: false }) },
          });
        }
      } catch (error) {
        console.error(`Failed to fire reminder ${r.id}`, error);
      }
    }
  }
```

- [ ] **Step 3: Verify**

```bash
cd apps/api && npx jest reminders && npm run build
```
Expected: tests PASS, `nest build` exits 0.

Manual smoke (optional but recommended): with servers running, insert a reminder due now for qa1 via API or UI (after Task 6) and confirm a `🔔 Nhắc hẹn:` notification appears in the header bell within ~1 minute.

---

### Task 4: Tasks API returns the requester's reminders

**Files:**
- Modify: `apps/api/src/tasks/tasks.service.ts` (`findAll` ~line 77, `findOne` ~line 114)
- Modify: `apps/api/src/tasks/tasks.controller.ts` (`findAll` route ~line 19, `findOne` route)

**Interfaces:**
- Produces: `GET /tasks` items gain `reminders: [{ id }]` (requester's only — presence drives bell icons). `GET /tasks/:id` gains `reminders: [full reminder objects]` (requester's only — used to prefill `ReminderDialog` on the task detail page).

- [ ] **Step 1: Change service signatures**

In `apps/api/src/tasks/tasks.service.ts` replace `findAll()` with:

```ts
  async findAll(userId?: string) {
    return this.prisma.task.findMany({
      where: { isDeleted: false },
      include: {
        owner: true,
        assignees: { include: { user: true } },
        // Chỉ nhắc hẹn CỦA người gọi — icon chuông là per-user
        ...(userId ? { reminders: { where: { userId }, select: { id: true } } } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
  }
```

Replace `findOne(id: string)` with (internal callers keep working — `userId` optional):

```ts
  async findOne(id: string, userId?: string) {
    const task = await this.prisma.task.findUnique({
      where: { id },
      include: {
        owner: true,
        assignees: { include: { user: true } },
        activityLogs: true,
        ...(userId ? { reminders: { where: { userId } } } : {}),
      },
    });
    if (!task) throw new NotFoundException('Task not found');
    return task;
  }
```

Also update the tail of `update(...)` (currently `const updatedTask = await this.findOne(id);` at ~line 201) to `const updatedTask = await this.findOne(id, userId);` so the task detail page's optimistic `setTask(res.data)` keeps the `reminders` array after edits.

- [ ] **Step 2: Pass the requester from the controller**

In `apps/api/src/tasks/tasks.controller.ts`:

```ts
  @Get()
  findAll(@Req() req: Request) {
    return this.tasksService.findAll((req.user as any).id);
  }
```

and find the `@Get(':id')` handler and change its body to `return this.tasksService.findOne(id, (req.user as any).id);` (add `@Req() req: Request` param if missing).

- [ ] **Step 3: Verify**

```bash
cd apps/api && npm run build && npx jest
```
Expected: build 0, all existing suites still PASS. Existing internal `findOne(id)` calls (update/softDelete/restore/createComment) compile unchanged.

---

### Task 5: `ReminderDialog` component (web)

**Files:**
- Create: `apps/web/components/reminders/ReminderDialog.tsx`

**Interfaces:**
- Consumes: shared helpers from Task 1; UI primitives `Dialog/Select/Calendar/DatePicker/Button/Input`; `todayLocalYMD` (`apps/web/lib/utils.ts:11`); `api` (`apps/web/lib/axios.ts`).
- Produces (used by Tasks 6–9):

```ts
export interface ReminderDraft {
  title: string;
  description: string;
  remindAt: string;                 // ISO
  recurrence: Recurrence | null;
  notifyBefore: NotifyBefore | null;
  taskId?: string | null;           // chỉ khi taskPicker
}
export default function ReminderDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: any | null;                        // reminder hiện có (sửa) hoặc null (tạo)
  defaults?: { title?: string; description?: string };
  taskPicker?: boolean;                     // trang Nhắc hẹn: cho gắn với công việc
  onSave: (draft: ReminderDraft) => void | Promise<void>;
}): JSX.Element
```
- Dialog is pure UI — the **parent** calls the API in `onSave` (same pattern as `RecurrenceDialog`, `apps/web/components/tasks/RecurrenceDialog.tsx`).

- [ ] **Step 1: Implement the component**

```tsx
'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/axios';
import {
  Recurrence, NotifyBefore, NotifyBeforeUnit, ReminderRepeatOption,
  REMINDER_REPEAT_LABELS, buildReminderRecurrence, reminderRepeatOptionOf, toYMD,
} from '@9chum/shared';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import { DatePicker } from '@/components/date-picker/date-picker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { todayLocalYMD } from '@/lib/utils';
import { vi } from 'date-fns/locale';

export interface ReminderDraft {
  title: string;
  description: string;
  remindAt: string;
  recurrence: Recurrence | null;
  notifyBefore: NotifyBefore | null;
  taskId?: string | null;
}

type NotifyOptionKey = 'NONE' | 'D1' | 'D2' | 'W1' | 'W2' | 'CUSTOM';
const NOTIFY_LABELS: Record<NotifyOptionKey, string> = {
  NONE: 'Không', D1: 'Trước 1 ngày', D2: 'Trước 2 ngày',
  W1: 'Trước 1 tuần', W2: 'Trước 2 tuần', CUSTOM: 'Tuỳ chỉnh',
};
const NOTIFY_PRESETS: Record<string, NotifyBefore> = {
  D1: { value: 1, unit: 'DAY' }, D2: { value: 2, unit: 'DAY' },
  W1: { value: 1, unit: 'WEEK' }, W2: { value: 2, unit: 'WEEK' },
};
const notifyOptionOf = (nb: NotifyBefore | null): NotifyOptionKey => {
  if (!nb) return 'NONE';
  const hit = Object.entries(NOTIFY_PRESETS).find(([, v]) => v.value === nb.value && v.unit === nb.unit);
  return hit ? (hit[0] as NotifyOptionKey) : 'CUSTOM';
};

const UNIT_LABELS: Record<NotifyBeforeUnit, string> = { DAY: 'Ngày', WEEK: 'Tuần', MONTH: 'Tháng' };

const fromYMD = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const nowHm = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export default function ReminderDialog({
  open, onOpenChange, value, defaults, taskPicker = false, onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: any | null;
  defaults?: { title?: string; description?: string };
  taskPicker?: boolean;
  onSave: (draft: ReminderDraft) => void | Promise<void>;
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(todayLocalYMD());
  const [time, setTime] = useState('09:00');
  const [repeat, setRepeat] = useState<ReminderRepeatOption>('NONE');
  const [customDates, setCustomDates] = useState<string[]>([]);
  const [notifyOption, setNotifyOption] = useState<NotifyOptionKey>('NONE');
  const [customNotifyValue, setCustomNotifyValue] = useState(1);
  const [customNotifyUnit, setCustomNotifyUnit] = useState<NotifyBeforeUnit>('DAY');
  const [taskId, setTaskId] = useState<string>('NONE');
  const [tasks, setTasks] = useState<any[]>([]);

  // Mỗi lần mở: nạp reminder hiện có (sửa) hoặc reset về mặc định (tạo mới)
  useEffect(() => {
    if (!open) return;
    if (value) {
      const at = new Date(value.remindAt);
      setTitle(value.title ?? '');
      setDescription(value.description ?? '');
      setDate(toYMD(at));
      setTime(`${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`);
      const rec: Recurrence | null = value.recurrence ?? null;
      setRepeat(reminderRepeatOptionOf(rec));
      setCustomDates(rec?.type === 'CUSTOM_DATES' ? rec.dates ?? [] : []);
      const nb: NotifyBefore | null = value.notifyBefore ?? null;
      setNotifyOption(notifyOptionOf(nb));
      setCustomNotifyValue(nb?.value ?? 1);
      setCustomNotifyUnit(nb?.unit ?? 'DAY');
      setTaskId(value.taskId ?? 'NONE');
    } else {
      setTitle(defaults?.title ?? '');
      setDescription(defaults?.description ?? '');
      setDate(todayLocalYMD());
      setTime('09:00');
      setRepeat('NONE');
      setCustomDates([]);
      setNotifyOption('NONE');
      setCustomNotifyValue(1);
      setCustomNotifyUnit('DAY');
      setTaskId('NONE');
    }
  }, [open, value]);

  useEffect(() => {
    if (open && taskPicker && tasks.length === 0) {
      api.get('/tasks').then((res) => setTasks(res.data)).catch(console.error);
    }
  }, [open, taskPicker]);

  const isValid = title.trim().length > 0 && !!date && !!time
    && (repeat !== 'CUSTOM' || customDates.length > 0)
    && (notifyOption !== 'CUSTOM' || customNotifyValue >= 1);

  const handleSave = async () => {
    const notifyBefore: NotifyBefore | null =
      notifyOption === 'NONE' ? null
      : notifyOption === 'CUSTOM' ? { value: customNotifyValue, unit: customNotifyUnit }
      : NOTIFY_PRESETS[notifyOption];
    const draft: ReminderDraft = {
      title: title.trim(),
      description,
      remindAt: new Date(`${date}T${time}:00`).toISOString(),
      recurrence: buildReminderRecurrence(repeat, date, customDates),
      notifyBefore,
      ...(taskPicker ? { taskId: taskId === 'NONE' ? null : taskId } : {}),
    };
    await onSave(draft);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[480px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{value ? 'Chỉnh Sửa Nhắc Hẹn' : 'Tạo Nhắc Hẹn'}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <label className="text-sm font-medium leading-none block">Tiêu đề</label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nhập tiêu đề nhắc hẹn..." />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium leading-none block">Mô tả</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="Mô tả (tuỳ chọn)..."
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>

          {taskPicker && (
            <div className="space-y-2">
              <label className="text-sm font-medium leading-none block">Gắn với công việc (tuỳ chọn)</label>
              <Select value={taskId} onValueChange={(val) => {
                setTaskId(val || 'NONE');
                if (val && val !== 'NONE' && !title.trim()) {
                  const t = tasks.find((x) => x.id === val);
                  if (t) setTitle(t.title);
                }
              }}>
                <SelectTrigger className="w-full h-10">
                  <SelectValue>
                    {taskId === 'NONE' ? 'Không gắn công việc' : (() => {
                      const t = tasks.find((x) => x.id === taskId);
                      return t ? `${t.code} — ${t.title}` : 'Không gắn công việc';
                    })()}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">Không gắn công việc</SelectItem>
                  {tasks.map((t) => (
                    <SelectItem key={t.id} value={t.id}>{t.code} — {t.title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="flex items-start gap-4">
            <div className="space-y-2 flex-1">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium leading-none block">Ngày nhắc</label>
                <Button type="button" variant="ghost" className="h-5 p-[2px] px-1 text-[10px] border rounded-sm" onClick={() => setDate(todayLocalYMD())}>Chọn hôm nay</Button>
              </div>
              <DatePicker date={date} setDate={(d) => setDate(d || todayLocalYMD())} className="w-full h-10" />
            </div>
            <div className="space-y-2 w-[150px]">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium leading-none block">Giờ nhắc</label>
                <Button type="button" variant="ghost" className="h-5 p-[2px] px-1 text-[10px] border rounded-sm" onClick={() => setTime(nowHm())}>Chọn bây giờ</Button>
              </div>
              <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="h-10" />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium leading-none block">Kiểu lặp lại</label>
            <Select value={repeat} onValueChange={(val) => setRepeat((val || 'NONE') as ReminderRepeatOption)}>
              <SelectTrigger className="w-full h-10">
                <SelectValue>{REMINDER_REPEAT_LABELS[repeat]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(REMINDER_REPEAT_LABELS) as ReminderRepeatOption[]).map((opt) => (
                  <SelectItem key={opt} value={opt}>{REMINDER_REPEAT_LABELS[opt]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {repeat === 'CUSTOM' && (
            <div className="space-y-2">
              <label className="text-sm font-medium leading-none block">Các ngày lặp lại</label>
              <div className="border rounded-md flex justify-center">
                <Calendar
                  mode="multiple"
                  selected={customDates.map(fromYMD)}
                  onSelect={(sel) => setCustomDates((sel ?? []).map(toYMD).sort())}
                  locale={vi}
                />
              </div>
            </div>
          )}

          <div className="space-y-2">
            <label className="text-sm font-medium leading-none block">Thông báo trước</label>
            <Select value={notifyOption} onValueChange={(val) => setNotifyOption((val || 'NONE') as NotifyOptionKey)}>
              <SelectTrigger className="w-full h-10">
                <SelectValue>{NOTIFY_LABELS[notifyOption]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(NOTIFY_LABELS) as NotifyOptionKey[]).map((opt) => (
                  <SelectItem key={opt} value={opt}>{NOTIFY_LABELS[opt]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {notifyOption === 'CUSTOM' && (
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Trước</span>
              <Input
                type="number"
                min={1}
                value={customNotifyValue}
                onChange={(e) => setCustomNotifyValue(Math.max(1, parseInt(e.target.value || '1', 10)))}
                className="w-20 h-10"
              />
              <Select value={customNotifyUnit} onValueChange={(val) => setCustomNotifyUnit((val || 'DAY') as NotifyBeforeUnit)}>
                <SelectTrigger className="w-28 h-10">
                  <SelectValue>{UNIT_LABELS[customNotifyUnit]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(UNIT_LABELS) as NotifyBeforeUnit[]).map((u) => (
                    <SelectItem key={u} value={u}>{UNIT_LABELS[u]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Hủy</Button>
          <Button type="button" disabled={!isValid} onClick={handleSave}>Lưu nhắc hẹn</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 2: Verify it compiles**

```bash
cd apps/web && npx tsc --noEmit
```
Expected: exits 0 (component not yet imported anywhere — that's fine).

---

### Task 6: Sidebar link + Nhắc Hẹn page

**Files:**
- Modify: `apps/web/components/ClientLayout.tsx` (sidebar, after the «Lịch» link at lines 42-45)
- Create: `apps/web/app/reminders/page.tsx`

**Interfaces:**
- Consumes: `GET/POST/PUT/DELETE /reminders` (Task 2); `ReminderDialog`, `ReminderDraft` (Task 5); `describeReminderRepeat`, `describeNotifyBefore`, `NotifyBefore` from `@9chum/shared`.
- Produces: route `/reminders`.

- [ ] **Step 1: Sidebar entry**

In `apps/web/components/ClientLayout.tsx`, add `Alarm` to the phosphor import at line 18, then insert directly **after** the «Lịch» `<Link>` block (line 45) and before the «Chat» link:

```tsx
      <Link href="/reminders" className={`flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors ${pathname.startsWith('/reminders') ? 'bg-primary/10 text-primary font-medium' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}>
        <Alarm className="w-5 h-5" />
        <span>Nhắc Hẹn</span>
      </Link>
```

- [ ] **Step 2: Create the page `apps/web/app/reminders/page.tsx`** (header + create button right of the title, filter, table — patterns copied from `apps/web/app/tasks/page.tsx`)

```tsx
'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { api } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuCheckboxItem } from '@/components/ui/dropdown-menu';
import { CaretDown as ChevronDown, Pencil, Trash, Alarm } from '@phosphor-icons/react';
import { describeReminderRepeat, describeNotifyBefore, NotifyBefore } from '@9chum/shared';
import ReminderDialog, { ReminderDraft } from '@/components/reminders/ReminderDialog';
import { toast } from 'sonner';

type ReminderKind = 'SELF' | 'TASK' | 'MESSAGE';

const KIND_MAP: Record<ReminderKind, string> = {
  SELF: 'Tự tạo',
  TASK: 'Công việc',
  MESSAGE: 'Tin nhắn',
};

const kindOf = (r: any): ReminderKind => (r.taskId ? 'TASK' : r.messageId ? 'MESSAGE' : 'SELF');

const getKindBadge = (kind: ReminderKind) => {
  const colors: Record<ReminderKind, string> = {
    SELF: 'bg-slate-100 text-slate-800 border-transparent dark:bg-slate-800 dark:text-slate-100',
    TASK: 'bg-blue-100 text-blue-800 border-transparent dark:bg-blue-900 dark:text-blue-100',
    MESSAGE: 'bg-green-100 text-green-800 border-transparent dark:bg-green-900 dark:text-green-100',
  };
  return <Badge variant="outline" className={`rounded-full ${colors[kind]}`}>{KIND_MAP[kind]}</Badge>;
};

export default function RemindersPage() {
  const [reminders, setReminders] = useState<any[]>([]);
  const [kindFilter, setKindFilter] = useState<ReminderKind[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingReminder, setEditingReminder] = useState<any | null>(null);

  const fetchReminders = async () => {
    try {
      const res = await api.get('/reminders');
      setReminders(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => { fetchReminders(); }, []);

  const filtered = useMemo(
    () => reminders.filter((r) => kindFilter.length === 0 || kindFilter.includes(kindOf(r))),
    [reminders, kindFilter],
  );

  const handleSave = async (draft: ReminderDraft) => {
    try {
      if (editingReminder) {
        await api.put(`/reminders/${editingReminder.id}`, draft);
        toast.success('Đã cập nhật nhắc hẹn');
      } else {
        await api.post('/reminders', draft);
        toast.success('Đã tạo nhắc hẹn');
      }
      fetchReminders();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Có lỗi xảy ra');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Bạn có chắc chắn muốn xóa nhắc hẹn này?')) return;
    try {
      await api.delete(`/reminders/${id}`);
      fetchReminders();
    } catch (err) {
      console.error(err);
    }
  };

  const linkOf = (r: any) => {
    if (r.taskId) return `/tasks/${r.taskId}`;
    if (r.messageId && r.threadId) return `/chat?thread=${r.threadId}&msg=${r.messageId}`;
    return null;
  };

  return (
    <div className="p-8 w-full flex flex-col h-full overflow-hidden">
      <div className="flex justify-between items-center mb-6 shrink-0">
        <h1 className="text-3xl font-bold tracking-tight">Nhắc Hẹn</h1>
        <Button onClick={() => { setEditingReminder(null); setDialogOpen(true); }}>Tạo Nhắc Hẹn</Button>
      </div>

      <div className="flex gap-6 shrink-0 mb-4 items-end">
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-muted-foreground uppercase">Loại nhắc hẹn</label>
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger render={<Button variant="outline" className="w-[220px] h-10 justify-between font-normal bg-background" />}>
              <span className={kindFilter.length === 0 ? 'text-muted-foreground' : 'text-foreground'}>
                {kindFilter.length === 0 ? 'Tất cả loại' : `Đã chọn ${kindFilter.length} loại`}
              </span>
              <ChevronDown className="h-4 w-4 opacity-50" />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-[220px]">
              {(Object.entries(KIND_MAP) as [ReminderKind, string][]).map(([key, label]) => (
                <DropdownMenuCheckboxItem
                  key={key}
                  checked={kindFilter.includes(key)}
                  onCheckedChange={(checked) => {
                    setKindFilter(checked ? [...kindFilter, key] : kindFilter.filter((x) => x !== key));
                  }}
                >
                  {label}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <Card className="overflow-hidden flex-1 flex flex-col border-0 shadow-none bg-transparent">
        <div className="overflow-auto flex-1 border rounded-md">
          <table className="min-w-full divide-y divide-border">
            <thead className="bg-muted/50 sticky top-0 z-10">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase w-[40%] whitespace-nowrap">Tiêu đề</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase whitespace-nowrap">Loại</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase whitespace-nowrap">Thời gian nhắc</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase whitespace-nowrap">Lặp lại</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase whitespace-nowrap">Thông báo trước</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase whitespace-nowrap"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((r) => {
                const kind = kindOf(r);
                const href = linkOf(r);
                return (
                  <tr key={r.id} className="hover:bg-muted/30 transition-colors even:bg-muted/30">
                    <td className="px-6 py-4 text-sm font-semibold">
                      <div className="flex items-center gap-2">
                        <Alarm className={`w-4 h-4 shrink-0 ${r.isActive ? 'text-primary' : 'text-muted-foreground/50'}`} />
                        <div>
                          <div className={r.isActive ? '' : 'text-muted-foreground line-through'}>{r.title}</div>
                          {kind === 'TASK' && r.task && (
                            <Link href={href!} className="text-xs text-muted-foreground hover:underline font-normal">
                              {r.task.code} — {r.task.title}
                            </Link>
                          )}
                          {kind === 'MESSAGE' && r.message && (
                            <Link href={href!} className="text-xs text-muted-foreground hover:underline font-normal line-clamp-1">
                              {r.message.user?.fullName}: {r.message.contentText}
                            </Link>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">{getKindBadge(kind)}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-muted-foreground">
                      {new Date(r.remindAt).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-muted-foreground">{describeReminderRepeat(r.recurrence ?? null)}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-muted-foreground">
                      {r.notifyBefore ? describeNotifyBefore(r.notifyBefore as NotifyBefore) : 'Không'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <div className="flex gap-1 justify-end">
                        <Button variant="ghost" size="icon" title="Sửa nhắc hẹn" onClick={() => { setEditingReminder(r); setDialogOpen(true); }}>
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="icon" title="Xóa nhắc hẹn" className="text-muted-foreground hover:text-destructive hover:bg-destructive/10" onClick={() => handleDelete(r.id)}>
                          <Trash className="w-4 h-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-sm text-muted-foreground">Chưa có nhắc hẹn nào.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <ReminderDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        value={editingReminder}
        taskPicker={!editingReminder} // update() không đổi taskId — picker chỉ khi tạo mới
        onSave={handleSave}
      />
    </div>
  );
}
```

- [ ] **Step 3: Verify**

```bash
cd apps/web && npx tsc --noEmit
```
Expected: exits 0. Manual: open `http://localhost:6001/reminders` as qa1 — sidebar shows «Nhắc Hẹn» right under «Lịch»; page renders; «Tạo Nhắc Hẹn» opens the modal; creating a reminder adds a row.

---

### Task 7: Reminder switch on the NEW task form

**Files:**
- Modify: `apps/web/components/tasks/TaskForm.tsx`

**Interfaces:**
- Consumes: `ReminderDialog`, `ReminderDraft` (Task 5); `POST /reminders` with `taskId`; `describeReminderRepeat` from `@9chum/shared`.
- Produces: a «Đặt nhắc hẹn» switch **below** the «Đặt tần suất lặp lại» switch block (lines 251-280). The reminder draft is held in state and POSTed after the task is created.

- [ ] **Step 1: Add imports** (extend existing lines at top of `TaskForm.tsx`)

```ts
import { ArrowsClockwise, Alarm } from '@phosphor-icons/react';
import ReminderDialog, { ReminderDraft } from '@/components/reminders/ReminderDialog';
import { Recurrence, describeRecurrence, describeReminderRepeat } from '@9chum/shared';
```

- [ ] **Step 2: Add state** (after `const [recDialogOpen, setRecDialogOpen] = useState(false);` at line 49)

```ts
  const [reminderDraft, setReminderDraft] = useState<ReminderDraft | null>(null);
  const [remDialogOpen, setRemDialogOpen] = useState(false);
```

- [ ] **Step 3: Save the reminder after task creation** — replace the `handleSubmit` API call block (lines 73-87):

```ts
    try {
      const res = await api.post('/tasks', {
        title,
        descriptionJson: null,
        descriptionText,
        status,
        priority,
        assigneeIds,
        startDate: startDate ? new Date(startDate).toISOString() : null,
        dueDate: recurrence ? null : (dueDate ? new Date(dueDate).toISOString() : null),
        recurrence,
      });
      if (reminderDraft) {
        try {
          await api.post('/reminders', { ...reminderDraft, taskId: res.data.id });
        } catch (remErr) {
          // Task đã tạo xong — không chặn điều hướng; người dùng bổ sung lại nhắc hẹn ở trang chi tiết
          console.error(remErr);
          alert('Công việc đã được tạo nhưng tạo nhắc hẹn thất bại. Bạn có thể đặt lại nhắc hẹn trong trang chi tiết công việc.');
        }
      }
      if (onSuccess) {
        onSuccess();
      }
    } catch (err) {
      console.error(err);
    }
```

- [ ] **Step 4: Add the switch block** — insert **after** the closing `</div>` of the recurrence block (after the `<RecurrenceDialog .../>` at lines 274-280, still inside the outer `space-y-4` div):

```tsx
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <Switch
                id="reminder-switch"
                checked={!!reminderDraft}
                onCheckedChange={(checked) => {
                  if (checked) setRemDialogOpen(true); // chưa bật ngay — bật khi Lưu trong dialog
                  else setReminderDraft(null);
                }}
              />
              <label htmlFor="reminder-switch" className="text-sm font-medium cursor-pointer">
                Đặt nhắc hẹn
              </label>
            </div>
            {reminderDraft && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Alarm className="w-4 h-4" />
                <span>
                  {new Date(reminderDraft.remindAt).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })}
                  {' · '}{describeReminderRepeat(reminderDraft.recurrence)}
                </span>
                <Button type="button" variant="ghost" className="h-6 px-2 text-xs border rounded-sm" onClick={() => setRemDialogOpen(true)}>
                  Sửa
                </Button>
              </div>
            )}
            <ReminderDialog
              open={remDialogOpen}
              onOpenChange={setRemDialogOpen}
              value={reminderDraft}
              defaults={{ title }}
              onSave={(draft) => setReminderDraft(draft)}
            />
          </div>
```

- [ ] **Step 5: Fix the now-ambiguous switch selector in the existing recurrence e2e**

`apps/web/qa-recurrence.spec.ts` locates the recurrence switch with a bare `page.locator('[data-slot="switch"]')` at **lines 25 and 72**. Every `Switch` stamps `data-slot="switch"` (`apps/web/components/ui/switch.tsx:16`), so adding the reminder switch (this task on `/tasks/new`, Task 8 on the detail page) makes that locator resolve to 2 elements → Playwright strict-mode violation. Replace **both** occurrences with a label click — NOT `#recurrence-switch`: base-ui `Switch` puts the `id` on a hidden 1×1 native input (boundingBox {-1,-1,1,1}), which Playwright cannot click; the associated `<label htmlFor>` toggles it natively:

```ts
    // Click label thay vì id: base-ui đặt id lên input ẩn 1×1 — không click được
    await page.locator('label[for="recurrence-switch"]').click();
```

(`expect(...).toBeChecked()` on `#recurrence-switch`/`#reminder-switch` still works — checked state is readable on the hidden input.)

- [ ] **Step 6: Verify**

```bash
cd apps/web && npx tsc --noEmit
```
Expected: 0. Manual: `/tasks/new` shows «Đặt nhắc hẹn» switch under «Đặt tần suất lặp lại»; toggling opens the modal prefilled with the task title; after «Lưu nhắc hẹn» a summary line with Alarm icon shows; creating the task creates the reminder (visible on `/reminders` with Loại «Công việc»). Then: `npx playwright test qa-recurrence.spec.ts --reporter=line` → 3/3 (proves the selector fix).

---

### Task 8: Reminder switch on the EXISTING task detail page

**Files:**
- Modify: `apps/web/app/tasks/[id]/page.tsx`

**Interfaces:**
- Consumes: `task.reminders` (requester's, from Task 4 `findOne`); `ReminderDialog` (Task 5); `POST/PUT/DELETE /reminders`.
- Produces: switch «Đặt nhắc hẹn» below the «Lặp lại» switch block (the `space-y-2 pt-2 border-t` div at lines 523-556 inside the «Khung thời gian» card).

- [ ] **Step 1: Add imports** (extend line 18 and add dialog import)

```ts
import { Pencil, X, Copy, Fire as Flame, ArrowsClockwise, Alarm } from '@phosphor-icons/react';
import ReminderDialog, { ReminderDraft } from '@/components/reminders/ReminderDialog';
```

- [ ] **Step 2: Add state** (after `const [recDialogOpen, setRecDialogOpen] = useState(false);` at line 99)

```ts
  const [remDialogOpen, setRemDialogOpen] = useState(false);
```

- [ ] **Step 3: Add handlers** (after `handleUpdate`, ~line 148 — `task` may still be null here, hence the `task?.` chain)

```ts
  const taskReminder = task?.reminders?.[0] ?? null;

  const handleSaveReminder = async (draft: ReminderDraft) => {
    try {
      if (taskReminder) {
        await api.put(`/reminders/${taskReminder.id}`, draft);
      } else {
        await api.post('/reminders', { ...draft, taskId: params.id });
      }
      toast.success('Đã lưu nhắc hẹn');
      fetchTask();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Có lỗi xảy ra khi lưu nhắc hẹn');
    }
  };

  const handleRemoveReminder = async () => {
    if (!taskReminder) return;
    try {
      await api.delete(`/reminders/${taskReminder.id}`);
      fetchTask();
    } catch (err) {
      console.error(err);
    }
  };
```

- [ ] **Step 4: Add the switch UI** — insert directly **after** the closing `</div>` of the «Lặp lại» block (after `<RecurrenceDialog .../>` ends at line 555, i.e. after its enclosing `</div>`), still inside the «Khung thời gian» `CardContent`:

```tsx
              <div className="space-y-2 pt-2 border-t">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Switch
                      id="reminder-switch"
                      checked={!!taskReminder}
                      onCheckedChange={(checked) => {
                        if (checked) setRemDialogOpen(true);
                        else handleRemoveReminder();
                      }}
                    />
                    <label htmlFor="reminder-switch" className="text-xs font-semibold text-muted-foreground uppercase cursor-pointer">
                      Đặt nhắc hẹn
                    </label>
                  </div>
                  {taskReminder && (
                    <Button type="button" variant="ghost" className="h-5 p-[2px] px-1 text-[10px] border border-input rounded-sm" onClick={() => setRemDialogOpen(true)}>
                      Sửa
                    </Button>
                  )}
                </div>
                {taskReminder && (
                  <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Alarm className="w-4 h-4" />
                    <span>{new Date(taskReminder.remindAt).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })}</span>
                  </div>
                )}
                <ReminderDialog
                  open={remDialogOpen}
                  onOpenChange={setRemDialogOpen}
                  value={taskReminder}
                  defaults={{ title: task.title }}
                  onSave={handleSaveReminder}
                />
              </div>
```

- [ ] **Step 5: Verify**

```bash
cd apps/web && npx tsc --noEmit
```
Expected: 0. Manual: open an existing task — «Đặt nhắc hẹn» switch appears under «Lặp lại»; toggle on → modal (title prefilled) → save → switch stays on with time summary; «Sửa» reopens prefilled; toggle off deletes.

---

### Task 9: Chat — hover icon «Tạo nhắc hẹn» + deep-link

**Files:**
- Modify: `apps/web/app/chat/page.tsx`

**Interfaces:**
- Consumes: `ReminderDialog` (Task 5); `POST /reminders` with `messageId`.
- Produces: an `Alarm` hover action on every message, positioned **after «Trích dẫn» (Quote)** and before «Ghim tin nhắn» (Pin) in both hover bars (own messages: lines 850-859; others: lines 954-962). Also: the page honors `?thread=<id>&msg=<id>` (notification `targetUrl` from Task 3 and existing global-search links).

- [ ] **Step 1: Add imports**

Extend the phosphor import at line 11 with `Alarm` (add `, Alarm` before the closing brace), and add:

```ts
import ReminderDialog, { ReminderDraft } from '@/components/reminders/ReminderDialog';
import { toast } from 'sonner';
```

- [ ] **Step 2: Add state** (near the other message-action states, after line 66 `const [replyingToMessage, setReplyingToMessage] = useState<any>(null);`)

```ts
  const [reminderMessage, setReminderMessage] = useState<any>(null); // tin nhắn đang tạo nhắc hẹn
```

- [ ] **Step 3: Insert the hover icon — TWICE**

In the **isMe** bar, between the «Trích dẫn» tooltip (line 856) and the «Ghim tin nhắn» tooltip (line 857), insert (the `aria-label` mirrors the existing Pin trigger and is what the e2e test targets — base-ui tooltips render no `role="tooltip"`):

```tsx
                           <Tooltip><TooltipTrigger aria-label="Tạo nhắc hẹn" onClick={() => setReminderMessage(msg)} className="p-1.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground"><Alarm className="w-4 h-4" /></TooltipTrigger><TooltipContent>Tạo nhắc hẹn</TooltipContent></Tooltip>
```

Insert the **identical line** in the **!isMe** bar between the «Trích dẫn» tooltip (line 960) and the «Ghim tin nhắn» tooltip (line 961).

- [ ] **Step 4: Mount the dialog** — add just before the closing tag of the page's root JSX (next to `FilePreviewModal` usage at the bottom of the component):

```tsx
      <ReminderDialog
        open={!!reminderMessage}
        onOpenChange={(o) => { if (!o) setReminderMessage(null); }}
        value={null}
        defaults={reminderMessage ? {
          title: `Tin nhắn từ ${reminderMessage.user?.fullName || ''}`.trim(),
          description: (reminderMessage.contentText || '').slice(0, 200),
        } : undefined}
        onSave={async (draft) => {
          try {
            await api.post('/reminders', { ...draft, messageId: reminderMessage.id });
            toast.success('Đã tạo nhắc hẹn cho tin nhắn');
          } catch (err: any) {
            toast.error(err.response?.data?.message || 'Tạo nhắc hẹn thất bại');
          }
        }}
      />
```

- [ ] **Step 5: Deep-link support** — add refs + two effects. IMPORTANT placement: insert both effects **directly after** the existing auto-scroll-to-bottom effect (`useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);` at `apps/web/app/chat/page.tsx:317-319`) so the deep-link scroll runs after (and wins over) the bottom-scroll in the same commit; the extra `requestAnimationFrame` makes that deterministic. The refs are consumed-once guards — without them every `threads`/`messages` refresh (socket `threadCreated`, new incoming message) would yank the user back to the deep-linked thread/message. Declare the two refs next to the other refs (near `activeThreadMessageIdRef`, line 70):

```tsx
  // Deep-link /chat?thread=<id>&msg=<id> (thông báo nhắc hẹn & tìm kiếm) — tiêu thụ đúng 1 lần
  const deepLinkThreadConsumed = useRef(false);
  const deepLinkMsgConsumed = useRef(false);
```

Then the effects (after line 319's auto-scroll effect):

```tsx
  // Deep-link ?thread=<id> — chọn luồng từ URL, chỉ 1 lần để không kéo người dùng quay lại khi threads refresh
  useEffect(() => {
    if (deepLinkThreadConsumed.current || threads.length === 0) return;
    const threadId = new URLSearchParams(window.location.search).get('thread');
    if (!threadId) { deepLinkThreadConsumed.current = true; return; }
    const t = threads.find((x: any) => x.id === threadId);
    if (t) {
      deepLinkThreadConsumed.current = true;
      setSelectedThread(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threads]);

  // Deep-link &msg=<id> — cuộn tới tin nhắn, defer bằng rAF để thắng effect auto-scroll xuống cuối
  useEffect(() => {
    if (deepLinkMsgConsumed.current) return;
    const msgId = new URLSearchParams(window.location.search).get('msg');
    if (!msgId) { deepLinkMsgConsumed.current = true; return; }
    if (messages.some((m: any) => m.id === msgId)) {
      deepLinkMsgConsumed.current = true;
      requestAnimationFrame(() => {
        document.getElementById(`msg-${msgId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }
  }, [messages]);
```

(`useRef` is already imported at line 3.)

- [ ] **Step 6: Verify**

```bash
cd apps/web && npx tsc --noEmit
```
Expected: 0. Manual: hover a message → Alarm icon sits right after the Quote icon; click → modal prefilled with sender + excerpt; save → toast; `/reminders` lists it as «Tin nhắn» and its link reopens the thread and scrolls to the message.

---

### Task 10: Bell icon on tasks that have a reminder (list / kanban / calendar)

**Files:**
- Modify: `apps/web/app/tasks/page.tsx` (title cell, lines 352-354)
- Modify: `apps/web/components/tasks/KanbanBoard.tsx` (card header, lines 168-175)
- Modify: `apps/web/components/tasks/TaskCalendar.tsx` (chip, line 124)

**Interfaces:**
- Consumes: `task.reminders: [{ id }]` from `GET /tasks` (Task 4). Pattern mirrors the existing `task.recurrence && <ArrowsClockwise/>` icon.

- [ ] **Step 1: List view** — in `apps/web/app/tasks/page.tsx` add `Alarm` to the phosphor import (line 14), then replace the title cell (lines 352-354):

```tsx
                      <td className="px-6 py-4 text-sm font-semibold">
                        <Link href={`/tasks/${task.id}`} className="text-foreground hover:underline">
                          {task.title}
                          {task.reminders?.length > 0 && (
                            <Alarm className="w-4 h-4 inline ml-1.5 align-[-2px] text-muted-foreground" aria-label="Có nhắc hẹn" />
                          )}
                        </Link>
                      </td>
```

- [ ] **Step 2: Kanban card** — in `apps/web/components/tasks/KanbanBoard.tsx` add `Alarm` to the phosphor import (line 12), then after the recurrence icon block (lines 172-174, inside the same `flex items-center gap-1` div):

```tsx
                                {task.reminders?.length > 0 && (
                                  <Alarm className="w-3.5 h-3.5 text-muted-foreground" aria-label="Có nhắc hẹn" />
                                )}
```

- [ ] **Step 3: Calendar chip** — in `apps/web/components/tasks/TaskCalendar.tsx` add `Alarm` to the phosphor import (line 9), then next to the recurrence icon (line 124):

```tsx
                              {task.recurrence && <ArrowsClockwise className="w-3 h-3 inline mr-0.5 align-[-1px]" />}
                              {task.reminders?.length > 0 && <Alarm className="w-3 h-3 inline mr-0.5 align-[-1px]" />}
```

- [ ] **Step 4: Verify**

```bash
cd apps/web && npx tsc --noEmit
```
Expected: 0. Manual: a task with a reminder (from Task 7/8) shows the Alarm icon in list title, kanban card header (next to ↻ if recurring), and calendar chip; tasks without reminders show nothing new.

---

### Task 11: E2E tests + full verification

**Files:**
- Create: `apps/web/qa-reminders.spec.ts`

**Interfaces:**
- Consumes: running dev servers (web 6001 / api 6002), account `qa1@9chum.com` / `<redacted-test-password>`. Conventions copied from `apps/web/qa-recurrence.spec.ts`.

- [ ] **Step 1: Write the e2e spec**

```ts
import { test, expect, Page } from '@playwright/test';

const login = async (page: Page, email: string) => {
  await page.goto('/login');
  await page.fill('input[placeholder="Địa chỉ email"]', email);
  await page.fill('input[placeholder="Mật khẩu"]', '<redacted-test-password>');
  await Promise.all([
    page.waitForNavigation(),
    page.click('button:has-text("Đăng nhập")'),
  ]);
};

const REMINDER_TITLE = `Nhắc hẹn QA ${Date.now()}`;
const TASK_TITLE = `Task nhắc hẹn QA ${Date.now()}`;

test.describe.configure({ mode: 'serial' });

test.describe('Nhắc Hẹn', () => {
  test('Sidebar + tạo nhắc hẹn tự tạo qua modal', async ({ page }) => {
    await login(page, 'qa1@9chum.com');

    // Menu "Nhắc Hẹn" nằm ngay sau "Lịch"
    const navLabels = await page.locator('div.flex-1.py-6 a span').allTextContents();
    expect(navLabels[navLabels.indexOf('Lịch') + 1]).toBe('Nhắc Hẹn');

    await page.click('a:has-text("Nhắc Hẹn")');
    await page.waitForURL(/\/reminders/);

    await page.getByRole('button', { name: 'Tạo Nhắc Hẹn' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Tạo Nhắc Hẹn')).toBeVisible();

    await dialog.locator('input[placeholder="Nhập tiêu đề nhắc hẹn..."]').fill(REMINDER_TITLE);
    await dialog.getByRole('button', { name: 'Chọn hôm nay' }).click();
    await dialog.getByRole('button', { name: 'Chọn bây giờ' }).click();
    await dialog.getByRole('button', { name: 'Lưu nhắc hẹn' }).click();
    await expect(dialog).toBeHidden();

    const row = page.locator('tr', { hasText: REMINDER_TITLE });
    await expect(row).toHaveCount(1);
    await expect(row.getByText('Tự tạo')).toBeVisible();
  });

  test('Filter theo loại nhắc hẹn', async ({ page }) => {
    await login(page, 'qa1@9chum.com');
    await page.goto('/reminders');
    await expect(page.locator('tr', { hasText: REMINDER_TITLE })).toHaveCount(1);

    // Lọc chỉ "Công việc" → nhắc hẹn tự tạo biến mất
    await page.getByRole('button', { name: /Tất cả loại/ }).click();
    await page.getByRole('menuitemcheckbox', { name: 'Công việc' }).click();
    await page.keyboard.press('Escape');
    await expect(page.locator('tr', { hasText: REMINDER_TITLE })).toHaveCount(0);
  });

  test('Task detail: switch Đặt nhắc hẹn + icon chuông ở list', async ({ page }) => {
    await login(page, 'qa1@9chum.com');

    // Tạo task mới kèm nhắc hẹn qua switch trên form
    await page.goto('/tasks/new');
    await page.fill('input[placeholder="Nhập tiêu đề công việc..."]', TASK_TITLE);
    // Click label thay vì #reminder-switch: base-ui đặt id lên input ẩn 1×1 — không click được
    await page.locator('label[for="reminder-switch"]').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Tạo Nhắc Hẹn')).toBeVisible();
    // Tiêu đề prefill từ task
    await expect(dialog.locator('input[placeholder="Nhập tiêu đề nhắc hẹn..."]')).toHaveValue(TASK_TITLE);
    await dialog.getByRole('button', { name: 'Lưu nhắc hẹn' }).click();
    await expect(dialog).toBeHidden();
    await page.getByRole('button', { name: 'Tạo Công Việc' }).click();
    // /\/tasks/ khớp luôn cả /tasks/new hiện tại → phải chờ đúng URL /tasks (onSuccess router.push
    // chỉ chạy SAU khi cả POST /tasks lẫn POST /reminders xong — điều hướng sớm sẽ hủy POST /reminders)
    await page.waitForURL(/\/tasks$/);

    // List view: icon chuông cạnh tiêu đề
    await page.goto('/tasks?tab=list');
    const row = page.locator('tr', { hasText: TASK_TITLE });
    await expect(row.locator('[aria-label="Có nhắc hẹn"]')).toBeVisible();

    // Trang chi tiết: switch đang bật, tắt đi thì icon biến mất
    await row.getByText(TASK_TITLE).click();
    await expect(page.locator('#reminder-switch')).toBeChecked();
    await page.locator('label[for="reminder-switch"]').click();
    await expect(page.locator('#reminder-switch')).not.toBeChecked();
  });

  test('Chat: icon Tạo nhắc hẹn sau Trích dẫn', async ({ page }) => {
    await login(page, 'qa1@9chum.com');
    await page.goto('/chat');
    // gửi một tin nhắn vào luồng đang mở (input chính có placeholder "Tin nhắn #<tên luồng> (Gõ @ để nhắc)")
    const msgText = `Tin nhắn nhắc hẹn QA ${Date.now()}`;
    const input = page.locator('input[placeholder^="Tin nhắn #"]');
    await input.waitFor({ state: 'visible' });
    await input.fill(msgText);
    await input.press('Enter');

    const msg = page.locator('[id^="msg-"]', { hasText: msgText }).first();
    await expect(msg).toBeVisible();
    await msg.hover();

    // Icon mới có aria-label="Tạo nhắc hẹn" (Task 9) — base-ui tooltip không render role="tooltip"
    await msg.locator('[aria-label="Tạo nhắc hẹn"]').click();

    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Tạo Nhắc Hẹn')).toBeVisible();
    // Tiêu đề prefill "Tin nhắn từ <tên người gửi>"
    await expect(dialog.locator('input[placeholder="Nhập tiêu đề nhắc hẹn..."]')).toHaveValue(/^Tin nhắn từ/);
    await dialog.getByRole('button', { name: 'Lưu nhắc hẹn' }).click();
    await expect(dialog).toBeHidden();

    await page.goto('/reminders');
    const row = page.locator('tr', { hasText: 'Tin nhắn từ' }).first();
    await expect(row).toBeVisible();
    // exact: true — không thì khớp cả tiêu đề "Tin nhắn từ ..." lẫn trích đoạn → strict mode violation
    await expect(row.getByText('Tin nhắn', { exact: true })).toBeVisible();
  });

  test('Thông báo nhắc hẹn xuất hiện trên chuông header (cron ~1 phút)', async ({ page }) => {
    test.setTimeout(180_000);
    await login(page, 'qa1@9chum.com');
    await page.goto('/reminders');

    const title = `Nhắc ngay QA ${Date.now()}`;
    await page.getByRole('button', { name: 'Tạo Nhắc Hẹn' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.locator('input[placeholder="Nhập tiêu đề nhắc hẹn..."]').fill(title);
    await dialog.getByRole('button', { name: 'Chọn hôm nay' }).click();
    await dialog.getByRole('button', { name: 'Chọn bây giờ' }).click();
    await dialog.getByRole('button', { name: 'Lưu nhắc hẹn' }).click();
    await expect(dialog).toBeHidden();

    // Chờ cron bắn (tối đa ~70s) — poll API bằng cookie của context; KHÔNG click chuông lặp lại
    // trong vòng poll (mỗi click toggle đóng/mở dropdown → assertion chập chờn)
    await expect(async () => {
      const res = await page.request.get('http://localhost:6002/notifications');
      const list = await res.json();
      expect(Array.isArray(list) && list.some((n: any) => n.title === `🔔 Nhắc hẹn: ${title}`)).toBe(true);
    }).toPass({ timeout: 120_000, intervals: [5_000] });

    // Thông báo đến realtime qua socket khi trang vẫn mở — mở chuông 1 lần và thấy trong dropdown.
    // Nếu socket lỡ sự kiện: điều hướng lại (fetchNotifications nạp từ API) rồi thử lần nữa.
    const bellButton = page.locator('header [data-slot="dropdown-menu-trigger"]').last();
    await bellButton.click();
    try {
      await expect(page.getByText(`🔔 Nhắc hẹn: ${title}`).first()).toBeVisible({ timeout: 5_000 });
    } catch {
      await page.goto('/reminders');
      await bellButton.click();
      await expect(page.getByText(`🔔 Nhắc hẹn: ${title}`).first()).toBeVisible({ timeout: 10_000 });
    }
  });
});
```

**Prerequisite fix discovered during e2e (applied in `apps/web/components/ClientLayout.tsx`):** opening the header notification bell crashed React — `Base UI: MenuGroupContext is missing` — because `DropdownMenuLabel` wraps base-ui `Menu.GroupLabel`, which must sit inside `Menu.Group`, and ClientLayout used it bare inside a div (`ClientLayout.tsx:263`). Pre-existing bug (no test had ever opened the bell). Fix: replace it with `<span className="text-xs text-muted-foreground">Thông Báo</span>` and drop `DropdownMenuLabel` from the import. Without this, spec requirement #6 (notification in header menu) cannot work at all.

Selector notes (verified against the repo):

- The chat icon is targeted via its `aria-label="Tạo nhắc hẹn"` (added in Task 9 Step 3) — do NOT try `getByRole('tooltip')`: base-ui 1.6.0 tooltips render no `role="tooltip"`.
- The header bell trigger: `components/ui/dropdown-menu.tsx:18` stamps `data-slot="dropdown-menu-trigger"`, and the bell is the only DropdownMenu inside `<header>` (`apps/web/components/ClientLayout.tsx:247`), so `page.locator('header [data-slot="dropdown-menu-trigger"]').last()` is stable.

- [ ] **Step 2: Run the suite**

```bash
cd apps/web && npx playwright test qa-reminders.spec.ts --reporter=line
```
Expected: 5/5 pass (servers on 6001/6002 must be running).

- [ ] **Step 3: Full regression + typecheck**

```bash
cd apps/api && npx jest
npm run build   # from repo root — turbo builds shared + api + web
cd apps/web && npx playwright test qa-recurrence.spec.ts --reporter=line
```
Expected: all API unit suites pass; build exits 0; recurrence e2e 3/3 (requires the `#recurrence-switch` selector fix from Task 7 Step 5 — the reminder switches make the old bare `[data-slot="switch"]` locator ambiguous).

- [ ] **Step 4: Update `HANDOVER.md`** — add one Daily Log entry (2026-07-12) summarizing: Reminder model + REMINDER notification type (db push), RemindersModule CRUD + per-minute VN-timezone cron, shared `reminders.ts` helpers, ReminderDialog, `/reminders` page + sidebar entry after Lịch, task switches (new + detail), chat hover icon after Trích dẫn + `?thread&msg` deep-link, Alarm icons on list/kanban/calendar, tests `reminders.logic.spec.ts`, `reminders.service.spec.ts`, `qa-reminders.spec.ts`.

---

## Verification (end-to-end)

1. `npx prisma db push` idempotent, `npm run build` (root) green, `cd apps/api && npx jest` green.
2. As qa1 on `http://localhost:6001`: sidebar «Nhắc Hẹn» directly after «Lịch» → page with «Tạo Nhắc Hẹn» button right of the title, type filter, table.
3. Create a standalone reminder with «Chọn hôm nay» + «Chọn bây giờ» → within ~1 min the header bell shows «🔔 Nhắc hẹn: …» (realtime, no reload); clicking it navigates to `/reminders`.
4. Create a reminder with «Thông báo trước: Trước 1 ngày» and remind date tomorrow → a «Sắp đến hẹn:» notification fires today at the reminder's time-of-day.
5. New task via `/tasks/new` with «Đặt nhắc hẹn» → bell icon on list row, kanban card, calendar chip; task detail switch is ON; «Sửa» edits; toggle OFF deletes (icons disappear after reload of `/tasks`).
6. Chat: hover any message → Alarm icon right after Quote; create reminder → row on `/reminders` (Loại «Tin nhắn») linking back to `/chat?thread=…&msg=…` which opens the thread and scrolls to the message.
7. qa2 sees none of qa1's reminders (`GET /reminders` scoping) and no bell icons on the same tasks (per-user include).
8. `cd apps/web && npx playwright test qa-reminders.spec.ts` → 5/5.
