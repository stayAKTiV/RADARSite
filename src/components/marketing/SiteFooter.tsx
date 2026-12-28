"use client";

import Image from "next/image";
import Link from "next/link";
import { useSyncExternalStore, type ComponentType } from "react";
import { FaLinkedinIn } from "react-icons/fa6";
import { SiFacebook, SiInstagram, SiThreads, SiTiktok, SiX, SiYoutube } from "react-icons/si";
import { Link2 } from "lucide-react";
import { Marquee } from "@/components/motion/Marquee";
import { LivingSky } from "./LivingSky";
import { FooterSnowfall } from "./FooterSnowfall";
import { SocialLogoCarousel } from "./SocialLogoCarousel";
import { RADARME_URL } from "@/lib/ia-content";
import { getSiteOverridesServerSnapshot, getSiteOverridesSnapshot, parseSiteOverrides, subscribeToSiteOverrides } from "@/lib/site-overrides";

const SOCIALS = [
  { href: "https://www.instagram.com/remradar/", label: "Instagram", Icon: SiInstagram },
  { href: "https://x.com/RADARCharts", label: "X", Icon: SiX },
  { href: "https://www.facebook.com/radarcharts/", label: "Facebook", Icon: SiFacebook },
  { href: "https://www.threads.com/@remradar", label: "Threads", Icon: SiThreads },
  { href: "https://www.linkedin.com/company/radarcharts/", label: "LinkedIn", Icon: FaLinkedinIn },
  { href: "https://www.youtube.com/@remradar", label: "YouTube", Icon: SiYoutube },
  { href: "https://www.tiktok.com/@radarcharts", label: "TikTok", Icon: SiTiktok },
];

const SUBMISSIONS_EMAIL = "submissions@remradar.com";
const MUSIC_EMAIL = "music@remradar.com";

type FooterLink = { label: string; href: string; external?: boolean };

const FOOTER_INDEXES: Array<{ title: string; links: FooterLink[] }> = [
  { title: "Explore", links: [
    { label: "Music", href: "/radarmusic" },
    { label: "Charts", href: "/charts" },
    { label: "Spotlight", href: "/ontheradar/articles/spotlight/page/1" },
    { label: "Press", href: "/ontheradar/articles/press/page/1" },
    { label: "Magazine & Episodes", href: "/ontheradar/magazine" },
    { label: "RADARMe", href: RADARME_URL, external: true },
  ]},
  { title: "The Ecosystem", links: [
    { label: "About RADARCharts", href: "/about" },
    { label: "The RADARCharts Ecosystem", href: "/about/ecosystem" },
  ]},
  { title: "Participate", links: [
    { label: "Submit Music", href: `mailto:${MUSIC_EMAIL}` },
    { label: "Submit a Story", href: `mailto:${SUBMISSIONS_EMAIL}` },
    { label: "Submit Press Release", href: `mailto:${SUBMISSIONS_EMAIL}` },
  ]},
  { title: "Information", links: [
    { label: "Privacy Policy", href: "/privacy" },
    { label: "Terms of Use", href: "/terms" },
  ]},
];

const SOCIAL_LABEL_ALIASES: Record<string, string> = {
  instagram: "Instagram", ig: "Instagram", insta: "Instagram",
  x: "X", twitter: "X", xtwitter: "X",
  facebook: "Facebook", fb: "Facebook",
  threads: "Threads", thread: "Threads",
  linkedin: "LinkedIn",
  youtube: "YouTube", yt: "YouTube",
  tiktok: "TikTok",
};

function canonicalSocialLabel(label: string) {
  const key = label.toLowerCase().replace(/[^a-z0-9]/g, "");
  return SOCIAL_LABEL_ALIASES[key] || label;
}

type SocialIconProps = { size?: number | string; className?: string; "aria-hidden"?: boolean };
const SOCIAL_ICONS = new Map(SOCIALS.map((social) => [social.label, social.Icon]));
const socialIconFor = (label: string): ComponentType<SocialIconProps> =>
  (SOCIAL_ICONS.get(canonicalSocialLabel(label)) ?? Link2) as unknown as ComponentType<SocialIconProps>;

