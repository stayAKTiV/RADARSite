"use client";

import NeuralBrain3D from "./neural-brain/NeuralBrain3D";
import styles from "./DimbCosmicBackground.module.css";

/**
 * One page-level RADARMatrix Three.js neural brain renderer for the DuMb route.
 *
 * The original Framer/Canvas renderer is intentionally replaced in this slot
 * only. The page shell, opener, podcast content, routes and surrounding
 * integrations remain unchanged. The existing podcast composition values are
 * retained so the renderer upgrade does not silently redesign the page.
 */
export function DimbCosmicBackground() {
  return (
    <div className={`${styles.background} podcastUniverseBackground`} aria-hidden="true">
      <NeuralBrain3D
        className="podcast-neural-brain"
        brainScale={1.35}
        nodeBrightness={0.9}
        lineBrightness={0.46}
        lineWidth={0.56}
        meshOpacity={0.045}
        meshColor="#D8A8B0"
        pulseColor="#FFFFFF"
        edgeGlow={0.68}
        connectionDensity={0.82}
        dissolveAmount={0.48}
        densifyAmount={0.28}
        autoRotation
        autoRotationSpeed={0.018}
        pulseEnabled
        pulseInterval={5.8}
        pulseBrightness={0.72}
        backgroundParticleCount={88}
        backgroundColor="#050505"
        particleColor="#D9DEE8"
      />
    </div>
  );
}
