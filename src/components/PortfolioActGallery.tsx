"use client";

import React, { useEffect, useState } from "react";
import { Clapperboard } from "lucide-react";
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
          <article key={act.id} className="overflow-hidden rounded-lg border border-[#2E2C2B] bg-[#141414]/90">
            <div className="aspect-video w-full bg-black">
              <iframe
                src={youTubeEmbedUrl(act.youtubeId)}
                title={`${copy.act.watch}: ${act.title}`}
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
            <div className="p-6">
              <p className="font-mono text-[11px] uppercase tracking-[0.35em] text-[#E32935]">
                ACT {String(index + 1).padStart(2, "0")}
              </p>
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
