import React from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import QRCode from "qrcode";
import {
  ArrowRight,
  Award,
  Clock,
  Cpu,
  Flame,
  Lock,
  Package,
  ScanLine,
  ShieldCheck,
  Trophy,
  Users,
} from "lucide-react";

import { EmberCanvas } from "@/components/EmberCanvas";
import { OfficialLogo } from "@/components/OfficialLogo";
import { PublicNav } from "@/components/PublicNav";
import { RevealOnScroll } from "@/components/SceneMotion";
import { prisma } from "@/lib/prisma";
import { OFFICIAL_DEFAULT_HOOD_RANKS } from "@/lib/rules";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Portofolio — BRANGKAS 051 Sex Money Murder",
  description:
    "Perkenalan geng BRANGKAS 051: sistem brangkas, scanner MoonLoader Averon, War Room, Hall of Fame, dan cara gabung jadi Prospek.",
};

const DISCORD_INVITE_URL = "https://discord.gg/KMVa5WcXtR";

async function loadSafeStats() {
  try {
    const [activeMembers, appliedScans] = await Promise.all([
      prisma.member.count({ where: { status: "ACTIVE" } }),
      prisma.vaultScan.count({ where: { status: "APPLIED" } }).catch(() => 0),
    ]);
    return { activeMembers, appliedScans };
  } catch {
    return { activeMembers: 0, appliedScans: 0 };
  }
}

function SectionHeading({
  kicker,
  title,
  accent,
}: {
  kicker: string;
  title: string;
  accent: string;
}) {
  return (
    <div className="mb-6">
      <p className="font-mono text-[11px] uppercase tracking-[0.35em] text-[#E32935]">
        {kicker}
      </p>
      <h2 className="mt-1 font-display text-3xl font-bold uppercase tracking-[0.06em] text-[#F2F0EC] sm:text-4xl">
        {title} <span className="text-[#E32935]">{accent}</span>
      </h2>
    </div>
  );
}

/**
 * Public portfolio: everything built for the gang, presented for guests and
 * recruits. Safe aggregates only — no sensitive stock quantities, no exact
 * cash, no dirty money, no weapons. The Discord Community QR lives here
 * (never on the portal), with a clickable link fallback.
 */
