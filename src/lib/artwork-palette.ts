export type ArtworkPalette = { hue: number; saturation: number; lightness: number };

const paletteCache = new Map<string, Promise<ArtworkPalette | null>>();

export function dominantHueFromPixels(data: Uint8ClampedArray): ArtworkPalette | null {
  const bins = Array.from({ length: 36 }, () => ({
    weight: 0, hueX: 0, hueY: 0, saturation: 0, lightness: 0,
  }));

  for (let index = 0; index < data.length; index += 4) {
    if (data[index + 3] < 200) continue;
    const red = data[index] / 255;
    const green = data[index + 1] / 255;
    const blue = data[index + 2] / 255;
    const max = Math.max(red, green, blue);
    const min = Math.min(red, green, blue);
    const lightness = (max + min) / 2;
    const spread = max - min;
    if (spread < 0.075 || lightness < 0.06 || lightness > 0.96) continue;

    const saturation = spread / Math.max(max, 0.0001);
    let hue: number;
    if (max === red) hue = ((green - blue) / spread + (green < blue ? 6 : 0)) * 60;
    else if (max === green) hue = ((blue - red) / spread + 2) * 60;
    else hue = ((red - green) / spread + 4) * 60;

    const bin = bins[Math.floor(hue / 10) % 36];
    const weight = saturation * (0.55 + Math.min(lightness, 1 - lightness) * 0.9);
    const radians = hue * Math.PI / 180;
    bin.weight += weight;
    bin.hueX += Math.cos(radians) * weight;
    bin.hueY += Math.sin(radians) * weight;
    bin.saturation += saturation * weight;
    bin.lightness += lightness * weight;
  }

  const dominant = bins.reduce((best, bin) => bin.weight > best.weight ? bin : best, bins[0]);
  if (dominant.weight <= 0) return null;
  const hue = (Math.round((Math.atan2(dominant.hueY, dominant.hueX) * 180 / Math.PI + 360) % 360) + 360) % 360;
  const saturation = Math.min(92, Math.max(24, (dominant.saturation / dominant.weight) * 100));
  const lightness = Math.min(58, Math.max(18, (dominant.lightness / dominant.weight) * 46));
  return { hue, saturation: Math.round(saturation), lightness: Math.round(lightness) };
}

/**
 * Use Next's same-origin image optimizer for palette sampling. Remote Spotify
 * and distributor artwork often omits CORS headers, which taints a canvas and
 * makes every panel fall back to the same default accent colour.
 */
export function getArtworkPaletteSource(artworkUrl: string, origin: string): string {
  if (/^(?:data|blob):/i.test(artworkUrl)) return artworkUrl;
  const parsed = new URL(artworkUrl, origin);
  if (parsed.origin === origin && parsed.pathname === "/_next/image") return parsed.toString();
  const optimized = new URL("/_next/image", origin);
  optimized.searchParams.set("url", artworkUrl);
  optimized.searchParams.set("w", "64");
  optimized.searchParams.set("q", "75");
  return optimized.toString();
}

export function extractArtworkPalette(artworkUrl?: string): Promise<ArtworkPalette | null> {
  if (!artworkUrl || typeof window === "undefined") return Promise.resolve(null);
  const cached = paletteCache.get(artworkUrl);
  if (cached) return cached;
  const palette = new Promise<ArtworkPalette | null>((resolve) => {
    const image = new window.Image();
    image.crossOrigin = "anonymous";
    const finish = (palette: ArtworkPalette | null) => resolve(palette);
    image.onerror = () => finish(null);
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 16;
        canvas.height = 16;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) return finish(null);
        context.drawImage(image, 0, 0, 16, 16);
        finish(dominantHueFromPixels(context.getImageData(0, 0, 16, 16).data));
      } catch {
        finish(null);
      }
    };
    try { image.src = getArtworkPaletteSource(artworkUrl, window.location.origin); } catch { finish(null); }
  });
  paletteCache.set(artworkUrl, palette);
  return palette;
}

// ---------------------------------------------------------------------------
// Background-colour derivation (shared by browser + server extraction)
// ---------------------------------------------------------------------------

