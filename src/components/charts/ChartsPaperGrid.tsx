"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import CrumpledPaperReveal from "./framer/CrumpledPaperReveal";
import type { PaperChart } from "@/lib/charts/paper-charts";
import styles from "./ChartsPaperGrid.module.css";

type ChartsPaperGridProps = {
  charts: ReadonlyArray<PaperChart>;
};

function isFocusableElement(element: Element): element is HTMLElement {
  return (
    element instanceof HTMLElement &&
    !element.hasAttribute("disabled") &&
    element.getAttribute("aria-hidden") !== "true"
  );
}

export function ChartsPaperGrid({ charts }: ChartsPaperGridProps) {
  const [mounted, setMounted] = useState(false);
  const [unfoldedSlug, setUnfoldedSlug] = useState<string | null>(null);
  const [activeChart, setActiveChart] = useState<PaperChart | null>(null);
  const [isZoomed, setIsZoomed] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    if (!activeChart) return;

    previousFocusRef.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusId = requestAnimationFrame(() => closeButtonRef.current?.focus());
    return () => {
      cancelAnimationFrame(focusId);
      document.body.style.overflow = previousOverflow;
      previousFocusRef.current?.focus();
    };
  }, [activeChart]);

  const closeModal = () => {
    setActiveChart(null);
    setIsZoomed(false);
  };

  const openModal = (chart: PaperChart) => {
    setActiveChart(chart);
    setIsZoomed(false);
  };

  const handleModalKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeModal();
      return;
    }

    if (event.key !== "Tab") return;

    const focusable = Array.from(
      modalRef.current?.querySelectorAll(
        "button:not([disabled]), a[href], [tabindex]:not([tabindex=\"-1\"])",
      ) ?? [],
    ).filter(isFocusableElement);
    if (focusable.length === 0) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div className={styles.page}>
      <header className={styles.masthead}>
        <p className={styles.kicker}>RADARCharts</p>
        <h1 className={styles.title}>
          The charts, <em>unfolded</em>.
        </h1>
        <p className={styles.lede}>
          Every official RADAR chart, printed on its own sheet. Pick one up to
          read the full chart — the records, the story, and the sound.
        </p>
      </header>

      <div className={styles.grid} ref={gridRef}>
        {charts.map((chart, index) => (
          <article key={chart.slug} className={styles.paperCell}>
            <div
              className={styles.paperStage}
              onClickCapture={(event) => {
                if (unfoldedSlug !== chart.slug) return;
                const target = event.target as HTMLElement;
                if (!target.closest(".crumple-reveal-sheet")) return;
                event.preventDefault();
                event.stopPropagation();
                openModal(chart);
              }}
            >
              {mounted ? (
                <CrumpledPaperReveal
                  image={{ src: chart.image, alt: chart.imageAlt }}
                  alt={chart.imageAlt}
                  link={`/charts/${chart.slug}`}
                  trigger="hover"
                  fold="thirds"
                  shape={chart.shape}
                  ratio="4:5"
                  paper="#f4f0e7"
                  creases={62}
                  finish="satin"
                  light={60}
                  ballSize={140}
                  onUnfold={() => setUnfoldedSlug(chart.slug)}
                  onCrumple={() =>
                    setUnfoldedSlug((current) =>
                      current === chart.slug ? null : current,
                    )
                  }
                  style={{ width: "100%", height: "100%" }}
                />
              ) : (
                <div className={styles.paperSkeleton} aria-hidden="true" />
              )}
            </div>

            <div className={styles.paperMeta}>
              <span className={styles.paperIndex}>
                {String(index + 1).padStart(2, "0")}
              </span>
              <h2 className={styles.paperTitle}>
                <Link href={`/charts/${chart.slug}`}>{chart.title}</Link>
              </h2>
              <p className={styles.paperOwner}>{chart.ownerName}</p>
              <p className={styles.paperDescription}>{chart.description}</p>
              <Link
                href={`/charts/${chart.slug}`}
                className={styles.paperCta}
                aria-label={`Open the ${chart.title} chart`}
              >
                Open chart <span aria-hidden="true">→</span>
              </Link>
            </div>
          </article>
        ))}
      </div>

      <footer className={styles.footnote}>
        <p>
          Charts are counted from the official RADAR Spotify playlists. Order
          always follows Spotify.
        </p>
      </footer>

      {activeChart ? (
        <div
          className={styles.modalBackdrop}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <section
            ref={modalRef}
            className={`${styles.zoomModal} ${isZoomed ? styles.zoomModalZoomed : ""}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`chart-modal-title-${activeChart.slug}`}
            onKeyDown={handleModalKeyDown}
          >
            <div className={styles.modalHeader}>
              <div>
                <p className={styles.modalKicker}>Chart artwork</p>
                <h2
                  id={`chart-modal-title-${activeChart.slug}`}
                  className={styles.modalTitle}
                >
                  {activeChart.title}
                </h2>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                className={styles.modalClose}
                onClick={closeModal}
                aria-label="Close chart artwork preview"
              >
                <span aria-hidden="true">×</span>
              </button>
            </div>

            <div className={styles.modalArtworkFrame}>
              {/* eslint-disable-next-line @next/next/no-img-element -- The modal
                  preview must render the exact chart artwork bytes at a
                  stylesheet-driven size; draggable previews are not optimized. */}
              <img
                className={styles.modalArtwork}
                src={activeChart.image}
                alt={activeChart.imageAlt}
                draggable={false}
              />
            </div>

            <div className={styles.modalFooter}>
              <p>Click zoom to inspect the artwork at a larger scale.</p>
              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.modalZoomButton}
                  onClick={() => setIsZoomed((current) => !current)}
                  aria-pressed={isZoomed}
                >
                  {isZoomed ? "Reset zoom" : "Zoom image"}
                </button>
                <Link
                  href={`/charts/${activeChart.slug}`}
                  className={styles.modalChartLink}
                  onClick={closeModal}
                >
                  Open full chart <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
