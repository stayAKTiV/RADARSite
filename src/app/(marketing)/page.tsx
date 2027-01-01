import type { Metadata } from "next";
import { Hero } from "@/components/marketing/Hero";
import { BrandTicker } from "@/components/marketing/BrandTicker";
import { PillarsSection } from "@/components/marketing/PillarsSection";
import { EditorialTree } from "@/components/marketing/EditorialTree";
import { CapabilitiesStrip } from "@/components/marketing/CapabilitiesStrip";
import { ClientProof } from "@/components/marketing/ClientProof";
import { CTASection } from "@/components/marketing/CTASection";
import { ReleaseRadarSection } from "@/components/marketing/ReleaseRadarSection";
import { getRecentEditorialPosts } from "@/lib/editorial-tree";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Nigerian & African Music Discovery",
  description: "Discover emerging Nigerian and African artists, new releases and music culture. RADARCharts by REM builds artist visibility through music marketing and artist development from Abuja to the world.",
  path: "/",
});

// The homepage is sourced from the live Editorial Pipeline. Do not bake the
// committed snapshot into the production landing page during a build.
//
// It is served from the ISR cache with a 60-second revalidate window: a newly
// published story appears within a minute, and the publish webhook's
// revalidatePath("/") call makes it appear immediately on publish, while the
// page is no longer re-rendered on every request. The expensive part — reading
// and normalising the full article collection — is memoised in the shared
// tagged content cache by getRecentEditorialPosts. This keeps the Worker
// inside its CPU budget (the previous per-request normalisation caused
// intermittent 503 / error 1102 responses).
export const revalidate = 60;

export default async function LandingPage() {
  // The Editorial Tree: fetches the most recent published posts from the CMS.
  // Every new article automatically appears here — the tree grows on its own.
  const recentPosts = await getRecentEditorialPosts(4);

  return (
    <>
      <Hero />
      <BrandTicker set="brands" />
      <PillarsSection />
      <EditorialTree posts={recentPosts} />
      <CapabilitiesStrip />
      <ClientProof />
      <CTASection />
      <ReleaseRadarSection />
    </>
  );
}