export function hslToHex(h: number, s: number, l: number): string {
  const saturation = Math.min(100, Math.max(0, s)) / 100;
  const lightness = Math.min(100, Math.max(0, l)) / 100;
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const segment = (((h % 360) + 360) % 360) / 60;
  const x = chroma * (1 - Math.abs((segment % 2) - 1));
  const [r, g, b] =
    segment < 1 ? [chroma, x, 0] :
    segment < 2 ? [x, chroma, 0] :
    segment < 3 ? [0, chroma, x] :
    segment < 4 ? [0, x, chroma] :
    segment < 5 ? [x, 0, chroma] :
    [chroma, 0, x];
  const m = lightness - chroma / 2;
  return "#" + [r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, "0")).join("");
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return null;
  const v = match[1];
  return { r: parseInt(v.slice(0, 2), 16), g: parseInt(v.slice(2, 4), 16), b: parseInt(v.slice(4, 6), 16) };
}

/** WCAG relative luminance (0..1) for a hex colour. */
export function relativeLuminance(hex: string): number | null {
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  const f = (c: number) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(rgb.r) + 0.7152 * f(rgb.g) + 0.0722 * f(rgb.b);
}

/** WCAG contrast ratio between two hex colours (1..21), or null if invalid. */
export function contrastRatio(a: string, b: string): number | null {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  if (la === null || lb === null) return null;
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** Readable foreground for text placed on `bg`: near-white or near-black, whichever contrasts more. */
export function readableForeground(bg: string): string {
  const onWhite = contrastRatio(bg, "#ffffff") ?? 0;
  const onBlack = contrastRatio(bg, "#0a0a0a") ?? 0;
  return onWhite >= onBlack ? "#ffffff" : "#0a0a0a";
}

/**
 * Pick a background colour from a palette that (a) stays in the artwork's
 * hue family, (b) is dark enough to sit behind the panel's light editorial
 * text (contrast >= 3:1 vs white), and (c) is not so saturated it vibrates.
 * Falls back to a deepened version of the dominant hue if needed.
 */
export function backgroundFromPalette(palette: ArtworkPalette): string {
  const candidates = [
    hslToHex(palette.hue, Math.min(palette.saturation, 72), Math.max(16, Math.min(34, palette.lightness))),
    hslToHex(palette.hue, Math.min(palette.saturation, 64), 20),
    hslToHex(palette.hue, Math.min(palette.saturation, 56), 14),
    hslToHex(palette.hue, 40, 12),
  ];
  for (const candidate of candidates) {
    if ((contrastRatio(candidate, "#ffffff") ?? 0) >= 3) return candidate;
  }
  return candidates[candidates.length - 1];
}

export function isValidHexColor(value: string): boolean {
  return /^#[0-9a-f]{6}$/i.test(value.trim());
}

/** Normalise a user/editor colour to lowercase `#rrggbb`, or "" if invalid/empty. */
export function normalizeAccentColor(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) return "";
  const bare = trimmed.startsWith("#") ? trimmed.slice(1) : trimmed;
  return /^[0-9a-f]{6}$/.test(bare) ? `#${bare}` : "";
}

/**
 * Decide the accent to persist on save.
 * - A manually picked colour (`manualColor`) always wins and is never
 *   silently overwritten by unrelated saves.
 * - Otherwise, if the artwork changed since the stored colour was derived
 *   (or there is no stored colour), use the freshly extracted colour.
 * - Otherwise keep the stored colour (extraction is cached/skipped for
 *   unchanged artwork).
 */
export function resolveAccentOnSave(input: {
  manualColor?: string;
  extractedColor: string;
  storedColor: string;
  artworkChanged: boolean;
}): string {
  const manual = normalizeAccentColor(input.manualColor ?? "");
  if (manual) return manual;
  const extracted = normalizeAccentColor(input.extractedColor);
  const stored = normalizeAccentColor(input.storedColor);
  if (extracted && (input.artworkChanged || !stored)) return extracted;
  return stored || extracted;
}
