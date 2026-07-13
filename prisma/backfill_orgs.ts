import { PrismaClient } from "@prisma/client";
import * as bcrypt from "bcrypt";

// Backfill multi-tenancy: gán mọi dữ liệu cũ (organizationId = null) vào 1 org
// mặc định, rồi tạo tài khoản super-admin nền tảng (organizationId = null).
// Idempotent: chạy lại nhiều lần an toàn (chỉ đụng row còn null, super-admin
// bị loại khỏi sweep bằng isSuperAdmin=false).

const prisma = new PrismaClient();

const DEFAULT_ORG_NAME = process.env.DEFAULT_ORG_NAME || "9Chum";
const SUPERADMIN_EMAIL = process.env.SUPERADMIN_EMAIL?.trim().toLowerCase();
const SUPERADMIN_PASSWORD = process.env.SUPERADMIN_PASSWORD;

async function main() {
  if (!SUPERADMIN_EMAIL || !SUPERADMIN_PASSWORD) {
    throw new Error("SUPERADMIN_EMAIL and SUPERADMIN_PASSWORD are required");
  }
  if (
    Buffer.byteLength(SUPERADMIN_PASSWORD, "utf8") < 12 ||
    Buffer.byteLength(SUPERADMIN_PASSWORD, "utf8") > 72 ||
    !/[a-z]/.test(SUPERADMIN_PASSWORD) ||
    !/[A-Z]/.test(SUPERADMIN_PASSWORD) ||
    !/\d/.test(SUPERADMIN_PASSWORD) ||
    !/[^A-Za-z0-9]/.test(SUPERADMIN_PASSWORD)
  ) {
    throw new Error("SUPERADMIN_PASSWORD must be a strong 12–72 byte password");
  }
  // 1. Org mặc định (không có unique trên name → findFirst + create)
  let org = await prisma.organization.findFirst({
    where: { name: DEFAULT_ORG_NAME },
  });
  if (!org) {
    org = await prisma.organization.create({
      data: { name: DEFAULT_ORG_NAME },
    });
    console.log("Tạo org mặc định:", org.name, org.id);
  } else {
    console.log("Dùng org mặc định sẵn có:", org.name, org.id);
  }

  // 2. Gán user cũ vào org (loại super-admin)
  const u = await prisma.user.updateMany({
    where: { organizationId: null, isSuperAdmin: false },
    data: { organizationId: org.id },
  });

  // 3. Gán các gốc tenant còn null vào org mặc định
  const [t, w, a, s] = await Promise.all([
    prisma.task.updateMany({
      where: { organizationId: null },
      data: { organizationId: org.id },
    }),
    prisma.chatWorkspace.updateMany({
      where: { organizationId: null },
      data: { organizationId: org.id },
    }),
    prisma.auditLog.updateMany({
      where: { organizationId: null },
      data: { organizationId: org.id },
    }),
    // Chỉ TASK_COUNTER là per-org (giữ dãy mã task hiện tại). ALLOWED_DOMAIN giữ global (null).
    prisma.setting.updateMany({
      where: { organizationId: null, key: "TASK_COUNTER" },
      data: { organizationId: org.id },
    }),
  ]);
  console.log(
    `Backfill → users:${u.count} tasks:${t.count} workspaces:${w.count} auditLogs:${a.count} settings:${s.count}`,
  );

  // 4. Super-admin nền tảng (organizationId = null)
  const passwordHash = await bcrypt.hash(SUPERADMIN_PASSWORD, 10);
  const superAdmin = await prisma.user.upsert({
    where: { email: SUPERADMIN_EMAIL },
    update: { isSuperAdmin: true, organizationId: null, status: "ACTIVE" },
    create: {
      email: SUPERADMIN_EMAIL,
      passwordHash,
      fullName: "Super Admin",
      role: "ADMIN",
      isSuperAdmin: true,
      organizationId: null,
      mustChangePassword: true,
    },
  });
  console.log("Super-admin ready:", superAdmin.email);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
