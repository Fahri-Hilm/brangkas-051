"use client";

import { useEffect, useRef } from "react";

import { REDUCE_EFFECTS_KEY } from "./EffectsToggle";
import { PORTFOLIO_AUDIO_AUTOPLAY_KEY } from "@/lib/portfolio-audio";

/**
 * Invisible portfolio theme song. No visible controls by design: the track
 * autoplays when entering the portfolio (the portal PORTOFOLIO click is
 * the gesture), loops, and stops when leaving for Member (unmount).
 *
 * Browser policy: if audible autoplay is blocked, retry once on the first
 * interaction anywhere on the portfolio page — still without showing any
 * play/pause button. Kurangi Efek disables autoplay entirely. If the
 * OWNER has not uploaded audio yet, this renders nothing and stays silent.
 */
export function PortfolioAudioPlayer() {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const reduceEffects =
      window.localStorage.getItem(REDUCE_EFFECTS_KEY) === "1" ||
      document.documentElement.classList.contains("reduce-effects");
    // Consume the portal-click flag either way.
    window.sessionStorage.removeItem(PORTFOLIO_AUDIO_AUTOPLAY_KEY);
    if (reduceEffects) return;

    let disposed = false;
    const tryPlay = () => {
      if (!disposed && audio.paused) {
        void audio.play().catch(() => undefined);
      }
    };

    // Attempt immediately (portal click gesture), then on first interaction
    // if the browser blocked audible autoplay.
    tryPlay();
    const events = ["pointerdown", "keydown", "touchstart"] as const;
    const onFirstInteraction = () => {
      tryPlay();
      for (const event of events) {
        window.removeEventListener(event, onFirstInteraction);
      }
    };
    for (const event of events) {
      window.addEventListener(event, onFirstInteraction, { passive: true });
    }

    return () => {
      disposed = true;
      for (const event of events) {
        window.removeEventListener(event, onFirstInteraction);
      }
      audio.pause();
    };
  }, []);

  return (
    <audio
      ref={audioRef}
      src="/api/portfolio-audio"
      preload="auto"
      loop
      aria-hidden="true"
      className="hidden"
    />
  );
}
