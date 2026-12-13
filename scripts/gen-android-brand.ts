/**
 * Derives the Android shell's visual brand from the site's own icon assets.
 *
 * Single source: public/android-chrome-512x512.png — the same 512px icon the
 * site.webmanifest ships, so the APK launcher, adaptive icon, and splash
 * always match the installed web app.
 *
 * Regenerate with:  npx tsx scripts/gen-android-brand.ts
 */
import { mkdir, readdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import sharp from "sharp";

const ROOT = join(import.meta.dirname, "..");
const SOURCE = join(ROOT, "public/android-chrome-512x512.png");
const RES = join(ROOT, "android/app/src/main/res");

/** Site tokens: theme background and the remRADAR signal orange. */
const BRAND_BACKGROUND = "#050505";

const DENSITIES = {
  mdpi: 1,
  hdpi: 1.5,
  xhdpi: 2,
  xxhdpi: 3,
  xxxhdpi: 4,
} as const;

const LAUNCHER_DP = 48;
const ADAPTIVE_CANVAS_DP = 108;
/** Adaptive safe zone: the inner 66dp circle must hold the whole mark. */
const ADAPTIVE_LOGO_RATIO = 60 / 108;
/** Legacy (pre-26) launcher: the mark sits on an opaque brand tile. */
const LEGACY_LOGO_RATIO = 0.78;
/** Splash: mark occupies under half of the shorter edge. */
const SPLASH_LOGO_RATIO = 0.42;

function roundMask(size: number) {
  return Buffer.from(
    `<svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="#fff"/></svg>`,
  );
}

async function writePng(path: string, pipeline: import("sharp").Sharp) {
  await mkdir(dirname(path), { recursive: true });
  await pipeline.png().toFile(path);
}

async function generateLegacyLauncher(density: keyof typeof DENSITIES) {
  const size = Math.round(LAUNCHER_DP * DENSITIES[density]);
  const logo = await sharp(SOURCE)
    .resize(Math.round(size * LEGACY_LOGO_RATIO))
    .png()
    .toBuffer();

  const canvas = sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: BRAND_BACKGROUND,
    },
  }).composite([{ input: logo, gravity: "center" }]);
  await writePng(join(RES, `mipmap-${density}/ic_launcher.png`), canvas);

  await writePng(
    join(RES, `mipmap-${density}/ic_launcher_round.png`),
    canvas.composite([{ input: roundMask(size), blend: "dest-in" }]),
  );
}

async function generateAdaptiveForeground(density: keyof typeof DENSITIES) {
  const size = Math.round(ADAPTIVE_CANVAS_DP * DENSITIES[density]);
  const logo = await sharp(SOURCE)
    .resize(Math.round(size * ADAPTIVE_LOGO_RATIO))
    .png()
    .toBuffer();

  await writePng(
    join(RES, `mipmap-${density}/ic_launcher_foreground.png`),
    sharp({
      create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    }).composite([{ input: logo, gravity: "center" }]),
  );
}

async function generateSplash(path: string) {
  const { width, height } = await sharp(path).metadata();
  if (!width || !height) throw new Error(`unreadable splash: ${path}`);
  const logoSize = Math.round(Math.min(width, height) * SPLASH_LOGO_RATIO);
  const logo = await sharp(SOURCE).resize(logoSize).png().toBuffer();

  await writePng(
    path,
    sharp({
      create: { width, height, channels: 4, background: BRAND_BACKGROUND },
    }).composite([{ input: logo, gravity: "center" }]),
  );
}

for (const density of Object.keys(DENSITIES) as Array<keyof typeof DENSITIES>) {
  await generateLegacyLauncher(density);
  await generateAdaptiveForeground(density);
}

const resEntries = await readdir(RES, { recursive: true });
for (const entry of resEntries) {
  if (/^drawable[^/]*\/splash\.png$/.test(entry)) {
    await generateSplash(join(RES, entry));
  }
}

console.log("Android brand assets regenerated from public/android-chrome-512x512.png");
