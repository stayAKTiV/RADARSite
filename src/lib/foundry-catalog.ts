export type FoundryStatus = "LIVE" | "PRIVATE PREVIEW" | "IN DEVELOPMENT";
export type FoundryPlatform = "Android phone" | "Android TV" | "Web" | "PWA";

export type FoundryProduct = {
  slug: string; name: string; subtitle: string; category: string; description: string;
  status: FoundryStatus; platforms: FoundryPlatform[]; repository: string;
  heroImage?: string; iconImage?: string; galleryImages: string[]; features: string[];
  releaseNote: string; destination?: string; destinationLabel?: string;
  packageUrl?: string; packageLabel?: string; version?: string;
};
const raw = (owner: string, repo: string, path: string) =>
  `https://raw.githubusercontent.com/${owner}/${repo}/main/${path}`;

export const foundryProducts: FoundryProduct[] = [
  {
    slug: "remradar", name: "remRADAR", subtitle: "The RADARCharts mobile experience",
    category: "Music discovery & artist infrastructure",
    description: "The mobile-facing home of RADARCharts by REM: an artist and release discovery experience connecting emerging music, editorial stories and the wider REM ecosystem.",
    status: "LIVE", platforms: ["Web", "PWA", "Android TV"], repository: "stayAKTiV/RADARSite",
    heroImage: raw("stayAKTiV", "RADARSite", "public/social/radarcharts-share.jpg"),
    iconImage: raw("stayAKTiV", "RADARSite", "public/radar-moon-logo.png"),
    galleryImages: [],
    features: ["Artist, music and release discovery", "Editorial stories, features and artist visibility", "A connected entry point to RADARCharts by REM"],
    releaseNote: "The RADARSite web experience is live. A successful Android TV debug APK build is available from GitHub Actions on the main branch (31 Dec 2026). This is a temporary CI artifact, not a signed production release; GitHub sign-in may be required and the artifact expires.",
    destination: "https://remradar.com", destinationLabel: "Open remRADAR",
    packageUrl: "https://github.com/stayAKTiV/RADARSite/actions/runs/52974003962/artifacts/18333677378",
    packageLabel: "Download Android TV debug build", version: "CI build · 31 Dec 2026",
  },
  {
    slug: "radarme", name: "RADARMe", subtitle: "An Artist Success Operating System",
    category: "Artist tools & career development",
    description: "A mobile-first artist workspace bringing career tools, services, media, community and artist intelligence into one connected experience. The current repository describes a navigable, mock-data-driven prototype with backend enablement still outstanding.",
    status: "IN DEVELOPMENT", platforms: ["Android phone", "PWA"], repository: "stayAKTiV/RADARMe",
    heroImage: raw("stayAKTiV", "RADARMe", "public/media/radar-assets/radarme-featured.jpg"),
    iconImage: raw("stayAKTiV", "RADARMe", "public/media/brand/app-icon-512.png"),
    galleryImages: [raw("stayAKTiV", "RADARMe", "public/backgrounds/main-bg.webp")],
    features: ["RADARHub for artist services and business workflows", "MOTHERLand community and creative development", "RADARNetwork editorial, discovery and media", "RADAR Intelligence workspace and career insights"],
    releaseNote: "The repository documents a prototype. Real authentication, backend services and production release validation remain in the project roadmap.",
  },
  {
    slug: "recode", name: "reCODE", subtitle: "A mobile-IDE Compiler",
    category: "Developer tools",
    description: "A mobile development companion with a device-native JavaScript runtime, local project workspace and in-app preview. The wider reCODE workstation brings a code editor, RADARMatrix, project and file management, a confined terminal, browser preview, GitHub and integrations into one shared project context.",
    status: "IN DEVELOPMENT", platforms: ["Android phone"], repository: "remRADAR/reCODE",
    heroImage: raw("remRADAR", "reCODE", "assets/branding/recode-splash.png"),
    iconImage: raw("remRADAR", "reCODE", "assets/branding/recode-app-icon.png"),
    galleryImages: [raw("remRADAR", "reCODE", "assets/branding/recode-splash-ios-portrait.png"), raw("remRADAR", "reCODE", "assets/branding/recode-splash-ios-landscape.png")],
    features: ["Run JavaScript through a device-native runtime", "Keep project files in an application-private workspace", "Preview projects in a separate local WebView", "Desktop workstation with editor, terminal and integrations"],
    releaseNote: "The repository reports passing TypeScript, tests, lint and web builds. Native Android compilation and physical-device validation are explicitly not yet verified.",
  },
  {
    slug: "ipman", name: "iPMan", subtitle: "Live Global Television",
    category: "Television & streaming",
    description: "A television and streaming application with global channel discovery, stream-health status, scheduled channel-feed synchronisation and a cinema-style playback interface.",
    status: "IN DEVELOPMENT", platforms: ["Android TV", "Web"], repository: "remRADAR/iPMan",
    heroImage: raw("remRADAR", "iPMan", "public/og-image.png"),
    iconImage: raw("remRADAR", "iPMan", "public/icon-512.png"), galleryImages: [],
    features: ["Global channel categories and discovery", "Live, offline and checking stream-status indicators", "Cinema-style player with HLS playback controls", "Search and filters for category, country, language and resolution", "M3U and M3U8 playlist import"],
    releaseNote: "The repository describes a web IPTV application. A verified Android TV APK has not yet been published as a GitHub Release.",
  },
];
export function getFoundryProduct(slug: string) { return foundryProducts.find((product) => product.slug === slug); }
