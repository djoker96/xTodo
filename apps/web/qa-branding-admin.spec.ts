import {
  test,
  expect,
  request as pwRequest,
  APIRequestContext,
} from "@playwright/test";
import { QA_API_URL, qaAccount } from "./qa-env";

const API = QA_API_URL;
const SUPER = qaAccount("SUPERADMIN");

async function loginCtx(
  email: string,
  password: string,
): Promise<APIRequestContext> {
  const ctx = await pwRequest.newContext({ baseURL: API });
  const res = await ctx.post("/auth/login", { data: { email, password } });
  expect(res.ok(), `login ${email} (${res.status()})`).toBeTruthy();
  return ctx;
}

test.describe("Branding logo + quản lý admin", () => {
  test.describe.configure({ mode: "serial" });
  test.setTimeout(60000);

  const stamp = Date.now();
  const emailA = `ba-admin-${stamp}@tenant.test`;
  const PASS = `Test-Admin-${stamp}-Aa1!`;
  let sa: APIRequestContext;
  let orgId = "";

  test.beforeAll(async () => {
    sa = await loginCtx(SUPER.email, SUPER.password);
    const r = await sa.post("/organizations", {
      data: {
        name: `OrgA ${stamp}`,
        adminEmail: emailA,
        adminFullName: "Admin A",
        adminPassword: PASS,
      },
    });
    expect(r.ok()).toBeTruthy();
    orgId = (await r.json()).organization.id;
  });

  test.afterAll(async () => {
    await sa?.dispose();
  });

  test("admin set logo → login trả organization.logoUrl", async () => {
    const a = await loginCtx(emailA, PASS);
    const patch = await a.patch("/my-organization/logo", {
      data: { logoUrl: "/uploads/test-logo.png" },
    });
    expect(patch.ok()).toBeTruthy();
    // login lại → user.organization.logoUrl phản ánh
    const re = await pwRequest.newContext({ baseURL: API });
    const lr = await re.post("/auth/login", {
      data: { email: emailA, password: PASS },
    });
    const body = await lr.json();
    expect(body.user.organization.logoUrl).toBe("/uploads/test-logo.png");
    await re.dispose();
    await a.dispose();
  });

  test("super-admin thêm admin thứ 2 → login được; reset pass; khoá chặn login", async () => {
    const email2 = `ba-admin2-${stamp}@tenant.test`;
    const add = await sa.post(`/organizations/${orgId}/admins`, {
      data: { email: email2, fullName: "Admin 2", password: PASS },
    });
    expect(add.ok()).toBeTruthy();
    const admin2 = await add.json();

    // login được
    let ctx = await pwRequest.newContext({ baseURL: API });
    expect(
      (
        await ctx.post("/auth/login", {
          data: { email: email2, password: PASS },
        })
      ).ok(),
    ).toBeTruthy();
    await ctx.dispose();

    // reset pass → pass cũ hỏng, pass mới OK
    const newPass = `Test-Reset-${stamp}-Aa1!`;
    expect(
      (
        await sa.patch(`/organizations/${orgId}/admins/${admin2.id}`, {
          data: { password: newPass },
        })
      ).ok(),
    ).toBeTruthy();
    ctx = await pwRequest.newContext({ baseURL: API });
    expect(
      (
        await ctx.post("/auth/login", {
          data: { email: email2, password: PASS },
        })
      ).status(),
    ).toBe(401);
    expect(
      (
        await ctx.post("/auth/login", {
          data: { email: email2, password: newPass },
        })
      ).ok(),
    ).toBeTruthy();
    await ctx.dispose();

    // khoá (INACTIVE) → login 401
    expect(
      (
        await sa.patch(`/organizations/${orgId}/admins/${admin2.id}`, {
          data: { status: "INACTIVE" },
        })
      ).ok(),
    ).toBeTruthy();
    ctx = await pwRequest.newContext({ baseURL: API });
    expect(
      (
        await ctx.post("/auth/login", {
          data: { email: email2, password: newPass },
        })
      ).status(),
    ).toBe(401);
    await ctx.dispose();
  });

  test("non-super-admin gọi /organizations/:id/admins → 403", async () => {
    const a = await loginCtx(emailA, PASS);
    const res = await a.get(`/organizations/${orgId}/admins`);
    expect(res.status()).toBe(403);
    await a.dispose();
  });

  test("admin không phải super-admin: PATCH /my-organization/logo chỉ sửa org mình", async () => {
    // Admin A đổi logo — không có tham số orgId nào để trỏ org khác (endpoint lấy từ token)
    const a = await loginCtx(emailA, PASS);
    const res = await a.patch("/my-organization/logo", {
      data: { logoUrl: null },
    });
    expect(res.ok()).toBeTruthy();
    expect((await res.json()).logoUrl).toBeNull();
    // login lại → user.organization.logoUrl phản ánh đã xoá
    const re = await pwRequest.newContext({ baseURL: API });
    const lr = await re.post("/auth/login", {
      data: { email: emailA, password: PASS },
    });
    const body = await lr.json();
    expect(body.user.organization.logoUrl).toBeNull();
    await re.dispose();
    await a.dispose();
  });
});
