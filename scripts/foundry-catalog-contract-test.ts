import assert from "node:assert/strict";
import { foundryProducts, getFoundryProduct } from "../src/lib/foundry-catalog";

assert.deepEqual(foundryProducts.map((product) => product.slug), ["remradar", "radarme", "recode", "ipman"]);
assert.equal(getFoundryProduct("recode")?.subtitle, "A mobile-IDE Compiler");
assert.equal(getFoundryProduct("ipman")?.platforms.includes("Android TV"), true);
assert.equal(getFoundryProduct("radarme")?.status, "IN DEVELOPMENT");
assert.equal(getFoundryProduct("unknown-product"), undefined);
assert.ok(foundryProducts.every((product) => product.features.length >= 3 && product.platforms.length >= 1));
assert.ok(foundryProducts.every((product) => product.repository && product.galleryImages));
assert.ok(foundryProducts.every((product) => !("packageUrl" in product)));
assert.ok(foundryProducts.every((product) => !product.releaseNote.includes("actions/runs/")));
assert.equal(getFoundryProduct("remradar")?.destination, "https://remradar.com");
console.log("REM Foundry application catalogue contract passed.");
