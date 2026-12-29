-- D1 schema for the studio CMS content store, media registry, article routing
-- ledger and Notion webhook dedupe. Mirrors the Postgres tables created at
-- runtime by content-server.ts, article-routing.ts and the Notion events route.

CREATE TABLE IF NOT EXISTS studio_content (
  id INTEGER PRIMARY KEY,
  content TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS content_media (
  id TEXT PRIMARY KEY,
  content_id TEXT,
  source_provider TEXT,
  source_url TEXT,
  source_id TEXT,
  original_filename TEXT,
  mime_type TEXT,
  file_size INTEGER,
  width INTEGER,
  height INTEGER,
  storage_provider TEXT NOT NULL,
  storage_bucket TEXT NOT NULL,
  storage_key TEXT NOT NULL UNIQUE,
  delivery_url TEXT,
  checksum TEXT,
  migration_status TEXT NOT NULL,
  provenance TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS content_media_relationships (
  id TEXT PRIMARY KEY,
  media_id TEXT NOT NULL,
  content_key TEXT NOT NULL,
  content_source_provider TEXT,
  content_source_id TEXT,
  role TEXT NOT NULL,
  placement_index INTEGER,
  source_locator TEXT,
  migration_run_id TEXT NOT NULL,
  provenance TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS content_media_relationships_identity_idx
  ON content_media_relationships (media_id, content_key, role, COALESCE(placement_index, -1));

CREATE UNIQUE INDEX IF NOT EXISTS content_media_relationships_featured_idx
  ON content_media_relationships (content_key) WHERE role = 'featured';

CREATE TABLE IF NOT EXISTS article_route_ledger (
  article_key TEXT NOT NULL,
  channel TEXT NOT NULL,
  status TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT NOT NULL DEFAULT '',
  target TEXT NOT NULL DEFAULT '',
  receipt TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  next_attempt_at TEXT NULL,
  PRIMARY KEY (article_key, channel)
);

CREATE TABLE IF NOT EXISTS article_route_event (
  id TEXT PRIMARY KEY,
  article_key TEXT NOT NULL,
  channel TEXT NOT NULL,
  status TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notion_webhook_event (
  id TEXT PRIMARY KEY,
  page_id TEXT NOT NULL DEFAULT '',
  outcome TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
