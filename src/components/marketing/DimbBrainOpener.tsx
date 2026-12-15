"use client";

import { useEffect, useRef, useState } from "react";
import NeuralBrain from "./neural-brain/NeuralBrainCore";
import styles from "./DimbBrainOpener.module.css";

/**
 * Frame 1 of the DuMb podcast opener.
 *
 * The NeuralBrain renderer lives here, in its original stage: this is the
 * authoritative, interactive brain instance for the route. The expanded cosmic
 * field behind the page is a decorative layer only and carries no brain of its
 * own, so the figure keeps its designed position above the floor glow instead
 * of dissolving into the background.
 *
 * Composition order is unchanged: the figure, then the statement, then the
 * scroll indicator.
 *
 * The canvas is mounted only once the section is near the viewport, so the
 * animation loop stays off during the rest of the page's life, and it is torn
 * down on unmount by the component's own effect cleanup. It never mounts as a
 * loading experience: the global preloader owns site loading.
 */
export function DimbBrainOpener() {
  const sectionRef = useRef<HTMLElement | null>(null);
  // No IntersectionObserver (very old browsers): start mounted so the frame is
  // never left empty. Everything else waits for the observer below. Computed in
  // the initialiser rather than an effect so nothing sets state during mount.
  const [mounted, setMounted] = useState(
    () => typeof window !== "undefined" && typeof IntersectionObserver === "undefined",
  );

  useEffect(() => {
    const node = sectionRef.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setMounted(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      className={styles.intro}
      aria-label="DuMb podcast opening"
      tabIndex={0}
    >
      <p className={styles.kicker}>(02 / DuMb)</p>

      <div className={styles.composition}>
        <div className={styles.stage}>
          <div aria-hidden="true" className={styles.floorShadow} />
          {mounted ? (
            <div className={styles.brain}>
              <NeuralBrain
                brainScale={1.2}
                meshOpacity={0.06}
                edgeGlow={0.9}
                autoRotation
                autoRotationSpeed={0.035}
                pulseEnabled
                pulseInterval={4.4}
                backgroundColor="#050505"
                particleColor="#D9DEE8"
              />
            </div>
          ) : (
            // Reserve the same box before the canvas mounts so the frame never
            // jumps as the opener scrolls into view.
            <div aria-hidden="true" className={styles.brain} />
          )}
        </div>

        <p className={styles.statement}>REMEMBER, DON&apos;T STAY DUMB ON THE RADAR</p>

        <p className={styles.captionLine}>
          Deep in my bones, the records that never left us.
        </p>
      </div>

      <p className={styles.scrollCue}>
        <span>Scroll</span>
        <span aria-hidden="true" className={styles.scrollArrow}>
          ↓
        </span>
      </p>
    </section>
  );
}
