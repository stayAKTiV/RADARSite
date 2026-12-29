import type { Metadata } from "next";
import { FoundryShelf } from "@/components/marketing/FoundryShelf";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "REM Foundry — Built Here. Released Here.",
  description:
    "Explore the applications and digital products built by Royal Empire Management and RADARCharts by REM.",
  path: "/foundry",
});

export default function FoundryPage() {
  return (
    <article className="min-h-screen pt-14">
      <header className="border-b-2 border-ink px-4 pb-12 pt-16 md:px-8 md:pb-16 md:pt-24">
        <div className="flex flex-wrap items-center justify-between gap-3 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
          <span>(REM / PRODUCT DISTRIBUTION)</span>
          <span>THE DEVELOPER STORE</span>
        </div>
        <h1 className="mt-8 max-w-6xl display text-[clamp(4.2rem,17vw,15rem)] leading-[0.76] tracking-[-0.085em]">
          REM
          <br />
          <span className="text-flare">FOUNDRY.</span>
        </h1>
        <div className="mt-9 grid gap-6 border-t-2 border-ink pt-5 md:grid-cols-[1fr_1fr] md:items-end">
          <p className="display max-w-2xl text-[clamp(1.5rem,3.4vw,3.1rem)] leading-[0.9]">
            BUILT HERE.
            <br />
            RELEASED HERE.
          </p>
          <p className="max-w-xl text-base leading-relaxed text-muted-foreground md:justify-self-end md:text-lg">
            A home for the tools, platforms and creative systems built across the REM ecosystem.
            Select a build from the shelf to open its product file, explore its capabilities and
            check its verified release status.
          </p>
        </div>
      </header>
      <FoundryShelf />
    </article>
  );
}
