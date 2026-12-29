import { unstable_cache } from "next/cache";
import { gunzipSync, gzipSync } from "node:zlib";
import type { Artist, Article, Event, MagazineStory, Release } from "@/lib/ia-content";
import type { TrackStory } from "@/lib/track-story";
import mergedContentSnapshot from "@/data/merged-content.json";
import { createMediaRelationshipId, validateMediaRelationship, type ContentMediaRelationship } from "@/lib/media-relationships";
import { databaseConfigured, databaseSql } from "@/lib/database";
import { isD1DatabaseConfigured } from "@/lib/d1-database";
import { d1CountMediaRecords, d1DeleteMediaRecord, d1DeleteMediaRelationship, d1DeleteMediaRelationshipsByRun, d1HydrateMediaRows, d1InsertContentIfAbsent, d1ListMediaRelationshipsByContent, d1ReadContentRow, d1UpdateContentIfUnchanged, d1UpsertMediaRecord, d1UpsertMediaRelationship, d1WriteContent, ensureD1ContentTables } from "@/lib/content-d1";
import { cloudflareContentStoreConfigured, cloudflareContentStoreEnabled, createCloudflareContentState, isCloudflareConditionalWriteConflict, readCloudflareContentState, writeCloudflareContentState } from "@/lib/cloudflare-content-store";
import { mediaStorageConfig } from "@/lib/media-storage";
import type { ImportedNotionMedia } from "@/lib/notion-media";

export const PUBLIC_CONTENT_CACHE_TAG = "radarsite-public-content-v3";
export const PUBLIC_CONTENT_REVALIDATE_SECONDS = process.env.RADAR_NOTION_DIRECT_READ_ENABLED === "true" ? 240 : 60 * 60;
export const REMOVED_DEMO_ARTICLE_SLUGS = new Set(["luna-vale-after-midnight", "rooms-that-remember"]);

export type CmsRecord = { id?: string; sourceId?: string; sourceUrl?: string; slug: string; path?: string; title?: string; name?: string; subtitle?: string; excerpt?: string; description?: string; body?: string; bodyHtml?: string; metaTitle?: string; metaDescription?: string; canonicalUrl?: string; socialImage?: string; noindex?: boolean; focusTopic?: string; status?: "draft" | "published" | "archived"; imageUrl?: string; featuredImage?: string; featuredImageAlt?: string; featuredImageCaption?: string; publishedAt?: string; date?: string; author?: string; editorialType?: "Press" | "Spotlight" | "Magazine" | "article" | "interview" | "spotlight" | "magazine"; magazineSubtype?: "Special Episode" | "Magazine Episode" | ""; projectSection?: string; section?: string; categories?: string[]; tags?: string[]; tagsSuggested?: string[]; tagsApproved?: string[]; migrationWarnings?: string[]; sourceExcerpt?: string; sourceExcerptSurface?: string; sourceArtistId?: string; sourceArtistName?: string; sourceSongId?: string; sourceSongName?: string; sourceReleaseId?: string; sourceReleaseName?: string; [key: string]: unknown };
export type CmsPage = CmsRecord & { path: string; title: string };
export type ContentCollections = { artists: Artist[]; releases: Release[]; articles: Article[]; magazine: MagazineStory[]; events: Event[]; pages: CmsPage[]; categories: CmsRecord[]; archives: CmsRecord[]; tracks?: TrackStory[] };

type ReadContentOptions = { fallbackToSnapshot?: boolean };
const MAX_CONTENT_BYTES = 20 * 1024 * 1024;
const mergedSnapshot = normalizeContent(mergedContentSnapshot);

type NotionPageResponse = import("@/lib/notion-editorial-sync").NotionPage;
type NotionBlockResponse = import("@/lib/notion-editorial-sync").NotionBlock;

function notionDirectReadEnabled() {
  return process.env.RADAR_NOTION_DIRECT_READ_ENABLED === "true" && Boolean(process.env.NOTION_API_KEY) && Boolean(process.env.RADAR_NOTION_DATA_SOURCE_ID);
}

async function notionDirectJson<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = process.env.NOTION_API_KEY || "";
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, {
        ...init,
        cache: "no-store",
        redirect: "follow",
        signal: init.signal || AbortSignal.timeout(15_000),
        headers: {
          Authorization: `Bearer ${token}`,
          "Notion-Version": "2026-03-11",
          accept: "application/json",
          ...(init.body ? { "content-type": "application/json" } : {}),
          ...init.headers,
        },
      });
      if (!response.ok) {
        if ((response.status === 429 || response.status >= 500) && attempt < 2) {
          await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** attempt));
          continue;
        }
        throw new Error(`Notion direct read failed with HTTP ${response.status}.`);
      }
      return await response.json() as T;
    } catch (error) {
      lastError = error;
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** attempt));
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

async function notionDirectChildren(blockId: string): Promise<NotionBlockResponse[]> {
  const blocks: NotionBlockResponse[] = [];
  let cursor = "";
  do {
    const query = new URLSearchParams({ page_size: "100" });
    if (cursor) query.set("start_cursor", cursor);
    const page = await notionDirectJson<{ results?: NotionBlockResponse[]; has_more?: boolean; next_cursor?: string | null }>(`https://api.notion.com/v1/blocks/${encodeURIComponent(blockId)}/children?${query}`);
    blocks.push(...(page.results || []));
    cursor = page.has_more ? (page.next_cursor || "") : "";
    if (blocks.length > 1500) throw new Error("Notion article exceeds the supported 1,500-block limit.");
  } while (cursor);
  return blocks;
}

