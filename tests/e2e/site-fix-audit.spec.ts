import { test, expect, type Page } from "@playwright/test";

const viewports = [
  { width: 320, height: 568, label: "very-small-phone" },
  { width: 360, height: 740, label: "small-phone" },
  { width: 390, height: 844, label: "phone" },
  { width: 430, height: 932, label: "large-phone" },
  { width: 540, height: 900, label: "phablet" },
  { width: 768, height: 1024, label: "tablet" },
  { width: 820, height: 1180, label: "large-tablet" },
  { width: 1024, height: 768, label: "small-laptop" },
  { width: 1280, height: 720, label: "desktop-short" },
  { width: 1440, height: 900, label: "desktop" },
  { width: 1920, height: 1080, label: "ultrawide" },
];

const routes = [
  "/", "/about", "/work", "/ontheradar", "/ontheradar/articles", "/radarmusic",
  "/radarmusic/podcast", "/stayaktiv", "/remradar", "/playlists", "/charts", "/login", "/dashboard",
];

async function assertPageFits(page: Page) {
  const result = await page.evaluate(() => {
    const viewportWidth = document.documentElement.clientWidth;
    const offenders = [...document.querySelectorAll<HTMLElement>("body *")]
      .filter((element) => {
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        if (style.display === "none" || style.visibility === "hidden" || rect.width === 0 || rect.height === 0) return false;
        if (element.closest("[aria-hidden=\"true\"]")) return false;
        // These children are intentionally wider than the viewport but are
        // clipped by their owning marquee/carousel/hero surface. Page-level
        // overflow remains a separate strict assertion below.
        if (element.classList.contains("w-max") || element.closest(".animate-marquee, .animate-marquee-reverse, .cursor-grab, .hero-shell, .hero-engine")) return false;
        let ancestor = element.parentElement;
        while (ancestor && ancestor !== document.body) {
          const ancestorStyle = getComputedStyle(ancestor);
          if (ancestorStyle.overflowX === "hidden" || ancestorStyle.overflowX === "clip") return false;
          ancestor = ancestor.parentElement;
        }
        return rect.left < -1 || rect.right > viewportWidth + 1;
      })
      .map((element) => ({ tag: element.tagName, className: typeof element.className === "string" ? element.className : "", left: Math.round(element.getBoundingClientRect().left), right: Math.round(element.getBoundingClientRect().right) }))
    const fixedControls = [...document.querySelectorAll<HTMLElement>("button, a, input, select, textarea")]
      .filter((element) => {
        const style = getComputedStyle(element); const rect = element.getBoundingClientRect();
        return style.position === "fixed" && style.display !== "none" && rect.width > 0 && rect.height > 0;
      })
      .map((element) => { const rect = element.getBoundingClientRect(); return { label: element.getAttribute("aria-label") || element.textContent?.trim(), left: rect.left, right: rect.right }; })
      .filter((item) => item.left < -1 || item.right > viewportWidth + 1);
    return { documentWidth: document.documentElement.scrollWidth, bodyWidth: document.body.scrollWidth, viewportWidth, offenders: offenders.slice(0, 12), fixedControls };
  });
  expect(result.documentWidth, "document-level horizontal overflow").toBeLessThanOrEqual(result.viewportWidth);
  expect(result.bodyWidth, "body-level horizontal overflow").toBeLessThanOrEqual(result.viewportWidth);
  expect(result.offenders, "visible elements outside the viewport").toEqual([]);
  expect(result.fixedControls, "fixed controls outside the viewport").toEqual([]);
}

test.describe("site-wide responsive audit", () => {
  for (const viewport of viewports) {
    test(`representative routes fit at ${viewport.label} (${viewport.width}px)`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      for (const route of routes) {
        await page.goto(route, { waitUntil: "domcontentloaded" });
        await assertPageFits(page);
      }
      await page.goto("/", { waitUntil: "domcontentloaded" });
      await page.screenshot({ path: `test-results/responsive-home-${viewport.label}-${viewport.width}x${viewport.height}.png`, fullPage: false });
    });
  }

  for (const viewport of viewports.filter(({ width }) => width <= 768)) {
    test(`navigation remains usable at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto("/", { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(750);
      const menuButton = page.getByRole("button", { name: "Open site navigation" });
      await expect(menuButton).toBeVisible();
      await menuButton.click();
      const navigationDialog = page.locator("#site-navigation-overlay");
      await expect(navigationDialog).toHaveAttribute("data-state", "open");
      await expect(navigationDialog).toBeVisible();
      await expect(navigationDialog.getByRole("link", { name: /THE RADARMusic/ })).toBeVisible();
      await assertPageFits(page);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("button", { name: "Open site navigation" })).toBeVisible();
    });
  }

  test("theme changes preserve layout at phone and tablet widths", async ({ page }) => {
    for (const viewport of [{ width: 390, height: 844 }, { width: 768, height: 1024 }]) {
      await page.setViewportSize(viewport); await page.goto("/", { waitUntil: "domcontentloaded" });
      for (const mode of ["dark", "light"]) {
        await page.evaluate((theme) => { document.documentElement.classList.toggle("theme-light", theme === "light"); document.documentElement.style.colorScheme = theme; }, mode);
        await assertPageFits(page);
      }
    }
  });

  test("reduced motion disables ticker animation without changing containment", async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 390, height: 844 } });
    const page = await context.newPage(); await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.locator(".animate-marquee").first()).toHaveCSS("animation-name", "none");
    await assertPageFits(page); await context.close();
  });
});
