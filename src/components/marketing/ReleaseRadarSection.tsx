import styles from "./ReleaseRadarSection.module.css";

const PLAYLIST_ID = "0fwGx2HRPQNN1klreGX0d9";
const PLAYLIST_URL = `https://open.spotify.com/playlist/${PLAYLIST_ID}`;
const SPOTIFY_PROFILE_URL = "https://open.spotify.com/user/fjh0nofc014ci0frc7nxzts9f";
const EMBED_URL = `https://open.spotify.com/embed/playlist/${PLAYLIST_ID}?utm_source=generator&theme=0`;

export function ReleaseRadarSection() {
  return (
    <section className={styles.section} aria-labelledby="release-radar-title" data-testid="release-radar-section">
      <div className={styles.header}>
        <p className={styles.eyebrow}>(06) THE SOUND / RADARCHARTS PLAYLIST</p>
        <a className={styles.profileLink} href={SPOTIFY_PROFILE_URL} target="_blank" rel="noopener noreferrer">
          FOLLOW remRADAR ON SPOTIFY <span aria-hidden="true">↗</span>
        </a>
      </div>

      <div className={styles.intro}>
        <div className={styles.headingGroup}>
          <p className={styles.kicker}>ON ROTATION. ON THE RADAR.</p>
          <h2 id="release-radar-title">RELEASE<br /><span>RADAR.</span></h2>
        </div>
        <p className={styles.description}>
          New music. Emerging voices. Records moving the culture forward.
          Press play and discover what is coming through the RADAR.
        </p>
      </div>

      <div className={styles.playerFrame}>
        <iframe
          title="RADARCharts Release Radar Spotify playlist"
          src={EMBED_URL}
          width="100%"
          height="352"
          loading="lazy"
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>

      <div className={styles.footer}>
        <span className={styles.curator}>CURATED BY RADARCHARTS BY REM</span>
        <a className={styles.openLink} href={PLAYLIST_URL} target="_blank" rel="noopener noreferrer">
          OPEN PLAYLIST IN SPOTIFY <span aria-hidden="true">↗</span>
        </a>
      </div>
    </section>
  );
}
