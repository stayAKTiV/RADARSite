import { decode } from "html-entities";
import { readContent, type CmsRecord, type ContentCollections } from "@/lib/content-server";
import { normalizeTagQuotes } from "@/lib/notion-image-hygiene";
import { classifySection, editorialExcerpt, editorialTitle, normalizeEditorialContent } from "@/lib/editorial-normalization";
import { deriveEditorialTaxonomy } from "@/lib/cms-taxonomy";
import { getEffectiveImageUrl } from "@/lib/effective-image-url";

export type EditorialType = "article" | "interview" | "spotlight" | "magazine";
export type EditorialStatus = "draft" | "published" | "archived";
export type SourceProvider = "radarcharts" | "legacy";
export type MigrationSource = { provider: SourceProvider; endpoint: string; label: string };

const SOURCES: Record<SourceProvider, MigrationSource> = {
  radarcharts: {
    provider: "radarcharts",
    endpoint: process.env.RADARCHARTS_WORDPRESS_API || "https://radarcharts.net/wp-json/wp/v2/posts",
    label: "Current RADARCharts source",
  },
  legacy: {
    provider: "legacy",
    endpoint: "https://public-api.wordpress.com/rest/v1.1/sites/remradar.wordpress.com/posts/",
    label: "Legacy remRADAR WordPress.com source",
  },
};

const MAX_HTML = 2_000_000;
const allowedTags = new Set(["p", "br", "h2", "h3", "h4", "strong", "em", "b", "i", "blockquote", "ul", "ol", "li", "a", "figure", "figcaption", "img", "hr", "iframe"]);
const allowedHosts = new Set(["open.spotify.com", "www.youtube.com", "youtube.com", "www.youtube-nocookie.com", "youtube-nocookie.com", "w.soundcloud.com", "soundcloud.com", "www.instagram.com", "instagram.com"]);

function decodeEntities(value: string) {
  return decode(value, { level: "all" }).normalize("NFKC");
}

function escapeAttr(value: string) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * Collapses repeated attributes on a single tag, keeping the first occurrence.
 * The iframe wrapper step appends `loading` and `referrerpolicy` on every pass,
 * so a body that is sanitized more than once (Studio write, then render, then
 * the Notion publish path) accumulated duplicates and a stray closing tag.
 */
