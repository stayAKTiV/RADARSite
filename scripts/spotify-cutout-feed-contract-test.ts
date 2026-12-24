import assert from "node:assert/strict";
import {
  buildCutoutFeed,
  cutoutFeedGaps,
  cutoutFeedToCsv,
  cutoutFeedToJsonLd,
  defaultSiteOrigin,
  CUTOUT_FEED_ORIGIN_FALLBACK,
} from "@/lib/spotify/cutout-feed";
import { musicRecordingStructuredData, type TrackStory } from "@/lib/track-story";
import type { ContentCollections } from "@/lib/content-server";

/**
 * Contract test for the public cutout feed.
 *
 * Asserts the properties that make the feed trustworthy:
 *   - canonical origin is radarcharts.net everywhere, never .com
 *   - only published tracks appear; drafts are excluded
 *   - a published track with no cards is surfaced as a gap, not dropped
 *   - the revision is stable for identical input and changes with content
 *   - the feed JSON-LD `about` shape is identical to the track page JSON-LD
 */

function track(overrides: Partial<TrackStory> & { slug: string; title: string; artistName: string }): TrackStory {
  return {
    id: overrides.slug,
    status: "published",
    spotifyTrackId: "4uLU6hMCjMI75M1A2tKUQC",
    storySyncCards: [],
    sourceUrls: [],
    relatedArticleSlugs: [],
    ...overrides,
  } as TrackStory;
}

const withCards = track({
  slug: "song-with-cards",
  title: "Song With Cards",
  artistName: "Alpha",
  releaseTitle: "The Album",
  description: "A track with two cutouts.",
  storySyncCards: [
    { id: "c2", atSeconds: 95.4, title: "Second card", body: "The second beat.", sourceUrl: "https://radarcharts.net/a/second" },
    { id: "c1", atSeconds: 12, title: "First card", body: "The opening line.", sourceUrl: "https://radarcharts.net/a/first" },
  ],
});

const withoutCards = track({ slug: "song-no-cards", title: "Song No Cards", artistName: "Beta" });

const draft = track({ slug: "draft-song", title: "Draft Song", artistName: "Gamma", status: "draft" });

const content = { tracks: [withCards, withoutCards, draft] } as unknown as ContentCollections;

// --- origin -----------------------------------------------------------------
assert.equal(CUTOUT_FEED_ORIGIN_FALLBACK, "https://radarcharts.net");
delete process.env.RADAR_SITE_ORIGIN;
assert.equal(defaultSiteOrigin(), "https://radarcharts.net", "default origin must be .net");
process.env.RADAR_SITE_ORIGIN = "https://radarcharts.net/";
assert.equal(defaultSiteOrigin(), "https://radarcharts.net", "trailing slash must be stripped");
delete process.env.RADAR_SITE_ORIGIN;

// --- build ------------------------------------------------------------------
const feed = buildCutoutFeed(content, { generatedAt: "2026-12-09T00:00:00.000Z" });

assert.equal(feed.siteOrigin, "https://radarcharts.net");
assert.equal(feed.counts.publishedTracks, 2, "draft must be excluded");
assert.equal(feed.counts.tracksWithCutouts, 1);
assert.equal(feed.counts.tracksMissingCutouts, 1);
assert.equal(feed.counts.totalCards, 2);

for (const t of feed.tracks) {
  assert.ok(t.cutoutUrl.startsWith("https://radarcharts.net/"), `cutoutUrl must be on .net: ${t.cutoutUrl}`);
}
// First-party feed URLs must resolve to the canonical RADARCharts host.
// Spotify's spotifyUrl and source references are intentionally external links;
// they must not be mistaken for RADARCharts-owned canonical URLs.
const CANONICAL_HOST = "radarcharts.net";
for (const item of feed.tracks) {
  assert.equal(new URL(item.cutoutUrl).hostname, CANONICAL_HOST, `cutoutUrl must be on ${CANONICAL_HOST}: ${item.cutoutUrl}`);
  assert.ok(item.cutoutUrl.startsWith(`${feed.siteOrigin}/`), "cutoutUrl must be rooted at feed.siteOrigin");
}

// cards are ordered by timestamp
const cards = feed.tracks.find((t) => t.slug === "song-with-cards")!.cards;
assert.deepEqual(cards.map((c) => c.id), ["c1", "c2"]);

// --- gaps -------------------------------------------------------------------
const gaps = cutoutFeedGaps(feed);
assert.deepEqual(gaps, [{ slug: "song-no-cards", title: "Song No Cards", artistName: "Beta" }], "gaps must be exactly the published no-card track, never the draft");

// --- revision ---------------------------------------------------------------
const again = buildCutoutFeed(content, { generatedAt: "2026-12-09T00:00:00.000Z" });
assert.equal(again.revision, feed.revision, "revision must be stable for identical content");

const changed = buildCutoutFeed(
  { tracks: [withCards, { ...withoutCards, title: "Song No Cards (Renamed)" }, draft] } as unknown as ContentCollections,
  { generatedAt: "2026-12-09T00:00:00.000Z" },
);
assert.notEqual(changed.revision, feed.revision, "revision must change when content changes");

// --- JSON-LD parity with the track page -------------------------------------
const jsonLd = cutoutFeedToJsonLd(feed);
for (const node of jsonLd["@graph"]) {
  assert.equal(new URL(node["@id"]).hostname, CANONICAL_HOST, "JSON-LD @id must use the canonical RADARCharts host");
  assert.equal(new URL(node.url).hostname, CANONICAL_HOST, "JSON-LD url must use the canonical RADARCharts host");
}
const feedTrack = feed.tracks.find((item) => item.slug === "song-with-cards")!;
assert.equal(feedTrack.spotifyUrl, `https://open.spotify.com/track/${feedTrack.spotifyTrackId}`, "Spotify's own track URL must remain an external Spotify URL");
const feedRecording = jsonLd["@graph"].find((node) => node.name === "Song With Cards")!;
const pageRecording = musicRecordingStructuredData(withCards, "https://radarcharts.net/radarmusic/tracks/song-with-cards");

assert.deepEqual(feedRecording.about, pageRecording.about, "feed and page `about` must be identical");
assert.equal(pageRecording.abstract, "The opening line. The second beat.", "abstract joins card bodies in timestamp order");
assert.ok(pageRecording.abstract!.length <= 1000);

// --- CSV --------------------------------------------------------------------
const csv = cutoutFeedToCsv(feed);
const lines = csv.trim().split("\n");
assert.equal(lines.length, 1 + 2 + 1, "header + 2 cards + 1 no-card row");
assert.ok(lines[0].startsWith("spotify_track_id,"));

console.log(JSON.stringify({ ok: true, test: "spotify-cutout-feed", tracks: feed.counts.publishedTracks, cards: feed.counts.totalCards, revision: feed.revision.slice(0, 12) }));
