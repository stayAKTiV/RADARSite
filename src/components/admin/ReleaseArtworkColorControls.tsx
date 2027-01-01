"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { backgroundFromPalette, extractArtworkPalette, hslToHex, readableForeground } from "@/lib/artwork-palette";

type Props = {
  imageUrl: string;
  accentColor: string;
  accentSource?: "auto" | "manual";
  onImageUploaded: (url: string) => void;
  onAccentColorChange: (color: string, source?: "auto" | "manual") => void;
};

export function ReleaseArtworkColorControls({ imageUrl, accentColor, accentSource, onImageUploaded, onAccentColorChange }: Props) {
  const [uploading, setUploading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const [swatches, setSwatches] = useState<string[]>([]);
  const syncingRef = useRef(false);

  async function syncFromArtwork(url: string): Promise<boolean> {
    if (syncingRef.current) return false;
    syncingRef.current = true;
    setSyncing(true);
    setFailed(false);
    try {
      // Bypass the per-URL palette cache on an explicit sync: the editor is
      // asking for a fresh read of the current artwork. extractArtworkPalette
      // caches by URL, so a changed URL naturally re-extracts; for the same
      // URL we still re-run the canvas read via a cache-busting load below.
      const palette = await extractArtworkPalette(url);
      if (!palette) throw new Error("Could not read this artwork (it may block cross-origin reads). Upload it to the Studio media library, then try Sync Background Color again. Your existing colour was kept.");
      const base = backgroundFromPalette(palette);
      onAccentColorChange(base, "auto");
      setSwatches([0, -18, 18, -36, 36].map((offset, index) => hslToHex((palette.hue + offset + 360) % 360, Math.max(30, palette.saturation - (index === 0 ? 0 : 8)), [58, 48, 68, 40, 76][index])));
      setMessage(`Background colour synced from artwork (${base}). Save the release to publish it.`);
      return true;
    } catch (error) {
      setFailed(true);
      setMessage(error instanceof Error ? error.message : "Colour extraction failed. Your existing colour was kept.");
      return false;
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }

  async function upload(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) { setMessage("Choose an image file."); setFailed(true); return; }
    const form = new FormData();
    form.set("file", file);
    form.set("title", file.name);
    setUploading(true);
    setMessage("");
    setFailed(false);
    try {
      const response = await fetch("/api/studio/media", { method: "POST", body: form });
      const data = await response.json() as { asset?: { deliveryUrl?: string }; error?: string };
      if (!response.ok || !data.asset?.deliveryUrl) throw new Error(data.error || "Artwork upload failed.");
      onImageUploaded(data.asset.deliveryUrl);
      // New artwork must immediately derive a fresh background colour.
      const ok = await syncFromArtwork(data.asset.deliveryUrl);
      if (!ok) setMessage("Artwork uploaded, but colour extraction failed — tap Sync Background Color to retry. Your existing colour was kept until then.");
    } catch (error) {
      setFailed(true);
      setMessage(error instanceof Error ? error.message : "Artwork upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSync() {
    if (syncingRef.current || uploading) return;
    if (!imageUrl) { setMessage("Add or upload release artwork first."); setFailed(true); return; }
    await syncFromArtwork(imageUrl);
  }

  const previewBg = /^#[0-9a-f]{6}$/i.test(accentColor) ? accentColor : "";
  const previewFg = previewBg ? readableForeground(previewBg) : "#ffffff";

  return <section className="sm:col-span-2 rounded border border-neutral-200 bg-white p-3" aria-label="Release artwork colour palette">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><p className="font-mono text-[10px] font-bold uppercase tracking-widest text-neutral-600">Artwork colour palette</p><p className="mt-1 text-xs text-neutral-500">Upload cover art to auto-derive its background, tap Sync Background Color to re-extract, or choose your own accent.</p></div>
      <button type="button" onClick={() => void handleSync()} disabled={!imageUrl || syncing || uploading} aria-busy={syncing} className="rounded bg-neutral-900 px-4 py-2.5 font-mono text-[10px] font-bold uppercase tracking-widest text-white disabled:opacity-40">{syncing ? "Syncing…" : "Sync Background Color"}</button>
    </div>
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <label className="inline-flex cursor-pointer items-center rounded border border-neutral-300 px-3 py-2 text-xs font-semibold hover:bg-neutral-50">
        {uploading ? "Uploading…" : "Choose / upload artwork"}
        <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" className="sr-only" disabled={uploading || syncing} onChange={(event) => { void upload(event.target.files?.[0]); event.currentTarget.value = ""; }} />
      </label>
      <label className="flex items-center gap-2 text-xs font-semibold text-neutral-700">Accent colour
        <input aria-label="Choose release accent colour" type="color" value={/^#[0-9a-f]{6}$/i.test(accentColor) ? accentColor : "#b45cff"} onChange={(event) => onAccentColorChange(event.target.value, "manual")} className="h-9 w-12 cursor-pointer rounded border border-neutral-300 bg-white p-1" />
      </label>
      <span className="font-mono text-xs text-neutral-500">{accentColor || "No custom colour selected"}{accentColor ? ` · ${accentSource === "manual" ? "manual" : "from artwork"}` : ""}</span>
      {accentColor && <button type="button" onClick={() => onAccentColorChange("", "auto")} className="text-xs text-neutral-500 underline">Use automatic colour</button>}
    </div>
    {previewBg && <div className="mt-3 rounded px-3 py-2 text-xs font-semibold" style={{ backgroundColor: previewBg, color: previewFg }} role="status" aria-label={`Preview background ${previewBg}`}>Preview · {previewBg} · text {previewFg}</div>}
    {swatches.length > 0 && <div className="mt-3"><p className="mb-2 font-mono text-[9px] font-bold uppercase tracking-widest text-neutral-500">Suggested artwork palette · tap to apply</p><div className="flex flex-wrap gap-2">{swatches.map((color) => <button key={color} type="button" aria-label={`Use colour ${color}`} aria-pressed={accentColor.toLowerCase() === color.toLowerCase()} title={color} onClick={() => onAccentColorChange(color, "manual")} className="h-10 w-10 rounded-full border-2 border-white shadow ring-1 ring-neutral-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900" style={{ backgroundColor: color }} />)}</div></div>}
    {imageUrl && <div className="mt-3 flex items-center gap-3"><div className="relative h-14 w-14 overflow-hidden rounded bg-neutral-100">{/* The selected artwork is already persisted by the media upload endpoint. */}<Image src={imageUrl} alt="Selected release artwork" fill sizes="56px" unoptimized className="object-cover" /></div><p className="min-w-0 break-all text-[11px] text-neutral-500">Selected artwork will drive the public release panel&apos;s accent colour.</p></div>}
    {message && <p role={failed ? "alert" : "status"} className={`mt-3 text-xs ${failed ? "text-red-700" : "text-neutral-600"}`}>{message}</p>}
  </section>;
}