function directSlug(title: string) {
  return title.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 180) || "notion-article";
}

function safeProviderErrorDetails(error: unknown) {
  const value = error && typeof error === "object" ? error as { name?: unknown; Code?: unknown; code?: unknown; $metadata?: { httpStatusCode?: unknown } } : {};
  const code = value.code ?? value.Code;
  return {
    name: error instanceof Error ? error.name : "UnknownError",
    ...(typeof code === "string" && /^[A-Za-z0-9_.-]{1,80}$/.test(code) ? { code } : {}),
    ...(typeof value.$metadata?.httpStatusCode === "number" ? { httpStatusCode: value.$metadata.httpStatusCode } : {}),
  };
}

function logNotionMediaIssue(context: string, pageId: string, blockId: string, error: unknown) {
  console.warn(`[content-server] ${context}`, { pageId, blockId, ...safeProviderErrorDetails(error) });
}

async function readDirectNotionContent(baseContent: ContentCollections = mergedSnapshot, relationships?: unknown[]): Promise<ContentCollections | null> {
  if (!notionDirectReadEnabled()) return null;
  const sync = await import("@/lib/notion-editorial-sync");
  const dataSourceId = sync.normalizeNotionPageId(process.env.RADAR_NOTION_DATA_SOURCE_ID);
  if (!dataSourceId) throw new Error("RADAR_NOTION_DATA_SOURCE_ID is invalid.");
  const importedMedia = new Map<string, ImportedNotionMedia>();
  if (cloudflareContentStoreConfigured()) {
    try {
      const stateRelationships = relationships ?? (await readCloudflareContentState())?.state.relationships ?? [];
      const publicBaseUrl = mediaStorageConfig().publicBaseUrl;
      if (publicBaseUrl) {
        for (const relationship of stateRelationships) {
          if (!relationship || typeof relationship !== "object") continue;
          const item = relationship as { contentKey?: unknown; sourceLocator?: unknown; mediaId?: unknown; provenance?: unknown };
          const provenance = item.provenance && typeof item.provenance === "object" ? item.provenance as { mediaKey?: unknown; checksum?: unknown; sourceUrl?: unknown } : {};
          if (typeof item.contentKey !== "string" || typeof item.sourceLocator !== "string" || typeof provenance.mediaKey !== "string") continue;
          const key = provenance.mediaKey.replace(/^\/+/, "");
          const locator = `${item.contentKey}:${item.sourceLocator}`;
          importedMedia.set(locator, {
            id: String(item.mediaId || ""),
            url: `${publicBaseUrl}/${key.split("/").map(encodeURIComponent).join("/")}`,
            key,
            checksum: String(provenance.checksum || ""),
            contentType: "image/webp",
            size: 0,
            blockId: String(item.sourceLocator).replace(/^notion:block:/, ""),
            sourceUrl: String(provenance.sourceUrl || ""),
          });
        }
      }
    } catch (error) {
      console.warn("[content-server] Cloudflare media relationship lookup failed; continuing with current Notion content", safeProviderErrorDetails(error));
    }
  }
  const newlyImported = new Map<string, ImportedNotionMedia>();
  const newlyImportedPlacement = new Map<string, number>();
  const notionMedia = await import("@/lib/notion-media");
  const resolveImage = async (pageId: string, url: string, blockId: string, alt: string) => {
    const locator = `notion:${pageId}:notion:block:${blockId}`;
    const existing = importedMedia.get(locator) || newlyImported.get(locator);
    if (existing) return existing;
    try {
      const imported = await notionMedia.importNotionImage({ url, pageId, blockId, alt });
      newlyImported.set(locator, imported);
      return imported;
    } catch (error) {
      logNotionMediaIssue("Notion image import failed; omitting the unverified image while keeping article text", pageId, blockId, error);
      return null;
    }
  };
  const dataSource = await notionDirectJson<import("@/lib/notion-editorial-sync").NotionDataSource>(`https://api.notion.com/v1/data_sources/${encodeURIComponent(dataSourceId)}`);
  const pages: NotionPageResponse[] = [];
  let cursor = "";
  do {
    const query = await notionDirectJson<{ results?: NotionPageResponse[]; has_more?: boolean; next_cursor?: string | null }>(`https://api.notion.com/v1/data_sources/${encodeURIComponent(dataSourceId)}/query`, {
      method: "POST",
      body: JSON.stringify({ page_size: 100, ...(cursor ? { start_cursor: cursor } : {}), sorts: [{ timestamp: "last_edited_time", direction: "descending" }] }),
    });
    pages.push(...(query.results || []));
    cursor = query.has_more ? (query.next_cursor || "") : "";
    if (pages.length > 10_000) throw new Error("Notion editorial data source exceeds the supported 10,000-page limit.");
  } while (cursor);
  const publishablePages = pages.filter((page) => sync.readNotionProperty(page, sync.EDITORIAL_PROPERTY_NAMES.publish) === true && ["Approved", "Publishing", "Published"].includes(String(sync.readNotionProperty(page, sync.EDITORIAL_PROPERTY_NAMES.status) || "")));
  const records: CmsRecord[] = [];
  for (const page of publishablePages) {
    const pageId = sync.normalizeNotionPageId(page.id);
    if (!pageId) continue;
    const blocks = await notionDirectChildren(pageId);
    const rendered = await sync.renderNotionBlockTree(blocks, notionDirectChildren, async (url, blockId, alt) => (await resolveImage(pageId, url, blockId, alt || "RADARCharts article image"))?.url || "");
    for (const image of rendered.images) newlyImportedPlacement.set(`notion:${pageId}:notion:block:${image.blockId}`, image.placementIndex);
    const draft = sync.mapNotionPageToDraft(page, dataSource, rendered.html);
    const placement = sync.notionEditorialPlacement(draft);
    const slug = directSlug(draft.title);
    const featuredSource = sync.notionFeaturedImageSource(page);
    const featured = featuredSource ? await resolveImage(pageId, featuredSource, "featured-image", draft.title) : undefined;
    const featuredImage = featured?.url || "";
    const canonicalUrl = draft.canonicalUrl || `https://remradar.com/ontheradar/articles/${slug}`;
    records.push(cleanRecord({
      id: sync.deterministicCmsId(pageId), sourceProvider: "notion", sourceId: pageId, sourceUrl: draft.notionUrl, notionPageId: pageId,
      slug, path: `/ontheradar/articles/${slug}`, title: draft.title, excerpt: draft.excerpt, body: draft.body, bodyHtml: draft.bodyHtml,
      metaTitle: draft.seoTitle, metaDescription: draft.seoDescription, canonicalUrl, socialImage: featuredImage,
      imageUrl: featuredImage, featuredImage, featuredImageAlt: draft.title, publishedAt: draft.scheduledAt || page.last_edited_time || new Date().toISOString(), date: draft.scheduledAt || page.last_edited_time || new Date().toISOString(),
      author: draft.author, tags: draft.tags, categories: [placement.category], section: placement.section, featured: draft.featured, status: "published", editorialType: draft.editorialType, magazineSubtype: draft.magazineSubtype, projectSection: draft.projectSection,
    }));
  }
  for (const [locator, image] of newlyImported) {
    const match = locator.match(/^notion:([^:]+):notion:block:(.+)$/);
    if (!match) continue;
    const [, pageId, blockId] = match;
    const isFeatured = blockId === "featured-image";
    const relationship = {
      id: "",
      mediaId: image.id,
      contentKey: `notion:${pageId}`,
      contentSourceProvider: "notion",
      contentSourceId: pageId,
      role: isFeatured ? "featured" as const : "inline" as const,
      ...(isFeatured ? {} : { placementIndex: newlyImportedPlacement.get(locator) ?? 0 }),
      sourceLocator: `notion:block:${blockId}`,
      migrationRunId: `notion-direct-read:${pageId}`,
      provenance: { mediaKey: image.key, checksum: image.checksum, sourceUrl: image.sourceUrl },
    };
    relationship.id = createMediaRelationshipId(relationship);
    try {
      await upsertMediaRelationship(relationship);
    } catch (error) {
      logNotionMediaIssue("Notion media relationship write failed; keeping the imported media URL for this response", pageId, blockId, error);
    }
  }
  return persistDirectNotionContent(baseContent, records);
}

