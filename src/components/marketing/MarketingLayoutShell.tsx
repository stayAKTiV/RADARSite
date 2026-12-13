"use client";

import { usePathname } from "next/navigation";
import { DimbCosmicBackground } from "@/components/marketing/DimbCosmicBackground";
import { MarketingChrome } from "@/components/marketing/MarketingChrome";
import { PlaylistFloater } from "@/components/marketing/PlaylistFloater";
import { SiteFooter } from "@/components/marketing/SiteFooter";

export function MarketingLayoutShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isPodcastPage = pathname === "/radarmusic/podcast";

  return (
    <div className={isPodcastPage ? "podcastUniverse" : undefined}>
      <MarketingChrome />
      <main id="main-content" className="flex-1">
        {isPodcastPage ? <DimbCosmicBackground /> : null}
        {children}
      </main>
      <SiteFooter />
      <PlaylistFloater />
    </div>
  );
}
