"use client";

import React, { useEffect, useRef, useState } from "react";
import { HERO_POSTER_SRC, HERO_VIDEO_SRC } from "@/lib/portfolio-defaults";

/**
 * Graded Jefferson family loop behind the portfolio hero.
 * Blood-red cinematic grade is baked into the file; the overlay keeps the
 * family posted up visible while hero text stays readable. EmberCanvas
 * already floats above the page, so the gang vibe stays alive.
 * Save-Data visitors get the poster only; hidden tabs pause the loop.
 */
export function PortfolioHeroVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [saveData] = useState(
    () =>
      typeof navigator !== "undefined" &&
      Boolean(
        (navigator as Navigator & { connection?: { saveData?: boolean } })
          .connection?.saveData
      )
  );

  useEffect(() => {
    const onVisibility = () => {
      const video = videoRef.current;
      if (!video) return;
      if (document.hidden) video.pause();
      else void video.play().catch(() => undefined);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden">
      {saveData ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={HERO_POSTER_SRC}
          alt=""
          className="h-full w-full scale-105 object-cover"
        />
      ) : (
        <video
          ref={videoRef}
          className="h-full w-full scale-105 object-cover"
          src={HERO_VIDEO_SRC}
          poster={HERO_POSTER_SRC}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
        />
      )}
      {/* Near-black + blood-red cinematic overlay: family stays visible,
          logo/title/stats stay readable. */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#0D0D0D]/80 via-[#0D0D0D]/45 to-[#0D0D0D]/92" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_35%,rgba(13,13,13,0.75)_100%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(167,25,36,0.28),transparent_55%)]" />
      <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#E32935]/70 to-transparent" />
    </div>
  );
}
