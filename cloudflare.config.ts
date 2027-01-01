import { bindings, defineConfig, defineWorker, exports as cfExports } from "cf/config";
import { createWorkersCacheConfig } from "@vinext/cloudflare/cache/config";

// Response caching is served by Cloudflare's Workers Cache on the
// VinextCachedResponse entrypoint. This replaces the Workers Response Store,
// whose SQLite Durable Object ("CacheMetadata") counted every cache write
// against the account-wide 100,000 rows_written/day Free-tier limit and
// blocked all Durable Object requests once it was exhausted.
//
// createWorkersCacheConfig() declares the cached/uncached response entrypoints
// and the version-metadata binding, and disables caching on the default
// entrypoint. It creates no Durable Object and no R2 cache-bodies bucket.
// See docs/durable-objects-quota-fix-2026-11-29.md.
const cache = await createWorkersCacheConfig();

export default defineConfig({
  worker: defineWorker({
    ...cache,
    // The pinned cf/config API expresses the legacy deleted_classes migration
    // as a Durable Object lifecycle tombstone. This retires the previously
    // deployed CacheMetadata namespace without reintroducing the class.
    exports: {
      ...cache.exports,
      CacheMetadata: cfExports.durableObject({ state: "deleted" }),
    },
    name: process.env.REM_FOUNDRY_DEPLOY === "1" ? "rem-foundry" : "radarsite-staging",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-10-28",
    compatibilityFlags: ["nodejs_compat"],
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ...cache.env,
      ASSETS: bindings.assets(),
      RADARSITE_MEDIA: bindings.r2({ name: "radarsite-media" }),
      RADARSITE_R2_TRANSPORT: bindings.text("native"),
      RADAR_DB: bindings.d1({ name: "radarsite-studio" }),
      DATABASE_PROVIDER: bindings.text("d1"),
    },
  }),
});
