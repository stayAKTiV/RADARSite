import { expect, test } from "@playwright/test";

test.describe("stayAKTiV events", () => {
  test("site navigation retains the stayAKTiV route", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Open site navigation" }).click();
    await expect(page.getByRole("navigation", { name: "Primary navigation" }).getByRole("link", { name: "stayAKTiV" })).toHaveAttribute("href", "/stayaktiv");
  });

  test("renders the event archive and featured poster", async ({ page }) => {
    const response = await page.goto("/stayaktiv");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: /stay\s*AKTiV/i })).toBeVisible();
    const poster = page.getByRole("img", { name: "OMAJI VERSE 2.0 event poster" });
    await expect(poster).toBeVisible();
    await expect(poster).toHaveAttribute("src", /omaji-verse-2-poster\.png/);
    await expect(page.getByText("LIQUID CAFÉ / CITY PARK WUSE, ABUJA")).toBeVisible();
    await expect(page.getByRole("link", { name: "Open OMAJIVERSE" })).toHaveAttribute("href", "/omajiverse");
  });

  test("uses the existing gallery images as a rotating image hero with no hero video", async ({ page }) => {
    await page.goto("/stayaktiv");
    const hero = page.getByTestId("stayaktiv-image-hero");
    await expect(hero).toBeVisible();
    await expect(hero.locator("img").first()).toHaveAttribute("alt", /stayAKTiV event archive photo 01/);
    await expect(hero.locator("video")).toHaveCount(0);
    await expect(hero.getByRole("button", { name: "Next hero image" })).toBeVisible();
    const initial = await hero.locator("img").first().getAttribute("src");
    await hero.getByRole("button", { name: "Next hero image" }).click();
    await expect.poll(() => hero.locator("img").first().getAttribute("src")).not.toBe(initial);
  });

  test("renders the supplied YouTube videos in one horizontal carousel row", async ({ page }) => {
    await page.goto("/stayaktiv");
    const carousel = page.getByTestId("stayaktiv-video-carousel");
    await expect(carousel).toBeVisible();
    await expect(carousel.getByTestId("stayaktiv-video-item")).toHaveCount(3);
    await expect(carousel.locator("iframe").nth(0)).toHaveAttribute("src", /k0tUU6fxsGU/);
    await expect(carousel.locator("iframe").nth(1)).toHaveAttribute("src", /anBqvZrsLdg/);
    await expect(carousel.locator("iframe").nth(2)).toHaveAttribute("src", /Vh-3N1xa65U/);
    await expect(carousel.getByTestId("stayaktiv-video-viewport")).toHaveCSS("overflow-x", "auto");
    await expect.poll(async () => carousel.getByTestId("stayaktiv-video-viewport").evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
  });

  test("opens the promoted event brief", async ({ page }) => {
    await page.goto("/stayaktiv/events/omaji-verse-2");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("OMAJIVERSE event");
    await expect(page.getByRole("heading", { name: "The annual end of year clarion call." })).toBeVisible();
    await expect(page.getByRole("link", { name: "View more stayAKTiV events" })).toHaveAttribute("href", "/stayaktiv");
  });
});
