"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  Play,
  Film,
  MapPin,
  History,
  Shield,
  X,
  ExternalLink,
  Plus,
} from "lucide-react";
import { OfficialLogo } from "./OfficialLogo";
import { SpotlightCard } from "./SpotlightCard";
import {
  RevealOnScroll,
  TextReveal,
  Parallax,
  Magnetic,
} from "./SceneMotion";

export interface PortfolioActItem {
  id: string;
  actNumber: number;
  title: string;
  description: string | null;
  platform: "YOUTUBE" | "TIKTOK";
  sourceUrl: string;
  embedUrl: string;
  videoId: string;
}

interface ArchivePhoto {
  src: string;
  title: string;
  category: "TAGS" | "CAPS" | "ARCHIVE";
  caption: string;
}

const ARCHIVE_PHOTOS: ArchivePhoto[] = [
  {
    src: "/images/portfolio/archive-90s-01.png",
    title: "1990s Death Row Era",
    category: "ARCHIVE",
    caption: "Eastside Mob Piru & 90s Death Row Records era crew archive.",
  },
  {
    src: "/images/portfolio/archive-90s-02.jpg",
    title: "Westside 00 & Suge Era",
    category: "ARCHIVE",
    caption: "Archival night photo featuring red Westside 00 jersey & Mob Piru ties.",
  },
  {
    src: "/images/portfolio/archive-crew-01.png",
    title: "Cash Money / Cross-Coast Ties",
    category: "ARCHIVE",
    caption: "Backstage archival photo reflecting street-to-rap culture influence.",
  },
  {
    src: "/images/portfolio/archive-crew-02.jpg",
    title: "Compton Street Gathering",
    category: "ARCHIVE",
    caption: "Modern Compton Piru gathering — red bandanas, Phillies & Twins fitteds.",
  },
  {
    src: "/images/portfolio/cap-phillies.png",
    title: "Phillies Crimson Fitted (P)",
    category: "CAPS",
    caption: "Signature red Philadelphia Phillies 'P' cap representing Piru identity.",
  },
  {
    src: "/images/portfolio/cap-twins.png",
    title: "Minnesota Twins Fitted (M)",
    category: "CAPS",
    caption: "Dark navy/red 'M' fitted cap representing Mob Piru (1700/1800/2000).",
  },
  {
    src: "/images/portfolio/tag-01.png",
    title: "Compton Wall Strike-Up #1",
    category: "TAGS",
    caption: "Eastside Compton concrete block wall territorial markings.",
  },
  {
    src: "/images/portfolio/tag-02.png",
    title: "Crimson M.O.B. Tagging",
    category: "TAGS",
    caption: "Red spray-painted M.O.B. street insignia on concrete block wall.",
  },
  {
    src: "/images/portfolio/tag-03.png",
    title: "MOB PIRU Wall Marking",
    category: "TAGS",
    caption: "MOB PIRU hood wall strike-up documenting Eastside territory.",
  },
  {
    src: "/images/portfolio/tag-04.png",
    title: "1800BLK Red Rollcall",
    category: "TAGS",
    caption: "1800BLK red wall tag representing the 1800 Block clique.",
  },
];

