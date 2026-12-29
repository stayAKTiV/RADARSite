const GOOGLE_TAG_MANAGER_ORIGIN = "https://www.googletagmanager.com";
const METRICOOL_ORIGIN = "https://tracker.metricool.com";
const GOOGLE_ANALYTICS_ORIGINS = [
  "https://www.google-analytics.com",
  "https://region1.google-analytics.com",
];

// GA4 collection endpoints used by gtag.js (v2 /g/collect). Without these the
// tag loads but its hits are blocked by connect-src and never reach GA4.
const GOOGLE_ANALYTICS_COLLECT_ORIGINS = [
  "https://analytics.google.com",
  "https://www.google.com",
  "https://stats.g.doubleclick.net",
  "https://*.google-analytics.com",
  "https://*.analytics.google.com",
];

const CLOUDFLARE_INSIGHTS_ORIGIN = "https://static.cloudflareinsights.com";
const YOUTUBE_IFRAME_API_ORIGIN = "https://www.youtube.com";

const SCRIPT_ORIGINS = [
  GOOGLE_TAG_MANAGER_ORIGIN,
  CLOUDFLARE_INSIGHTS_ORIGIN,
  METRICOOL_ORIGIN,
  YOUTUBE_IFRAME_API_ORIGIN,
];

export function buildScriptSrcDirective(environment: string | undefined = process.env.NODE_ENV) {
  return [
    "'self'",
    "'unsafe-inline'",
    ...(environment === "development" ? ["'unsafe-eval'"] : []),
    ...SCRIPT_ORIGINS,
  ].join(" ");
}

type CspReportOnlyOptions = {
  environment?: string;
  enabled?: boolean;
  reportUri?: string;
};

function validHttpsReportUri(reportUri: string | undefined) {
  if (!reportUri) return undefined;
  try {
    const url = new URL(reportUri);
    if (url.protocol !== "https:") return undefined;
    return url.toString();
  } catch {
    return undefined;
  }
}

/**
 * Build the proposed staging policy without changing the enforced production
 * policy. The explicit staging environment and opt-in flag prevent accidental
 * report-only headers from appearing in normal production builds.
 */
export function buildCspReportOnlyHeader({
  environment,
  enabled = false,
  reportUri,
}: CspReportOnlyOptions = {}) {
  const reportEndpoint = validHttpsReportUri(reportUri);
  if (environment !== "staging" || !enabled || !reportEndpoint) return undefined;

  const scriptSrc = buildScriptSrcDirective("staging");
  const imageSrc = [
    "'self'",
    "data:",
    "blob:",
    "https://remradar.com",
    "https://radarcharts.net",
    "https://drive.google.com",
    "https://lh3.googleusercontent.com",
    ...GOOGLE_ANALYTICS_ORIGINS,
    ...GOOGLE_ANALYTICS_COLLECT_ORIGINS,
    GOOGLE_TAG_MANAGER_ORIGIN,
    METRICOOL_ORIGIN,
  ].join(" ");
  const connectSrc = [
    "'self'",
    "https://api.unsplash.com",
    "https://*.ingest.de.sentry.io",
    ...GOOGLE_ANALYTICS_ORIGINS,
    ...GOOGLE_ANALYTICS_COLLECT_ORIGINS,
    GOOGLE_TAG_MANAGER_ORIGIN,
    METRICOOL_ORIGIN,
  ].join(" ");

  return [
    "default-src 'self'",
    "base-uri 'self'",
    "frame-ancestors 'self'",
    "form-action 'self'",
    "object-src 'none'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    `img-src ${imageSrc}`,
    `connect-src ${connectSrc}`,
    "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://open.spotify.com https://www.instagram.com https://instagram.com https://w.soundcloud.com https://soundcloud.com https://spline.design https://*.spline.design",
    "upgrade-insecure-requests",
    `report-uri ${reportEndpoint}`,
  ].join("; ");
}
