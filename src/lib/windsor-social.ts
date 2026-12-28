import type { CmsRecord } from "@/lib/content-server";

type WindsorChannel = "instagram" | "facebook-story" | "facebook-page" | "linkedin" | "tiktok";

type DispatchInput = {
  channel: WindsorChannel;
  article: CmsRecord;
  canonicalUrl: string;
  socialCardUrl: string;
  storyImageUrl: string;
  fetcher?: typeof fetch;
};

type DispatchResult = { ok: true; receipt: string } | { ok: false; detail: string; uncertain?: boolean };

const ACCOUNTS = {
  instagram: { connector: "instagram", account: "17841462781571197", action: "create_story" },
  "facebook-story": { connector: "facebook_organic", account: "450834241455662", action: "create_photo_story" },
  "facebook-page": { connector: "facebook_organic", account: "450834241455662", action: "create_photo_post" },
  linkedin: { connector: "linkedin_organic", account: "106156593", action: "create_image_post" },
  tiktok: { connector: "tiktok_organic", account: "_000oiLH_6B3ywlwjtUjDba46IWqXkI4w7aM", action: "create_video_post" },
} as const;

function clean(value: unknown, max = 500) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

function captionFor(article: CmsRecord, canonicalUrl: string) {
  const title = clean(article.title || article.name, 220);
  const excerpt = clean(article.excerpt || article.subtitle || article.description, 500);
  return [title, excerpt, canonicalUrl, "#OnTheRadar #RADARCharts"].filter(Boolean).join("\n\n").slice(0, 2800);
}

async function renderTikTokVideo(input: DispatchInput, fetcher: typeof fetch): Promise<string | DispatchResult> {
  const endpoint = clean(process.env.RADAR_TIKTOK_RENDERER_URL, 2000);
  const token = clean(process.env.RADAR_TIKTOK_RENDERER_SECRET, 4000);
  if (!endpoint || !token) {
    return { ok: false, detail: "TikTok requires RADAR_TIKTOK_RENDERER_URL and RADAR_TIKTOK_RENDERER_SECRET; a direct MP4 renderer is not configured." };
  }
  try {
    const response = await fetcher(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({
        slug: input.article.slug,
        title: clean(input.article.title || input.article.name, 220),
        excerpt: clean(input.article.excerpt || input.article.subtitle || input.article.description, 500),
        canonicalUrl: input.canonicalUrl,
        storyImageUrl: input.storyImageUrl,
        format: "mp4",
        aspectRatio: "9:16",
        durationSeconds: 8,
      }),
      signal: AbortSignal.timeout(45_000),
    });
    if (!response.ok) return { ok: false, detail: `TikTok renderer rejected the request (HTTP ${response.status}).`, uncertain: response.status >= 500 };
    const payload = await response.json().catch(() => ({})) as { videoUrl?: string; video_url?: string };
    const videoUrl = clean(payload.videoUrl || payload.video_url, 2083);
    if (!/^https:\/\//i.test(videoUrl)) return { ok: false, detail: "TikTok renderer did not return a public HTTPS MP4 URL." };
    return videoUrl;
  } catch (error) {
    return { ok: false, detail: "TikTok renderer failed before returning a definitive result.", uncertain: true };
  }
}

export async function dispatchWindsorSocial(input: DispatchInput): Promise<DispatchResult> {
  const apiKey = clean(process.env.WINDSOR_API_KEY, 4000);
  if (!apiKey) return { ok: false, detail: "WINDSOR_API_KEY is not configured as a Worker secret." };
  if (process.env.RADAR_SOCIAL_PUBLISHING_ENABLED !== "true") {
    return { ok: false, detail: "RADAR_SOCIAL_PUBLISHING_ENABLED is not true; live publishing is safely paused." };
  }

  const fetcher = input.fetcher || fetch;
  const destination = ACCOUNTS[input.channel];
  let params: Record<string, unknown>;
  if (input.channel === "instagram") {
    params = { image_url: input.storyImageUrl };
  } else if (input.channel === "facebook-story") {
    params = { image_url: input.storyImageUrl };
  } else if (input.channel === "facebook-page") {
    params = { image_url: input.socialCardUrl, caption: captionFor(input.article, input.canonicalUrl) };
  } else if (input.channel === "linkedin") {
    params = {
      image_url: input.socialCardUrl,
      commentary: captionFor(input.article, input.canonicalUrl),
      alt_text: clean(input.article.title || input.article.name, 500),
    };
  } else {
    const rendered = await renderTikTokVideo(input, fetcher);
    if (typeof rendered !== "string") return rendered;
    params = { video_url: rendered, caption: captionFor(input.article, input.canonicalUrl), is_ai_generated: false };
  }

  const url = `https://connectors.windsor.ai/${destination.connector}/actions?api_key=${encodeURIComponent(apiKey)}`;
  try {
    const response = await fetcher(url, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ account: destination.account, action: destination.action, params }),
      signal: AbortSignal.timeout(45_000),
    });
    const body = await response.json().catch(() => ({})) as { result?: unknown; error?: string; message?: string };
    if (!response.ok || body.error) {
      const detail = clean(body.error || body.message || `Windsor returned HTTP ${response.status}`, 300).replaceAll(apiKey, "[redacted]");
      return { ok: false, detail, uncertain: response.status >= 500 };
    }
    const receipt = clean(typeof body.result === "string" ? body.result : JSON.stringify(body.result || body), 700);
    return { ok: true, receipt: receipt || `${destination.connector}:${destination.action}:accepted` };
  } catch (error) {
    return { ok: false, detail: "Windsor request failed before a definitive provider response; verify the destination before retrying.", uncertain: true };
  }
}
