import type { Metadata } from "next";
import { RemRadarPortfolio } from "@/components/remradar/RemRadarPortfolio";
import { absoluteUrl } from "@/lib/seo";

export const dynamic = "force-static";
export const revalidate = false;

export const metadata: Metadata = {
  title: "remRADAR — Official Media Signal",
  description:
    "The official remRADAR media page for RADARCharts by REM: releases, official videos, and the Royal Empire Management catalog.",
  alternates: { canonical: absoluteUrl("/remradar") },
  openGraph: {
    title: "remRADAR — Official Media Signal",
    description:
      "Official releases, official videos, and the living catalog behind RADARCharts by REM.",
    url: absoluteUrl("/remradar"),
    type: "website",
    images: [{ url: "/media/remradar/carved-remradar-logo.png", alt: "Carved remRADAR star logo" }],
  },
};

export default function RemRadarPage() {
  return <RemRadarPortfolio />;
}