export function mergeDirectNotionRecords(baseContent: ContentCollections, records: CmsRecord[]): ContentCollections {
  const notionIds = new Set(records.map((record) => record.sourceId));
  const keepLegacy = (items: CmsRecord[]) => items.filter((item) => !(item.sourceProvider === "notion" || notionIds.has(item.sourceId || "")));
  return { ...baseContent, articles: [...keepLegacy(baseContent.articles as CmsRecord[]), ...records] as Article[], magazine: keepLegacy(baseContent.magazine as CmsRecord[]) as MagazineStory[] };
}

async function persistDirectNotionContent(baseContent: ContentCollections, records: CmsRecord[]): Promise<ContentCollections> {
  const fallback = mergeDirectNotionRecords(baseContent, records);
  if (!usesCloudflareContentStore()) return fallback;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const current = await readCloudflareContentState();
      const currentContent = current ? normalizeContent(current.state.content) : baseContent;
      const merged = mergeDirectNotionRecords(currentContent, records);
      if (Buffer.byteLength(JSON.stringify(merged), "utf8") > MAX_CONTENT_BYTES) {
        console.warn("[content-server] Notion content merge exceeds the Cloudflare snapshot size limit; serving this read without persisting it");
        return fallback;
      }
      const nextState = createCloudflareContentState(merged, current?.state.relationships || []);
      if (current && current.state.revision === nextState.revision) return merged;
      await writeCloudflareContentState(nextState, current?.etag ?? null);
      return merged;
    } catch (error) {
      if (isCloudflareConditionalWriteConflict(error) && attempt < 2) continue;
      console.warn("[content-server] Revision-checked Notion content snapshot write failed; serving the merged content from this read", safeProviderErrorDetails(error));
      return fallback;
    }
  }
  return fallback;
}

export function hasContentDatabase() { return databaseConfigured(); }
export function usesCloudflareContentStore() { return cloudflareContentStoreEnabled() && cloudflareContentStoreConfigured(); }
function sql() { return databaseSql(); }
function isProductionBuild() { return process.env.NEXT_PHASE === "phase-production-build" || process.env.RADAR_SKIP_DATABASE === "1"; }
function errorDetails(error: unknown) { return { name: error instanceof Error ? error.name : "UnknownError", message: error instanceof Error ? error.message : String(error) }; }
function logContentReadError(error: unknown, context: string) { const details = errorDetails(error); console.error(`[content-server] ${context}`, details); }

