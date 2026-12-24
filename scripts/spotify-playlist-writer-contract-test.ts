import assert from "node:assert/strict";
import {
  buildPlaylistItemWrites,
  syncCutoutPlaylist,
  SPOTIFY_PLAYLIST_CHUNK,
  SPOTIFY_PLAYLIST_MAX_ITEMS,
} from "@/lib/spotify/playlist-writer";
import { SpotifySyncError } from "@/lib/spotify/spotify-sync";
import type { CutoutFeed } from "@/lib/spotify/cutout-feed";

/**
 * Contract test for the Spotify playlist write path.
 *
 * This is the test that matters most: a wrong chunking strategy silently
 * destroys playlist contents. It asserts the *bodies* of the calls, not just
 * their paths.
 *
 *   - 150 URIs -> exactly one PUT (100) then one POST (50), in that order
 *   - no PUT body ever carries `position`
 *   - every call carries at most 100 uris
 *   - the concatenation of all written uris equals the fixture exactly
 *   - >500 URIs throws before any network call
 *   - no credentials -> { skipped } with zero network calls
 *   - an existing playlist id is never re-created
 */

const PLAYLIST_ID = "37i9dQZF1DXcBWIGoYBM5M";

function fixture(count: number) {
  return Array.from({ length: count }, (_, i) => `spotify:track:${String(i).padStart(22, "0")}`);
}

function feedWith(uris: string[]): CutoutFeed {
  return {
    schemaVersion: 1,
    generator: "radarcharts",
    generatedAt: "2026-12-09T00:00:00.000Z",
    siteOrigin: "https://remradar.com",
    revision: "test",
    counts: { publishedTracks: uris.length, tracksWithCutouts: uris.length, tracksMissingCutouts: 0, totalCards: uris.length },
    tracks: uris.map((uri, i) => ({
      spotifyTrackId: uri.slice("spotify:track:".length),
      spotifyUri: uri,
      spotifyUrl: `https://open.spotify.com/track/${uri.slice("spotify:track:".length)}`,
      slug: `track-${i}`,
      title: `Track ${i}`,
      artistName: "Artist",
      cutoutUrl: `https://remradar.com/radarmusic/tracks/track-${i}`,
      sourceUrls: [],
      relatedArticleSlugs: [],
      cards: [],
      cardCount: 0,
      missingCutout: true,
    })),
  };
}

// --- pure planning: 150 URIs ------------------------------------------------
const uris150 = fixture(150);
const plan150 = buildPlaylistItemWrites(PLAYLIST_ID, uris150);

assert.deepEqual(plan150.map((w) => `${w.method}:${w.body.uris.length}`), ["PUT:100", "POST:50"], "150 URIs must be one PUT then one POST");

for (const write of plan150) {
  assert.ok(write.body.uris.length <= SPOTIFY_PLAYLIST_CHUNK, "no call may exceed 100 uris");
  if (write.method === "PUT") {
    assert.equal(Object.prototype.hasOwnProperty.call(write.body, "position"), false, "a PUT body must never carry position");
  }
}

const written = plan150.flatMap((w) => w.body.uris);
assert.deepEqual(written, uris150, "concatenated writes must equal the fixture exactly (nothing dropped, no duplicates)");

// --- boundaries -------------------------------------------------------------
assert.deepEqual(buildPlaylistItemWrites(PLAYLIST_ID, fixture(100)).map((w) => w.method), ["PUT"], "exactly 100 -> a single PUT");
assert.deepEqual(buildPlaylistItemWrites(PLAYLIST_ID, fixture(101)).map((w) => `${w.method}:${w.body.uris.length}`), ["PUT:100", "POST:1"]);
assert.deepEqual(buildPlaylistItemWrites(PLAYLIST_ID, []).map((w) => `${w.method}:${w.body.uris.length}`), ["PUT:0"], "empty feed clears the playlist");

// --- >500 guard -------------------------------------------------------------
assert.throws(
  () => buildPlaylistItemWrites(PLAYLIST_ID, fixture(SPOTIFY_PLAYLIST_MAX_ITEMS + 1)),
  (error: unknown) => error instanceof SpotifySyncError && error.kind === "unexpected",
  ">500 URIs must throw SpotifySyncError('unexpected')",
);

