"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { FadeIn } from "@/components/motion/FadeIn";
import { MediaFrame } from "@/components/MediaFrame";
import { useCursor } from "@/components/motion/CursorProvider";
import { cn } from "@/lib/utils";
import { buildEditorialSrcSet } from "@/lib/editorial-image";
import type { EditorialTreePost } from "@/lib/editorial-tree";

gsap.registerPlugin(ScrollTrigger);

type EditorialTreeEntryProps = {
  post: EditorialTreePost;
  index: number;
  reverse?: boolean;
  className?: string;
};

/**
 * A single editorial post entry — split layout matching the brutalist
 * SelectedWork / WorkEntry visual language, but driven entirely by CMS data.
 */
function EditorialTreeEntry({ post, index, reverse, className }: EditorialTreeEntryProps) {
  const { setLabel } = useCursor();
  const displayNumber = String(index + 1).padStart(2, "0");
  const metaLine = post.year + " / " + post.sectionLabel;
  const authorLine = post.author + " / " + post.sectionLabel;
  const srcSet = useMemo(() => buildEditorialSrcSet(post.imageUrl), [post.imageUrl]);

  return (
    <Link
      href={post.destinationUrl}
      onMouseEnter={() => setLabel("Read")}
      onMouseLeave={() => setLabel(null)}
      className={cn("group/card group/media grid h-full grid-cols-1 md:grid-cols-2", className)}
    >
      {/* Featured image panel */}
      <div
        className={cn(
          "relative h-full min-h-[46vh] overflow-hidden brut-border-b md:min-h-0 md:border-b-0",
          reverse ? "md:order-2 md:border-l-2 md:border-ink" : "md:border-r-2 md:border-ink"
        )}
      >
        <MediaFrame
          tone={post.tone}
          aspect="aspect-auto"
          className="h-full w-full"
          label={post.sectionLabel}
          imageUrl={post.imageUrl || undefined}
          srcSet={srcSet}
          attribution={false}
          reveal
          sizes="(min-width: 768px) 50vw, 100vw"
          priority={index === 0}
        />
      </div>

      {/* Text panel */}
      <div
        className={cn(
          "flex min-w-0 flex-col justify-between gap-8 overflow-hidden px-4 py-8 md:px-8 md:py-10 lg:px-10 lg:py-12",
          reverse && "md:order-1"
        )}
      >
        <div className="flex min-w-0 items-start justify-between gap-4">
          <span className="display text-[clamp(3rem,8vw,7rem)] leading-none text-flare">
            {displayNumber}
          </span>
          <span className="shrink-0 whitespace-nowrap text-right font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground md:text-xs md:tracking-widest">
            {metaLine}
          </span>
        </div>

        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-muted-foreground">
            {authorLine}
          </p>
          <h3 className="mt-3 max-w-full display text-[clamp(2rem,4.5vw,4rem)] leading-[0.92]">
            {post.title}
          </h3>
          <p className="mt-5 max-w-md font-mono text-sm uppercase leading-relaxed tracking-wide text-muted-foreground">
            {post.excerpt}
          </p>
          <span className="mt-8 inline-flex items-center gap-3 brut-border bg-ink px-4 py-2 font-mono text-xs font-bold uppercase tracking-widest text-paper transition-colors group-hover/media:bg-flare group-hover/media:text-flare-foreground">
            Read article
            <span aria-hidden>→</span>
          </span>
        </div>
      </div>
    </Link>
  );
}

type EditorialTreeProps = {
  posts: EditorialTreePost[];
};

/**
 * Editorial Tree — the homepage section that highlights recent editorial posts.
 *
 * The "tree" mechanism: posts are fetched server-side from the CMS (sorted
 * newest-first). Every new published article automatically appears here on
 * the next revalidation — no manual updates, no hardcoded content.
 *
 * Desktop: pins the section and crossfades between full-bleed entries as the
 * user scrolls (same pattern as SelectedWork).
 * Mobile: stacked list with scroll-reveal animations.
 */