export type ContentMediaRecord = { id: string; contentId?: string; sourceProvider?: string; sourceUrl?: string; sourceId?: string; originalFilename?: string; mimeType?: string; fileSize?: number; width?: number; height?: number; storageProvider: string; storageBucket: string; storageKey: string; deliveryUrl?: string; checksum?: string; migrationStatus: "pending" | "migrated" | "failed"; provenance?: Record<string, unknown>; createdAt?: string; updatedAt?: string };
function cleanString(value: unknown, fallback = "", max = 5000) { return typeof value === "string" ? value.trim().slice(0, max) : fallback; }
function cleanArray(value: unknown) { return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string").map((item) => item.trim().slice(0, 300)).filter(Boolean).slice(0, 100) : []; }
function cleanRecords(value: unknown): CmsRecord[] { return Array.isArray(value) ? value.filter((item) => item && typeof item === "object" && !Array.isArray(item)).slice(0, 10000).map(cleanRecord) : []; }
function cleanRelated(value: unknown) { if (!value || typeof value !== "object" || Array.isArray(value)) return {}; return Object.fromEntries(Object.entries(value).map(([key, items]) => [key, cleanArray(items)])); }
function cleanRecord(value: unknown): CmsRecord { if (!value || typeof value !== "object" || Array.isArray(value)) return { slug: "" }; const record = value as Record<string, unknown>; const status: CmsRecord["status"] = record.status === "draft" || record.status === "archived" ? record.status : "published"; return { ...record, id: cleanString(record.id, "", 120), sourceId: cleanString(record.sourceId, "", 120), sourceUrl: cleanString(record.sourceUrl, "", 2000), slug: cleanString(record.slug, "", 300), path: cleanString(record.path, "", 500), title: cleanString(record.title), name: cleanString(record.name), project: cleanString(record.project), artist: cleanString(record.artist), bio: cleanString(record.bio), subtitle: cleanString(record.subtitle), excerpt: cleanString(record.excerpt), description: cleanString(record.description), body: cleanString(record.body, "", 2000000), bodyHtml: cleanString(record.bodyHtml, "", 2000000), brief: cleanString(record.brief), category: cleanString(record.category), section: cleanString(record.section, "", 120), date: cleanString(record.date, "", 100), publishedAt: cleanString(record.publishedAt, "", 100), author: cleanString(record.author), metaTitle: cleanString(record.metaTitle, "", 300), metaDescription: cleanString(record.metaDescription, "", 1000), canonicalUrl: cleanString(record.canonicalUrl, "", 2000), socialImage: cleanString(record.socialImage, "", 2000), focusTopic: cleanString(record.focusTopic, "", 200), sourceExcerpt: cleanString(record.sourceExcerpt, "", 360), sourceExcerptSurface: cleanString(record.sourceExcerptSurface, "", 120), sourceArtistId: cleanString(record.sourceArtistId, "", 120), sourceArtistName: cleanString(record.sourceArtistName, "", 200), sourceSongId: cleanString(record.sourceSongId, "", 120), sourceSongName: cleanString(record.sourceSongName, "", 200), sourceReleaseId: cleanString(record.sourceReleaseId, "", 120), sourceReleaseName: cleanString(record.sourceReleaseName, "", 200), year: cleanString(record.year), location: cleanString(record.location), imageQuery: cleanString(record.imageQuery), imageUrl: cleanString(record.imageUrl, "", 2000), featuredImage: cleanString(record.featuredImage, "", 2000), featuredImageAlt: cleanString(record.featuredImageAlt, "", 300), featuredImageCaption: cleanString(record.featuredImageCaption, "", 500), status, tags: cleanArray(record.tags), tagsSuggested: cleanArray(record.tagsSuggested), tagsApproved: cleanArray(record.tagsApproved), categories: cleanArray(record.categories), migrationWarnings: cleanArray(record.migrationWarnings), related: cleanRelated(record.related) }; }
export function normalizeContent(input: unknown): ContentCollections { const value = input && typeof input === "object" ? input as Partial<ContentCollections> : {}; const articles = cleanRecords(value.articles).filter((record) => !REMOVED_DEMO_ARTICLE_SLUGS.has(record.slug)); const magazine = cleanRecords(value.magazine).filter((record) => !REMOVED_DEMO_ARTICLE_SLUGS.has(record.slug)); return { artists: cleanRecords(value.artists) as Artist[], releases: cleanRecords(value.releases) as Release[], articles: articles as Article[], magazine: magazine as MagazineStory[], events: cleanRecords(value.events) as Event[], pages: cleanRecords(value.pages) as CmsPage[], categories: cleanRecords(value.categories), archives: cleanRecords(value.archives), tracks: cleanRecords(value.tracks) as TrackStory[] }; }

export async function ensureContentTable() { if (isD1DatabaseConfigured()) { await ensureD1ContentTables(); return; } await sql()`CREATE TABLE IF NOT EXISTS studio_content (id integer PRIMARY KEY, content jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())`; }
export async function ensureMediaTable() { if (isD1DatabaseConfigured()) { await ensureD1ContentTables(); return; } await sql()`CREATE TABLE IF NOT EXISTS content_media (id text PRIMARY KEY, content_id text, source_provider text, source_url text, source_id text, original_filename text, mime_type text, file_size bigint, width integer, height integer, storage_provider text NOT NULL, storage_bucket text NOT NULL, storage_key text NOT NULL UNIQUE, delivery_url text, checksum text, migration_status text NOT NULL, provenance jsonb NOT NULL DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now())`; }
export async function ensureMediaRelationshipsTable() { if (isD1DatabaseConfigured()) { await ensureD1ContentTables(); return; } await ensureMediaTable(); await sql()`CREATE TABLE IF NOT EXISTS content_media_relationships (id text PRIMARY KEY, media_id text NOT NULL REFERENCES content_media(id) ON DELETE CASCADE, content_key text NOT NULL, content_source_provider text, content_source_id text, role text NOT NULL CHECK (role IN ('featured', 'inline')), placement_index integer, source_locator text, migration_run_id text NOT NULL, provenance jsonb NOT NULL DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), CHECK ((role = 'featured' AND placement_index IS NULL) OR (role = 'inline' AND placement_index IS NOT NULL AND placement_index >= 0)) )`; await sql()`CREATE UNIQUE INDEX IF NOT EXISTS content_media_relationships_identity_idx ON content_media_relationships (media_id, content_key, role, COALESCE(placement_index, -1))`; await sql()`CREATE UNIQUE INDEX IF NOT EXISTS content_media_relationships_featured_idx ON content_media_relationships (content_key) WHERE role = 'featured'`; }
export async function upsertMediaRecord(record: ContentMediaRecord) {
  // In the Cloudflare/R2 content-store mode, the object metadata plus the
  // content_media_relationships entry are the durable media registry. Do not
  // require the retired Neon media table for a Notion image import.
  if (usesCloudflareContentStore()) return record;
  if (isD1DatabaseConfigured()) return await d1UpsertMediaRecord(record);
  await ensureMediaTable();
  await sql()`INSERT INTO content_media (id, content_id, source_provider, source_url, source_id, original_filename, mime_type, file_size, width, height, storage_provider, storage_bucket, storage_key, delivery_url, checksum, migration_status, provenance, updated_at) VALUES (${record.id}, ${record.contentId || null}, ${record.sourceProvider || null}, ${record.sourceUrl || null}, ${record.sourceId || null}, ${record.originalFilename || null}, ${record.mimeType || null}, ${record.fileSize || null}, ${record.width || null}, ${record.height || null}, ${record.storageProvider}, ${record.storageBucket}, ${record.storageKey}, ${record.deliveryUrl || null}, ${record.checksum || null}, ${record.migrationStatus}, ${JSON.stringify(record.provenance || {})}::jsonb, now()) ON CONFLICT (id) DO UPDATE SET content_id = EXCLUDED.content_id, source_provider = EXCLUDED.source_provider, source_url = EXCLUDED.source_url, source_id = EXCLUDED.source_id, original_filename = EXCLUDED.original_filename, mime_type = EXCLUDED.mime_type, file_size = EXCLUDED.file_size, width = EXCLUDED.width, height = EXCLUDED.height, storage_provider = EXCLUDED.storage_provider, storage_bucket = EXCLUDED.storage_bucket, storage_key = EXCLUDED.storage_key, delivery_url = EXCLUDED.delivery_url, checksum = EXCLUDED.checksum, migration_status = EXCLUDED.migration_status, provenance = EXCLUDED.provenance, updated_at = now()`;
  return record;
}
async function updateCloudflareState(mutator: (state: ReturnType<typeof createCloudflareContentState>) => ReturnType<typeof createCloudflareContentState>) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const current = await readCloudflareContentState();
    const base = current?.state || createCloudflareContentState(mergedSnapshot, []);
    try { await writeCloudflareContentState(mutator(base), current?.etag || null); return; }
    catch (error) { if (!isCloudflareConditionalWriteConflict(error) || attempt === 2) throw error; }
  }
}
export async function upsertMediaRelationship(input: ContentMediaRelationship) { const record = validateMediaRelationship(input); if (usesCloudflareContentStore()) { await updateCloudflareState((state) => createCloudflareContentState(state.content, [...state.relationships.filter((item) => (item as ContentMediaRelationship).id !== record.id), record])); return record; } if (isD1DatabaseConfigured()) return await d1UpsertMediaRelationship(record); await ensureMediaRelationshipsTable(); await sql()`INSERT INTO content_media_relationships (id, media_id, content_key, content_source_provider, content_source_id, role, placement_index, source_locator, migration_run_id, provenance, updated_at) VALUES (${record.id}, ${record.mediaId}, ${record.contentKey}, ${record.contentSourceProvider || null}, ${record.contentSourceId || null}, ${record.role}, ${record.placementIndex ?? null}, ${record.sourceLocator || null}, ${record.migrationRunId}, ${JSON.stringify(record.provenance || {})}::jsonb, now()) ON CONFLICT (id) DO UPDATE SET media_id = EXCLUDED.media_id, content_key = EXCLUDED.content_key, content_source_provider = EXCLUDED.content_source_provider, content_source_id = EXCLUDED.content_source_id, role = EXCLUDED.role, placement_index = EXCLUDED.placement_index, source_locator = EXCLUDED.source_locator, migration_run_id = EXCLUDED.migration_run_id, provenance = EXCLUDED.provenance, updated_at = now()`; return record; }
export async function deleteMediaRelationship(id: string) { if (usesCloudflareContentStore()) { await updateCloudflareState((state) => createCloudflareContentState(state.content, state.relationships.filter((item) => (item as ContentMediaRelationship).id !== id))); return; } if (!hasContentDatabase()) return; if (isD1DatabaseConfigured()) { await d1DeleteMediaRelationship(id); return; } await ensureMediaRelationshipsTable(); await sql()`DELETE FROM content_media_relationships WHERE id = ${id}`; }
export async function deleteMediaRelationshipsByRun(migrationRunId: string) { if (!hasContentDatabase()) return; if (isD1DatabaseConfigured()) { await d1DeleteMediaRelationshipsByRun(migrationRunId); return; } await ensureMediaRelationshipsTable(); await sql()`DELETE FROM content_media_relationships WHERE migration_run_id = ${migrationRunId}`; }
export async function listMediaRelationshipsByContent(contentKey: string) { if (usesCloudflareContentStore()) { const state = await readCloudflareContentState(); return (state?.state.relationships || []).filter((item) => (item as ContentMediaRelationship).contentKey === contentKey) as ContentMediaRelationship[]; } if (!hasContentDatabase()) return []; if (isD1DatabaseConfigured()) return await d1ListMediaRelationshipsByContent(contentKey); await ensureMediaRelationshipsTable(); return await sql()`SELECT id, media_id AS "mediaId", content_key AS "contentKey", content_source_provider AS "contentSourceProvider", content_source_id AS "contentSourceId", role, placement_index AS "placementIndex", source_locator AS "sourceLocator", migration_run_id AS "migrationRunId", provenance FROM content_media_relationships WHERE content_key = ${contentKey} ORDER BY CASE WHEN role = 'featured' THEN 0 ELSE 1 END, placement_index NULLS FIRST, id` as unknown as ContentMediaRelationship[]; }
async function hydrateMigratedMedia(content: ContentCollections): Promise<ContentCollections> {
  if (!hasContentDatabase()) return content;
  try {
    if (isD1DatabaseConfigured()) {
      const d1Rows = await d1HydrateMediaRows();
      if (!d1Rows.length) return content;
      const d1ByContent = new Map<string, typeof d1Rows>();
      for (const row of d1Rows) d1ByContent.set(row.contentKey, [...(d1ByContent.get(row.contentKey) || []), row]);
      const hydrateD1 = (item: CmsRecord) => {
        const contentKey = `${String(item.sourceProvider || '')}:${String(item.sourceId || '')}`;
        const media = d1ByContent.get(contentKey);
        if (!media?.length) return item;
        const featured = media.find((row) => row.role === 'featured')?.deliveryUrl;
        let bodyHtml = item.bodyHtml || '';
        for (const row of media) if (row.role === 'inline' && row.sourceUrl) bodyHtml = bodyHtml.split(row.sourceUrl).join(row.deliveryUrl);
        return { ...item, ...(featured ? { imageUrl: featured, featuredImage: featured } : {}), ...(bodyHtml !== (item.bodyHtml || '') ? { bodyHtml } : {}) };
      };
      return { ...content, articles: content.articles.map((item) => hydrateD1(item as CmsRecord) as Article), magazine: content.magazine.map((item) => hydrateD1(item as CmsRecord) as MagazineStory) };
    }
    await ensureMediaRelationshipsTable();
    const rows = await sql()`SELECT r.content_key AS "contentKey", r.role, r.placement_index AS "placementIndex", m.source_url AS "sourceUrl", m.delivery_url AS "deliveryUrl" FROM content_media_relationships r JOIN content_media m ON m.id = r.media_id WHERE m.delivery_url IS NOT NULL AND m.delivery_url <> '' AND m.migration_status = 'migrated' ORDER BY r.content_key, CASE WHEN r.role = 'featured' THEN 0 ELSE 1 END, r.placement_index NULLS FIRST, r.id` as Array<{ contentKey: string; role: string; placementIndex: number | null; sourceUrl: string | null; deliveryUrl: string }>;
    if (!rows.length) return content;
    const byContent = new Map<string, typeof rows>();
    for (const row of rows) byContent.set(row.contentKey, [...(byContent.get(row.contentKey) || []), row]);
    const hydrate = (item: CmsRecord) => {
      const contentKey = `${String(item.sourceProvider || '')}:${String(item.sourceId || '')}`;
      const media = byContent.get(contentKey);
      if (!media?.length) return item;
      const featured = media.find((row) => row.role === 'featured')?.deliveryUrl;
      let bodyHtml = item.bodyHtml || '';
      for (const row of media) if (row.role === 'inline' && row.sourceUrl) bodyHtml = bodyHtml.split(row.sourceUrl).join(row.deliveryUrl);
      return { ...item, ...(featured ? { imageUrl: featured, featuredImage: featured } : {}), ...(bodyHtml !== (item.bodyHtml || '') ? { bodyHtml } : {}) };
    };
    return { ...content, articles: content.articles.map((item) => hydrate(item as CmsRecord) as Article), magazine: content.magazine.map((item) => hydrate(item as CmsRecord) as MagazineStory) };
  } catch (error) {
    logContentReadError(error, 'Migrated media hydration failed; preserving source media URLs');
    return content;
  }
}
export async function deleteMediaRecord(id: string) { if (!hasContentDatabase()) return; if (isD1DatabaseConfigured()) { await d1DeleteMediaRecord(id); return; } await ensureMediaTable(); await sql()`DELETE FROM content_media WHERE id = ${id}`; }
export async function countMediaRecords() { if (!hasContentDatabase()) return 0; if (isD1DatabaseConfigured()) return await d1CountMediaRecords(); await ensureMediaTable(); const rows = await sql()`SELECT count(*)::int AS count FROM content_media` as { count: number }[]; return rows[0]?.count || 0; }
function shouldUseMergedSnapshot(content: ContentCollections) { const demoSlugs = new Set(["north-star-release-note", "radar-sessions-season-two"]); return content.articles.length < mergedSnapshot.articles.length || content.articles.some((article) => demoSlugs.has(article.slug)); }

