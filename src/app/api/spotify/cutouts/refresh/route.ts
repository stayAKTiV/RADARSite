import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { isSameOriginMutation, rateLimitDurable } from "@/lib/request-security";
import { getSessionCookieName, isSessionValid } from "@/lib/studio-server";
import { readPublishedContent } from "@/lib/content-server";
import { putStorageObject, readStorageObject } from "@/lib/media-storage";
import {
  buildCutoutFeed,
  cutoutFeedByteLength,
  cutoutFeedGaps,
  CUTOUT_FEED_MAX_BYTES,
  CUTOUT_FEED_OBJECT_KEY,
} from "@/lib/spotify/cutout-feed";
import { syncCutoutPlaylist, type SpotifyWriteResult, type SpotifyWriteSkip } from "@/lib/spotify/playlist-writer";
import { SpotifySyncError } from "@/lib/spotify/spotify-sync";

/**
 * Rebuild the cutout feed from the live published content store, persist a
 * snapshot, and (only when write credentials exist) sync the public
 * "RADARCharts — Song Stories" playlist.
 *
 * Auth: `Authorization: Bearer RADAR_CUTOUT_FEED_TOKEN` (the hourly Cloudflare
 * cron), or an admin Studio session for a manual run.
 *
 * The response always states plainly whether a Spotify write happened. When
 * credentials are absent the write path returns `{ skipped }` and nothing is
 * claimed.
 */
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

/** Where the created playlist id is remembered between hourly runs. */
export const CUTOUT_PLAYLIST_STORE_KEY = "content/radarsite-spotify-cutout-playlist.json";

function isCronTokenValid(request: NextRequest) {
  const expected = process.env.RADAR_CUTOUT_FEED_TOKEN;
  const provided = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!expected || !provided || provided.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
}

/**
 * Resolve the playlist to update: the explicit env var wins, otherwise the id
 * persisted by a previous successful write. Any read failure means "no playlist
 * yet" — never a hard error, because a missing object is the normal first run.
 */
async function resolveExistingCutoutPlaylistId(): Promise<string | undefined> {
  const fromEnv = (process.env.SPOTIFY_CUTOUT_PLAYLIST_ID || "").trim();
  if (fromEnv) return fromEnv;
  try {
    const stored = await readStorageObject(CUTOUT_PLAYLIST_STORE_KEY);
    const parsed = JSON.parse(Buffer.from(stored.body).toString("utf8")) as { playlistId?: unknown };
    return typeof parsed.playlistId === "string" && parsed.playlistId.trim() ? parsed.playlistId.trim() : undefined;
  } catch {
    return undefined;
  }
}

async function persistCutoutPlaylistId(result: SpotifyWriteResult) {
  await putStorageObject({
    key: CUTOUT_PLAYLIST_STORE_KEY,
    body: Buffer.from(JSON.stringify({ playlistId: result.playlistId, playlistUrl: result.playlistUrl, updatedAt: new Date().toISOString() }, null, 2), "utf8"),
    contentType: "application/json",
  });
}

export async function POST(request: NextRequest) {
  const cronAuthorized = isCronTokenValid(request);
  if (!cronAuthorized && !isSameOriginMutation(request)) {
    return NextResponse.json({ success: false, error: "Cross-origin mutation rejected" }, { status: 403, headers: NO_STORE });
  }
  if (!cronAuthorized && !isSessionValid(request.cookies.get(getSessionCookieName())?.value)) {
    return NextResponse.json({ success: false, error: "Admin authentication required" }, { status: 401, headers: NO_STORE });
  }

  const limit = await rateLimitDurable(request, cronAuthorized ? "cutout-feed-cron" : "cutout-feed-admin", 10, { failClosed: true });
  if (!limit.allowed) {
    return NextResponse.json({ success: false, error: "Too many refresh requests", retryAfter: limit.retryAfter }, { status: 429, headers: { ...NO_STORE, "Retry-After": String(limit.retryAfter) } });
  }

  let feed;
  try {
    const content = await readPublishedContent();
    feed = buildCutoutFeed(content);
  } catch {
    return NextResponse.json({ success: false, error: "Published content is unavailable; feed not rebuilt." }, { status: 503, headers: NO_STORE });
  }

  if (cutoutFeedByteLength(feed) > CUTOUT_FEED_MAX_BYTES) {
    return NextResponse.json({ success: false, error: "Cutout feed exceeds the maximum published size." }, { status: 503, headers: NO_STORE });
  }

  // Persist the snapshot. A storage failure is reported, not hidden: the feed is
  // the deliverable, so a run that could not store it did not succeed.
  try {
    await putStorageObject({
      key: CUTOUT_FEED_OBJECT_KEY,
      body: Buffer.from(JSON.stringify(feed), "utf8"),
      contentType: "application/json",
    });
  } catch {
    return NextResponse.json({ success: false, error: "Cutout feed storage is not configured or unavailable." }, { status: 503, headers: NO_STORE });
  }

  const feedUrl = `${feed.siteOrigin}/api/spotify/cutouts`;
  let spotify: SpotifyWriteResult | SpotifyWriteSkip;
  try {
    const existingPlaylistId = await resolveExistingCutoutPlaylistId();
    spotify = await syncCutoutPlaylist(feed, { feedUrl, existingPlaylistId });
    if ("written" in spotify) await persistCutoutPlaylistId(spotify);
  } catch (error) {
    if (error instanceof SpotifySyncError) {
      return NextResponse.json(
        { success: false, error: error.message, kind: error.kind, feed: { revision: feed.revision, counts: feed.counts, gaps: cutoutFeedGaps(feed) } },
        { status: error.kind === "credentials" ? 503 : 502, headers: NO_STORE },
      );
    }
    return NextResponse.json({ success: false, error: "Spotify playlist sync failed unexpectedly." }, { status: 500, headers: NO_STORE });
  }

  return NextResponse.json(
    {
      success: true,
      revision: feed.revision,
      counts: feed.counts,
      gaps: cutoutFeedGaps(feed),
      feedUrl,
      spotify,
    },
    { headers: NO_STORE },
  );
}
