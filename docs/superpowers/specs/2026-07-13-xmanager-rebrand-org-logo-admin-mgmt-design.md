# xManager rebrand + logo theo công ty + super-admin quản lý admin

**Ngày:** 2026-07-13
**Nền:** tiếp nối multi-tenancy row-level (`organizationId`) đã ship 2026-07-13. Xem `.claude/plans/v-n-l-hi-n-federated-fountain.md` + memory `9chum-multitenancy`.

## Context

Sau khi có multi-tenancy, mô hình tài khoản:
- **Admin** (`role=ADMIN`, có `organizationId`) = người đứng đầu 1 công ty. Quản lý manager/nhân viên trong org mình. **Không** tạo được công ty (route `/organizations` chặn bằng `SuperAdminGuard`).
- **Super-admin** (`isSuperAdmin=true`, `organizationId=null`) = chủ nền tảng. Đã tạo/xem/bật-tắt công ty qua `/superadmin`.

3 việc cần làm:
1. "9Chum" không phải tên sản phẩm → đổi thành **xManager** (chuỗi sản phẩm).
2. Admin đổi **logo công ty** (white-label nhẹ): sau khi đăng nhập, sidebar hiện logo công ty thay vì logo nền tảng.
3. Super-admin **quản lý admin đầy đủ**: thêm nhiều admin/công ty, reset mật khẩu, khoá admin lẻ.

## Quyết định đã chốt

- Rename chỉ đụng **chuỗi sản phẩm**. KHÔNG đổi package npm `@9chum/shared`, KHÔNG đổi org tenant tên "9Chum" (đó là 1 công ty thật).
- Logo: **chỉ ảnh logo ở sidebar** (không đổi tên công ty cạnh logo, không theme màu). Trang login luôn text "xManager" (pre-auth, chưa biết org).
- Fallback khi công ty chưa set logo: text "xManager".
- Ai đổi logo: **chỉ ADMIN** (của chính công ty mình). Super-admin không thuộc org nào → không thấy trang này.
- "Khoá admin lẻ" và "xoá admin" **gộp làm 1** = toggle `status` ACTIVE↔INACTIVE (reversible, reuse soft-delete). KHÔNG hard-delete (admin sở hữu task/chat → vỡ FK).
- Schema đổi bằng `prisma db push` (repo convention, KHÔNG `migrate dev`). Cột `logoUrl` nullable → không data-loss.

---

## Phần 1 — Rename "9Chum" → "xManager"

Sửa đúng 3 file (chuỗi sản phẩm hiển thị cho user):

| File | Dòng | Cũ | Mới |
|------|------|-----|-----|
| `apps/web/app/layout.tsx` | 16 | `title: "9Chum Manager"` | `title: "xManager"` |
| `apps/web/app/layout.tsx` | 17 | `description: "... nội bộ 9Chum"` | `description: "... nội bộ xManager"` |
| `apps/web/app/login/page.tsx` | 42 | `Đăng nhập 9Chum` | `Đăng nhập xManager` |

**KHÔNG đụng:**
- `@9chum/shared` (import ở tasks/reminders/components...) — tên package npm, đổi vô nghĩa + churny.
- Org tenant tên "9Chum" trong DB, email `superadmin@9chum.com` — cosmetic, giữ.

SVG cũ `apps/web/app/9chum-logo.svg`: bỏ import ở ClientLayout (Phần 2 thay bằng logo động). File để nguyên trên đĩa (không ai import nữa, xoá sau nếu muốn — không bắt buộc).

---

## Phần 2 — Logo theo công ty

### 2.1 Schema
`prisma/schema.prisma`, model `Organization`: thêm
```prisma
logoUrl String?
```
Áp: `npx prisma db push` (cột nullable, an toàn). Regenerate client tự động.

### 2.2 Upload ảnh — reuse sẵn có
Dùng `POST /files/upload` hiện tại ([files.controller.ts](../../../apps/api/src/files/files.controller.ts)):
- Multer diskStorage → `./uploads/<unique>.<ext>`, static serve tại `/uploads/`.
- Trả `{ url, attachment }`. Logo ảnh nhỏ, quota 500MB/user thừa sức.
- Không sửa gì ở files module.

