/* eslint-disable @next/next/no-img-element -- ImageResponse requires raw img elements. */
import { ImageResponse } from "next/og";
import { NextResponse } from "next/server";
import { readPublishedArticleBySlug } from "@/lib/content-server";
import { normalizeEditorialRecord } from "@/lib/editorial-normalization";
import { getEffectiveImageUrl } from "@/lib/effective-image-url";
import { publicSiteUrl } from "@/lib/public-site";

export const runtime = "nodejs";
export const revalidate = 900;

const CACHE_CONTROL = "public, max-age=900, s-maxage=3600, stale-while-revalidate=86400";

type WorkerAssetFetcher = { fetch(request: Request): Promise<Response> };

async function imageDataUrl(source: string) {
  try {
    const url = new URL(getEffectiveImageUrl(source).effectiveUrl, publicSiteUrl());
    if (url.protocol !== "https:") return "";
    let response: Response | undefined;
    if (url.origin === new URL(publicSiteUrl()).origin) {
      try {
        const workerModule: { env: unknown } = await import("cloudflare:workers");
        const environment = workerModule.env as { ASSETS?: WorkerAssetFetcher };
        if (environment.ASSETS) {
          const assetResponse = await environment.ASSETS.fetch(new Request(url));
          if (assetResponse.ok) response = assetResponse;
        }
      } catch {
        // Local Node development and deployments without the ASSETS binding use fetch below.
      }
    }
    if (!response) response = await fetch(url, { signal: AbortSignal.timeout(12_000) });
    if (!response.ok) return "";
    const contentType = response.headers.get("content-type")?.split(";")[0] || "";
    if (!["image/jpeg", "image/png", "image/webp"].includes(contentType)) return "";
    const declaredLength = Number(response.headers.get("content-length") || 0);
    if (declaredLength > 8 * 1024 * 1024) return "";
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.byteLength > 8 * 1024 * 1024) return "";
    return `data:${contentType};base64,${bytes.toString("base64")}`;
  } catch {
    return "";
  }
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug: rawSlug } = await params;
  const slug = decodeURIComponent(rawSlug);
  const item = await readPublishedArticleBySlug(slug);
  if (!item) return NextResponse.json({ error: "Article not found" }, { status: 404 });
  const article = normalizeEditorialRecord(item);
  const title = article.title || "RADARCharts";
  const excerpt = (article.excerpt || article.metaDescription || "").slice(0, 180);
  const source = article.imageUrl || article.featuredImage || article.socialImage || "";
  const image = await imageDataUrl(source);
  const site = publicSiteUrl();
  const url = `${site}/ontheradar/articles/${encodeURIComponent(slug)}`;

  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", position: "relative", overflow: "hidden", background: "#050505", color: "#f7f7f2", fontFamily: "Arial, Helvetica, sans-serif" }}>
      {image ? <img src={image} alt="" width="1080" height="1920" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", transform: "scale(1.12)", opacity: .42 }} /> : null}
      <div style={{ display: "flex", position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(5,5,5,.86) 0%, rgba(5,5,5,.25) 32%, rgba(5,5,5,.94) 100%)" }} />
      <div style={{ display: "flex", position: "relative", flexDirection: "column", width: "100%", height: "100%", padding: "78px 66px 72px", boxSizing: "border-box" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", color: "#d9dee8", fontSize: 26, fontWeight: 800, letterSpacing: "5px" }}>
          <span>RADARCHARTS</span><span style={{ color: "#a8e51f" }}>BY REM</span>
        </div>
        <div style={{ display: "flex", flex: 1, flexDirection: "column", justifyContent: "center", alignItems: "center", paddingTop: 42, paddingBottom: 42 }}>
          <div style={{ display: "flex", width: "100%", height: 850, border: "5px solid rgba(247,247,242,.92)", borderRadius: 18, overflow: "hidden", background: "#161616", boxShadow: "0 28px 90px rgba(0,0,0,.5)" }}>
            {image ? <img src={image} alt="" width="948" height="850" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <div style={{ display: "flex", width: "100%", height: "100%", alignItems: "center", justifyContent: "center", color: "#a8e51f", fontSize: 64, fontWeight: 900 }}>ON THE RADAR</div>}
          </div>
          <div style={{ display: "flex", width: "100%", flexDirection: "column", marginTop: 42 }}>
            <div style={{ display: "flex", color: "#a8e51f", fontSize: 23, fontWeight: 800, letterSpacing: "6px", textTransform: "uppercase" }}>{article.editorialType || article.sectionLabel || "ON THE RADAR"}</div>
            <div style={{ display: "flex", marginTop: 20, fontSize: title.length > 70 ? 48 : 62, fontWeight: 900, lineHeight: 1.02, letterSpacing: "-2px", textTransform: "uppercase" }}>{title.slice(0, 115)}</div>
            {excerpt ? <div style={{ display: "flex", marginTop: 22, color: "rgba(247,247,242,.78)", fontSize: 27, lineHeight: 1.25 }}>{excerpt}</div> : null}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, borderTop: "2px solid rgba(247,247,242,.4)", paddingTop: 26 }}>
          <div style={{ display: "flex", color: "#a8e51f", fontSize: 25, fontWeight: 800, letterSpacing: "4px" }}>#OnTheRadar</div>
          <div style={{ display: "flex", color: "rgba(247,247,242,.8)", fontSize: 19 }}>{url}</div>
        </div>
      </div>
    </div>,
    { width: 1080, height: 1920, headers: { "Cache-Control": CACHE_CONTROL } },
  );
}
