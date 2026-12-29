import assert from "node:assert/strict";
import { foundryProducts, getFoundryProduct } from "../src/lib/foundry-catalog";

assert.equal(foundryProducts.length, 5, "Foundry should list the five approved launch products");
assert.deepEqual(
  foundryProducts.map((product) => product.slug),
  ["radarsite", "radarmatrix", "cineman", "radarme", "dumb"],
  "Foundry product order and slugs should remain stable",
);
assert.equal(getFoundryProduct("radarsite")?.destination, "https://remradar.com");
assert.equal(getFoundryProduct("radarmatrix")?.status, "PRIVATE PREVIEW");
assert.equal(getFoundryProduct("unknown-product"), undefined);
assert.ok(
  foundryProducts.every((product) => product.features.length >= 3 && product.platforms.length >= 1),
  "Every product file needs capabilities and supported surfaces",
);
assert.ok(
  foundryProducts.filter((product) => product.status !== "LIVE").every((product) => !product.destination),
  "Unverified products must not expose invented public download destinations",
);

console.log("REM Foundry catalogue contract passed.");
