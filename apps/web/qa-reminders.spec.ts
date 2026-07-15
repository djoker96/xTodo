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

const REMINDER_TITLE = `Nhắc hẹn QA ${Date.now()}`;
const TASK_TITLE = `Task nhắc hẹn QA ${Date.now()}`;

test.describe.configure({ mode: "serial" });

test.describe("Nhắc Hẹn", () => {
  test("Sidebar + tạo nhắc hẹn tự tạo qua modal", async ({ page }) => {
    await login(page, QA_USER.email);

    const activeOverview = page.getByRole("link", { name: "Tổng quan" });
    await expect(activeOverview).toHaveCSS(
      "background-color",
      "rgb(229, 229, 229)",
    );
    await expect(activeOverview).toHaveCSS("border-radius", "10px");
    await expect(activeOverview).toHaveCSS("color", "rgb(115, 115, 115)");
    await expect(
      page.locator('[data-slot="avatar-fallback"] img[src="/user.svg"]'),
    ).toBeVisible();

    // Nhóm Công việc luôn mở và menu chính giữ đúng thứ tự.
    const navLabels = (
      await page.locator("div.flex-1.py-6 a").allInnerTexts()
    ).map((label) => label.trim());
    expect(navLabels.slice(0, 10)).toEqual([
      "Tổng quan",
      "Công việc",
      "Danh sách Task",
      "Bảng Kanban",
      "Lịch",
      "Nhắc hẹn",
      "Chat",
      "Nhân viên",
      "Tệp tin",
      "Thùng rác",
    ]);
    const tasksSubmenu = page.getByTestId("tasks-submenu");
    await expect(tasksSubmenu).toBeVisible();
    await expect(
      tasksSubmenu.getByRole("link", { name: "Danh sách Task" }),
    ).toHaveAttribute("href", "/tasks?tab=list");
    await expect(
      tasksSubmenu.getByRole("link", { name: "Danh sách Task" }).locator("svg"),
    ).toHaveCount(1);
    await expect(
      tasksSubmenu.getByRole("link", { name: "Bảng Kanban" }),
    ).toHaveAttribute("href", "/tasks?tab=board");
    await expect(
      tasksSubmenu.getByRole("link", { name: "Lịch" }),
    ).toHaveAttribute("href", "/tasks?tab=calendar");
    await expect(
      page.locator('div.flex-1.py-6 [role="separator"]'),
    ).toHaveCount(3);

    const tasksParent = page.getByRole("link", {
      name: "Công việc",
      exact: true,
    });
    const tasksList = tasksSubmenu.getByRole("link", {
      name: "Danh sách Task",
    });
    await tasksList.click();
    await expect(page).toHaveURL(/\/tasks\?tab=list$/);
    await expect(tasksList).toHaveCSS("background-color", "rgb(229, 229, 229)");
    await expect(tasksParent).not.toHaveCSS(
      "background-color",
      "rgb(229, 229, 229)",
    );

    await page.getByRole("link", { name: "Nhắc hẹn", exact: true }).click();
    await page.waitForURL(/\/reminders/);

    await page.getByRole("button", { name: "Tạo Nhắc Hẹn" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Tạo Nhắc Hẹn")).toBeVisible();

    await dialog
      .locator('input[placeholder="Nhập tiêu đề nhắc hẹn..."]')
      .fill(REMINDER_TITLE);
    await dialog.getByRole("button", { name: "Chọn hôm nay" }).click();
    await dialog.getByRole("button", { name: "Chọn bây giờ" }).click();
    await dialog.getByRole("button", { name: "Lưu nhắc hẹn" }).click();
    await expect(dialog).toBeHidden();

    const row = page.locator("tr", { hasText: REMINDER_TITLE });
    await expect(row).toHaveCount(1);
    await expect(row.getByText("Tự tạo")).toBeVisible();
  });

  test("Filter theo loại nhắc hẹn", async ({ page }) => {
    await login(page, QA_USER.email);
    await page.goto("/reminders");
    await expect(page.locator("tr", { hasText: REMINDER_TITLE })).toHaveCount(
      1,
    );

    // Lọc chỉ "Công việc" → nhắc hẹn tự tạo biến mất
    await page.getByRole("button", { name: /Tất cả loại/ }).click();
    await page.getByRole("menuitemcheckbox", { name: "Công việc" }).click();
    await page.keyboard.press("Escape");
    await expect(page.locator("tr", { hasText: REMINDER_TITLE })).toHaveCount(
      0,
    );
  });

  test("Task detail: switch Đặt nhắc hẹn + icon chuông ở list", async ({
    page,
  }) => {
    await login(page, QA_USER.email);

    // Tạo task mới kèm nhắc hẹn qua switch trên form
    await page.goto("/tasks/new");
    await page.fill(
      'input[placeholder="Nhập tiêu đề công việc..."]',
      TASK_TITLE,
    );
    await page.locator('label[for="reminder-switch"]').hover();
    await expect(page.getByText("Đặt nhắc hẹn cho task này")).toBeVisible();
    // Click label thay vì #reminder-switch: base-ui đặt id lên input ẩn 1×1 — không click được
    await page.locator('label[for="reminder-switch"]').click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Tạo Nhắc Hẹn")).toBeVisible();
    // Tiêu đề prefill từ task
    await expect(
      dialog.locator('input[placeholder="Nhập tiêu đề nhắc hẹn..."]'),
    ).toHaveValue(TASK_TITLE);
    await dialog.getByRole("button", { name: "Lưu nhắc hẹn" }).click();
    await expect(dialog).toBeHidden();
    await page.getByRole("button", { name: "Tạo Công Việc" }).click();
    // /\/tasks/ khớp luôn cả /tasks/new hiện tại → phải chờ đúng URL /tasks (onSuccess router.push
    // chỉ chạy SAU khi cả POST /tasks lẫn POST /reminders xong — điều hướng sớm sẽ hủy POST /reminders)
    await page.waitForURL(/\/tasks$/);

    // List view: icon chuông cạnh tiêu đề
    await page.goto("/tasks?tab=list");
    const row = page.locator("tr", { hasText: TASK_TITLE });
    await expect(row.locator('[aria-label="Có nhắc hẹn"]')).toBeVisible();

    // Trang chi tiết: switch đang bật, tắt đi thì switch về off
    await row.getByText(TASK_TITLE).click();
    await expect(page.locator("#reminder-switch")).toBeChecked();
    await page.locator('label[for="reminder-switch"]').click();
    await expect(page.locator("#reminder-switch")).not.toBeChecked();
  });

  test("Chat: icon Tạo nhắc hẹn sau Trích dẫn", async ({ page }) => {
    await login(page, QA_USER.email);
    await page.goto("/chat");
    // gửi một tin nhắn vào luồng đang mở
    const msgText = `Tin nhắn nhắc hẹn QA ${Date.now()}`;
    const input = page.locator(
      'input[placeholder="Nhập nội dung để gửi đi. (Gõ @ để mention)"]',
    );
    await input.waitFor({ state: "visible" });
    await input.fill(msgText);
    await input.press("Enter");

    const msg = page.locator('[id^="msg-"]', { hasText: msgText }).first();
    await expect(msg).toBeVisible();
    await msg.hover();

    // Icon mới có aria-label="Tạo nhắc hẹn" (Task 9) — base-ui tooltip không render role="tooltip"
    await msg.locator('[aria-label="Tạo nhắc hẹn"]').click();

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Tạo Nhắc Hẹn")).toBeVisible();
    // Tiêu đề prefill "Tin nhắn từ <tên người gửi>"
    await expect(
      dialog.locator('input[placeholder="Nhập tiêu đề nhắc hẹn..."]'),
    ).toHaveValue(/^Tin nhắn từ/);
    await dialog.getByRole("button", { name: "Lưu nhắc hẹn" }).click();
    await expect(dialog).toBeHidden();

    await page.goto("/reminders");
    const row = page.locator("tr", { hasText: "Tin nhắn từ" }).first();
    await expect(row).toBeVisible();
    // exact: true — không thì khớp cả tiêu đề "Tin nhắn từ ..." lẫn trích đoạn → strict mode violation
    await expect(row.getByText("Tin nhắn", { exact: true })).toBeVisible();
  });

  test("Thông báo nhắc hẹn xuất hiện trên chuông header (cron ~1 phút)", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await login(page, QA_USER.email);
    await page.goto("/reminders");

    const title = `Nhắc ngay QA ${Date.now()}`;
    await page.getByRole("button", { name: "Tạo Nhắc Hẹn" }).click();
    const dialog = page.getByRole("dialog");
    await dialog
      .locator('input[placeholder="Nhập tiêu đề nhắc hẹn..."]')
      .fill(title);
    await dialog.getByRole("button", { name: "Chọn hôm nay" }).click();
    await dialog.getByRole("button", { name: "Chọn bây giờ" }).click();
    await dialog.getByRole("button", { name: "Lưu nhắc hẹn" }).click();
    await expect(dialog).toBeHidden();

    // Chờ cron bắn (tối đa ~70s) — poll API bằng cookie của context (click chuông lặp lại sẽ toggle đóng/mở)
    await expect(async () => {
      const res = await page.request.get("http://localhost:6002/notifications");
      const list = await res.json();
      expect(
        Array.isArray(list) &&
          list.some((n: any) => n.title === `🔔 Nhắc hẹn: ${title}`),
      ).toBe(true);
    }).toPass({ timeout: 120_000, intervals: [5_000] });

    // Thông báo đến realtime qua socket khi trang vẫn mở — mở chuông 1 lần và thấy trong dropdown.
    // Nếu socket lỡ sự kiện: điều hướng lại (fetchNotifications nạp từ API) rồi thử lần nữa.
    const bellButton = page
      .locator('header [data-slot="dropdown-menu-trigger"]')
      .last();
    await bellButton.click();
    try {
      await expect(page.getByText(`🔔 Nhắc hẹn: ${title}`).first()).toBeVisible(
        { timeout: 5_000 },
      );
    } catch {
      await page.goto("/reminders");
      await bellButton.click();
      await expect(page.getByText(`🔔 Nhắc hẹn: ${title}`).first()).toBeVisible(
        { timeout: 10_000 },
      );
    }
  });
});
