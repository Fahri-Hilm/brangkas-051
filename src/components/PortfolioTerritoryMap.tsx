"use client";
import React, { useState } from "react";
import { MapPin } from "lucide-react";
import { usePortfolioLang } from "./PortfolioLang";
import { DEFAULT_PORTFOLIO_MAP_SRC } from "@/lib/portfolio-defaults";

/** Hotspot positions (%) on the territory map image. */
const HOTSPOTS: Record<string, { left: string; top: string }> = {
  hq: { left: "71.5%", top: "26.2%" },
  "glen-park": { left: "63.6%", top: "20.3%" },
  jefferson: { left: "76%", top: "38%" },
};

export function PortfolioTerritoryMap({ hasMap }: { hasMap: boolean }) {
  const { copy } = usePortfolioLang();
  const zones = copy.territory.zones;
  const [activeId, setActiveId] = useState(zones[0]?.id ?? "hq");
  const active = zones.find((z) => z.id === activeId) ?? zones[0];
  return (
    <div>
      <div className="relative overflow-hidden rounded-lg border border-[#A71924]/60">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={hasMap ? "/api/portfolio/map" : DEFAULT_PORTFOLIO_MAP_SRC} alt="051 Sex Money Murder Los Santos Territory Map — Jefferson beside Glen Park" loading="lazy" className="h-auto w-full" />
        {zones.map((zone) => {
          const pos = HOTSPOTS[zone.id] ?? { left: "50%", top: "50%" };
          const isActive = zone.id === activeId;
          return (
            <button key={zone.id} type="button" onClick={() => setActiveId(zone.id)} aria-pressed={isActive} aria-label={zone.name}
              className={`absolute flex h-10 w-10 sm:h-11 sm:w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 backdrop-blur-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${isActive ? "border-white bg-[#E32935] text-white shadow-[0_0_24px_rgba(227,41,53,0.9)]" : "border-[#E32935] bg-black/55 text-[#FF6B73] hover:bg-[#A71924]/70"}`}
              style={{ left: pos.left, top: pos.top }}>
              <span className={`absolute inset-0 motion-safe:animate-ping rounded-full bg-[#E32935]/40 ${isActive ? "" : "hidden"}`} aria-hidden="true" />
              <MapPin className="relative h-5 w-5" aria-hidden="true" />
            </button>
          );
        })}
      </div>
      <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.18em] text-[#9E9A97]">{copy.territory.hint}</p>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Zona wilayah 051">
        {zones.map((zone) => (
          <button key={zone.id} type="button" onClick={() => setActiveId(zone.id)} aria-pressed={zone.id === activeId}
            className={`min-h-[44px] rounded border px-4 font-display text-sm uppercase tracking-[0.14em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E32935] ${zone.id === activeId ? "border-[#E32935] bg-[#A71924] text-white" : "border-[#2E2C2B] bg-[#141414] text-[#A8A5A0] hover:border-[#E32935]/60 hover:text-white"}`}>
            {zone.name}
          </button>
        ))}
      </div>
      {active && (
        <article aria-live="polite" className="mt-4 rounded-lg border border-[#A71924]/60 bg-[#141414]/95 p-5">
          <h3 className="font-display text-2xl uppercase tracking-wider text-[#E32935]">{active.name}</h3>
          <p className="mt-2 text-base leading-relaxed text-[#E8E4DE]">{active.story}</p>
        </article>
      )}
    </div>
  );
}
