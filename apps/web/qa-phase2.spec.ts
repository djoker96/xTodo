import { test, expect } from "@playwright/test";
import * as fs from "fs";
import * as path from "path";
import { qaAccount } from "./qa-env";

const { email: EMAIL, password: PASSWORD } = qaAccount("LEGACY");

test.describe("End-to-End QA: Phase 2 (Epic 13-15)", () => {
  test.describe.configure({ mode: "serial" });
  let page: any;

  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage();
  });

  test.afterAll(async () => {
    await page.close();
  });

  test("Login", async () => {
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

  test("Epic 13 & 15: Advanced Chat, Reactions, File Upload, Document Preview", async () => {
    await page.click('a[href="/chat"]');
    await page.waitForURL("**/chat");

    // Select the QA Thread
    await page.click("text=QA Thread Playwright");

    // Epic 13: Type and send message to trigger basic chat behavior
    const testMsg = "Test advanced chat " + Date.now();
    const chatInput = page.locator(
      'input[placeholder="Nhập nội dung để gửi đi. (Gõ @ để mention)"]',
    );
    await chatInput.fill(testMsg);
    await chatInput.press("Enter");

    // Check message appeared
    const msgElement = page.locator(`text=${testMsg}`);
    await expect(msgElement).toBeVisible({ timeout: 10000 });

    // Epic 13: Hover to show reaction buttons and click 👍
    await msgElement.hover();
    await page.click('button:has-text("👍")');
    // Check reaction is visible on the message
    await expect(
      page.locator('button.bg-primary\\/10:has-text("👍")').first(),
    ).toBeVisible({ timeout: 10000 });

    // Epic 15: File Upload & Document Preview
    const filePath = path.join(__dirname, "test_upload.png");
    fs.writeFileSync(filePath, "dummy content");

    const fileInput = page.locator('input[accept*=".png"]');
    await fileInput.setInputFiles(filePath);

    // File is staged (not sent) until the message is submitted
    await expect(page.locator("text=Sẽ gửi kèm tin nhắn")).toBeVisible({
      timeout: 5000,
    });
    await page.click('button:has-text("Gửi")');

    const uploadedFileMsg = page.locator('img[alt="attachment"]').last();
    await expect(uploadedFileMsg).toBeVisible({ timeout: 10000 });

    await uploadedFileMsg.click();
    await expect(page.locator('h3:has-text(".png")').first()).toBeVisible({
      timeout: 10000,
    });
    await expect(page.locator('a:has-text("Download")').first()).toBeVisible({
      timeout: 10000,
    });

    await page.click("button:has(svg.lucide-x)");

    fs.unlinkSync(filePath);
  });

  test("Epic 14: Global Search", async () => {
    const searchInput = page.locator('header input[placeholder*="Tìm kiếm"]');
    await searchInput.fill("Test advanced chat");

    const resultsDropdown = page.locator("text=Tin nhắn");
    await expect(resultsDropdown.first()).toBeVisible({ timeout: 10000 });
  });
});
