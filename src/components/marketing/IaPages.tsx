import Link from "next/link";
import Image from "next/image";
import { MediaFrame } from "@/components/MediaFrame";
import { FadeIn } from "@/components/motion/FadeIn";
import { RichEditorialBody } from "@/components/marketing/RichEditorialBody";
import type { CmsRecord } from "@/lib/content-server";
import { articlePath, normalizeEditorialRecord } from "@/lib/editorial-normalization";
import type { Article, Artist, Event, MagazineStory, Release } from "@/lib/ia-content";
import { StructuredData } from "@/components/StructuredData";
import { breadcrumbStructuredData, webPageStructuredData } from "@/lib/seo";
import { MagazineFlipbook, type MagazineRelatedItem } from "@/components/marketing/MagazineExperience";
import { editorialAuthorProfile } from "@/lib/editorial-authors";

type Entity = (Artist | Release | Article | MagazineStory | Event | CmsRecord) & { slug: string };

function editorial(item: Entity) {
  return normalizeEditorialRecord(item as CmsRecord);
}

function itemPath(basePath: string, item: Entity) {
  const explicitPath = (item as CmsRecord).path;
  if (typeof explicitPath === "string" && explicitPath.trim()) return explicitPath;
  return basePath === "/ontheradar/articles" ? articlePath(editorial(item)) : basePath + "/" + encodeURIComponent(item.slug);
}

