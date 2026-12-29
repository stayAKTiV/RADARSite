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
const RELEASE_COLUMNS = 'id, slug, title, artist, release_date AS "releaseDate", cover_image AS "coverImage", source_url AS "sourceUrl", source_title AS "sourceTitle", platform_links AS "platformLinks", status, updated_at AS "updatedAt", artist_key AS "artistKey", detected_by AS "detectedBy"';
const ARTIST_COLUMNS = 'id, artist_key AS "artistKey", artist_name AS "artistName", platform, profile_url AS "profileUrl", profile_id AS "profileId", monitor_url AS "monitorUrl", status, last_seen_signature AS "lastSeenSignature", updated_at AS "updatedAt"';

let tablesReady: Promise<void> | null = null;

export async function ensureD1ReleaseTables(): Promise<void> {
  if (!tablesReady) {
    tablesReady = (async () => {
      await d1Run("CREATE TABLE IF NOT EXISTS release_links (id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL, artist TEXT NOT NULL, release_date TEXT NOT NULL, cover_image TEXT NOT NULL, source_url TEXT NOT NULL, source_title TEXT NOT NULL, platform_links TEXT NOT NULL DEFAULT '[]', status TEXT NOT NULL DEFAULT 'published', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, artist_key TEXT, detected_by TEXT)");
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
  return { ...(row as unknown as ReleaseLink), platformLinks: parsePlatformLinks(row.platformLinks) };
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

export async function d1UpsertReleaseLink(release: ReleaseLink)îËÅA…Ωµ•ÕîÒIï±ïÖÕï1•π¨¯ÅÏ(ÄÅÖ›Ö•–ÅïπÕ’…ï≈Iï±ïÖÕïQÖâ±ïÃ†§Ï(ÄÅÖ›Ö•–Åê≈I’∏†(ÄÄÄÅÅ%9MIPÅ%9Q<Å…ï±ïÖÕï}±•π≠ÃÄ°•ê∞ÅÕ±’ú∞Å—•—±î∞ÅÖ…—•Õ–∞Å…ï±ïÖÕï}ëÖ—î∞ÅçΩŸï…}•µÖùî∞ÅÕΩ’…çï}’…∞∞ÅÕΩ’…çï}—•—±î∞Å¡±Ö—ôΩ…µ}±•π≠Ã∞ÅÕ—Ö—’Ã∞Å’¡ëÖ—ïë}Ö–∞ÅÖ…—•Õ—}≠ï‰∞Åëï—ïç—ïë}â‰§ÅY1ULÄ†¸∞Ä¸∞Ä¸∞Ä¸∞Ä¸∞Ä¸∞Ä¸∞Ä¸∞Ä¸∞Ä¸∞ÄëÌ9=]Ù∞Ä¸∞Ä¸§Å=8Å=91%PÄ°Õ±’ú§Å<ÅUAQÅMPÅ—•—±îÄÙÅï·ç±’ëïêπ—•—±î∞ÅÖ…—•Õ–ÄÙÅï·ç±’ëïêπÖ…—•Õ–∞Å…ï±ïÖÕï}ëÖ—îÄÙÅï·ç±’ëïêπ…ï±ïÖÕï}ëÖ—î∞ÅçΩŸï…}•µÖùîÄÙÅï·ç±’ëïêπçΩŸï…}•µÖùî∞ÅÕΩ’…çï}’…∞ÄÙÅï·ç±’ëïêπÕΩ’…çï}’…∞∞ÅÕΩ’…çï}—•—±îÄÙÅï·ç±’ëïêπÕΩ’…çï}—•—±î∞Å¡±Ö—ôΩ…µ}±•π≠ÃÄÙÅï·ç±’ëïêπ¡±Ö—ôΩ…µ}±•π≠Ã∞ÅÕ—Ö—’ÃÄÙÅï·ç±’ëïêπÕ—Ö—’Ã∞Å’¡ëÖ—ïë}Ö–ÄÙÅï·ç±’ëïêπ’¡ëÖ—ïë}Ö–∞ÅÖ…—•Õ—}≠ï‰ÄÙÅï·ç±’ëïêπÖ…—•Õ—}≠ï‰∞Åëï—ïç—ïë}â‰ÄÙÅï·ç±’ëïêπëï—ïç—ïë}âÂÄ∞(ÄÄÄÅ…ï±ïÖÕîπ•ê∞(ÄÄÄÅ…ï±ïÖÕîπÕ±’ú∞(ÄÄÄÅ…ï±ïÖÕîπ—•—±î∞(ÄÄÄÅ…ï±ïÖÕîπÖ…—•Õ–∞(ÄÄÄÅ…ï±ïÖÕîπ…ï±ïÖÕïÖ—î∞(ÄÄÄÅ…ï±ïÖÕîπçΩŸï…%µÖùî∞(ÄÄÄÅ…ï±ïÖÕîπÕΩ’…çïU…∞∞(ÄÄÄÅ…ï±ïÖÕîπÕΩ’…çïQ•—±î∞(ÄÄÄÅ)M=8πÕ—…•πù•ô‰°…ï±ïÖÕîπ¡±Ö—ôΩ…µ1•π≠ÃÅÒÅmt§∞(ÄÄÄÅ…ï±ïÖÕîπÕ—Ö—’Ã∞(ÄÄÄÅ…ï±ïÖÕîπÖ…—•Õ—-ï‰ÅÒÅπ’±∞∞(ÄÄÄÅ…ï±ïÖÕîπëï—ïç—ïë	‰ÅÒÅπ’±∞∞(ÄÄ§Ï(ÄÅ…ï—’…∏Å…ï±ïÖÕîÏ)Ù()ï·¡Ω…–ÅÖÕÂπåÅô’πç—•Ω∏Åê≈1•Õ—…—•Õ—A…Ωô•±ïÃ†§ËÅA…Ωµ•ÕîÒ…—•Õ—A…Ωô•±ïmt¯ÅÏ(ÄÅÖ›Ö•–ÅïπÕ’…ï≈Iï±ïÖÕïQÖâ±ïÃ†§Ï(ÄÅ…ï—’…∏ÅÖ›Ö•–Åê≈±∞Ò…—•Õ—A…Ωô•±î¯°ÅM1PÄëÌIQ%MQ}=1U59MÙÅI=4ÅÖ…—•Õ—}¡…Ωô•±ïÃÅ]!IÅÕ—Ö—’ÃÄÙÄùÖç—•ŸîúÅ=IHÅ	dÅÖ…—•Õ—}πÖµî∞Å¡±Ö—ôΩ…µÄ§Ï)Ù()ï·¡Ω…–ÅÖÕÂπåÅô’πç—•Ω∏Åê≈U¡Õï…—…—•Õ—A…Ωô•±î°¡…Ωô•±îËÅ…—•Õ—A…Ωô•±î§ËÅA…Ωµ•ÕîÒ…—•Õ—A…Ωô•±î¯ÅÏ(ÄÅÖ›Ö•–ÅïπÕ’…ï≈Iï±ïÖÕïQÖâ±ïÃ†§Ï(ÄÅÖ›Ö•–Åê≈I’∏†(ÄÄÄÅÅ%9MIPÅ%9Q<ÅÖ…—•Õ—}¡…Ωô•±ïÃÄ°•ê∞ÅÖ…—•Õ—}≠ï‰∞ÅÖ…—•Õ—}πÖµî∞Å¡±Ö—ôΩ…¥∞Å¡…Ωô•±ï}’…∞∞Å¡…Ωô•±ï}•ê∞ÅµΩπ•—Ω…}’…∞∞ÅÕ—Ö—’Ã∞Å±ÖÕ—}Õïïπ}Õ•ùπÖ—’…î∞Å’¡ëÖ—ïë}Ö–§ÅY1ULÄ†¸∞Ä¸∞Ä¸∞Ä¸∞Ä¸∞Ä¸∞Ä¸∞Ä¸∞Ä¸∞ÄëÌ9=]Ù§Å=8Å=91%PÄ°Ö…—•Õ—}≠ï‰∞Å¡±Ö—ôΩ…¥§Å<ÅUAQÅMPÅÖ…—•Õ—}πÖµîÄÙÅï·ç±’ëïêπÖ…—•Õ—}πÖµî∞Å¡…Ωô•±ï}’…∞ÄÙÅï·ç±’ëïêπ¡…Ωô•±ï}’…∞∞Å¡…Ωô•±ï}•êÄÙÅï·ç±’ëïêπ¡…Ωô•±ï}•ê∞ÅµΩπ•—Ω…}’…∞ÄÙÅï·ç±’ëïêπµΩπ•—Ω…}’…∞∞ÅÕ—Ö—’ÃÄÙÅï·ç±’ëïêπÕ—Ö—’Ã∞Å±ÖÕ—}Õïïπ}Õ•ùπÖ—’…îÄÙÅï·ç±’ëïêπ±ÖÕ—}Õïïπ}Õ•ùπÖ—’…î∞Å’¡ëÖ—ïë}Ö–ÄÙÅï·ç±’ëïêπ’¡ëÖ—ïë}Ö—Ä∞(ÄÄÄÅ¡…Ωô•±îπ•ê∞(ÄÄÄÅ¡…Ωô•±îπÖ…—•Õ—-ï‰∞(ÄÄÄÅ¡…Ωô•±îπÖ…—•Õ—9Öµî∞(ÄÄÄÅ¡…Ωô•±îπ¡±Ö—ôΩ…¥∞(ÄÄÄÅ¡…Ωô•±îπ¡…Ωô•±ïU…∞∞(ÄÄÄÅ¡…Ωô•±îπ¡…Ωô•±ï%ê∞(ÄÄÄÅ¡…Ωô•±îπµΩπ•—Ω…U…∞∞(ÄÄÄÅ¡…Ωô•±îπÕ—Ö—’Ã∞(ÄÄÄÅ¡…Ωô•±îπ±ÖÕ—MïïπM•ùπÖ—’…î∞(ÄÄ§Ï(ÄÅ…ï—’…∏ÅÏÄ∏∏π¡…Ωô•±î∞Å’¡ëÖ—ïë–ËÅπï‹ÅÖ—î†§π—Ω%M=M—…•πú†§ÅÙÏ)Ù()ï·¡Ω…–ÅÖÕÂπåÅô’πç—•Ω∏Åê≈U¡ëÖ—ï…—•Õ—A…Ωô•±ïM•ùπÖ—’…î°•êËÅÕ—…•πú∞ÅÕ•ùπÖ—’…îËÅÕ—…•πú§ËÅA…Ωµ•ÕîÒŸΩ•ê¯ÅÏ(ÄÅÖ›Ö•–ÅïπÕ’…ï≈Iï±ïÖÕïQÖâ±ïÃ†§Ï(ÄÅÖ›Ö•–Åê≈I’∏°ÅUAQÅÖ…—•Õ—}¡…Ωô•±ïÃÅMPÅ±ÖÕ—}Õïïπ}Õ•ùπÖ—’…îÄÙÄ¸∞Å’¡ëÖ—ïë}Ö–ÄÙÄëÌ9=]ÙÅ]!IÅ•êÄÙÄ˝Ä∞ÅÕ•ùπÖ—’…î∞Å•ê§Ï)Ù