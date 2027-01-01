import { isIP } from "node:net";
import type { NextRequest } from "next/server";

const buckets = new Map<string, { count: number; resetAt: number }>();
const WINDOW_MS = 60_000;
const MAX_ENTRIES = 10_000;
const TRUSTED_PROXY_HOPS = Math.max(0, Number.parseInt(process.env.RADAR_TRUSTED_PROXY_HOPS || "0", 10) || 0);

function validAddress(value: string | null) {
  const address = value?.trim() || "";
  return address && isIP(address) ? address : "";
}

export function getClientAddress(request: NextRequest) {
  // When explicitly configured, honour only the declared trusted proxy chain.
  // Otherwise use Cloudflare's edge-provided client address; Cloudflare sets
  // CF-Connecting-IP for requests entering this Worker.
  if (TRUSTED_PROXY_HOPS > 0) {
    const chain = (request.headers.get("x-forwarded-for") || "")
      .split(",")
      .map((value) => validAddress(value))
      .filter(Boolean);
    if (chain.length) return chain[Math.max(0, chain.length - TRUSTED_PROXY_HOPS - 1)];
    const realIp = validAddress(request.headers.get("x-real-ip"));
    if (realIp) return realIp;
  }
  const cloudflareIp = validAddress(request.headers.get("cf-connecting-ip"));
  return cloudflareIp || "unknown";
}

export function rateLimit(request: NextRequest, scope: string, limit = 100) {
  const now = Date.now();
  const key = `${scope}:${getClientAddress(request)}`;
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    if (buckets.size >= MAX_ENTRIES) {
      for (const [entryKey, entry] of buckets) if (entry.resetAt <= now) buckets.delete(entryKey);
    }
    const next = { count: 1, resetAt: now + WINDOW_MS };
    buckets.set(key, next);
    return { allowed: true, remaining: limit - 1, retryAfter: 0 };
  }
  current.count += 1;
  return { allowed: current.count <= limit, remaining: Math.max(0, limit - current.count), retryAfter: Math.ceil((current.resetAt - now) / 1000) };
}

/**
 * Durable rate limit backed by D1 (`edge_rate_limits`, migration 0006).
 * The in-memory `rateLimit` above is per-isolate: on Cloudflare each
 * isolate has its own Map, so an attacker (or a retry storm) can get
 * `limit x isolates` requests. This async variant is the one to use on
 * write/auth/payment routes at scale. Local/non-D1 environments use the
 * in-memory limiter; production routes choose fail-open or fail-closed
 * behavior explicitly when D1 or its migration is unavailable.
 * Client keys are IPs from `getClientAddress`; never pass emails or tokens.
 */
export async function rateLimitDurable(
  request: NextRequest,
  scope: string,
  limit = 100,
  options: { failClosed?: boolean } = {},
): Promise<{ allowed: boolean; remaining: number; retryAfter: number }> {
  const { isD1DatabaseConfigured, getD1Database } = await import("@/lib/d1-database");
  // Local/non-D1 environments retain the in-memory limiter. In production,
  // critical routes can fail closed if D1 or its migration is unavailable.
  if (!isD1DatabaseConfigured()) return rateLimit(request, scope, limit);
  const deny = () => ({ allowed: false, remaining: 0, retryAfter: 60 });
  const client = getClientAddress(request);
  if (client === "unknown") return options.failClosed ? deny() : rateLimit(request, scope, limit);
  try {
    const db = await getD1Database();
    const windowStart = Math.floor(Date.now() / WINDOW_MS) * Math.floor(WINDOW_MS / 1000);
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(client));
    const clientHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
    const bucketKey = `${scope}:${clientHash}`;
    await db
      .prepare(
        "INSERT INTO edge_rate_limits (bucket_key, window_start, count) VALUES (?, ?, 1) " +
          "ON CONFLICT(bucket_key, window_start) DO UPDATE SET count = count + 1, updated_at = CURRENT_TIMESTAMP",
      )
      .bind(bucketKey, windowStart)
      .run();
    const row = await db
      .prepare("SELECT count FROM edge_rate_limits WHERE bucket_key = ? AND window_start = ? LIMIT 1")
      .bind(bucketKey, windowStart)
      .first<{ count: number }>();
    const count = row?.count ?? 1;
    const retryAfter = Math.max(0, Math.ceil((windowStart * 1000 + WINDOW_MS - Date.now()) / 1000));
    return { allowed: count <= limit, remaining: Math.max(0, limit - count), retryAfter };
  } catch {
    return options.failClosed ? deny() : rateLimit(request, scope, limit);
  }
}

/** Remove rate-limit buckets older than the retention window. Called by the
 * authenticated daily cache-maintenance endpoint after migration 0006 exists.
 */
export async function pruneExpiredRateLimits(retentionSeconds = 24 * 60 * 60): Promise<number> {
  const { isD1DatabaseConfigured, getD1Database } = await import("@/lib/d1-database");
  if (!isD1DatabaseConfigured()) return 0;
  const cutoff = Math.floor(Date.now() / 1000) - retentionSeconds;
  const db = await getD1Database();
  const result = await db
    .prepare("DELETE FROM edge_rate_limits WHERE window_start < ?")
    .bind(cutoff)
    .run() as { meta?: { changes?: number } };
  return result.meta?.changes ?? 0;
}

export function isSameOriginMutation(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin) {
    // Browsers always send Origin on cross-site state changes, so a request
    // that carries cookies but no Origin header is treated as untrusted.
    // Cookie-less non-browser clients remain allowed so scripted tooling
    // and contract tests keep working.
    return request.cookies.getAll().length === 0;
  }
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}
