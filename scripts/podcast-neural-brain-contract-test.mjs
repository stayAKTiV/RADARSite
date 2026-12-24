import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const background = read("../src/components/marketing/DimbCosmicBackground.tsx");
const styles = read("../src/components/marketing/DimbCosmicBackground.module.css");
const renderer = read("../src/components/marketing/neural-brain/NeuralBrain3D.tsx");
const geometry = read("../src/components/marketing/neural-brain/brainData.js");
const page = read("../src/app/(marketing)/radarmusic/podcast/page.tsx");
const shell = read("../src/components/marketing/MarketingLayoutShell.tsx");

// The podcast's existing slot must use the Matrix 3D renderer, not the old Framer canvas.
assert.match(background, /import NeuralBrain3D from \"\.\/neural-brain\/NeuralBrain3D\"/);
assert.doesNotMatch(background, /NeuralBrainCore|framerShim/);
for (const obsolete of [
  "../src/components/marketing/neural-brain/NeuralBrainCore.js",
  "../src/components/marketing/neural-brain/NeuralBrainCore.d.ts",
  "../src/components/marketing/neural-brain/framerShim.js",
]) assert.equal(existsSync(new URL(obsolete, import.meta.url)), false, `obsolete Framer renderer remains: ${obsolete}`);

// Preserve the podcast-specific composition and visual palette.
for (const marker of [
  'brainScale={1.35}', 'autoRotationSpeed={0.018}', 'pulseInterval={5.8}',
  'backgroundParticleCount={88}', 'backgroundColor=\"#050505\"',
  'particleColor=\"#D9DEE8\"', 'meshColor=\"#D8A8B0\"',
]) assert.ok(background.includes(marker), `missing podcast brain setting: ${marker}`);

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
assert.match(styles, /\.radar-neural-3d/);
assert.match(styles, /\.radar-neural-webgl/);

// Only the visual renderer is swapped; page structure and route ownership stay intact.
assert.match(page, /<DimbBrainOpener\s*\/>/);
assert.match(page, /<DimbPodcast\s*\/>/);
assert.match(page, /path: \"\/radarmusic\/podcast\"/);
assert.match(shell, /pathname === \"\/radarmusic\/podcast\"/);
assert.match(shell, /<DimbCosmicBackground\s*\/>/);

console.log('podcast neural brain contract passed: Matrix Three.js renderer, attributed geometry, visual tokens, lifecycle and unchanged page structure');
