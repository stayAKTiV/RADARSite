import { NextRequest, NextResponse } from "next/server";

// Edge router (Next 16 `proxy` convention — replaces middleware.ts).
// Runs before every matched request on Cloudflare Workers via Vinext.
// Keep this O(1) and allocation-light: it sits on the hot path for
// every request, so no DB calls, no crypto, no body reads here.
// Durable per-IP rate limiting lives in src/lib/request-security.ts
// (called by the API routes that need it), backed by D1 when bound.

const APEX_HOSTS = new Set(["remradar.com", "www.remradar.com"]);

export function proxy(request: NextRequest) {
  const hostname = request.headers.get("host")?.split(":")[0]?.toLowerCase() ?? "";
  const { pathname } = request.nextUrl;

  // 1) Dedicated Foundry hostname serves the storefront at its root.
  if (hostname === "foundry.remradar.com" && pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/foundry";
    return NextResponse.rewrite(url);
  }

  // 2) Canonical host: www -> apex (308 preserves method/body for POSTs).
  if (hostname === "www.remradar.com") {
    const url = request.nextUrl.clone();
    url.hostname = "remradar.com";
    return NextResponse.redirect(url, 308);
  }

  // 3) Pass through with request-id for log correlation (no PII).
  const response = NextResponse.next();
  if (!request.headers.get("x-request-id")) {
    response.headers.set("x-request-id", crypto.randomUUID());
  }
  // Defence-in-depth on top of next.config.ts headers(): these survive
  // rewrites/redirects that bypass config headers on some edge paths.
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  if (APEX_HOSTS.has(hostname)) {
    response.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  return response;
}

export const config = {
  // Run on pages + API, skip static assets (already immutable-cached).
  matcher: ["/((?!_next/static|_next/image|favicon.ico|sw.js|.*\\.(?:png|jpg|jpeg|webp|svg|ico|woff2?|txt|xml)$).*)"],
};
