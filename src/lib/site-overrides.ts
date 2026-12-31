export const SITE_OVERRIDES_KEY = "radarcharts-site-overrides";
const RADAR_MUSIC_YOUTUBE_PLAYLIST_ID = "PLHAe6HfLZXbI";
const TOP_TEN_CHARTS_YOUTUBE_PLAYLIST_ID = "PLZ_5O41VO5Mk";

export type SocialLink = { label: string; href: string; enabled: boolean };
export type MotherlandBanner = { text: string; link: string; startDate: string; endDate: string; visible: boolean };
export type EcosystemNavItem = { label: string; slug: string; icon?: string; order: number; visible: boolean };
export type HomepageCaseStudy = { artistName: string; category: string; year: string; headline: string; description: string; image: string; ctaLabel: string; destination: string; visible: boolean; order: number };
export type ProcessStep = { stepNumber: string; title: string; description?: string; visible: boolean };
export type Testimonial = { quote: string; attribution: string; artistLink?: string; visible: boolean; priority: number };
export type FooterNavItem = { label: string; url: string; newTab: boolean; visible: boolean; group: "Product" | "Content" | "Company" };
export type HomepageVideo = { videoId: string; title: string; caption: string; lazyLoad: boolean; visible: boolean };
export type YoutubeFeed = { enabled: boolean; channelId: string; maxItems: number; filterKeywords: string[] };
export type ContactCTA = { headline: string[]; subhead: string; email: string; alternateLink?: string; visible: boolean };

export type SiteOverrides = {
  media: Record<string, string>;
  logoText: string;
  logoImage: string;
  tickerIcon: string;
  tickerIconImage: string;
  heroHeadline: string[];
  heroSubheadline: string;
  tickerItems: string[];
  featuredSlugs: string[];
  seoTitle: string;
  seoDescription: string;
  socialImage: string;
  canonicalOverride: string;
  socialTitle: string;
  socialDescription: string;
  siteName: string;
  xHandle: string;
  socialAccounts: Record<string, string>;
  socialLinks: SocialLink[];
  radarMeUrl: string;
  playlistId: string;
  playlistLabel: string;
  playlistEnabled: boolean;
  geoSignature: string;
  motherlandBanner: MotherlandBanner[];
  ecosystemNav: EcosystemNavItem[];
  caseStudies: HomepageCaseStudy[];
  processSteps: ProcessStep[];
  testimonials: Testimonial[];
  footerNav: FooterNavItem[];
  homepageVideo: HomepageVideo;
  youtubeFeed: YoutubeFeed;
  contactCTA: ContactCTA;
};

const defaultMotherlandBanner: MotherlandBanner[] = [{ text: "MOTHERLAND PROJECT", link: "/motherland", startDate: "", endDate: "", visible: true }];
const defaultEcosystemNav: EcosystemNavItem[] = [
  { label: "ARTICLES", slug: "/ontheradar/articles", order: 1, visible: true },
  { label: "MUSIC", slug: "/radarmusic", order: 2, visible: true },
  { label: "MAGAZINE", slug: "/ontheradar/magazine", order: 3, visible: true },
  { label: "MOTHERLand", slug: "/motherland", order: 4, visible: true },
];

export const defaultSiteOverrides: SiteOverrides = {
  media: {}, logoText: "remRADAR", logoImage: "/radar-moon-logo.png", tickerIcon: "✨", tickerIconImage: "/radar-moon-logo.png", heroHeadline: [], heroSubheadline: "", tickerItems: [], featuredSlugs: [],
  seoTitle: "RADARCharts by REM", seoDescription: "RADARCharts by REM — protecting the music as remRADAR. Discover Nigerian and African music, artists, releases, stories, and culture.", socialImage: "", canonicalOverride: "", socialTitle: "RADARCharts by REM", socialDescription: "Protecting the music as remRADAR — Nigerian and African music discovery, artists, releases, stories, and culture.", siteName: "RADARCharts by REM", xHandle: "@radarcharts", socialAccounts: {},
  socialLinks: [
    { label: "Instagram", href: "https://www.instagram.com/remradar/", enabled: true }, { label: "X", href: "https://x.com/RADARCharts", enabled: true }, { label: "Facebook", href: "https://www.facebook.com/radarcharts/", enabled: true }, { label: "Threads", href: "https://www.threads.com/@remradar", enabled: true }, { label: "LinkedIn", href: "https://www.linkedin.com/company/radarcharts/", enabled: true }, { label: "YouTube", href: "https://www.youtube.com/@remradar", enabled: true }, { label: "TikTok", href: "https://www.tiktok.com/@radarcharts", enabled: true },
  ], radarMeUrl: "https://radarme.app", playlistId: TOP_TEN_CHARTS_YOUTUBE_PLAYLIST_ID, playlistLabel: "Top 10 Charts", playlistEnabled: true,
  geoSignature: "14.7167°N / 17.4677°W", motherlandBanner: defaultMotherlandBanner, ecosystemNav: defaultEcosystemNav, caseStudies: [], processSteps: [], testimonials: [], footerNav: [],
  homepageVideo: { videoId: "", title: "RADARCharts homepage video", caption: "", lazyLoad: true, visible: false }, youtubeFeed: { enabled: false, channelId: "", maxItems: 6, filterKeywords: [] }, contactCTA: { headline: ["Make", "some", "noise."], subhead: "", email: "hello@remradar.com", visible: true },
};

