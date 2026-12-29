export type FoundryStatus = "LIVE" | "PRIVATE PREVIEW" | "IN DEVELOPMENT";

export type FoundryProduct = {
  slug: string;
  name: string;
  category: string;
  tagline: string;
  description: string;
  status: FoundryStatus;
  version: string;
  platforms: string[];
  features: string[];
  releaseNote: string;
  destination?: string;
  destinationLabel?: string;
};

export const foundryProducts: FoundryProduct[] = [
  {
    slug: "radarsite",
    name: "RADARSite",
    category: "The flagship signal",
    tagline: "The public home of RADARCharts by REM.",
    description:
      "The editorial and discovery platform connecting emerging artists, releases, stories, campaigns and the wider RADARCharts ecosystem.",
    status: "LIVE",
    version: "Live web experience",
    platforms: ["Web"],
    features: [
      "Artist and release discovery",
      "Editorial, press and spotlight publishing",
      "RADARCharts brand and project ecosystem",
    ],
    releaseNote:
      "The public website is live at remradar.com. Native app packages are listed only when a release is published and verified.",
    destination: "https://remradar.com",
    destinationLabel: "Open RADARSite",
  },
  {
    slug: "radarmatrix",
    name: "RADARMatrix",
    category: "The neural command centre",
    tagline: "Founder-led intelligence and operations.",
    description:
      "The private operational brain for RADARCharts by REM, coordinating projects, connected tools, agent workflows and approved execution.",
    status: "PRIVATE PREVIEW",
    version: "Private workspace",
    platforms: ["Web", "Founder-authorised access"],
    features: [
      "Neural command-centre interface",
      "Project and agent orchestration",
      "Approval-gated operational actions",
    ],
    releaseNote:
      "RADARMatrix is a controlled workspace. Public registration and anonymous access are not part of this release.",
  },
  {
    slug: "cineman",
    name: "Cineman",
    category: "The screen experience",
    tagline: "A focused cinema and live-TV environment.",
    description:
      "A television-first entertainment interface built around a clear Cinema experience, live-TV discovery and remote-friendly navigation.",
    status: "IN DEVELOPMENT",
    version: "Release package pending",
    platforms: ["Android TV", "Web preview"],
    features: [
      "Cinema and live-TV navigation",
      "Remote-control and D-pad interaction",
      "Responsive layouts for television screens",
    ],
    releaseNote:
      "The public release package and verified compatibility list will appear here after build and device validation.",
  },
  {
    slug: "radarme",
    name: "RADARMe",
    category: "The artist operating system",
    tagline: "A working space for the artist journey.",
    description:
      "A mobile-first artist success workspace bringing career tools, services, media, community and artist intelligence into one product.",
    status: "IN DEVELOPMENT",
    version: "Release package pending",
    platforms: ["Mobile web", "Installable PWA"],
    features: [
      "Artist workspace and career tools",
      "Services, media and creative network",
      "A connected artist-success experience",
    ],
    releaseNote:
      "The next public release record will include the verified app address, build version and supported-device details.",
  },
  {
    slug: "dumb",
    name: "dUMb",
    category: "The podcast production room",
    tagline: "A production workspace for spoken-word media.",
    description:
      "A podcast production operating system for recording, editing, mastering and preparing shows for distribution.",
    status: "IN DEVELOPMENT",
    version: "Release package pending",
    platforms: ["Production workspace"],
    features: [
      "Podcast recording and production workflow",
      "Voice-first mixing and mastering",
      "Show preparation and publishing workflow",
    ],
    releaseNote:
      "Public access and downloadable builds will be listed when the production release is ready.",
  },
];

export function getFoundryProduct(slug: string) {
  return foundryProducts.find((product) => product.slug === slug);
}
