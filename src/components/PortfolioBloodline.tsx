"use client";

import React, { useEffect, useState } from "react";
import { Images, X } from "lucide-react";
import { usePortfolioLang } from "./PortfolioLang";
import { resolvePhotos } from "@/lib/portfolio-defaults";

interface Photo {
  id: string;
  src?: string;
  captionId: string;
  captionEn: string;
  sortOrder: number;
}

export function PortfolioBloodline() {
  const { lang, copy } = usePortfolioLang();
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [selected, setSelected] = useState<Photo | null>(null);

  useEffect(() => {
    fetch("/api/portfolio/photos", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { photos: [] }))
      .then((data) => setPhotos(resolvePhotos(data.photos) as Photo[]))
      .catch(() => setPhotos(resolvePhotos(null) as Photo[]))
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (!selected) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  const caption = (photo: Photo) =>
    lang === "en" && photo.captionEn ? photo.captionEn : photo.captionId;

  return (
    <main id="main-content" className="relative z-10 mx-auto w-full max-w-6xl px-4 py-12 pb-20 sm:px-6">
      <p className="font-mono text-[11px] uppercase tracking-[0.35em] text-[#E32935]">{copy.bloodline.subtitle}</p>
      <h1 className="mt-1 font-display text-5xl font-bold uppercase tracking-[0.06em] text-[#F2F0EC] sm:text-6xl">
        BLOODLINE <span className="text-[#E32935]">051</span>
      </h1>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#A8A5A0]">{copy.bloodline.lead}</p>

      {loaded && photos.length === 0 && (
        <div className="mt-12 flex min-h-[240px] flex-col items-center justify-center rounded-lg border border-dashed border-[#A71924]/60 bg-[#141414]/90 p-8 text-center">
          <Images className="h-10 w-10 text-[#E32935]" aria-hidden="true" />
          <p className="mt-4 text-sm text-[#A8A5A0]">{copy.bloodline.empty}</p>
        </div>
      )}

      <div className="mt-10 columns-1 gap-4 sm:columns-2 lg:columns-3">
        {photos.map((photo) => (
          <figure key={photo.id} className="mb-4 break-inside-avoid overflow-hidden rounded-lg border border-[#2E2C2B] bg-[#141414]/90">
            <button type="button" onClick={() => setSelected(photo)} className="block w-full cursor-zoom-in" aria-label={caption(photo) || copy.bloodline.title}>
              {/* Owner-uploaded family photo from PostgreSQL. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.src ?? `/api/portfolio/photos/${photo.id}`} alt={caption(photo)} loading="lazy" className="h-auto w-full transition-transform duration-300 hover:scale-[1.02]" />
            </button>
            {caption(photo) && (
              <figcaption className="p-4 text-sm text-[#A8A5A0]">{caption(photo)}</figcaption>
            )}
          </figure>
        ))}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4" role="dialog" aria-modal="true" aria-label={caption(selected)} onClick={() => setSelected(null)}>
          <button type="button" onClick={() => setSelected(null)} aria-label={copy.bloodline.close} className="absolute right-4 top-4 rounded border border-white/20 bg-[#191919] p-2.5 text-[#F2F0EC]">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
          <figure className="max-h-full" onClick={(event) => event.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={selected.src ?? `/api/portfolio/photos/${selected.id}`} alt={caption(selected)} className="max-h-[85vh] w-auto rounded-lg" />
            {caption(selected) && <figcaption className="mt-3 text-center text-sm text-[#A8A5A0]">{caption(selected)}</figcaption>}
          </figure>
        </div>
      )}
    </main>
  );
}