async function readContentUncached({ fallbackToSnapshot = false }: ReadContentOptions = {}): Promise<ContentCollections> {
  if (isProductionBuild() && !notionDirectReadEnabled()) return mergedSnapshot;
  let cloudflareContent: ContentCollections | null = null;
  let cloudflareRelationships: unknown[] = [];
  if (usesCloudflareContentStore()) {
    try {
      const state = await readCloudflareContentState();
      if (state) {
        cloudflareContent = normalizeContent(state.state.content);
        cloudflareRelationships = state.state.relationships;
      }
    } catch (error) {
      logContentReadError(error, "Cloudflare public content read failed; trying direct Notion or the existing CMS source");
    }
  }
  // The Cloudflare snapshot is the durable public read model. Once it exists,
  // serve it directly instead of re-running the expensive full Notion traversal
  // for every cache miss/page request. Notion publishing already persists its
  // merged result into this snapshot; direct reads remain a bootstrap fallback
  // when the snapshot has not been created yet.
  if (cloudflareContent) return cloudflareContent;
  if (notionDirectReadEnabled()) {
    try {
      const direct = await readDirectNotionContent(cloudflareContent || mergedSnapshot, cloudflareRelationships);
      if (direct) return normalizeContent(direct);
    } catch (error) {
      logContentReadError(error, "Direct Notion public read failed; trying the existing CMS source");
    }
  }
  if (!hasContentDatabase()) return mergedSnapshot;
  try {
    if (isD1DatabaseConfigured()) {
      const d1Content = await d1ReadContentRow();
      if (!d1Content) return mergedSnapshot;
      const content = await hydrateMigratedMedia(normalizeContent(d1Content));
      return shouldUseMergedSnapshot(content) ? mergedSnapshot : content;
    }
    await ensureContentTable();
    const rows = await sql()`SELECT content FROM studio_content WHERE id = 1 LIMIT 1` as { content: unknown }[];
    if (!rows[0]?.content) return mergedSnapshot;
    const content = await hydrateMigratedMedia(normalizeContent(rows[0].content));
    return shouldUseMergedSnapshot(content) ? mergedSnapshot : content;
  } catch (error) {
    logContentReadError(error, fallbackToSnapshot ? "Public content read failed; using committed snapshot" : "Content read failed");
    if (fallbackToSnapshot) return mergedSnapshot;
    throw error;
  }
}

