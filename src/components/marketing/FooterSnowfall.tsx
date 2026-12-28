"use client";

import styles from "./FooterSnowfall.module.css";

/**
 * Subtle snowfall for the site footer only.
 *
 * The footer keeps its existing Living Sky scene untouched; this layer sits
 * behind the footer content (z-index 0, above the Living Sky at -1) and never
 * intercepts pointer input. No North Pole scene, no resize of the footer.
 */
export function FooterSnowfall() {
  return (
    <div className={styles.snow} aria-hidden="true">
      {Array.from({ length: 34 }, (_, i) => (
        <i
          key={i}
          style={{
            left: `${((i * 37) % 97) + 1}%`,
            animationDelay: `-${(i * 11) % 18}s`,
            animationDuration: `${12 + ((i * 7) % 12)}s`,
          }}
        />
      ))}
    </div>
  );
}
