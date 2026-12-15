"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronDown, Clapperboard, Images, Trophy } from "lucide-react";
import { OfficialLogo } from "./OfficialLogo";
import { PortfolioHeroVideo } from "./PortfolioHeroVideo";
import { PortfolioTerritoryMap } from "./PortfolioTerritoryMap";
import { PortfolioGuestbook, type GuestbookEntry } from "./PortfolioGuestbook";
import { RevealOnScroll } from "./SceneMotion";
import { usePortfolioLang } from "./PortfolioLang";
import { DEFAULT_PORTFOLIO_PHOTOS } from "@/lib/portfolio-defaults";

const DISCORD_INVITE_URL = "https://discord.gg/KMVa5WcXtR";

function Heading({ kicker, title, accent }: { kicker: string; title: string; accent: string }) {
  return (
    <div className="mb-6">
      <p className="font-mono text-[11px] uppercase tracking-[0.35em] text-[#E32935]">{kicker}</p>
      <h2 className="mt-1 font-display text-3xl font-bold uppercase tracking-[0.06em] text-[#F2F0EC] sm:text-4xl">
        {title} <span className="text-[#E32935]">{accent}</span>
      </h2>
    </div>
  );
}

export function PortfolioStory({
  activeMembers,
  discordQr,
  hasMap,
  guestbookEntries = [],
}: {
  activeMembers: number;
  discordQr: string;
  hasMap: boolean;
  guestbookEntries?: GuestbookEntry[];
}) {
  const { copy } = usePortfolioLang();
  return (
    <main id="main-content" className="relative z-10 mx-auto w-full max-w-6xl space-y-20 px-4 py-12 pb-20 sm:px-6">
      <section className="relative isolate left-1/2 -mt-12 flex min-h-[92svh] w-screen -translate-x-1/2 flex-col justify-end overflow-hidden border-b border-[#A71924]/40 text-left shadow-[0_0_80px_rgba(167,25,36,0.25)]">
        <PortfolioHeroVideo />
        <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-col items-center px-4 pb-10 pt-16 text-center sm:px-6 lg:items-start lg:text-left">
          <div className="flex flex-col items-center gap-5 lg:flex-row lg:items-end">
            <OfficialLogo size="lg" withStage />
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.35em] text-[#FF6B73] [text-shadow:0_1px_8px_rgba(0,0,0,0.9)]">{copy.heroKicker}</p>
              <h1 className="mt-2 font-display text-6xl font-bold uppercase leading-[0.9] tracking-[0.04em] text-[#F2F0EC] [text-shadow:0_4px_24px_rgba(0,0,0,0.9)] sm:text-8xl">
                051 Sex Money <span className="text-[#E32935]">Murder</span>
              </h1>
              <p className="mt-3 font-display text-base uppercase tracking-[0.35em] text-[#F2F0EC] [text-shadow:0_2px_12px_rgba(0,0,0,0.9)] sm:text-lg">{copy.motto}</p>
            </div>
          </div>
          <p className="mt-6 max-w-2xl text-sm leading-relaxed text-[#E8E4DE] [text-shadow:0_2px_12px_rgba(0,0,0,0.95)] sm:text-base">{copy.heroLead}</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3 lg:justify-start">
            <Link href="/join" className="inline-flex min-h-[52px] items-center gap-2 rounded bg-[#A71924] px-6 font-display text-sm uppercase tracking-[0.18em] text-[#F2F0EC] shadow-[0_8px_30px_rgba(167,25,36,0.55)] transition-colors hover:bg-[#E32935]">
              {copy.join.cta} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <a href={DISCORD_INVITE_URL} target="_blank" rel="noreferrer" className="inline-flex min-h-[52px] items-center gap-2 rounded border border-white/30 bg-black/45 px-6 font-display text-sm uppercase tracking-[0.18em] text-[#F2F0EC] backdrop-blur-md transition-colors hover:border-[#E32935]">
              {copy.join.discord}
            </a>
            <Link href="/portofolio/act" className="inline-flex min-h-[52px] items-center gap-2 rounded border border-white/30 bg-black/45 px-6 font-display text-sm uppercase tracking-[0.18em] text-[#F2F0EC] backdrop-blur-md transition-colors hover:border-[#E32935]">
              <Clapperboard className="h-4 w-4" aria-hidden="true" /> ACT
            </Link>
          </div>
          <div className="mt-8 grid w-full max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              [copy.stats.members, String(activeMembers)],
              [copy.stats.ritual, "Jumat–Kamis"],
              [copy.stats.home, "Jefferson"],
              [copy.stats.song, "051 One of Ours"],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-white/15 bg-black/45 p-4 text-center backdrop-blur-md lg:text-left">
                <p className="font-display text-xl font-bold text-[#F2F0EC]">{value}</p>
                <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.2em] text-[#C9C5C0]">{label}</p>
              </div>
            ))}
          </div>
          <nav aria-label="Bab portofolio" className="mt-6 flex flex-wrap justify-center gap-2 lg:justify-start">
            {copy.chapters.map((chapter) => (
              <a key={chapter.id} href={`#${chapter.id}`} className="rounded-full border border-white/20 bg-black/40 px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#E8E4DE] backdrop-blur-md transition-colors hover:border-[#E32935] hover:text-white">
                {chapter.title} {chapter.accent}
              </a>
            ))}
            <a href="#wilayah" className="rounded-full border border-white/20 bg-black/40 px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#E8E4DE] backdrop-blur-md transition-colors hover:border-[#E32935] hover:text-white">Jefferson</a>
            <a href="#gabung" className="rounded-full border border-[#E32935]/60 bg-[#A71924]/30 px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-white backdrop-blur-md">Approach</a>
            <a href="#guestbook" className="rounded-full border border-white/20 bg-black/40 px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#E8E4DE] backdrop-blur-md transition-colors hover:border-[#E32935] hover:text-white">Guestbook</a>
          </nav>
          <a href={`#${copy.chapters[0]?.id ?? "akar-chicago"}`} aria-label="Scroll ke cerita" className="mt-8 flex flex-col items-center gap-1 self-center font-mono text-[10px] uppercase tracking-[0.3em] text-[#C9C5C0] lg:self-start">
            Scroll
            <ChevronDown className="h-5 w-5 animate-bounce text-[#E32935]" aria-hidden="true" />
          </a>
        </div>
      </section>

      {copy.chapters.map((chapter, index) => (
        <RevealOnScroll key={chapter.id} y={24}>
          <section id={chapter.id}>
            <Heading kicker={chapter.kicker} title={chapter.title} accent={chapter.accent} />
            <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
              <div className="space-y-4">
                {chapter.paragraphs.map((paragraph) => (
                  <p key={paragraph.slice(0, 40)} className="text-base leading-relaxed text-[#C9C5C0]">{paragraph}</p>
                ))}
              </div>
              <aside className="h-fit rounded-lg border border-[#A71924]/50 bg-[#141414]/90 p-5">
                <p className="font-display text-6xl font-bold text-[#E32935]">0{index + 1}</p>
                <ul className="mt-3 space-y-2">
                  {chapter.facts.map((fact) => (
                    <li key={fact} className="font-mono text-xs uppercase tracking-[0.16em] text-[#A8A5A0]">{fact}</li>
                  ))}
                </ul>
              </aside>
            </div>
            {index === 2 && (
              <div className="mt-8 grid grid-cols-2 gap-3">
                {DEFAULT_PORTFOLIO_PHOTOS.slice(0, 2).map((photo) => (
                  <figure key={photo.id} className="overflow-hidden rounded-lg border border-[#2E2C2B] bg-[#141414]/90">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photo.src} alt={photo.captionId} loading="lazy" className="aspect-video h-auto w-full object-cover" />
                    <figcaption className="p-3 text-xs text-[#A8A5A0]">{photo.captionId}</figcaption>
                  </figure>
                ))}
              </div>
            )}
            {index === 1 && (
              <div className="mt-8">
                <h3 className="mb-4 font-display text-2xl uppercase tracking-wider text-[#F2F0EC]">{copy.blocksTitle}</h3>
                <ol className="relative space-y-4 border-l border-[#A71924]/60 pl-6">
                  {copy.blocks.map((block) => (
                    <li key={block.place} className="relative">
                      <span className="absolute -left-[31px] top-1 h-2.5 w-2.5 rounded-full bg-[#E32935]" aria-hidden="true" />
                      <p className="font-display text-xl uppercase tracking-wider text-[#F2F0EC]">{block.place}</p>
                      <p className="text-sm text-[#A8A5A0]">{block.note}</p>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </section>
        </RevealOnScroll>
      ))}

      <RevealOnScroll y={24}>
        <section id="wilayah">
          <Heading kicker={copy.territory.kicker} title={copy.territory.title} accent={copy.territory.accent} />
          <p className="mb-6 max-w-3xl text-base leading-relaxed text-[#C9C5C0]">{copy.territory.body}</p>
          <PortfolioTerritoryMap hasMap={hasMap} />
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {DEFAULT_PORTFOLIO_PHOTOS.map((photo) => (
              <figure key={photo.id} className="overflow-hidden rounded-lg border border-[#2E2C2B] bg-[#141414]/90">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.src} alt={photo.captionId} loading="lazy" className="aspect-video h-auto w-full object-cover" />
                <figcaption className="p-3 text-xs text-[#A8A5A0]">{photo.captionId}</figcaption>
              </figure>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {copy.territory.legend.map((item) => (
              <span key={item} className="rounded border border-[#2E2C2B] bg-[#141414] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#A8A5A0]">{item}</span>
            ))}
          </div>
          <p className="mt-6 rounded-lg border border-[#A71924]/50 bg-[#A71924]/10 p-5 text-base leading-relaxed text-[#F2F0EC]">{copy.territory.approach}</p>
        </section>
      </RevealOnScroll>

      <RevealOnScroll y={24}>
        <section id="kultur">
          <Heading kicker={copy.culture.kicker} title={copy.culture.title} accent={copy.culture.accent} />
          <div className="grid gap-4 md:grid-cols-3">
            {copy.culture.pillars.map((pillar) => (
              <article key={pillar.name} className="rounded-lg border border-[#2E2C2B] bg-[#141414]/90 p-6">
                <h3 className="font-display text-3xl uppercase tracking-wider text-[#E32935]">{pillar.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#A8A5A0]">{pillar.body}</p>
              </article>
            ))}
          </div>
          <p className="mt-6 text-base leading-relaxed text-[#C9C5C0]">{copy.culture.ritual}</p>
          <p className="mt-4 text-base leading-relaxed text-[#C9C5C0]">{copy.culture.symbols}</p>
        </section>
      </RevealOnScroll>

      <RevealOnScroll y={24}>
        <section id="bagan">
          <Heading kicker={copy.org.kicker} title={copy.org.title} accent={copy.org.accent} />
          <p className="mb-6 max-w-3xl text-sm leading-relaxed text-[#A8A5A0]">{copy.org.intro}</p>
          <ol className="mx-auto max-w-2xl space-y-3">
            {copy.org.roles.map((role, i) => (
              <li key={role.title} className={`rounded-lg border p-4 text-center ${i < 2 ? "border-[#A71924]/70 bg-[#A71924]/15" : "border-[#2E2C2B] bg-[#141414]/90"}`} style={{ marginInline: `${Math.min(i, 4) * 12}px` }}>
                <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-[#E32935]">{role.title}</p>
                <p className="font-display text-2xl uppercase tracking-wider text-[#F2F0EC]">{role.name}</p>
                <p className="mt-1 text-xs text-[#A8A5A0]">{role.note}</p>
              </li>
            ))}
          </ol>
        </section>
      </RevealOnScroll>

      <RevealOnScroll y={24}>
        <section>
          <Heading kicker={copy.system.kicker} title={copy.system.title} accent={copy.system.accent} />
          <div className="grid gap-4 md:grid-cols-3">
            {copy.system.cards.map((card) => (
              <article key={card.title} className="rounded-lg border border-[#2E2C2B] bg-[#141414]/90 p-6">
                <h3 className="font-display text-2xl uppercase tracking-wider text-[#F2F0EC]">{card.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#A8A5A0]">{card.body}</p>
              </article>
            ))}
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {[
              { href: "/portofolio/act", icon: Clapperboard, label: copy.nav.act },
              { href: "/portofolio/bloodline", icon: Images, label: copy.nav.bloodline },
              { href: "/hall-of-fame", icon: Trophy, label: copy.nav.hall },
            ].map((item) => (
              <Link key={item.href} href={item.href} className="group flex items-center justify-between rounded-lg border border-[#2E2C2B] bg-[#141414]/90 p-5 transition-colors hover:border-[#E32935]/70">
                <span className="flex items-center gap-3 font-display text-lg uppercase tracking-wider text-[#F2F0EC]">
                  <item.icon className="h-5 w-5 text-[#E32935]" aria-hidden="true" />{item.label}
                </span>
                <ArrowRight className="h-4 w-4 text-[#E32935] transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
      </RevealOnScroll>

      <RevealOnScroll y={24}>
        <section id="gabung">
          <Heading kicker={copy.join.kicker} title={copy.join.title} accent={copy.join.accent} />
          <div className="grid gap-4 lg:grid-cols-2">
            <article className="rounded-lg border border-[#2E2C2B] bg-[#141414]/90 p-6">
              <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[#A8A5A0]">
                {copy.join.steps.map((step) => <li key={step}>{step}</li>)}
              </ol>
              <Link href="/join" className="mt-5 inline-flex min-h-[48px] items-center gap-2 rounded bg-[#A71924] px-5 font-display text-sm uppercase tracking-[0.18em] text-[#F2F0EC] transition-colors hover:bg-[#E32935]">
                {copy.join.cta}<ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </article>
            <article className="flex flex-col items-center rounded-lg border border-[#A71924]/50 bg-[#141414]/90 p-6 text-center">
              <h3 className="font-display text-2xl uppercase tracking-wider text-[#F2F0EC]">{copy.join.discord}</h3>
              <p className="mt-2 text-sm text-[#A8A5A0]">{copy.join.discordHint}</p>
              <div className="mt-4 rounded-lg bg-[#F2EFE9] p-3">
                <Image src={discordQr} alt="QR Discord Community BRANGKAS 051" width={220} height={220} unoptimized />
              </div>
              <p className="mt-4 text-xs text-[#9E9A97]">{copy.join.discordClick}</p>
              <a href={DISCORD_INVITE_URL} target="_blank" rel="noreferrer" className="mt-1 break-all font-mono text-sm font-bold text-[#E32935] underline-offset-4 hover:underline">
                discord.gg/KMVa5WcXtR
              </a>
            </article>
          </div>
        </section>
      </RevealOnScroll>

      <RevealOnScroll y={24}>
        <PortfolioGuestbook initialEntries={guestbookEntries} />
      </RevealOnScroll>
    </main>
  );
}
