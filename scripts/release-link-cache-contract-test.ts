import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const route = await readFile("src/app/api/release-links/route.ts", "utf8");
const studio = await readFile("src/components/admin/ReleaseLinksStudio.tsx", "utf8");
const page = await readFile("src/app/[...cmsPath]/page.tsx", "utf8");

assert.match(page, /export const revalidate = 3600/);
assert.match(route, /revalidatePath\(\`\/\$\{saved\.slug\}\`\)/);
assert.match(route, /revalidatePath\(\`\/\$\{previousSlug\}\`\)/);
assert.match(route, /revalidatePath\("\/sitemap\.xml"\)/);
assert.match(studio, /previousSlug:originalSlug/);

console.log("Release-link cache contract passed: save invalidates the new slug, previous slug, and sitemap.");