export async function readContent(options?: ReadContentOptions) { return readContentUncached(options); }
const readCachedPublicContent = unstable_cache(async () => {
  const content = await readContentUncached({ fallbackToSnapshot: true });
  return gzipSync(JSON.stringify(content)).toString("base64");
}, ["radarsite-public-content-v3"], { revalidate: PUBLIC_CONTENT_REVALIDATE_SECONDS, tags: [PUBLIC_CONTENT_CACHE_TAG] });
export async function readPublicContent() {
  // Static builds always use the committed snapshot. Avoid invoking the runtime
  // cache, gzip, and JSON round-trip once per prerendered page and metadata pass.
  if (isProductionBuild() && !notionDirectReadEnabled()) return mergedSnapshot;
  try {
    const encoded = await readCachedPublicContent();
    return normalizeContent(JSON.parse(gunzipSync(Buffer.from(encoded, "base64")).toString("utf8")));
  } catch (error) {
    // Vinext's Cloudflare Worker runtime may reject Next's incremental cache
    // with runtime-specific messages. The cache is an optimization, never a
    // prerequisite for serving the public site: fall back for any cache/read
    // failure and let readContentUncached preserve the durable-store/snapshot
    // fallback chain.
    logContentReadError(error, "Public content cache unavailable; using direct content read");
    return readContentUncached({ fallbackToSnapshot: true });
  }
}

