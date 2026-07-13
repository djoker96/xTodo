import { test, expect } from "@playwright/test";
import { qaAccount } from "./qa-env";

const QA_ADMIN = qaAccount("ADMIN");

test("Chat file upload and view", async ({ page }) => {
  await page.goto("http://localhost:6001/login");
  await page.fill('input[placeholder="Địa chỉ email"]', QA_ADMIN.email);
  await page.fill('input[placeholder="Mật khẩu"]', QA_ADMIN.password);
  await Promise.all([
    page.waitForNavigation(),
    page.click('button:has-text("Đăng nhập")'),
  ]);

  await page.click('a[href="/chat"]');
  await page.waitForTimeout(2000);
  await page.click("text=Main Discussion");

  // Find file input and set file
  const fileInput = page.locator('input[type="file"]');
  await fileInput.setInputFiles("./package.json");

  await page.waitForTimeout(2000);
  await expect(page.locator("text=package.json").last()).toBeVisible();

  // Click on the file to preview
  await page.click("text=package.json >> nth=-1");
  await page.waitForTimeout(1000);

  // Modal preview doesn't exist for files in chat (they open in new tab)
});
