"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

import { REDUCE_EFFECTS_KEY } from "./EffectsToggle";
import { isPortfolioPagePath } from "@/lib/member-gate";
import { PORTFOLIO_AUDIO_AUTOPLAY_KEY } from "@/lib/portfolio-audio";

/**
 * Invisible portfolio theme song, mounted ONCE in the root layout so the
 * same <audio> element survives every client-side navigation. Switching
 * portfolio tabs (Portofolio / Hall of Fame / Showcase / Gabung / ACT)
 * never unmounts, pauses, or restarts the track — currentTime simply
 * keeps advancing. No visible controls by design.
 *
 * Playback starts on first entering the portfolio area (the portal
 * PORTOFOLIO click is the gesture) and loops. It pauses only when
 * leaving the portfolio area (Member/brangkas, login, dashboard,
 * portal, lock) and resumes from the same position on return.
 *
 * Browser policy: if audible autoplay is blocked, retry on the first
 * interaction anywhere in the portfolio — still without showing any
 * play/pause button. Kurangi Efek disables autoplay entirely. If the
 * OWNER has not uploaded audio yet, this stays silent.
 */
export function PortfolioAudioPlayer() {
  const pathname = usePathname();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const srcLoadedRef = useRef(false);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!isPortfolioPagePath(pathname)) {
      // Leaving the portfolio area stops the song (position is kept, so
      // returning resumes instead of restarting from zero).
      audio.pause();
      return;
    }

    const reduceEffects =
      window.localStorage.getItem(REDUCE_EFFECTS_KEY) === "1" ||
      document.documentElement.classList.contains("reduce-effects");
    // Consume the portal-click flag either way.
    window.sessionStorage.removeItem(PORTFOLIO_AUDIO_AUTOPLAY_KEY);
    if (reduceEffects) {
      audio.pause();
      return;
    }

    // Load the source exactly once; never reassign it on navigation,
    // which is what previously restarted the track on every tab switch.
    if (!srcLoadedRef.current) {
      audio.src = "/api/portfolio-audio";
      srcLoadedRef.current = true;
    }

    let disposed = false;
    const tryPlay = () => {
      if (!disposed && audio.paused) {
        void audio.play().catch(() => undefined);
      }
    };

    tryPlay();
    const events = ["pointerdown", "keydown", "touchstart"] as const;
    const onFirstInteraction = () => {
      tryPlay();
      if (!audio.paused) {
        for (const event of events) {
          window.removeEventListener(event, onFirstInteraction);
        }
      }
    };
    for (const event of events) {
      window.addEventListener(event, onFirstInteraction, { passive: true });
    }

    return () => {
      // Navigation cleanup must NOT pause: the element lives in the root
      // layout and keeps playing across portfolio tabs.
      disposed = true;
      for (const event of events) {
        window.removeEventListener(event, onFirstInteraction);
      }
    };
  }, [pathname]);

  return (
    <audio
      ref={audioRef}
      preload="auto"
      loop
      aria-hidden="true"
      className="hidden"
    />
  );
}
