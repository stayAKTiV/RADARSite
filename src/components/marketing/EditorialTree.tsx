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
                  return <path key={i} d={`M${x} 156 l-13 ${-h * .42} h8 l-12 ${-h * .35} h10 l-8 ${-h * .23} h30 l-8 ${h * .23} h10 l-12 ${h * .35} h8 l-13 ${h * .42} z`} />;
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
              <g className="northpole-sleigh">
                <path d="M0 0 q10 9 22 0 l-5 8 h-23 M6 -8 q-4 -8 -9 -3 q-4 4 0 8" fill="none" stroke="#f5fbff" strokeWidth="2.3" strokeLinecap="round" />
                <path d="M-9 3 Q5 10 23 3 l-4 5 h-26" fill="none" stroke="#c8d8e5" strokeWidth="2" />
                <circle cx="-3" cy="-5" r="2.2" fill="#d8efff" />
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
