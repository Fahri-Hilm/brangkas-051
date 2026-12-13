import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicNav } from "@/components/PublicNav";
import { OfficialLogo } from "@/components/OfficialLogo";

export const metadata: Metadata = {
  title: "404 — Halaman Tidak Ditemukan | BRANGKAS 051",
  description: "Halaman yang dicari tidak ada di brankas 051.",
};

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E32935] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D0D0D]";

export default function NotFound() {
  return (
    <div className="public051 min-h-screen">
      <PublicNav />
      <main
        id="main-content"
        className="mx-auto flex max-w-7xl flex-col items-center px-4 py-16 pb-24 text-center lg:pb-16 sm:px-6"
      >
        <OfficialLogo size="lg" withStage />
        <p className="mt-8 font-mono text-xs uppercase tracking-[0.25em] text-[#FF6B73]">
          404 — Di Luar Wilayah 051
        </p>
        <h1 className="mt-3 font-display text-4xl font-bold uppercase tracking-wide text-[#F2EFE9] sm:text-5xl">
          Halaman Tidak <span className="text-[#E32935]">Ditemukan</span>
        </h1>
        <p className="mt-4 max-w-md text-sm leading-relaxed text-[#9E9A97]">
          Alamat yang kamu tuju tidak terdaftar di buku kas brankas. Periksa
          lagi tautannya, atau kembali ke jalur yang benar.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className={`inline-flex min-h-[44px] items-center rounded bg-[#A71924] px-5 py-2.5 font-display text-sm uppercase tracking-[0.14em] text-[#F2F0EC] transition-colors hover:bg-[#E32935] ${FOCUS_RING}`}
          >
            Ke Beranda
          </Link>
          <Link
            href="/dashboard"
            className={`inline-flex min-h-[44px] items-center rounded border border-white/15 bg-[#191919] px-5 py-2.5 font-display text-sm uppercase tracking-[0.14em] text-[#F2F0EC] transition-colors hover:border-[#A71924] ${FOCUS_RING}`}
          >
            Ke Dashboard
          </Link>
        </div>
      </main>
    </div>
  );
}
