import { test, expect, Page } from "@playwright/test";
import { qaAccount } from "./qa-env";

const USER1 = {
  ...qaAccount("USER"),
  name: process.env.E2E_USER_NAME ?? "QA User 1",
};
const USER2 = {
  ...qaAccount("USER2"),
  name: process.env.E2E_USER2_NAME ?? "QA User 2",
};

// 1x1 red PNG
const PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

async function login(page: Page, email: string, password: string) {
  await page.goto("http://localhost:6001/login");
  await page.fill('input[placeholder="Địa chỉ email"]', email);
  await page.fill('input[placeholder="Mật khẩu"]', password);
  await page.click('button[type="submit"]');
  await expect(page).toHaveURL("http://localhost:6001/");
}

test.describe("Chat fixes: thread visibility, pin bar, staged attachment", () => {
  test.describe.configure({ mode: "serial" });
  test.setTimeout(120000);

  let pageA: Page;
  let pageB: Page;

  test.beforeAll(async ({ browser }, testInfo) => {
    testInfo.setTimeout(120000);
    const ctxA = await browser.newContext();
    const ctxB = await browser.newContext();
    pageA = await ctxA.newPage();
    pageB = await ctxB.newPage();
    await login(pageA, USER1.email, USER1.password);
    await login(pageB, USER2.email, USER2.password);
    await pageA.goto("http://localhost:6001/chat");
    await pageB.goto("http://localhost:6001/chat");
    await pageA.waitForTimeout(2000); // let sockets connect + identify
  });

  test.afterAll(async () => {
    await pageA.context().close();
    await pageB.context().close();
  });

  const threadTitle = `Fix Test ${Date.now()}`;

  test("Bug 1: user B sees thread created by A (realtime, no reload)", async () => {
    // A creates a thread and adds B
    const createThreadButton = pageA.locator('button[title="Tạo luồng mới"]');
    await expect(createThreadButton).toHaveCSS(
      "background-color",
      "rgb(229, 229, 229)",
    );
    await expect(createThreadButton).toHaveCSS("border-radius", "10px");
    await expect(createThreadButton).toHaveCSS("color", "rgb(115, 115, 115)");
    await createThreadButton.click();
    await pageA.fill('input[placeholder="Nhập tên luồng..."]', threadTitle);
    await pageA.locator("label", { hasText: USER2.name }).first().click();
    await pageA.click('button:has-text("Tạo luồng")');
    await expect(pageA.locator(`text=${threadTitle}`).first()).toBeVisible({
      timeout: 10000,
    });
    const activeThread = pageA.locator("div.w-full.cursor-pointer.group", {
      hasText: threadTitle,
    });
    await expect(activeThread).toHaveCSS(
      "background-color",
      "rgb(229, 229, 229)",
    );
    await expect(activeThread).toHaveCSS("border-radius", "10px");
    await expect(activeThread).toHaveCSS("color", "rgb(115, 115, 115)");
    await activeThread.hover();
    await activeThread.getByRole("button", { name: "Ghim luồng này" }).hover();
    await expect(pageA.getByText("Ghim luồng này")).toBeVisible();
    await activeThread.getByRole("button", { name: "Xoá luồng này" }).hover();
    await expect(pageA.getByText("Xoá luồng này")).toBeVisible();

    // B sees the thread appear WITHOUT reloading
    await expect(pageB.locator(`text=${threadTitle}`).first()).toBeVisible({
      timeout: 15000,
    });
  });

  test("Bug 1b: A and B exchange messages in realtime", async () => {
    await pageB.locator(`text=${threadTitle}`).first().click();
    const msgText = `Xin chao B ${Date.now()}`;
    await pageA.fill(
      'input[placeholder="Nhập nội dung để gửi đi. (Gõ @ để mention)"]',
      msgText,
    );
    await pageA.click('button:has-text("Gửi")');
    await expect(pageA.locator(`text=${msgText}`).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(pageB.locator(`text=${msgText}`).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("Chat composer: placeholder, tooltips, emoji picker and file metadata", async () => {
    const input = pageA.locator(
      'input[placeholder="Nhập nội dung để gửi đi. (Gõ @ để mention)"]',
    );
    await expect(input).toBeVisible();

    await input.fill("Xin chào @");
    const mentionCard = pageA.locator('[data-slot="card"]', {
      hasText: "Đề cập tới",
    });
    await expect(mentionCard).toBeVisible();
    const [inputBox, mentionCardBox, expectedCardX] = await Promise.all([
      input.boundingBox(),
      mentionCard.boundingBox(),
      input.evaluate((element) => {
        const styles = getComputedStyle(element);
        const context = document.createElement("canvas").getContext("2d")!;
        context.font = styles.font;
        return (
          element.getBoundingClientRect().x +
          Number.parseFloat(styles.paddingLeft) +
          context.measureText("Xin chào ").width
        );
      }),
    ]);
    expect(inputBox).not.toBeNull();
    expect(mentionCardBox).not.toBeNull();
    expect(Math.abs(mentionCardBox!.x - expectedCardX)).toBeLessThanOrEqual(4);
    expect(mentionCardBox!.y + mentionCardBox!.height).toBeLessThanOrEqual(
      inputBox!.y,
    );
    expect(
      await mentionCard.evaluate(
        (element) => getComputedStyle(element).paddingTop,
      ),
    ).toBe("0px");
    await input.fill("");

    await pageA.getByRole("button", { name: "Gửi tệp đính kèm" }).hover();
    await expect(
      pageA.getByText(
        "Gửi tệp đính kèm (.docs, .xlsx, .pdf, .zip,...max 10mb)",
      ),
    ).toBeVisible();
    await pageA.getByRole("button", { name: "Gửi ảnh đính kèm" }).hover();
    await expect(
      pageA.getByText(
        "Gửi ảnh đính kèm (.png, .jpg, .jpeg, .gif, .webp, .svg)",
      ),
    ).toBeVisible();

    await pageA.getByRole("button", { name: "Thêm emoji" }).hover();
    await expect(pageA.getByText("Bảng chọn emoji")).toBeVisible();
    await pageA.getByRole("button", { name: "Thêm emoji" }).click();
    await pageA
      .locator(".EmojiPickerReact:visible")
      .getByRole("button", { name: "grinning face", exact: true })
      .first()
      .click({ force: true });
    await expect(input).not.toHaveValue("");
    await expect(pageA.locator(".EmojiPickerReact:visible")).toHaveCount(0);
    await input.fill("");

    await pageA.locator('input[type="file"]:not([accept])').setInputFiles({
      name: "chat-notes.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("hello"),
    });
    await pageA.click('button:has-text("Gửi")');
    const fileCard = pageB.locator('a[download="chat-notes.pdf"]').first();
    await expect(fileCard).toBeVisible({ timeout: 10000 });
    await expect(fileCard).toContainText("PDF · 5 B");

    const ownFileMessage = pageA.locator('[id^="msg-"]', {
      has: pageA.locator('a[download="chat-notes.pdf"]'),
    });
    await ownFileMessage.hover();
    await expect(
      ownFileMessage.getByRole("button", { name: /^Thả cảm xúc/ }),
    ).toHaveCount(3);
    await ownFileMessage
      .getByRole("button", { name: "Chọn emoji khác" })
      .click();
    const reactionPicker = pageA.locator(".EmojiPickerReact:visible");
    await reactionPicker.getByRole("textbox").fill("party popper");
    await reactionPicker
      .getByRole("button", { name: "party popper", exact: true })
      .click();
    await expect(
      ownFileMessage.locator("button.rounded-full").first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("Read receipt privacy: turning off removes and suppresses seen state", async () => {
    await pageB.reload();
    await pageB.locator(`text=${threadTitle}`).first().click();
    const fileMessage = pageA.locator('[id^="msg-"]', {
      has: pageA.locator('a[download="chat-notes.pdf"]'),
    });
    const receiptTrigger = fileMessage.locator("button.w-4.h-4");
    await expect(receiptTrigger).toBeVisible({ timeout: 10000 });
    await receiptTrigger.hover();
    await expect(pageA.getByText(`Đã xem bởi ${USER2.name}`)).toBeVisible();

    await pageB.goto("http://localhost:6001/settings/profile");
    const privacySwitch = pageB.getByRole("switch", {
      name: "Hiển thị trạng thái đã xem",
    });
    await expect(privacySwitch).toBeChecked();
    await privacySwitch.click();
    await expect(privacySwitch).not.toBeChecked();
    await expect(receiptTrigger).toHaveCount(0, { timeout: 10000 });

    // Restore the account setting so this serial suite does not leak state.
    await privacySwitch.click();
    await expect(privacySwitch).toBeChecked();
    await pageB.goto("http://localhost:6001/chat");
    await pageB.locator(`text=${threadTitle}`).first().click();
  });

  test("Bug 2: pinned message shows in top bar for both users", async () => {
    const pinText = `Tin ghim ${Date.now()}`;
    await pageA.fill(
      'input[placeholder="Nhập nội dung để gửi đi. (Gõ @ để mention)"]',
      pinText,
    );
    await pageA.click('button:has-text("Gửi")');
    await expect(pageB.locator(`text=${pinText}`).first()).toBeVisible({
      timeout: 10000,
    });

    // B pins A's message (hover the row to reveal actions, click ITS pin button)
    const rowB = pageB.locator('[id^="msg-"]', { hasText: pinText }).first();
    await rowB.hover();
    await rowB
      .locator('button[aria-label="Ghim tin nhắn"]')
      .click({ force: true });

    // Pinned bar (jump button) visible on both pages, containing the message
    await expect(
      pageB.locator(`button[title="Đi tới tin nhắn"]:has-text("${pinText}")`),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      pageA.locator(`button[title="Đi tới tin nhắn"]:has-text("${pinText}")`),
    ).toBeVisible({ timeout: 10000 });

    // Unpin from the bar removes it
    await pageB.locator('button[title="Bỏ ghim"]').first().click();
    await expect(
      pageB.locator(`button[title="Đi tới tin nhắn"]:has-text("${pinText}")`),
    ).toHaveCount(0, { timeout: 10000 });
  });

  test("Bug 3: attachment is staged with preview, sent together with message", async () => {
    const caption = `Kem anh ${Date.now()}`;
    const imgCountBefore = await pageB.locator('img[alt="attachment"]').count();

    await pageA.locator('input[accept*=".png"]').setInputFiles({
      name: "qa-image.png",
      mimeType: "image/png",
      buffer: Buffer.from(PNG_BASE64, "base64"),
    });

    // Staged, not sent: preview chip visible, no new message on B yet
    await expect(pageA.locator("text=Sẽ gửi kèm tin nhắn")).toBeVisible({
      timeout: 5000,
    });
    await pageA.waitForTimeout(1500);
    expect(await pageB.locator('img[alt="attachment"]').count()).toBe(
      imgCountBefore,
    );

    // Send together with a caption
    await pageA.fill(
      'input[placeholder="Nhập nội dung để gửi đi. (Gõ @ để mention)"]',
      caption,
    );
    await pageA.click('button:has-text("Gửi")');

    await expect(pageB.locator(`text=${caption}`).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(pageB.locator('img[alt="attachment"]').first()).toBeVisible({
      timeout: 10000,
    });
    await expect(pageA.locator("text=Sẽ gửi kèm tin nhắn")).toHaveCount(0);
  });
});
