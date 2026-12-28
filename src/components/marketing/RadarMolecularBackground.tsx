"use client";

import { useEffect, useRef } from "react";
import styles from "./RadarMolecularBackground.module.css";

/**
 * RADAR molecular network — the global site background.
 *
 * One fixed 2D canvas behind the whole marketing site. It carries the
 * RADARMatrix molecular visual language (drifting nodes joined by faint
 * bonds, with occasional signal pulses travelling along a bond) and is
 * deliberately independent from the Three.js NeuralBrain3D used on the
 * Podcast hero: this is the ambient field, that is the figure.
 *
 * Performance contract:
 *   - one canvas for the lifetime of the layout shell, so client-side route
 *     changes never recreate it;
 *   - node count scales with viewport area and is capped;
 *   - device pixel ratio capped at 2;
 *   - the animation loop stops when the tab is hidden;
 *   - prefers-reduced-motion draws a single static frame and never loops.
 */

type Node = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
};

type Pulse = {
  from: number;
  to: number;
  t: number;
  speed: number;
};

const NODE_COLOR = "217, 222, 232"; // matches NeuralBrain particleColor #D9DEE8
const ACCENT_COLOR = "216, 168, 176"; // matches NeuralBrain meshColor #D8A8B0
const LINK_DISTANCE = 168;
const MAX_NODES = 96;
const MIN_NODES = 26;

function nodeBudget(width: number, height: number) {
  const area = width * height;
  const scaled = Math.round(area / 22000);
  return Math.max(MIN_NODES, Math.min(MAX_NODES, scaled));
}

export function RadarMolecularBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    let dpr = 1;
    let nodes: Node[] = [];
    let pulses: Pulse[] = [];
    let rafId: number | null = null;
    let running = false;
    let lastFrame = 0;
    let pulseTimer = 0;

    const seed = (n: number) => {
      let x = n | 0;
      x = x ^ 61 ^ (x >>> 16);
      x = x + (x << 3);
      x = x ^ (x >>> 4);
      x = Math.imul(x, 668265261);
      x = x ^ (x >>> 15);
      return (x >>> 0) / 4294967295;
    };

    const buildNodes = () => {
      const count = nodeBudget(width, height);
      nodes = Array.from({ length: count }, (_, i) => ({
        x: seed(i * 17 + 3) * width,
        y: seed(i * 29 + 11) * height,
        vx: (seed(i * 41 + 5) - 0.5) * 0.16,
        vy: (seed(i * 53 + 7) - 0.5) * 0.16,
        r: 0.7 + seed(i * 61 + 13) * 1.5,
        phase: seed(i * 71 + 19) * Math.PI * 2,
      }));
      pulses = [];
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildNodes();
      if (reducedMotion.matches) draw(0, true);
    };

    const draw = (time: number, staticFrame = false) => {
      ctx.clearRect(0, 0, width, height);

      // Bonds first, so nodes sit on top of the network.
      for (let i = 0; i < nodes.length; i += 1) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j += 1) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist > LINK_DISTANCE) continue;
          const strength = 1 - dist / LINK_DISTANCE;
          const alpha = strength * strength * 0.16;
          ctx.strokeStyle = `rgba(${NODE_COLOR}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 0.6;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }

      // Signal pulses travelling along a bond.
      for (const pulse of pulses) {
        const a = nodes[pulse.from];
        const b = nodes[pulse.to];
        if (!a || !b) continue;
        const x = a.x + (b.x - a.x) * pulse.t;
        const y = a.y + (b.y - a.y) * pulse.t;
        const glow = Math.sin(Math.PI * pulse.t);
        ctx.fillStyle = `rgba(${ACCENT_COLOR}, ${(0.5 * glow).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Nodes.
      for (const node of nodes) {
        const twinkle = staticFrame ? 0.5 : 0.5 + 0.5 * Math.sin(time * 0.0006 + node.phase);
        const alpha = 0.22 + twinkle * 0.34;
        ctx.fillStyle = `rgba(${NODE_COLOR}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const step = (now: number) => {
      if (!running) return;
      const delta = Math.min(48, now - lastFrame || 16);
      lastFrame = now;

      for (const node of nodes) {
        node.x += node.vx * (delta / 16);
        node.y += node.vy * (delta / 16);
        if (node.x < -20) node.x = width + 20;
        if (node.x > width + 20) node.x = -20;
        if (node.y < -20) node.y = height + 20;
        if (node.y > height + 20) node.y = -20;
      }

      pulseTimer += delta;
      if (pulseTimer > 1400 && nodes.length > 2) {
        pulseTimer = 0;
        const from = Math.floor(Math.random() * nodes.length);
        let to = -1;
        let best = Infinity;
        for (let i = 0; i < nodes.length; i += 1) {
          if (i === from) continue;
          const d = Math.hypot(nodes[i].x - nodes[from].x, nodes[i].y - nodes[from].y);
          if (d < best && d < LINK_DISTANCE) {
            best = d;
            to = i;
          }
        }
        if (to >= 0) pulses.push({ from, to, t: 0, speed: 0.0009 + Math.random() * 0.0006 });
      }

      for (const pulse of pulses) pulse.t += pulse.speed * delta;
      pulses = pulses.filter((pulse) => pulse.t < 1);

      draw(now);
      rafId = requestAnimationFrame(step);
    };

    const start = () => {
      if (running || reducedMotion.matches) return;
      running = true;
      lastFrame = performance.now();
      rafId = requestAnimationFrame(step);
    };

    const stop = () => {
      running = false;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };

    const onMotionChange = () => {
      if (reducedMotion.matches) {
        stop();
        draw(0, true);
      } else {
        start();
      }
    };

    resize();
    if (reducedMotion.matches) draw(0, true);
    else start();

    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    reducedMotion.addEventListener("change", onMotionChange);

    return () => {
      stop();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
      reducedMotion.removeEventListener("change", onMotionChange);
    };
  }, []);

  return (
    <div className={styles.background} aria-hidden="true">
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  );
}
