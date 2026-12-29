"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import {
  Badge,
  Button,
  Card,
  Icon,
  Notice,
  Spinner,
  StatCard,
  cx,
  eyebrowClass,
  statusTone,
} from "@/components/admin/studio-ui";
import type { ArticleListItem, LibraryResponse } from "@/components/admin/studio-types";

type PendingPayload = {
  checkedAt: string;
  releasesChecked: number;
  summary: { total: number; critical: number; warning: number; info: number };
  issues: Array<{ code: string; severity: "critical" | "warning" | "info"; title: string; entityLabel: string; evidence: string; suggestedAction: string }>;
};

export function DashboardView({
  onOpenArticle,
  onNewArticle,
  onGoTo,
  refreshKey,
}: {
  onOpenArticle: (id: string) => void;
  onNewArticle: () => void;
  onGoTo: (view: "articles" | "media" | "health" | "music" | "charts" | "tracks" | "site" | "tools") => void;
  refreshKey: number;
}) {
  const [library, setLibrary] = useState<LibraryResponse | null>(null);
  const [pending, setPending] = useState<PendingPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [libraryResponse, pendingResponse] = await Promise.all([
        fetch("/api/studio?view=library&page=1&pageSize=25&sort=updated", { cache: "no-store" }),
        fetch("/api/studio/pending-issues", { cache: "no-store" }),
      ]);
      if (libraryResponse.ok) setLibrary((await libraryResponse.json()) as LibraryResponse);
      else setError("The article library could not be loaded.");
      if (pendingResponse.ok) setPending((await pendingResponse.json()) as PendingPayload);
      else setPending(null);
    } catch {
      setError("The Studio could not reach the content service.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load, refreshKey]);

  const issueSummary = pending?.summary ?? {
    total: pending?.issues?.length ?? 0,
    critical: pending?.issues?.filter((issue) => issue.severity === "critical").length ?? 0,
    warning: pending?.issues?.filter((issue) => issue.severity === "warning").length ?? 0,
    info: pending?.issues?.filter((issue) => issue.severity === "info").length ?? 0,
  };
  const items: ArticleListItem[] = library?.items || [];
  const published = items.filter((item) => item.status === "published").length;
  const drafts = items.filter((item) => item.status === "draft").length;
  const needsReview = items.filter((item) => item.needsTaxonomyReview).length;
  const recent = items.slice(0, 6);
  const critical = issueSummary.critical;
  const warnings = issueSummary.warning;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className={eyebrowClass}>Overview</p>
          <h1 className="mt-1 text-2xl font-black uppercase tracking-tight text-neutral-100">Dashboard</h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-neutral-500">
            Everything you publish on RADARCharts starts here. Write an article, attach its images, then publish when it is ready.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={onNewArticle}>
            <Icon name="plus" /> New article
          </Button>
          <Button onClick={() => onGoTo("articles")}>All articles</Button>
        </div>
      </header>

      {error ? (
        <Notice tone="danger" role="alert">
          {error}
        </Notice>
      ) : null}

      {loading ? (
        <Spinner label="Loading dashboard" />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Published" value={published} hint="Live on the site" tone="success" onClick={() => onGoTo("articles")} />
            <StatCard label="Drafts" value={drafts} hint="Private until published" tone="warning" onClick={() => onGoTo("articles")} />
            <StatCard label="Needs review" value={needsReview} hint="Taxonomy to confirm" tone={needsReview ? "warning" : "neutral"} onClick={() => onGoTo("articles")} />
            <StatCard
              label="Open issues"
              value={pending ? issueSummary.total : "—"}
              hint={pending ? `${critical} critical · ${warnings} warning` : "Health check unavailable"}
              tone={critical ? "danger" : warnings ? "warning" : "success"}
              onClick={() => onGoTo("health")}
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
            <Card
              title="Recently updated"
              description="The last articles touched in the editorial desk."
              actions={
                <Button size="sm" variant="ghost" onClick={() => onGoTo("articles")}>
                  View all <Icon name="chevron" className="h-3 w-3" />
                </Button>
              }
              bodyClassName="p-0"
            >
              {recent.length === 0 ? (
                <div className="px-4 py-10 text-center">
                  <p className="text-sm font-bold uppercase tracking-wide text-neutral-300">Nothing here yet</p>
                  <p className="mt-2 text-xs text-neutral-500">Your first article will appear here.</p>
                  <Button variant="primary" size="sm" className="mt-4" onClick={onNewArticle}>
                    <Icon name="plus" /> New article
                  </Button>
                </div>
              ) : (
                <ul className="divide-y divide-neutral-800">
                  {recent.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => onOpenArticle(item.id)}
                        className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-neutral-800/40"
                      >
                        <div className="relative h-10 w-14 shrink-0 overflow-hidden border border-neutral-800 bg-neutral-800">
                          {item.featuredImage ? (
                            <Image src={item.featuredImage} alt="" fill sizes="56px" unoptimized className="object-cover" />
                          ) : (
                            <span className="flex h-full w-full items-center justify-center text-neutral-600">
                              <Icon name="image" className="h-4 w-4" />
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-neutral-100">{item.title}</p>
                          <p className="truncate font-mono text-[10px] uppercase tracking-wider text-neutral-500">
                            {item.editorialType || "Press"} · {item.date ? item.date.slice(0, 10) : "no date"}
                          </p>
                        </div>
                        <Badge tone={statusTone(item.status)}>{item.status}</Badge>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <div className="space-y-4">
              <Card title="Quick actions" bodyClassName="space-y-2">
                {(
                  [
                    ["articles", "article", "Write an article", "Draft, edit and publish"],
                    ["media", "media", "Media library", "Upload and reuse images"],
                    ["music", "music", "Release links", "Generate release panels"],
                    ["charts", "chart", "Charts", "Manage playlists"],
                    ["tracks", "track", "Track stories", "Track-centred editorial"],
                    ["site", "site", "Site composition", "Homepage and tickers"],
                    ["health", "health", "Health check", "Pending issues"],
                    ["tools", "tools", "Tools", "Migration and diagnostics"],
                  ] as const
                ).map(([view, icon, label, hint]) => (
                  <button
                    key={view}
                    type="button"
                    onClick={() => onGoTo(view)}
                    className="flex w-full items-center gap-3 border border-neutral-800 bg-neutral-950 px-3 py-2.5 text-left transition hover:border-neutral-500"
                  >
                    <span className="text-neutral-400">
                      <Icon name={icon} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-bold uppercase tracking-wide text-neutral-200">{label}</span>
                      <span className="block truncate text-[11px] text-neutral-500">{hint}</span>
                    </span>
                    <Icon name="chevron" className="h-3 w-3 text-neutral-600" />
                  </button>
                ))}
              </Card>

              <Card title="Site health" bodyClassName="space-y-2">
                {pending ? (
                  <>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-neutral-400">Releases checked</span>
                      <span className="font-mono text-neutral-200">{pending.releasesChecked}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-neutral-400">Critical</span>
                      <Badge tone={critical ? "danger" : "success"}>{critical}</Badge>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-neutral-400">Warnings</span>
                      <Badge tone={warnings ? "warning" : "success"}>{warnings}</Badge>
                    </div>
                    <p className="pt-1 text-[11px] leading-relaxed text-neutral-500">
                      Last checked {new Date(pending.checkedAt).toLocaleString()}.
                    </p>
                    <Button size="sm" className="w-full" onClick={() => onGoTo("health")}>
                      Open health check
                    </Button>
                  </>
                ) : (
                  <p className="text-xs leading-relaxed text-neutral-500">The health check is unavailable right now. Open the health page to retry.</p>
                )}
              </Card>
            </div>
          </div>

          <Card title="How publishing works" description="A short guide for anyone new to the desk.">
            <ol className="grid gap-3 sm:grid-cols-3">
              {[
                ["1", "Write", "Add a title, excerpt and body. Use the Visual tab to write as it will appear, or the HTML tab for precise markup."],
                ["2", "Attach images", "Set a featured image and any inline images. The image checklist shows anything still missing."],
                ["3", "Publish", "Choose Publish when the checklist is clear. Drafts stay private until you do."],
              ].map(([step, title, body]) => (
                <li key={step} className="border border-neutral-800 bg-neutral-950 p-3">
                  <span className={cx("inline-flex h-6 w-6 items-center justify-center border border-neutral-700 font-mono text-[11px] font-bold text-neutral-200")}>{step}</span>
                  <p className="mt-2 text-xs font-bold uppercase tracking-wide text-neutral-200">{title}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-neutral-500">{body}</p>
                </li>
              ))}
            </ol>
          </Card>
        </>
      )}
    </div>
  );
}
