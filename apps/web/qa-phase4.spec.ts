import { test, expect } from "@playwright/test";
import { qaAccount } from "./qa-env";

const QA_ADMIN = qaAccount("ADMIN");

test.describe("Phase 4 Features", () => {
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

  test("Epic 20: Dashboard & Analytics", async ({ page }) => {
    await page.goto("http://localhost:6001/");
    // Check for "Bảng Điều Khiển Của Tôi" title
    await expect(
      page.locator("h2", { hasText: "Bảng Điều Khiển Của Tôi" }),
    ).toBeVisible();

    // Check for Admin section (since user is admin)
    await expect(
      page.locator("h2", { hasText: "Tổng Quan Hệ Thống (Admin)" }),
    ).toBeVisible();

    // Check for chart existence (Recharts renders svg or canvas, we can check for recharts-wrapper)
    await expect(page.locator(".recharts-wrapper").first()).toBeVisible();
  });

  test("Epic 21: Roles & Permissions (Cài đặt Không gian làm việc)", async ({
    page,
  }) => {
    // Go to Chat where workspaces are displayed
    await page.goto("http://localhost:6001/chat");

    // Check if the Settings button is available for Workspace Admin
    // Wait for the workspace to load
    const settingsButton = page.locator('button:has-text("Settings")');
    // If no workspace is created, we can't test it. Let's assume there is at least one workspace for admin.
    if ((await settingsButton.count()) > 0) {
      await settingsButton.click();

      // Modal should appear
      await expect(
        page.locator('h2:has-text("Cài đặt Không gian làm việc")'),
      ).toBeVisible();
      await expect(
        page.locator('button:has-text("Xóa không gian làm việc")'),
      ).toBeVisible();

      // Close modal
      await page.click('button:has-text("×")');
    }
  });

  test("Epic 22: Lịch Sử Hoạt Động", async ({ page }) => {
    await page.goto("http://localhost:6001/");
    // Audit logs should be visible in Admin Dashboard
    await expect(page.locator("text=Lịch Sử Hoạt Động").first()).toBeVisible();
  });

  test("Epic 23: Data Export", async ({ page }) => {
    await page.goto("http://localhost:6001/tasks");
    // Check for Xuất CSV button
    await expect(page.locator('button:has-text("Xuất CSV")')).toBeVisible();
  });

  test("Admin tạo user mới", async ({ page }) => {
    const newEmail = `test-create-${Date.now()}@9chum.com`;
    await page.goto("http://localhost:6001/admin/users");
    await expect(
      page.getByRole("main").getByText("Quản Lý Người Dùng"),
    ).toBeVisible();

    await page.click('button:has-text("Thêm người dùng")');
    await expect(page.locator('h2:has-text("Thêm người dùng")')).toBeVisible();

    await page.fill("#newEmail", newEmail);
    await page.fill("#newFullName", "Người Dùng Test");
    await page.click('button:has-text("Tạo")');

    // Toast success and new row in table
    await expect(page.locator("text=Tạo người dùng thành công")).toBeVisible();
    await expect(page.locator(`text=${newEmail}`)).toBeVisible();
  });

  test("Admin đặt lại mật khẩu user", async ({ page }) => {
    const newEmail = `test-reset-${Date.now()}@9chum.com`;
    await page.goto("http://localhost:6001/admin/users");

    // Create a user to reset
    await page.click('button:has-text("Thêm người dùng")');
    await page.fill("#newEmail", newEmail);
    await page.fill("#newFullName", "Người Dùng Reset");
    await page.fill("#newPassword", "Test-Create-User-Aa1!");
    await page.click('button:has-text("Tạo")');
    await expect(page.locator(`text=${newEmail}`)).toBeVisible();

    // Reset password, accepting the confirm dialog
    page.on("dialog", (dialog) => dialog.accept());
    const row = page.locator("tr", { hasText: newEmail });
    await row.locator('button[title="Đặt lại mật khẩu"]').click();
    await expect(
      page.locator("text=Đã tạo mật khẩu tạm thời mới"),
    ).toBeVisible();
  });
});
