"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import styles from "./EventArchiveHero.module.css";

const mobileVideo = "/media/stayaktiv/minz-xcape-fest-hero-mobile.mp4";
const desktopVideo = "/media/stayaktiv/minz-xcape-fest-hero-desktop.mp4";
const poster = "/media/stayaktiv/minz-xcape-fest-hero-poster.webp";
const mobilePoster = "/media/stayaktiv/minz-xcape-fest-hero-poster-mobile.webp";

export function EventArchiveHero() {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const setPlaybackState = (state: "loading" | "playing" | "blocked" | "error") => {
      video.dataset.playbackState = state;
    };

    // The attributes cover the normal autoplay path. Setting the properties
    // before calling play() also covers Safari/WebKit, which can inspect the
    // element before React's markup attributes have been reflected.
    const attemptPlayback = () => {
      video.muted = true;
      video.defaultMuted = true;
      if (!video.paused) return;
      if (video.ended) video.currentTime = 0;
      setPlaybackState("loading");
      void video.play()
        .then(() => setPlaybackState("playing"))
        .catch(() => {
          // A browser may defer autoplay while the document is backgrounded.
          // The visibility and media readiness listeners below retry without
          // interrupting the poster fallback.
          setPlaybackState("blocked");
        });
    };

    const syncViewportPoster = () => {
      const isMobile = window.matchMedia("(max-width: 767px)").matches;
      video.poster = isMobile ? mobilePoster : poster;
      video.load();
      attemptPlayback();
    };

    const mediaQuery = window.matchMedia("(max-width: 767px)");
    const handleViewportChange = () => syncViewportPoster();
    const handleMediaError = () => setPlaybackState("error");

    setPlaybackState("loading");
    syncViewportPoster();
    video.addEventListener("canplay", attemptPlayback);
    video.addEventListener("loadeddata", attemptPlayback);
    video.addEventListener("error", handleMediaError);
    video.addEventListener("stalled", handleMediaError);
    document.addEventListener("visibilitychange", attemptPlayback);
    mediaQuery.addEventListener("change", handleViewportChange);

    return () => {
      video.removeEventListener("canplay", attemptPlayback);
      video.removeEventListener("loadeddata", attemptPlayback);
      video.removeEventListener("error", handleMediaError);
      video.removeEventListener("stalled", handleMediaError);
      document.removeEventListener("visibilitychange", attemptPlayback);
      mediaQuery.removeEventListener("change", handleViewportChange);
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
