import sharp from "sharp";
import { backgroundFromPalette, dominantHueFromPixels, normalizeAccentColor } from "@/lib/artwork-palette";

/**
 * Server-side artwork colour extraction for the release-link save path.
 *
 * Why server-side: the browser canvas path fails whenever the artwork host
 * omits CORS headers (Spotify/Ampsuite CDN) and silently falls back to the
 * purple default. Fetching through the server (same pattern as the existing
 * social-story image proxy) removes that dependency. Results are cached
 * per artwork URL for the isolate lifetime so unchanged artwork is never
 * re-processed on every save.
 *
 * Security: only http(s) URLs, private/loopback hosts rejected, response
 * size capped, content-type must be an image, sharp metadata verified.
 * Returns "" on any failure — callers must preserve the stored colour.
 */

const MAX_BYTES = 8 * 1024 * 1024;
const TIMEOUT_MS = 12_000;
const cache = new Map<string, string>();

function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return true;
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 169 && b === 254) return true;
  }
  return host.startsWith("[") || host === "::1" || host.startsWith("fe80") || host.startsWith("fc") || host.startsWith("fd");
}

export async function extractBackgroundColorServerSide(
  artworkUrl: string,
  fetcher: typeof fetch = fetch,
): Promise<string> {
  const url = artworkUrl?.trim() ?? "";
  if (!url) return "";
  const cached = cache.get(url);
  if (cached !== undefined) return cached;

  let result = "";
  try {
    const parsed = new URL(url, "https://remradar.com");
    if (!["http:", "https:"].includes(parsed.protocol) || isPrivateHost(parsed.hostname)) {
      throw new Error("unsafe artwork URL");
    }
    const response = await fetcher(parsed.toString(), {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { accept: "image/*" },
    });
    if (!response.ok) throw new Error(`artwork HTTP ${response.status}`);
    const contentType = response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ?? "";
    if (!contentType.startsWith("image/")) throw new Error("artwork is not an image");
    const declared = Number(response.headers.get("content-length") || 0);
    if (declared > MAX_BYTES) throw new Error("artwork too large");
    const buffer = Buffer.from(await response.arrayBuffer());
    if (!buffer.length || buffer.byteLength > MAX_BYTES) throw new Error("artwork empty/oversized");

    const { data, info } = await sharp(buffer)
      .resize(16, 16, { fit: "cover" })
      .raw()
      .toBuffer({ resolveWithObject: true });
    if (!info || info.channels < 3) throw new Error("artwork decode failed");
    const rgba = new Uint8ClampedArray(data.length);
    for (let i = 0, j = 0; i < data.length; i += info.channels, j += 4) {
      rgba[j] = data[i];
      rgba[j + 1] = data[i + 1];
      rgba[j + 2] = data[i + 2];
      rgba[j + 3] = info.channels >= 4 ? data[i + 3] : 255;
    }
    const palette = dominantHueFromPixels(rgba);
    if (palette) result = normalizeAccentColor(backgroundFromPalette(palette));
  } catch {
    result = "";
  }
  cache.set(url, result);
  if (cache.size > 500) {
    // Bound memory: drop oldest entries (Map preserves insertion order).
    for (const key of cache.keys()) {
      if (cache.size <= 500) break;
      cache.delete(key);
    }
  }
  return result;
}

export function resetArtworkColorCacheForTests(): void {
  cache.clear();
}
