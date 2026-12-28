import { createHash } from "node:crypto";
import type { ContentCollections } from "@/lib/content-server";
import { trackPath, cutoutAboutJsonLd, type TrackStory } from "@/lib/track-story";
import { SITE_URL } from "@/lib/seo";

/**
 * RADARCharts -> Spotify cutout feed
 * ----------------------------------
 * Builds the structured payload that carries our published article cutouts
 * (TrackStory `storySyncCards`) for every published track.
 *
 * IMPORTANT - what this feed is and is not:
 *   Spotify exposes NO public API, endpoint, scope or program that lets a third
 *   party write the in-player notes shown under a track ("About the Song" /
 *   Storyline / Behind the Lyrics). That surface is partner-gated and Spotify
 *   selects its own sources. This module therefore produces the *supply-side*
 *   artifact: a stable, versioned, checksummed feed that (a) is served publicly
 *   from RADARCharts so Spotify's crawlers/editors can read it, and (b) is the
 *   exact payload a partner/editorial pipeline would ingest once access exists.
 *
 * It never claims to have written anything into Spotify.
 */

export const CUTOUT_FEED_SCHEMA_VERSION = 1;
export const CUTOUT_FEED_OBJECT_KEY = "content/radarsite-spotify-cutouts-v1.json";
export const CUTOUT_FEED_MAX_BYTES = 4 * 1024 * 1024;

/** Canonical public origin. Must match SITE_URL in src/lib/seo.ts. */
export const CUTOUT_FEED_ORIGIN_FALLBACK = SITE_URL;

export type CutoutCard = {
  id: string;
  atSeconds: number;
  title: string;
  body: string;
  sourceUrl?: string;
  mediaUrl?: string;
};

export type CutoutTrack = {
  /** 22-char Spotify track id, or null when the record has none. */
  spotifyTrackId: string | null;
  spotifyUri: string | null;
  spotifyUrl: string | null;
  slug: string;
  title: string;
  artistName: string;
  releaseTitle?: string;
  /** Canonical RADARCharts page that hosts the cutout. */
  cutoutUrl: string;
  description?: string;
  background?: string;
  contributors?: string[];
  sourceUrls: string[];
  relatedArticleSlugs: string[];
  cards: CutoutCard[];
  cardCount: number;
  /** True when the track is published but has no cards yet - surfaced so the
   *  editorial team can see the gap instead of it silently disappearing. */
  missingCutout: boolean;
};

export type CutoutFeed = {
  schemaVersion: typeof CUTOUT_FEED_SCHEMA_VERSION;
  generator: "radarcharts";
  generatedAt: string;
  siteOrigin: string;
  /** sha256 over the tracks array - lets a consumer detect changes cheaply. */
  revision: string;
  counts: {
    publishedTracks: number;
    tracksWithCutouts: number;
    tracksMissingCutouts: number;
    totalCards: number;
  };
  tracks: CutoutTrack[];
};

export type BuildCutoutFeedOptions = {
  siteOrigin?: string;
  generatedAt?: string;
  /** Include tracks whose status is draft/archived. Default false. */
  includeUnpublished?: boolean;
};

const SPOTIFY_TRACK_ID = /^[A-Za-z0-9]{22}$/;

function clean(value: unknown, max = 2000) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

/**
 * Strip trailing slashes without a regex. `/\/+$/` is flagged by static
 * analysis as super-linear on backtracking; a loop is O(n) and obvious.
 */
function stripTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value.charCodeAt(end - 1) === 47 /* "/" */) end -= 1;
  return value.slice(0, end);
}

export function defaultSiteOrigin() {
  return stripTrailingSlashes(process.env.RADAR_SITE_ORIGIN || CUTOUT_FEED_ORIGIN_FALLBACK);
}

function toCutoutTrack(track: TrackStory, siteOrigin: string): CutoutTrack {
  const id = clean(track.spotifyTrackId, 22);
  const validId = SPOTIFY_TRACK_ID.test(id) ? id : null;
  const cards: CutoutCard[] = asArray<TrackStory["storySyncCards"][number]>(track.storySyncCards)
    .map((card) => ({
      id: clean(card.id, 80),
      atSeconds: Number.isFinite(card.atSeconds) ? Math.max(0, Math.round(card.atSeconds * 10) / 10) : 0,
      title: clean(card.title, 160),
      body: clean(card.body, 1200),
      ...(clean(card.sourceUrl, 2000) ? { sourceUrl: clean(card.sourceUrl, 2000) } : {}),
      ...(clean(card.mediaUrl, 2000) ? { mediaUrl: clean(card.mediaUrl, 2000) } : {}),
    }))
    .filter((card) => card.title && card.body)
    .sort((a, b) => a.atSeconds - b.atSeconds);

  return {
    spotifyTrackId: validId,
    spotifyUri: validId ? `spotify:track:${validId}` : null,
    spotifyUrl: validId ? `https://open.spotify.com/track/${validId}` : null,
    slug: track.slug,
    title: track.title,
    artistName: track.artistName,
    ...(track.releaseTitle ? { releaseTitle: track.releaseTitle } : {}),
    cutoutUrl: `${siteOrigin}${trackPath(track)}`,
    ...(track.description ? { description: clean(track.description, 3000) } : {}),
    ...(track.background ? { background: clean(track.background, 6000) } : {}),
    ...(asArray<string>(track.contributors).length ? { contributors: asArray<string>(track.contributors).map((c) => clean(c, 300)).filter(Boolean) } : {}),
    sourceUrls: asArray<string>(track.sourceUrls).map((u) => clean(u, 2000)).filter(Boolean),
    relatedArticleSlugs: asArray<string>(track.relatedArticleSlugs).map((s) => clean(s, 180)).filter(Boolean),
    cards,
    cardCount: cards.length,
    missingCutout: cards.length === 0,
  };
}