export function PortfolioClient({ acts }: { acts: PortfolioActItem[] }) {
  const [galleryFilter, setGalleryFilter] = useState<
    "ALL" | "ARCHIVE" | "CAPS" | "TAGS"
  >("ALL");
  const [lightbox, setLightbox] = useState<ArchivePhoto | null>(null);
  const [playingActIds, setPlayingActIds] = useState<Record<string, boolean>>(
    () => {
      // Auto-load the first act iframe ready to play
      if (acts[0]?.id) return { [acts[0].id]: true };
      return {};
    }
  );

  const filteredPhotos =
    galleryFilter === "ALL"
      ? ARCHIVE_PHOTOS
      : ARCHIVE_PHOTOS.filter((p) => p.category === galleryFilter);

  return (
    <main
      id="main-content"
      className="mx-auto max-w-7xl px-4 py-10 pb-24 lg:pb-14 sm:px-6 space-y-14"
    >
      {/* DOSSIER HERO */}
      <section className="relative overflow-hidden rounded-xl bg-[#111111] red-accent-border p-6 sm:p-10">
        <div className="flex flex-col lg:flex-row items-center gap-8">
          <Parallax speed={0.12} className="shrink-0">
            <OfficialLogo size="hero" withStage />
          </Parallax>

          <div className="space-y-4 text-center lg:text-left">
            <p className="font-mono text-xs uppercase tracking-[0.28em] text-[#E32935]">
              THE 051 DOSSIER // EASTSIDE MOB PIRU &amp; SEX MONEY MURDER
            </p>
            <TextReveal
              as="h1"
              className="font-blackletter text-4xl sm:text-5xl md:text-6xl text-[#F2F0EC]"
            >
              Mob Piru · 051 Legacy
            </TextReveal>
            <p className="text-sm sm:text-base text-[#A8A5A0] leading-relaxed max-w-2xl">
              Dikenal sebagai <strong className="text-[#F2F0EC]">Eastside Mob (ES Mob)</strong>{" "}
              atau <strong className="text-[#F2F0EC]">Insane Mob Gang (IMG)</strong> — faksi Piru
              di sisi timur Compton, California, yang menjadi fondasi kultur visual,
              loyalitas blok, dan identitas <strong className="text-[#E32935]">M.O.B. (Money Over Bitches)</strong>.
            </p>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-2">
              <Magnetic strength={0.2}>
                <a
                  href="#acts-showcase"
                  className="inline-flex items-center gap-2 rounded bg-[#A71924] px-5 py-3 min-h-[44px] font-display text-xs tracking-[0.16em] uppercase text-[#F2F0EC] hover:bg-[#E32935] transition-colors"
                >
                  <Film className="h-4 w-4" aria-hidden="true" />
                  WATCH ACT VIDEOS ({acts.length})
                </a>
              </Magnetic>
              <Magnetic strength={0.2}>
                <Link
                  href="/members"
                  className="inline-flex items-center gap-2 rounded border border-white/20 bg-[#191919] px-5 py-3 min-h-[44px] font-display text-xs tracking-[0.16em] uppercase text-[#F2F0EC] hover:border-[#A71924]"
                >
                  VIEW 051 ROSTER
                </Link>
              </Magnetic>
            </div>
          </div>
        </div>
      </section>

      {/* LORE & TERRITORY SECTION */}
      <RevealOnScroll y={24} staggerChildren=".lore-card">
        <section aria-labelledby="lore-heading" className="space-y-5">
          <div className="border-l-2 border-[#A71924] pl-3">
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#E32935]">
              TERRITORY &amp; HISTORY
            </p>
            <h2
              id="lore-heading"
              className="font-display text-2xl sm:text-3xl tracking-wider uppercase"
            >
              Compton Eastside Lore
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <SpotlightCard className="lore-card p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-[#E32935]">
                <MapPin className="h-4 w-4" aria-hidden="true" />
                <h3 className="font-display text-lg tracking-wider uppercase text-[#F2F0EC]">
                  Territory &amp; Cliques
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-[#A8A5A0] leading-relaxed">
                Berlokasi di East Side of Compton — timur Long Beach Blvd dan
                selatan 105 Freeway, sekitar Rosecrans Ave antara N. Bullis Road
                &amp; Atlantic Avenue hingga apartemen sepanjang Bullis Road.
              </p>
              <div className="flex flex-wrap gap-2 pt-2 font-mono text-[11px]">
                <span className="rounded bg-[#111111] border border-[#A71924]/50 px-2.5 py-1 text-[#F2F0EC]">
                  1700 BLK
                </span>
                <span className="rounded bg-[#111111] border border-[#A71924]/50 px-2.5 py-1 text-[#F2F0EC]">
                  1800 BLK
                </span>
                <span className="rounded bg-[#111111] border border-[#A71924]/50 px-2.5 py-1 text-[#F2F0EC]">
                  2000 BLK
                </span>
              </div>
            </SpotlightCard>

            <SpotlightCard className="lore-card p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-[#E32935]">
                <History className="h-4 w-4" aria-hidden="true" />
                <h3 className="font-display text-lg tracking-wider uppercase text-[#F2F0EC]">
                  1990s Death Row Era
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-[#A8A5A0] leading-relaxed">
                Mencuat pada dekade 1990-an lewat keterkaitan dengan impresario
                rap <strong className="text-[#F2F0EC]">Suge Knight</strong> dan{" "}
                <strong className="text-[#F2F0EC]">Death Row Records</strong>,
                bersama Lueders Park Pirus sebagai pengamanan. Akronim{" "}
                <strong className="text-[#F2F0EC]">M.O.B.</strong> dipopulerkan
                oleh Tupac &ldquo;2Pac&rdquo; Shakur.
              </p>
            </SpotlightCard>

            <SpotlightCard className="lore-card p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-[#E32935]">
                <Shield className="h-4 w-4" aria-hidden="true" />
                <h3 className="font-display text-lg tracking-wider uppercase text-[#F2F0EC]">
                  Operation Killen Court
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-[#A8A5A0] leading-relaxed">
                Menjadi target investigasi kepolisian selama tujuh bulan
                bertajuk <em>&ldquo;Operation Killen Court&rdquo;</em> yang
                menyoroti reputasi jalanan, jaringan distribusi, dan dominasi
                blok mereka di Eastside Compton.
              </p>
            </SpotlightCard>
          </div>
        </section>
      </RevealOnScroll>

      {/* ACT VIDEO SHOWCASE (YOUTUBE & TIKTOK) */}
      <RevealOnScroll y={24}>
        <section id="acts-showcase" className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="border-l-2 border-[#A71924] pl-3">
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#E32935]">
                CINEMATIC RP ARCHIVE
              </p>
              <h2 className="font-display text-2xl sm:text-3xl tracking-wider uppercase">
                051 ACT Video Showcase
              </h2>
            </div>

            <Link
              href="/dashboard/portfolio"
              className="inline-flex items-center gap-1.5 rounded border border-white/15 bg-[#191919] px-3.5 py-2 min-h-[40px] font-mono text-xs text-[#A8A5A0] hover:border-[#A71924] hover:text-[#F2F0EC] self-start sm:self-auto"
            >
              <Plus className="h-3.5 w-3.5 text-[#E32935]" aria-hidden="true" />
              Kelola ACT (Admin)
            </Link>
          </div>

          {acts.length === 0 ? (
            <div className="rounded-lg bg-[#111111] metal-border p-8 text-center space-y-3">
              <Film className="h-8 w-8 text-[#A71924] mx-auto" aria-hidden="true" />
              <p className="font-display text-lg uppercase tracking-wider text-[#F2F0EC]">
                Belum Ada Video ACT
              </p>
              <p className="text-xs sm:text-sm text-[#A8A5A0] max-w-md mx-auto">
                Owner dapat langsung paste link YouTube atau TikTok melalui{" "}
                <Link
                  href="/dashboard/portfolio"
                  className="text-[#E32935] underline"
                >
                  Admin → Portfolio ACT
                </Link>{" "}
                dan videonya akan langsung muncul siap play di sini.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {acts.map((act) => {
                const isPlaying = Boolean(playingActIds[act.id]);
                const isTikTok = act.platform === "TIKTOK";
                return (
                  <div
                    key={act.id}
                    className="rounded-xl bg-[#111111] red-accent-border overflow-hidden flex flex-col"
                  >
                    <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-b border-white/10 bg-[#191919]">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="rounded bg-[#A71924] px-2 py-0.5 font-mono text-[11px] font-bold text-[#F2F0EC] shrink-0">
                          ACT {String(act.actNumber).padStart(2, "0")}
                        </span>
                        <h3 className="font-display text-lg tracking-wide text-[#F2F0EC] truncate">
                          {act.title}
                        </h3>
                      </div>
                      <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded border border-white/15 text-[#A8A5A0] shrink-0">
                        {act.platform}
                      </span>
                    </div>

                    <div
                      className={`relative bg-black w-full ${
                        isTikTok ? "h-[520px]" : "aspect-video"
                      }`}
                    >
                      {isPlaying ? (
                        <iframe
                          src={act.embedUrl}
                          title={`ACT ${act.actNumber}: ${act.title}`}
                          className="h-full w-full border-0"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                          allowFullScreen
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setPlayingActIds((prev) => ({
                              ...prev,
                              [act.id]: true,
                            }))
                          }
                          className="group relative flex h-full w-full flex-col items-center justify-center gap-3 bg-[#080808] hover:bg-[#111111] transition-colors"
                        >
                          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#A71924] text-[#F2F0EC] group-hover:scale-110 group-hover:bg-[#E32935] transition-all shadow-lg shadow-[#A71924]/40">
                            <Play className="h-7 w-7 ml-0.5" aria-hidden="true" />
                          </span>
                          <span className="font-display text-xs tracking-[0.2em] uppercase text-[#A8A5A0]">
                            LOAD &amp; PLAY {act.platform} VIDEO
                          </span>
                        </button>
                      )}
                    </div>

                    <div className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs">
                      <p className="text-[#A8A5A0] line-clamp-2">
                        {act.description || "051 Sex Money Murder Roleplay ACT"}
                      </p>
                      <a
                        href={act.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[11px] text-[#E32935] hover:underline shrink-0"
                      >
                        Source
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </RevealOnScroll>

      {/* ARCHIVAL VISUAL GALLERY (10 REFERENCE PHOTOS) */}
      <RevealOnScroll y={24}>
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="border-l-2 border-[#A71924] pl-3">
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#E32935]">
                VISUAL REFERENCES &amp; ARCHIVE
              </p>
              <h2 className="font-display text-2xl sm:text-3xl tracking-wider uppercase">
                Street Culture Gallery
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["ALL", "ALL (10)"],
                  ["ARCHIVE", "90S & CREW"],
                  ["CAPS", "FITTED CAPS"],
                  ["TAGS", "WALL TAGS"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setGalleryFilter(key)}
                  className={`rounded px-3.5 py-2 min-h-[40px] font-display text-xs tracking-widest uppercase transition-colors ${
                    galleryFilter === key
                      ? "bg-[#A71924] text-[#F2F0EC]"
                      : "bg-[#191919] text-[#A8A5A0] border border-white/10 hover:text-[#F2F0EC]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredPhotos.map((photo) => (
              <SpotlightCard key={photo.src} className="overflow-hidden">
                <button
                  type="button"
                  onClick={() => setLightbox(photo)}
                  className="group w-full text-left block focus-visible:outline-none"
                >
                  <div className="aspect-[16/10] w-full bg-[#111111] overflow-hidden">
                    <img
                      src={photo.src}
                      alt={photo.title}
                      loading="lazy"
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="p-4">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#E32935]">
                      {photo.category}
                    </span>
                    <h3 className="font-display text-base tracking-wide text-[#F2F0EC] mt-0.5">
                      {photo.title}
                    </h3>
                    <p className="text-xs text-[#A8A5A0] mt-1 line-clamp-2">
                      {photo.caption}
                    </p>
                  </div>
                </button>
              </SpotlightCard>
            ))}
          </div>
        </section>
      </RevealOnScroll>

      {/* LIGHTBOX MODAL */}
      <AnimatePresence>
        {lightbox && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setLightbox(null)}
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-3xl w-full rounded-xl bg-[#111111] red-accent-border overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setLightbox(null)}
                aria-label="Close image preview"
                className="absolute top-3 right-3 z-10 rounded-full bg-black/70 p-2 min-h-[40px] min-w-[40px] text-[#F2F0EC] hover:bg-[#A71924]"
              >
                <X className="h-5 w-5" />
              </button>
              <div className="bg-black max-h-[70vh] flex items-center justify-center">
                <img
                  src={lightbox.src}
                  alt={lightbox.title}
                  className="max-h-[70vh] w-auto object-contain"
                />
              </div>
              <div className="p-5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#E32935]">
                  {lightbox.category}
                </p>
                <h3 className="font-display text-xl text-[#F2F0EC] mt-0.5">
                  {lightbox.title}
                </h3>
                <p className="text-sm text-[#A8A5A0] mt-1">{lightbox.caption}</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
