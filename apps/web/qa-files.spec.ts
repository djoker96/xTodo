import { test, expect, Page } from "@playwright/test";
import { writeFileSync } from "fs";
import { qaAccount } from "./qa-env";

const QA_USER = qaAccount("USER");
const QA_USER2 = qaAccount("USER2");

const login = async (
  page: Page,
  account: { email: string; password: string },
) => {
  await page.goto("/login");
  await page.fill('input[placeholder="Địa chỉ email"]', account.email);
  await page.fill('input[placeholder="Mật khẩu"]', account.password);
  await Promise.all([
    page.waitForNavigation(),
    page.click('button:has-text("Đăng nhập")'),
  ]);
};

test.describe("Quản Lý Tệp Tin", () => {
  test("upload, quota bar, view modes, sort, bulk delete", async ({ page }) => {
    const small = "/tmp/qa-files-small.txt";
    const big = "/tmp/qa-files-big.txt";
    writeFileSync(small, "x".repeat(10));
    writeFileSync(big, "x".repeat(5000));

    await login(page, QA_USER);
    await page.goto("/files");

    await expect(page.locator("h1")).toHaveText("Quản Lý Tệp Tin");
    await expect(page.getByText(/500 MB/)).toBeVisible();

    // upload two files (grid/preview mode is the default)
    await page.locator('input[type="file"]').setInputFiles(small);
    await expect(page.getByText("qa-files-small.txt").first()).toBeVisible();
    await page.locator('input[type="file"]').setInputFiles(big);
    await expect(page.getByText("qa-files-big.txt").first()).toBeVisible();

    // switch to compact list mode
    await page.click('button[aria-label="Chế độ danh sách"]');
    await expect(page.locator("table")).toBeVisible();

    // sort by size, largest first
    await page.getByRole("combobox").click();
    await page.getByRole("option", { name: "Dung lượng lớn nhất" }).click();
    await expect(page.locator("tbody tr").first()).toContainText(
      "qa-files-big.txt",
    );

    // sort by size, smallest first
    await page.getByRole("combobox").click();
    await page.getByRole("option", { name: "Dung lượng nhỏ nhất" }).click();
    await expect(page.locator("tbody tr").first()).toContainText(
      "qa-files-small.txt",
    );

    // bulk delete both
    page.on("dialog", (d) => d.accept());
    await page
      .locator("tr", { hasText: "qa-files-small.txt" })
      .getByRole("checkbox")
      .click();
    await page
      .locator("tr", { hasText: "qa-files-big.txt" })
      .getByRole("checkbox")
      .click();
    await page.click('button:has-text("Xoá (2)")');
    await expect(page.getByText("qa-files-small.txt")).toHaveCount(0);
    await expect(page.getByText("qa-files-big.txt")).toHaveCount(0);
  });

  test("files uploaded by other users are hidden", async ({
    page,
    browser,
  }) => {
    const secret = "/tmp/qa-files-privacy.txt";
    writeFileSync(secret, "secret content");

    await login(page, QA_USER);
    await page.goto("/files");
    await page.locator('input[type="file"]').setInputFiles(secret);
    await expect(page.getByText("qa-files-privacy.txt").first()).toBeVisible();

    // qa2 must not see qa1's file
    const ctx = await browser.newContext();
    const page2 = await ctx.newPage();
    await login(page2, QA_USER2);
    await page2.goto("/files");
    await expect(page2.locator("h1")).toHaveText("Quản Lý Tệp Tin");
    await expect(page2.getByText("qa-files-privacy.txt")).toHaveCount(0);
    await ctx.close();

    // cleanup as qa1 (switch to list mode to use row checkboxes)
    page.on("dialog", (d) => d.accept());
    await page.click('button[aria-label="Chế độ danh sách"]');
    await page
      .locator("tr", { hasText: "qa-files-privacy.txt" })
      .getByRole("checkbox")
      .click();
    await page.click('button:has-text("Xoá (1)")');
    await expect(page.getByText("qa-files-privacy.txt")).toHaveCount(0);
  });
});
