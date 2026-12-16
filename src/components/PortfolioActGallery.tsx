"use client";

import React, { useEffect, useState } from "react";
import { Check, Clapperboard, Link2 } from "lucide-react";
import { usePortfolioLang } from "./PortfolioLang";
import { youTubeEmbedUrl } from "@/lib/portfolio-media";
import { resolveActs } from "@/lib/portfolio-defaults";

interface Act {
  id: string;
  title: string;
  youtubeId: string;
  synopsisId: string;
  synopsisEn: string;
  sortOrder: number;
}

export function PortfolioActGallery() {
  const { lang, copy } = usePortfolioLang();
  const [acts, setActs] = useState<Act[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function copyActLink(act: Act) {
    const url = `${window.location.origin}/portofolio/act#act-${act.id}`;
    try { await navigator.clipboard.writeText(url); } catch { window.prompt("Salin link ACT:", url); }
    setCopiedId(act.id); setTimeout(() => setCopiedId(null), 2000);
  }

  useEffect(() => {
    // Pause theme song while an ACT video plays so video audio is clear;
    // resume from same position when video pauses/ends.
    const onMessage = (e: MessageEvent) => {
      if (typeof e.origin !== "string" || !e.origin.includes("youtube")) return;
      try {
        const data = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
        if (data?.event === "onStateChange") {
          if (data.info === 1) window.dispatchEvent(new Event("051-theme-pause"));
          else if (data.info === 2 || data.info === 0) window.dispatchEvent(new Event("051-theme-resume"));
        }
      } catch { /* ignore */ }
    };
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      window.dispatchEvent(new Event("051-theme-resume"));
    };
  }, []);

  useEffect(() => {
    fetch("/api/portfolio/acts", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { acts: [] }))
      .then((data) => setActs(resolveActs(data.acts) as Act[]))
      .catch(() => setActs(resolveActs(null) as Act[]))
      .finally(() => setLoaded(true));
  }, []);

  return (
    <main id="main-content" className="relative z-10 mx-auto w-full max-w-6xl px-4 py-12 pb-20 sm:px-6">
      <p className="font-mono text-[11px] uppercase tracking-[0.35em] text-[#E32935]">051 Story</p>
      <h1 className="mt-1 font-display text-5xl font-bold uppercase tracking-[0.06em] text-[#F2F0EC] sm:text-6xl">
        {copy.act.title}
      </h1>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#A8A5A0]">{copy.act.lead}</p>

      {loaded && acts.length === 0 && (
        <div className="mt-12 flex min-h-[240px] flex-col items-center justify-center rounded-lg border border-dashed border-[#A71924]/60 bg-[#141414]/90 p-8 text-center">
          <Clapperboard className="h-10 w-10 text-[#E32935]" aria-hidden="true" />
          <p className="mt-4 text-sm text-[#A8A5A0]">{copy.act.empty}</p>
        </div>
      )}

      <div className="mt-10 space-y-10">
        {acts.map((act, index) => (
          <article key={act.id} id={`act-${act.id}`} className={`scroll-mt-24 overflow-hidden rounded-lg bg-[#141414]/90 ${index === 0 ? "border-2 border-[#E32935] shadow-[0_0_35px_rgba(227,41,53,0.35)]" : "border border-[#2E2C2B]"}`}>
            <div className="aspect-video w-full bg-black">
              <iframe
                src={youTubeEmbedUrl(act.youtubeId)}
                title={`${copy.act.watch}: ${act.title}`}
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                loading="lazy"
                onLoad={(e) => e.currentTarget.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: act.id }), "*")}
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
            <div className="p-6">
              <div className="flex flex-wrap items-center gap-3">
                <p className="font-mono text-[11px] uppercase tracking-[0.35em] text-[#E32935]">
                  ACT {String(acts.length - index).padStart(2, "0")}
                </p>
                {index === 0 && (
                  <span className="animate-pulse rounded bg-[#E32935] px-2.5 py-1 font-display text-xs font-bold uppercase tracking-widest text-white">
                    🔥 ACT Terbaru
                  </span>
                )}
                <button type="button" onClick={() => copyActLink(act)} className="ml-auto inline-flex items-center gap-1.5 rounded border border-[#2E2C2B] px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider text-[#D6D3D1] hover:border-[#E32935] hover:text-white">
                  {copiedId === act.id ? <Check className="h-3.5 w-3.5 text-[#22C55E]" /> : <Link2 className="h-3.5 w-3.5" />}
                  {copiedId === act.id ? "Link kesalin" : "Salin link ACT"}
                </button>
              </div>
              <h2 className="mt-1 font-display text-3xl uppercase tracking-wider text-[#F2F0EC]">{act.title}</h2>
              <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#A8A5A0]">
                {lang === "en" && act.synopsisEn ? act.synopsisEn : act.synopsisId}
              </p>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}
