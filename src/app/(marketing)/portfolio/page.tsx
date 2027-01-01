import type { Metadata } from "next";
import Link from "next/link";
import { absoluteUrl, buildPageMetadata, SITE_URL } from "@/lib/seo";
import { StructuredData } from "@/components/StructuredData";
import { FounderFrame } from "@/components/marketing/FounderFrame";

// The CZA OF REM portfolio is its own full-stack application (project
// 3237c312-d02f-456e-92c9-1ce123bc46a8): a React + tRPC + Postgres app with an
// admin panel, a media library and object storage, so the founder can add
// graphic work, songs and software projects without touching code. It is not
// re-implemented here — this route is the RADARSite-side entry point that
// presents it inside the RADARCharts by REM shell and links out to it.
//
// The app is served from its own origin. Set NEXT_PUBLIC_PORTFOLIO_URL to the
// published address (czaofrem.remradar.com) once the app is published; until
// then the preview address is used so the link is never dead.
const PORTFOLIO_URL =
  process.env.NEXT_PUBLIC_PORTFOLIO_URL || "https://czaofrem.remradar.com";

export const metadata: Metadata = buildPageMetadata({
  title: "CZA OF REM — Portfolio — RADARCharts by REM",
  description:
    "The professional portfolio of CZA OF REM (Tarzaa Gerald Caesar), founder of Royal Empire Management: music direction and composition, artist development and management, graphic design and creative direction, and full-stack software and AI systems engineering.",
  path: "/portfolio",
});

const disciplines = [
  {
    number: "01",
    title: "Music & Entertainment",
    body: "Music direction, composition, music administration, choir direction, talent management, playlist curation and artist development across the REM network.",
  },
  {
    number: "02",
    title: "Creative & Visual Direction",
    body: "Graphic design, creative direction, graphic animation, brand curation and visual identity systems for records, campaigns and the brands REM builds.",
  },
  {
    number: "03",
    title: "Technology & Digital Infrastructure",
    body: "Full-stack development, website administration, AI engineering and systems architecture — the digital products and platforms behind the ecosystem.",
  },
];

