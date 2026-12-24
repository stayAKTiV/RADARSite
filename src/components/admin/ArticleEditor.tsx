"use client";

import Image from "next/image";
import { useCallback, useMemo, useRef, useState } from "react";
import { editorialAuthorProfile } from "@/lib/editorial-authors";
import { editBodyImage, findArticleImageSlots, findBodyImages, unresolvedImageGroups, type ImageSlot } from "@/lib/article-image-slots";
import { normalizeTagQuotes } from "@/lib/notion-image-hygiene";
import VisualBodyEditor, { type VisualBodyEditorHandle } from "@/components/admin/VisualBodyEditor";
import { MediaLibraryDialog, uploadStudioMedia, type MediaAsset } from "@/components/admin/MediaLibraryDialog";
import {
  Badge,
  Button,
  Card,
  Field,
  Icon,
  Notice,
  Select,
  TextArea,
  TextInput,
  cx,
  eyebrowClass,
  hintClass,
  inputClass,
  labelClass,
  statusTone,
} from "@/components/admin/studio-ui";
import { countWords, readingMinutes, type EditorArticle, type StudioTaxonomy } from "@/components/admin/studio-types";

type LibraryMode = "featured" | "social" | "inline";

function escapeHtmlValue(value: string) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function inlineImageSnippet(url: string, alt: string, caption: string) {
  return `<figure><img src="${escapeHtmlValue(url)}" alt="${escapeHtmlValue(alt)}" loading="lazy" />${caption ? `<figcaption>${escapeHtmlValue(caption)}</figcaption>` : ""}</figure>`;
}

type InlineFigure = { block: string; src: string; alt: string; caption: string; position: number };

function extractInlineFigures(bodyHtml: string): InlineFigure[] {
  return findBodyImages(bodyHtml).map((image) => ({
    block: image.figureBlock || image.tag,
    src: image.src,
    alt: image.alt,
    caption: image.caption,
    position: image.position,
  }));
}

/* ------------------------------------------------------------------ *
 * Featured image attachment
 * ------------------------------------------------------------------ */

