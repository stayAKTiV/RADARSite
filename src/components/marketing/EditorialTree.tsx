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
      {/* RADAR North Pole — Christmas transmission ticker */}
      <div className="brut-border-b bg-paper text-ink" style={{ borderColor: "#a8e51f" }}>
        <div
          className="christmas-frost-ticker text-[#a8e51f]"
          role="region"
          aria-label="RADAR North Pole Christmas message: Mele Kalikimaka, good tidings to you on the radar"
        >
          <span className="christmas-frost-atmosphere" aria-hidden="true">
            <span className="christmas-frost-halo" />
            <span className="christmas-frost-northern-glow" />
            <span className="christmas-frost-snow">
              {Array.from({ length: 28 }, (_, i) => (
                <i
                  key={i}
                  style={{
                    left: `${((i * 37) % 97) + 1}%`,
                    animationDelay: `-${(i * 13) % 22}s`,
                    animationDuration: `${13 + ((i * 7) % 15)}s`,
                  }}
                />
              ))}
            </span>
          </span>
          <div className="christmas-frost-stage">
            <span className="christmas-frost-atmosphere" aria-hidden="true">
              <span className="christmas-frost-halo" />
              <span className="christmas-frost-northern-glow" />
              <span className="christmas-frost-snow">
                {Array.from({ length: 34 }, (_, i) => (
                  <i
                    key={i}
                    style={{
                      left: `${((i * 37) % 97) + 1}%`,
                      animationDelay: `-${(i * 13) % 22}s`,
                      animationDuration: `${13 + ((i * 7) % 15)}s`,
                    }}
                  />
                ))}
              </span>
              <span className="christmas-frost-crystals" />
              <span className="christmas-frost-sweep" />
            </span>
            <div className="christmas-frost-message">
              <h2 className="christmas-frost-greeting" aria-label="Mele Kalikimaka">
                <span className="sr-only">MELE KALIKIMAKA</span>
                <span className="christmas-frost-letters" aria-hidden="true">
                  {Array.from("MELE KALIKIMAKA").map((letter, i) => (
                    <span
                      key={i}
                      className={letter === " " ? "christmas-frost-space" : "christmas-frost-letter"}
                      style={{ animationDelay: `${0.65 + i * 0.075}s` }}
                    >
                      {letter === " " ? "\u00a0" : letter}
                    </span>
                  ))}
                </span>
              </h2>
              <p className="christmas-frost-tidings">GOOD TIDINGS TO YOU ON THE RADAR</p>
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
