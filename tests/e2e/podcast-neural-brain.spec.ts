import { expect, test } from "@playwright/test";

test.describe.configure({ mode: "serial" });

async function assertPodcastBrain(page: import("@playwright/test").Page) {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  const response = await page.goto("/radarmusic/podcast");
  expect(response?.status()).toBe(200);
  await expect(page.locator(".podcastUniverseBackground")).toBeAttached();
  await expect(page.getByRole("heading", { name: "DuMb — the RADARMusic podcast" })).toBeAttached();

  const host = page.locator('[data-radar-neural-renderer="threejs"]');
  const canvas = host.locator("canvas.radar-neural-webgl");
  await expect(host).toBeAttached();
  await expect(canvas).toBeVisible({ timeout: 20_000 });

  const geometry = await page.evaluate(() => {
    const hostElement = document.querySelector<HTMLElement>('[data-radar-neural-renderer="threejs"]');
    const canvasElement = hostElement?.querySelector<HTMLCanvasElement>("canvas.radar-neural-webgl");
    if (!hostElement || !canvasElement) return null;
    const hostRect = hostElement.getBoundingClientRect();
    const canvasRect = canvasElement.getBoundingClientRect();
    return {
      hostWidth: hostRect.width,
      hostHeight: hostRect.height,
      canvasWidth: canvasRect.width,
      canvasHeight: canvasRect.height,
      canvasInsideHost:
        canvasRect.left >= hostRect.left - 1 &&
        canvasRect.top >= hostRect.top - 1 &&
        canvasRect.right <= hostRect.right + 1 &&
        canvasRect.bottom <= hostRect.bottom + 1,
      viewportWidth: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
    };
  });

  expect(geometry).not.toBeNull();
  expect(geometry!.hostWidth).toBeGreaterThan(0);
  expect(geometry!.hostHeight).toBeGreaterThan(0);
  expect(geometry!.canvasWidth).toBeGreaterThan(0);
  expect(geometry!.canvasHeight).toBeGreaterThan(0);
  expect(geometry!.canvasInsideHost).toBe(true);
  expect(geometry!.documentWidth).toBeLessThanOrEqual(geometry!.viewportWidth + 1);
  expect(pageErrors).toEqual([]);
}

test.describe("RADARMusic podcast neural brain — desktop", () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  test("renders the Matrix WebGL brain in the original podcast slot", async ({ page }) => {
    await assertPodcastBrain(page);
  });
});

test.describe("RADARMusic podcast neural brain — mobile", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  test("keeps the 3D brain inside the responsive podcast background", async ({ page }) => {
    await assertPodcastBrain(page);
  });
});
