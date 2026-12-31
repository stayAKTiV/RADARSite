import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const opener = read("../src/components/marketing/DimbBrainOpener.tsx");
const openerStyles = read("../src/components/marketing/DimbBrainOpener.module.css");
const renderer = read("../src/components/marketing/neural-brain/NeuralBrain3D.tsx");
const geometry = read("../src/components/marketing/neural-brain/brainData.js");
const page = read("../src/app/(marketing)/radarmusic/podcast/page.tsx");
const shell = read("../src/components/marketing/MarketingLayoutShell.tsx");
const rootLayout = read("../src/app/layout.tsx");
const navigationStyles = read("../src/components/marketing/SiteHeader.module.css");
const background = read("../src/components/marketing/RadarMolecularBackground.tsx");
const backgroundStyles = read("../src/components/marketing/RadarMolecularBackground.module.css");

// The podcast hero must use the Matrix 3D renderer, not the old Framer canvas.
assert.match(opener, /import\("@\/components\/marketing\/neural-brain\/NeuralBrain3D"\)/);
assert.doesNotMatch(opener, /NeuralBrainCore|framerShim/);
for (const obsolete of [
  "../src/components/marketing/neural-brain/NeuralBrainCore.js",
  "../src/components/marketing/neural-brain/NeuralBrainCore.d.ts",
  "../src/components/marketing/neural-brain/framerShim.js",
]) assert.equal(existsSync(new URL(obsolete, import.meta.url)), false, `obsolete Framer renderer remains: ${obsolete}`);

// Preserve the podcast-specific composition and visual palette.
for (const marker of [
  'brainScale={1.35}', 'autoRotationSpeed={0.018}', 'pulseInterval={5.8}',
  'backgroundParticleCount={88}', 'particleColor="#D9DEE8"', 'meshColor="#D8A8B0"',
]) assert.ok(opener.includes(marker), `missing podcast brain setting: ${marker}`);

// The brain is the interactive foreground figure, not the page background.
assert.match(openerStyles, /\.brain\s*\{[^}]*pointer-events:\s*auto/);
assert.match(openerStyles, /\.brain\s*\{[^}]*z-index:\s*2/);
assert.match(openerStyles, /touch-action:\s*pan-y/);

// Verify the actual Three.js scene and its lifecycle safeguards are present.
for (const marker of [
  "from 'three'", 'new THREE.WebGLRenderer', 'new THREE.PerspectiveCamera',
  'brainMeshVertices', 'brainWireVertices', 'ResizeObserver', 'IntersectionObserver',
  'renderer.dispose()', 'webglcontextlost', 'webglcontextrestored',
  'prefers-reduced-motion',
]) assert.ok(renderer.includes(marker), `missing 3D renderer safeguard: ${marker}`);
assert.ok(renderer.includes("document.addEventListener('visibilitychange', onVisibilityChange)"));
assert.ok(renderer.includes("document.removeEventListener('visibilitychange', onVisibilityChange)"));
assert.ok(renderer.includes("cancelAnimationFrame(frame)"));
assert.ok(renderer.includes("if (!running || !visible) return;"));
assert.ok(geometry.includes('brainMeshVertices') && geometry.includes('brainWireVertices'));

// The global molecular background is mounted once at the application root.
assert.match(rootLayout, /<RadarMolecularBackground\s*\/>/);
assert.doesNotMatch(shell, /RadarMolecularBackground/);
assert.match(rootLayout, /bg-transparent/);
assert.match(rootLayout, /relative z-\\[1\\]/);
assert.match(navigationStyles, /background:\\s*color-mix\\(in srgb, var\\(--paper\\) 82%, transparent\\)/);
assert.match(navigationStyles, /backdrop-filter:\\s*blur\\(18px\\)/);
assert.doesNotMatch(shell, /DimbCosmicBackground/);
assert.match(backgroundStyles, /position:\s*fixed/);
assert.match(backgroundStyles, /pointer-events:\s*none/);
assert.match(background, /prefers-reduced-motion/);
assert.match(background, /visibilitychange/);

// Only the visual renderer is swapped; page structure and route ownership stay intact.
assert.match(page, /<DimbBrainOpener\s*\/>/);
assert.match(page, /<DimbPodcast\s*\/>/);
assert.match(page, /path: "\/radarmusic\/podcast"/);

console.log('podcast neural brain contract passed: Matrix Three.js renderer in the hero, root-mounted global molecular background separate, lifecycle and page structure intact');
