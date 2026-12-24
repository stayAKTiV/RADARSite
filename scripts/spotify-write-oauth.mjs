#!/usr/bin/env node
/**
 * One-time OAuth bootstrap for the Spotify cutout write path.
 *
 * Spotify's playlist write endpoints need a *user* token. Client-credentials
 * tokens cannot write to any account's playlists, so a human must consent once.
 * This script mints the refresh token that src/lib/spotify/playlist-writer.ts
 * then uses forever.
 *
 * SCOPES: playlist-modify-public, playlist-modify-private
 *
 * USAGE
 *   1. In the Spotify Developer Dashboard, open your app and add this exact
 *      redirect URI (must match character for character):
 *          http://127.0.0.1:8888/callback
 *   2. export SPOTIFY_CLIENT_ID=... SPOTIFY_CLIENT_SECRET=...
 *   3. node scripts/spotify-write-oauth.mjs
 *   4. Open the printed URL, approve, and copy the refresh token it prints.
 *   5. Store it as SPOTIFY_WRITE_REFRESH_TOKEN with `wrangler secret put`.
 *
 * This is a local developer tool. Do not run it in CI.
 */

import { createServer } from "node:http";
import { createHash, randomBytes } from "node:crypto";

const REDIRECT_URI = "http://127.0.0.1:8888/callback";
const SCOPES = ["playlist-modify-public", "playlist-modify-private"];

/**
 * Strip control characters before anything from a network response reaches a
 * terminal. Without this, a crafted `scope` value could emit ANSI escapes or
 * newlines and forge log lines (log injection).
 */
function safeForLog(value) {
  return String(value ?? "").replace(/[\u0000-\u001f\u007f-\u009f]/g, "");
}

const clientId = process.env.SPOTIFY_CLIENT_ID;
const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;

if (!clientId || !clientSecret) {
  console.error("Set SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET first.");
  process.exit(1);
}

const verifier = randomBytes(64).toString("base64url").slice(0, 128);
const challenge = createHash("sha256").update(verifier).digest("base64url");
const state = randomBytes(16).toString("hex");

const authorizeUrl =
  "https://accounts.spotify.com/authorize?" +
  new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    scope: SCOPES.join(" "),
    redirect_uri: REDIRECT_URI,
    state,
    code_challenge_method: "S256",
    code_challenge: challenge,
  }).toString();

console.log("\n1. Open this URL and approve:\n\n" + authorizeUrl + "\n");

const server = createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://127.0.0.1:8888");
  if (url.pathname !== "/callback") {
    res.writeHead(404).end("Not found");
    return;
  }

  const returnedState = url.searchParams.get("state");
  const code = url.searchParams.get("code");
  const error = url.searchParams.get("error");

  if (error) {
    res.writeHead(400, { "content-type": "text/plain" }).end(`Authorization failed: ${error}`);
    console.error(`Authorization failed: ${error}`);
    server.close();
    process.exit(1);
  }
  if (returnedState !== state) {
    res.writeHead(400, { "content-type": "text/plain" }).end("State mismatch \u2014 aborting.");
    console.error("State mismatch \u2014 aborting.");
    server.close();
    process.exit(1);
  }
  if (!code) {
    res.writeHead(400, { "content-type": "text/plain" }).end("No code returned.");
    server.close();
    process.exit(1);
  }

  const tokenResponse = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: REDIRECT_URI,
      code_verifier: verifier,
      client_id: clientId,
    }).toString(),
  });

  const payload = await tokenResponse.json().catch(() => null);

  if (!tokenResponse.ok || !payload?.refresh_token) {
    const detail = safeForLog(JSON.stringify(payload)).slice(0, 400);
    res.writeHead(500, { "content-type": "text/plain" }).end("Token exchange failed.");
    console.error(`Token exchange failed (HTTP ${safeForLog(tokenResponse.status)}): ${detail}`);
    server.close();
    process.exit(1);
  }

  res.writeHead(200, { "content-type": "text/plain" }).end("Done \u2014 you can close this tab.");

  console.log("\nGranted scopes :", safeForLog(payload.scope));
  console.log("Access token   : (expires in " + safeForLog(payload.expires_in) + "s \u2014 not needed, derive it from the refresh token)");
  console.log("\nSPOTIFY_WRITE_REFRESH_TOKEN=" + safeForLog(payload.refresh_token) + "\n");
  console.log("Store that as a secret. Treat it like a password.\n");

  server.close();
  process.exit(0);
});

server.listen(8888, "127.0.0.1", () => {
  console.log("Waiting for the callback on " + REDIRECT_URI + " \u2026");
});
