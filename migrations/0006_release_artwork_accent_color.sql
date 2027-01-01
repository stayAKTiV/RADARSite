-- Persist the curator-selected release artwork accent without changing backdrop artwork.
ALTER TABLE release_links ADD COLUMN accent_color TEXT NOT NULL DEFAULT '';
