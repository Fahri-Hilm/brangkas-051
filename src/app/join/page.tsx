import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, ShieldCheck } from "lucide-react";
import { PublicNav } from "@/components/PublicNav";
import { PublicPageHero } from "@/components/PublicPageHero";
import { JoinForm } from "@/components/JoinForm";
import {
  OFFICIAL_CONTRIBUTION_RULES,
  OFFICIAL_DEFAULT_HOOD_RANKS,
  XP_REWARDS,
} from "@/lib/rules";

export const metadata: Metadata = {
  title: "Rekrutmen Prospek",
  description:
    "Lamar jadi prospek BRANGKAS 051 — Sex Money Murder. Satu keluarga, satu tanggung jawab, satu identitas.",
};

export default function JoinPage() {
  const prospekRank = OFFICIAL_DEFAULT_HOOD_RANKS[0];

  return (
    <div className="public051 min-h-screen">
      <PublicNav variant="portofolio" />
      <main
        id="main-content"
        className="mx-auto max-w-6xl space-y-8 px-4 py-8 pb-24 sm:px-6 lg:pb-10"
      >
        <PublicPageHero
          kicker="Rekrutmen Prospek"
          title="Gabung"
          accent="051"
          description="Mulai dari pangkat Prospek, buktikan konsistensimu lewat setoran mingguan, lalu naik tangga pangkat keluarga. Isi lamaran di bawah — pratinjau Street ID-mu terbentuk sambil kamu mengetik."
        />

        {/* Requirements from the real rules constants (lib/rules) */}
        <section aria-labelledby="join-requirements">
          <h2
            id="join-requirements"
            className="font-display text-2xl uppercase tracking-wide text-[#F2EFE9]"
          >
            Syarat &amp; Kewajiban Prospek
          </h2>
          <p className="mt-1 flex items-center gap-2 text-sm text-[#9E9A97]">
            <CalendarClock
              className="h-4 w-4 shrink-0 text-[#E32935]"
              aria-hidden="true"
            />
            Setiap anggota aktif — termasuk prospek sejak periode pertama —
            wajib memilih SATU metode setoran per minggu, periode Jumat 00:00
            WIB hingga Kamis 23:59 WIB.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-lg bg-[#191919] red-accent-border p-5">
              <p className="font-mono text-xs uppercase text-[#E32935]">
                Metode 01
              </p>
              <h3 className="font-display mt-1 text-2xl uppercase tracking-wide">
                {OFFICIAL_CONTRIBUTION_RULES.DAUN_KANABIS.label}
              </h3>
              <p className="mt-3 font-mono text-3xl font-bold">
                {OFFICIAL_CONTRIBUTION_RULES.DAUN_KANABIS.min} –{" "}
                {OFFICIAL_CONTRIBUTION_RULES.DAUN_KANABIS.max}{" "}
                <span className="text-sm text-[#9E9A97]">
                  {OFFICIAL_CONTRIBUTION_RULES.DAUN_KANABIS.unit}
                </span>
              </p>
              <p className="mt-1 text-xs text-[#B8B3AE]">
                Kewajiban mingguan
              </p>
            </div>
            <div className="rounded-lg bg-[#191919] red-accent-border p-5">
              <p className="font-mono text-xs uppercase text-[#E32935]">
                Metode 02
              </p>
              <h3 className="font-display mt-1 text-2xl uppercase tracking-wide">
                {OFFICIAL_CONTRIBUTION_RULES.MATERIAL.label}
              </h3>
              <p className="mt-3 font-mono text-3xl font-bold">
                {OFFICIAL_CONTRIBUTION_RULES.MATERIAL.min} –{" "}
                {OFFICIAL_CONTRIBUTION_RULES.MATERIAL.max}{" "}
                <span className="text-sm text-[#9E9A97]">
                  {OFFICIAL_CONTRIBUTION_RULES.MATERIAL.unit}
                </span>
              </p>
              <p className="mt-1 text-xs text-[#B8B3AE]">
                Kewajiban mingguan
              </p>
            </div>
            <div className="rounded-lg bg-[#191919] red-accent-border p-5">
              <p className="font-mono text-xs uppercase text-[#E32935]">
                Metode 03
              </p>
              <h3 className="font-display mt-1 text-2xl uppercase tracking-wide">
                {OFFICIAL_CONTRIBUTION_RULES.UANG_IC.label}
              </h3>
              <p className="mt-3 font-mono text-3xl font-bold">
                $
                {OFFICIAL_CONTRIBUTION_RULES.UANG_IC.min.toLocaleString(
                  "id-ID"
                )}{" "}
                IC
              </p>
              <p className="mt-1 text-xs text-[#B8B3AE]">
                Alternatif apabila tidak menyetor barang
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-[#2E2C2B] bg-[#111111] p-5">
              <h3 className="font-display flex items-center gap-2 text-lg uppercase tracking-wider">
                <ShieldCheck
                  className="h-4 w-4 text-[#A71924]"
                  aria-hidden="true"
                />
                Mulai dari {prospekRank.name}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#9E9A97]">
                Semua rekrutan masuk sebagai {prospekRank.name} (pangkat{" "}
                {String(prospekRank.order).padStart(2, "0")} dari{" "}
                {OFFICIAL_DEFAULT_HOOD_RANKS.length}). Setoran valid tepat
                waktu memberi +{XP_REWARDS.VALID_ON_TIME} XP, terlambat +
                {XP_REWARDS.VALID_LATE} XP — konsistensi itulah jalan naik
                pangkat.
              </p>
            </div>
            <div className="rounded-lg border border-[#2E2C2B] bg-[#111111] p-5">
              <h3 className="font-display text-lg uppercase tracking-wider">
                Baca Aturan Lengkapnya
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#9E9A97]">
                Kuota, streak, harga amunisi, dan tangga pangkat resmi ada di
                halaman aturan. Lamar hanya kalau kamu siap menjalankannya.
              </p>
              <Link
                href="/rules"
                className="mt-3 inline-flex min-h-[44px] items-center rounded border border-[#524E4C] bg-[#191919] px-5 py-2.5 font-display text-xs uppercase tracking-[0.16em] text-[#F2EFE9] transition-colors hover:border-[#E32935]"
              >
                Aturan 051
              </Link>
            </div>
          </div>
        </section>

        <JoinForm />
      </main>
    </div>
  );
}
