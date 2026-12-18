CREATE TABLE IF NOT EXISTS invoices (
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
);

CREATE INDEX IF NOT EXISTS invoices_email_idx ON invoices (customer_email);
CREATE INDEX IF NOT EXISTS invoices_status_idx ON invoices (status);
