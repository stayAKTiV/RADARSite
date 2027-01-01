-- ONE-TIME D1 migration-ledger bootstrap for the existing radarsite-studio database.
--
-- Run ONLY after verifying the live schema matches these already-present
-- migrations. The current remote D1 database has the tables/columns created
-- by 0001, 0003, 0004 and 0005, but no d1_migrations bookkeeping table.
--
-- Do NOT add 0002_invoices.sql or 0006_release_artwork_accent_color.sql here:
-- those objects are absent remotely and must be applied by Wrangler.
-- Do NOT add 0007_scale_hardening.sql here; it is the new migration.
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

INSERT OR IGNORE INTO d1_migrations (name) VALUES
  ('0001_studio_settings.sql'),
  ('0003_release_links.sql'),
  ('0004_content_routing_d1.sql'),
  ('0005_release_links_editor.sql');