function FooterLinkItem({ href, label, external }: FooterLink) {
  const className = "w-fit font-mono text-sm font-bold uppercase tracking-widest transition-colors hover:text-flare";
  if (external || href.startsWith("http") || href.startsWith("mailto:")) {
    return <a href={href} className={className} {...(href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>{label}</a>;
  }
  return <Link href={href} className={className}>{label}</Link>;
}

export function SiteFooter() {
  const snapshot = useSyncExternalStore(subscribeToSiteOverrides, getSiteOverridesSnapshot, getSiteOverridesServerSnapshot);
  const overrides = parseSiteOverrides(snapshot);
  const socialLinks = overrides.socialLinks.filter((link) => link.enabled);
  const radarMeUrl = overrides.radarMeUrl || RADARME_URL;
  const year = new Date().getFullYear();

  const indexes = FOOTER_INDEXES.map((index) => ({
    ...index,
    links: index.links.map((link) => (link.label === "RADARMe" ? { ...link, href: radarMeUrl } : link)),
  }));

  const studioIndex = overrides.footerNav.filter((item) => item.visible);
  if (studioIndex.length) {
    indexes.push({
      title: "Site Index",
      links: studioIndex.map((item) => ({ label: item.label, href: item.url, external: item.newTab || item.url.startsWith("http") })),
    });
  }

  return (
    <footer className="on-dark relative isolate overflow-hidden bg-ink text-paper">
      <LivingSky />
      <FooterSnowfall />
      <div className="overflow-hidden border-b-2 border-paper py-6">
        <Marquee durationSeconds={24}>
          <span className="mx-8 display text-[clamp(2.5rem,7vw,6rem)] leading-none">remRADAR</span>
          <Image src="/media/radar-moon-ticker.png" alt="" aria-hidden="true" width={385} height={382} className="mx-8 inline-block h-[clamp(2.5rem,7vw,6rem)] w-[clamp(2.5rem,7vw,6rem)] object-contain align-middle" />
        </Marquee>
      </div>

      <nav aria-label="Footer" className="grid grid-cols-2 border-b-2 border-paper md:grid-cols-4">
        {indexes.map((index) => (
          <div key={index.title} className="border-b-2 border-paper p-6 md:border-b-0 md:border-r-2 md:p-8 md:last:border-r-0">
            <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-muted-foreground">({index.title})</p>
            <ul className="mt-4 flex flex-col gap-2">
              {index.links.map((link) => (
                <li key={`${index.title}-${link.label}`} className="flex"><FooterLinkItem {...link} /></li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="grid grid-cols-1 border-b-2 border-paper md:grid-cols-2">
        <div className="border-b-2 border-paper p-6 md:border-b-0 md:border-r-2 md:p-8">
          <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-muted-foreground">(Social)</p>
          <SocialLogoCarousel className="mt-4" items={socialLinks.map(({ href, label }) => ({ href, label, Icon: socialIconFor(label) }))} />
        </div>
        <div className="p-6 md:p-8">
          <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-muted-foreground">(RADARCharts)</p>
          <p className="mt-4 max-w-md font-mono text-sm uppercase leading-relaxed tracking-wide">A music ecosystem for artists, releases, stories, projects, and the people moving culture forward. RADARCharts operates within the REM ecosystem.</p>
          <p className="mt-5 font-mono text-[11px] font-bold uppercase leading-relaxed tracking-widest text-flare">Protect the music. Protect the fans.</p>
          <div className="mt-5 flex flex-col gap-1 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
            <a href={`mailto:${SUBMISSIONS_EMAIL}`} className="w-fit transition-colors hover:text-flare">{SUBMISSIONS_EMAIL}</a>
            <a href={`mailto:${MUSIC_EMAIL}`} className="w-fit transition-colors hover:text-flare">{MUSIC_EMAIL}</a>
            <a href="https://www.instagram.com/remradar/" target="_blank" rel="noreferrer" className="w-fit transition-colors hover:text-flare">@remradar</a>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4 md:px-8">
        <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">© REM {year}</p>
        <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">All rights reserved</p>
      </div>
    </footer>
  );
}
