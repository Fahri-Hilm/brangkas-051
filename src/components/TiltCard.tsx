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
 *
 * Pointer position is also published as CSS custom properties on the
 * inner element (`--tilt-px`/`--tilt-py` percentages, `--tilt-angle`,
 * `--tilt-active` 0/1) so children such as the Street ID holographic
 * foil can follow the tilt without React state. The variables are only
 * ever set while tilt is enabled, so reduced-motion / reduce-effects /
 * touch users simply never see the foil move.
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
    el.style.setProperty("--tilt-active", "0");
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
    const el = innerRef.current;
    if (!el) return;
    if (!tiltEnabled()) {
      // Effects were reduced mid-hover: settle back to flat/no foil.
      reset();
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    const rotateY = (px * 2 * maxTiltDeg).toFixed(2);
    const rotateX = (-py * 2 * maxTiltDeg).toFixed(2);
    el.style.transition = "transform 100ms ease-out";
    el.style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
    el.style.setProperty("--tilt-px", `${((px + 0.5) * 100).toFixed(1)}%`);
    el.style.setProperty("--tilt-py", `${((py + 0.5) * 100).toFixed(1)}%`);
    el.style.setProperty("--tilt-angle", `${(115 + px * 70).toFixed(1)}deg`);
    el.style.setProperty("--tilt-active", "1");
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
