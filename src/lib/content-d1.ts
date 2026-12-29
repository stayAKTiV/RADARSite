/**
 * D1 (SQLite) persistence for the studio CMS content store and media registry.
 *
 * The Cloudflare Worker runs with DATABASE_PROVIDER=d1 and a `RADAR_DB` binding,
 * where `databaseSql()` (the Neon/Postgres client) is intentionally unavailable.
 * These helpers mirror the Postgres queries in `content-server.ts` using
 * SQLite-compatible SQL so studio saves work on the Worker without Neon.
 */
import { d1All, d1First, d1Run } from "@/lib/d1-database";
import type { ContentMediaRecord } from "@/lib/content-server";
import type { ContentMediaRelationship } from "@/lib/media-relationships";

let tablesReady: Promise<void> | null = null;

export async function ensureD1ContentTables(): Promise<void> {
  if (!tablesReady) {
    tablesReady = (async () => {
      await d1Run("CREATE TABLE IF NOT EXISTS studio_content (id INTEGER PRIMARY KEY, content TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
      await d1Run("CREATE TABLE IF NOT EXISTS content_media (id TEXT PRIMARY KEY, content_id TEXT, source_provider TEXT, source_url TEXT, source_id TEXT, original_filename TEXT, mime_type TEXT, file_size INTEGER, width INTEGER, height INTEGER, storage_provider TEXT NOT NULL, storage_bucket TEXT NOT NULL, storage_key TEXT NOT NULL UNIQUE, delivery_url TEXT, checksum TEXT, migration_status TEXT NOT NULL, provenance TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
      await d1Run("CREATE TABLE IF NOT EXISTS content_media_relationships (id TEXT PRIMARY KEY, media_id TEXT NOT NULL, content_key TEXT NOT NULL, content_source_provider TEXT, content_source_id TEXT, role TEXT NOT NULL, placement_index INTEGER, source_locator TEXT, migration_run_id TEXT NOT NULL, provenance TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
      await d1Run("CREATE UNIQUE INDEX IF NOT EXISTS content_media_relationships_identity_idx ON content_media_relationships (media_id, content_key, role, COALESCE(placement_index, -1))");
      await d1Run("CREATE UNIQUE INDEX IF NOT EXISTS content_media_relationships_featured_idx ON content_media_relationships (content_key) WHERE role = 'featured'");
    })().catch((error) => {
      tablesReady = null;
      throw error;
    });
  }
  return tablesReady;
}

function parseJson(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try { return JSON.parse(value); } catch { return {}; }
}

export async function d1ReadContentRow(): Promise<unknown | null> {
  await ensureD1ContentTables();
  const row = await d1First<{ content: unknown }>("SELECT content FROM studio_content WHERE id = 1 LIMIT 1");
  if (!row) return null;
  return parseJson(row.content);
}

export async function d1WriteContent(content: unknown): Promise<void> {
  await ensureD1ContentTables();
  await d1Run(
    "INSERT INTO studio_content (id, content, updated_at) VALUES (1, ?, strftime('%Y-%m-%dT%H:%M:%fZ','now')) ON CONFLICT (id) DO UPDATE SET content = excluded.content, updated_at = excluded.updated_at",
    JSON.stringify(content),
  );
}

export async function d1InsertContentIfAbsent(content: unknown): Promise<boolean> {
  await ensureD1ContentTables();
  const existing = await d1First<{ id: number }>("SELECT id FROM studio_content WHERE id = 1 LIMIT 1");
  if (existing) return false;
  await d1Run("INSERT INTO studio_content (id, content, updated_at) VALUES (1, ?, strftime('%Y-%m-%dT%H:%M:%fZ','now'))", JSON.stringify(content));
  return true;
}

export async function d1UpdateContentIfUnchanged(revision: unknown, content: unknown): Promise<boolean> {
  await ensureD1ContentTables();
  const row = await d1First<{ content: unknown }>("SELECT content FROM studio_content WHERE id = 1 LIMIT 1");
  if (!row) return false;
  const current = parseJson(row.content);
  if (JSON.stringify(current) !== JSON.stringify(revision)) return false;
  await d1Run("UPDATE studio_content SET content = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = 1", JSON.stringify(content));
  return true;
}

export async function d1UpsertMediaRecord(record: ContentMediaRecord): Promise<ContentMediaRecord> {
  await ensureD1ContentTables();
  await d1Run(
    "INSERT INTO content_media (id, content_id, source_provider, source_url, source_id, original_filename, mime_type, file_size, width, height, storage_provider, storage_bucket, storage_key, delivery_url, checksum, migration_status, provenance, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ','now')) ON CONFLICT (id) DO UPDATE SET content_id = excluded.content_id, source_provider = excluded.source_provider, source_url = excluded.source_url, source_id = excluded.source_id, original_filename = excluded.original_filename, mime_type = excluded.mime_type, file_size = excluded.file_size, width = excluded.width, height = excluded.height, storage_provider = excluded.storage_provider, storage_bucket = excluded.storage_bucket, storage_key = excluded.storage_key, delivery_url = excluded.delivery_url, checksum = excluded.checksum, migration_status = excluded.migration_status, provenance = excluded.provenance, updated_at = excluded.updated_at",
    record.id,
    record.contentId || null,
    record.sourceProvider || null,
    record.sourceUrl || null,
    record.sourceId || null,
    record.originalFilename || null,
    record.mimeType || null,
    record.fileSize ?? null,
    record.width ?? null,
    record.height ?? null,
    record.storageProvider,
    record.storageBucket,
    record.storageKey,
    record.deliveryUrl || null,
    record.checksum || null,
    record.migrationStatus,
    JSON.stringify(record.provenance || {}),
  );
  return record;
}

export async function d1DeleteMediaRecord(id: string): Promise<void> {
  await ensureD1ContentTables();
  await d1Run("DELETE FROM content_media WHERE id = ?", id);
}

export async function d1CountMediaRecords(): Promise<number> {
  await ensureD1ContentTables();
  const row = await d1First<{ count: number }>("SELECT count(*) AS count FROM content_media");
  return Number(row?.count || 0);
}

export async function d1UpsertMediaRelationship(record: ContentMediaRelationship): Promise<ContentMediaRelationship> {
  await ensureD1ContentTables();
  await d1Run(
    "INSERT INTO content_media_relationships (id, media_id, content_key, content_source_provider, content_source_id, role, placement_index, source_locator, migration_run_id, provenance, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ','now')) ON CONFLICT (id) DO UPDATE SET media_id = excluded.media_id, content_key = excluded.content_key, content_source_provider = excluded.content_source_provider, content_source_id = excluded.content_source_id, role = excluded.role, placement_index = excluded.placement_index, source_locator = excluded.source_locator, migration_run_id = excluded.migration_run_id, provenance = excluded.provenance, updated_at = excluded.updated_at",
    record.id,
    record.mediaId,
    record.contentKey,
    record.contentSourceProvider || null,
    record.contentSourceId || null,
    record.role,
    record.placementIndex ?? null,
    record.sourceLocator || null,
    record.migrationRunId,
    JSON.stringify(record.provenance || {}),
  );
  return record;
}

export async function d1DeleteMediaRelationship(id: string): Promise<void> {
  await ensureD1ContentTables();
  await d1Run("DELETE FROM content_media_relationships WHERE id = ?", id);
}

export async function d1DeleteMediaRelationshipsByRun(migrationRunId: string): Promise<void> {
  await ensureD1ContentTables();
  await d1Run("DELETE FROM content_media_relationships WHERE migration_run_id = ?", migrationRunId);
}

export async function d1ListMediaRelationshipsByContent(contentKey: string): Promise<ContentMediaRelationship[]> {
  await ensureD1ContentTables();
  const rows = await d1All<Record<string, unknown>>(
    'SELECT id, media_id AS "mediaId", content_key AS "contentKey", content_source_provider AS "contentSourceProvider", content_source_id AS "contentSourceId", role, placement_index AS "placementIndex", source_locator AS "sourceLocator", migration_run_id AS "migrationRunId", provenance FROM content_media_relationships WHERE content_key = ? ORDER BY CASE WHEN role = \'featured\' THEN 0 ELSE 1 END, placement_index IS NULL, placement_index, id',
    contentKey,
  );
  return rows.map((row) => ({ ...(row as unknown as ContentMediaRelationship), provenance: parseJson(row.provenance) as Record<string, unknown> }));
}

export async function d1HydrateMediaRows(): Promise<Array<{ contentKey: string; role: string; placementIndex: number | null; sourceUrl: string | null; deliveryUrl: string }>> {
  await ensureD1ContentTables();
  return await d1All<{ contentKey: string; role: string; placementIndex: number | null; sourceUrl: string | null; deliveryUrl: string }>(
    'SELECT r.content_key AS "contentKey", r.role, r.placement_index AS "placementIndex", m.source_url AS "sourceUrl", m.delivery_url AS "deliveryUrl" FROM content_media_relationships r JOIN content_media m ON m.id = r.media_id WHERE m.delivery_url IS NOT NULL AND m.delivery_url <> \'\' AND m.migration_status = \'migrated\' ORDER BY r.content_key, CASE WHEN r.role = \'featured\' THEN 0 ELSE 1 END, r.placement_index IS NULL, r.placement_index, r.id',
  );
}
