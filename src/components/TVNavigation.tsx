"use client";

import { useEffect } from "react";
import { createTvNav } from "../../tv-nav/src/tv-nav";

type TvDirection = "left" | "right" | "up" | "down";

/**
 * RADARSite — the browser-facing D-pad adapter.
 *
 * This file is the ONLY place that installs `window.__radarDpad`, and it is the
 * ONLY runtime that attaches a keydown listener for a TV remote. The spatial
 * navigation algorithm itself lives in `tv-nav/src/tv-nav.ts` (single authority):
 * weighted-projection scoring, row/column memory, rail containment, modal focus
 * traps and key-repeat throttling all come from there. This component adds:
 *
 *   1. the TV-runtime gate (the shell appends "RADAR-TV" to the user-agent);
 *   2. the `window.__radarDpad(direction)` bridge that MainActivity.kt calls
 *      through `evaluateJavascript` for native DPAD key events;
 *   3. the Enter/OK activation path for focused elements;
 *   4. the `html[data-tv-mode="true"]` attribute the TV CSS hangs off.
 *
 * Contract for `window.__radarDpad`:
 *   window.__radarDpad(direction: "up"|"down"|"left"|"right") => boolean
 *     true  — focus moved
 *     false — focus could not move (edge of the layout, or no focusable)
 */
declare global {
  interface Window {
    /** D-pad bridge: called by MainActivity for native DPAD_* key events. */
    __radarDpad?: (direction: TvDirection) => boolean;
    /** OK bridge: activates the currently focused element (native DPAD_CENTER/ENTER). */
    __radarActivate?: () => boolean;
  }
}

const TV_USER_AGENT = /RADAR-TV/i;

/** Elements a native OK/Enter press is allowed to activate. */
const ACTIVATABLE = "a[href], button, input, select, textarea, [role=\"button\"], [role=\"link\"]";

function activateFocused(): boolean {
  const target = document.activeElement as HTMLElement | null;
  if (!target || target === document.body || target === document.documentElement) return false;
  if (!target.matches(ACTIVATABLE)) return false;
  target.click();
  return true;
}

export function TVNavigation() {
  useEffect(() => {
    if (!TV_USER_AGENT.test(navigator.userAgent)) return;

    document.documentElement.dataset.tvMode = "true";

    const nav = createTvNav();
    // The engine's own keydown listener owns Arrow/DPAD events; this component
    // deliberately adds no second directional listener, so one press can never
    // move focus twice.
    window.__radarDpad = (direction) => nav.move(direction);
    window.__radarActivate = () => activateFocused();

    const handleActivate = (event: KeyboardEvent) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      if (activateFocused()) event.preventDefault();
    };
    document.addEventListener("keydown", handleActivate, true);

    nav.start();

    return () => {
      document.removeEventListener("keydown", handleActivate, true);
      nav.stop();
      delete window.__radarDpad;
      delete window.__radarActivate;
      delete document.documentElement.dataset.tvMode;
      document.querySelectorAll<HTMLElement>("[data-tv-focused='true']").forEach((node) => {
        node.removeAttribute("data-tv-focused");
      });
    };
  }, []);

  return null;
}
