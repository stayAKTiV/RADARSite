import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { resetD1DatabaseForTests, setD1DatabaseForTests } from "@/lib/d1-database";
import { getClientAddress, pruneExpiredRateLimits, rateLimitDurable } from "@/lib/request-security";

const originalProvider = process.env.DATABASE_PROVIDER;
process.env.DATABASE_PROVIDER = "d1";

const request = new NextRequest("https://remradar.com/api/test", {
  headers: { "cf-connecting-ip": "203.0.113.17" },
});
assert.equal(getClientAddress(request), "203.0.113.17");

const unknownRequest = new NextRequest("https://remradar.com/api/test", {
  headers: { "cf-connecting-ip": "not-an-ip" },
});
assert.equal(getClientAddress(unknownRequest), "unknown");

const counts = new Map<string, number>();
let capturedBucketKey = "";
let counterQueries = 0;
const fakeDatabase = {
  prepare(sql: string) {
    return {
      bind(bucketKey: string, windowStart: number) {
        const key = `${bucketKey}:${windowStart}`;
        capturedBucketKey = bucketKey;
        return {
          async run() {
            if (sql.startsWith("DELETE")) return { meta: { changes: 0 } };
            return {};
          },
          async first() {
            if (sql.startsWith("INSERT")) {
              counterQueries += 1;
              counts.set(key, (counts.get(key) || 0) + 1);
            }
            return { count: counts.get(key) || 0 };
          },
        };
      },
    };
  },
};
setD1DatabaseForTests(fakeDatabase as never);

const first = await rateLimitDurable(request, "contract", 1, { failClosed: true });
const second = await rateLimitDurable(request, "contract", 1, { failClosed: true });
assert.equal(first.allowed, true);
assert.equal(second.allowed, false);
assert.equal(counterQueries, 2);
assert.ok(capturedBucketKey.startsWith("contract:"));
assert.ok(!capturedBucketKey.includes("203.0.113.17"));
const expectedDigest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("203.0.113.17"));
const expectedHash = Array.from(new Uint8Array(expectedDigest), (byte) => byte.toString(16).padStart(2, "0")).join("");
assert.equal(capturedBucketKey, `contract:${expectedHash}`);

const unknown = await rateLimitDurable(unknownRequest, "unknown-client", 1, { failClosed: true });
assert.equal(unknown.allowed, false);

const failingDatabase = {
  prepare() {
    return {
      bind() {
        return {
          async run() { throw new Error("simulated D1 outage"); },
          async first() { throw new Error("simulated D1 outage"); },
        };
      },
    };
  },
};
setD1DatabaseForTests(failingDatabase as never);
const closed = await rateLimitDurable(request, "db-failure-closed", 1, { failClosed: true });
const open = await rateLimitDurable(request, "db-failure-open", 1);
assert.equal(closed.allowed, false);
assert.equal(open.allowed, true);

let cleanupSql = "";
let cleanupCutoff = 0;
setD1DatabaseForTests({
  prepare(sql: string) {
    cleanupSql = sql;
    return {
      bind(cutoff: number) {
        cleanupCutoff = cutoff;
        return { async run() { return { meta: { changes: 7 } }; } };
      },
    };
  },
} as never);
const pruned = await pruneExpiredRateLimits(3600);
assert.equal(pruned, 7);
assert.ok(cleanupSql.includes("DELETE FROM edge_rate_limits WHERE window_start < ?"));
assert.ok(cleanupCutoff > 0);

resetD1DatabaseForTests();
if (originalProvider === undefined) delete process.env.DATABASE_PROVIDER;
else process.env.DATABASE_PROVIDER = originalProvider;

console.log("Request security contract passed: Cloudflare client IP, durable counters, unknown-client handling, and configurable D1 failure policy.");