export function buildCutoutFeed(content: ContentCollections, options: BuildCutoutFeedOptions = {}): CutoutFeed {
  const siteOrigin = stripTrailingSlashes(options.siteOrigin || defaultSiteOrigin());
  const generatedAt = options.generatedAt || new Date().toISOString();

  // getTrackStories() filters to status === "published", but it also drops any
  // record that fails normalizeTrackStory(). A track with a malformed Spotify id
  // would therefore disappear from the feed silently - exactly the gap this feed
  // exists to surface. So filter by status here and let toCutoutTrack() null the
  // bad id instead.
  const allTracks = (content.tracks || []) as TrackStory[];
  const source = options.includeUnpublished
    ? allTracks
    : allTracks.filter((track) => track.status === "published" && Boolean(track.slug) && Boolean(track.title));

  const tracks = source
    .map((track) => toCutoutTrack(track, siteOrigin))
    .sort((a, b) => a.artistName.localeCompare(b.artistName) || a.title.localeCompare(b.title));

  const revision = createHash("sha256").update(JSON.stringify(tracks)).digest("hex");

  return {
    schemaVersion: CUTOUT_FEED_SCHEMA_VERSION,
    generator: "radarcharts",
    generatedAt,
    siteOrigin,
    revision,
    counts: {
      publishedTracks: tracks.length,
      tracksWithCutouts: tracks.filter((t) => !t.missingCutout).length,
      tracksMissingCutouts: tracks.filter((t) => t.missingCutout).length,
      totalCards: tracks.reduce((sum, t) => sum + t.cardCount, 0),
    },
    tracks,
  };
}

/**
 * Published tracks that have no cutout cards yet. This is the editorial work
 * queue: "every published song has a cutout" is exactly `gaps.length === 0`.
 */
export function cutoutFeedGaps(feed: CutoutFeed): { slug: string; title: string; artistName: string }[] {
  return feed.tracks
    .filter((track) => track.missingCutout)
    .map((track) => ({ slug: track.slug, title: track.title, artistName: track.artistName }));
}

/** One row per card - for editorial review in a spreadsheet. */
export function cutoutFeedToCsv(feed: CutoutFeed): string {
  const header = ["spotify_track_id", "spotify_uri", "track_title", "artist", "release", "card_id", "at_seconds", "card_title", "card_body", "source_url", "cutout_url"];
  const escape = (value: unknown) => {
    const text = value === null || value === undefined ? "" : String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const rows: string[] = [header.join(",")];
  for (const track of feed.tracks) {
    if (!track.cards.length) {
      rows.push([track.spotifyTrackId || "", track.spotifyUri || "", track.title, track.artistName, track.releaseTitle || "", "", "", "", "", "", track.cutoutUrl].map(escape).join(","));
      continue;
    }
    for (const card of track.cards) {
      rows.push([
        track.spotifyTrackId || "",
        track.spotifyUri || "",
        track.title,
        track.artistName,
        track.releaseTitle || "",
        card.id,
        String(card.atSeconds),
        card.title,
        card.body,
        card.sourceUrl || "",
        track.cutoutUrl,
      ].map(escape).join(","));
    }
  }
  return rows.join("\n") + "\n";
}

/** schema.org MusicRecording + `about` cards, for crawlers/aggregators. */
export function cutoutFeedToJsonLd(feed: CutoutFeed) {
  return {
    "@context": "https://schema.org",
    "@graph": feed.tracks.map((track) => ({
      "@type": "MusicRecording",
      "@id": `${track.cutoutUrl}#recording`,
      name: track.title,
      url: track.cutoutUrl,
      byArtist: { "@type": "MusicGroup", name: track.artistName },
      ...(track.releaseTitle ? { inAlbum: { "@type": "MusicAlbum", name: track.releaseTitle } } : {}),
      ...(track.spotifyUrl ? { sameAs: [track.spotifyUrl, ...track.sourceUrls] } : { sameAs: track.sourceUrls }),
      ...(track.description || track.background ? { description: track.description || track.background } : {}),
      ...(track.cards.length ? { about: cutoutAboutJsonLd(track.cards, track.cutoutUrl) } : {}),
    })),
  };
}

export function cutoutFeedByteLength(feed: CutoutFeed) {
  return Buffer.byteLength(JSON.stringify(feed), "utf8");
}
