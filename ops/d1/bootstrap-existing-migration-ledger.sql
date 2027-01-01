-- ONE-TIME D1 migration-ledger bootstrap for the existing radarsite-studio database.
--
-- Run ONLY after verifying the live schema still has the three columns added
-- by 0005_release_links_editor.sql: description, featured_artists and
-- panel_background. The remote D1 database has those columns but no
-- d1_migrations bookkeeping table.
--
-- 0001, 0003 and 0004 use CREATE TABLE/INDEX IF NOT EXISTS and are deliberately
-- left unmarked so Wrangler can safely replay them and ensure their indexes.
-- 0002_invoices.sql and 0006_release_artwork_accent_color.sql are also left
-- pending because their target objects are absent remotely.
-- 0007_scale_hardening.sql is the new scale migration and must remain pending.
--
-- After this file is applied once, run:
--   npx wrangler d1 migrations list radarsite-studio --remote
--   npx wrangler d1 migrations apply radarsite-studio --remote
--
-- Wrangler's bookkeeping schema (kept in sync with Cloudflare's applyD1Migrations).
CREATE TABLE IF NOT EXISTS d1_migrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE,
  applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- 0005 contains non-idempotent ALTER TABLE ADD COLUMN statements. Its three
-- columns already exist, so record only this migration as applied.
INSERT OR IGNORE INTO d1_migrations (name)
VALUES ('0005_release_links_editor.sql');
