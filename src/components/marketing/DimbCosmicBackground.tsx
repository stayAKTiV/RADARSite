"use client";

import styles from "./DimbCosmicBackground.module.css";

/**
 * Decorative cosmic field for the DuMb route.
 *
 * It carries NO NeuralBrain: the one authoritative, interactive brain renderer
 * lives in the podcast opener's stage, in its original composition position.
 * This layer is the expanded ambient backdrop that adapts around that stage -
 * its radial glow is aligned to sit behind the brain's floor position - and it
 * is strictly pointer-transparent so it can never block the brain's
 * interaction surface.
 */
export function DimbCosmicBackground() {
  return <div className={`${styles.background} podcastUniverseBackground`} aria-hidden="true" />;
}
