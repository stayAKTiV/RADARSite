import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import {
  contentCacheTag,
  hasContentDatabase,
  logReadContentError,
  normalizeContent,
  readContentWriteSnapshot,
  writeContentIfUnchanged,
  type CmsRecord,
} from "@/lib/content-server";
import { getSessionCookieName, hasDatabase, isSessionValid } from "@/lib/studio-server";
import { temporaryNotionImageBlocker } from "@/lib/notion-image-hygiene";
import { temporaryImageUrlBlocker } from "@/lib/article-image-slots";
import { isSameOriginMutation, rateLimitDurable } from "@/lib/request-security";
import type { BulkAction, BulkActionResult } from "@/components/admin/studio-types";

export const dynamic = "force-dynamic";

const BULK_ACTIONS: BulkAction[] = ["publish", "archive", "delete"];
const MAX_BULK_IDS = 100;

function json(data: unknown, init?: ResponseInit) {
  const response = NextResponse.json(data, init);
  response.headers.set("Cache-Control", "no-store, max-age=0");
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}

function text(value: unknown, max = 5000) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function recordTitle(record: CmsRecord) {
  return text(record.title || record.name, 300) || "Untitled article";
}

/**
 * Pure, side-effect-free bulk reducer.
 *
 * Kept separate from the HTTP handler so the contract test can exercise every
 * branch (publish guard, archive, delete, missing id) without a database.
 *
 * Rules:
 *  - `delete` removes the record from the collection.
 *  - `publish` refuses records that would go live with a temporary image URL or
 *    without a title/slug, and reports the reason instead of silently skipping.
 *  - `archive` only flips the status; the record stays in the collection.
 *  - Ids that do not exist are reported as failures, never ignored.
 */
export function applyBulkAction(records: CmsRecord[], ids: string[], action: BulkAction) {
  const wanted = new Set(ids.filter(Boolean));
  const results: BulkActionResult[] = [];
  const next: CmsRecord[] = [];

  for (const record of records) {
    const id = text(record.id, 120);
    if (!wanted.has(id)) {
      next.push(record);
      continue;
    }
    wanted.delete(id);
    const title = recordTitle(record);

    if (action === "delete") {
      results.push({ id, title, ok: true, status: "deleted" });
      continue;
    }

    if (action === "publish") {
      if (!text(record.title || record.name, 300) || !text(record.slug, 300)) {
        results.push({ id, title, ok: false, reason: "Add a title and a permalink before publishing." });
        next.push(record);
        continue;
      }
      const blocker =
        temporaryNotionImageBlocker(record as Record<string, unknown>) ??
        temporaryImageUrlBlocker(record as Record<string, unknown>);
      if (blocker) {
        results.push({ id, title, ok: false, reason: blocker });
        next.push(record);
        continue;
      }
      next.push({
        ...record,
        status: "published",
        publishedAt: text(record.publishedAt, 100) || text(record.date, 100) || new Date().toISOString().slice(0, 10),
      });
      results.push({ id, title, ok: true, status: "published" });
      continue;
    }

    next.push({ ...record, status: "archived" });
    results.push({ id, title, ok: true, status: "archived" });
  }

  for (const id of wanted) {
    results.push({ id, title: "", ok: false, reason: "This article no longer exists. Reload the list and try again." });
  }

  return { next, results };
}

export async function POST(request: NextRequest) {
  if (!isSameOriginMutation(request)) return json({ error: "Cross-origin mutation rejected" }, { status: 403 });

  const limit = await rateLimitDurable(request, "studio-bulk", 30, { failClosed: true });
  if (!limit.allowed) {
    return json({ error: "Too many bulk actions. Wait a moment and try again." }, { status: 429, headers: { "Retry-After": String(limit.retryAfter) } });
  }

  if (!isSessionValid(request.cookies.get(getSessionCookieName())?.value)) {
    return json({ error: "Admin authentication required" }, { status: 401 });
  }

  if (!hasDatabase()) return json({ error: "DATABASE_URL is not configured" }, { status: 503 });
  if (!hasContentDatabase()) return json({ error: "The content store is not configured" }, { status: 503 });

  if (!(request.headers.get("content-type") || "").toLowerCase().includes("application/json")) {
    return json({ error: "A JSON body is required" }, { status: 415 });
  }

  const body = (await request.json().catch(() => null)) as { action?: unknown; ids?: unknown } | null;
  const action = text(body?.action, 20) as BulkAction;
  if (!BULK_ACTIONS.includes(action)) {
    return json({ error: "Choose a bulk action: publish, archive or delete." }, { status: 400 });
  }

  const ids = Array.isArray(body?.ids)
    ? Array.from(new Set(body.ids.filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter(Boolean)))
    : [];
  if (ids.length === 0) return json({ error: "Select at least one article." }, { status: 400 });
  if (ids.length > MAX_BULK_IDS) {
    return json({ error: `Apply this action to ${MAX_BULK_IDS} articles or fewer at a time.` }, { status: 400 });
  }

  try {
    const snapshot = await readContentWriteSnapshot();
    const current = snapshot.content;
    const records = current.articles.map((item) => item as CmsRecord);
    const { next, results } = applyBulkAction(records, ids, action);

    const applied = results.filter((item) => item.ok).length;
    const failed = results.length - applied;

    // Nothing changed: report the reasons without touching the store, so a
    // blocked publish never bumps the revision or invalidates the public cache.
    if (applied === 0) {
      return json({ applied, failed, results, action });
    }

    const written = await writeContentIfUnchanged(snapshot.revision, normalizeContent({ ...current, articles: next }));
    if (!written) {
      return json(
        {
          error: "The CMS changed while this bulk action was running. Nothing was applied — reload the list and try again.",
          code: "concurrent_cms_update",
        },
        { status: 409 },
      );
    }

    revalidateTag(contentCacheTag(), { expire: 0 });
    return json({ applied, failed, results, action });
  } catch (error) {
    logReadContentError(error, "Studio bulk action failed");
    const message = error instanceof Error ? error.message : "Unable to apply the bulk action";
    return json({ error: message }, { status: message.includes("payload is too large") ? 413 : 400 });
  }
}
