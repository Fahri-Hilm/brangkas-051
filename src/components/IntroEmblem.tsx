"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { OfficialLogo } from "./OfficialLogo";
import { REDUCE_EFFECTS_CLASS, REDUCE_EFFECTS_KEY } from "./EffectsToggle";

export const INTRO_SEEN_KEY = "brangkas051-intro-seen";
const AUTO_DISMISS_MS = 2200;
const EXIT_MS = 320;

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
 * Intro emblem assembly overlay (portal only).
 *
 * - Once per browser session (sessionStorage), auto-dismiss ~2.2s,
 *   skippable via button / click / Escape.
 * - Fully off under prefers-reduced-motion or the Kurangi Efek
 *   toggle (class, persisted flag, or toggled on mid-intro).
 * - Overlay only: portal content is server-rendered underneath, so
 *   SEO/no-JS visitors never wait on this. Renders nothing on the
 *   server and nothing until the client decides to show it.
 */
export function IntroEmblem() {
  const [phase, setPhase] = useState<"hidden" | "playing" | "leaving">(
    "hidden"
  );
  const timers = useRef<number[]>([]);

  const dismiss = useCallback(() => {
    setPhase((current) => {
      if (current !== "playing") return current;
      timers.current.push(
        window.setTimeout(() => setPhase("hidden"), EXIT_MS)
      );
      return "leaving";
    });
  }, []);

  useEffect(() => {
    let seen = false;
    try {
      seen = window.sessionStorage.getItem(INTRO_SEEN_KEY) === "1";
    } catch {
      seen = false;
    }
    if (seen || effectsReduced()) return;

    try {
      window.sessionStorage.setItem(INTRO_SEEN_KEY, "1");
    } catch {
      // Session storage unavailable: intro still plays once this mount.
    }
    // Client-only reveal after mount; SSR output stays content-first.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPhase("playing");
    timers.current.push(window.setTimeout(dismiss, AUTO_DISMISS_MS));

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKey);

    // If the user flips Kurangi Efek on mid-intro, bail immediately.
    const observer = new MutationObserver(() => {
      if (
        document.documentElement.classList.contains(REDUCE_EFFECTS_CLASS)
      ) {
        setPhase("hidden");
      }
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    const pending = timers.current;
    return () => {
      window.removeEventListener("keydown", onKey);
      observer.disconnect();
      pending.forEach((timer) => window.clearTimeout(timer));
    };
  }, [dismiss]);

  if (phase === "hidden") return null;

  // Four clipped copies of the emblem converge, then the staged
  // emblem locks in. Pure CSS keyframes scoped via <style> below so
  // globals.css stays untouched (parent integrates shared CSS).
  const shards = [
    "intro051-shard-tl",
    "intro051-shard-tr",
    "intro051-shard-bl",
    "intro051-shard-br",
  ];

  return (
    <div
      role="dialog"
      aria-label="Intro Brangkas 051"
      onClick={dismiss}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0D0D0D]/97 px-4 transition-opacity duration-300 ${
        phase === "leaving" ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <style>{`
        @keyframes intro051-shard-tl { from { transform: translate(-46%,-38%) rotate(-9deg); opacity: 0; } 55% { opacity: .9; } to { transform: translate(0,0) rotate(0); opacity: 0; } }
        @keyframes intro051-shard-tr { from { transform: translate(46%,-38%) rotate(9deg); opacity: 0; } 55% { opacity: .9; } to { transform: translate(0,0) rotate(0); opacity: 0; } }
        @keyframes intro051-shard-bl { from { transform: translate(-46%,38%) rotate(7deg); opacity: 0; } 55% { opacity: .9; } to { transform: translate(0,0) rotate(0); opacity: 0; } }
        @keyframes intro051-shard-br { from { transform: translate(46%,38%) rotate(-7deg); opacity: 0; } 55% { opacity: .9; } to { transform: translate(0,0) rotate(0); opacity: 0; } }
        .intro051-shard-tl { clip-path: polygon(0 0, 52% 0, 46% 54%, 0 48%); animation: intro051-shard-tl 1.05s cubic-bezier(.2,0,0,1) both; }
        .intro051-shard-tr { clip-path: polygon(52% 0, 100% 0, 100% 48%, 46% 54%); animation: intro051-shard-tr 1.05s cubic-bezier(.2,0,0,1) both; }
        .intro051-shard-bl { clip-path: polygon(0 48%, 46% 54%, 54% 100%, 0 100%); animation: intro051-shard-bl 1.05s cubic-bezier(.2,0,0,1) both; }
        .intro051-shard-br { clip-path: polygon(46% 54%, 100% 48%, 100% 100%, 54% 100%); animation: intro051-shard-br 1.05s cubic-bezier(.2,0,0,1) both; }
        @keyframes intro051-lock { 0% { opacity: 0; transform: scale(.92); filter: blur(6px); } 45% { opacity: 0; } 70% { opacity: 1; transform: scale(1.04); filter: blur(0); } 100% { opacity: 1; transform: scale(1); filter: blur(0); } }
        .intro051-lock { animation: intro051-lock 1.5s cubic-bezier(.2,0,0,1) both; }
        @keyframes intro051-word { from { opacity: 0; letter-spacing: .6em; } to { opacity: 1; letter-spacing: .35em; } }
        .intro051-word { animation: intro051-word .7s ease-out .95s both; }
      `}</style>

      <div className="relative" aria-hidden="true">
        {shards.map((shard) => (
          <div key={shard} className={`${shard} absolute inset-0`}>
            <OfficialLogo size="hero" />
          </div>
        ))}
        <div className="intro051-lock">
          <OfficialLogo size="hero" withStage />
        </div>
      </div>

      <p
        aria-hidden="true"
        className="intro051-word mt-6 text-center font-display text-sm uppercase text-[#F2EFE9] sm:text-base"
      >
        Brangkas 051
      </p>
      <p
        aria-hidden="true"
        className="mt-1 font-mono text-[10px] uppercase tracking-[0.3em] text-[#FF6B73]"
      >
        Sex Money Murder
      </p>

      <button
        type="button"
        autoFocus
        onClick={(event) => {
          event.stopPropagation();
          dismiss();
        }}
        className="mt-8 inline-flex min-h-[44px] items-center rounded border border-white/20 bg-[#191919] px-5 py-2.5 font-display text-xs tracking-[0.18em] text-[#F2F0EC] transition-colors hover:border-[#A71924] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E32935]"
      >
        LEWATI INTRO
      </button>
    </div>
  );
}
