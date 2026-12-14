"use client";

import React, { useEffect, useRef } from "react";
import { REDUCE_EFFECTS_CLASS, REDUCE_EFFECTS_KEY } from "./EffectsToggle";

interface Spark {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
}

const MAX_SPARKS = 36;
const SPAWN_INTERVAL_MS = 48;
const COLORS = ["227, 41, 53", "167, 25, 36", "255, 107, 115"];

function effectsReduced(): boolean {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return true;
  }
  if (document.documentElement.classList.contains(REDUCE_EFFECTS_CLASS)) {
    return true;
  }
  try {
    return window.localStorage.getItem(REDUCE_EFFECTS_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Cursor-reactive ember trail for the public portal. Fixed,
 * pointer-events-none, capped particle count, pauses on hidden tab,
 * and fully off under reduced-motion / Kurangi Efek (including when
 * the toggle flips on mid-session). Touch devices simply never
 * spawn sparks because there is no pointermove hover stream.
 */
export function CursorEmberCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let running = false;
    let width = 0;
    let height = 0;
    let lastSpawn = 0;
    const sparks: Spark[] = [];

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas!.width = Math.floor(width * dpr);
      canvas!.height = Math.floor(height * dpr);
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function tick() {
      if (!running || !ctx) return;
      ctx.clearRect(0, 0, width, height);
      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const spark = sparks[i];
        spark.life += 1;
        spark.x += spark.vx;
        spark.y += spark.vy;
        spark.vy -= 0.012; // embers drift up as they cool
        if (spark.life >= spark.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        const fade = 1 - spark.life / spark.maxLife;
        ctx.fillStyle = `rgba(${spark.color}, ${(0.55 * fade).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(spark.x, spark.y, spark.r * fade + 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      if (sparks.length === 0) {
        running = false;
        ctx.clearRect(0, 0, width, height);
        return;
      }
      rafId = requestAnimationFrame(tick);
    }

    function ensureRunning() {
      if (!running && !document.hidden && !effectsReduced()) {
        running = true;
        rafId = requestAnimationFrame(tick);
      }
    }

    function onPointerMove(event: PointerEvent) {
      if (event.pointerType === "touch" || effectsReduced()) return;
      const now = performance.now();
      if (now - lastSpawn < SPAWN_INTERVAL_MS) return;
      lastSpawn = now;
      if (sparks.length >= MAX_SPARKS) sparks.shift();
      sparks.push({
        x: event.clientX + (Math.random() - 0.5) * 10,
        y: event.clientY + (Math.random() - 0.5) * 10,
        r: Math.random() * 1.7 + 0.7,
        vx: (Math.random() - 0.5) * 0.5,
        vy: -(Math.random() * 0.55 + 0.2),
        life: 0,
        maxLife: 42 + Math.floor(Math.random() * 30),
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
      });
      ensureRunning();
    }

    function onVisibility() {
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(rafId);
        sparks.length = 0;
        ctx?.clearRect(0, 0, width, height);
      }
    }

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove, {
      passive: true,
    });
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      running = false;
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 h-full w-full"
    />
  );
}
