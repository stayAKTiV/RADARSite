/**
 * D1 (SQLite) persistence for release links and the artist identity registry.
 *
 * The Cloudflare Worker runs with DATABASE_PROVIDER=d1 and a `RADAR_DB` binding,
 * where `databaseSql()` (the Neon/Postgres client) is intentionally unavailable.
 * These helpers mirror the Postgres queries in `release-links.ts` using
 * SQLite-compatible SQL, so the admin panel can save and list release links on
 * the Worker without a Neon connection.
 */
import { d1All, d1First, d1Run } from "@/lib/d1-database";
import type { ArtistProfile, ReleaseLink, ReleasePlatform } from "@/lib/release-links";

const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";
const RELEASE_COLUMNS = 'id, slug, title, artist, release_date AS "releaseDate", cover_image AS "coverImage", source_url AS "sourceUrl", source_title AS "sourceTitle", platform_links AS "platformLinks", status, updated_at AS "updatedAt", artist_key AS "artistKey", detected_by AS "detectedBy", description, featured_artists AS "featuredArtists", panel_background AS "panelBackground", accent_color AS "accentColor", accent_source AS "accentSource"';
const ARTIST_COLUMNS = 'id, artist_key AS "artistKey", artist_name AS "artistName", platform, profile_url AS "profileUrl", profile_id AS "profileId", monitor_url AS "monitorUrl", status, last_seen_signature AS "lastSeenSignature", updated_at AS "updatedAt"';

let tablesReady: Promise<void> | null = null;

export async function ensureD1ReleaseTables(): Promise<void> {
  if (!tablesReady) {
    tablesReady = (async () => {
      await d1Run("CREATE TABLE IF NOT EXISTS release_links (id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL, artist TEXT NOT NULL, release_date TEXT NOT NULL, cover_image TEXT NOT NULL, source_url TEXT NOT NULL, source_title TEXT NOT NULL, platform_links TEXT NOT NULL DEFAULT '[]', status TEXT NOT NULL DEFAULT 'published', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, artist_key TEXT, detected_by TEXT)");
      const releaseColumns = await d1All<{ name: string }>("PRAGMA table_info(release_links)");
      const releaseColumnNames = new Set(releaseColumns.map((column) => column.name));
      if (!releaseColumnNames.has("description")) await d1Run("ALTER TABLE release_links ADD COLUMN description TEXT NOT NULL DEFAULT ''");
      if (!releaseColumnNames.has("featured_artists")) await d1Run("ALTER TABLE release_links ADD COLUMN featured_artists TEXT NOT NULL DEFAULT '[]'");
      if (!releaseColumnNames.has("panel_background")) await d1Run("ALTER TABLE release_links ADD COLUMN panel_background TEXT NOT NULL DEFAULT ''");
      if (!releaseColumnNames.has("accent_color")) await d1Run("ALTER TABLE release_links ADD COLUMN accent_color TEXT NOT NULL DEFAULT ''");
      if (!releaseColumnNames.has("accent_source")) await d1Run("ALTER TABLE release_links ADD COLUMN accent_source TEXT NOT NULL DEFAULT 'auto'");
      await d1Run("CREATE TABLE IF NOT EXISTS artist_profiles (id TEXT PRIMARY KEY, artist_key TEXT NOT NULL, artist_name TEXT NOT NULL, platform TEXT NOT NULL, profile_url TEXT NOT NULL, profile_id TEXT NOT NULL DEFAULT '', monitor_url TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active', last_seen_signature TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE (artist_key, platform))");
    })().catch((error) => {
      tablesReady = null;
      throw error;
    });
  }
  return tablesReady;
}

function parsePlatformLinks(value: unknown): ReleasePlatform[] {
  let links: unknown = value;
  if (typeof links === "string") {
    try { links = JSON.parse(links); } catch { links = []; }
  }
  const items = Array.isArray(links) ? (links as ReleasePlatform[]) : [];
  return items.filter((item, index, all) => Boolean(item?.href) && all.findIndex((candidate) => candidate.name?.toLowerCase() === item.name?.toLowerCase()) === index);
}

