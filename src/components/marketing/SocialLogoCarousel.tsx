"use client";

import { useCallback, useEffect, useRef, type ComponentType } from "react";
import { cn } from "@/lib/utils";

/**
 * Footer social line — a React port of the Framer "Logo 3D Carousel"
 * (https://framer.com/m/Logo-3D-Carousel-FHP9Di.js@x0kivBix2bitRrdK9Hdz).
 *
 * The Framer component draws a single row of logos on a canvas, warps their
 * horizontal position with a sine term and scales/blurs each item by its
 * distance from the centre, then drifts the whole strip continuously. We keep
 * that *behaviour* (centre magnification, edge falloff, continuous drift,
 * pause on hover, drag) but implement it with real DOM links so the footer's
 * social profiles stay crawlable, focusable and screen-reader labelled.
 *
 * No Framer runtime, no canvas, no remote module: the same approach the site
 * already takes with the Reveal Preloader adaptation in PageTransition.tsx.
 *
 * The strip is locked to the height of the social row it replaces (h-11), so
 * it occupies only that line and cannot push the footer grid around.
 */

export type SocialCarouselItem = {
  href: string;
  label: string;
  Icon: ComponentType<{ size?: number | string; className?: string; "aria-hidden"?: boolean }>;
};

type SocialLogoCarouselProps = {
  items: SocialCarouselItem[];
  className?: string;
};

/** Pixels per second of idle drift — slow enough to read as ambience. */
const DRIFT_SPEED = 22;
/** How many copies of the set are laid out so the loop never shows a gap. */
const COPIES = 3;
/** Edge falloff: 0 = no magnification, 1 = full. */
const SCALE_FALLOFF = 0.34;
const MIN_SCALE = 0.72;
const MAX_BLUR = 2.4;

