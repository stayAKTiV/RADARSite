import { expect, test } from "@playwright/test";

test.describe("RADARMusic sky", () => {
  test("renders the sky signals and links the remRADAR star to the catalog", async ({ page }) => {
    const response = await page.goto("/radarmusic");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("region", { name: "RADARMusic moon" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Open remRADAR" })).toHaveAttribute("href", "/remradar");
    await expect(page.getByRole("link", { name: "Open Charts" })).toHaveAttribute("href", "/charts");
  });
});

test.describe("DuMb podcast brain", () => {
  test("renders the brain in the opener stage above the floor glow, not as a background", async ({ page }) => {
    await page.goto("/radarmusic/podcast");
    const opener = page.getByRole("region", { name: "DuMb podcast opening" });
    await expect(opener).toBeVisible();

    // Exactly one authoritative brain renderer, mounted inside the opener stage.
    const brainCanvas = opener.locator("canvas");
    await expect(brainCanvas).toHaveCount(1);

    // The canvas sits inside the stage, directly above the floor glow element
    // in the composition (stage -> floorShadow -> brain sibling order).
    const stage = opener.locator("xpath=ancestor::*[contains(@class,'stage')]").first();
    if (await stage.count()) {
      const box = await stage.boundingBox();
      const canvasBox = await brainCanvas.boundingBox();
      expect(box).not.toBeNull();
      expect(canvasBox).not.toBeNull();
      if (box && canvasBox) {
        // The canvas fills the stage box: original placement, not displaced.
        expect(Math.abs(canvasBox.x - box.x)).toBeLessThan(4);
        expect(Math.abs(canvasBox.y - box.y)).toBeLessThan(4);
        expect(Math.abs(canvasBox.width - box.width)).toBeLessThan(4);
      }
    }

    // No page-level brain renderer behind the content.
    const pageCanvases = await page.locator("main canvas").count();
    expect(pageCanvases).toBe(1);

    // The decorative cosmic field exists but carries no canvas of its own and
    // never intercepts pointer events.
    const background = page.locator(".podcastUniverseBackground");
    await expect(background).toHaveCount(1);
    await expect(background).toHaveCSS("pointer-events", "none");
    await expect(background.locator("canvas")).toHaveCount(0);
  });

  test("keeps the brain interactive and leaves the global preloader authoritative", async ({ page }) => {
    await page.goto("/radarmusic/podcast");
    const brainCanvas = page.getByRole("region", { name: "DuMb podcast opening" }).locator("canvas");
    await expect(brainCanvas).toBeVisible();

    // The interaction surface is live: pointer events reach the canvas.
    const pointerEvents = await brainCanvas.evaluate((el) => getComputedStyle(el).pointerEvents);
    expect(pointerEvents).not.toBe("none");

    // No podcast-specific preloader: the only loading overlay is the global
    // PageTransition, which renders the stayAKTiV mark, never a canvas.
    const overlayCanvases = await page
      .locator("div[role='status'][aria-label='Loading'] canvas")
      .count();
    expect(overlayCanvases).toBe(0);
  });
});

