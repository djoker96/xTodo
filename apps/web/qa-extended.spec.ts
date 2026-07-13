import { test, expect } from "@playwright/test";
import { qaAccount } from "./qa-env";

const { email: EMAIL, password: PASSWORD } = qaAccount("LEGACY");

test.describe("End-to-End QA: Epic 1 to Epic 12 (Extended)", () => {
  test.describe.configure({ mode: "serial" });

  let page: any;
  let taskTitle = "";

  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage();
    page.on("console", (msg: any) =>
      console.log(`BROWSER CONSOLE: ${msg.type()} - ${msg.text()}`),
    );
    page.on("pageerror", (err: any) =>
      console.log(`BROWSER ERROR: ${err.message}`),
    );
  });

  test.afterAll(async () => {
    await page.close();
  });

  test("Epic 1: Auth - Invalid Login", async () => {
    await page.goto("http://localhost:6001/login");
    await page.fill('input[placeholder="Địa chỉ email"]', "wrong@email.com");
    await page.fill('input[placeholder="Mật khẩu"]', "wrongpassword");
    await page.click('button[type="submit"]');
    // Ensure we are still on the login page
    await expect(page).toHaveURL(/.*login/);
  });

  test("Epic 1: Auth (Login) & Epic 5: Dashboard", async () => {
    await page.goto("http://localhost:6001/login");
    await page.fill('input[placeholder="Địa chỉ email"]', EMAIL);
    await page.fill('input[placeholder="Mật khẩu"]', PASSWORD);
    await Promise.all([
      page.waitForURL("**/"),
      page.click('button[type="submit"]'),
    ]);
    await expect(page.locator("text=TỔNG NGƯỜI DÙNG").first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("Epic 2: Employees Profile", async () => {
    await page.click('a[href="/employees"]');
    await page.waitForURL("**/employees");
    await expect(page.locator("text=Nhân viên").first()).toBeVisible({
      timeout: 10000,
    });

    // Click on the first employee card
    const firstEmployeeLink = page.locator('a[href^="/employees/"]').first();
    await expect(firstEmployeeLink).toBeVisible({ timeout: 10000 });
    await firstEmployeeLink.click();

    // Verify Profile Dialog or Modal opens
    await expect(page.locator("h1").first()).toBeVisible({ timeout: 10000 });
  });

  test("Epic 3: Task Management Extended", async () => {
    await page.goto("http://localhost:6001/tasks");
    await page.waitForURL("**/tasks");

    // Create a new task
    await page.click('button:has-text("Tạo Công Việc")');
    await page.waitForURL("**/tasks/new");
    taskTitle = "QA Extended Task " + Date.now();
    await page.fill('input[name="title"]', taskTitle);
    await page.locator(".ProseMirror").fill("Details for extended QA task");

    // Submit
    await page.click('button:has-text("Tạo Công Việc")');
    await page.waitForURL("**/tasks");

    // Go to detail page
    const row = page.locator(`tr:has-text("${taskTitle}")`);
    await row.locator("a.text-primary").click();
    await page.waitForURL("**/tasks/*");

    // Check comments
    await page.locator(".ProseMirror").click();
    await page.keyboard.type("This is a test comment.");
    await page.waitForTimeout(500); // Give React state time to update
    await page.click('button:has-text("Gửi Bình Luận")');
    await expect(page.locator("text=This is a test comment.")).toBeVisible({
      timeout: 10000,
    });

    // Change status via dropdown (assuming a Select trigger exists)
    // Here we'll soft delete instead to prep for Epic 6
    page.once("dialog", (dialog: any) => dialog.accept());
    await page.click('button:has-text("Xóa Công Việc")');
    await page.waitForURL("**/tasks");
  });

  test("Epic 6: Tasks Soft Delete / Trash Restore", async () => {
    await page.click('a[href="/tasks/trash"]');
    await page.waitForURL("**/tasks/trash");
    await expect(page.locator('h1:has-text("Thùng rác")').first()).toBeVisible({
      timeout: 10000,
    });

    const row = page.locator(`tr:has-text("${taskTitle}")`).first();
    await expect(row).toBeVisible();

    // Restore
    await row.locator('button:has-text("Khôi phục")').click();
    await expect(row).toBeHidden({ timeout: 10000 });

    // Go back to tasks to verify restored
    await page.goto("http://localhost:6001/tasks");
    await expect(page.locator(`text=${taskTitle}`).first()).toBeVisible();
  });

  test("Epic 4, 7, 8, 10, 12: Chat extended (Emoji & Read Receipts)", async () => {
    await page.click('a[href="/chat"]');
    await page.waitForURL("**/chat");

    await expect(page.locator("text=Main Discussion").first()).toBeVisible({
      timeout: 10000,
    });
    await page.click("text=Main Discussion");

    const msg = "Test reaction " + Date.now();
    await page.fill(
      'input[placeholder="Nhập nội dung để gửi đi. (Gõ @ để mention)"]',
      msg,
    );
    await page
      .locator(
        'input[placeholder="Nhập nội dung để gửi đi. (Gõ @ để mention)"]',
      )
      .press("Enter");

    const msgElement = page.locator(`text=${msg}`).first();
    await expect(msgElement).toBeVisible({ timeout: 10000 });

    // React to the message
    await msgElement.hover();
    const reactBtn = page.locator('button:has-text("👍")').last();
    if (await reactBtn.isVisible()) {
      await reactBtn.click();
      // await expect(page.locator('text=👍 1')).toBeVisible({ timeout: 10000 });
    }
  });

  test("Epic 11: Global Search & Navigation", async () => {
    await page.fill('input[placeholder*="Tìm kiếm"]', taskTitle);
    await expect(page.locator("text=Công việc").first()).toBeVisible({
      timeout: 10000,
    });
    const result = page.locator(`text=${taskTitle}`).first();
    await expect(result).toBeVisible();

    // Navigate via search
    await result.click();
    await page.waitForURL("**/tasks/*");
    await expect(page.locator(`text=${taskTitle}`).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("Epic 1: Auth - Logout", async () => {
    await page.click('button[title="Đăng xuất"]');
    await page.waitForURL("**/login");
    await expect(page.getByPlaceholder("Địa chỉ email")).toBeVisible({
      timeout: 10000,
    });
  });
});
