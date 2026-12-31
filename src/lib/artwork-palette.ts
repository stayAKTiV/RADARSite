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
