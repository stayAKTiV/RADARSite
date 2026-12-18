import { d1First, d1Run, isD1DatabaseConfigured } from "@/lib/d1-database";

const FLW_BASE = "https://api.flutterwave.com/v3";
const CURRENCY = "USD";

export class FlutterwaveNotConfiguredError extends Error {}

export type Invoice = {
  id: string;
  number: string;
  serviceSlug: string;
  serviceName: string;
  amountCents: number;
  currency: string;
  customerName: string;
  customerEmail: string;
  note: string;
  status: "pending" | "paid" | "failed" | "cancelled";
  txRef: string;
  flwTxId: string | null;
  checkoutUrl: string;
  createdAt: string;
  paidAt: string | null;
};

type FlutterwaveRow = {
  id: string;
  number: string;
  service_slug: string;
  service_name: string;
  amount_cents: number;
  currency: string;
  customer_name: string;
  customer_email: string;
  note: string;
  status: string;
  tx_ref: string;
  flw_tx_id: string | null;
  checkout_url: string;
  created_at: string;
  paid_at: string | null;
};

function fromRow(row: FlutterwaveRow): Invoice {
  return {
    id: row.id,
    number: row.number,
    serviceSlug: row.service_slug,
    serviceName: row.service_name,
    amountCents: row.amount_cents,
    currency: row.currency,
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    note: row.note,
    status: row.status as Invoice["status"],
    txRef: row.tx_ref,
    flwTxId: row.flw_tx_id,
    checkoutUrl: row.checkout_url,
    createdAt: row.created_at,
    paidAt: row.paid_at,
  };
}

export function flutterwaveConfigured() {
  return Boolean(process.env.FLW_SECRET_KEY?.trim());
}

function secretKey() {
  const key = process.env.FLW_SECRET_KEY?.trim();
  if (!key) throw new FlutterwaveNotConfiguredError("FLW_SECRET_KEY is not configured");
  return key;
}

function authHeaders() {
  return { Authorization: `Bearer ${secretKey()}`, "Content-Type": "application/json" };
}

export async function ensureInvoicesTable() {
  if (!isD1DatabaseConfigured()) throw new Error("DATABASE_PROVIDER=d1 is required for invoices");
  await d1Run(
    `CREATE TABLE IF NOT EXISTS invoices (
      id TEXT PRIMARY KEY,
      number TEXT NOT NULL UNIQUE,
      service_slug TEXT NOT NULL,
      service_name TEXT NOT NULL,
      amount_cents INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'USD',
      customer_name TEXT NOT NULL DEFAULT '',
      customer_email TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      tx_ref TEXT NOT NULL UNIQUE,
      flw_tx_id TEXT,
      checkout_url TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      paid_at TEXT
    )`,
  );
}

function makeReference() {
  const now = new Date();
  const ymd = now.toISOString().slice(0, 10).replace(/-/g, "");
  const random = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `RADAR-${ymd}-${random}`;
}

export type CreateInvoiceInput = {
  serviceSlug: string;
  serviceName: string;
  amountCents: number;
  currency?: string;
  customerName: string;
  customerEmail: string;
  note?: string;
  /** Base URL of the invoice page; the invoice id is appended. */
  redirectBaseUrl: string;
};

export async function createInvoice(input: CreateInvoiceInput): Promise<{ invoice: Invoice; checkoutUrl: string }> {
  await ensureInvoicesTable();
  const id = `inv_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;
  const number = makeReference();
  const txRef = `${number}-${id.slice(4, 10)}`;
  const now = new Date().toISOString();

  await d1Run(
    `INSERT INTO invoices (id, number, service_slug, service_name, amount_cents, currency, customer_name, customer_email, note, status, tx_ref, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
    id,
    number,
    input.serviceSlug,
    input.serviceName,
    input.amountCents,
    input.currency || CURRENCY,
    input.customerName,
    input.customerEmail,
    input.note || "",
    txRef,
    now,
  );

  if (!flutterwaveConfigured()) {
    throw new FlutterwaveNotConfiguredError("FLW_SECRET_KEY is not configured");
  }

  const response = await fetch(`${FLW_BASE}/payments`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      tx_ref: txRef,
      amount: input.amountCents / 100,
      currency: input.currency || CURRENCY,
      redirect_url: `${input.redirectBaseUrl.replace(/\/$/, "")}/${id}`,
      customer: { email: input.customerEmail, name: input.customerName },
      customizations: {
        title: "RADARCharts",
        description: input.serviceName,
      },
      meta: { invoice_id: id, invoice_number: number, service: input.serviceSlug },
    }),
  });

  const payload = await response.json().catch(() => null) as
    | { status?: string; message?: string; data?: { link?: string } }
    | null;

  if (!response.ok || payload?.status !== "success" || !payload.data?.link) {
    await d1Run("UPDATE invoices SET status = 'failed' WHERE id = ?", id);
    throw new Error(payload?.message || `Flutterwave checkout failed (${response.status})`);
  }

  const checkoutUrl = payload.data.link;
  await d1Run("UPDATE invoices SET checkout_url = ? WHERE id = ?", checkoutUrl, id);

  const invoice = await getInvoice(id);
  if (!invoice) throw new Error("Invoice was not persisted");
  return { invoice, checkoutUrl };
}

export async function getInvoice(id: string): Promise<Invoice | null> {
  await ensureInvoicesTable();
  const row = await d1First<FlutterwaveRow>("SELECT * FROM invoices WHERE id = ? LIMIT 1", id);
  return row ? fromRow(row) : null;
}

export async function getInvoiceByTxRef(txRef: string): Promise<Invoice | null> {
  await ensureInvoicesTable();
  const row = await d1First<FlutterwaveRow>("SELECT * FROM invoices WHERE tx_ref = ? LIMIT 1", txRef);
  return row ? fromRow(row) : null;
}

type VerifyPayload = {
  status?: string;
  message?: string;
  data?: { id?: number | string; status?: string; amount?: number; currency?: string; tx_ref?: string };
};

export async function verifyTransaction(transactionId: string): Promise<VerifyPayload> {
  const response = await fetch(`${FLW_BASE}/transactions/${encodeURIComponent(transactionId)}/verify`, {
    headers: { Authorization: `Bearer ${secretKey()}` },
  });
  const payload = await response.json().catch(() => null) as VerifyPayload | null;
  if (!response.ok || !payload) {
    throw new Error(payload?.message || `Flutterwave verification failed (${response.status})`);
  }
  return payload;
}

export async function markInvoicePaid(invoice: Invoice, flwTxId: string) {
  const now = new Date().toISOString();
  await d1Run(
    "UPDATE invoices SET status = 'paid', flw_tx_id = ?, paid_at = ? WHERE id = ?",
    flwTxId,
    now,
    invoice.id,
  );
  return getInvoice(invoice.id);
}

export function invoiceAmount(invoice: Invoice) {
  return (invoice.amountCents / 100).toFixed(2);
}