function normalizeRelease(row: Record<string, unknown>): ReleaseLink {
  let featuredArtists: unknown = row.featuredArtists;
  if (typeof featuredArtists === "string") { try { featuredArtists = JSON.parse(featuredArtists); } catch { featuredArtists = []; } }
  return { ...(row as unknown as ReleaseLink), description: typeof row.description === "string" ? row.description : "", featuredArtists: Array.isArray(featuredArtists) ? featuredArtists.filter((item): item is string => typeof item === "string") : [], panelBackground: typeof row.panelBackground === "string" ? row.panelBackground : "", platformLinks: parsePlatformLinks(row.platformLinks) };
}

export async function d1ListReleaseLinks(): Promise<ReleaseLink[]> {
  await ensureD1ReleaseTables();
  const rows = await d1All<Record<string, unknown>>(`SELECT ${RELEASE_COLUMNS} FROM release_links ORDER BY updated_at DESC`);
  return rows.map(normalizeRelease);
}

export async function d1GetReleaseLink(slug: string): Promise<ReleaseLink | null> {
  await ensureD1ReleaseTables();
  const row = await d1First<Record<string, unknown>>(`SELECT ${RELEASE_COLUMNS} FROM release_links WHERE slug = ? AND status = 'published' LIMIT 1`, slug);
  return row ? normalizeRelease(row) : null;
}

export async function d1UpsertReleaseLink(release: ReleaseLink): Promise<ReleaseLink> {
  await ensureD1ReleaseTables();
  await d1Run(
    `INSERT INTO release_links (id, slug, title, artist, release_date, cover_image, source_url, source_title, platform_links, status, updated_at, artist_key, detected_by, description, featured_artists, panel_background, accent_color, accent_source) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ${NOW}, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET slug = excluded.slug, title = excluded.title, artist = excluded.artist, release_date = excluded.release_date, cover_image = excluded.cover_image, source_url = excluded.source_url, source_title = excluded.source_title, platform_links = excluded.platform_links, status = excluded.status, updated_at = excluded.updated_at, artist_key = excluded.artist_key, detected_by = excluded.detected_by, description = excluded.description, featured_artists = excluded.featured_artists, panel_background = excluded.panel_background, accent_color = excluded.accent_color, accent_source = excluded.accent_source`,
    release.id,
    release.slug,
    release.title,
    release.artist,
    release.releaseDate,
    release.coverImage,
    release.sourceUrl,
    release.sourceTitle,
    JSON.stringify(release.platformLinks || []),
    release.status,
    release.artistKey || null,
    release.detectedBy || null,
    release.description || "",
    JSON.stringify(release.featuredArtists || []),
    release.panelBackground || "",
    release.accentColor || "",
    release.accentSource === "manual" ? "manual" : "auto",
  );
  return release;
}

export async function d1ListArtistProfiles(): Promise<ArtistProfile[]> {
  await ensureD1ReleaseTables();
  return await d1All<ArtistProfile>(`SELECT ${ARTIST_COLUMNS} FROM artist_profiles WHERE status = 'active' ORDER BY artist_name, platform`);
}

export async function d1UpsertArtistProfile(profile: ArtistProfile): Promise<ArtistProfile> {
  await ensureD1ReleaseTables();
  await d1Run(
    `INSERT INTO artist_profiles (id, artist_key, artist_name, platform, profile_url, profile_id, monitor_url, status, last_seen_signature, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ${NOW}) ON CONFLICT (artist_key, platform) DO UPDATE SET artist_name = excluded.artist_name, profile_url = excluded.profile_url, profile_id = excluded.profile_id, monitor_url = excluded.monitor_url, status = excluded.status, last_seen_signature = excluded.last_seen_signature, updated_at = excluded.updated_at`,
    profile.id,
    profile.artistKey,
    profile.artistName,
    profile.platform,
    profile.profileUrl,
    profile.profileId,
    profile.monitorUrl,
    profile.status,
    profile.lastSeenSignature,
  );
  return { ...profile, updatedAt: new Date().toISOString() };
}

export async function d1UpdateArtistProfileSignature(id: string, signature: string): Promise<void> {
  await ensureD1ReleaseTables();
  await d1Run(`UPDATE artist_profiles SET last_seen_signature = ?, updated_at = ${NOW} WHERE id = ?`, signature, id);
}