export function EditorialTree({ posts }: EditorialTreeProps) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const christmasTickerRef = useRef<HTMLDivElement>(null);
  const entryRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const ticker = christmasTickerRef.current;
    if (!ticker) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      ticker.classList.add("is-visible");
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        ticker.classList.add("is-visible");
        observer.disconnect();
      }
    }, { threshold: 0.35 });
    observer.observe(ticker);
    return () => observer.disconnect();
  }, []);

  const visiblePosts = useMemo(() => posts.filter(Boolean), [posts]);
  const visibleKey = visiblePosts.map((p) => p.slug).join("|");

  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference) and (min-width: 768px)", () => {
      const entries = entryRefs.current.filter(Boolean) as HTMLDivElement[];
      if (entries.length < 2) return;

      gsap.set(entries, { autoAlpha: 0, pointerEvents: "none" });
      gsap.set(entries[0], { autoAlpha: 1, pointerEvents: "auto" });

      const st = ScrollTrigger.create({
        trigger: section,
        start: "top top",
        end: () => "+=" + Math.max(1, entries.length - 1) * window.innerHeight,
        pin: true,
        anticipatePin: 1,
        scrub: 0.6,
        onUpdate: (self) => {
          const progress = self.progress * (entries.length - 1);
          const index = Math.min(entries.length - 1, Math.floor(progress));
          const local = progress - index;
          const dominant = local < 0.5 ? index : Math.min(index + 1, entries.length - 1);

          entries.forEach((el, i) => {
            let alpha = 0;
            if (i === index) alpha = 1 - local;
            else if (i === index + 1) alpha = local;
            gsap.set(el, { autoAlpha: alpha, pointerEvents: i === dominant ? "auto" : "none" });
          });
        },
      });
      requestAnimationFrame(() => ScrollTrigger.refresh());

      return () => {
        st.kill();
        gsap.set(entries, { clearProps: "all" });
      };
    });

    return () => mm.revert();
  }, [visibleKey]);

  if (visiblePosts.length === 0) return null;

  return (
    <section className="bg-paper">
      {/* RADAR North Pole — compact, live-motion winter scene */}
      <div className="brut-border-b bg-paper text-ink" style={{ borderColor: "#a8e51f" }}>
        <div
          ref={christmasTickerRef}
          className="christmas-frost-ticker"
          role="img"
          aria-label="Animated winter night at the North Pole, with an aurora, snow-covered village, forest and Santa's sleigh"
        >
          <div className="christmas-frost-scene" aria-hidden="true">
            <div className="christmas-frost-aurora" />
            <svg className="christmas-frost-landscape" viewBox="0 0 1200 180" preserveAspectRatio="xMidYMid slice">
              <defs>
                <linearGradient id="northPoleSky" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#07121d" />
                  <stop offset="100%" stopColor="#172b3b" />
                </linearGradient>
                <linearGradient id="northPoleSnow" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f4fbff" />
                  <stop offset="100%" stopColor="#9bb8cb" />
                </linearGradient>
                <filter id="northPoleGlow"><feGaussianBlur stdDeviation="5" /></filter>
              </defs>
              <rect width="1200" height="180" fill="url(#northPoleSky)" />
              <path className="northpole-aurora-ribbon" d="M-30 42 C180 -8 280 88 470 35 S790 0 970 38 S1130 58 1240 12" fill="none" stroke="#9be8d1" strokeWidth="23" opacity=".26" filter="url(#northPoleGlow)" />
              <path className="northpole-aurora-ribbon northpole-aurora-ribbon--second" d="M-20 66 C180 18 300 112 500 62 S800 24 1000 68 S1140 80 1220 44" fill="none" stroke="#b5d9ff" strokeWidth="10" opacity=".34" filter="url(#northPoleGlow)" />
              <g fill="#e8f6ff" opacity=".78">
                {Array.from({ length: 34 }, (_, i) => <circle key={i} cx={(i * 173 + 29) % 1200} cy={(i * 47 + 13) % 75} r={i % 5 === 0 ? 1.7 : 1} />)}
              </g>
              <path d="M0 125 L110 58 205 119 330 45 460 124 585 62 720 126 845 48 980 121 1080 64 1200 126 V180 H0Z" fill="#24394a" />
              <path d="M0 140 L145 86 270 140 420 75 560 142 715 91 860 145 1010 83 1200 142 V180 H0Z" fill="#dcecf5" opacity=".9" />
              <path d="M0 151 Q190 122 370 151 T740 149 T1200 148 V180 H0Z" fill="url(#northPoleSnow)" />
              <g className="northpole-forest" fill="#091722">
                {Array.from({ length: 19 }, (_, i) => {
                  const x = i * 67 + 12;
                  const h = 28 + (i * 19) % 38;
                  return <path key={i} d={`M${x} ${156 - h} l-8 ${h * .28} h5 l-11 ${h * .28} h7 l-13 ${h * .34} h40 l-13 ${-h * .34} h7 l-11 ${-h * .28} h5 Z`} />;
                })}
              </g>
              <g className="northpole-village">
                <path d="M785 145 V111 L820 86 855 111 V145Z" fill="#182936" stroke="#d8e9f4" strokeWidth="2" />
                <path d="M775 112 L820 78 865 112" fill="none" stroke="#f3fbff" strokeWidth="5" />
                <rect x="808" y="119" width="13" height="26" fill="#e7b96d" />
                <rect x="831" y="117" width="13" height="11" fill="#f6d99b" />
                <path d="M900 149 V120 L930 98 960 120 V149Z" fill="#243c4d" stroke="#d8e9f4" strokeWidth="2" />
                <path d="M892 121 L930 91 968 121" fill="none" stroke="#f3fbff" strokeWidth="5" />
                <rect x="923" y="127" width="12" height="22" fill="#e7b96d" />
              </g>
              <g className="northpole-sleigh" aria-hidden="true">
                <g className="northpole-flight">
                  <g className="northpole-reindeer northpole-reindeer--lead" transform="translate(0 5) scale(.78)">
                    <path d="M13 39 Q28 25 48 31 L63 39 57 47 31 48 18 58 10 55 19 43Z" fill="#9a7556" stroke="#f0dfc8" strokeWidth="2"/>
                    <path d="M45 34 Q52 20 63 20 L72 27 67 39 55 43Z" fill="#b18a65" stroke="#f0dfc8" strokeWidth="2"/>
                    <path d="M69 29 l12 3 -5 7 -10 -1Z" fill="#d5b28c"/>
                    <circle cx="68" cy="28" r="2" fill="#fff"/>
                    <circle cx="78" cy="34" r="3.2" fill="#e54b4b" className="northpole-rudolph-nose"/>
                    <path d="M59 22 Q55 8 49 8 M63 21 Q65 7 72 6 M51 12 l-8 -5 M69 12 l8 -5" fill="none" stroke="#d8c6a9" strokeWidth="3" strokeLinecap="round"/>
                    <path d="M26 46 l-5 22 M39 46 l2 22 M53 43 l7 23 M16 49 l-3 20" fill="none" stroke="#c4a17e" strokeWidth="4" strokeLinecap="round" className="northpole-reindeer-legs"/>
                    <path d="M12 39 Q2 31 0 38" fill="none" stroke="#f0dfc8" strokeWidth="2" strokeLinecap="round"/>
                    <path d="M26 31 Q38 25 49 31" fill="none" stroke="#e8d7bd" strokeWidth="2"/>
                    <path d="M17 35 Q31 26 44 32" fill="none" stroke="#f2c66d" strokeWidth="2"/>
                  </g>
                  <g className="northpole-reindeer northpole-reindeer--middle" transform="translate(82 13) scale(.68)">
                    <path d="M13 39 Q28 25 48 31 L63 39 57 47 31 48 18 58 10 55 19 43Z" fill="#9a7556" stroke="#f0dfc8" strokeWidth="2"/>
                    <path d="M45 34 Q52 20 63 20 L72 27 67 39 55 43Z" fill="#b18a65" stroke="#f0dfc8" strokeWidth="2"/>
                    <path d="M69 29 l12 3 -5 7 -10 -1Z" fill="#d5b28c"/>
                    <circle cx="68" cy="28" r="2" fill="#fff"/>
                    <path d="M59 22 Q55 8 49 8 M63 21 Q65 7 72 6 M51 12 l-8 -5 M69 12 l8 -5" fill="none" stroke="#d8c6a9" strokeWidth="3" strokeLinecap="round"/>
                    <path d="M26 46 l-5 22 M39 46 l2 22 M53 43 l7 23 M16 49 l-3 20" fill="none" stroke="#c4a17e" strokeWidth="4" strokeLinecap="round" className="northpole-reindeer-legs"/>
                    <path d="M12 39 Q2 31 0 38" fill="none" stroke="#f0dfc8" strokeWidth="2" strokeLinecap="round"/>
                    <path d="M17 35 Q31 26 44 32" fill="none" stroke="#f2c66d" strokeWidth="2"/>
                  </g>
                  <g className="northpole-reindeer northpole-reindeer--rear" transform="translate(155 20) scale(.58)">
                    <path d="M13 39 Q28 25 48 31 L63 39 57 47 31 48 18 58 10 55 19 43Z" fill="#9a7556" stroke="#f0dfc8" strokeWidth="2"/>
                    <path d="M45 34 Q52 20 63 20 L72 27 67 39 55 43Z" fill="#b18a65" stroke="#f0dfc8" strokeWidth="2"/>
                    <path d="M69 29 l12 3 -5 7 -10 -1Z" fill="#d5b28c"/>
                    <circle cx="68" cy="28" r="2" fill="#fff"/>
                    <path d="M59 22 Q55 8 49 8 M63 21 Q65 7 72 6 M51 12 l-8 -5 M69 12 l8 -5" fill="none" stroke="#d8c6a9" strokeWidth="3" strokeLinecap="round"/>
                    <path d="M26 46 l-5 22 M39 46 l2 22 M53 43 l7 23 M16 49 l-3 20" fill="none" stroke="#c4a17e" strokeWidth="4" strokeLinecap="round" className="northpole-reindeer-legs"/>
                    <path d="M12 39 Q2 31 0 38" fill="none" stroke="#f0dfc8" strokeWidth="2" strokeLinecap="round"/>
                  </g>
                  <path d="M61 41 Q86 28 104 43 M139 48 Q158 37 174 49 M208 53 Q222 40 237 53" fill="none" stroke="#e8c77d" strokeWidth="1.8" strokeDasharray="4 3"/>
                  <g className="northpole-sleigh-body" transform="translate(238 0)">
                    <path d="M5 55 Q37 65 79 53 L70 65 Q34 76 -1 63Z" fill="#b72f38" stroke="#f5d7bd" strokeWidth="2"/>
                    <path d="M0 65 Q28 77 76 65 Q62 80 18 78 Q3 76 -4 69" fill="none" stroke="#e9c77b" strokeWidth="3" strokeLinecap="round"/>
                    <path d="M18 53 L24 37 Q43 28 61 39 L68 55Z" fill="#d83c43" stroke="#f5d7bd" strokeWidth="2"/>
                    <path d="M22 38 Q40 24 60 38" fill="none" stroke="#f7e9d5" strokeWidth="5"/>
                    <path d="M30 39 Q36 28 45 31 L52 42Z" fill="#f4d7ba"/>
                    <circle cx="43" cy="35" r="8" fill="#e9b68e"/>
                    <path d="M34 34 Q32 19 46 19 Q59 20 55 35 Q49 28 34 34Z" fill="#c72f3d"/>
                    <path d="M36 39 Q42 44 50 39 Q48 52 40 49Z" fill="#fff7e9"/>
                    <path d="M47 40 Q55 43 52 50 Q45 52 44 45Z" fill="#fff7e9"/>
                    <path d="M50 27 Q64 22 68 34 L59 31Z" fill="#c72f3d"/>
                    <path className="northpole-santa-wave" d="M58 42 Q72 34 72 24" fill="none" stroke="#e9b68e" strokeWidth="5" strokeLinecap="round"/>
                    <circle cx="73" cy="22" r="4" fill="#fff0dc" className="northpole-santa-hand"/>
                    <path d="M16 48 Q7 41 4 48" fill="none" stroke="#f7e9d5" strokeWidth="3" strokeLinecap="round"/>
                    <g className="northpole-gift-sack">
                      <path d="M67 27 Q74 9 91 15 Q108 22 101 49 Q88 61 73 48Z" fill="#7c9b65" stroke="#e7d7b8" strokeWidth="2"/>
                      <path d="M72 19 Q83 24 98 18 M82 17 Q82 10 91 12 Q98 14 97 20" fill="none" stroke="#e7d7b8" strokeWidth="3" strokeLinecap="round"/>
                      <path d="M85 28 l4 5 4 -5 M89 33 v9" fill="none" stroke="#f2d18a" strokeWidth="2"/>
                    </g>
                    <circle cx="20" cy="58" r="3" fill="#f2d18a"/>
                  </g>
                  <g fill="#f5fbff" opacity=".9">
                    <path d="M-12 18 l3 7 3 -7 7 -3 -7 -3 -3 -7 -3 7 -7 3Z"/>
                    <path d="M200 12 l2 5 2 -5 5 -2 -5 -2 -2 -5 -2 5 -5 2Z"/>
                    <circle cx="224" cy="25" r="2"/>
                  </g>
                </g>
              </g>
            </svg>
            <div className="christmas-frost-snow">
              {Array.from({ length: 42 }, (_, i) => (
                <i key={i} style={{
                  left: `${((i * 37) % 97) + 1}%`,
                  animationDelay: `-${(i * 13) % 22}s`,
                  animationDuration: `${11 + ((i * 7) % 14)}s`,
                }} />
              ))}
            </div>
            <div className="christmas-frost-edge christmas-frost-edge--top" />
            <div className="christmas-frost-edge christmas-frost-edge--bottom" />
            <div className="christmas-frost-glitter">
              {Array.from({ length: 26 }, (_, i) => (
                <i
                  key={i}
                  style={{
                    left: `${((i * 41) % 98) + 1}%`,
                    top: i % 2 === 0 ? "0" : "auto",
                    bottom: i % 2 === 0 ? "auto" : "0",
                    animationDelay: `-${(i * 7) % 9}s`,
                    animationDuration: `${3.4 + ((i * 5) % 5)}s`,
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile / reduced-motion: stacked list */}
      <div className="flex flex-col md:hidden">
        {visiblePosts.map((post, i) => (
          <FadeIn key={post.slug}>
            <EditorialTreeEntry post={post} index={i} reverse={i % 2 === 1} />
          </FadeIn>
        ))}
      </div>

      {/* Desktop: pinned crossfade sequence */}
      <div
        ref={sectionRef}
        className="relative hidden h-[calc(100svh-3.625rem)] min-h-[34rem] w-full overflow-hidden md:block"
      >
        {visiblePosts.map((post, i) => (
          <div
            key={post.slug}
            ref={(el) => {
              entryRefs.current[i] = el;
            }}
            className={cn("pointer-events-none absolute inset-0", i !== 0 && "invisible")}
          >
            <EditorialTreeEntry
              post={post}
              index={i}
              reverse={i % 2 === 1}
              className="h-full"
            />
          </div>
        ))}
      </div>
    </section>
  );
}