function text(value: unknown, fallback: string, max = 2000) { return typeof value === "string" ? value.trim().slice(0, max) : fallback; }
function strings(value: unknown, fallback: string[]) { return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string").map((item) => item.trim().slice(0, 2000)).filter(Boolean).slice(0, 100) : fallback; }
function url(value: unknown, fallback: string) { const candidate = text(value, fallback); if (!candidate) return ""; if (candidate.startsWith("/")) return candidate; try { const parsed = new URL(candidate); return parsed.protocol === "http:" || parsed.protocol === "https:" ? candidate : fallback; } catch { return fallback; } }
function socialLinks(value: unknown) { return Array.isArray(value) ? value.slice(0, 20).flatMap((item) => { if (!item || typeof item !== "object") return []; const link = item as Partial<SocialLink>; const href = url(link.href, ""); const label = text(link.label, ""); return href && label ? [{ label, href, enabled: link.enabled !== false }] : []; }) : defaultSiteOverrides.socialLinks; }
function banners(value: unknown) { return Array.isArray(value) ? value.slice(0, 20).flatMap((item) => { if (!item || typeof item !== "object") return []; const v = item as Partial<MotherlandBanner>; const textValue = text(v.text, ""); return textValue ? [{ text: textValue, link: url(v.link, "#"), startDate: text(v.startDate, "", 40), endDate: text(v.endDate, "", 40), visible: v.visible !== false }] : []; }) : defaultMotherlandBanner; }
function navItems(value: unknown) { return Array.isArray(value) ? value.slice(0, 6).flatMap((item, index) => { if (!item || typeof item !== "object") return []; const v = item as Partial<EcosystemNavItem>; const label = text(v.label, ""); return label ? [{ label, slug: url(v.slug, "/"), icon: text(v.icon, "", 20), order: Number(v.order) || index + 1, visible: v.visible !== false }] : []; }) : defaultEcosystemNav; }
function processSteps(value: unknown) { return Array.isArray(value) ? value.slice(0, 6).flatMap((item, index) => { if (!item || typeof item !== "object") return []; const v = item as Partial<ProcessStep>; const title = text(v.title, ""); return title ? [{ stepNumber: text(v.stepNumber, String(index + 1), 20), title, description: text(v.description, ""), visible: v.visible !== false }] : []; }) : []; }
function testimonials(value: unknown) { return Array.isArray(value) ? value.slice(0, 20).flatMap((item, index) => { if (!item || typeof item !== "object") return []; const v = item as Partial<Testimonial>; const quote = text(v.quote, ""); return quote ? [{ quote, attribution: text(v.attribution, ""), artistLink: url(v.artistLink, ""), visible: v.visible !== false, priority: Number(v.priority) || index + 1 }] : []; }) : []; }

export function normalizeSiteOverrides(input: unknown): SiteOverrides {
  const value = input && typeof input === "object" ? input as Partial<SiteOverrides> : {};
  // The floating player is reserved for the Top 10 chart. Migrate the previous
  // Radar Music default so an existing local override cannot keep playing it.
  const requestedPlaylistId = value.playlistId === RADAR_MUSIC_YOUTUBE_PLAYLIST_ID ? TOP_TEN_CHARTS_YOUTUBE_PLAYLIST_ID : value.playlistId;
  const media: Record<string, string> = {};
  if (value.media && typeof value.media === "object" && !Array.isArray(value.media)) for (const [key, item] of Object.entries(value.media).slice(0, 100)) { const clean = url(item, ""); if (clean) media[key.trim().slice(0, 120)] = clean; }
  const cta = value.contactCTA && typeof value.contactCTA === "object" ? value.contactCTA as Partial<ContactCTA> : {};
  const contactEmail = text(cta.email, defaultSiteOverrides.contactCTA.email, 200);
  const video = value.homepageVideo && typeof value.homepageVideo === "object" ? value.homepageVideo as Partial<HomepageVideo> : {};
  const feed = value.youtubeFeed && typeof value.youtubeFeed === "object" ? value.youtubeFeed as Partial<YoutubeFeed> : {};
  return {
    ...defaultSiteOverrides, media, logoText: text(value.logoText, defaultSiteOverrides.logoText), logoImage: url(value.logoImage, defaultSiteOverrides.logoImage), tickerIcon: text(value.tickerIcon, defaultSiteOverrides.tickerIcon), tickerIconImage: url(value.tickerIconImage, defaultSiteOverrides.tickerIconImage), heroHeadline: strings(value.heroHeadline, defaultSiteOverrides.heroHeadline), heroSubheadline: text(value.heroSubheadline, defaultSiteOverrides.heroSubheadline), tickerItems: strings(value.tickerItems, defaultSiteOverrides.tickerItems), featuredSlugs: strings(value.featuredSlugs, defaultSiteOverrides.featuredSlugs), seoTitle: text(value.seoTitle, defaultSiteOverrides.seoTitle, 60), seoDescription: text(value.seoDescription, defaultSiteOverrides.seoDescription, 160), socialImage: url(value.socialImage, defaultSiteOverrides.socialImage), canonicalOverride: url(value.canonicalOverride, defaultSiteOverrides.canonicalOverride), socialTitle: text(value.socialTitle, defaultSiteOverrides.socialTitle, 120), socialDescription: text(value.socialDescription, defaultSiteOverrides.socialDescription, 200), siteName: text(value.siteName, defaultSiteOverrides.siteName, 120), xHandle: text(value.xHandle, defaultSiteOverrides.xHandle, 80), socialAccounts: value.socialAccounts && typeof value.socialAccounts === "object" && !Array.isArray(value.socialAccounts) ? Object.fromEntries(Object.entries(value.socialAccounts).slice(0, 20).flatMap(([key, item]) => { const clean = url(item, ""); return clean ? [[key.slice(0, 40), clean]] : []; })) : defaultSiteOverrides.socialAccounts, socialLinks: socialLinks(value.socialLinks), radarMeUrl: url(value.radarMeUrl, defaultSiteOverrides.radarMeUrl), playlistId: text(requestedPlaylistId, defaultSiteOverrides.playlistId, 200), playlistLabel: text(value.playlistLabel, defaultSiteOverrides.playlistLabel), playlistEnabled: value.playlistEnabled !== false,
    geoSignature: text(value.geoSignature, defaultSiteOverrides.geoSignature, 100), motherlandBanner: banners(value.motherlandBanner), ecosystemNav: navItems(value.ecosystemNav), caseStudies: Array.isArray(value.caseStudies) ? value.caseStudies.slice(0, 50) as HomepageCaseStudy[] : [], processSteps: processSteps(value.processSteps), testimonials: testimonials(value.testimonials), footerNav: Array.isArray(value.footerNav) ? value.footerNav.slice(0, 50) as FooterNavItem[] : [], homepageVideo: { videoId: text(video.videoId, "", 100), title: text(video.title, defaultSiteOverrides.homepageVideo.title), caption: text(video.caption, ""), lazyLoad: video.lazyLoad !== false, visible: video.visible === true }, youtubeFeed: { enabled: feed.enabled === true, channelId: text(feed.channelId, "", 200), maxItems: Math.min(20, Math.max(1, Number(feed.maxItems) || 6)), filterKeywords: strings(feed.filterKeywords, []) }, contactCTA: { headline: strings(cta.headline, defaultSiteOverrides.contactCTA.headline), subhead: text(cta.subhead, ""), email: ["hello@radarcharts.com", "hello@radarcharts.net"].includes(contactEmail.toLowerCase()) ? "hello@remradar.com" : contactEmail, alternateLink: url(cta.alternateLink, ""), visible: cta.visible !== false },
  };
}

export function readSiteOverrides(): SiteOverrides { if (typeof window === "undefined") return defaultSiteOverrides; try { return normalizeSiteOverrides(JSON.parse(window.localStorage.getItem(SITE_OVERRIDES_KEY) || "null")); } catch { return defaultSiteOverrides; } }
export function subscribeToSiteOverrides(callback: () => void) { window.addEventListener("storage", callback); window.addEventListener("radar-overrides-updated", callback); return () => { window.removeEventListener("storage", callback); window.removeEventListener("radar-overrides-updated", callback); }; }
export function getSiteOverridesSnapshot() { return JSON.stringify(readSiteOverrides()); }
export function getSiteOverridesServerSnapshot() { return JSON.stringify(defaultSiteOverrides); }
export function parseSiteOverrides(snapshot: string): SiteOverrides { try { return normalizeSiteOverrides(JSON.parse(snapshot)); } catch { return defaultSiteOverrides; } }
