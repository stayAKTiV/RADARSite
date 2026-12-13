import Image from "next/image";
import galleryImages from "./gallery-manifest.json";
import styles from "./StayAktivArchive.module.css";

export function EventGallery() {
  return (
    <section className={styles.gallery} aria-labelledby="event-gallery-heading" role="region" data-testid="stayaktiv-event-gallery">
      <div className={styles.galleryHeader}>
        <p className={styles.eyebrow}>(03 / Event gallery)</p>
        <h2 id="event-gallery-heading">Past nights, still in motion<span>.</span></h2>
        <p>Scenes from the rooms, stages, and people that keep stayAKTiV moving.</p>
      </div>
      <div className={styles.galleryViewport} data-testid="stayaktiv-gallery-viewport">
        <ul className={styles.galleryRail}>
          {galleryImages.map((image, index) => (
            <li className={styles.galleryItem} key={image.src} data-testid="stayaktiv-gallery-item">
              <figure className={styles.galleryFrame}>
                <Image
                  src={image.src}
                  alt={image.alt}
                  width={image.width}
                  height={image.height}
                  sizes="(min-width: 1200px) 24rem, (min-width: 700px) 34vw, 78vw"
                  loading={index === 0 ? "eager" : "lazy"}
                  className={styles.galleryImage}
                />
                <figcaption aria-hidden="true">{String(index + 1).padStart(2, "0")}</figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
