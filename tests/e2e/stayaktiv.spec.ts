import { expect, test } from "@playwright/test";

test.describe("stayAKTiV events", () => {
  test("site navigation retains the stayAKTiV route", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Open site navigation" }).click();
    await expect(
      page
        .getByRole("navigation", { name: "Primary navigation" })
        .getByRole("link", { name: "stayAKTiV" }),
    ).toHaveAttribute("href", "/stayaktiv");
  });

  test("renders the current event archive and its featured poster", async ({ page }) => {
    const response = await page.goto("/stayaktiv");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: /stay\s*AKTiV/i })).toBeVisible();
    await expect(page.getByRole("region", { name: /stay\s*AKTiV/i })).toBeVisible();
    await expect(page.getByRole("img", { name: "OMAJI VERSE 2.0", exact: true })).toHaveCount(2);
    await expect(page.getByRole("img", { name: "THE LAST THURSDAYS", exact: true })).toHaveCount(2);
    await expect(page.getByRole("img", { name: "RELEASE RADAR REEL", exact: true })).toHaveCount(2);
    const poster = page.getByRole("img", { name: "OMAJI VERSE 2.0 event poster" });
    await expect(poster).toBeVisible();
    await expect(poster).toHaveAttribute("src", /omaji-verse-2-poster\.png/);
    await expect(
      page.getByText("The annual end of year clarion call by Abuja’s renowned artist, OMAJI.", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByText("LIQUID CAFÉ / CITY PARK WUSE, ABUJA")).toBeVisible();
    await expect(page.getByRole("link", { name: "Open OMAJIVERSE" })).toHaveAttribute(
      "href",
      "/omajiverse",
    );
  });

  test("hero video is muted inline looping media that attempts autoplay", async ({ page }) => {
    await page.goto("/stayaktiv");
    const video = page.getByTestId("stayaktiv-hero-video");
    await expect(video).toHaveAttribute("muted", "");
    await expect(video).toHaveAttribute("loop", "");
    await expect(video).toHaveAttribute("playsinline", "");
    await expect(video).toHaveJSProperty("controls", false);
    await expect(video).toHaveJSProperty("muted", true);
    // The engine attempts muted inline playback on mount: either the browser
    // allows it (playing) or the poster fallback holds (poster/loading).
    await expect.poll(async () => video.evaluate((element) => (element as HTMLVideoElement).dataset.playbackState)).toBeTruthy();
    const state = await video.evaluate((element) => (element as HTMLVideoElement).dataset.playbackState);
    expect(["playing", "loading", "poster"]).toContain(state);
    if (state === "playing") {
      await expect.poll(async () => video.evaluate((element) => (element as HTMLVideoElement).paused)).toBe(false);
    }
    // The poster layer is always present underneath, so no state can black out
    // the hero.
    await expect(video).toHaveCSS("opacity", state === "playing" ? "1" : "0");
  });

  test("hero video selects the mobile source on a small viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/stayaktiv");
    const video = page.getByTestId("stayaktiv-hero-video");
    await expect.poll(async () =>
      video.evaluate((element) => (element as HTMLVideoElement).currentSrc),
    ).toContain("hero-mobile.mp4");
  });

  test("hero video never loads a YouTube player", async ({ page }) => {
    await page.goto("/stayaktiv");
    await expect(page.locator("iframe[src*='youtube']")).toHaveCount(0);
  });

  test("renders the event gallery as a horizontal 4:5 rail before the footer", async ({ page }) => {
    await page.goto("/stayaktiv");
    const gallery = page.getByRole("region", { name: /past nights, still in motion/i });
    await expect(gallery).toBeVisible();
    await expect(gallery.getByTestId("stayaktiv-gallery-item")).toHaveCount(30);
    await expect(gallery.locator("figure").first()).toHaveCSS("aspect-ratio", "4 / 5");
    await expect(gallery.getByTestId("stayaktiv-gallery-viewport")).toHaveCSS("overflow-x", "auto");
    await expect.poll(async () => gallery.getByTestId("stayaktiv-gallery-viewport").evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
    await expect(gallery.locator("img").first()).toHaveAttribute("alt", /stayAKTiV event archive photo 01/);
    await expect(page.locator("main#main-content").locator("xpath=following-sibling::footer[1]")).toBeVisible();
    await expect.poll(async () => page.evaluate(() => {
      const gallery = document.querySelector("[aria-labelledby='event-gallery-heading']");
      const footer = document.querySelector("main#main-content + footer");
      return Boolean(gallery && footer && gallery.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING);
    })).toBe(true);
  });

  test("opens the promoted event brief", async ({ page }) => {
    await page.goto("/stayaktiv/events/omaji-verse-2");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("OMAJIVERSE event");
    await expect(
      page.getByRole("heading", { name: "The annual end of year clarion call." }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "View more stayAKTiV events" })).toHaveAttribute(
      "href",
      "/stayaktiv",
    );
  });
});