export function SocialLogoCarousel({ items, className }: SocialLogoCarouselProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const offsetRef = useRef(0);
  const setWidthRef = useRef(0);
  const pausedRef = useRef(false);
  const dragRef = useRef<{ active: boolean; startX: number; startOffset: number; moved: boolean }>({
    active: false,
    startX: 0,
    startOffset: 0,
    moved: false,
  });

  const applyWarp = useCallback(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track) return;

    const half = viewport.clientWidth / 2;
    const centre = half;
    const nodes = track.querySelectorAll<HTMLElement>("[data-carousel-item]");
    nodes.forEach((node) => {
      const nodeCentre = node.offsetLeft + node.offsetWidth / 2 - offsetRef.current;
      const distance = nodeCentre - centre;
      const ratio = Math.min(Math.abs(distance) / (half || 1), 1);
      const scale = 1 - SCALE_FALLOFF * ratio * ratio;
      const blur = MAX_BLUR * ratio * ratio;
      node.style.transform = `scale(${Math.max(MIN_SCALE, scale).toFixed(3)})`;
      node.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : "none";
      node.style.opacity = (1 - 0.45 * ratio * ratio).toFixed(3);
    });
  }, []);

  useEffect(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const measure = () => {
      // One set = the first N children (the track holds COPIES sets).
      const first = track.children[0] as HTMLElement | undefined;
      const firstOfSecond = track.children[items.length] as HTMLElement | undefined;
      if (first && firstOfSecond) {
        setWidthRef.current = firstOfSecond.offsetLeft - first.offsetLeft;
      }
      // Under reduced motion the strip is a static row: measuring (including
      // every ResizeObserver tick on viewport resize) must not re-apply the
      // centre-warp styles the reduced-motion branch just cleared.
      if (!reduce) applyWarp();
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);

    if (reduce) {
      // Static, natively scrollable row — no drift, no warp. Switch the
      // viewport from its overflow-hidden class to overflow-x:auto so every
      // social link stays visible and reachable without any animation.
      track.style.transform = "none";
      viewport.style.overflowX = "auto";
      track.querySelectorAll<HTMLElement>("[data-carousel-item]").forEach((node) => {
        node.style.transform = "none";
        node.style.filter = "none";
        node.style.opacity = "1";
      });
      return () => observer.disconnect();
    }

    let frame = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      if (!pausedRef.current && !dragRef.current.active && setWidthRef.current > 0) {
        offsetRef.current += DRIFT_SPEED * dt;
        if (offsetRef.current >= setWidthRef.current) {
          offsetRef.current -= setWidthRef.current;
        }
      }

      track.style.transform = `translate3d(${-offsetRef.current.toFixed(2)}px, 0, 0)`;
      applyWarp();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    const pause = () => {
      pausedRef.current = true;
    };
    const resume = () => {
      pausedRef.current = false;
    };

    viewport.addEventListener("pointerenter", pause);
    viewport.addEventListener("pointerleave", resume);
    viewport.addEventListener("focusin", pause);
    viewport.addEventListener("focusout", resume);

    const onPointerDown = (event: PointerEvent) => {
      dragRef.current = {
        active: true,
        startX: event.clientX,
        startOffset: offsetRef.current,
        moved: false,
      };
      viewport.setPointerCapture?.(event.pointerId);
    };
    const onPointerMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag.active) return;
      const delta = event.clientX - drag.startX;
      if (Math.abs(delta) > 4) drag.moved = true;
      let next = drag.startOffset - delta;
      const width = setWidthRef.current;
      if (width > 0) {
        next = ((next % width) + width) % width;
      }
      offsetRef.current = next;
    };
    const onPointerUp = (event: PointerEvent) => {
      dragRef.current.active = false;
      viewport.releasePointerCapture?.(event.pointerId);
    };
    // A drag must not fire the link underneath it.
    const onClickCapture = (event: MouseEvent) => {
      if (dragRef.current.moved) {
        event.preventDefault();
        event.stopPropagation();
        dragRef.current.moved = false;
      }
    };

    viewport.addEventListener("pointerdown", onPointerDown);
    viewport.addEventListener("pointermove", onPointerMove);
    viewport.addEventListener("pointerup", onPointerUp);
    viewport.addEventListener("pointercancel", onPointerUp);
    viewport.addEventListener("click", onClickCapture, true);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      viewport.removeEventListener("pointerenter", pause);
      viewport.removeEventListener("pointerleave", resume);
      viewport.removeEventListener("focusin", pause);
      viewport.removeEventListener("focusout", resume);
      viewport.removeEventListener("pointerdown", onPointerDown);
      viewport.removeEventListener("pointermove", onPointerMove);
      viewport.removeEventListener("pointerup", onPointerUp);
      viewport.removeEventListener("pointercancel", onPointerUp);
      viewport.removeEventListener("click", onClickCapture, true);
    };
  }, [applyWarp, items.length]);

  if (items.length === 0) return null;

  return (
    <div
      ref={viewportRef}
      className={cn(
        "relative mt-4 h-11 w-full touch-pan-y select-none overflow-hidden",
        className,
      )}
      style={{
        // Soft edge falloff so the drifting strip dissolves into the column
        // instead of hard-cutting an icon at the border.
        maskImage:
          "linear-gradient(to right, transparent 0, #000 12%, #000 88%, transparent 100%)",
        WebkitMaskImage:
          "linear-gradient(to right, transparent 0, #000 12%, #000 88%, transparent 100%)",
      }}
      data-social-carousel
    >
      <div ref={trackRef} className="flex h-11 w-max items-center will-change-transform">
        {Array.from({ length: COPIES }).map((_, copy) =>
          items.map(({ href, label, Icon }, index) => {
            const isClone = copy > 0;
            return (
              <a
                key={`${copy}-${label}-${index}`}
                href={href}
                target="_blank"
                rel="noreferrer"
                aria-label={`Follow remRADAR on ${label}`}
                title={label}
                aria-hidden={isClone || undefined}
                tabIndex={isClone ? -1 : undefined}
                data-carousel-item
                className="brut-border mx-1.5 inline-flex h-11 w-11 shrink-0 items-center justify-center border-paper text-paper transition-colors hover:bg-flare hover:text-flare-foreground"
                style={{ transformOrigin: "center center" }}
              >
                <Icon aria-hidden size={19} />
              </a>
            );
          }),
        )}
      </div>
    </div>
  );
}