export default function PortfolioPage() {
  return (
    <article className="overflow-hidden pt-14">
      <StructuredData
        data={{
          "@context": "https://schema.org",
          "@type": "Person",
          "@id": absoluteUrl("/portfolio#cza-of-rem"),
          name: "CZA OF REM",
          alternateName: "Tarzaa Gerald Caesar",
          jobTitle: "Founder",
          worksFor: { "@type": "Organization", name: "Royal Empire Management", url: SITE_URL },
          url: absoluteUrl("/portfolio"),
          sameAs: [PORTFOLIO_URL],
        }}
      />

      <header className="border-b-2 border-ink px-4 pb-12 pt-16 md:px-8 md:pb-16 md:pt-24">
        <p className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
          (01 / The founder&rsquo;s portfolio)
        </p>
        <h1 className="mt-5 max-w-6xl display text-[clamp(3.2rem,13vw,12rem)] leading-[0.78] tracking-[-0.06em]">
          CZA OF REM<span className="text-flare">.</span>
        </h1>
        <div className="mt-8 grid gap-6 border-t-2 border-ink pt-4 md:grid-cols-[0.72fr_1.28fr] md:items-end">
          <p className="display text-[clamp(1.6rem,4vw,3.6rem)] leading-[0.9]">
            MUSIC. DESIGN. TECHNOLOGY.
          </p>
          <p className="max-w-3xl text-base leading-relaxed text-muted-foreground md:justify-self-end md:text-lg">
            The professional portfolio of Tarzaa Gerald Caesar — founder of Royal Empire
            Management (REM) and RADARCharts by REM. Music direction and composition, artist
            development and management, graphic design and creative direction, and full-stack
            software and AI systems engineering, presented as one body of work.
          </p>
        </div>
        <p className="mt-8 font-mono text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
          RADARCharts by REM <span aria-hidden="true">/</span> Founder-led, African-founded,
          global outlook
        </p>
      </header>

      <section
        aria-labelledby="founder-pass"
        className="grid border-b-2 border-ink lg:grid-cols-[0.78fr_1.22fr]"
      >
        <div className="flex flex-col justify-between border-b-2 border-ink p-6 md:p-10 lg:border-b-0 lg:border-r-2">
          <div>
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-muted-foreground">
              (02 / Founder pass)
            </p>
            <p className="mt-8 font-mono text-xs font-bold uppercase tracking-[0.14em] text-flare">
              CZA OF REM
            </p>
            <h2
              id="founder-pass"
              className="mt-3 max-w-xl display text-[clamp(2.5rem,6vw,6rem)] leading-[0.88] tracking-[-0.045em]"
            >
              Tarzaa Gerald Caesar
            </h2>
            <p className="mt-5 max-w-md text-base leading-relaxed text-muted-foreground md:text-lg">
              Founder of Royal Empire Management. The hand behind the signal.
            </p>
          </div>
          <p className="mt-12 max-w-sm border-t border-ink/40 pt-4 font-mono text-[11px] uppercase leading-relaxed tracking-wider text-muted-foreground">
            The pass moves with a natural hanging swing. Drag it with a pointer or touch; focus it
            and use the arrow keys for keyboard movement. Reduced-motion settings are respected.
          </p>
        </div>
        <div className="min-w-0 p-4 md:p-8">
          <FounderFrame />
        </div>
      </section>

      <section aria-labelledby="portfolio-disciplines" className="px-4 py-16 md:px-8 md:py-24">
        <div className="grid gap-8 md:grid-cols-[0.7fr_1.3fr]">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-muted-foreground">
            (03 / Disciplines)
          </p>
          <div>
            <h2
              id="portfolio-disciplines"
              className="max-w-4xl display text-[clamp(2.4rem,7vw,6.5rem)] leading-[0.86] tracking-[-0.05em]"
            >
              ONE PRACTICE, THREE DISCIPLINES.
            </h2>
            <p className="mt-6 max-w-2xl text-base leading-relaxed text-muted-foreground md:text-lg">
              The portfolio is organised by discipline rather than by job title, so the work reads
              as a practice: what is made, how it is made, and what it is made for.
            </p>
            <ol className="mt-10 grid border-t-2 border-ink sm:grid-cols-2 lg:grid-cols-3">
              {disciplines.map((item) => (
                <li
                  key={item.number}
                  className="min-w-0 border-b-2 border-ink py-5 pr-5 sm:even:pl-6 lg:nth-[3n+2]:border-l-2 lg:nth-[3n+2]:pl-6 lg:nth-[3n]:border-l-2 lg:nth-[3n]:pl-6"
                >
                  <p className="font-mono text-xs font-bold uppercase tracking-widest text-flare">
                    {item.number}
                  </p>
                  <h3 className="mt-3 display text-[clamp(1.3rem,2.4vw,2rem)] leading-[0.95]">
                    {item.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="portfolio-open"
        className="border-t-2 border-ink px-4 py-16 md:px-8 md:py-24"
      >
        <div className="grid gap-8 md:grid-cols-[0.7fr_1.3fr]">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-muted-foreground">
            (04 / Open the portfolio)
          </p>
          <div>
            <h2
              id="portfolio-open"
              className="max-w-4xl display text-[clamp(2.4rem,7vw,6.5rem)] leading-[0.86] tracking-[-0.05em]"
            >
              THE FULL BODY OF WORK.
            </h2>
            <p className="mt-6 max-w-2xl text-base leading-relaxed text-muted-foreground md:text-lg">
              The portfolio itself is a living application: graphic works, songs, software projects
              and case studies, each with its own gallery, credits and links. It is maintained
              directly by the founder, so it grows as the work does.
            </p>
            <div className="mt-10 flex flex-wrap gap-4">
              <a
                href={PORTFOLIO_URL}
                className="inline-flex items-center gap-2 border-2 border-ink bg-ink px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-paper transition-colors hover:bg-flare hover:text-ink"
              >
                Open the CZA OF REM portfolio
                <span aria-hidden="true">↗</span>
              </a>
              <Link
                href="/rem"
                className="inline-flex items-center gap-2 border-2 border-ink px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest transition-colors hover:bg-ink hover:text-paper"
              >
                The REM origin
              </Link>
            </div>
          </div>
        </div>
      </section>
    </article>
  );
}
