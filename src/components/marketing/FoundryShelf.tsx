"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { foundryProducts } from "@/lib/foundry-catalog";
import styles from "./FoundryShelf.module.css";

export function FoundryShelf() {
  const [selectedSlug, setSelectedSlug] = useState("");
  const selected = foundryProducts.find((product) => product.slug === selectedSlug);

  return (
    <section className={styles.shelfSection} aria-label="REM Foundry application shelf">
      <div className={styles.shelfMeta}>
        <span>THE APPLICATION SHELF</span>
        <span>{String(foundryProducts.length).padStart(2, "0")} BUILDS / ONE ECOSYSTEM</span>
      </div>

      <div className={styles.shelf} role="group" aria-label="Choose an application">
        <div className={styles.books}>
          {foundryProducts.map((product, index) => {
            const isSelected = product.slug === selectedSlug;
            return (
              <button
                key={product.slug}
                type="button"
                className={`${styles.bookButton} ${isSelected ? styles.bookSelected : ""}`}
                aria-pressed={isSelected}
                aria-label={`${product.name}: ${isSelected ? "selected" : "show product"}`}
                onClick={() => setSelectedSlug(product.slug)}
              >
                <span className={styles.bookStage}>
                  <span className={styles.book3d}>
                    <span className={styles.bookFront}>
                      <span className={styles.bookIndex}>REM / {String(index + 1).padStart(2, "0")}</span>
                      <span className={styles.bookMonogram}>{product.name === "RADARMatrix" ? "M" : product.name === "RADARSite" ? "R" : product.name === "RADARMe" ? "Me" : product.name === "Cineman" ? "C" : "d"}</span>
                      <span className={styles.bookTitle}>{product.name}</span>
                      <span className={styles.bookCategory}>{product.category}</span>
                      <span className={styles.bookStatus}>{product.status}</span>
                    </span>
                    <span className={styles.bookBack}>
                      <span className={styles.bookIndex}>REM / PRODUCT FILE</span>
                      <span className={styles.bookBackTitle}>{product.name}</span>
                      <span className={styles.bookBackCopy}>{product.tagline}</span>
                      <span className={styles.bookOpen}>OPEN FILE <ChevronRight size={13} /></span>
                    </span>
                    <span className={styles.bookSpine} aria-hidden="true" />
                    <span className={styles.bookPages} aria-hidden="true" />
                  </span>
                </span>
                <span className={styles.bookCaption}>
                  <span>{product.name}</span>
                  <span>{isSelected ? "SELECTED" : "SELECT"}</span>
                </span>
              </button>
            );
          })}
        </div>
        <div className={styles.shelfLip} aria-hidden="true">
          <span>BUILT HERE.</span>
          <span>RELEASED HERE.</span>
        </div>
      </div>

      {!selected ? (
        <p className={styles.selectPrompt}>SELECT A FOLDER-BOOK TO OPEN ITS PRODUCT FILE.</p>
      ) : null}

      {selected ? (
        <div className={styles.selectedPanel} aria-live="polite" aria-atomic="true">
          <div className={styles.selectedCopy}>
            <p className={styles.eyebrow}>SELECTED BUILD / {selected.status}</p>
            <h2>{selected.name}<span>.</span></h2>
            <p>{selected.description}</p>
          </div>
          <Link className={styles.openProduct} href={`/foundry/${selected.slug}`}>
            OPEN PRODUCT FILE <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </div>
      ) : null}
    </section>
  );
}
