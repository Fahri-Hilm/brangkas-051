"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";

import { PORTFOLIO_AUDIO_AUTOPLAY_KEY } from "@/lib/portfolio-audio";

/**
 * Portal PORTOFOLIO choice. The click is the user gesture that allows the
 * theme song to start playing on arrival (unless Kurangi Efek is on).
 */
export function PortfolioPortalCard() {
  return (
    <Link
      href="/portofolio"
      onClick={() => {
        try {
          window.sessionStorage.setItem(PORTFOLIO_AUDIO_AUTOPLAY_KEY, "1");
        } catch {
          // Session storage unavailable: player stays manual.
        }
      }}
      className="group relative overflow-hidden rounded-lg border border-white/15 bg-[#141414]/90 p-6 transition-colors hover:border-[#E32935]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E32935]"
    >
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(255,255,255,0.08),transparent_65%)]"
        aria-hidden="true"
      />
      <div className="relative">
        <span className="inline-flex items-center gap-2 rounded border border-white/20 bg-white/5 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-[#A8A5A0]">
          <Sparkles className="h-3 w-3" aria-hidden="true" />
          Terbuka untuk umum
        </span>
        <h2 className="mt-4 font-display text-4xl font-bold uppercase tracking-[0.08em] text-[#F2F0EC]">
          Portofolio
        </h2>
        <p className="mt-2 text-sm text-[#A8A5A0]">
          Perkenalan geng, sistem brangkas, teknologi scanner MoonLoader, Hall
          of Fame, showcase, dan cara gabung jadi Prospek. Lagu tema 051
          mulai diputar saat kamu masuk.
        </p>
        <span className="mt-5 inline-flex items-center gap-2 font-display text-sm uppercase tracking-[0.18em] text-[#E32935]">
          Lihat Portofolio
          <ArrowRight
            className="h-4 w-4 transition-transform group-hover:translate-x-1"
            aria-hidden="true"
          />
        </span>
      </div>
    </Link>
  );
}
