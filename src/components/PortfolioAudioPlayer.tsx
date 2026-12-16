"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

import { isPortfolioAudioPath } from "@/lib/member-gate";
import { PORTFOLIO_AUDIO_AUTOPLAY_KEY } from "@/lib/portfolio-audio";

/**
 * Invisible portfolio theme song, mounted ONCE in the root layout so the
 * same <audio> element survives every client-side navigation. Switching
 * portfolio tabs (Portofolio / Hall of Fame / Showcase / Gabung)
 * never unmounts, pauses, or restarts the track — currentTime simply
 * keeps advancing. No visible controls by design.
 *
 * The ACT tab is the exception: entering it pauses the song at once,
 * leaving it for another portfolio tab resumes from the same spot.
 * Playback starts on first entering the portfolio area (the portal
 * PORTOFOLIO click is the gesture) and loops. It pauses only when
 * leaving the portfolio area (Member/brangkas, login, dashboard,
 * portal, lock); Showcase is member-gated but portfolio-
 * adjacent, so the song keeps playing there and on Hall of Fame and resumes from the same position on return.
 *
 * Browser policy: if audible autoplay is blocked, retry on the first
 * interaction anywhere in the portfolio — still without showing any
 * play/pause button. If the OWNER has not uploaded audio yet, this
 * stays silent.
 */
export function PortfolioAudioPlayer() {
  const pathname = usePathname();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const srcLoadedRef = useRef(false);
  const actPausedRef = useRef(false);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!isPortfolioAudioPath(pathname)) {
      // Leaving the portfolio area — or entering the ACT tab, which is
      // silent by owner decision — stops the song (position is kept, so
      // returning to another portfolio tab resumes instead of
      // restarting from zero).
      audio.pause();
      return;
    }

    // Back on a sounding tab: clear any ACT-video pause flag so the
    // song resumes even if the gallery's resume event fired before
    // this effect re-registered its listeners.
    actPausedRef.current = false;

    // Consume the portal-click flag.
    window.sessionStorage.removeItem(PORTFOLIO_AUDIO_AUTOPLAY_KEY);

    // Load the source exactly once; never reassign it on navigation,
    // which is what previously restarted the track on every tab switch.
    if (!srcLoadedRef.current) {
      audio.src = "/api/portfolio-audio";
      srcLoadedRef.current = true;
    }

    let disposed = false;
    const onThemePause = () => { actPausedRef.current = true; audio.pause(); };
    const onThemeResume = () => { actPausedRef.current = false; tryPlay(); };
    window.addEventListener("051-theme-pause", onThemePause);
    window.addEventListener("051-theme-resume", onThemeResume);
    const tryPlay = () => {
      if (!disposed && !actPausedRef.current && audio.paused) {
        void audio
          .play()
          .then(() => {
            if (!window.sessionStorage.getItem("051-audio-tracked")) {
              window.sessionStorage.setItem("051-audio-tracked", "1");
              window.dispatchEvent(new Event("051-audio-start"));
            }
          })
          .catch(() => undefined);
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
      window.removeEventListener("051-theme-pause", onThemePause);
      window.removeEventListener("051-theme-resume", onThemeResume);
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
