"use client";
/* eslint-disable @next/next/no-img-element -- Fixed-size local artworks sized by
   the stylesheet, not by an intrinsic-ratio box; the Next optimizer's rewritten
   markup would change layout behavior for no bandwidth gain on these assets. */

import Link from "next/link";
import {
  ArrowDown,
  ArrowUpRight,
  Disc3,
  Music2,
  Play,
  Video,
} from "lucide-react";

type Release = {
  title: string;
  artist: string;
  detail: string;
  tag: string;
  image: string;
  href: string;
};

type Video = {
  title: string;
  detail: string;
  image: string;
  href: string;
  duration: string;
};

const SPOTIFY_ARTIST =
  "https://open.spotify.com/artist/2thjjN7ve20wGRxYOjqszO?si=YTinJmgGShGvxQ-PCMhi2w&utm_source=copy-link";
const REM_SPOTIFY_ARTIST =
  "https://open.spotify.com/artist/3Ubmm0KKdzb2EfZBZOcy8S?si=FJI-cPFuQEKu_0iYq3CKug&utm_source=copy-link";
const REM_YOUTUBE = "https://youtube.com/@remmgt";

const releases: Release[] = [
  {
    title: "The Last Dance",
    artist: "TELMAN",
    detail: "2026 · 5 songs · 11 min",
    tag: "latest release",
    image: "/media/remradar/releases/the-last-dance.jpg",
    href: "https://open.spotify.com/album/47UWLzYUhatf1We5R8Dc3e",
  },
  {
    title: "Lotion Drill",
    artist: "TulaPRO",
    detail: "2026 · single · 2 min 50 sec",
    tag: "remRADAR signal",
    image: "/media/remradar/releases/lotion-drill.jpg",
    href: "https://open.spotify.com/album/6OGohOHeZ1fsRzdLANgtWk",
  },
  {
    title: "The Industry Messiah",
    artist: "ROYAL EMPIRE MANAGEMENT · CZAofREM · remRADAR",
    detail: "2026 · single · ℗ REM",
    tag: "REM catalog",
    image: "/media/remradar/releases/the-industry-messiah.jpg",
    href: "https://open.spotify.com/album/0teO0j4VXlsQExed0e0aHI",
  },
  {
    title: "Yarinya (Alternate Versions)",
    artist: "ROYAL EMPIRE MANAGEMENT · Uzzi king · Jayzkid",
    detail: "2024 · single · 1 song",
    tag: "REM catalog",
    image: "/media/remradar/releases/yarinya-alternate-versions.jpg",
    href: "https://open.spotify.com/album/3yOKFZXEQlStfyifCR6Aom",
  },
  {
    title: "Yours Truly, Lamar",
    artist: "ROYAL EMPIRE MANAGEMENT · spaceryde",
    detail: "2023 · single · 3 songs",
    tag: "REM catalog",
    image: "/media/remradar/releases/yours-truly-lamar.jpg",
    href: "https://open.spotify.com/album/4rkWARzXWyAztlmEEdKAeC",
  },
  {
    title: "Law the Cypher",
    artist: "ROYAL EMPIRE MANAGEMENT · Zumzy Brown",
    detail: "2023 · EP · 5 songs",
    tag: "REM catalog",
    image: "/media/remradar/releases/law-the-cypher.jpg",
    href: "https://open.spotify.com/album/6r1lYKC9OyTcbVt2HwmwpZ",
  },
  {
    title: "Ogini (Remixes)",
    artist: "ROYAL EMPIRE MANAGEMENT · spaceryde",
    detail: "2023 · EP · 4 songs",
    tag: "REM catalog",
    image: "/media/remradar/releases/ogini-remixes.jpg",
    href: "https://open.spotify.com/album/2JiA3MOi8jk4TovpiffthF",
  },
  {
    title: "PEACE BE UNTO REM!",
    artist: "ROYAL EMPIRE MANAGEMENT",
    detail: "2022 · EP · 3 songs",
    tag: "REM catalog",
    image: "/media/remradar/releases/peace-be-unto-rem.jpg",
    href: "https://open.spotify.com/album/2C7JPRwb2BDae3AKdlGmx2",
  },
  {
    title: "LAZARUS EFFECT: LONG LIVE ZUMZY",
    artist: "ROYAL EMPIRE MANAGEMENT · Zumzy Brown",
    detail: "2022 · single · 1 song",
    tag: "REM catalog",
    image: "/media/remradar/releases/lazarus-effect.jpg",
    href: "https://open.spotify.com/album/4a9yX4Lj0QvfpNqiUZ7gs6",
  },
];

