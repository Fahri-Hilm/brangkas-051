"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { OfficialLogo } from "./OfficialLogo";

interface ErrorStateProps {
  error: unknown;
  retry: () => void;
  /** true bila dirender di dalam shell dashboard (tanpa tinggi layar penuh). */
  embedded?: boolean;
}

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E32935] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D0D0D]";

/** Layar galat 051 bersama untuk error.tsx root & dashboard. */
export function ErrorState({ error, retry, embedded = false }: ErrorStateProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest =
    error instanceof Error && "digest" in error
      ? String((error as { digest?: unknown }).digest ?? "")
      : "";

  return (
    <div
      className={
        embedded
          ? "flex flex-col items-center px-4 py-16 text-center"
          : "public051 flex min-h-[70vh] flex-col items-center justify-center px-4 py-16 text-center"
      }
    >
      <OfficialLogo size="lg" withStage />
      <p className="mt-8 font-mono text-xs uppercase tracking-[0.25em] text-[#FF6B73]">
        Brankas Terkunci — Galat Sistem
      </p>
      <h1 className="mt-3 font-display text-4xl font-bold uppercase tracking-wide text-[#F2EFE9] sm:text-5xl">
        Terjadi <span className="text-[#E32935]">Kesalahan</span>
      </h1>
      <p className="mt-4 max-w-md text-sm leading-relaxed text-[#9E9A97]">
        Data brankas gagal dimuat. Coba lagi sebentar lagi — setoran dan stok
        yang sudah tercatat tidak hilang.
      </p>
      {digest && (
        <p className="mt-3 font-mono text-[11px] text-[#9E9A97]">
          Kode galat: {digest}
        </p>
      )}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => retry()}
          className={`inline-flex min-h-[44px] items-center rounded bg-[#A71924] px-5 py-2.5 font-display text-sm uppercase tracking-[0.14em] text-[#F2F0EC] transition-colors hover:bg-[#E32935] ${FOCUS_RING}`}
        >
          Coba Lagi
        </button>
        <Link
          href="/"
          className={`inline-flex min-h-[44px] items-center rounded border border-white/15 bg-[#191919] px-5 py-2.5 font-display text-sm uppercase tracking-[0.14em] text-[#F2F0EC] transition-colors hover:border-[#A71924] ${FOCUS_RING}`}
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
    </div>
  );
}
