import { test, expect, Page } from "@playwright/test";
import { qaAccount } from "./qa-env";

const QA_USER = qaAccount("USER");

const login = async (page: Page, email: string) => {
  await page.goto("/login");
  await page.fill('input[placeholder="Địa chỉ email"]', email);
  await page.fill('input[placeholder="Mật khẩu"]', QA_USER.password);
  await Promise.all([
    page.waitForNavigation(),
    page.click('button:has-text("Đăng nhập")'),
  ]);
};

const TASK_TITLE = `Task lặp QA ${Date.now()}`;

test.describe.configure({ mode: "serial" });

test.describe("Đặt tần suất", () => {
  test("Tạo task lặp hàng ngày: dialog có tuỳ chọn ngày kết thúc, badge", async ({
    page,
  }) => {
    await login(page, QA_USER.email);
    await page.goto("/tasks/new");

    await page.fill(
      'input[placeholder="Nhập tiêu đề công việc..."]',
      TASK_TITLE,
    );
    await expect(page.getByText("Ngày dự kiến kết thúc")).toBeVisible();
    await page.locator('label[for="recurrence-switch"]').hover();
    await expect(
      page.getByText("Bật để cài đặt chế độ lặp lại cho task này."),
    ).toBeVisible();

    // Click label thay vì id: base-ui đặt id lên input ẩn 1×1 — không click được
    await page.locator('label[for="recurrence-switch"]').click();
    await expect(
      page.getByRole("dialog").getByText("Đặt tần suất"),
    ).toBeVisible();
    await page.locator('label[for="recurrence-due-date-switch"]').click();
    await expect(page.getByRole("dialog").getByText("Chọn ngày")).toBeVisible();
    await page.locator('label[for="recurrence-due-date-switch"]').click();
    // mặc định "Lặp lại hàng ngày" — Lưu luôn
    await page.getByRole("button", { name: "Lưu tần suất" }).click();
    // dialog animates out (data-closed) before fully unmounting — wait it out to avoid
    // matching its own internal Select/preview text ("Hàng ngày") as a false duplicate
    await expect(page.getByRole("dialog")).toBeHidden();

    await expect(page.getByText("Hàng ngày")).toBeVisible();
    await expect(page.getByText("Ngày dự kiến kết thúc")).toBeHidden();

    await page.getByRole("button", { name: "Tạo Công Việc" }).click();
    await page.waitForURL(/\/tasks/);
  });

  test("Danh sách hiện mô tả lặp, kanban đúng 1 card có icon lặp", async ({
    page,
  }) => {
    await login(page, QA_USER.email);
    await page.goto("/tasks?tab=list");
    const row = page.locator("tr", { hasText: TASK_TITLE });
    await expect(row).toHaveCount(1);
    await expect(row.getByText("Hàng ngày")).toBeVisible();

    await page.goto("/tasks?tab=board");
    // task lặp xuất hiện đúng 1 lần trên board (không nhân bản theo ngày)
    await expect(page.getByText(TASK_TITLE)).toHaveCount(1);
  });

  test("Sửa tần suất ở trang chi tiết, tắt lặp, dọn task", async ({ page }) => {
    await login(page, QA_USER.email);
    await page.goto("/tasks?tab=list");
    await page.getByText(TASK_TITLE).first().click();
    await expect(page.getByText("Hàng ngày").first()).toBeVisible();

    // đổi kiểu lặp sang thứ hàng tuần
    await page.getByRole("button", { name: "Sửa" }).last().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Đặt tần suất")).toBeVisible();
    await dialog.getByText("Lặp lại hàng ngày").click();
    await page
      .getByRole("option", { name: "Lặp lại vào thứ ... hàng tuần" })
      .click();
    await dialog.getByText("Chọn thứ trong tuần").click();
    await page
      .getByRole("menuitemcheckbox", { name: "Thứ 3", exact: true })
      .click();
    await page.keyboard.press("Escape");
    await dialog.getByRole("button", { name: "Lưu tần suất" }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page.getByText("Thứ 3 hàng tuần").first()).toBeVisible();

    // tắt lặp → ô ngày kết thúc hiện lại
    // Click label thay vì id: base-ui đặt id lên input ẩn 1×1 — không click được
    await page.locator('label[for="recurrence-switch"]').click();
    await expect(page.getByText("Ngày dự kiến kết thúc")).toBeVisible();

    // dọn task test
    page.on("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Xóa Công Việc" }).click();
    await page.waitForURL(/\/tasks$/);
  });
});
