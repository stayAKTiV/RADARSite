import { NextRequest, NextResponse } from "next/server";
import { isSameOriginMutation, rateLimitDurable } from "@/lib/request-security";
import { getCatalogItem } from "@/lib/rate-card-catalog";
import {
  createInvoice,
  flutterwaveConfigured,
  FlutterwaveNotConfiguredError,
} from "@/lib/flutterwave";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 16 * 1024;

function json(data: unknown, init?: ResponseInit) {
  const response = NextResponse.json(data, init);
  response.headers.set("Cache-Control", "no-store, max-age=0");
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function POST(request: NextRequest) {
  if (!isSameOriginMutation(request)) {
    return json({ error: "Cross-origin mutation rejected" }, { status: 403 });
  }

  const limited = await rateLimitDurable(request, "flutterwave-checkout", 10, { failClosed: true });
  if (!limited.allowed) {
    return json({ error: "Too many checkout requests. Try again shortly." }, {
      status: 429,
      headers: { "Retry-After": String(limited.retryAfter) },
    });
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > MAX_BODY_BYTES) {
    return json({ error: "Request is too large" }, { status: 413 });
  }

  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") {
    return json({ error: "A valid JSON body is required" }, { status: 400 });
  }

  const slug = text(body.service, 80);
  const item = getCatalogItem(slug);
  if (!item) {
    return json({ error: "Choose a service from the rate card." }, { status: 400 });
  }
  if (item.amountCents === null) {
    return json({
      error: "This service is quoted after scoping. Send the brief — RADARCharts will price it before payment is requested.",
      quoteOnly: true,
    }, { status: 400 });
  }

  const name = text(body.name, 120);
  const email = text(body.email, 180);
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: "A name and a valid email address are required for the invoice." }, { status: 400 });
  }

  if (!flutterwaveConfigured()) {
    return json({ error: "Payments are not enabled yet — the Flutterwave secret key is missing." }, { status: 503 });
  }

  try {
    const origin = new URL(request.url).origin;
    const { invoice, checkoutUrl } = await createInvoice({
      serviceSlug: item.slug,
      serviceName: item.name,
      amountCents: item.amountCents,
      customerName: name,
      customerEmail: email,
      note: text(body.note, 600),
      redirectBaseUrl: `${origin}/invoice`,
    });
    return json({ invoice, checkoutUrl }, { status: 201 });
  } catch (error) {
    if (error instanceof FlutterwaveNotConfiguredError) {
      return json({ error: "Payments are not enabled yet." }, { status: 503 });
    }
    return json({ error: error instanceof Error ? error.message : "Checkout failed" }, { status: 502 });
  }
}