export async function readPublishedContent(): Promise<ContentCollections> {
  const content = await readPublicContent();
  function published<T>(items: T[]): T[] { return items.filter((item) => { const status = item && typeof item === "object" && "status" in item ? (item as { status?: string }).status : undefined; return status !== "draft" && status !== "archived"; }); }
  return { ...content, artists: published(content.artists), releases: published(content.releases), articles: published(content.articles), magazine: published(content.magazine), events: published(content.events), pages: published(content.pages), categories: published(content.categories), archives: published(content.archives), tracks: published(content.tracks || []) };
}

/**
 * Look up a single published article without materialising the whole collection.
 *
 * `readPublishedContent` runs `normalizeContent` over every record (342 articles
 * plus the other collections) on each call. For a route that needs exactly one
 * article — the social card renderer — that is pure waste, and on a Worker with
 * a hard CPU budget it is the difference between a rendered card and a 1102.
 *
 * The cached payload is already normalised when it is written, so reading it
 * back and selecting one record is safe and skips the second full pass.
 */
export async function readPublishedArticleBySlug(slug: string): Promise<Article | null> {
  // `Article` does not declare `status`; the collection filter in
  // readPublishedContent reads it through a cast for the same reason.
  const isPublished = (record: unknown): record is Article => {
    if (!record || typeof record !== "object") return false;
    const status = (record as { status?: string }).status;
    return status !== "draft" && status !== "archived";
  };
  const fromSnapshot = (): Article | null => {
    const found = (mergedSnapshot.articles as Article[]).find((article) => article.slug === slug);
    return isPublished(found) ? found : null;
  };

  if (isProductionBuild() && !notionDirectReadEnabled()) return fromSnapshot();

  try {
    const encoded = await readCachedPublicContent();
    const raw = JSON.parse(gunzipSync(Buffer.from(encoded, "base64")).toString("utf8")) as Partial<ContentCollections>;
    const articles = Array.isArray(raw.articles) ? raw.articles : [];
    const found = articles.find((article) => article && typeof article === "object" && (article as { slug?: string }).slug === slug) as Article | undefined;
    return isPublished(found) ? found : null;
  } catch (error) {
    logContentReadError(error, "Public content cache unavailable; using committed snapshot for article lookup");
    return fromSnapshot();
  }
}

