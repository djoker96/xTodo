import { test, expect } from "@playwright/test";
import { qaAccount } from "./qa-env";

const QA_ADMIN = qaAccount("ADMIN");

test.describe("Phase 3 Features", () => {
  // Use the QA account created by seed_qa.js
  const email = QA_ADMIN.email;
  const password = QA_ADMIN.password;

  test.beforeEach(async ({ page }) => {
    // 1. Login
    await page.goto("http://localhost:6001/login");
    await page.fill('input[type="email"]', email);
    await page.fill('input[type="password"]', password);
    await page.click('button:has-text("Đăng nhập")');
    await page.waitForURL("http://localhost:6001/");
  });

  test("Epic 16: Kanban Bảng Kanban View exists", async ({ page }) => {
    const me = await (
      await page.request.get("http://localhost:6002/auth/me")
    ).json();
    const existingTasks = await (
      await page.request.get("http://localhost:6002/tasks")
    ).json();
    await Promise.all(
      existingTasks
        .filter((task: any) => task.title.startsWith("Tooltip avatar "))
        .map((task: any) =>
          page.request.delete(`http://localhost:6002/tasks/${task.id}/hard`),
        ),
    );
    const taskTitle = `Tooltip avatar ${Date.now()}`;
    const createTask = await page.request.post("http://localhost:6002/tasks", {
      data: { title: taskTitle, assigneeIds: [me.id] },
    });
    expect(createTask.ok()).toBeTruthy();
    const task = await createTask.json();

    try {
      await page.goto("http://localhost:6001/tasks");
      const row = page.locator("tr", { hasText: taskTitle });
      await row
        .locator('[data-slot="tooltip-trigger"]')
        .hover({ force: true, timeout: 5_000 });
      await expect(
        page.locator('[data-slot="tooltip-content"]', { hasText: me.fullName }),
      ).toBeVisible();

      // Switch to Bảng Kanban tab
      await page.click('button:has-text("Bảng Kanban")', { timeout: 5_000 });
      // Check if Kanban columns exist
      await expect(
        page.locator("h3", { hasText: /^Mở$/i }).first(),
      ).toBeVisible();
      await expect(
        page.locator("h3", { hasText: /Hoàn thành/i }).first(),
      ).toBeVisible();
      const card = page.locator('[data-slot="card"]', { hasText: taskTitle });
      await card
        .locator('[data-slot="tooltip-trigger"]')
        .hover({ force: true, timeout: 5_000 });
      await expect(
        page.locator('[data-slot="tooltip-content"]', { hasText: me.fullName }),
      ).toBeVisible();
    } finally {
      await page.request.delete(`http://localhost:6002/tasks/${task.id}/hard`);
    }
  });

  test("Epic 17: User Profile & Notification Settings", async ({ page }) => {
    await page.goto("http://localhost:6001/settings/profile");
    await expect(page.locator('h1:has-text("Cài đặt Hồ sơ")')).toBeVisible();

    // Check Full Name input
    const nameInput = page.locator("input#fullName");
    await expect(nameInput).toBeVisible();

    // Check Email Notification switch
    const toggle = page.locator('[data-slot="switch"]').first();
    await expect(toggle).toBeVisible();

    await page.getByRole("button", { name: "Đổi mật khẩu" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Thiếu thông tin")).toBeVisible();
    await expect(
      dialog.getByText(
        "Vui lòng nhập mật khẩu hiện tại, mật khẩu mới và xác nhận mật khẩu.",
      ),
    ).toBeVisible();
    await dialog.getByRole("button", { name: "Kiểm tra lại" }).click();
    await expect(dialog).toBeHidden();
  });

  test("Epic 18: Quản lý tập tin toàn cầu", async ({ page }) => {
    await page.goto("http://localhost:6001/files");
    await expect(page.locator('h1:has-text("Quản Lý Tài Liệu")')).toBeVisible();

    // It should either show files or "Chưa có tệp nào được tải lên."
    await page.waitForLoadState("networkidle");
    const noFiles = page.locator('text="Chưa có tệp nào được tải lên."');
    const filesGrid = page.locator(".grid");

    // One of these should be true
    if ((await noFiles.count()) > 0) {
      await expect(noFiles).toBeVisible();
    } else {
      await expect(filesGrid).toBeVisible();
    }
  });
});
