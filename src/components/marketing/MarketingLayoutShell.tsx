"use client";

import { usePathname } from "next/navigation";
import { MarketingChrome } from "@/components/marketing/MarketingChrome";
import { PlaylistFloater } from "@/components/marketing/PlaylistFloater";
import { RadarMolecularBackground } from "@/components/marketing/RadarMolecularBackground";
import { SiteFooter } from "@/components/marketing/SiteFooter";

export function MarketingLayoutShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isPodcastPage = pathname === "/radarmusic/podcast";

  return (
    <div className={isPodcastPage ? "podcastUniverse" : undefined}>
      {/* One global molecular field for the whole site. It is mounted here,
          outside the route-conditional tree, so client-side navigation never
          tears down and recreates the canvas. */}
      <RadarMolecularBackground />
      <MarketingChrome />
      <main id="main-content" className="relative z-[1] flex-1">
        {children}
      </main>
      <SiteFooter />
      <PlaylistFloater />
    </div>
  );
}
