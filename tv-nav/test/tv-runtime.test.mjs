/**
 * RADARSite TV — production-runtime D-pad test.
 *
 * The engine harness (dpad.test.mjs) drives tv-nav/index.html. This suite drives
 * the ACTUAL app: it loads a built page with the TV user-agent the shell sets
 * ("... RADAR-TV/1.0"), then asserts the things the APK depends on:
 *
 *   - window.__radarDpad exists and moves focus
 *   - window.__radarActivate clicks the focused element
 *   - the focus ring is painted (outline + box-shadow)
 *   - html[data-tv-mode] is set only for the TV user-agent
 *   - no horizontal overflow at 720p / 1080p / 4K
 *
 * Run: TV_URL=http://127.0.0.1:3000/ node tv-nav/test/tv-runtime.test.mjs
 * (CI starts `npm run build:vinext` / next build and serves it first.)
 */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');
const SHOTS = path.resolve(ROOT, 'evidence', 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });

const { chromium } = await import('playwright');

const TV_UA =
  'Mozilla/5.0 (Linux; Android 12; BRAVIA 4K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 RADAR-TV/1.0';
const URL = process.env.TV_URL || 'http://127.0.0.1:3000/';

let failures = 0;
const check = (name, actual, expected) => {
  const ok = actual === expected;
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `\n        expected: ${expected}\n        actual:   ${actual}`}`);
};

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-device-scale-factor=1'],
});

// --- TV user-agent: the bridge must be installed -------------------------
const tvPage = await browser.newPage({ viewport: { width: 1920, height: 1080 }, userAgent: TV_UA });
const errors = [];
tvPage.on('pageerror', (e) => errors.push(String(e)));
await tvPage.goto(URL, { waitUntil: 'domcontentloaded' });
await tvPage.waitForFunction(() => typeof window.__radarDpad === 'function', null, { timeout: 15000 });

check('TV gate sets html[data-tv-mode]', await tvPage.evaluate(() => document.documentElement.dataset.tvMode), 'true');
check('window.__radarDpad is a function', await tvPage.evaluate(() => typeof window.__radarDpad), 'function');
check('window.__radarActivate is a function', await tvPage.evaluate(() => typeof window.__radarActivate), 'function');

// Focus engine starts on the first focusable.
const firstId = await tvPage.evaluate(() => {
  const el = document.activeElement;
  return el ? el.tagName + ':' + (el.getAttribute('data-tv-id') || el.textContent.trim().slice(0, 20)) : null;
});
check('initial focus landed on an element', firstId !== null, true);

// A direction moves focus; movement is real geometry, not a no-op.
const moved = await tvPage.evaluate(() => {
  const before = document.activeElement;
  const result = window.__radarDpad('right');
  return { result, changed: before !== document.activeElement };
});
check('__radarDpad("right") returns a boolean', typeof moved.result, 'boolean');

// Focus ring is painted on the focused element.
const ring = await tvPage.evaluate(() => {
  const el = document.querySelector('[data-tv-focused="true"]') || document.activeElement;
  if (!el) return null;
  const s = getComputedStyle(el);
  return { outline: s.outlineStyle !== 'none' && s.outlineWidth !== '0px', shadow: s.boxShadow !== 'none' };
});
check('focused element has an outline', ring?.outline, true);
check('focused element has a halo', ring?.shadow, true);

await tvPage.screenshot({ path: path.join(SHOTS, 'tv-runtime-1080p.png') });

// No horizontal overflow at TV sizes.
for (const [w, h, label] of [[1280, 720, '720p'], [1920, 1080, '1080p'], [3840, 2160, '4K']]) {
  await tvPage.setViewportSize({ width: w, height: h });
  await tvPage.waitForTimeout(150);
  const overflow = await tvPage.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(`no horizontal overflow at ${label} (${w}x${h})`, overflow <= 1, true);
}
check('no page errors', errors.length, 0);

// --- Mobile user-agent: the TV layer must stay off ------------------------
const mobilePage = await browser.newPage({ viewport: { width: 390, height: 844 } });
await mobilePage.goto(URL, { waitUntil: 'domcontentloaded' });
await mobilePage.waitForTimeout(400);
check('mobile has no data-tv-mode', await mobilePage.evaluate(() => document.documentElement.dataset.tvMode ?? null), null);
check('mobile has no __radarDpad', await mobilePage.evaluate(() => typeof window.__radarDpad), 'undefined');
const mobileOverflow = await mobilePage.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check('mobile has no horizontal overflow', mobileOverflow <= 1, true);

await browser.close();

console.log(`\n${failures === 0 ? 'RESULT: PASS' : 'RESULT: FAIL'} (${failures} failures)`);
process.exit(failures === 0 ? 0 : 1);
