-- Track whether accent_color was derived automatically from artwork
-- ('auto') or chosen manually by an editor ('manual').
-- Manual colours must never be silently overwritten by artwork syncs
-- or unrelated saves; auto colours refresh when artwork changes.
-- Additive + idempotent: the runtime ensure-table helpers in
-- release-links-d1.ts / release-links.ts also add this column when
-- missing, so this migration is safe to apply before or after deploy.
ALTER TABLE release_links ADD COLUMN accent_source TEXT NOT NULL DEFAULT 'auto';
