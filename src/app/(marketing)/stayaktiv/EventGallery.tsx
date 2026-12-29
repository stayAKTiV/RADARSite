import styles from "./StayAktivArchive.module.css";

const videos = [
  { id: "k0tUU6fxsGU", title: "stayAKTiV video 01", source: "YouTube Shorts" },
  { id: "anBqvZrsLdg", title: "stayAKTiV video 02", source: "YouTube" },
  { id: "Vh-3N1xa65U", title: "stayAKTiV video 03", source: "YouTube" },
];

export function EventVideoCarousel() {
  return (
    <section className={styles.gallery} aria-labelledby="event-video-heading" role="region" data-testid="stayaktiv-video-carousel">
      <div className={styles.galleryHeader}>
        <p className={styles.eyebrow}>(03 / Video carousel)</p>
        <h2 id="event-video-heading">stayAKTiV in motion<span>.</span></h2>
        <p>Watch the moments, performances, and culture from the stayAKTiV community.</p>
      </div>
      <div className={styles.galleryViewport} data-testid="stayaktiv-video-viewport" aria-label="Swipe horizontally to browse stayAKTiV videos">
        <ul className={styles.videoRail}>
          {videos.map((video, index) => (
            <li className={styles.videoItem} key={video.id} data-testid="stayaktiv-video-item">
              <figure className={styles.videoFrame}>
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${video.id}?rel=0&modestbranding=1`}
                  title={video.title}
                  loading="lazy"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
                <figcaption>{String(index + 1).padStart(2, "0")} / {video.source}</figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