function FeaturedImagePanel({
  article,
  update,
  onOpenLibrary,
}: {
  article: EditorArticle;
  update: (key: string, value: unknown) => void;
  onOpenLibrary: () => void;
}) {
  const [pending, setPending] = useState<{ file: File; previewUrl: string } | null>(null);
  const [status, setStatus] = useState<"idle" | "confirm" | "uploading" | "error">("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastFileRef = useRef<File | null>(null);
  const currentImage = String(article.featuredImage || "");

  const selectFile = (file: File | null | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Choose an image file (JPEG, PNG, WebP, GIF or AVIF).");
      setStatus("error");
      return;
    }
    setPending({ file, previewUrl: URL.createObjectURL(file) });
    setStatus("confirm");
    setError("");
  };

  const startUpload = async (file: File | null | undefined) => {
    if (!file) return;
    lastFileRef.current = file;
    setStatus("uploading");
    setProgress(0);
    setError("");
    try {
      const asset = await uploadStudioMedia(
        file,
        { title: file.name, alt: String(article.featuredImageAlt || ""), caption: String(article.featuredImageCaption || "") },
        setProgress,
      );
      update("featuredImage", asset.deliveryUrl);
      update("featuredImageAssetId", asset.id);
      if (!String(article.featuredImageAlt || "") && asset.alt) update("featuredImageAlt", asset.alt);
      setPending((current) => {
        if (current?.previewUrl) URL.revokeObjectURL(current.previewUrl);
        return null;
      });
      setStatus("idle");
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Upload failed");
      setStatus("error");
    }
  };

  const cancelPending = () => {
    setPending((current) => {
      if (current?.previewUrl) URL.revokeObjectURL(current.previewUrl);
      return null;
    });
    setStatus("idle");
    setError("");
  };

  const removeImage = () => {
    setPending((current) => {
      if (current?.previewUrl) URL.revokeObjectURL(current.previewUrl);
      return null;
    });
    update("featuredImage", "");
    update("featuredImageAssetId", "");
    setStatus("idle");
    setError("");
  };

  return (
    <div className="border border-neutral-800 bg-neutral-950">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          selectFile(file);
        }}
      />
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragOver(false);
          selectFile(event.dataTransfer.files?.[0]);
        }}
        className={cx("p-3", dragOver && "outline outline-2 outline-white")}
      >
        {status === "uploading" && (
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-neutral-400">Uploading… {progress}%</p>
            <div className="mt-2 h-1 w-full bg-neutral-800">
              <div className="h-1 bg-white transition-all" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}
        {status === "error" && (
          <p role="alert" className="text-xs leading-relaxed text-red-400">
            {error}
          </p>
        )}
        {status === "confirm" && pending && (
          <>
            <Image src={pending.previewUrl} alt="Selected image preview" width={1600} height={900} unoptimized className="aspect-[16/9] w-full object-cover" />
            <p className="mt-2 text-[11px] text-neutral-400">
              {pending.file.name} · not uploaded yet
            </p>
          </>
        )}
        {status === "idle" && currentImage && (
          <Image src={currentImage} alt={String(article.featuredImageAlt || "")} width={1600} height={900} unoptimized className="aspect-[16/9] w-full object-cover" />
        )}
        {status === "idle" && !currentImage && (
          <div className="flex min-h-28 flex-col items-center justify-center gap-2 border border-dashed border-neutral-700 p-4 text-center">
            <Icon name="image" className="h-6 w-6 text-neutral-600" />
            <p className="text-xs leading-relaxed text-neutral-500">Drop an image here, or use the buttons below.</p>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-neutral-800 p-3">
        {status === "confirm" && (
          <>
            <Button variant="primary" size="sm" onClick={() => void startUpload(pending?.file)}>
              Upload image
            </Button>
            <Button size="sm" onClick={cancelPending}>
              Cancel
            </Button>
          </>
        )}
        {status === "uploading" && (
          <Button size="sm" disabled>
            Uploading…
          </Button>
        )}
        {status === "error" && (
          <>
            <Button size="sm" onClick={() => void startUpload(lastFileRef.current)}>
              Retry upload
            </Button>
            <Button size="sm" onClick={() => fileInputRef.current?.click()}>
              Choose another
            </Button>
          </>
        )}
        {(status === "idle" || status === "confirm") && (
          <Button size="sm" onClick={() => fileInputRef.current?.click()}>
            {currentImage ? "Replace image" : "Attach image"}
          </Button>
        )}
        {currentImage && status === "idle" && (
          <>
            <Button size="sm" onClick={onOpenLibrary}>
              Choose from library
            </Button>
            <Button size="sm" variant="danger" onClick={removeImage}>
              Remove
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Image supply panel — every image the article needs, in one list
 * ------------------------------------------------------------------ */

function ImageSupplyPanel({ article, update }: { article: EditorArticle; update: (key: string, value: unknown) => void }) {
  const slots = findArticleImageSlots(article);
  const unresolved = slots.filter((slot) => slot.status !== "resolved");
  const unresolvedGroups = unresolvedImageGroups(slots);
  const [uploadingId, setUploadingId] = useState("");
  const [slotErrors, setSlotErrors] = useState<Record<string, string>>({});

  const resolveSlot = async (slot: ImageSlot, file: File | null | undefined) => {
    if (!file) return;
    setUploadingId(slot.id);
    setSlotErrors((current) => ({ ...current, [slot.id]: "" }));
    try {
      const asset = await uploadStudioMedia(file, { title: file.name, alt: slot.alt });
      if (slot.role === "featured") {
        update("featuredImage", asset.deliveryUrl);
        update("featuredImageAssetId", asset.id);
      } else if (slot.role === "social") {
        update("socialImage", asset.deliveryUrl);
      } else {
        update("bodyHtml", editBodyImage(String(article.bodyHtml || ""), slot.position, { src: asset.deliveryUrl }));
      }
    } catch (error) {
      setSlotErrors((current) => ({ ...current, [slot.id]: error instanceof Error ? error.message : "Upload failed" }));
    } finally {
      setUploadingId("");
    }
  };

  const slotHeading = (slot: ImageSlot) =>
    slot.role === "featured" ? "Featured image" : slot.role === "social" ? "Social share image" : `Inline image ${slot.position + 1}`;

  return (
    <Card
      title="Image checklist"
      description="Every image this article needs. Publishing stays blocked until each one is stored permanently."
      actions={<Badge tone={unresolved.length ? "warning" : "success"}>{unresolved.length ? `${unresolved.length} to resolve` : "All resolved"}</Badge>}
    >
      {unresolved.length > 0 ? (
        <Notice tone="warning" className="mb-3">
          {unresolved.length} image slot{unresolved.length === 1 ? "" : "s"} across {unresolvedGroups.length} distinct reference
          {unresolvedGroups.length === 1 ? "" : "s"} still need a permanent image. Temporary signed URLs expire and are flagged here.
        </Notice>
      ) : (
        <Notice tone="success" className="mb-3">
          All {slots.length} image slots are stored permanently. The article is ready to publish.
        </Notice>
      )}
      <div className="space-y-2">
        {slots.map((slot) => {
          const uploading = uploadingId === slot.id;
          const slotError = slotErrors[slot.id] || "";
          return (
            <div
              key={slot.id}
              className={cx(
                "grid gap-3 border p-3 sm:grid-cols-[8rem_1fr]",
                slot.status === "resolved" ? "border-neutral-800 bg-neutral-950" : "border-amber-800 bg-amber-950/20",
              )}
            >
              {slot.src ? (
                <Image src={slot.src} alt={slot.alt || slotHeading(slot)} width={320} height={180} unoptimized className="aspect-[16/9] w-full object-cover" />
              ) : (
                <div className="flex aspect-[16/9] w-full items-center justify-center border border-dashed border-neutral-700 text-center text-[10px] uppercase tracking-wider text-neutral-500">
                  No image
                </div>
              )}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-xs font-bold uppercase tracking-wide text-neutral-200">{slotHeading(slot)}</strong>
                  <Badge tone={slot.status === "resolved" ? "success" : slot.status === "temporary" ? "warning" : "danger"}>
                    {slot.status === "resolved" ? "Stored" : slot.status === "temporary" ? "Temporary URL" : "Missing"}
                  </Badge>
                </div>
                {slot.alt ? <p className="text-[11px] text-neutral-500">Alt: {slot.alt}</p> : null}
                {slot.status === "temporary" ? (
                  <p className="text-[11px] leading-relaxed text-amber-300">This URL expires. Upload the file so a permanent copy is stored.</p>
                ) : null}
                {slotError ? (
                  <p role="alert" className="text-[11px] leading-relaxed text-red-400">
                    {slotError}
                  </p>
                ) : null}
                <label className="inline-flex cursor-pointer items-center gap-2 border border-neutral-700 px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-neutral-200 hover:border-white">
                  {uploading ? "Uploading…" : slot.status === "missing" ? "Upload image" : "Replace"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploading}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      void resolveSlot(slot, file);
                    }}
                  />
                </label>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ *
 * Live preview
 * ------------------------------------------------------------------ */

function ArticlePreview({ article }: { article: EditorArticle }) {
  const html = String(article.bodyHtml || "").replace(/<script[\s\S]*?<\/script>/gi, "");
  return (
    <div className="border border-neutral-800 bg-neutral-950">
      <div className="flex items-center justify-between border-b border-neutral-800 px-4 py-2.5">
        <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-500">Live preview</span>
        <Badge tone={statusTone(String(article.status))}>{String(article.status || "draft")}</Badge>
      </div>
      <div className="p-5">
        <p className="font-mono text-[10px] uppercase tracking-widest text-neutral-500">
          {String(article.editorialType || "Press")}
          {article.projectSection ? ` / ${String(article.projectSection)}` : ""}
        </p>
        <h2 className="mt-3 text-3xl font-black uppercase leading-[.95] tracking-tight text-neutral-100">
          {String(article.title || "Untitled article")}
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-neutral-400">{String(article.excerpt || "Add an excerpt to see the deck here.")}</p>
        {article.featuredImage ? (
          <Image
            src={String(article.featuredImage)}
            alt={String(article.featuredImageAlt || "")}
            width={1600}
            height={900}
            unoptimized
            className="mt-5 aspect-[16/9] w-full object-cover"
          />
        ) : null}
        {html ? (
          <iframe
            title="Article preview"
            sandbox=""
            srcDoc={`<!doctype html><html><head><style>body{background:#050505;color:#f7f7f2;font:16px/1.65 system-ui;padding:16px;margin:0}h2,h3{line-height:1.05;text-transform:uppercase}img{max-width:100%;height:auto}a{color:#fff}blockquote{border-left:3px solid #fff;padding-left:14px}</style></head><body>${html}</body></html>`}
            className="mt-5 min-h-[20rem] w-full border-t border-neutral-800"
          />
        ) : null}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * The editor
 * ------------------------------------------------------------------ */

export function ArticleEditor({
  article,
  taxonomy,
  saving,
  message,
  onChange,
  onSave,
  onClose,
}: {
  article: EditorArticle;
  taxonomy: StudioTaxonomy;
  saving: boolean;
  message: string;
  onChange: (key: string, value: unknown) => void;
  onSave: (next: EditorArticle) => void;
  onClose: () => void;
}) {
  const [bodyMode, setBodyMode] = useState<"visual" | "html">("visual");
  const [showPreview, setShowPreview] = useState(false);
  const [libraryMode, setLibraryMode] = useState<LibraryMode | null>(null);
  const [manualTag, setManualTag] = useState("");
  const [inlineUpload, setInlineUpload] = useState<{ status: "idle" | "uploading" | "error" | "done"; progress: number; error: string; fileName: string }>({
    status: "idle",
    progress: 0,
    error: "",
    fileName: "",
  });
  const inlineFileRef = useRef<HTMLInputElement>(null);
  const lastInlineFileRef = useRef<File | null>(null);
  const visualRef = useRef<VisualBodyEditorHandle>(null);
  const htmlRef = useRef<HTMLTextAreaElement>(null);
  const pendingCursorRef = useRef(0);

  const update = onChange;
  const selectedTags = Array.isArray(article.tags) ? (article.tags as string[]) : [];
  const suggestedTags = useMemo(() => (Array.isArray(article.tagsSuggested) ? (article.tagsSuggested as string[]) : []), [article]);
  const words = countWords(String(article.bodyHtml || ""));
  const figures = extractInlineFigures(String(article.bodyHtml || ""));
  const unresolvedCount = findArticleImageSlots(article).filter((slot) => slot.status !== "resolved").length;

  const addTag = (tag: string) => {
    const value = tag.trim();
    if (!value) return;
    update("tags", [...new Set([...selectedTags, value])]);
  };

  const captureHtmlCursor = () => {
    const el = htmlRef.current;
    pendingCursorRef.current = el ? (el.selectionStart ?? el.value.length) : String(article.bodyHtml || "").length;
  };

  const insertAtCursor = (snippet: string) => {
    if (bodyMode === "visual") {
      visualRef.current?.insertHtml(snippet);
      return;
    }
    const value = String(article.bodyHtml || "");
    const position = Math.min(pendingCursorRef.current, value.length);
    update("bodyHtml", `${value.slice(0, position)}${snippet}${value.slice(position)}`);
    pendingCursorRef.current = position + snippet.length;
    requestAnimationFrame(() => {
      const node = htmlRef.current;
      if (!node) return;
      node.focus();
      try {
        node.setSelectionRange(position + snippet.length, position + snippet.length);
      } catch {
        /* selection not supported in this state */
      }
    });
  };

  const handleInlineFile = useCallback(
    async (file: File | null | undefined) => {
      if (!file) return;
      lastInlineFileRef.current = file;
      setInlineUpload({ status: "uploading", progress: 0, error: "", fileName: file.name });
      try {
        const asset = await uploadStudioMedia(file, { title: file.name }, (percent) =>
          setInlineUpload((current) => ({ ...current, progress: percent })),
        );
        insertAtCursor(inlineImageSnippet(asset.deliveryUrl, asset.alt || String(article.title || ""), ""));
        setInlineUpload({ status: "done", progress: 100, error: "", fileName: file.name });
      } catch (error) {
        setInlineUpload({ status: "error", progress: 0, error: error instanceof Error ? error.message : "Upload failed", fileName: file.name });
      }
    },
    // insertAtCursor reads the current article/bodyMode through closure; both are
    // re-created each render, so depend on the values it actually uses.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [article.bodyHtml, article.title, bodyMode],
  );

  const updateInlineFigure = (figure: InlineFigure, changes: { alt?: string; caption?: string }) => {
    let nextBlock = figure.block;
    if (changes.alt !== undefined) {
      nextBlock = /<img\b[^>]*\balt\s*=/i.test(nextBlock)
        ? nextBlock.replace(/(<img\b[^>]*\balt\s*=\s*)(["'])([^"']*)\2/i, (_match, prefix: string, quote: string) => `${prefix}${quote}${escapeHtmlValue(changes.alt as string)}${quote}`)
        : nextBlock.replace(/<img\b/i, () => `<img alt="${escapeHtmlValue(changes.alt as string)}"`);
    }
    if (changes.caption !== undefined) {
      if (/<figcaption\b[^>]*>[\s\S]*?<\/figcaption>/i.test(nextBlock)) {
        nextBlock = changes.caption
          ? nextBlock.replace(/<figcaption\b[^>]*>[\s\S]*?<\/figcaption>/i, () => `<figcaption>${escapeHtmlValue(changes.caption as string)}</figcaption>`)
          : nextBlock.replace(/<figcaption\b[^>]*>[\s\S]*?<\/figcaption>/i, "");
      } else if (changes.caption) {
        nextBlock = nextBlock.replace(/<\/figure>\s*$/i, () => `<figcaption>${escapeHtmlValue(changes.caption as string)}</figcaption></figure>`);
      }
    }
    update("bodyHtml", String(article.bodyHtml).replace(figure.block, nextBlock));
  };

  const removeInlineFigure = (figure: InlineFigure) => {
    update("bodyHtml", String(article.bodyHtml).replace(figure.block, ""));
  };

  const replaceInlineFile = async (figure: InlineFigure, file: File) => {
    lastInlineFileRef.current = file;
    setInlineUpload({ status: "uploading", progress: 0, error: "", fileName: file.name });
    try {
      const asset = await uploadStudioMedia(file, { title: file.name }, (percent) =>
        setInlineUpload((current) => ({ ...current, progress: percent })),
      );
      update("bodyHtml", editBodyImage(String(article.bodyHtml), figure.position, { src: asset.deliveryUrl }));
      setInlineUpload({ status: "done", progress: 100, error: "", fileName: file.name });
    } catch (error) {
      setInlineUpload({ status: "error", progress: 0, error: error instanceof Error ? error.message : "Upload failed", fileName: file.name });
    }
  };

  const selectLibraryAsset = (asset: MediaAsset) => {
    if (libraryMode === "featured") {
      update("featuredImage", asset.deliveryUrl);
      update("featuredImageAssetId", asset.id);
      if (!String(article.featuredImageAlt || "") && asset.alt) update("featuredImageAlt", asset.alt);
    } else if (libraryMode === "social") {
      update("socialImage", asset.deliveryUrl);
    } else {
      insertAtCursor(inlineImageSnippet(asset.deliveryUrl, asset.alt || String(article.title || ""), asset.caption || ""));
    }
    setLibraryMode(null);
  };

  const permalink = `/${String(article.slug || "untitled")}`;

  return (
    <div className="min-h-full bg-neutral-950 text-neutral-100">
      {/* Editor top bar */}
      <div className="sticky top-0 z-30 border-b border-neutral-800 bg-neutral-950/95 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Button variant="ghost" size="sm" onClick={onClose} aria-label="Back to all articles">
              <Icon name="chevron" className="h-3.5 w-3.5 rotate-180" /> Articles
            </Button>
            <span className="hidden h-5 w-px bg-neutral-800 sm:block" aria-hidden />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-neutral-100">{String(article.title || "Untitled draft")}</p>
              <p className="truncate font-mono text-[10px] uppercase tracking-wider text-neutral-500">
                {String(article.status || "draft")} · {words} words · {readingMinutes(String(article.bodyHtml || ""))} min read
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => setShowPreview((value) => !value)} aria-pressed={showPreview}>
              <Icon name="eye" className="h-3.5 w-3.5" /> {showPreview ? "Hide preview" : "Preview"}
            </Button>
            <Button size="sm" disabled={saving} onClick={() => onSave({ ...article, status: "draft" })}>
              Save draft
            </Button>
            <Button variant="primary" size="sm" disabled={saving} onClick={() => onSave({ ...article, status: "published" })}>
              {saving ? "Saving…" : "Publish"}
            </Button>
          </div>
        </div>
        {message ? (
          <div className="border-t border-neutral-800 px-4 py-2 sm:px-6">
            <p role="status" aria-live="polite" className="text-xs text-neutral-400">
              {message}
            </p>
          </div>
        ) : null}
      </div>

      <div className="mx-auto grid max-w-[1500px] gap-5 p-4 sm:p-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        {/* Main column */}
        <div className="min-w-0 space-y-5">
          <div className="space-y-4 border border-neutral-800 bg-neutral-900 p-4 sm:p-5">
            <div>
              <label htmlFor="article-title" className={labelClass}>
                Title
              </label>
              <input
                id="article-title"
                value={String(article.title || "")}
                onChange={(event) => update("title", event.target.value)}
                placeholder="Add the article title"
                className="mt-2 w-full border-0 border-b border-neutral-700 bg-transparent px-0 py-2 text-2xl font-black uppercase tracking-tight text-neutral-100 outline-none placeholder:text-neutral-600 focus:border-white sm:text-3xl"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
              <span className="font-mono text-[10px] uppercase tracking-widest">Permalink</span>
              <code className="border border-neutral-800 bg-neutral-950 px-2 py-1 font-mono text-[11px] text-neutral-300">{permalink}</code>
              <TextInput
                value={String(article.slug || "")}
                onChange={(event) => update("slug", event.target.value)}
                placeholder="auto-generated-from-title"
                aria-label="Article slug"
                className="max-w-xs py-1.5 text-xs"
              />
            </div>
            <Field label="Excerpt / deck" hint="One or two sentences shown in archive cards and social previews.">
              <TextArea
                value={String(article.excerpt || "")}
                onChange={(event) => update("excerpt", event.target.value)}
                className="min-h-20"
                placeholder="Summarise the article in a sentence or two."
              />
            </Field>
          </div>

          {/* Body editor */}
          <div className="border border-neutral-800 bg-neutral-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800 px-4 py-2.5">
              <div className="flex items-center gap-1" role="tablist" aria-label="Body editor mode">
                <button
                  type="button"
                  role="tab"
                  aria-selected={bodyMode === "visual"}
                  onClick={() => setBodyMode("visual")}
                  className={cx(
                    "px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest transition",
                    bodyMode === "visual" ? "bg-white text-black" : "text-neutral-400 hover:text-white",
                  )}
                >
                  Visual
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={bodyMode === "html"}
                  onClick={() => setBodyMode("html")}
                  className={cx(
                    "px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest transition",
                    bodyMode === "html" ? "bg-white text-black" : "text-neutral-400 hover:text-white",
                  )}
                >
                  HTML
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {inlineUpload.status === "uploading" && (
                  <span aria-live="polite" className="font-mono text-[10px] uppercase text-neutral-400">
                    Uploading {inlineUpload.fileName}… {inlineUpload.progress}%
                  </span>
                )}
                {inlineUpload.status === "error" && (
                  <>
                    <span role="alert" className="font-mono text-[10px] uppercase text-red-400">
                      {inlineUpload.error}
                    </span>
                    <Button size="sm" onClick={() => void handleInlineFile(lastInlineFileRef.current)}>
                      Retry
                    </Button>
                  </>
                )}
                {inlineUpload.status === "done" && (
                  <span className="font-mono text-[10px] uppercase text-emerald-400">{inlineUpload.fileName} inserted</span>
                )}
                <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-600">{words} words</span>
              </div>
            </div>

            <input
              ref={inlineFileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                void handleInlineFile(file);
              }}
            />

            <div className="p-3 sm:p-4">
              {bodyMode === "visual" ? (
                <VisualBodyEditor
                  ref={visualRef}
                  value={String(article.bodyHtml || "")}
                  onChange={(html) => update("bodyHtml", html)}
                  onRequestImage={() => inlineFileRef.current?.click()}
                  onRequestLibrary={() => setLibraryMode("inline")}
                  placeholder="Start writing the article…"
                />
              ) : (
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 border border-b-0 border-neutral-800 bg-neutral-950 px-2 py-2">
                    {(
                      [
                        ["H2", "<h2>", "</h2>"],
                        ["H3", "<h3>", "</h3>"],
                        ["Bold", "<strong>", "</strong>"],
                        ["Italic", "<em>", "</em>"],
                        ["Quote", "<blockquote>", "</blockquote>"],
                        ["List", "<ul><li>", "</li></ul>"],
                        ["Paragraph", "<p>", "</p>"],
                      ] as const
                    ).map(([name, before, after]) => (
                      <button
                        key={name}
                        type="button"
                        className="border border-neutral-700 px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-neutral-200 hover:border-white"
                        onClick={() => {
                          const el = htmlRef.current;
                          if (!el) return;
                          const start = el.selectionStart;
                          const end = el.selectionEnd;
                          const selected = el.value.slice(start, end) || "text";
                          const next = `${el.value.slice(0, start)}${before}${selected}${after}${el.value.slice(end)}`;
                          update("bodyHtml", next);
                          requestAnimationFrame(() => {
                            el.focus();
                            el.setSelectionRange(start + before.length, start + before.length + selected.length);
                          });
                        }}
                      >
                        {name}
                      </button>
                    ))}
                    <Button size="sm" variant="ghost" onClick={() => { captureHtmlCursor(); inlineFileRef.current?.click(); }}>
                      + Image
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => { captureHtmlCursor(); setLibraryMode("inline"); }}>
                      Library
                    </Button>
                    <span className="ml-auto font-mono text-[9px] uppercase tracking-widest text-neutral-600">Sanitised HTML</span>
                  </div>
                  <textarea
                    ref={htmlRef}
                    className={cx(inputClass, "min-h-[26rem] resize-y border-t-0 font-mono text-xs leading-relaxed")}
                    value={String(article.bodyHtml || "")}
                    onChange={(event) => update("bodyHtml", normalizeTagQuotes(event.target.value))}
                    onSelect={captureHtmlCursor}
                    spellCheck={false}
                    aria-label="Article body HTML"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Inline image management */}
          {figures.length > 0 && (
            <Card title={`Inline images (${figures.length})`} description="Edit alt text and captions, replace the file, or remove the image from the article.">
              <div className="space-y-3">
                {figures.map((figure, index) => (
                  <div key={`${figure.src}-${index}`} className="grid gap-3 border border-neutral-800 bg-neutral-950 p-3 sm:grid-cols-[8rem_1fr]">
                    <Image src={figure.src} alt={figure.alt} width={320} height={180} unoptimized className="aspect-[16/9] w-full object-cover" />
                    <div className="space-y-2">
                      <TextInput placeholder="Alt text (describe the image)" value={figure.alt} onChange={(event) => updateInlineFigure(figure, { alt: event.target.value })} />
                      <TextInput placeholder="Caption (optional)" value={figure.caption} onChange={(event) => updateInlineFigure(figure, { caption: event.target.value })} />
                      <div className="flex flex-wrap gap-2">
                        <label className="inline-flex cursor-pointer items-center border border-neutral-700 px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-neutral-200 hover:border-white">
                          Replace file
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(event) => {
                              const file = event.target.files?.[0];
                              event.target.value = "";
                              if (file) void replaceInlineFile(figure, file);
                            }}
                          />
                        </label>
                        <Button size="sm" variant="danger" onClick={() => removeInlineFigure(figure)}>
                          Remove from article
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <p className={hintClass}>Removing an inline image only edits the article text. The asset stays in the media library for reuse.</p>
            </Card>
          )}

          <ImageSupplyPanel article={article} update={update} />

          {showPreview ? <ArticlePreview article={article} /> : null}
        </div>

        {/* Sidebar */}
        <aside className="space-y-4">
          <Card title="Publish" bodyClassName="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-neutral-400">Status</span>
              <Badge tone={statusTone(String(article.status))}>{String(article.status || "draft")}</Badge>
            </div>
            <Field label="Publish date" htmlFor="publish-date">
              <TextInput
                id="publish-date"
                type="date"
                value={String(article.date || "").slice(0, 10)}
                onChange={(event) => update("date", event.target.value)}
              />
            </Field>
            <Field label="Author (automatic)" hint="Derived from the editorial category and project.">
              <TextInput value={editorialAuthorProfile(article).byline} readOnly />
            </Field>
            {unresolvedCount > 0 ? (
              <Notice tone="warning">Publishing is blocked until {unresolvedCount} image slot{unresolvedCount === 1 ? "" : "s"} are resolved.</Notice>
            ) : null}
            <div className="flex flex-col gap-2 pt-1">
              <Button variant="primary" disabled={saving} onClick={() => onSave({ ...article, status: "published" })}>
                {saving ? "Saving…" : "Publish article"}
              </Button>
              <Button disabled={saving} onClick={() => onSave({ ...article, status: "draft" })}>
                Save as draft
              </Button>
              {String(article.status) === "published" ? (
                <Button variant="ghost" disabled={saving} onClick={() => onSave({ ...article, status: "archived" })}>
                  Move to archive
                </Button>
              ) : null}
            </div>
          </Card>

          <Card title="Categories" bodyClassName="space-y-3">
            <Field label="Editorial category">
              <Select
                value={String(article.editorialType || "Press")}
                onChange={(event) => {
                  update("editorialType", event.target.value);
                  if (event.target.value !== "Magazine") update("magazineSubtype", "");
                }}
              >
                {taxonomy.editorialTypes.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </Select>
            </Field>
            <Field label="Magazine format">
              <Select
                disabled={article.editorialType !== "Magazine"}
                value={String(article.magazineSubtype || "")}
                onChange={(event) => update("magazineSubtype", event.target.value)}
              >
                <option value="">Choose format</option>
                {taxonomy.magazineSubtypes.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </Select>
            </Field>
            <Field label="Project / section">
              <Select value={String(article.projectSection || "")} onChange={(event) => update("projectSection", event.target.value)}>
                <option value="">None</option>
                {taxonomy.projectSections.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </Select>
            </Field>
            {Boolean(article.taxonomyNeedsReview) ? (
              <Notice tone="warning">Legacy taxonomy inferred: {String(article.taxonomyEvidence || "editorial review required")}. Choose and save an explicit category.</Notice>
            ) : null}
          </Card>

          <Card title="Tags" bodyClassName="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {selectedTags.length === 0 ? <p className="text-xs text-neutral-500">No tags yet.</p> : null}
              {selectedTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => update("tags", selectedTags.filter((item) => item !== tag))}
                  className="inline-flex items-center gap-1 border border-white px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-white hover:bg-white hover:text-black"
                  aria-label={`Remove tag ${tag}`}
                >
                  {tag} <span aria-hidden>×</span>
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <TextInput
                placeholder="Add a tag"
                value={manualTag}
                onChange={(event) => setManualTag(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addTag(manualTag);
                    setManualTag("");
                  }
                }}
                aria-label="New tag"
              />
              <Button
                size="sm"
                onClick={() => {
                  addTag(manualTag);
                  setManualTag("");
                }}
              >
                Add
              </Button>
            </div>
            {suggestedTags.filter((tag) => !selectedTags.includes(tag)).length > 0 ? (
              <div>
                <p className={eyebrowClass}>Suggested</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {suggestedTags
                    .filter((tag) => !selectedTags.includes(tag))
                    .map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => addTag(tag)}
                        className="border border-neutral-700 px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-neutral-300 hover:border-white hover:text-white"
                      >
                        + {tag}
                      </button>
                    ))}
                </div>
              </div>
            ) : null}
          </Card>

          <Card title="Featured image" bodyClassName="space-y-3">
            <FeaturedImagePanel article={article} update={update} onOpenLibrary={() => setLibraryMode("featured")} />
            <Field label="Alt text" hint="Describe the image for screen readers and search engines.">
              <TextInput value={String(article.featuredImageAlt || "")} onChange={(event) => update("featuredImageAlt", event.target.value)} />
            </Field>
            <Field label="Caption">
              <TextInput value={String(article.featuredImageCaption || "")} onChange={(event) => update("featuredImageCaption", event.target.value)} />
            </Field>
          </Card>

          <Card title="SEO & social" bodyClassName="space-y-3">
            <Field label="Meta title" hint={`${String(article.metaTitle || "").length}/60 characters`}>
              <TextInput value={String(article.metaTitle || "")} onChange={(event) => update("metaTitle", event.target.value)} />
            </Field>
            <Field label="Meta description" hint={`${String(article.metaDescription || "").length}/160 characters`}>
              <TextArea className="min-h-20" value={String(article.metaDescription || "")} onChange={(event) => update("metaDescription", event.target.value)} />
            </Field>
            <Field label="Canonical URL">
              <TextInput value={String(article.canonicalUrl || "")} onChange={(event) => update("canonicalUrl", event.target.value)} placeholder="https://remradar.com/…" />
            </Field>
            <Field label="Social share image">
              <div className="flex gap-2">
                <TextInput value={String(article.socialImage || "")} onChange={(event) => update("socialImage", event.target.value)} placeholder="Defaults to the featured image" />
                <Button size="sm" onClick={() => setLibraryMode("social")}>
                  Library
                </Button>
              </div>
            </Field>
            <Field label="Focus topic / entity">
              <TextInput value={String(article.focusTopic || "")} onChange={(event) => update("focusTopic", event.target.value)} placeholder="Editorially verified topic" />
            </Field>
            <label className="flex items-center gap-2 text-xs text-neutral-300">
              <input type="checkbox" checked={Boolean(article.noindex)} onChange={(event) => update("noindex", event.target.checked)} className="h-4 w-4 accent-white" />
              Keep this article out of search indexes
            </label>
          </Card>

          <Card title="RADAR source excerpt" description="Only use a short, editor-selected excerpt tied to a real artist, song or release." bodyClassName="space-y-3">
            <Field label="Selected excerpt">
              <TextArea className="min-h-20" maxLength={360} value={String(article.sourceExcerpt || "")} onChange={(event) => update("sourceExcerpt", event.target.value)} />
            </Field>
            <Field label="Surface label">
              <TextInput value={String(article.sourceExcerptSurface || "")} onChange={(event) => update("sourceExcerptSurface", event.target.value)} placeholder="Artist page, song page, search…" />
            </Field>
            <Field label="Artist">
              <TextInput value={String(article.sourceArtistName || "")} onChange={(event) => update("sourceArtistName", event.target.value)} />
            </Field>
            <Field label="Song">
              <TextInput value={String(article.sourceSongName || "")} onChange={(event) => update("sourceSongName", event.target.value)} />
            </Field>
            <Field label="Release">
              <TextInput value={String(article.sourceReleaseName || "")} onChange={(event) => update("sourceReleaseName", event.target.value)} />
            </Field>
          </Card>
        </aside>
      </div>

      {libraryMode ? <MediaLibraryDialog mode={libraryMode} onClose={() => setLibraryMode(null)} onSelect={selectLibraryAsset} /> : null}
    </div>
  );
}
