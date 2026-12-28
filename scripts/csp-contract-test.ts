import assert from "node:assert/strict";
import {
  normalizePublicMediaOrigin,
  publicImageOrigins,
  publicImageRemotePattern,
  staticPublicImageOrigins,
} from "@/lib/public-media-origin";
import { buildCspReportOnlyHeader, buildScriptSrcDirective } from "@/lib/csp";

const r2Origin = "https://pub-example.r2.dev";
const productionScripts = buildScriptSrcDirective("production");
assert.equal(productionScripts.includes("'unsafe-eval'"), false);
assert.equal(buildScriptSrcDirective("development").includes("'unsafe-eval'"), true);
assert.equal(productionScripts.includes("https://va.vercel-scripts.com"), false);
assert.equal(productionScripts.includes("https://www.googletagmanager.com"), true);
assert.equal(productionScripts.includes("https://static.cloudflareinsights.com"), true);
assert.equal(productionScripts.includes("https://tracker.metricool.com"), true);
assert.equal(productionScripts.includes("https://www.youtube.com"), true);

assert.equal(buildCspReportOnlyHeader({ environment: "production", enabled: true, reportUri: "https://csp.example.test/report" }), undefined);
assert.equal(buildCspReportOnlyHeader({ environment: "staging", enabled: false, reportUri: "https://csp.example.test/report" }), undefined);
assert.equal(buildCspReportOnlyHeader({ environment: "staging", enabled: true, reportUri: "http://csp.example.test/report" }), undefined);
assert.equal(buildCspReportOnlyHeader({ environment: "staging", enabled: true, reportUri: "not-a-url" }), undefined);
const stagingReportOnly = buildCspReportOnlyHeader({
  environment: "staging",
  enabled: true,
  reportUri: "https://csp.example.test/report",
});
assert.ok(stagingReportOnly);
assert.equal(stagingReportOnly.includes("script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://static.cloudflareinsights.com https://tracker.metricool.com https://www.youtube.com"), true);
assert.equal(stagingReportOnly.includes("img-src"), true);
assert.equal(stagingReportOnly.includes("https://tracker.metricool.com"), true);
assert.equal(stagingReportOnly.includes("report-uri https://csp.example.test/report"), true);

const origins = publicImageOrigins(`${r2Origin}/`);

assert.equal(normalizePublicMediaOrigin(`${r2Origin}/`), r2Origin);
assert.equal(normalizePublicMediaOrigin(undefined), undefined);
assert.equal(normalizePublicMediaOrigin(""), undefined);
assert.deepEqual(origins.slice(0, staticPublicImageOrigins.length), staticPublicImageOrigins);
const googleArticleImageOrigin = "https://lh7-rt.googleusercontent.com";
assert.equal(origins.includes(googleArticleImageOrigin), true, "published Google-hosted article media is allowed");
assert.deepEqual(publicImageRemotePattern(googleArticleImageOrigin), { protocol: "https", hostname: "lh7-rt.googleusercontent.com" });
assert.equal(origins.filter((origin) => origin === r2Origin).length, 1);
assert.equal(origins.some((origin) => origin.includes("*.r2.dev")), false);
assert.equal(origins.some((origin) => origin.includes("r2.cloudflarestorage.com")), false);

const pattern = publicImageRemotePattern(r2Origin);
assert.deepEqual(pattern, { protocol: "https", hostname: "pub-example.r2.dev" });

for (const invalid of [
  "http://pub-example.r2.dev",
  "https://user:pass@pub-example.r2.dev",
  "https://pub-example.r2.dev/path",
  "https://pub-example.r2.dev/?token=secret",
  "not-a-url",
]) {
  assert.throws(() => normalizePublicMediaOrigin(invalid), /R2_PUBLIC_BASE_URL/);
}

console.log({
  validation: "PASS",
  staticOrigins: staticPublicImageOrigins.length,
  configuredR2Origin: r2Origin,
  wildcardRejected: true,
  privateEndpointRejected: true,
  malformedRejected: true,
});