export async function writeContent(input: unknown) { const content = normalizeContent(input); if (Buffer.byteLength(JSON.stringify(content), "utf8") > MAX_CONTENT_BYTES) throw new Error("CMS content payload is too large"); if (usesCloudflareContentStore()) { const current = await readCloudflareContentState(); await writeCloudflareContentState(createCloudflareContentState(content, current?.state.relationships || []), current?.etag || null); return content; } if (isD1DatabaseConfigured()) { await d1WriteContent(content); return content; } await ensureContentTable(); await sql()`INSERT INTO studio_content (id, content, updated_at) VALUES (1, ${JSON.stringify(content)}::jsonb, now()) ON CONFLICT (id) DO UPDATE SET content = EXCLUDED.content, updated_at = now()`; return content; }
export async function readContentWriteSnapshot(): Promise<{ content: ContentCollections; revision: unknown | null }> {
  if (usesCloudflareContentStore()) { const state = await readCloudflareContentState(); const seeded = state ? normalizeContent(state.state.content) : (await readDirectNotionContent()) || mergedSnapshot; return { content: seeded, revision: state ? { etag: state.etag, revision: state.state.revision } : null }; }
  if (!hasContentDatabase() || isProductionBuild()) throw new Error("Shared CMS writes are unavailable in this environment");
  if (isD1DatabaseConfigured()) { const d1Revision = await d1ReadContentRow(); const d1Content = normalizeContent(d1Revision ?? mergedSnapshot); return { content: await hydrateMigratedMedia(d1Content), revision: d1Revision }; }
  await ensureContentTable();
  const rows = await sql()`SELECT content FROM studio_content WHERE id = 1 LIMIT 1` as { content: unknown }[];
  const revision = rows[0]?.content ?? null;
  const content = normalizeContent(revision ?? mergedSnapshot);
  return { content: await hydrateMigratedMedia(content), revision };
}
export async function readContentSnapshotReadOnly(): Promise<ContentCollections | null> {
  if (usesCloudflareContentStore()) { const state = await readCloudflareContentState(); return state ? normalizeContent(state.state.content) : (await readDirectNotionContent()) || null; }
  if (!hasContentDatabase() || isProductionBuild()) return null;
  if (isD1DatabaseConfigured()) { try { const d1Revision = await d1ReadContentRow(); return normalizeContent(d1Revision ?? mergedSnapshot); } catch { return null; } }
  try {
    // Intentionally do not call ensureContentTable here: a dry-run must not
    // perform even schema-creation writes against a configured environment.
    const rows = await sql()`SELECT content FROM studio_content WHERE id = 1 LIMIT 1` as { content: unknown }[];
    return normalizeContent(rows[0]?.content ?? mergedSnapshot);
  } catch {
    // Missing/unavailable table means the collision preflight cannot be proven.
    return null;
  }
}
export async function writeContentIfUnchanged(revision: unknown | null, input: unknown): Promise<boolean> {
  const content = normalizeContent(input);
  if (Buffer.byteLength(JSON.stringify(content), "utf8") > MAX_CONTENT_BYTES) throw new Error("CMS content payload is too large");
  if (usesCloudflareContentStore()) { const expected = revision as { etag?: string; revision?: string } | null; const current = await readCloudflareContentState(); if (expected === null) { if (current) return false; } else if (!current || current.etag !== expected.etag || current.state.revision !== expected.revision) return false; try { await writeCloudflareContentState(createCloudflareContentState(content, current?.state.relationships || []), current?.etag || null); return true; } catch (error) { if (isCloudflareConditionalWriteConflict(error)) return false; throw error; } }
  if (isD1DatabaseConfigured()) { if (revision === null) return await d1InsertContentIfAbsent(content); return await d1UpdateContentIfUnchanged(revision, content); }
  await ensureContentTable();
  if (revision === null) {
    const inserted = await sql()`INSERT INTO studio_content (id, content, updated_at) VALUES (1, ${JSON.stringify(content)}::jsonb, now()) ON CONFLICT (id) DO NOTHING RETURNING id` as { id: number }[];
    return inserted.length === 1;
  }
  const updated = await sql()`UPDATE studio_content SET content = ${JSON.stringify(content)}::jsonb, updated_at = now() WHERE id = 1 AND content = ${JSON.stringify(revision)}::jsonb RETURNING id` as { id: number }[];
  return updated.length === 1;
}
export function getContentErrorDetails(error: unknown) { return errorDetails(error); }
export function getMergedContentSnapshot() { return mergedSnapshot; }
export function isSnapshotOnlyBuild() { return isProductionBuild(); }
export function contentCacheTag() { return PUBLIC_CONTENT_CACHE_TAG; }
export function contentCacheRevalidateSeconds() { return PUBLIC_CONTENT_REVALIDATE_SECONDS; }
export function logReadContentError(error: unknown, context: string) { logContentReadError(error, context); }
export function readContentTransferRiskSummary() { return { public: "readPublicContent/readPublishedContent uses one tagged shared cache entry with a 1-hour revalidate; metadata and page rendering share it", studioGet: "GET /api/studio reads the active Cloudflare content object when the Cloudflare store is enabled", studioWrite: "PUT /api/studio writes the active Cloudflare content object when the Cloudflare store is enabled", legacy: "Neon studio_content remains available only when the Cloudflare store is disabled", build: "Production builds use merged-content.json when NEXT_PHASE=phase-production-build or RADAR_SKIP_DATABASE=1" }; }
