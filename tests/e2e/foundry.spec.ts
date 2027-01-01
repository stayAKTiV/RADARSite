import { expect, test } from "@playwright/test";

test.describe("REM Foundry", () => {
  test("opens an application from the shelf and navigates to its App Store-style page", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/foundry");
    await expect(page.getByRole("heading", { name: /REM\s*FOUNDRY/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /reCODE/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /iPMan/i })).toBeVisible();
    await expect(page.getByText(/SELECT AN APPLICATION TO OPEN ITS STORE PAGE/i)).toBeVisible();
    await page.getByRole("button", { name: /reCODE/i }).click();
    await expect(page.getByText(/SELECTED APPLICATION \/ IN DEVELOPMENT/i)).toBeVisible();
    await page.getByRole("link", { name: /VIEW APP PAGE/i }).click();
    await expect(page).toHaveURL(/\/foundry\/recode$/);
    await expect(page.getByRole("heading", { name: "reCODE" })).toBeVisible();
    await expect(page.getByText("A mobile-IDE Compiler")).toBeVisible();
    await expect(page.getByText(/Ratings/i)).toBeVisible();
    await expect(page.getByText(/Age rating/i)).toBeVisible();
    await expect(page.getByText(/No verified release package published yet/i)).toBeVisible();
  });

  test("shows only verified live destinations as active product links", async ({ page }) => {
    await page.goto("/foundry/remradar");
    await expect(page.getByRole("link", { name: /Open remRADAR/i })).toHaveAttribute("href", "https://remradar.com");
    await page.goto("/foundry/ipman");
    await expect(page.getByText(/No verified release package published yet/i)).toBeVisible();
    await expect(page.getByRole("link", { name: /Download app/i })).toHaveCount(0);
  });

  test("keeps the shelf usable on a narrow mobile viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/foundry");
    await expect(page.getByRole("button", { name: /RADARMe/i })).toBeVisible();
    const horizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(horizontalOverflow).toBe(false);
  });
});