### 2.3 Endpoint lưu logo (admin tự set org mình)
`/organizations` cũ = `SuperAdminGuard`-only, admin không gọi được. Thêm endpoint riêng cho admin:

```
PATCH /organizations/current
```
- Guard: `JwtAuthGuard` + chặn nếu `role !== 'ADMIN'` (throw `ForbiddenException`).
- Body: `{ logoUrl: string | null }` (null = gỡ logo).
- Set `logoUrl` cho org của chính người gọi: `where: { id: req.user.organizationId }`. KHÔNG nhận orgId từ body (chống đổi org khác).
- Nếu `req.user.organizationId` null (vd super-admin) → `ForbiddenException`.
- Service method mới `OrganizationsService.updateCurrentLogo(organizationId, logoUrl)`.

### 2.4 Đưa logo xuống frontend
Login đang strip `organization` ([auth.service.ts:24](../../../apps/api/src/auth/auth.service.ts#L24)). Sửa `validateUser` giữ lại subset an toàn:
```ts
const { passwordHash, organization, ...rest } = user;
return { ...rest, organization: organization ? { name: organization.name, logoUrl: organization.logoUrl } : null };
```
→ `login()` trả `user.organization = { name, logoUrl }`. Web lưu vào zustand persist (đã có, [auth-store.ts](../../../apps/web/lib/auth-store.ts)).

`packages/shared/src/types.ts` — `UserData` thêm:
```ts
organization?: { name: string; logoUrl: string | null } | null;
```
(Cần rebuild shared — web/api dùng `dist/`.)

### 2.5 Hiện logo — ClientLayout
[ClientLayout.tsx:169](../../../apps/web/components/ClientLayout.tsx#L169): bỏ `import logoSvg`, thay Image tĩnh bằng:
```tsx
{user?.organization?.logoUrl
  ? <img src={user.organization.logoUrl} alt="Logo" style={{ maxWidth: '100px', height: 'auto' }} />
  : <span className="text-2xl font-extrabold tracking-tight">xManager</span>}
```
(`<img>` thường thay `next/image` vì URL upload động — `next/image` cần config domain/loader, over-engineer cho ảnh local.)

### 2.6 Trang đổi logo — `/settings/company`
Trang mới `apps/web/app/settings/company/page.tsx` (mẫu từ [settings/profile/page.tsx](../../../apps/web/app/settings/profile/page.tsx)):
- Chỉ ADMIN xem (guard client: `role !== 'ADMIN'` → redirect/ẩn; backend đã chặn thật ở 2.3).
- Preview logo hiện tại (`user.organization.logoUrl` hoặc text "xManager").
- Input file → `POST /files/upload` → nhận `url` → `PATCH /organizations/current { logoUrl: url }`.
- Nút "Gỡ logo" → `PATCH /organizations/current { logoUrl: null }`.
- Sau khi lưu: cập nhật zustand (`setUser({ ...user, organization: { ...user.organization, logoUrl } })`) để sidebar đổi ngay không cần re-login.
- Link vào trang: thêm link tới `/settings/company` ngay cạnh chỗ đang link `/settings/profile` (cùng khu settings), chỉ hiện khi `role === 'ADMIN'`.

---

## Phần 3 — Super-admin quản lý admin đầy đủ

Mở rộng `organizations` module (`OrganizationsService` + `OrganizationsController`), tất cả dưới `SuperAdminGuard` sẵn có.

### 3.1 Endpoints
```
GET    /organizations/:id/admins
POST   /organizations/:id/admins
PATCH  /organizations/:id/admins/:userId
```

**GET /organizations/:id/admins** — list admin của công ty:
- `prisma.user.findMany({ where: { organizationId: id, role: 'ADMIN' }, select: { id, email, fullName, status, mustChangePassword } })`.
- Verify org tồn tại (404 nếu không).

**POST /organizations/:id/admins** — thêm admin:
- Body `{ email, fullName?, password? }`.
- Check email chưa tồn tại toàn cục (`findUnique` — email vẫn unique global). Trùng → `BadRequestException('Email đã được sử dụng')`.
- Tạo `role='ADMIN'`, `organizationId=id`, `passwordHash=hash(password||'123456')`, `mustChangePassword=true`, `status='ACTIVE'`.
- Verify org tồn tại + đang active (404/400 nếu không).

**PATCH /organizations/:id/admins/:userId** — reset pass hoặc khoá/mở:
- Body `{ password?: string, status?: 'ACTIVE'|'INACTIVE' }`.
- Verify user thuộc đúng org (`where: { id: userId, organizationId: id, role: 'ADMIN' }` qua `findFirst`; không khớp → 404). Chống super-admin thao tác nhầm user org khác / user không phải admin.
- `password` có → set `passwordHash=hash(password)`, `mustChangePassword=true`.
- `status` có → set status (khoá = INACTIVE → login đã tự chặn ở [auth.service.ts:18](../../../apps/api/src/auth/auth.service.ts#L18)).

### 3.2 UI — `/superadmin`
Trang [superadmin/page.tsx](../../../apps/web/app/superadmin/page.tsx) hiện có bảng công ty + tạo + bật/tắt. Thêm:
- Mỗi dòng công ty: nút "Quản lý admin" → mở dialog.
- Dialog: list admin (email, tên, trạng thái) + mỗi admin có nút "Reset mật khẩu" (prompt/dialog nhập pass mới) + "Khoá/Mở khoá" (toggle status). Header dialog có nút "Thêm admin" (form email/tên/pass).
- Reuse pattern gọi API + toast từ chính trang superadmin/admin-users hiện có.

---

## Error handling

- `PATCH /organizations/current` khi không phải ADMIN hoặc không có org → `ForbiddenException` (403).
- Thêm admin trùng email → `BadRequestException` (400), message tiếng Việt.
- Thao tác admin không thuộc org chỉ định → `NotFoundException` (404) (không leak tồn tại cross-org).
- Upload lỗi quota → `PayloadTooLargeException` sẵn có từ files module.
- Khoá admin đang đăng nhập: token cũ còn hạn vẫn dùng được tới khi hết hạn (JWT stateless) — chấp nhận, ngoài phạm vi (không thêm token blacklist).

## Testing

**Unit** (`apps/api/src/**/*.spec.ts`, Jest sẵn có):
- `organizations.service.spec.ts`: `updateCurrentLogo` set đúng org; thêm admin trùng email throw; PATCH admin sai org → 404; toggle status.

**E2E** (`apps/web/qa-*.spec.ts`, Playwright API-driven — mẫu [qa-tenancy.spec.ts](../../../apps/web/qa-tenancy.spec.ts)):
- Admin A `PATCH /organizations/current { logoUrl }` → login lại thấy `user.organization.logoUrl`. Admin B không đổi được logo của A (chỉ đổi org mình).
- Admin thường gọi `PATCH /organizations/current` cho org khác (body orgId) → không có tác dụng (endpoint chỉ dùng org từ token).
- Super-admin: thêm admin thứ 2 cho công ty → admin mới login được; reset pass → login pass mới; khoá (INACTIVE) → login 401; mở khoá → login lại được.
- Non-super-admin gọi `/organizations/:id/admins` → 403.

**Build:** `npm run build` (turbo shared+api+web) pass. Nhớ rebuild `packages/shared` trước (types mới).

## Verify chạy thật (local, theo memory 9chum-local-run-setup)

1. `npx prisma db push` (thêm `logoUrl`) → không mất data.
2. Rebuild shared: `npm run build -w packages/shared` (hoặc turbo).
3. Dev server 6001/6002.
4. Login admin qa1 → mở `/settings/company` → upload 1 ảnh → sidebar đổi logo ngay. Reload → logo giữ.
5. Login super-admin → `/superadmin` → "Quản lý admin" 1 công ty → thêm admin, reset pass, khoá → thử login admin đó xác nhận.
6. Trang login hiện "xManager"; tab title "xManager".
7. `npx playwright test qa-branding-admin.spec.ts`.

## Ngoài phạm vi (YAGNI)

- Login/branding theo subdomain hoặc slug công ty.
- White-label màu sắc / theme / custom domain.
- Đổi tên package `@9chum/shared`.
- Hard-delete admin (chỉ soft INACTIVE).
- Token revocation/blacklist khi khoá admin (JWT hết hạn tự nhiên).
- Super-admin set logo hộ công ty (chỉ admin công ty tự set).

## Ghi chú

- Repo **không phải git** (memory `9chum-local-run-setup`) → không commit spec được. File để tại đường dẫn này.
