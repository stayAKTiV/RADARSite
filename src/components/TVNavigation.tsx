"use client";

import { useEffect } from "react";

type TvDirection = "left" | "right" | "up" | "down";

declare global {
  interface Window {
    __radarDpad?: (direction: TvDirection) => boolean;
  }
}

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex=\"-1\"])",
].join(",");

const DIRECTION_KEYS = new Map<string, TvDirection>([
  ["ArrowLeft", "left"],
  ["ArrowRight", "right"],
  ["ArrowUp", "up"],
  ["ArrowDown", "down"],
]);

function visibleFocusableElements() {
  return Array.from(document.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((element) => {
    if (element.closest("[inert], [aria-hidden=\"true\"]")) return false;
    if (element.classList.contains("sr-only")) return false;
    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    return (
      rect.width > 0 &&
      rect.height > 0 &&
      style.display !== "none" &&
      style.visibility !== "hidden" &&
      style.pointerEvents !== "none"
    );
  });
}

function focusElement(element: HTMLElement) {
  document.querySelectorAll<HTMLElement>("[data-tv-focused='true']").forEach((node) => {
    node.removeAttribute("data-tv-focused");
  });
  element.setAttribute("data-tv-focused", "true");
  element.focus({ preventScroll: true });
  element.scrollIntoView({ block: "nearest", inline: "nearest" });
}

function moveFocus(direction: TvDirection) {
  const elements = visibleFocusableElements();
  if (!elements.length) return false;

  const current = document.activeElement as HTMLElement | null;
  if (!current || !elements.includes(current)) {
    if (elements[0]) focusElement(elements[0]);
    return true;
  }

  const currentRect = current.getBoundingClientRect();
  const currentX = currentRect.left + currentRect.width / 2;
  const currentY = currentRect.top + currentRect.height / 2;
  let best: HTMLElement | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const element of elements) {
    if (element === current) continue;
    const rect = element.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const dx = x - currentX;
    const dy = y - currentY;
    const inDirection =
      (direction === "left" && dx < 0) ||
      (direction === "right" && dx > 0) ||
      (direction === "up" && dy < 0) ||
      (direction === "down" && dy > 0);
    if (!inDirection) continue;

    const primary = direction === "left" || direction === "right" ? Math.abs(dx) : Math.abs(dy);
    const secondary = direction === "left" || direction === "right" ? Math.abs(dy) : Math.abs(dx);
    const score = primary + secondary * 2;
    if (score < bestScore) {
      best = element;
      bestScore = score;
    }
  }

  if (!best) return false;
  focusElement(best);
  return true;
}

export function TVNavigation() {
  useEffect(() => {
    const isTvRuntime = /RADAR-TV/i.test(navigator.userAgent);
    if (!isTvRuntime) return;

    document.documentElement.dataset.tvMode = "true";
    window.__radarDpad = (direction) => moveFocus(direction);

    const handleKeyDown = (event: KeyboardEvent) => {
      const direction = DIRECTION_KEYS.get(event.key);
      if (direction) {
        if (moveFocus(direction)) event.preventDefault();
        return;
      }

      if (event.key !== "Enter" && event.key !== " ") return;
      const target = document.activeElement as HTMLElement | null;
      if (!target || target === document.body || target === document.documentElement) return;
      if (target.matches("a[href], button, input, select, textarea, [role=\"button\"]")) {
        target.click();
        event.preventDefault();
      }
    };

    const initial = visibleFocusableElements()[0];
    if (initial) focusElement(initial);
    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("keydown", handleKeyDown, true);
      delete window.__radarDpad;
      delete document.documentElement.dataset.tvMode;
      document.querySelectorAll<HTMLElement>("[data-tv-focused='true']").forEach((node) => {
        node.removeAttribute("data-tv-focused");
      });
    };
  }, []);

  return null;
}
