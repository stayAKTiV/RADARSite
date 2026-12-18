export type CatalogItem = {
  slug: string;
  name: string;
  amountCents: number | null;
  /** Shown when the price is quoted after scoping. */
  quoteOnly?: boolean;
};

const catalog: CatalogItem[] = [
  { slug: "artist-portfolio-development", name: "Artist portfolio development", amountCents: null, quoteOnly: true },
  { slug: "artist-store-development", name: "Artist store development", amountCents: null, quoteOnly: true },
  { slug: "store-issue-resolution", name: "Store issue resolution", amountCents: null, quoteOnly: true },
  { slug: "artist-platform-admin-requests", name: "Artist platform admin requests", amountCents: null, quoteOnly: true },
  { slug: "website-updates-maintenance", name: "Website updates & maintenance", amountCents: null, quoteOnly: true },
  { slug: "epk-portfolio-content", name: "EPK & portfolio content", amountCents: null, quoteOnly: true },
  { slug: "radar-signal", name: "RADAR SIGNAL", amountCents: 4900 },
  { slug: "radar-momentum", name: "RADAR MOMENTUM", amountCents: 12900 },
  { slug: "radar-breakthrough", name: "RADAR BREAKTHROUGH", amountCents: null, quoteOnly: true },
  { slug: "radar-takeover", name: "RADAR TAKEOVER", amountCents: null, quoteOnly: true },
  { slug: "release-announcement", name: "Release announcement", amountCents: 1200 },
  { slug: "social-feature", name: "Social feature", amountCents: 1500 },
  { slug: "artist-profile", name: "Artist profile", amountCents: 2500 },
  { slug: "release-strategy-review", name: "Release strategy review", amountCents: 2500 },
  { slug: "30-minute-consultation", name: "30-minute consultation", amountCents: 2000 },
  { slug: "60-minute-consultation", name: "60-minute consultation", amountCents: 3500 },
  { slug: "artist-brand-audit", name: "Artist brand audit", amountCents: 5000 },
  { slug: "epk-review", name: "EPK review", amountCents: 2500 },
  { slug: "epk-development", name: "EPK development", amountCents: 7500 },
  { slug: "single-creative-asset", name: "Single creative asset", amountCents: 2000 },
  { slug: "3-piece-creative-pack", name: "3-piece creative pack", amountCents: 4500 },
  { slug: "campaign-planning", name: "Campaign planning", amountCents: 5000 },
  { slug: "7-day-social-campaign", name: "7-day social campaign", amountCents: 7500 },
  { slug: "14-day-social-campaign", name: "14-day social campaign", amountCents: 12500 },
  { slug: "meta-ads-management", name: "Meta Ads management", amountCents: 3500 },
  { slug: "youtube-ads-management", name: "YouTube Ads management", amountCents: 3500 },
  { slug: "single-release", name: "Single release", amountCents: 900 },
  { slug: "album-release", name: "Album release", amountCents: 2900 },
  { slug: "spark-campaign", name: "Spark campaign", amountCents: 14900 },
  { slug: "momentum-campaign", name: "Momentum campaign", amountCents: 49900 },
  { slug: "press-release", name: "Press release", amountCents: 7900 },
  { slug: "feature-interview", name: "Feature interview", amountCents: 24900 },
  { slug: "cover-story", name: "Cover story", amountCents: 89900 },
  { slug: "blog-placement", name: "Blog placement", amountCents: 5900 },
  { slug: "expert-1-1-sessions", name: "Expert 1:1 sessions", amountCents: null, quoteOnly: true },
  { slug: "mentor-sessions", name: "Mentor sessions", amountCents: null, quoteOnly: true },
  { slug: "playlist-pitching", name: "Playlist pitching", amountCents: null, quoteOnly: true },
  { slug: "radarkit", name: "RADARKit", amountCents: null, quoteOnly: true },
];

export function getCatalogItem(slug: string): CatalogItem | null {
  return catalog.find((item) => item.slug === slug) || null;
}

export function listCatalog() {
  return catalog;
}
