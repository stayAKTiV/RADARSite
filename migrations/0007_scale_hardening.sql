-- 0007_scale_hardening.sql
-- Scale + abuse-resistance indexes for the D1 (SQLite) primary store.
-- D1 is the production database (DATABASE_PROVIDER=d1, binding RADAR_DB).
-- Neon Postgres in src/lib/database.ts is now a legacy fallback only and
-- must never be the write path when D1 is configured (databaseSql() throws).
--
-- Why this matters at 1M users:
--  * Every hot lookup (slug, tx_ref, webhook id, invoice number) is an
--    indexed point query -- no full table scans as rows grow.
--  * List queries (release_links, content_media, ledger) are ordered by
--    indexed columns with LIMIT-ready indexes.
--  * Idempotency keys are UNIQUE so retried webhooks / publishes cannot
--    create duplicates under load or attack traffic.
--  * Rate-limit counters are durable in D1 (not per-isolate memory), so
--    limits hold across Worker isolates and regions.

-- release_links: slug is already UNIQUE; add status+date list index.
CREATE INDEX IF NOT EXISTS release_links_status_date_idx
  ON release_links (status, release_date DESC, updated_at DESC);
CREATE INDEX IF NOT EXISTS release_links_artist_idx
  ON release_links (artist_key, status);

-- artist_profiles: monitor loop scans by status + updated_at.
CREATE INDEX IF NOT EXISTS artist_profiles_status_idx
  ON artist_profiles (status, updated_at);

-- invoices: lookup by tx_ref / number / email already indexed in 0002;
-- add status+created_at for admin lists and reconciliation sweeps.
CREATE INDEX IF NOT EXISTS invoices_status_created_idx
  ON invoices (status, created_at DESC);

-- content_media: delivery + migration sweeps filter by status/provider.
CREATE INDEX IF NOT EXISTS content_media_status_idx
  ON content_media (migration_status, created_at DESC);
CREATE INDEX IF NOT EXISTS content_media_content_idx
  ON content_media (content_id, created_at DESC);

-- content_media_relationships: lookups by content_key / media_id.
CREATE INDEX IF NOT EXISTS content_media_rel_content_idx
  ON content_media_relationships (content_key, role, placement_index);
CREATE INDEX IF NOT EXISTS content_media_rel_media_idx
  ON content_media_relationships (media_id);

-- article_route_ledger: retry sweeps filter by status + next_attempt_at.
CREATE INDEX IF NOT EXISTS article_route_ledger_retry_idx
  ON article_route_ledger (status, next_attempt_at);
CREATE INDEX IF NOT EXISTS article_route_event_article_idx
  ON article_route_event (article_key, created_at DESC);

-- notion_webhook_event: dedupe point lookups (id is PK).
CREATE INDEX IF NOT EXISTS notion_webhook_page_idx
  ON notion_webhook_event (page_id, created_at DESC);

-- Durable edge rate-limit counters (used by src/lib/request-security.ts
-- when D1 is bound; falls back to in-memory only in local dev).
-- One row per (scope, client) bucket; expired rows are pruned by the
-- cache-maintenance cron. Never store PII beyond the hashed client key.
CREATE TABLE IF NOT EXISTS edge_rate_limits (
  bucket_key TEXT NOT NULL,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (bucket_key, window_start)
);
CREATE INDEX IF NOT EXISTS edge_rate_limits_window_idx
  ON edge_rate_limits (window_start);
