import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import sharp from "sharp";
import {
  backgroundFromPalette,
  contrastRatio,
  dominantHueFromPixels,
  normalizeAccentColor,
  readableForeground,
  resolveAccentOnSave,
} from "@/lib/artwork-palette";
import { extractBackgroundColorServerSide, resetArtworkColorCacheForTests } from "@/lib/artwork-color-server";

// --- 1+2. Artwork upload / replacement triggers extraction -------------------
async function solidPng(hex: string): Promise<Buffer> {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return sharp({ create: { width: 32, height: 32, channels: 3, background: { r, g, b } } }).png().toBuffer();
}

function imageFetcher(body: Buffer, contentType = "image/png"): typeof fetch {
  const bytes = new Uint8Array(body);
  return (async () =>
    new Response(bytes, { status: 200, headers: { "content-type": contentType } })) as typeof fetch;
}

resetArtworkColorCacheForTests();
const crimsonBg = await extractBackgroundColorServerSide(
  "https://cdn.example.test/crimson.png",
  imageFetcher(await solidPng("#eb1c2b")),
);
assert.match(crimsonBg, /^#[0-9a-f]{6}$/, "crimson artwork must yield a hex background");
assert.ok((contrastRatio(crimsonBg, "#ffffff") ?? 0) >= 3, `background ${crimsonBg} must be readable behind white text`);

// Replacing artwork (different URL) extracts a different, artwork-derived colour.
const azureBg = await extractBackgroundColorServerSide(
  "https://cdn.example.test/azure.png",
  imageFetcher(await solidPng("#1e5adc")),
);
assert.match(azureBg, /^#[0-9a-f]{6}$/);
assert.notEqual(azureBg, crimsonBg, "different artwork must derive a different background");

// --- 3+4. Each release stores its own colour; A cannot overwrite B ----------
assert.equal(resolveAccentOnSave({ extractedColor: azureBg, storedColor: crimsonBg, artworkChanged: true }), azureBg);
assert.equal(resolveAccentOnSave({ extractedColor: "", storedColor: crimsonBg, artworkChanged: false }), crimsonBg);

// --- 5+6. Manual Sync invokes real extraction (source-level proof) -----------
const controls = readFileSync("src/components/admin/ReleaseArtworkColorControls.tsx", "utf8");
assert.match(controls, /Sync Background Color/, "Edit Panel must contain the Sync Background Color button");
assert.match(controls, /extractArtworkPalette\(url\)/, "Sync must genuinely extract from the current artwork URL");
assert.match(controls, /syncFromArtwork\(data\.asset\.deliveryUrl\)/, "upload must auto-extract from the new artwork");
assert.match(controls, /disabled=\{!imageUrl \|\| syncing \|\| uploading\}/, "double-clicks must be prevented while syncing");

// --- 7. Synced colour persists through the save contract ---------------------
const route = readFileSync("src/app/api/release-links/route.ts", "utf8");
assert.match(route, /normalizeAccentColor\(x\.accentColor\)/, "save API must read accentColor from the payload");
assert.match(route, /release\.accentColor=resolvedAccent/, "save API must persist the resolved accent");
assert.match(route, /extractBackgroundColorServerSide\(release\.coverImage\)/, "save API must derive server-side when needed");
assert.match(route, /revalidatePath\("\/"\+saved\.slug\)/, "save must revalidate the public page (cache invalidation)");

// --- 8. Failed extraction preserves the existing colour ----------------------
resetArtworkColorCacheForTests();
const failed = await extractBackgroundColorServerSide(
  "https://cdn.example.test/broken.png",
  (async () => new Response("nope", { status: 500 })) as typeof fetch,
);
assert.equal(failed, "", "HTTP failure must yield no colour (caller preserves stored)");
assert.equal(resolveAccentOnSave({ extractedColor: failed, storedColor: "#123456", artworkChanged: true }), "#123456");

// --- 9. Manual overrides are predictable -------------------------------------
assert.equal(
  resolveAccentOnSave({ manualColor: "#ABCDEF", extractedColor: azureBg, storedColor: crimsonBg, artworkChanged: true }),
  "#abcdef",
  "manual colour must win even when artwork changed",
);
assert.equal(normalizeAccentColor("red"), "", "invalid colours are rejected before persistence");
assert.equal(normalizeAccentColor("#12"), "", "short hex is rejected");

// --- 10. Public panel renders the saved colour first -------------------------
const panel = readFileSync("src/components/marketing/ReleaseLinkPanel.tsx", "utf8");
assert.match(panel, /release\.accentColor \? savedAccentVars\(release\.accentColor\)/, "public panel must prefer the saved per-release colour");

// --- 12. Missing artwork / invalid image / SSRF safety -----------------------
resetArtworkColorCacheForTests();
assert.equal(await extractBackgroundColorServerSide("", imageFetcher(Buffer.from("x"))), "");
assert.equal(
  await extractBackgroundColorServerSide("https://cdn.example.test/not-image", imageFetcher(Buffer.from("<html>"), "text/html")),
  "",
  "non-image responses must be rejected",
);
assert.equal(
  await extractBackgroundColorServerSide("http://127.0.0.1/secret.png", imageFetcher(await solidPng("#eb1c2b"))),
  "",
  "loopback artwork URLs must be rejected (SSRF guard)",
);
assert.equal(
  await extractBackgroundColorServerSide("http://192.168.1.5/x.png", imageFetcher(await solidPng("#eb1c2b"))),
  "",
  "private-network artwork URLs must be rejected",
);

// --- Contrast helpers ---------------------------------------------------------
assert.ok((contrastRatio("#000000", "#ffffff") ?? 0) > 20);
assert.equal(readableForeground("#ffffff"), "#0a0a0a");
assert.equal(readableForeground("#000000"), "#ffffff");
const palette = dominantHueFromPixels(new Uint8ClampedArray(Array.from({ length: 64 }, () => [30, 90, 220, 255]).flat()));
assert.ok(palette);
const bg = backgroundFromPalette(palette);
assert.ok((contrastRatio(bg, "#ffffff") ?? 0) >= 3, "derived background must meet >=3:1 vs white");

console.log("Release artwork colour sync contract passed: extraction, per-release persistence, manual override, failure preservation, revalidation, SSRF guards.");
