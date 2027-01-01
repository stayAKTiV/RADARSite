"use client";

import Image from "next/image";
import { useState } from "react";
import { extractArtworkPalette } from "@/lib/artwork-palette";

type Props = {
  imageUrl: string;
  accentColor: string;
  onImageUploaded: (url: string) => void;
  onAccentColorChange: (color: string) => void;
};

function hslToHex(h: number, s: number, l: number) {
  const saturation = s / 100;
  const lightness = l / 100;
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const segment = h / 60;
  const x = chroma * (1 - Math.abs(segment % 2 - 1));
  const [r, g, b] = segment < 1 ? [chroma, x, 0] : segment < 2 ? [x, chroma, 0] : segment < 3 ? [0, chroma, x] : segment < 4 ? [0, x, chroma] : segment < 5 ? [x, 0, chroma] : [chroma, 0, x];
  const m = lightness - chroma / 2;
  return "#" + [r, g, b].map((value) => Math.round((value + m) * 255).toString(16).padStart(2, "0")).join("");
}

export function ReleaseArtworkColorControls({ imageUrl, accentColor, onImageUploaded, onAccentColorChange }: Props) {
  const [uploading, setUploading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState("");
  const [swatches, setSwatches] = useState<string[]>([]);

  async function upload(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) { setMessage("Choose an image file."); return; }
    const form = new FormData();
    form.set("file", file);
    form.set("title", file.name);
    setUploading(true);
    setMessage("");
    try {
      const response = await fetch("/api/studio/media", { method: "POST", body: form });
      const data = await response.json() as { asset?: { deliveryUrl?: string }; error?: string };
      if (!response.ok || !data.asset?.deliveryUrl) throw new Error(data.error || "Artwork upload failed.");
      onImageUploaded(data.asset.deliveryUrl);
      setMessage("Artwork uploaded. Tap Auto-sync to extract its colours.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Artwork upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function autoSync() {
    if (!imageUrl) { setMessage("Add or upload release artwork first."); return; }
    setSyncing(true);
    setMessage("");
    try {
      const palette = await extractArtworkPalette(imageUrl);
      if (!palette) throw new Error("Could not read this artwork. Upload it to the Studio media library, then try again.");
      const base = hslToHex(palette.hue, palette.saturation, Math.max(35, Math.min(62, palette.lightness + 12)));
      onAccentColorChange(base);
      setSwatches([0, -18, 18, -36, 36].map((offset, index) => hslToHex((palette.hue + offset + 360) % 360, Math.max(30, palette.saturation - (index === 0 ? 0 : 8)), [58, 48, 68, 40, 76][index])));
      setMessage("Artwork colours extracted. Choose a swatch or fine-tune the colour, then save the release.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Colour extraction failed.");
    } finally {
      setSyncing(false);
    }
  }

  return <section className="sm:col-span-2 rounded border border-neutral-200 bg-white p-3" aria-label="Release artwork colour palette">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><p className="font-mono text-[10px] font-bold uppercase tracking-widest text-neutral-600">Artwork colour palette</p><p className="mt-1 text-xs text-neutral-500">Upload cover art, sync its dominant colour, or choose your own accent.</p></div>
      <button type="button" onClick={() => void autoSync()} disabled={!imageUrl || syncing || uploading} className="rounded bg-neutral-900 px-4 py-2.5 font-mono text-[10px] font-bold uppercase tracking-widest text-white disabled:opacity-40">{syncing ? "Reading artwork…" : "Auto-sync artwork"}</button>
    </div>
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <label className="inline-flex cursor-pointer items-center rounded border border-neutral-300 px-3 py-2 text-xs font-semibold hover:bg-neutral-50">
        {uploading ? "Uploading…" : "Choose / upload artwork"}
        <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" className="sr-only" disabled={uploading} onChange={(event) => { void upload(event.target.files?.[0]); event.currentTarget.value = ""; }} />
      </label>
      <label className="flex items-center gap-2 text-xs font-semibold text-neutral-700">Accent colour
        <input aria-label="Choose release accent colour" type="color" value={/^#[0-9a-f]{6}$/i.test(accentColor) ? accentColor : "#b45cff"} onChange={(event) => onAccentColorChange(event.target.value)} className="h-9 w-12 cursor-pointer rounded border border-neutral-300 bg-white p-1" />
      </label>
      <span className="font-mono text-xs text-neutral-500">{accentColor || "No custom colour selected"}</span>
      {accentColor && <button type="button" onClick={() => onAccentColorChange("")} className="text-xs text-neutral-500 underline">Use automatic colour</button>}
    </div>
    {swatches.length > 0 && <div className="mt-3"><p className="mb-2 font-mono text-[9px] font-bold uppercase tracking-widest text-neutral-500">Suggested artwork palette · tap to apply</p><div className="flex flex-wrap gap-2">{swatches.map((color) => <button key={color} type="button" aria-label={`Use colour ${color}`} aria-pressed={accentColor.toLowerCase() === color.toLowerCase()} title={color} onClick={() => onAccentColorChange(color)} className="h-10 w-10 rounded-full border-2 border-white shadow ring-1 ring-neutral-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900" style={{ backgroundColor: color }} />)}</div></div>}
    {imageUrl && <div className="mt-3 flex items-center gap-3"><div className="relative h-14 w-14 overflow-hidden rounded bg-neutral-100">{/* The selected artwork is already persisted by the media upload endpoint. */}<Image src={imageUrl} alt="Selected release artwork" fill sizes="56px" unoptimized className="object-cover" /></div><p className="min-w-0 break-all text-[11px] text-neutral-500">Selected artwork will drive the public release panel&apos;s accent colour.</p></div>}
    {message && <p role="status" className="mt-3 text-xs text-neutral-600">{message}</p>}
  </section>;
}
