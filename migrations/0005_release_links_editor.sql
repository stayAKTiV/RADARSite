-- Editorial metadata for the Release Management Studio. Existing rows are retained.
ALTER TABLE release_links ADD COLUMN description TEXT NOT NULL DEFAULT '';
ALTER TABLE release_links ADD COLUMN featured_artists TEXT NOT NULL DEFAULT '[]';
ALTER TABLE release_links ADD COLUMN panel_background TEXT NOT NULL DEFAULT '';
