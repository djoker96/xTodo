import { PrismaClient } from "@prisma/client";

// Xoá các công ty TEST (do qa-tenancy.spec.ts / kiểm thử tay tạo ra) và toàn bộ dữ
// liệu phụ thuộc, theo thứ tự an toàn FK. CHỈ đụng org khớp mẫu tên test; KHÔNG
// bao giờ xoá org thật. Chạy: npx tsx prisma/cleanup_test_orgs.ts
const prisma = new PrismaClient();

const TEST_NAME = /^(OrgA |OrgB |CtyB Test)/; // mẫu tên do test tạo
const NEVER_DELETE = new Set(["9Chum"]);

async function main() {
  const all = await prisma.organization.findMany({
    select: { id: true, name: true },
  });
  const testOrgs = all.filter(
    (o) => TEST_NAME.test(o.name) && !NEVER_DELETE.has(o.name),
  );
  const orgIds = testOrgs.map((o) => o.id);
  if (orgIds.length === 0) {
    console.log("Không có org test nào để xoá.");
    return;
  }
  console.log("Sẽ xoá org test:", testOrgs.map((o) => o.name).join(", "));

  const users = await prisma.user.findMany({
    where: { organizationId: { in: orgIds } },
    select: { id: true },
  });
  const userIds = users.map((u) => u.id);
  const wsIds = (
    await prisma.chatWorkspace.findMany({
      where: { organizationId: { in: orgIds } },
      select: { id: true },
    })
  ).map((w) => w.id);
  const threadIds = (
    await prisma.chatThread.findMany({
      where: { workspaceId: { in: wsIds } },
      select: { id: true },
    })
  ).map((t) => t.id);
  const msgIds = (
    await prisma.chatMessage.findMany({
      where: { threadId: { in: threadIds } },
      select: { id: true },
    })
  ).map((m) => m.id);
  const taskIds = (
    await prisma.task.findMany({
      where: { organizationId: { in: orgIds } },
      select: { id: true },
    })
  ).map((t) => t.id);

  // Gỡ self-relation của ChatMessage trước khi xoá (parent/quoted là Restrict)
  await prisma.chatMessage.updateMany({
    where: { id: { in: msgIds } },
    data: { parentId: null, quotedMessageId: null },
  });

  await prisma.reminder.deleteMany({
    where: {
      OR: [
        { messageId: { in: msgIds } },
        { taskId: { in: taskIds } },
        { userId: { in: userIds } },
      ],
    },
  });
  await prisma.mention.deleteMany({ where: { messageId: { in: msgIds } } });
  await prisma.chatAttachment.deleteMany({
    where: { messageId: { in: msgIds } },
  });
  await prisma.taskThreadLink.deleteMany({
    where: {
      OR: [{ threadId: { in: threadIds } }, { taskId: { in: taskIds } }],
    },
  });
  await prisma.chatMessage.deleteMany({
    where: { threadId: { in: threadIds } },
  });
  await prisma.chatThreadMember.deleteMany({
    where: {
      OR: [{ threadId: { in: threadIds } }, { userId: { in: userIds } }],
    },
  });
  await prisma.chatThread.deleteMany({ where: { workspaceId: { in: wsIds } } });
  await prisma.chatWorkspaceMember.deleteMany({
    where: {
      OR: [{ workspaceId: { in: wsIds } }, { userId: { in: userIds } }],
    },
  });
  await prisma.chatWorkspace.deleteMany({ where: { id: { in: wsIds } } });

  await prisma.taskAssignee.deleteMany({
    where: { OR: [{ taskId: { in: taskIds } }, { userId: { in: userIds } }] },
  });
  await prisma.taskComment.deleteMany({
    where: { OR: [{ taskId: { in: taskIds } }, { userId: { in: userIds } }] },
  });
  await prisma.taskActivityLog.deleteMany({
    where: { OR: [{ taskId: { in: taskIds } }, { userId: { in: userIds } }] },
  });
  await prisma.task.deleteMany({ where: { organizationId: { in: orgIds } } });

  await prisma.notification.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.attachment.deleteMany({
    where: { uploaderId: { in: userIds } },
  });
  await prisma.auditLog.deleteMany({
    where: {
      OR: [{ organizationId: { in: orgIds } }, { userId: { in: userIds } }],
    },
  });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.setting.deleteMany({
    where: { organizationId: { in: orgIds } },
  });
  const res = await prisma.organization.deleteMany({
    where: { id: { in: orgIds } },
  });
  console.log(
    `Đã xoá ${res.count} org test + dữ liệu phụ thuộc (users=${userIds.length}, tasks=${taskIds.length}, ws=${wsIds.length}).`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