export default async function PortofolioPage() {
  const [stats, discordQr] = await Promise.all([
    loadSafeStats(),
    QRCode.toDataURL(DISCORD_INVITE_URL, {
      width: 480,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#0D0D0D", light: "#F2EFE9" },
    }),
  ]);

  return (
    <div className="public051 relative min-h-screen overflow-x-clip">
      <EmberCanvas />
      <PublicNav variant="portofolio" />
      <main
        id="main-content"
        className="relative z-10 mx-auto w-full max-w-6xl space-y-20 px-4 py-12 pb-20 sm:px-6"
      >
        {/* HERO */}
        <section className="flex flex-col items-center text-center">
          <OfficialLogo size="hero" withStage />
          <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.35em] text-[#E32935]">
            Portofolio Keluarga
          </p>
          <h1 className="mt-2 font-display text-5xl font-bold uppercase tracking-[0.06em] text-[#F2F0EC] sm:text-7xl">
            Sex Money <span className="text-[#E32935]">Murder</span>
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#A8A5A0] sm:text-base">
            BRANGKAS 051 bukan sekadar geng — ini keluarga dengan brangkas
            digital sendiri. Setoran mingguan tercatat, stok terpantau,
            kontribusi diakui. Semua rapi, semua terukur, semua untuk
            keluarga.
          </p>
          <div className="mt-8 grid w-full max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Member aktif", String(stats.activeMembers)],
              ["Periode setoran", "Jumat–Kamis"],
              ["Scan brangkas", String(stats.appliedScans)],
              ["War Room", "Aktif"],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-lg border border-[#2E2C2B] bg-[#141414]/90 p-4"
              >
                <p className="font-display text-2xl font-bold text-[#F2F0EC]">
                  {value}
                </p>
                <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.2em] text-[#9E9A97]">
                  {label}
                </p>
              </div>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href="/join"
              className="inline-flex min-h-[52px] items-center gap-2 rounded bg-[#A71924] px-6 font-display text-base uppercase tracking-[0.18em] text-[#F2F0EC] transition-colors hover:bg-[#E32935]"
            >
              Gabung Jadi Prospek
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <a
              href={DISCORD_INVITE_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[52px] items-center gap-2 rounded border border-white/20 bg-[#141414] px-6 font-display text-base uppercase tracking-[0.18em] text-[#F2F0EC] transition-colors hover:border-[#E32935]"
            >
              Discord Community
            </a>
          </div>
        </section>

        {/* IDENTITAS & RANK */}
        <RevealOnScroll y={24}>
          <section>
            <SectionHeading kicker="Identitas" title="Rank &" accent="Street ID" />
            <p className="mb-6 max-w-3xl text-sm leading-relaxed text-[#A8A5A0]">
              Setiap member punya Street ID holografik dan tangga rank resmi.
              XP naik dari setoran terverifikasi dan streak mingguan
              Jumat–Kamis yang tidak putus. Ambang promosi ditentukan Ketua —
              yang pasti, konsistensi yang bicara.
            </p>
            <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {OFFICIAL_DEFAULT_HOOD_RANKS.map((rank) => (
                <li
                  key={rank.order}
                  className="flex items-center gap-4 rounded-lg border border-[#2E2C2B] bg-[#141414]/90 p-4"
                >
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded font-display text-lg font-bold text-[#0D0D0D]"
                    style={{ backgroundColor: rank.badgeColor }}
                  >
                    {rank.order}
                  </span>
                  <div>
                    <p className="font-display text-xl uppercase tracking-wider text-[#F2F0EC]">
                      {rank.name}
                    </p>
                    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#9E9A97]">
                      Rank {rank.order} dari {OFFICIAL_DEFAULT_HOOD_RANKS.length}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </RevealOnScroll>

        {/* SISTEM BRANGKAS */}
        <RevealOnScroll y={24}>
          <section>
            <SectionHeading kicker="Sistem" title="Brangkas" accent="Digital" />
            <div className="grid gap-4 md:grid-cols-3">
              {[
                {
                  icon: Package,
                  title: "Setoran Mingguan",
                  body: "Satu metode per minggu: Daun Kanabis, Material, atau Uang IC. Periode Jumat 00:00 sampai Kamis 23:59 WIB, lengkap dengan bukti setoran dan review bendahara.",
                },
                {
                  icon: Clock,
                  title: "Mode Tutup Buku",
                  body: "H-24 dan H-6 sebelum deadline, web berubah mode: hitung mundur besar dan daftar member yang belum setor, biar tidak ada yang ketinggalan.",
                },
                {
                  icon: ShieldCheck,
                  title: "War Mode",
                  body: "Stok sensitif tidak pernah tampil ke publik. Area member terkunci kode akses yang diatur Owner, dan setiap perubahan tercatat audit.",
                },
              ].map((card) => (
                <article
                  key={card.title}
                  className="rounded-lg border border-[#2E2C2B] bg-[#141414]/90 p-6"
                >
                  <card.icon className="h-6 w-6 text-[#E32935]" aria-hidden="true" />
                  <h3 className="mt-3 font-display text-2xl uppercase tracking-wider text-[#F2F0EC]">
                    {card.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#A8A5A0]">
                    {card.body}
                  </p>
                </article>
              ))}
            </div>
          </section>
        </RevealOnScroll>

        {/* TEKNOLOGI */}
        <RevealOnScroll y={24}>
          <section>
            <SectionHeading kicker="Teknologi 051" title="Scanner &" accent="War Room" />
            <div className="grid gap-4 md:grid-cols-2">
              <article className="rounded-lg border border-[#A71924]/50 bg-[#141414]/90 p-6">
                <ScanLine className="h-6 w-6 text-[#E32935]" aria-hidden="true" />
                <h3 className="mt-3 font-display text-2xl uppercase tracking-wider text-[#F2F0EC]">
                  MoonLoader Averon
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#A8A5A0]">
                  Bendahara membuka lemari, holster, saldo, dan logs brangkas
                  in-game di Averon Roleplay — script MoonLoader membaca
                  dialognya dan menyinkronkan stok, kas, dan riwayat mutasi ke
                  website secara otomatis dengan pengaman anti-dobel dan
                  review untuk perubahan mencurigakan.
                </p>
              </article>
              <article className="rounded-lg border border-[#2E2C2B] bg-[#141414]/90 p-6">
                <Cpu className="h-6 w-6 text-[#E32935]" aria-hidden="true" />
                <h3 className="mt-3 font-display text-2xl uppercase tracking-wider text-[#F2F0EC]">
                  War Room Data
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#A8A5A0]">
                  Tren kas dan stok antar-scan, skor kesehatan brangkas, alert
                  cerdas saat stok anjlok, heatmap aktivitas, dan leaderboard
                  kontributor — bendahara mengambil keputusan dari data, bukan
                  tebakan.
                </p>
              </article>
            </div>
          </section>
        </RevealOnScroll>

        {/* PENCAPAIAN */}
        <RevealOnScroll y={24}>
          <section>
            <SectionHeading kicker="Pencapaian" title="Hall of" accent="Fame" />
            <div className="grid gap-4 sm:grid-cols-3">
              {[
                {
                  href: "/hall-of-fame",
                  icon: Trophy,
                  title: "Hall of Fame",
                  body: "Podium XP tertinggi dan dinding rekor keluarga.",
                },
                {
                  href: "/showcase",
                  icon: Flame,
                  title: "Showcase",
                  body: "Indeks pertumbuhan kas dan kontributor teraktif, tanpa angka sensitif.",
                },
                {
                  href: "/poster",
                  icon: Award,
                  title: "Poster 051",
                  body: "Poster rekrutmen siap cetak dengan QR ke portal keluarga.",
                },
              ].map((card) => (
                <Link
                  key={card.href}
                  href={card.href}
                  className="group rounded-lg border border-[#2E2C2B] bg-[#141414]/90 p-6 transition-colors hover:border-[#E32935]/70"
                >
                  <card.icon className="h-6 w-6 text-[#E32935]" aria-hidden="true" />
                  <h3 className="mt-3 font-display text-2xl uppercase tracking-wider text-[#F2F0EC]">
                    {card.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#A8A5A0]">
                    {card.body}
                  </p>
                  <span className="mt-4 inline-flex items-center gap-2 font-display text-xs uppercase tracking-[0.18em] text-[#E32935]">
                    Buka
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </span>
                </Link>
              ))}
            </div>
            <p className="mt-4 flex items-center gap-2 text-xs text-[#9E9A97]">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Badge pencapaian dan streak member tampil di profil Street ID area
              member.
            </p>
          </section>
        </RevealOnScroll>

        {/* GABUNG & DISCORD */}
        <RevealOnScroll y={24}>
          <section>
            <SectionHeading kicker="Rekrutmen" title="Gabung &" accent="Discord" />
            <div className="grid gap-4 lg:grid-cols-2">
              <article className="rounded-lg border border-[#2E2C2B] bg-[#141414]/90 p-6">
                <Users className="h-6 w-6 text-[#E32935]" aria-hidden="true" />
                <h3 className="mt-3 font-display text-2xl uppercase tracking-wider text-[#F2F0EC]">
                  Jadi Prospek
                </h3>
                <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[#A8A5A0]">
                  <li>Isi formulir lamaran Prospek di halaman Gabung.</li>
                  <li>Bendahara dan Ketua meninjau lamaranmu di dashboard.</li>
                  <li>Lolos seleksi, kamu masuk roster dan mulai streak setoran.</li>
                  <li>Naik rank dari Prospek sampai dipercaya keluarga.</li>
                </ol>
                <Link
                  href="/join"
                  className="mt-5 inline-flex min-h-[48px] items-center gap-2 rounded bg-[#A71924] px-5 font-display text-sm uppercase tracking-[0.18em] text-[#F2F0EC] transition-colors hover:bg-[#E32935]"
                >
                  Isi Formulir Gabung
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </article>

              <article className="flex flex-col items-center rounded-lg border border-[#A71924]/50 bg-[#141414]/90 p-6 text-center">
                <h3 className="font-display text-2xl uppercase tracking-wider text-[#F2F0EC]">
                  Discord Community
                </h3>
                <p className="mt-2 text-sm text-[#A8A5A0]">
                  Scan QR dari HP untuk masuk Discord Community 051.
                </p>
                <div className="mt-4 rounded-lg bg-[#F2EFE9] p-3">
                  <Image
                    src={discordQr}
                    alt="QR Discord Community BRANGKAS 051"
                    width={220}
                    height={220}
                    unoptimized
                  />
                </div>
                <p className="mt-4 text-xs text-[#9E9A97]">
                  Tidak bisa scan? Klik link-nya:
                </p>
                <a
                  href={DISCORD_INVITE_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 break-all font-mono text-sm font-bold text-[#E32935] underline-offset-4 hover:underline"
                >
                  discord.gg/KMVa5WcXtR
                </a>
              </article>
            </div>
          </section>
        </RevealOnScroll>
      </main>
    </div>
  );
}