function archiveImageUrl(record: CmsRecord) {
  const explicit = typeof record.imageUrl === "string" && record.imageUrl.trim() ? record.imageUrl : typeof record.featuredImage === "string" && record.featuredImage.trim() ? record.featuredImage : "";
  const richBody = typeof record.bodyHtml === "string" && record.bodyHtml ? record.bodyHtml : typeof record.body === "string" ? record.body : "";
  const inline = richBody.match(/<img\b[^>]*\bsrc=["']([^"']+)["']/i)?.[1] || "";
  const candidate = explicit || inline;
  if (!candidate) return undefined;
  if (candidate.startsWith("/")) return candidate;
  try {
    const url = new URL(candidate);
    if (url.protocol === "http:" && ["radarcharts.net", "www.radarcharts.net", "remradar.com", "www.remradar.com"].includes(url.hostname.toLowerCase())) url.protocol = "https:";
    return url.protocol === "https:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

export function IaIndex({ eyebrow, title, intro, items, basePath, featuredImage, indexClassName }: { eyebrow: string; title: string; intro: string; items: Entity[]; basePath: string; featuredImage?: string; indexClassName?: string }) {
  return <div className={indexClassName ? "pt-14 " + indexClassName : "pt-14"}><div className="flex flex-wrap items-end justify-between gap-8 px-4 pb-10 pt-16 md:px-8 md:pt-24"><div><p className="font-mono text-xs font-bold uppercase tracking-widest text-muted-foreground">{eyebrow}</p><h1 className="mt-4 display max-w-[10ch] text-[clamp(2.6rem,6.5vw,7rem)] leading-[.9]">{title}<span className="text-flare">.</span></h1></div><p className="max-w-sm font-mono text-xs uppercase leading-relaxed tracking-widest text-muted-foreground">{intro}</p></div>{featuredImage ? <div className="border-y-2 border-ink px-4 py-4 md:px-8"><div className="relative aspect-[16/7] overflow-hidden bg-ink"><Image src={featuredImage} alt={title + " featured artwork"} fill sizes="100vw" priority className="object-cover" /></div></div> : null}<div className="grid grid-cols-1 border-t-2 border-ink md:grid-cols-2">{items.map((item, index) => { const record = editorial(item); const metadata = record.publishedAt || record.date || "RADAR"; const taxonomy = record.sectionLabel; const imageUrl = archiveImageUrl(record); const authorByline = basePath === "/ontheradar/articles" ? editorialAuthorProfile(record).byline : record.author; return <FadeIn key={item.slug} className={"border-b-2 border-ink " + (index % 2 === 0 ? "md:border-r-2 md:border-ink" : "")}><Link href={itemPath(basePath, item)} className="group/card block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-flare"><MediaFrame tone={index % 3 === 0 ? "flare" : index % 3 === 1 ? "cool" : "mono"} aspect="aspect-[4/3] sm:aspect-[16/10]" className="bg-transparent" label={record.title} imageUrl={imageUrl} sizes="(min-width: 768px) 50vw, 100vw" reveal /><div className="border-t-2 border-ink p-5 md:p-7"><p className="font-mono text-[11px] font-bold uppercase tracking-widest text-muted-foreground">{taxonomy} / {metadata}{authorByline ? " / " + authorByline : ""}</p><h2 className="mt-3 display max-w-[15ch] text-[clamp(1.8rem,4vw,4rem)] leading-[.94]">{record.title}</h2><p className="mt-4 max-w-xl font-mono text-xs uppercase leading-relaxed tracking-wide text-muted-foreground">{record.excerpt || "Editorial excerpt pending."}</p><span className="mt-6 inline-flex font-mono text-xs font-bold uppercase tracking-widest text-flare">Open entry →</span></div></Link></FadeIn>; })}</div></div>;
}

export function IaDetail({ item, kind, backPath, relatedItems = [] }: { item: Entity; kind: "article" | "magazine" | "standard"; backPath: string; relatedItems?: MagazineRelatedItem[] }) {
  const record = editorial(item);
  const subtitle = record.excerpt || record.subtitle || record.description || record.body || "";
  const body = record.body || subtitle;
  const cinematic = kind === "magazine";
  const path = kind === "article" ? articlePath(record) : backPath + "/" + encodeURIComponent(item.slug);
  const authorProfile = kind === "article" || kind === "magazine" ? editorialAuthorProfile(record) : null;
  if (cinematic) return <><StructuredData data={webPageStructuredData({ name: record.title || "Magazine issue", description: subtitle, path, type: "WebPage" })} /><StructuredData data={breadcrumbStructuredData([{ name: "Home", path: "/" }, { name: "Magazine", path: backPath }, { name: record.title || "Magazine issue", path }])} /><article className="pt-14"><MagazineFlipbook title={record.title || "Magazine issue"} excerpt={subtitle} bodyHtml={record.bodyHtml} imageUrl={record.imageUrl || record.featuredImage} author={authorProfile?.byline || record.author} backPath={backPath} relatedItems={relatedItems} /></article></>;
  const legacyHero = <div className="grid min-h-[72svh] grid-cols-1 md:grid-cols-2"><div className="flex flex-col justify-between border-b-2 border-ink p-5 md:border-b-0 md:border-r-2 md:p-10"><Link href={backPath} className="font-mono text-xs font-bold uppercase tracking-widest text-muted-foreground hover:text-flare">← Back to index</Link><div><h1 className="mt-5 display text-[clamp(2.2rem,5vw,5.5rem)] leading-[.88]">{record.title}<span className="text-flare">.</span></h1><p className="mt-8 max-w-xl font-mono text-sm uppercase leading-relaxed tracking-wide text-muted-foreground">{subtitle}</p></div></div><MediaFrame tone={cinematic ? "cool" : "flare"} aspect="aspect-auto" className="min-h-[55vh] md:min-h-0" label={record.title} imageUrl={record.imageUrl || record.featuredImage} /></div>;
  return <><StructuredData data={webPageStructuredData({ name: record.title || "Editorial entry", description: subtitle, path, type: kind === "standard" && record.artist ? "ProfilePage" : "WebPage" })} /><StructuredData data={breadcrumbStructuredData([{ name: "Home", path: "/" }, { name: record.sectionLabel || "RADAR", path: backPath }, { name: record.title || "Editorial entry", path }])} /><article className="pt-14">{legacyHero}<div className={"px-5 py-16 md:py-24 " + (cinematic ? "bg-ink text-paper" : "bg-paper")}><div className="mx-auto max-w-4xl"><p className="font-mono text-xs font-bold uppercase tracking-widest text-muted-foreground">{cinematic ? "The story" : "The update"}</p><RichEditorialBody html={record.bodyHtml} fallback={body} /><div className="mt-12 grid gap-4 border-t-2 border-current pt-6 font-mono text-xs uppercase tracking-widest md:grid-cols-3"><span>{record.sectionLabel}</span><span>{record.editorialType || "Editorial"}</span><span>{authorProfile ? <><Link href={authorProfile.profilePath} className="underline decoration-current/40 underline-offset-4">{authorProfile.byline}</Link>{authorProfile.affiliation ? <small className="mt-2 block text-[10px] leading-relaxed tracking-normal">{[authorProfile.jobTitle, authorProfile.affiliation].filter(Boolean).join(" · ")}</small> : null}</> : record.author || "RADAR"}</span></div></div></div></article></>;
}
