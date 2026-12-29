import { expect, test } from "@playwright/test";

test.describe("REM Foundry", () => {
  test("opens the product shelf, flips a folder-book, and navigates to its product file", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/foundry");

    await expect(page.getByRole("heading", { name: /REM\s*FOUNDRY/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /RADARSite/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /RADARMatrix/i })).toBeVisible();
    await expect(page.getByText(/SELECT A FOLDER-BOOK TO OPEN ITS PRODUCT FILE/i)).toBeVisible();

    await page.getByRole("button", { name: /RADARMatrix/i }).click();
    await expect(page.getByText(/SELECTED BUILD \/ PRIVATE PREVIEW/i)).toBeVisible();
    await expect(page.getByRole("link", { name: /OPEN PRODUCT FILE/i })).toHaveAttribute(
      "href",
      "/foundry/radarmatrix",
    );

    await page.getByRole("link", { name: /OPEN PRODUCT FILE/i }).click();
    await expect(page).toHaveURL(/\/foundry\/radarmatrix$/);
    await expect(page.getByRole("heading", { name: /RADARMatrix/i })).toBeVisible();
    await expect(page.getByText(/Authorised access only/i)).toBeVisible();
    await expect(page.getByText(/No public package attached/i)).toBeVisible();
  });

  test("exposes only the verified live destination as an active product link", async ({ page }) => {
    await page.goto("/foundry/radarsite");
    await expect(page.getByRole("link", { name: /Open RADARSite/i })).toHaveAttribute(
      "href",
      "https://remradar.com",
    );
    await page.goto("/foundry/cineman");
    await expect(page.getByText(/Public release pending/i)).toBeVisible();
    await expect(page.getByText(/No public package attached/i)).toBeVisible();
    await expect(page.getByRole("link", { name: /Open product/i })).toHaveCount(0);
  });

  test("keeps the shelf usable on a narrow mobile viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/foundry");
    await expect(page.getByRole("button", { name: /Cineman/i })).toBeVisible();
    const horizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(horizontalOverflow).toBe(false);
  });
});
