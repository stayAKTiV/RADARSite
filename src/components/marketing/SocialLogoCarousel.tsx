"use client";

import { useEffect, useRef, type ComponentType } from "react";

/**
 * Logo 3D Carousel (https://framer.com/m/Logo-3D-Carousel-FHP9Di.js@x0kivBix2bitRrdK9Hdz)
 * reimplemented without the Framer runtime. The Framer original draws to a
 * canvas; this keeps its warp — items grow and sharpen at the centre, shrink
 * and blur toward the edges — but positions real links in the DOM, so the
 * social icons stay keyboard-reachable and hoverable.
 */
export type SocialCarouselItem = {
  href: string;
  label: string;
  Icon: ComponentType<{ size?: number | string; className?: string; "aria-hidden"?: boolean }>;
};

const ITEM_SIZE = 56;
const GAP = 44;
const SPEED = 26;
const MIN_SCALE = 0.4;
const MAX_SCALE = 1.75;
const MAX_BLUR = 2.5;
const BLUR_END = 68; // % of half-width where the blur reaches its maximum
const COPIES = 4;
const STEP = ITEM_SIZE + GAP;

export function SocialLogoCarousel({
  items,
  className,
}: {
  items: SocialCarouselItem[];
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef({ hover: false, focus: false });
  const count = items.length;

  useEffect(() => {
    const container = containerRef.current;
    if (!container || count === 0) return;
    const nodes = Array.from(container.querySelectorAll<HTMLElement>("[data-logo-carousel-item]"));
    if (nodes.length === 0) return;

    const span = nodes.length * STEP;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = container.clientWidth;
    let offset = 0;
    let velocity = 0;
    let raf = 0;
    let last = 0;

    const resizeObserver = new ResizeObserver(() => {
      width = container.clientWidth;
    });
    resizeObserver.observe(container);

    const paint = () => {
      const halfWidth = Math.max(width, 1) / 2;
      const scaleConstant = (MAX_SCALE - MIN_SCALE) / 2;
      const averageScale = MIN_SCALE + scaleConstant;
      const blurRadius = Math.max(halfWidth * (BLUR_END / 100), 1);

      for (let index = 0; index < nodes.length; index++) {
        const node = nodes[index];
        // One contiguous strip that wraps around the centred viewport; the
        // discontinuity lands off-screen and under the edge mask.
        const x = ((((index * STEP - offset) % span) + span) % span) - span / 2;
        const distance = x + ITEM_SIZE / 2 - halfWidth;

        let warped: number;
        let scale: number;
        if (Math.abs(distance) <= halfWidth) {
          warped =
            averageScale * distance +
            scaleConstant * (halfWidth / Math.PI) * Math.sin((distance * Math.PI) / halfWidth);
          scale = averageScale + scaleConstant * Math.cos((distance * Math.PI) / halfWidth);
        } else {
          const sign = Math.sign(distance);
          warped = sign * averageScale * halfWidth + MIN_SCALE * (distance - sign * halfWidth);
          scale = MIN_SCALE;
        }

        const progress = Math.min(1, Math.abs(distance) / blurRadius);
        const smooth = progress * progress * (3 - 2 * progress);
        const blur = smooth * MAX_BLUR;
        const depth = (scale - MIN_SCALE) / (MAX_SCALE - MIN_SCALE);

        node.style.transform = `translate3d(${(halfWidth + warped - ITEM_SIZE / 2).toFixed(2)}px, -50%, 0) scale(${scale.toFixed(3)})`;
        node.style.opacity = (0.4 + 0.6 * depth).toFixed(3);
        node.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : "none";
        node.style.zIndex = String(Math.round(scale * 100));
      }
    };

    const frame = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;
      const paused =
        reducedMotion.matches || pausedRef.current.hover || pausedRef.current.focus;
      const target = paused ? 0 : SPEED;
      velocity += (target - velocity) * Math.min(1, dt * 8);
      offset = (offset + velocity * dt) % span;
      paint();
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (raf) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      if (!raf) return;
      cancelAnimationFrame(raf);
      raf = 0;
    };

    // Reduced motion: lay out the depth stack once, then leave it still.
    if (reducedMotion.matches) {
      paint();
    } else {
      const observer = new IntersectionObserver(([entry]) => {
        if (entry?.isIntersecting) start();
        else stop();
      });
      observer.observe(container);

      return () => {
        observer.disconnect();
        stop();
        resizeObserver.disconnect();
      };
    }

    return () => {
      stop();
      resizeObserver.disconnect();
    };
  }, [count]);

  if (items.length === 0) return null;

  return (
    <div
      ref={containerRef}
      data-testid="social-logo-carousel"
      className={`relative w-full overflow-hidden [contain:paint] ${className ?? ""}`}
      style={{
        height: ITEM_SIZE * MAX_SCALE,
        maskImage:
          "linear-gradient(to right, transparent 0%, #000 14%, #000 86%, transparent 100%)",
        WebkitMaskImage:
          "linear-gradient(to right, transparent 0%, #000 14%, #000 86%, transparent 100%)",
      }}
      onPointerEnter={() => {
        pausedRef.current.hover = true;
      }}
      onPointerLeave={() => {
        pausedRef.current.hover = false;
      }}
      onFocus={() => {
        pausedRef.current.focus = true;
      }}
      onBlur={() => {
        pausedRef.current.focus = false;
      }}
    >
      {Array.from({ length: COPIES }).map((_, copy) =>
        items.map(({ href, label, Icon }, index) => {
          const decorative = copy > 0;
          return (
            <a
              key={`${copy}-${label}`}
              href={href}
              target="_blank"
              rel="noreferrer"
              aria-label={`Follow remRADAR on ${label}`}
              aria-hidden={decorative || undefined}
              tabIndex={decorative ? -1 : undefined}
              title={decorative ? undefined : label}
              data-logo-carousel-item
              className="absolute left-0 top-1/2 flex items-center justify-center border-2 border-paper text-paper outline-offset-4 transition-colors hover:bg-flare hover:text-flare-foreground focus-visible:bg-flare focus-visible:text-flare-foreground"
              style={{
                width: ITEM_SIZE,
                height: ITEM_SIZE,
                transform: `translate3d(${index * STEP}px, -50%, 0)`,
                willChange: "transform, opacity, filter",
              }}
            >
              <Icon aria-hidden size={20} />
            </a>
          );
        }),
      )}
    </div>
  );
}
