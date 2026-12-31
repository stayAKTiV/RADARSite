import { serializeJsonLd } from "@/lib/article-schema";
import { absoluteUrl, SITE_DESCRIPTION, SITE_URL, websiteStructuredData } from "@/lib/seo";

type StructuredDataProps = { data: Record<string, unknown> };

export function StructuredData({ data }: StructuredDataProps) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}

export const organizationStructuredData = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "RADARCharts by REM",
  alternateName: "remRADAR",
  description: SITE_DESCRIPTION,
  url: SITE_URL,
  parentOrganization: { "@type": "Organization", name: "Royal Empire Management Ltd." },
  areaServed: [{ "@type": "Country", name: "Nigeria" }, { "@type": "Continent", name: "Africa" }],
  knowsAbout: ["Nigerian music", "African music", "artist development", "music marketing", "music culture"],
  logo: { "@type": "ImageObject", url: absoluteUrl("/radar-moon-logo.png"), width: 600, height: 60 },
  sameAs: ["https://www.instagram.com/remradar/", "https://x.com/RADARCharts", "https://www.youtube.com/@remradar"],
};
export const websiteStructuredDataGraph = websiteStructuredData();