function dedupeAttributes(attrs: string) {
  const seen = new Set<string>();
  return (attrs.match(/([a-zA-Z:-]+)(?:\s*=\s*"[^"]*")?/g) || [])
    .filter((token) => {
      const key = token.split("=")[0].trim().toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .join(" ");
}

function safeUrl(value: string, kind: "link" | "image" | "iframe") {
  if (kind === "image" && value.startsWith("/") && !value.startsWith("//")) return value;
  try {
    const url = new URL(value);
    // Imported CMS markup mixes http/https for the same uploads host. Upgrade
    // instead of dropping so historical inline media survives sanitization; the
    // site CSP (upgrade-insecure-requests) applies the same policy site-wide.
    if (url.protocol === "http:") url.protocol = "https:";
    if (url.protocol !== "https:") return "";
    if (kind === "iframe" && !allowedHosts.has(url.hostname)) return "";
    return url.toString();
  } catch {
    return "";
  }
}

function socialFallbacks(source: string) {
  return source.replace(/<blockquote\b[\s\S]*?<\/blockquote>/gi, (block) => {
    if (!/(instagram-media|data-instgrm-permalink|data-permalink)/i.test(block)) return block;
    const raw = block.match(/data-instgrm-permalink\s*=\s*["']([^"']+)|data-permalink\s*=\s*["']([^"']+)|((?:https?:)?\/\/(?:www\.)?instagram\.com\/(?:p|reel)\/[^"'\s?]+)/i);
    const url = safeUrl(decodeEntities(raw?.[1] || raw?.[2] || raw?.[3] || ""), "link");
    return url ? `<p class="editorial-embed-fallback">Instagram embed preserved as a safe link: <a href="${escapeAttr(url)}">View the original post on Instagram</a></p>` : `<p class="editorial-embed-fallback">An Instagram embed was preserved as an unavailable external post.</p>`;
  }).replace(/<script\b[^>]*src\s*=\s*["'][^"']*instagram[^"']*["'][^>]*>[\s\S]*?<\/script>/gi, "");
}

const EMBED_LINK_PROVIDERS: Record<string, string> = {
  "instagram.com": "Instagram",
  "www.instagram.com": "Instagram",
  "tiktok.com": "TikTok",
  "www.tiktok.com": "TikTok",
  "twitter.com": "X (Twitter)",
  "www.twitter.com": "X (Twitter)",
  "x.com": "X (Twitter)",
  "facebook.com": "Facebook",
  "www.facebook.com": "Facebook",
};

/** Embeds from hosts outside the iframe allowlist degrade to a safe outbound link instead of vanishing. */
function embedLinkFallback(attrs: string) {
  const raw = attrs.match(/\bsrc\s*=\s*["']([^"']+)["']/i)?.[1] || "";
  const url = safeUrl(decodeEntities(raw), "link");
  if (!url) return "";
  let host = "";
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
  const provider = EMBED_LINK_PROVIDERS[host];
  if (!provider) return "";
  return `<p class="editorial-embed-fallback">${provider} embed preserved as a safe link: <a href="${escapeAttr(url)}" rel="noopener noreferrer" target="_blank">View the original post on ${provider}</a></p>`;
}

function instagramEmbeds(source: string) {
  return source.replace(/<embed\b[^>]*\bsrc\s*=\s*["'](https?:\/\/(?:www\.)?instagram\.com\/(?:p|reel|tv)\/([A-Za-z0-9_-]+)(?:\?[^"']*)?)["'][^>]*>\s*<\/embed>/gi, (_, rawUrl: string) => {
    const url = safeUrl(decodeEntities(rawUrl), "iframe");
    if (!url) return "";
    const path = new URL(url).pathname.match(/\/(p|reel|tv)\/([A-Za-z0-9_-]+)/i);
    if (!path) return "";
    return `<iframe title="Instagram post" width="100%" height="700" loading="lazy" allowtransparency="true" src="https://www.instagram.com/${path[1].toLowerCase()}/${path[2]}/embed"></iframe>`;
  });
}

function spotifyEmbeds(source: string) {
  const embed = (type: string, id: string) => {
    const height = type === "track" ? "152" : "352";
    return `<figure class="spotify-embed"><iframe title="Spotify ${type} player" width="100%" height="${height}" frameborder="0" allowfullscreen allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" src="https://open.spotify.com/embed/${type}/${id}"></iframe></figure>`;
  };
  return source
    .replace(/<p\b[^>]*>\s*<a\b[^>]*\bhref=["']https:\/\/open\.spotify\.com\/(?:intl-[a-z]{2}(?:-[A-Z]{2})?\/)?(track|album|playlist|episode|show)\/([A-Za-z0-9]+)(?:\?[^"']*)?["'][^>]*>[\s\S]*?<\/a>\s*<\/p>/gi, (_, type: string, id: string) => embed(type, id))
    .replace(/<a\b[^>]*\bhref=["']https:\/\/open\.spotify\.com\/(?:intl-[a-z]{2}(?:-[A-Z]{2})?\/)?(track|album|playlist|episode|show)\/([A-Za-z0-9]+)(?:\?[^"']*)?["'][^>]*>[\s\S]*?<\/a>/gi, (_, type: string, id: string) => embed(type, id))
    .replace(/<p\b[^>]*>\s*https:\/\/open\.spotify\.com\/(?:intl-[a-z]{2}(?:-[A-Z]{2})?\/)?(track|album|playlist|episode|show)\/([A-Za-z0-9]+)(?:\?[^<\s]*)?\s*<\/p>/gi, (_, type: string, id: string) => embed(type, id))
    .replace(/(?<![\w/="'])https:\/\/open\.spotify\.com\/(?:intl-[a-z]{2}(?:-[A-Z]{2})?\/)?(track|album|playlist|episode|show)\/([A-Za-z0-9]+)(?:\?[^\s<]*)?/gi, (_, type: string, id: string) => embed(type, id));
}

/** Converts known WordPress HTML into the deliberately small, safe editorial subset. */
export function sanitizeEditorialHtml(input: unknown) {
  const source = instagramEmbeds(spotifyEmbeds(socialFallbacks(normalizeTagQuotes(typeof input === "string" ? input.slice(0, MAX_HTML) : ""))));
  return source
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\/?(script|style|object|embed|form|svg|math|link|meta|noscript)[^>]*>/gi, "")
    // Closing tags for elements outside the allowlist are dropped, mirroring the
    // opening-tag rule below. Without this a closing </div> survived while its
    // opening tag was discarded, leaving an orphan tag that broke the layout.
    .replace(/<\/([a-z0-9-]+)\s*>/gi, (_, tag: string) => (allowedTags.has(tag.toLowerCase()) ? `</${tag.toLowerCase()}>` : ""))
    .replace(/<([a-z0-9-]+)([^>]*)>/gi, (_, tag: string, attrs: string) => {
      const name = tag.toLowerCase();
      if (!allowedTags.has(name)) return "";
      if (name === "br" || name === "hr") return `<${name}>`;
      const kept: string[] = [];
      for (const match of attrs.matchAll(/([a-zA-Z:-]+)\s*=\s*(["'])(.*?)\2/g)) {
        const key = match[1].toLowerCase();
        const value = decodeEntities(match[3]);
        if (key.startsWith("on") || key === "style" || key === "class" || key === "id" || key === "srcset") continue;
        if (key === "href") {
          const url = safeUrl(value, "link");
          if (url) kept.push(`href="${escapeAttr(url)}" rel="noopener noreferrer" target="_blank"`);
        } else if (key === "src" && (name === "img" || name === "iframe")) {
          const url = safeUrl(value, name === "img" ? "image" : "iframe");
          const effectiveUrl = name === "img" ? getEffectiveImageUrl(url).effectiveUrl : url;
          if (effectiveUrl) kept.push(`src="${escapeAttr(effectiveUrl)}"`);
        } else if (["alt", "title", "width", "height", "allow", "allowfullscreen", "allowtransparency", "loading", "referrerpolicy"].includes(key)) {
          kept.push(`${key}="${escapeAttr(value.slice(0, 300))}"`);
        }
      }
      // Empty image sources create a second request for the current page and
      // render as broken media in browsers. They are common in legacy CMS
      // markup when an editor removed an image but left its placeholder tag.
      if (name === "img" && !kept.some((item) => item.startsWith("src="))) return "";
      if (name === "iframe" && !kept.some((item) => item.startsWith("src="))) return embedLinkFallback(attrs);
      const generatedClass = name === "img" ? ` class="editorial-media"` : "";
      // Inline images must be block-level media, not text-flow elements. A bare
      // <img> inherits the paragraph's inline formatting and renders at its
      // intrinsic size, which breaks the article column. Wrapping it in a
      // <figure> gives it the same full-width treatment as a Notion image block.
      // Idempotent: an image already inside a <figure> is left alone by the
      // post-pass below, which only wraps images that are still bare.
      return `<${name}${generatedClass}${kept.length ? ` ${kept.join(" ")}` : ""}>`;
    })
    .replace(/(<figure\b[^>]*>\s*)?(<img\b[^>]*class="editorial-media"[^>]*>)(?!\s*<\/figure>)/gi, (match, figureOpen: string | undefined, img: string) => (figureOpen ? match : `<figure>${img}</figure>`))
    .replace(/<iframe([^>]*)>(?:\s*<\/iframe>)?/gi, (_, attrs: string) => {
      // Spotify embeds need their intrinsic player height (152px tracks vs the
      // 352px large players); the wrapper modifier keeps the absolutely
      // positioned iframe from being cropped by the default 16/9 box.
      const spotify = /src=["']https:\/\/open\.spotify\.com\/embed\/(track|album|playlist|episode|show)\//i.exec(attrs);
      const instagram = /src=["']https:\/\/(?:www\.)?instagram\.com\/(?:p|reel|tv)\/[^"']+\/embed/i.test(attrs);
      const modifier = spotify ? (spotify[1].toLowerCase() === "track" ? " editorial-embed--spotify-track" : " editorial-embed--spotify-large") : instagram ? " editorial-embed--instagram" : "";
      // Re-wrapping an already-wrapped iframe must not stack attributes: strip
      // any existing loading/referrerpolicy and collapse duplicates so the
      // function stays idempotent across repeated sanitize passes.
      const clean = dedupeAttributes(attrs).replace(/\s*\b(loading|referrerpolicy)\s*=\s*"[^"]*"/gi, "").trim();
      return `<div class="editorial-embed${modifier}"><iframe${clean ? ` ${clean}` : ""} loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`;
    })
    .replace(/<p>\s*<\/p>/gi, "")
    .trim();
}

export function text(value: unknown) {
  return typeof value === "string"
    ? decodeEntities(value).replace(/<[^>]*>/g, "").replace(/[<>]/g, "").trim().slice(0, 5000)
    : "";
}

function field(value: unknown) {
  return typeof value === "string" ? value : value && typeof value === "object" && "rendered" in value && typeof value.rendered === "string" ? value.rendered : "";
}

function taxonomy(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value) ? Object.keys(value as object).slice(0, 50) : [];
}

type WordPressPost = {
  ID?: number;
  id?: number;
  slug?: string;
  title?: string | { rendered?: string };
  content?: string | { rendered?: string };
  excerpt?: string | { rendered?: string };
  date?: string;
  modified?: string;
  URL?: string;
  link?: string;
  featured_image?: string;
  post_thumbnail?: { URL?: string };
  author?: { name?: string };
  categories?: Record<string, unknown> | number[];
  tags?: Record<string, unknown> | number[];
};

function classify(post: WordPressPost): EditorialType {
  const haystack = `${field(post.title)} ${field(post.content)} ${taxonomy(post.categories).join(" ")}`.toLowerCase();
  if (/interview|conversation|q&a/.test(haystack)) return "interview";
  if (/spotlight|artist spotlight|creative director/.test(haystack)) return "spotlight";
  return "article";
}

function inlineImages(post: WordPressPost) {
  return [...field(post.content).matchAll(/<img\b[^>]*(?:src|srcset|data-src|data-lazy-src|data-original|data-orig-file|data-large-file)\s*=\s*(["'])(.*?)\1[^>]*>/gi)]
    .flatMap((match) => match[2].split(",").map((candidate) => candidate.trim().split(/\s+/)[0]))
    .map((value) => safeUrl(decodeEntities(value), "image"))
    .filter(Boolean);
}

function featuredImage(post: WordPressPost) {
  return safeUrl(post.featured_image || post.post_thumbnail?.URL || "", "image") || inlineImages(post)[0] || "";
}

function sourceWarnings(post: WordPressPost, usedInlineFallback: boolean, html: string) {
  const warnings: string[] = [];
  if (!post.featured_image && !post.post_thumbnail?.URL && usedInlineFallback) warnings.push("Featured image metadata was missing; first live inline source image used as fallback.");
  if (!featuredImage(post)) warnings.push("No featured or live inline image URL was available.");
  if (/(instagram-media|data-instgrm-permalink)/i.test(field(post.content))) warnings.push("Instagram embed preserved as a safe outbound link; provider script was not executed.");
  if (!html) warnings.push("Content did not contain a supported HTML body.");
  return warnings;
}

function toRecord(post: WordPressPost, source: MigrationSource): CmsRecord {
  const sourceId = String(post.ID ?? post.id ?? "");
  const rawTitle = field(post.title);
  const rawContent = field(post.content);
  const rawExcerpt = field(post.excerpt);
  const html = sanitizeEditorialHtml(rawContent);
  const image = featuredImage(post);
  const originalImage = post.featured_image || post.post_thumbnail?.URL || "";
  const normalized = normalizeEditorialContent({ title: rawTitle, name: rawTitle, excerpt: rawExcerpt, subtitle: rawExcerpt, body: text(rawContent), bodyHtml: html, slug: text(post.slug) || `${source.provider}-${sourceId}` });
  const base: CmsRecord = {
    id: `${source.provider}-${sourceId}`,
    sourceId,
    sourceProvider: source.provider,
    sourceUrl: post.URL || post.link || `${source.endpoint}/${sourceId}`,
    slug: normalized.slug,
    title: normalized.title,
    subtitle: normalized.excerpt,
    excerpt: normalized.excerpt,
    body: normalized.body,
    bodyHtml: html,
    featuredImage: image,
    imageUrl: image,
    publishedAt: post.date,
    sourceModifiedAt: post.modified,
    date: post.date,
    status: "published",
    author: text(post.author?.name),
    categories: taxonomy(post.categories),
    tags: taxonomy(post.tags),
    editorialType: classify(post),
    metaTitle: normalized.title,
    metaDescription: normalized.excerpt,
    canonicalUrl: post.URL || post.link || "",
    migrationWarnings: sourceWarnings(post, !originalImage && Boolean(image), html),
  };
  const derivedTaxonomy = deriveEditorialTaxonomy(base);
  const section = derivedTaxonomy.projectSection === "Motherland" ? "motherland-radar" : derivedTaxonomy.editorialType === "Magazine" ? "magazine" : derivedTaxonomy.editorialType === "Spotlight" ? "discovery-spot" : "radar-articles";
  const classification = classifySection(base);
  return { ...base, editorialType: derivedTaxonomy.editorialType || undefined, magazineSubtype: derivedTaxonomy.magazineSubtype, projectSection: derivedTaxonomy.projectSection, section, migrationWarnings: [...(base.migrationWarnings || []), ...(classification.confidence === "low" ? ["Low-confidence section classification requires editorial review."] : []), ...(derivedTaxonomy.needsReview ? ["Canonical editorial taxonomy requires manual review."] : [])] };
}

function reconcileRecord(existing: CmsRecord, incoming: CmsRecord): CmsRecord {
  const preserve = (key: keyof CmsRecord) => typeof existing[key] === "string" && Boolean(String(existing[key]).trim());
  const sourceSnapshot = existing.sourceSnapshot && typeof existing.sourceSnapshot === "object" ? existing.sourceSnapshot as Record<string, unknown> : {};
  const merged = { ...incoming, ...existing };
  const editableKeys = ["slug", "title", "excerpt", "subtitle", "body", "bodyHtml", "featuredImage", "imageUrl", "section"] as const;
  for (const key of editableKeys) {
    const previousSource = typeof sourceSnapshot[key] === "string" ? sourceSnapshot[key] : undefined;
    const cmsValue = existing[key];
    const nextValue = incoming[key];
    const manuallyEdited = previousSource !== undefined && cmsValue !== previousSource;
    const sourceChanged = previousSource !== undefined && nextValue !== previousSource;
    if (manuallyEdited && sourceChanged && cmsValue !== nextValue) {
      merged.migrationWarnings = [...new Set([...(merged.migrationWarnings || []), `Field conflict requires review: ${key}.`])];
      continue;
    }
    if (!manuallyEdited && sourceChanged) merged[key] = nextValue || "";
    else if (!preserve(key)) merged[key] = nextValue || "";
  }
  return { ...merged, id: incoming.id || existing.id, sourceId: incoming.sourceId || existing.sourceId, sourceProvider: incoming.sourceProvider || existing.sourceProvider, sourceUrl: incoming.sourceUrl || existing.sourceUrl, editorialType: existing.editorialType || incoming.editorialType, categories: existing.categories?.length ? existing.categories : incoming.categories, tags: existing.tags?.length ? existing.tags : incoming.tags, migrationWarnings: [...new Set([...(incoming.migrationWarnings || []), ...(existing.migrationWarnings || [])])] };
}

async function fetchPage(source: MigrationSource, page: number, number = 100) {
  const separator = source.endpoint.includes("?") ? "&" : "?";
  const query = source.provider === "legacy" ? `number=${number}&page=${page}&fields=ID,slug,title,content,excerpt,date,URL,featured_image,post_thumbnail,author,categories,tags` : `per_page=${number}&page=${page}&_embed=1`;
  const response = await fetch(`${source.endpoint}${separator}${query}`, { headers: { accept: "application/json" }, next: { revalidate: 300 } });
  if (!response.ok) throw new Error(`${source.label} returned HTTP ${response.status}`);
  const payload = await response.json() as { found?: number; posts?: WordPressPost[] } | WordPressPost[];
  return Array.isArray(payload) ? { found: Number(response.headers.get("x-wp-total") || payload.length), posts: payload } : { found: payload.found || Number(response.headers.get("x-wp-total") || payload.posts?.length || 0), posts: payload.posts || [] };
}

export async function importWordPressArchive(options: { dryRun?: boolean; updateExisting?: boolean; sourceProvider?: SourceProvider } = {}) {
  const source = SOURCES[options.sourceProvider || "radarcharts"];
  const first = await fetchPage(source, 1);
  const posts = [...first.posts];
  const totalPages = Math.ceil((first.found || posts.length) / 100);
  for (let page = 2; page <= totalPages; page++) posts.push(...(await fetchPage(source, page)).posts);
  const current = await readContent();
  const existing = new Map<string, CmsRecord>(current.articles.map((item) => {
    const record = item as CmsRecord;
    return [`${String(record.sourceProvider || "radarsite")}:${String(record.sourceId || record.sourceUrl || record.slug)}`, record] as const;
  }));
  let imported = 0;
  let updated = 0;
  let skipped = 0;
  const records = posts.map((post) => toRecord(post, source));
  for (const record of records) {
    const key = `${String(record.sourceProvider)}:${String(record.sourceId || record.sourceUrl || record.slug)}`;
    const found = existing.get(key);
    if (found && !options.updateExisting) { skipped++; continue; }
    if (found) {
      const index = current.articles.findIndex((item) => item === found);
      current.articles[index] = reconcileRecord(found, record) as typeof current.articles[number];
      updated++;
    } else {
      current.articles.push(record as typeof current.articles[number]);
      imported++;
    }
  }
  if (!options.dryRun) await (await import("@/lib/content-server")).writeContent(current);
  const warnings = records.flatMap((record) => (record.migrationWarnings || []).map((warning) => ({ sourceId: record.sourceId, title: record.title, warning })));
  return {
    sourceProvider: source.provider,
    sourceEndpoint: source.endpoint,
    totalSourcePosts: first.found || posts.length,
    imported,
    updated,
    skipped,
    failed: 0,
    imagesDiscovered: records.filter((record) => record.featuredImage).length,
    imagesFailed: records.filter((record) => !record.featuredImage).length,
    remainingWarnings: warnings,
    dryRun: Boolean(options.dryRun),
  };
}

export function contentReconciliation(content: ContentCollections) {
  const records = content.articles.map((item) => item as CmsRecord);
  const duplicates = records.length - new Set(records.map((item) => `${item.sourceProvider || "radarsite"}:${item.sourceId || item.sourceUrl || item.slug}`)).size;
  const normalized = records.map((record) => ({ record, title: editorialTitle(record), excerpt: editorialExcerpt(record), classification: classifySection(record) }));
  return {
    radarSiteArticles: records.length,
    sourceIdentifiedArticles: records.filter((record) => record.sourceId || record.sourceUrl).length,
    duplicates,
    validTitles: normalized.filter(({ title }) => title !== "Editorial record requires review").length,
    missingTitles: normalized.filter(({ title }) => title === "Editorial record requires review").length,
    withExcerpts: normalized.filter(({ excerpt }) => Boolean(excerpt)).length,
    missingExcerpts: normalized.filter(({ excerpt }) => !excerpt).length,
    sections: Object.fromEntries(new Set(normalized.map(({ classification }) => classification.section)).values().map((section) => [section, normalized.filter(({ classification }) => classification.section === section).length])),
    manualReview: normalized.filter(({ classification }) => classification.confidence === "low").length,
  };
}
