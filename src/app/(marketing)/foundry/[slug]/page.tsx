import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, CheckCircle2, Download, LockKeyhole, Package, Share2 } from "lucide-react";
import { foundryProducts, getFoundryProduct } from "@/lib/foundry-catalog";
import { getFoundryRelease, getVerifiedFoundryRelease } from "@/lib/foundry-release-registry";
import { buildPageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };
export function generateStaticParams() { return foundryProducts.map(({ slug }) => ({ slug })); }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = getFoundryProduct(slug);
  if (!product) return buildPageMetadata({ title: "Product not found", path: "/foundry" });
  return buildPageMetadata({ title: `${product.name} — REM Foundry`, description: product.description, path: `/foundry/${product.slug}` });
}

export default async function FoundryProductPage({ params }: Props) {
  const { slug } = await params;
  const product = getFoundryProduct(slug);
  if (!product) notFound();
  const canOpen = Boolean(product.destination);
  const release = getFoundryRelease(product.slug);
  const verifiedRelease = getVerifiedFoundryRelease(product.slug);
  const primaryArtifact = verifiedRelease?.artifacts[0];
  const ageRating = "Not yet rated";
  const category = product.platforms.includes("Android TV") ? "TV & Entertainment" : product.category;

  return (
    <article className="min-h-screen px-4 pb-24 pt-24 md:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-5 flex items-center justify-between gap-4 text-xs font-mono uppercase tracking-[.14em] text-muted-foreground">
          <span>REM FOUNDRY / APP DETAIL</span>
          <Link href="/foundry" className="inline-flex items-center gap-2 hover:text-flare"><ArrowLeft size={14} /> All applications</Link>
        </div>

        {product.heroImage ? (
          <div className="relative isolate mb-7 h-[230px] overflow-hidden rounded-2xl bg-secondary sm:h-[340px] md:h-[440px]">
            <Image src={product.heroImage} alt={`${product.name} featured artwork`} fill priority unoptimized sizes="100vw" className="object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
            <div className="absolute bottom-5 left-5 text-xs font-mono font-semibold uppercase tracking-[.18em] text-white/80">A REM application</div>
          </div>
        ) : (
          <div className="mb-7 flex h-[230px] items-end rounded-2xl bg-[radial-gradient(ellipse_at_70%_30%,#555_0%,#202020_36%,#080808_78%)] p-6 sm:h-[340px] md:h-[440px]">
            <p className="font-mono text-xs uppercase tracking-[.2em] text-white/65">A REM application / {product.category}</p>
          </div>
        )}

        <section className="flex flex-col gap-5 border-b border-ink/20 pb-7 sm:flex-row sm:items-center">
          <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-[1.35rem] border border-ink/10 bg-secondary shadow-xl sm:h-28 sm:w-28">
            {product.iconImage ? <Image src={product.iconImage} alt={`${product.name} app icon`} fill unoptimized sizes="112px" className="object-cover" /> : <span className="flex h-full items-center justify-center display text-4xl">{product.name.slice(0, 1)}</span>}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="display text-4xl leading-none tracking-tight sm:text-5xl">{product.name}</h1>
            <p className="mt-2 text-base text-muted-foreground sm:text-lg">{product.subtitle}</p>
            <p className="mt-2 text-xs font-mono uppercase tracking-widest text-muted-foreground">{product.status}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canOpen ? <a href={product.destination} target="_blank" rel="noreferrer" className="inline-flex min-w-28 items-center justify-center gap-2 rounded-full bg-flare px-6 py-3 text-sm font-semibold text-white hover:opacity-90">{product.destinationLabel || "Open"} <ArrowUpRight size={15} /></a> :
              primaryArtifact ? <a href={primaryArtifact.url} className="inline-flex min-w-28 items-center justify-center gap-2 rounded-full bg-flare px-6 py-3 text-sm font-semibold text-white">Get <Download size={15} /></a> :
              <span className="inline-flex min-w-28 items-center justify-center gap-2 rounded-full bg-secondary px-6 py-3 text-sm font-semibold text-muted-foreground"><Package size={15} /> Coming soon</span>}
            <button type="button" aria-label="Share product" className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-ink/20 hover:bg-secondary"><Share2 size={17} /></button>
          </div>
        </section>

        <section aria-label="App information" className="grid grid-cols-3 divide-x divide-ink/15 border-b border-ink/20 py-5 text-center">
          <div className="px-2"><p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">Ratings</p><p className="mt-2 text-sm font-semibold">Not yet rated</p><p className="mt-1 text-xs text-muted-foreground">No reviews yet</p></div>
          <div className="px-2"><p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">Age rating</p><p className="mt-2 text-sm font-semibold">{ageRating}</p><p className="mt-1 text-xs text-muted-foreground">Pending assessment</p></div>
          <div className="px-2"><p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">Category</p><p className="mt-2 text-sm font-semibold">{category}</p><p className="mt-1 text-xs text-muted-foreground">{product.platforms.join(" · ")}</p></div>
        </section>

        <section className="grid gap-8 border-b border-ink/20 py-8 md:grid-cols-[.65fr_1.35fr]">
          <h2 className="display text-2xl sm:text-3xl">About this app</h2>
          <div><p className="text-base leading-8 text-muted-foreground sm:text-lg">{product.description}</p>
            <div className="mt-5 flex flex-wrap gap-2">{product.platforms.map((platform) => <span key={platform} className="rounded-full border border-ink/20 px-3 py-1.5 text-xs font-medium">{platform}</span>)}</div>
          </div>
        </section>

        <section className="border-b border-ink/20 py-8">
          <div className="mb-5 flex items-end justify-between gap-4"><h2 className="display text-2xl sm:text-3xl">Preview</h2><span className="text-xs font-mono uppercase tracking-widest text-muted-foreground">Featured images</span></div>
          {product.galleryImages.length ? <div className="flex snap-x gap-4 overflow-x-auto pb-3">{product.galleryImages.map((src, index) => <div key={src} className="relative aspect-[4/5] w-[min(72vw,300px)] shrink-0 snap-start overflow-hidden rounded-xl bg-secondary"><Image src={src} alt={`${product.name} featured image ${index + 1}`} fill unoptimized sizes="300px" className="object-cover" /></div>)}</div> : <div className="rounded-xl border border-dashed border-ink/30 bg-secondary/40 p-6 text-sm text-muted-foreground">Repository screenshots have not yet been added to this product gallery. The hero and icon will use the official repository assets once the social image is confirmed.</div>}
        </section>

        <section className="grid gap-8 border-b border-ink/20 py-8 md:grid-cols-[.65fr_1.35fr]">
          <h2 className="display text-2xl sm:text-3xl">What’s included</h2>
          <ul className="divide-y divide-ink/10">{product.features.map((feature) => <li key={feature} className="flex items-start gap-3 py-4 text-sm leading-6 sm:text-base"><CheckCircle2 size={17} className="mt-1 shrink-0 text-flare" />{feature}</li>)}</ul>
        </section>

        <section className="grid gap-8 border-b border-ink/20 py-8 md:grid-cols-[.65fr_1.35fr]">
          <h2 className="display text-2xl sm:text-3xl">Release & downloads</h2>
          <div className="rounded-xl bg-secondary p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3"><span className="text-xs font-mono uppercase tracking-widest text-muted-foreground">Current release</span><span className="rounded-full border border-ink/15 px-3 py-1 text-[10px] font-mono uppercase">{release?.verificationStatus.replaceAll("_", " ") || product.status}</span></div>
            <p className="mt-4 text-sm leading-7 text-muted-foreground">{release?.releaseNotes || product.releaseNote}</p>
            {verifiedRelease ? <div className="mt-5 space-y-3">
              {verifiedRelease.artifacts.map((artifact) => <a key={artifact.url} href={artifact.url} className="flex items-center justify-between gap-3 rounded-full bg-flare px-5 py-3 text-sm font-semibold text-white"><span className="inline-flex items-center gap-2"><Download size={16} />{artifact.platform}</span><span className="text-xs font-normal">{artifact.deviceMatrix.join(" · ")} · SHA-256 verified</span></a>)}
              {verifiedRelease.releaseUrl ? <a href={verifiedRelease.releaseUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm underline underline-offset-4">Open release record <ArrowUpRight size={14} /></a> : null}
              <p className="text-[11px] leading-5 text-muted-foreground">Version {verifiedRelease.version} · Source {verifiedRelease.sourceCommit?.slice(0, 12) || "unknown"}</p>
            </div> : <div className="mt-5 inline-flex items-center gap-2 text-sm text-muted-foreground"><LockKeyhole size={15} /> No verified release package published yet</div>}
            <p className="mt-4 text-[11px] text-muted-foreground">Repository: <a className="underline underline-offset-4" href={`https://github.com/${product.repository}`} target="_blank" rel="noreferrer">{product.repository}</a></p>
          </div>
        </section>

        <div className="pt-6 text-center text-[10px] font-mono uppercase tracking-[.2em] text-muted-foreground">REM / BUILT HERE. RELEASED HERE.</div>
      </div>
    </article>
  );
}
