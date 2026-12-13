"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import styles from "./EventArchiveHero.module.css";

const mobileVideo = "/media/stayaktiv/minz-xcape-fest-hero-mobile.mp4";
const desktopVideo = "/media/stayaktiv/minz-xcape-fest-hero-desktop.mp4";
const poster = "/media/stayaktiv/minz-xcape-fest-hero-poster.webp";

export function EventArchiveHero() {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    // The attributes cover the normal autoplay path. Setting the properties
    // before calling play() also covers Safari/WebKit, which can inspect the
    // element before React's markup attributes have been reflected.
    const removeGestureRetry = () => {
      document.removeEventListener("pointerdown", onFirstGesture);
      document.removeEventListener("touchstart", onFirstGesture);
      document.removeEventListener("keydown", onFirstGesture);
    };

    // iOS Low Power Mode and Android Data Saver defer even muted autoplay until
    // a user gesture; without this retry the video would sit on its poster
    // forever. One successful start retires the listeners.
    const onFirstGesture = () => {
      attemptPlayback();
      if (!video.paused || video.ended) removeGestureRetry();
    };

    const attemptPlayback = () => {
      video.muted = true;
      video.defaultMuted = true;
      if (!video.paused || video.ended) {
        removeGestureRetry();
        return;
      }
      void video.play().then(removeGestureRetry).catch(() => {
        // A browser may defer autoplay while the document is backgrounded or
        // until the first gesture. The readiness, visibility, and gesture
        // listeners below retry without showing a broken control or
        // interrupting the poster fallback.
      });
    };

    document.addEventListener("pointerdown", onFirstGesture);
    document.addEventListener("touchstart", onFirstGesture);
    document.addEventListener("keydown", onFirstGesture);

    attemptPlayback();
    video.addEventListener("canplay", attemptPlayback);
    video.addEventListener("loadeddata", attemptPlayback);
    document.addEventListener("visibilitychange", attemptPlayback);

    return () => {
      removeGestureRetry();
      video.removeEventListener("canplay", attemptPlayback);
      video.removeEventListener("loadeddata", attemptPlayback);
      document.removeEventListener("visibilitychange", attemptPlayback);
    };
  }, []);

  return (
    <section className={styles.hero} aria-labelledby="stayaktiv-archive-title">
      <div className={styles.media}>
        <video
          ref={videoRef}
          className={styles.video}
          data-testid="stayaktiv-hero-video"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          poster={poster}
          aria-hidden="true"
          disablePictureInPicture
          disableRemotePlayback
          controlsList="nodownload noplaybackrate"
        >
          <source src={mobileVideo} type="video/mp4" media="(max-width: 767px)" />
          <source src={desktopVideo} type="video/mp4" />
        </video>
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
    </section>
  );
}
