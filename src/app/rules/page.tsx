import React from "react";
import Link from "next/link";
import { ShieldCheck, Award, Clock, Crosshair, Flame } from "lucide-react";
import { PublicNav } from "@/components/PublicNav";
import { Magnetic, RevealOnScroll } from "@/components/SceneMotion";
import { PublicPageHero } from "@/components/PublicPageHero";
import { enforceMemberGatePage } from "@/lib/member-gate-server";
import { rankDisplayLabel } from "@/lib/rank-labels";
import {
  AMMO_OFFICIAL_PRICE,
  OFFICIAL_CONTRIBUTION_RULES,
  OFFICIAL_DEFAULT_HOOD_RANKS,
  XP_REWARDS,
} from "@/lib/rules";

export default async function RulesPage() {
  await enforceMemberGatePage("/rules");
  return (
    <div className="public051 min-h-screen">
      <PublicNav />
      <main id="main-content" className="mx-auto max-w-6xl px-4 py-8 pb-24 lg:pb-10 sm:px-6 space-y-8">
        <PublicPageHero
          kicker="Peraturan Resmi Keluarga"
          title="Aturan"
          accent="051"
          description="Setiap anggota aktif wajib memilih SATU metode setoran per minggu. Periode berjalan Jumat 00:00 WIB hingga Kamis 23:59 WIB. Setor lebih dari kuota? Kelebihannya jadi kredit dan minggu depan auto lunas, tanpa batas atas."
        />

        {/* 3 Official Methods */}
        <RevealOnScroll y={24} staggerChildren=".rule-method-card">
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rule-method-card rounded-lg bg-[#191919] red-accent-border card-interactive p-5">
            <p className="font-mono text-xs text-[#E32935] uppercase">
              Metode 01
            </p>
            <h2 className="font-display text-2xl tracking-wide uppercase mt-1">
              {OFFICIAL_CONTRIBUTION_RULES.DAUN_KANABIS.label}
            </h2>
            <p className="font-mono text-3xl font-bold mt-3">{OFFICIAL_CONTRIBUTION_RULES.DAUN_KANABIS.min}+ <span className="text-sm text-[#9E9A97]">{OFFICIAL_CONTRIBUTION_RULES.DAUN_KANABIS.unit}</span></p>
            <p className="text-xs text-[#B8B3AE] mt-1">Kewajiban mingguan</p>
          </div>

          <div className="rule-method-card rounded-lg bg-[#191919] red-accent-border card-interactive p-5">
            <p className="font-mono text-xs text-[#E32935] uppercase">
              Metode 02
            </p>
            <h2 className="font-display text-2xl tracking-wide uppercase mt-1">
              {OFFICIAL_CONTRIBUTION_RULES.MATERIAL.label}
            </h2>
            <p className="font-mono text-3xl font-bold mt-3">{OFFICIAL_CONTRIBUTION_RULES.MATERIAL.min}+ <span className="text-sm text-[#9E9A97]">{OFFICIAL_CONTRIBUTION_RULES.MATERIAL.unit}</span></p>
            <p className="text-xs text-[#B8B3AE] mt-1">Kewajiban mingguan</p>
          </div>

          <div className="rule-method-card rounded-lg bg-[#191919] red-accent-border card-interactive p-5">
            <p className="font-mono text-xs text-[#E32935] uppercase">
              Metode 03
            </p>
            <h2 className="font-display text-2xl tracking-wide uppercase mt-1">
              {OFFICIAL_CONTRIBUTION_RULES.UANG_IC.label}
            </h2>
            <p className="font-mono text-3xl font-bold mt-3">${OFFICIAL_CONTRIBUTION_RULES.UANG_IC.min.toLocaleString("id-ID")}+ IC</p>
            <p className="text-xs text-[#B8B3AE] mt-1">
              Alternatif apabila tidak menyetor barang
            </p>
          </div>
        </section>
        </RevealOnScroll>

        {/* Ammunition & Equipment */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-lg bg-[#111111] metal-border p-5">
            <div className="flex items-center gap-2 mb-2">
              <Crosshair className="h-4 w-4 text-[#A71924]" />
              <h3 className="font-display text-lg tracking-wider uppercase">
                Harga Resmi Amunisi
              </h3>
            </div>
            <p className="font-mono text-xl font-bold text-[#F2F0EC]">
              {AMMO_OFFICIAL_PRICE.label}
            </p>
          </div>

          <div className="rounded-lg bg-[#111111] metal-border p-5">
            <div className="flex items-center gap-2 mb-2">
              <ShieldCheck className="h-4 w-4 text-[#A71924]" />
              <h3 className="font-display text-lg tracking-wider uppercase">
                Kevlar &amp; Perlengkapan Lain
              </h3>
            </div>
            <p className="text-sm text-[#B8B3AE]">
              Informasi menyusul sesuai ketetapan resmi Owner.
            </p>
          </div>
        </section>

        {/* XP System & Hood Ranks */}
        <RevealOnScroll y={24} delayMs={80}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <section className="rounded-lg bg-[#111111] metal-border p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <Clock className="h-5 w-5 text-[#E32935]" />
              <h3 className="font-display text-xl tracking-wider uppercase">
                Sistem XP
              </h3>
            </div>
            <div className="space-y-2.5 font-mono text-sm">
              <div className="flex justify-between rounded bg-[#191919] px-4 py-3">
                <span>Valid &amp; Tepat Waktu</span>
                <span className="text-[#36B56B] font-bold">
                  +{XP_REWARDS.VALID_ON_TIME} XP
                </span>
              </div>
              <div className="flex justify-between rounded bg-[#191919] px-4 py-3">
                <span>Valid tapi Terlambat</span>
                <span className="text-[#E4B94D] font-bold">
                  +{XP_REWARDS.VALID_LATE} XP
                </span>
              </div>
              <div className="flex justify-between rounded bg-[#191919] px-4 py-3">
                <span>Tidak Setor / Tidak Valid</span>
                <span className="text-[#D94B4B] font-bold">0 XP</span>
              </div>
            </div>
          </section>

          <section className="rounded-lg bg-[#111111] metal-border p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <Award className="h-5 w-5 text-[#E4B94D]" />
              <h3 className="font-display text-xl tracking-wider uppercase">
                Tangga Pangkat Resmi
              </h3>
            </div>
            <ol className="space-y-2 font-mono text-sm">
              {[...OFFICIAL_DEFAULT_HOOD_RANKS].reverse().map((r) => (
                <li
                  key={r.order}
                  className="flex items-center justify-between rounded bg-[#191919] px-4 py-2.5"
                >
                  <span className="flex items-center gap-3">
                    <span className="font-display text-2xl font-bold text-[#524E4C]">
                      {String(r.order).padStart(2, "0")}
                    </span>
                    <span className="font-display text-base uppercase tracking-wide">
                      {rankDisplayLabel(r.name)}
                    </span>
                  </span>
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: r.badgeColor }}
                  />
                </li>
              ))}
            </ol>
          </section>
        </div>
        </RevealOnScroll>

        <RevealOnScroll y={24}>
          <section className="rounded-lg border border-[#2E2C2B] bg-[#141414] p-5 sm:p-6">
            <h2 className="font-display text-2xl uppercase tracking-wide">
              Linimasa Periode
            </h2>
            <ol className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["JUMAT 00:00", "Periode Dibuka", "Setoran minggu baru mulai dicatat."],
                ["RABU 23:59", "Peringatan H-24", "Bendahara mengingatkan yang belum setor."],
                ["KAMIS 18:00", "Siaga Akhir H-6", "Kesempatan terakhir sebelum tutup buku."],
                ["KAMIS 23:59", "Tutup Buku", "Periode dikunci, streak dihitung."],
              ].map(([when, what, note], i) => (
                <li
                  key={when}
                  className="pub-diagonal relative rounded-lg border border-[#2E2C2B] bg-[#191919] p-4"
                >
                  <span className="font-display absolute right-3 top-2 text-4xl font-bold text-[#2E2C2B]">
                    {i + 1}
                  </span>
                  <p className="font-mono text-xs font-bold text-[#FF6B73]">{when} WIB</p>
                  <p className="font-display mt-1 text-lg uppercase tracking-wide">{what}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#9E9A97]">{note}</p>
                </li>
              ))}
            </ol>
          </section>
        </RevealOnScroll>

        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-[#2E2C2B] bg-[#141414] p-5 sm:p-6">
            <h2 className="font-display flex items-center gap-2 text-xl uppercase tracking-wide">
              <Flame className="h-5 w-5 text-[#F59E0B]" aria-hidden="true" />
              Aturan Streak
            </h2>
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-[#9E9A97]">
              <li>Streak naik setiap periode dengan setoran terverifikasi.</li>
              <li>
                Periode yang terlewat tanpa setoran valid mereset streak saat
                periode ditutup, kecuali pengaturan keluarga menyatakan setoran
                terlambat tetap menjaga streak.
              </li>
              <li>XP tetap mengikuti tabel di atas: tepat waktu lebih besar dari terlambat.</li>
            </ul>
          </div>
          <div className="rounded-lg border border-[#2E2C2B] bg-[#141414] p-5 sm:p-6">
            <h2 className="font-display text-xl uppercase tracking-wide">Tanya Jawab</h2>
            <div className="mt-3 space-y-2">
              {[
                [
                  "Boleh menggabungkan dua metode?",
                  "Tidak. Satu member, satu metode per periode, sesuai kuota metode yang dipilih.",
                ],
                [
                  "Kenapa stok ammo dan kevlar disembunyikan?",
                  "War Mode: jumlah perlengkapan sensitif hanya untuk bendahara, bukan konsumsi publik atau rival.",
                ],
                [
                  "Bagaimana cara jadi prospek?",
                  "Hubungi pengurus keluarga di kota. Prospek mengikuti aturan setoran yang sama sejak periode pertama.",
                ],
              ].map(([q, a]) => (
                <details
                  key={q}
                  className="rounded border border-[#2E2C2B] bg-[#191919] px-4 py-3"
                >
                  <summary className="cursor-pointer text-sm font-semibold text-[#F2EFE9]">
                    {q}
                  </summary>
                  <p className="mt-2 text-sm leading-relaxed text-[#9E9A97]">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="pub-hero pub-diagonal relative overflow-hidden rounded-lg p-8 text-center sm:p-12">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-[#FF6B73]">
            Rekrutmen Prospek
          </p>
          <h2 className="font-display mx-auto mt-2 max-w-2xl text-4xl font-bold uppercase leading-none sm:text-6xl">
            Siap Jadi Bagian <span className="pub-outline-text">051?</span>
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-[#9E9A97]">
            Satu keluarga, satu tanggung jawab, satu identitas. Pelajari
            roster-nya, lalu temui pengurus di kota.
          </p>
          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Magnetic strength={0.2}>
              <Link
                href="/members"
                className="inline-flex min-h-[48px] items-center rounded bg-[#A71924] px-6 py-3 font-display text-sm uppercase tracking-[0.16em] text-[#F2EFE9] transition-colors hover:bg-[#E32935]"
              >
                Lihat Roster
              </Link>
            </Magnetic>
            <Magnetic strength={0.2}>
              <Link
                href="/contributions"
                className="inline-flex min-h-[48px] items-center rounded border border-[#524E4C] bg-[#191919] px-6 py-3 font-display text-sm uppercase tracking-[0.16em] text-[#F2EFE9] transition-colors hover:border-[#E32935]"
              >
                Papan Setoran
              </Link>
            </Magnetic>
          </div>
        </section>
      </main>
    </div>
  );
}