const videos: Video[] = [
  {
    title: "REM Cypher 3: Caesar’s Anthem",
    detail: "DXNZEL · Adthekvng · Tobii WTW · Xane · Zumzy Brown",
    image: "/media/remradar/videos/caesars-anthem.jpg",
    href: "https://www.youtube.com/watch?v=dAUZSi7IzuI",
    duration: "05:26",
  },
  {
    title: "The 11th Bar: REM Cypher",
    detail: "GD · AD · DXNZEL · Saskay · Zumzy Brown",
    image: "/media/remradar/videos/the-11th-bar.jpg",
    href: "https://www.youtube.com/watch?v=f2FY3V3Whkw",
    duration: "05:25",
  },
  {
    title: "What Makes Zumzy Brown the BEST Rapper in 2025?",
    detail: "Royal Empire Management archive",
    image: "/media/remradar/videos/zumzy-brown.jpg",
    href: "https://www.youtube.com/watch?v=X1H5PeYCcDA",
    duration: "05:24",
  },
];

const signalLinks = [
  { href: "#catalog", label: "Catalog", number: "01" },
  { href: "#visuals", label: "Official videos", number: "02" },
  { href: "#rem", label: "The REM signal", number: "03" },
];

export function RemRadarPortfolio() {
  const visibleVideos = videos;

  return (
    <div className="remradar-page" data-testid="remradar-portfolio">
      <div className="remradar-atmosphere" aria-hidden="true" />

      <header className="remradar-nav">
        <a className="remradar-brand" href="#signal" aria-label="remRADAR home">
          <span className="remradar-brand-dot" aria-hidden="true" />
          <span>remRADAR</span>
        </a>
        <p className="remradar-nav-note">RADARCharts by REM / media signal</p>
        <a
          className="remradar-nav-link"
          href="https://radarcharts.net"
          target="_blank"
          rel="noreferrer"
        >
          radarcharts.net <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      </header>

      <main>
        <section className="remradar-hero remradar-container" id="signal">
          <div className="remradar-hero-copy">
            <p className="remradar-kicker">(00 / remRADAR)</p>
            <h1>
              <span className="remradar-wordmark">remRADAR</span>
            </h1>
            <p className="remradar-hero-intro">
              Official releases, official videos, and the living catalog behind RADARCharts by REM.
              One orbit for the records and people moving culture forward.
            </p>
            <div className="remradar-hero-actions">
              <a
                className="remradar-button remradar-button-primary"
                href={SPOTIFY_ARTIST}
                target="_blank"
                rel="noreferrer"
              >
                <Music2 size={16} aria-hidden="true" />
                Open Spotify
                <ArrowUpRight size={14} aria-hidden="true" />
              </a>
              <a className="remradar-button remradar-button-quiet" href="#catalog">
                Explore the signal <ArrowDown size={14} aria-hidden="true" />
              </a>
            </div>
            <div className="remradar-hero-meta">
              <span>Abuja / Nigeria</span>
              <span>Est. 2019</span>
              <span>Protect the music</span>
            </div>
          </div>

          <div className="remradar-hero-art" aria-label="Royal Empire Management gold lion emblem">
            <div className="remradar-emblem-stage">
              <span className="remradar-emblem-current remradar-emblem-current-under" aria-hidden="true" />
              <span className="remradar-emblem-current" aria-hidden="true" />
              <img
                src="/media/remradar/rem-gold-emblem.png"
                alt="Royal Empire Management gold lion emblem"
                width={1080}
                height={1080}
                decoding="async"
              />
            </div>
          </div>
        </section>

        <nav className="remradar-signal-nav remradar-container" aria-label="remRADAR sections">
          {signalLinks.map((item) => (
            <a href={item.href} key={item.href}>
              <span>{item.number}</span>
              <strong>{item.label}</strong>
              <ArrowUpRight size={15} aria-hidden="true" />
            </a>
          ))}
        </nav>

        <section className="remradar-section remradar-container" id="catalog">
          <div className="remradar-section-heading">
            <div>
              <p className="remradar-kicker">(01 / catalog)</p>
              <h2>Records in the signal.</h2>
            </div>
            <p>
              A focused shelf for the official music orbit: current releases, catalog markers, and
              the artists carried by the REM ecosystem. Every release below is surfaced on an
              official remRADAR or Royal Empire Management Spotify profile.
            </p>
          </div>

          <div className="remradar-release-grid">
            {releases.map((release, index) => (
              <a
                className={`remradar-release-card ${index === 0 ? "remradar-release-card-featured" : ""}`}
                href={release.href}
                target="_blank"
                rel="noreferrer"
                key={release.title}
              >
                <div className="remradar-card-image-wrap">
                  <img
                    src={release.image}
                    alt={`${release.title} cover`}
                    loading={index === 0 ? "eager" : "lazy"}
                  />
                  <span className="remradar-card-index">0{index + 1}</span>
                  <span className="remradar-card-play" aria-hidden="true">
                    <Play size={15} fill="currentColor" />
                  </span>
                </div>
                <div className="remradar-card-copy">
                  <div className="remradar-card-topline">
                    <span>{release.tag}</span>
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </div>
                  <h3>{release.title}</h3>
                  <p>{release.artist}</p>
                  <small>{release.detail}</small>
                </div>
              </a>
            ))}
          </div>
        </section>

        <section className="remradar-section remradar-container" id="visuals">
          <div className="remradar-section-heading remradar-section-heading-video">
            <div>
              <p className="remradar-kicker">(02 / official visuals)</p>
              <h2>Watch the orbit.</h2>
            </div>
          </div>
          <div className="remradar-video-layout">
            <div className="remradar-video-list">
              {visibleVideos.map((video, index) => (
                <a
                  className="remradar-video-card"
                  href={video.href}
                  target="_blank"
                  rel="noreferrer"
                  key={video.title}
                >
                  <div className="remradar-video-thumb">
                    <img src={video.image} alt="" loading="lazy" />
                    <span className="remradar-video-number">0{index + 1}</span>
                    <span className="remradar-video-play" aria-hidden="true">
                      <Play size={17} fill="currentColor" />
                    </span>
                    <span className="remradar-video-duration">{video.duration}</span>
                  </div>
                  <div className="remradar-video-copy">
                    <p>{video.detail}</p>
                    <h3>{video.title}</h3>
                    <span>
                      Play on YouTube <ArrowUpRight size={13} aria-hidden="true" />
                    </span>
                  </div>
                </a>
              ))}
            </div>
          </div>
        </section>

        <section className="remradar-rem-section" id="rem">
          <div className="remradar-container remradar-rem-inner">
            <div className="remradar-rem-copy">
              <p className="remradar-kicker">(03 / the origin)</p>
              <h2>Royal Empire Management is the parent signal.</h2>
              <p>
                Founded in 2019 by CZA of REM, Royal Empire Management is an Abuja-rooted music
                management and career-development ecosystem. remRADAR is its media pulse: a place to
                protect the music, protect the fans, and keep the catalogue in motion.
              </p>
              <div className="remradar-rem-actions">
                <a
                  className="remradar-button remradar-button-light"
                  href={REM_SPOTIFY_ARTIST}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Disc3 size={16} aria-hidden="true" />
                  REM on Spotify <ArrowUpRight size={14} aria-hidden="true" />
                </a>
                <a
                  className="remradar-button remradar-button-outline"
                  href={REM_YOUTUBE}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Video size={16} aria-hidden="true" />
                  Royal Empire Management on YouTube <ArrowUpRight size={14} aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="remradar-footer remradar-container">
        <div>
          <a className="remradar-brand" href="#signal">
            <span className="remradar-brand-dot" aria-hidden="true" />
            remRADAR
          </a>
          <p>Official media page / RADARCharts by REM.</p>
        </div>
        <div className="remradar-footer-links">
          <Link href="/radarmusic">Back to RADARMusic</Link>
          <a href="https://instagram.com/remradar" target="_blank" rel="noreferrer">
            Instagram
          </a>
          <a href="mailto:music@radarcharts.net">Contact</a>
        </div>
        <span className="remradar-footer-domain">radarcharts.net/remradar</span>
      </footer>
    </div>
  );
}
