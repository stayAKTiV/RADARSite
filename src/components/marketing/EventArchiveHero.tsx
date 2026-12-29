"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import galleryImages from "@/app/(marketing)/stayaktiv/gallery-manifest.json";
import styles from "./EventArchiveHero.module.css";

export function EventArchiveHero() {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % galleryImages.length);
    }, 5600);
    return () => window.clearInterval(timer);
  }, []);

  const activeImage = galleryImages[activeIndex];

  return (
    <section className={styles.hero} aria-labelledby="stayaktiv-archive-title" data-testid="stayaktiv-image-hero">
      <div className={styles.media} aria-live="off">
        <Image
          key={activeImage.src}
          src={activeImage.src}
          alt={activeImage.alt}
          fill
          priority
          sizes="100vw"
          className={styles.heroImage}
        />
      </div>
      <div className={styles.scrim} aria-hidden="true" />
      <div className={styles.logoFlow} aria-hidden="true">
        <Image
          src="/stayaktiv/stayaktiv-mark.webp"
          alt=""
          width={418}
          height={445}
          sizes="(min-width: 768px) 13rem, 34vw"
          className={styles.logoBase}
          priority
        />
        <span className={styles.logoCurrentUnder} />
        <span className={styles.logoCurrent} />
      </div>
      <div className={styles.copy}>
        <p className={styles.eyebrow}>(stayAKTiV / Events)</p>
        <h1 id="stayaktiv-archive-title">stay<span>AKTiV</span>.</h1>
        <p>Live rooms, listening sessions, and the next places where culture moves.</p>
      </div>
      <p className={styles.signature}>A live events lane by RADARCharts / Abuja to the world.</p>
      <div className={styles.heroControls} aria-label="Hero image controls">
        <button type="button" onClick={() => setActiveIndex((current) => (current - 1 + galleryImages.length) % galleryImages.length)} aria-label="Previous hero image">←</button>
        <span aria-live="polite">{String(activeIndex + 1).padStart(2, "0")} / {String(galleryImages.length).padStart(2, "0")}</span>
        <button type="button" onClick={() => setActiveIndex((current) => (current + 1) % galleryImages.length)} aria-label="Next hero image">→</button>
      </div>
    </section>
  );
}
