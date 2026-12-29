import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, CheckCircle2, LockKeyhole, Package } from "lucide-react";
import { foundryProducts, getFoundryProduct } from "@/lib/foundry-catalog";
import { buildPageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return foundryProducts.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = getFoundryProduct(slug);
  if (!product) return buildPageMetadata({ title: "Product not found", path: "/foundry" });
  return buildPageMetadata({
    title: `${product.name} — REM Foundry`,
    description: product.description,
    path: `/foundry/${product.slug}`,
  });
}

export default async function FoundryProductPage({ params }: Props) {
  const { slug } = await params;
  const product = getFoundryProduct(slug);
  if (!product) notFound();

  const isLive = product.status === "LIVE" && Boolean(product.destination);

  return (
    <article className="min-h-screen px-4 pb-24 pt-28 md:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-ink pb-4 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
        <span>REM FOUNDRY / PRODUCT FILE</span>
        <Link href="/foundry" className="inline-flex items-center gap-2 hover:text-flare">
          <ArrowLeft size={14} aria-hidden="true" /> BACK TO THE SHELF
        </Link>
      </div>

      <header className="grid gap-10 border-b-2 border-ink py-12 md:grid-cols-[1.1fr_.9fr] md:py-20">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
            {product.category}
          </p>
          <h1 className="mt-5 display text-[clamp(3.5rem,12vw,10rem)] leading-[0.78] tracking-[-0.085em]">
            {product.name}<span className="text-flare">.</span>
          </h1>
          <p className="mt-8 max-w-2xl text-xl leading-relaxed md:text-2xl">{product.tagline}</p>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground md:text-lg">
            {product.description}
          </p>
        </div>

        <aside className="flex min-h-[19rem] flex-col justify-between border-2 border-ink bg-secondary p-6 md:p-8">
          <div className="flex items-center justify-between gap-4 font-mono text-[11px] font-bold uppercase tracking-[0.14em]">
            <span>RELEASE RECORD</span>
            <span>{product.status}</span>
          </div>
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Current build</p>
            <p className="mt-3 display text-4xl leading-none md:text-5xl">{product.version}</p>
          </div>
          <p className="border-t border-ink/40 pt-4 text-sm leading-relaxed text-muted-foreground">
            {product.releaseNote}
          </p>
          {isLive ? (
            <a
              href={product.destination}
              target="_blank"
              rel="noreferrer"
              className="mt-6 inline-flex items-center justify-between gap-4 border-2 border-ink bg-ink px-4 py-3 font-mono text-xs font-bold uppercase tracking-widest text-paper hover:bg-transparent hover:text-ink"
            >
              {product.destinationLabel || "Open product"} <ArrowUpRight size={15} aria-hidden="true" />
            </a>
          ) : (
            <div className="mt-6 inline-flex items-center gap-3 border-2 border-ink/40 px-4 py-3 font-mono text-xs font-bold uppercase tracking-widest text-muted-foreground">
              {product.status === "PRIVATE PREVIEW" ? <LockKeyhole size={15} /> : <Package size={15} />}
              {product.status === "PRIVATE PREVIEW" ? "Authorised access only" : "Public release pending"}
            </div>
          )}
        </aside>
      </header>

      <section className="grid gap-10 border-b-2 border-ink py-12 md:grid-cols-[.7fr_1.3fr] md:py-16">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-muted-foreground">(01 / Product captures)</p>
          <h2 className="mt-4 display text-4xl leading-[.88] md:text-6xl">INSIDE THE<br />BUILD.</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {[1, 2].map((capture) => (
            <div key={capture} className="flex min-h-44 flex-col justify-between border-2 border-dashed border-ink/45 bg-secondary p-5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">SCREEN CAPTURE / {String(capture).padStart(2, "0")}</span>
              <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
                Verified product screenshots will appear here when captured from the corresponding release build.
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-10 border-b-2 border-ink py-12 md:grid-cols-[.7fr_1.3fr] md:py-16">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-muted-foreground">(01 / Capabilities)</p>
          <h2 className="mt-4 display text-4xl leading-[.88] md:text-6xl">WHAT IT<br />CARRIES.</h2>
        </div>
        <ul className="border-t-2 border-ink">
          {product.features.map((feature, index) => (
            <li key={feature} className="flex items-start gap-4 border-b border-ink/50 py-5">
              <span className="font-mono text-xs font-bold text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
              <span className="text-base leading-relaxed md:text-lg">{feature}</span>
              <CheckCircle2 className="ml-auto mt-1 shrink-0" size={16} aria-hidden="true" />
            </li>
          ))}
        </ul>
      </section>

      <section className="grid gap-10 py-12 md:grid-cols-[.7fr_1.3fr] md:py-16">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-muted-foreground">(03 / Compatibility)</p>
          <h2 className="mt-4 display text-4xl leading-[.88] md:text-6xl">SUPPORTED<br />SURFACES.</h2>
        </div>
        <div className="flex flex-wrap content-start gap-2">
          {product.platforms.map((platform) => (
            <span key={platform} className="border-2 border-ink px-4 py-3 font-mono text-xs font-bold uppercase tracking-widest">
              {platform}
            </span>
          ))}
        </div>
      </section>

      <section className="grid gap-8 border-t-2 border-ink py-12 md:grid-cols-[.7fr_1.3fr] md:py-16">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-muted-foreground">(04 / Downloads)</p>
          <h2 className="mt-4 display text-4xl leading-[.88] md:text-6xl">GET THE<br />BUILD.</h2>
        </div>
        <div className="flex min-h-36 flex-col justify-center border-2 border-ink p-6">
          <p className="font-mono text-xs font-bold uppercase tracking-widest">No public package attached</p>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
            Download links will be activated only after a release artifact, checksum, source commit and supported-device verification are published.
          </p>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t-0 border-ink pt-6">
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-muted-foreground">
          REM / BUILT HERE. RELEASED HERE.
        </p>
        <Link href="/foundry" className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-widest hover:text-flare">
          Return to product shelf <ArrowLeft size={14} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
