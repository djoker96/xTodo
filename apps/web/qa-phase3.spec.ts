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

  test("Kanban lọc task theo ngày, trạng thái và ghi nhớ lựa chọn", async ({
    page,
  }) => {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const prefix = `Kanban filter ${Date.now()}`;
    const payloads = [
      { title: `${prefix} today`, dueDate: today.toISOString() },
      {
        title: `${prefix} complete`,
        dueDate: today.toISOString(),
        status: "COMPLETE",
      },
      { title: `${prefix} tomorrow`, dueDate: tomorrow.toISOString() },
      { title: `${prefix} overdue`, dueDate: yesterday.toISOString() },
      {
        title: `${prefix} completed overdue`,
        dueDate: yesterday.toISOString(),
        status: "COMPLETE",
      },
    ];
    const tasks = await Promise.all(
      payloads.map(async (data) => {
        const response = await page.request.post(
          "http://localhost:6002/tasks",
          {
            data,
          },
        );
        expect(response.ok()).toBeTruthy();
        return response.json();
      }),
    );

    try {
      await page.goto("http://localhost:6001/tasks?tab=board");
      await page.evaluate(() => {
        localStorage.removeItem("tasks-board-today-only");
        localStorage.removeItem("tasks-board-incomplete-only");
        localStorage.removeItem("tasks-board-due-through-today");
      });
      await page.reload();

      const todayOnly = page.getByRole("switch", {
        name: "Chỉ hiện task hôm nay",
      });
      const incompleteOnly = page.getByRole("switch", {
        name: "Chỉ hiện task chưa hoàn thành",
      });
      const dueThroughToday = page.getByRole("switch", {
        name: "Hôm nay + task chưa xong trước đó",
      });

      await expect(page.getByText(payloads[2].title)).toBeVisible();
      await todayOnly.click();
      await expect(page.getByText(payloads[0].title)).toBeVisible();
      await expect(page.getByText(payloads[1].title)).toBeVisible();
      await expect(page.getByText(payloads[2].title)).toBeHidden();

      await incompleteOnly.click();
      await expect(page.getByText(payloads[0].title)).toBeVisible();
      await expect(page.getByText(payloads[1].title)).toBeHidden();

      await page.reload();
      await expect(todayOnly).toBeChecked();
      await expect(incompleteOnly).toBeChecked();
      await expect(page.getByText(payloads[0].title)).toBeVisible();
      await expect(page.getByText(payloads[1].title)).toBeHidden();
      await expect(page.getByText(payloads[2].title)).toBeHidden();

      await incompleteOnly.click();
      await dueThroughToday.click();
      await expect(todayOnly).not.toBeChecked();
      await expect(dueThroughToday).toBeChecked();
      await expect(page.getByText(payloads[0].title)).toBeVisible();
      await expect(page.getByText(payloads[1].title)).toBeVisible();
      await expect(page.getByText(payloads[2].title)).toBeHidden();
      await expect(page.getByText(payloads[3].title)).toBeVisible();
      await expect(page.getByText(payloads[4].title)).toBeHidden();

      await page.reload();
      await expect(todayOnly).not.toBeChecked();
      await expect(dueThroughToday).toBeChecked();
      await expect(page.getByText(payloads[3].title)).toBeVisible();
      await expect(page.getByText(payloads[4].title)).toBeHidden();
    } finally {
      await Promise.all(
        tasks.map((task) =>
          page.request.delete(`http://localhost:6002/tasks/${task.id}/hard`),
        ),
      );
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
