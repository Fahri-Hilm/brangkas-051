"use client";

import React, { useEffect, useRef } from "react";

interface Ember {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  alpha: number;
  color: string;
}

export function EmberCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;

    const colors = [
      "227, 41, 53", // Signal Red
      "167, 25, 36", // Blood Red
      "242, 240, 236", // Subtle Bone Ash spark
    ];

    const embers: Ember[] = [];

    function resize() {
      if (!canvas) return;
      const parent = canvas.parentElement;
      width = parent?.clientWidth ?? window.innerWidth;
      height = parent?.clientHeight ?? 520;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = width < 640 ? 14 : 28;
      while (embers.length < targetCount) {
        embers.push(createEmber(true));
      }
      if (embers.length > targetCount) {
        embers.length = targetCount;
      }
    }

    function createEmber(randomY: boolean): Ember {
      const colorIdx = Math.random() < 0.85 ? (Math.random() < 0.6 ? 0 : 1) : 2;
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : height + 10,
        r: Math.random() * 1.8 + 0.7,
        vy: -(Math.random() * 0.45 + 0.18),
        vx: (Math.random() - 0.5) * 0.25,
        alpha: Math.random() * 0.45 + 0.15,
        color: colors[colorIdx],
      };
    }

    function tick() {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < embers.length; i++) {
        const e = embers[i];
        e.x += e.vx + Math.sin(e.y * 0.015) * 0.12;
        e.y += e.vy;

        if (e.y < -10) {
          embers[i] = createEmber(false);
          continue;
        }

        const fadeTop = Math.min(1, e.y / (height * 0.25));
        ctx.fillStyle = `rgba(${e.color}, ${(e.alpha * fadeTop).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(tick);
    }

    resize();
    rafId = requestAnimationFrame(tick);

    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full z-0"
    />
  );
}