// --- no credentials -> skipped, zero network calls --------------------------
const originalFetch = globalThis.fetch;
let fetchCalls = 0;
globalThis.fetch = (async () => {
  fetchCalls += 1;
  throw new Error("network must not be touched without credentials");
}) as typeof fetch;

const savedEnv = {
  id: process.env.SPOTIFY_CLIENT_ID,
  secret: process.env.SPOTIFY_CLIENT_SECRET,
  refresh: process.env.SPOTIFY_WRITE_REFRESH_TOKEN,
};
delete process.env.SPOTIFY_CLIENT_ID;
delete process.env.SPOTIFY_CLIENT_SECRET;
delete process.env.SPOTIFY_WRITE_REFRESH_TOKEN;

const skipped = await syncCutoutPlaylist(feedWith(uris150), { feedUrl: "https://remradar.com/api/spotify/cutouts" });
assert.ok("skipped" in skipped, "no credentials must return { skipped }");
assert.equal(fetchCalls, 0, "no credentials must make zero network calls");

// --- with credentials: existing playlist is never re-created ----------------
process.env.SPOTIFY_CLIENT_ID = "test-client";
process.env.SPOTIFY_CLIENT_SECRET = "test-secret";
process.env.SPOTIFY_WRITE_REFRESH_TOKEN = "test-refresh";

const calls: { method: string; url: string; body: unknown }[] = [];
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input);
  const method = (init?.method || "GET").toUpperCase();
  const body = init?.body ? (typeof init.body === "string" && init.body.trimStart().startsWith("{") ? JSON.parse(init.body) : String(init.body)) : null;
  calls.push({ method, url, body });

  // Compare the parsed hostname, not a substring: "accounts.spotify.com" can
  // appear in a path or query of an unrelated host.
  if (new URL(url).hostname === "accounts.spotify.com") {
    return new Response(JSON.stringify({ access_token: "access", expires_in: 3600 }), { status: 200, headers: { "content-type": "application/json" } });
  }
  if (method === "POST" && url.endsWith("/me/playlists")) {
    return new Response(JSON.stringify({ id: "created-playlist" }), { status: 201, headers: { "content-type": "application/json" } });
  }
  return new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
}) as typeof fetch;

const result = await syncCutoutPlaylist(feedWith(uris150), {
  feedUrl: "https://remradar.com/api/spotify/cutouts",
  existingPlaylistId: PLAYLIST_ID,
});

assert.ok("written" in result, "with credentials the write must report written:true");
assert.equal(result.playlistId, PLAYLIST_ID);
assert.equal(result.trackCount, 150);

const createCalls = calls.filter((c) => c.method === "POST" && c.url.endsWith("/me/playlists"));
assert.equal(createCalls.length, 0, "an existing playlist id must never trigger creation");

const itemCalls = calls.filter((c) => c.url.includes("/items"));
assert.deepEqual(itemCalls.map((c) => c.method), ["PUT", "POST"], "150 tracks -> PUT then POST");
assert.equal((itemCalls[0].body as { uris: string[] }).uris.length, 100);
assert.equal((itemCalls[1].body as { uris: string[] }).uris.length, 50);
assert.equal(Object.prototype.hasOwnProperty.call(itemCalls[0].body, "position"), false, "PUT body must not carry position");

// --- restore ----------------------------------------------------------------
globalThis.fetch = originalFetch;
if (savedEnv.id === undefined) delete process.env.SPOTIFY_CLIENT_ID; else process.env.SPOTIFY_CLIENT_ID = savedEnv.id;
if (savedEnv.secret === undefined) delete process.env.SPOTIFY_CLIENT_SECRET; else process.env.SPOTIFY_CLIENT_SECRET = savedEnv.secret;
if (savedEnv.refresh === undefined) delete process.env.SPOTIFY_WRITE_REFRESH_TOKEN; else process.env.SPOTIFY_WRITE_REFRESH_TOKEN = savedEnv.refresh;

console.log(JSON.stringify({ ok: true, test: "spotify-playlist-writer", plan150: plan150.map((w) => `${w.method}:${w.body.uris.length}`), calls: itemCalls.length, guard: SPOTIFY_PLAYLIST_MAX_ITEMS }));
