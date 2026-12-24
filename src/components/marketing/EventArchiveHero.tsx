"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import styles from "./EventArchiveHero.module.css";

const mobileVideo = "/media/stayaktiv/minz-xcape-fest-hero-mobile.mp4";
const desktopVideo = "/media/stayaktiv/minz-xcape-fest-hero-desktop.mp4";

/**
 * Watch Full Video: the hero background and the full YouTube video are separate
 * experiences. The hero never embeds or preloads a YouTube player. This action
 * is user-initiated and only rendered with a verified official URL - never an
 * invented one. Paste the official watch URL for this footage to enable it.
 */
const FULL_VIDEO_URL = "";

// Playback states surfaced on the video element for tests and debugging.
//   poster     - video not wanted (reduced motion, data saver, offline-ish)
//   loading    - source chosen, waiting for enough data
//   playing    - muted inline playback running
//   paused     - playback parked (page hidden, hero off-screen)
//   recovering - one controlled reload after a media error
//   fallback   - media is unavailable; the poster stays, no further retries
type PlaybackState = "poster" | "loading" | "playing" | "paused" | "recovering" | "fallback";

const MAX_AUTOPLAY_RETRIES = 3;
const MAX_ERROR_RECOVERIES = 1;

/** Devices/connections where the background video should not download at all. */
function shouldSkipVideo() {
  if (typeof window === "undefined") return true;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
  const connection = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  if (connection?.saveData) return true;
  return connection?.effectiveType === "slow-2g" || connection?.effectiveType === "2g";
}

export function EventArchiveHero() {
  const sectionRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    const section = sectionRef.current;
    if (!video || !section) return;

    let state: PlaybackState = "poster";
    const setState = (next: PlaybackState) => {
      state = next;
      video.dataset.playbackState = next;
    };

    // ---- playback attempts, with a bounded retry budget ----
    let autoplayRetries = 0;
    const armRetry = () => {
      if (autoplayRetries >= MAX_AUTOPLAY_RETRIES) return;
      autoplayRetries += 1;
      // Retry only when a meaningful browser condition changes: the page
      // becomes visible again, or the user first interacts with the page.
      document.addEventListener("visibilitychange", onConditionChanged);
      document.addEventListener("pointerdown", onConditionChanged, { once: true });
    };
    const onConditionChanged = () => {
      document.removeEventListener("visibilitychange", onConditionChanged);
      document.removeEventListener("pointerdown", onConditionChanged);
      if (document.visibilityState === "visible") attemptPlayback();
    };

    const attemptPlayback = () => {
      // Properties, not just attributes: Safari/WebKit can inspect the element
      // before React's markup attributes have been reflected. Muted is set
      // before play() so the attempt never depends on a React state update.
      video.muted = true;
      video.defaultMuted = true;
      if (!video.paused) {
        setState("playing");
        return;
      }
      if (video.ended) video.currentTime = 0;
      setState("loading");
      video.play().then(
        () => setState("playing"),
        () => {
          // Autoplay rejected. The poster keeps the hero complete; retry on
          // the next meaningful condition change, within the bounded budget.
          setState("poster");
          armRetry();
        },
      );
    };

    // ---- media errors: at most one controlled recovery, then poster fallback ----
    let errorRecoveries = 0;
    let recoveryTimer = 0;
    const handleMediaError = () => {
      if (state === "recovering" || state === "fallback") return;
      if (errorRecoveries >= MAX_ERROR_RECOVERIES) {
        setState("fallback");
        return;
      }
      errorRecoveries += 1;
      setState("recovering");
      recoveryTimer = window.setTimeout(() => {
        video.load();
        attemptPlayback();
      }, 2_000);
    };
    const handleSourceError = () => handleMediaError();
    const handlePlaying = () => setState("playing");
    const handlePause = () => {
      // Parked on purpose (visibility/viewport) already set its own state; a
      // genuine user- or browser-initiated pause surfaces as paused.
      if (state !== "recovering" && state !== "fallback" && !resumeWhenVisible && !resumeWhenOnScreen) {
        setState("paused");
      }
    };

    // ---- page visibility: park playback while the page is hidden ----
    let resumeWhenVisible = false;
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        if (!video.paused) {
          resumeWhenVisible = true;
          video.pause();
          setState("paused");
        }
        return;
      }
      if (resumeWhenVisible) {
        resumeWhenVisible = false;
        attemptPlayback();
      }
    };

    // ---- viewport: avoid playback work when the hero is genuinely off-screen.
    // The negative rootMargin adds hysteresis so minor layout shifts do not
    // park the hero.
    let resumeWhenOnScreen = false;
    let observer: IntersectionObserver | undefined;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (!entry) return;
          if (entry.isIntersecting) {
            if (resumeWhenOnScreen) {
              resumeWhenOnScreen = false;
              attemptPlayback();
            }
          } else if (!video.paused) {
            resumeWhenOnScreen = true;
            video.pause();
            setState("paused");
          }
        },
        { rootMargin: "120px" },
      );
      observer.observe(section);
    }

    // ---- responsive source swap: only when the chosen source would actually
    // change, restoring the playhead so the loop does not visibly restart.
    const mediaQuery = window.matchMedia("(max-width: 767px)");
    const handleViewportChange = () => {
      const expected = mediaQuery.matches ? mobileVideo : desktopVideo;
      if (video.currentSrc.endsWith(expected.slice(expected.lastIndexOf("/")))) return;
      const time = video.currentTime;
      const wasPlaying = !video.paused;
      const onReady = () => {
        video.removeEventListener("loadedmetadata", onReady);
        if (time > 0) video.currentTime = time;
        if (wasPlaying) attemptPlayback();
        else setState("paused");
      };
      video.addEventListener("loadedmetadata", onReady);
      video.load();
    };

    // ---- boot ----
    if (shouldSkipVideo()) {
      // The poster layer stays complete and the page stays usable; no further
      // video bytes are pulled beyond what the browser already fetched.
      video.removeAttribute("autoplay");
      video.pause();
      if (video.preload !== "none") video.preload = "none";
      setState("poster");
    } else {
      video.addEventListener("playing", handlePlaying);
      video.addEventListener("pause", handlePause);
      video.addEventListener("error", handleMediaError);
      for (const source of Array.from(video.querySelectorAll("source"))) {
        source.addEventListener("error", handleSourceError);
      }
      mediaQuery.addEventListener("change", handleViewportChange);
      document.addEventListener("visibilitychange", handleVisibility);
      setState("loading");
      attemptPlayback();
    }

    return () => {
      observer?.disconnect();
      window.clearTimeout(recoveryTimer);
      document.removeEventListener("visibilitychange", onConditionChanged);
      document.removeEventListener("pointerdown", onConditionChanged);
      document.removeEventListener("visibilitychange", handleVisibility);
      mediaQuery.removeEventListener("change", handleViewportChange);
      video.removeEventListener("playing", handlePlaying);
      video.removeEventListener("pause", handlePause);
      video.removeEventListener("error", handleMediaError);
      for (const source of Array.from(video.querySelectorAll("source"))) {
        source.removeEventListener("error", handleSourceError);
      }
      video.pause();
    };
  }, []);

  return (
    <section ref={sectionRef} className={styles.hero} aria-labelledby="stayaktiv-archive-title">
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
        {FULL_VIDEO_URL ? (
          <a className={styles.watchFull} href={FULL_VIDEO_URL} target="_blank" rel="noreferrer">
            Watch the full video <span aria-hidden="true">↗</span>
          </a>
        ) : null}
      </div>
      <p className={styles.signature}>A live events lane by RADARCharts / Abuja to the world.</p>
    </section>
  );
}
