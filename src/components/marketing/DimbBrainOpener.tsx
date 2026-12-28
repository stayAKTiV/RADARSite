"use client";

import dynamic from "next/dynamic";
import styles from "./DimbBrainOpener.module.css";

/**
 * The RADARMatrix Three.js brain is loaded client-side only: it owns a WebGL
 * context and must never be evaluated during SSR. The component itself is the
 * real NeuralBrain3D from RADARMatrix — geometry, materials, lighting and
 * animation are untouched.
 */
const NeuralBrain3D = dynamic(
  () => import("@/components/marketing/neural-brain/NeuralBrain3D"),
  { ssr: false },
);

/**
 * Frame 1 of the DuMb podcast opener.
 *
 * The brain sits in the foreground of the hero, above the floor shadow and the
 * ambient field, and is directly draggable/touchable. It is not the page
 * background: the global molecular network stays behind the whole site.
 */
export function DimbBrainOpener() {
  return (
    <section className={styles.intro} aria-label="DuMb podcast opening" tabIndex={0}>
      <p className={styles.kicker}>(02 / DuMb)</p>

      <div className={styles.composition}>
        <div className={styles.stage}>
          <div aria-hidden="true" className={styles.floorShadow} />
          <div className={styles.brain}>
            <NeuralBrain3D
              className="podcast-neural-brain"
              backgroundColor="#050505"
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
              particleColor="#D9DEE8"
            />
          </div>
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
