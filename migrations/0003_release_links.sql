CREATE TABLE IF NOT EXISTS release_links (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  artist TEXT NOT NULL,
  release_date TEXT NOT NULL,
  cover_image TEXT NOT NULL,
  source_url TEXT NOT NULL,
  source_title TEXT NOT NULL,
  platform_links TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'published',
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  artist_key TEXT,
  detected_by TEXT
);

CREATE INDEX IF NOT EXISTS release_links_updated_idx ON release_links (updated_at DESC);

CREATE TABLE IF NOT EXISTS artist_profiles (
  id TEXT PRIMARY KEY,
  artist_key TEXT NOT NULL,
  artist_name TEXT NOT NULL,
  platform TEXT NOT NULL,
  profile_url TEXT NOT NULL,
  profile_id TEXT NOT NULL DEFAULT '',
  monitor_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  last_seen_signature TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (artist_key, platform)
);
