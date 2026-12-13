"use client";

import React, { useRef } from "react";

/**
 * Pointer-driven 3D tilt wrapper (Street ID hover effect).
 *
 * Disabled entirely when any of these hold, checked at event time:
 * - touch / coarse pointer (no hover capability)
 * - `prefers-reduced-motion: reduce`
 * - the manual "Kurangi Efek" toggle (`html.reduce-effects`)
 *
 * The inner element carries the `.tilt-card` class so globals.css can
 * also force `transform: none` under reduced-motion / reduce-effects.
 * Transform is mutated directly on the DOM node — no re-renders.
 */
export function TiltCard({
  children,
  className = "",
  maxTiltDeg = 6,
}: {
  children: React.ReactNode;
  className?: string;
  maxTiltDeg?: number;
}) {
  const innerRef = useRef<HTMLDivElement>(null);

  function tiltEnabled(): boolean {
    if (typeof window === "undefined") return false;
    if (document.documentElement.classList.contains("reduce-effects")) {
      return false;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return false;
    }
    return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  }

  function reset() {
    const el = innerRef.current;
    if (!el) return;
    el.style.transition = "transform 300ms ease-out";
    el.style.transform = "";
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
    const el = innerRef.current;
    if (!el || !tiltEnabled()) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    const rotateY = (px * 2 * maxTiltDeg).toFixed(2);
    const rotateX = (-py * 2 * maxTiltDeg).toFixed(2);
    el.style.transition = "transform 100ms ease-out";
    el.style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
  }

  return (
    <div
      className={className}
      style={{ perspective: "1000px" }}
      onPointerMove={handlePointerMove}
      onPointerLeave={reset}
    >
      <div ref={innerRef} className="tilt-card">
        {children}
      </div>
    </div>
  );
}
