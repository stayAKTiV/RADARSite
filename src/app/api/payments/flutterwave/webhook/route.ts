import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { getInvoiceByTxRef, markInvoicePaid, verifyTransaction } from "@/lib/flutterwave";

export const dynamic = "force-dynamic";

function json(data: unknown, init?: ResponseInit) {
  const response = NextResponse.json(data, init);
  response.headers.set("Cache-Control", "no-store, max-age=0");
  return response;
}

function secretMatches(provided: string, expected: string) {
  const a = Buffer.from(provided || "", "utf8");
  const b = Buffer.from(expected || "", "utf8");
  if (!a.length || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

type WebhookBody = {
  event?: string;
  data?: { id?: number | string; tx_ref?: string; status?: string; amount?: number; currency?: string };
};

export async function POST(request: NextRequest) {
  const expected = process.env.FLW_SECRET_HASH?.trim();
  if (!expected) {
    return json({ error: "Webhook not configured" }, { status: 503 });
  }
  const provided = request.headers.get("verif-hash") || "";
  if (!secretMatches(provided, expected)) {
    return json({ error: "Invalid signature" }, { status: 401 });
  }

  const body = await request.json().catch(() => null) as WebhookBody | null;
  const txRef = body?.data?.tx_ref?.toString() || "";
  const txId = body?.data?.id?.toString() || "";
  if (!txRef || !txId) {
    return json({ received: true });
  }

  const invoice = await getInvoiceByTxRef(txRef);
  if (!invoice) {
    return json({ received: true });
  }
  if (invoice.status === "paid") {
    return json({ received: true, already: true });
  }

  try {
    // Never trust the webhook body's amount/status alone — re-verify with the API.
    const verified = await verifyTransaction(txId);
    const data = verified.data;
    const okStatus = verified.status === "success" && data?.status === "successful";
    const amountMatches = typeof data?.amount === "number"
      ? Math.round(data.amount * 100) === invoice.amountCents
      : false;
    const currencyMatches = (data?.currency || invoice.currency).toUpperCase() === invoice.currency.toUpperCase();

    if (okStatus && amountMatches && currencyMatches) {
      await markInvoicePaid(invoice, txId);
    }
    return json({ received: true });
  } catch (error) {
    // Non-200 asks Flutterwave to retry this delivery later.
    return json({ error: error instanceof Error ? error.message : "Verification failed" }, { status: 500 });
  }
}
