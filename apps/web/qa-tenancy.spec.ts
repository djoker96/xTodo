import {
  test,
  expect,
  request as pwRequest,
  APIRequestContext,
} from "@playwright/test";
import { QA_API_URL, qaAccount } from "./qa-env";

// Kiểm thử cô lập multi-tenancy ở tầng API (robust hơn UI selector cho việc kiểm tra
// quyền/dữ liệu). Cần API chạy ở :6002 và tài khoản super-admin từ backfill_orgs.ts.
const API = QA_API_URL;
const SUPER = qaAccount("SUPERADMIN");
const QA1 = qaAccount("USER");

async function loginCtx(
  email: string,
  password: string,
): Promise<APIRequestContext> {
  const ctx = await pwRequest.newContext({ baseURL: API });
  const res = await ctx.post("/auth/login", { data: { email, password } });
  expect(res.ok(), `login ${email} (${res.status()})`).toBeTruthy();
  return ctx;
}

test.describe("Multi-tenancy: cô lập dữ liệu giữa công ty", () => {
  test.describe.configure({ mode: "serial" });
  test.setTimeout(60000);

  const stamp = Date.now();
  const emailA = `admin-a-${stamp}@tenant.test`;
  const emailB = `admin-b-${stamp}@tenant.test`;
  const PASS = `Test-Tenant-${stamp}-Aa1!`;

  let sa: APIRequestContext;
  let orgAId = "";
  let orgBId = "";

  test.beforeAll(async () => {
    sa = await loginCtx(SUPER.email, SUPER.password);
    const ra = await sa.post("/organizations", {
      data: {
        name: `OrgA ${stamp}`,
        adminEmail: emailA,
        adminFullName: "Admin A",
        adminPassword: PASS,
      },
    });
    const rb = await sa.post("/organizations", {
      data: {
        name: `OrgB ${stamp}`,
        adminEmail: emailB,
        adminFullName: "Admin B",
        adminPassword: PASS,
      },
    });
    expect(ra.ok(), "create OrgA").toBeTruthy();
    expect(rb.ok(), "create OrgB").toBeTruthy();
    orgAId = (await ra.json()).organization.id;
    orgBId = (await rb.json()).organization.id;
  });

  test.afterAll(async () => {
    await sa?.dispose();
  });

  test("super-admin tạo 2 công ty với admin riêng", async () => {
    expect(orgAId).toBeTruthy();
    expect(orgBId).toBeTruthy();
    expect(orgAId).not.toBe(orgBId);
  });

  test("admin A không thấy task/user của công ty B; mã task riêng theo org; chặn IDOR", async () => {
    const a = await loginCtx(emailA, PASS);
    const b = await loginCtx(emailB, PASS);

    // B tạo task đầu tiên của org B → mã phải là TC-001 (counter theo org)
    const bt = await b.post("/tasks", {
      data: { title: "Task riêng của B", assigneeIds: [] },
    });
    expect(bt.ok()).toBeTruthy();
    const bTask = await bt.json();
    expect(bTask.code).toBe("TC-001");

    // A (org khác, chưa tạo task) không thấy task của B
    const aTasks = await (await a.get("/tasks")).json();
    expect(aTasks.length).toBe(0);
    expect(aTasks.find((t: any) => t.id === bTask.id)).toBeUndefined();

    // A chỉ thấy đúng 1 user (chính admin A), không thấy admin B
    const aUsers = await (await a.get("/users")).json();
    expect(aUsers.length).toBe(1);
    expect(aUsers.some((u: any) => u.email === emailB)).toBeFalsy();

    // IDOR: A GET task của B bằng id → 404
    const idor = await a.get(`/tasks/${bTask.id}`);
    expect(idor.status()).toBe(404);

    await a.dispose();
    await b.dispose();
  });

  test("chat: admin A không thêm được user công ty khác bằng email", async () => {
    const a = await loginCtx(emailA, PASS);
    const ws = await a.post("/chat/workspaces", { data: { name: "WS của A" } });
    const wsId = (await ws.json()).id;
    const add = await a.post(`/chat/workspaces/${wsId}/members`, {
      data: { email: emailB },
    });
    expect(add.status()).toBe(404);
    await a.dispose();
  });

  test("chat: super-admin thấy mọi luồng nhưng không trở thành thành viên", async () => {
    const a = await loginCtx(emailA, PASS);
    const b = await loginCtx(emailB, PASS);
    const workspaceA = await (
      await a.post("/chat/workspaces", { data: { name: "Chat Org A" } })
    ).json();
    const workspaceB = await (
      await b.post("/chat/workspaces", { data: { name: "Chat Org B" } })
    ).json();
    const threadA = await (
      await a.post(`/chat/workspaces/${workspaceA.id}/threads`, {
        data: { title: "Luồng riêng Org A", memberIds: [] },
      })
    ).json();
    const threadB = await (
      await b.post(`/chat/workspaces/${workspaceB.id}/threads`, {
        data: { title: "Luồng riêng Org B", memberIds: [] },
      })
    ).json();

    const [threadsA, superThreads, superWorkspaces] = await Promise.all([
      a.get("/chat/threads").then((res) => res.json()),
      sa.get("/chat/threads").then((res) => res.json()),
      sa.get("/chat/workspaces").then((res) => res.json()),
    ]);

    expect(
      threadsA.some((thread: any) => thread.id === threadA.id),
    ).toBeTruthy();
    expect(
      threadsA.some((thread: any) => thread.id === threadB.id),
    ).toBeFalsy();
    expect(
      superThreads.some((thread: any) => thread.id === threadA.id),
    ).toBeTruthy();
    expect(
      superThreads.some((thread: any) => thread.id === threadB.id),
    ).toBeTruthy();
    expect(
      superThreads
        .flatMap((thread: any) => thread.members)
        .some((member: any) => member.user?.fullName === "Super Admin"),
    ).toBeFalsy();
    expect(
      superWorkspaces.some((workspace: any) => workspace.id === workspaceA.id),
    ).toBeTruthy();
    expect(
      superWorkspaces.some((workspace: any) => workspace.id === workspaceB.id),
    ).toBeTruthy();

    await a.dispose();
    await b.dispose();
  });

  test("công ty bị vô hiệu hoá thì admin không đăng nhập được", async () => {
    await sa.patch(`/organizations/${orgBId}`, { data: { isActive: false } });
    const ctx = await pwRequest.newContext({ baseURL: API });
    const res = await ctx.post("/auth/login", {
      data: { email: emailB, password: PASS },
    });
    expect(res.status()).toBe(401);
    await ctx.dispose();
    await sa.patch(`/organizations/${orgBId}`, { data: { isActive: true } }); // cleanup
  });

  test("người dùng công ty cũ (qa1) vẫn thấy dữ liệu công ty mình", async () => {
    const qa1 = await loginCtx(QA1.email, QA1.password);
    const tasks = await (await qa1.get("/tasks")).json();
    expect(Array.isArray(tasks)).toBeTruthy();
    expect(tasks.length).toBeGreaterThan(0);
    await qa1.dispose();
  });
});
