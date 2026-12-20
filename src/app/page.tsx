import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";

import { EmberCanvas } from "@/components/EmberCanvas";
import { IntroEmblem } from "@/components/IntroEmblem";
import { OfficialLogo } from "@/components/OfficialLogo";
import { PortfolioPortalCard } from "@/components/PortfolioPortalCard";
import { logError } from "@/lib/logger";
import { getMemberGateState } from "@/lib/member-gate-server";
import { claimPeriodFlipAttempt } from "@/lib/period-flip-throttle";
import { ensureCurrentPeriod } from "@/lib/period-service";
import {
  PORTAL_OG_IMAGE_URL,
  portfolioShareMetadata,
} from "@/lib/portfolio-og";

export const dynamic = "force-dynamic";

export const metadata: Metadata = portfolioShareMetadata(
  "/portofolio",
  PORTAL_OG_IMAGE_URL
);

/**
 * Portal Gerbang: first page of the site. Two choices only — MEMBER
 * (access-code gated treasury web) and PORTOFOLIO (public gang intro).
 * No QR/barcode here; the Discord QR lives inside the portfolio.
 */
export default async function PortalPage() {
  // Materialize the new weekly period (and apply member credit) on the
  // first portal visit after the flip, so it no longer waits for someone
  // to open the dashboard/member area. Throttled per process and never
  // allowed to break the public portal.
  if (claimPeriodFlipAttempt()) {
    await ensureCurrentPeriod().catch((error) =>
      logError("portal_period_flip_error", error)
    );
  }
  const gate = await getMemberGateState().catch(() => null);
  const gateActive = gate?.active ?? false;

  return (
    <div className="public051 relative min-h-screen overflow-x-clip">
      <IntroEmblem />
      <EmberCanvas />
      <main
        id="main-content"
        className="relative z-10 mx-auto flex min-h-screen w-full max-w-6xl flex-col items-center justify-center px-4 py-14 sm:px-6"
      >
        <OfficialLogo size="lg" withStage />
        <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.35em] text-[#E32935]">
          Sex Money Murder
        </p>
        <h1 className="mt-2 text-center font-display text-5xl font-bold uppercase tracking-[0.08em] text-[#F2F0EC] sm:text-7xl">
          Portal <span className="text-[#E32935]">051</span>
        </h1>
        <p className="mt-3 max-w-xl text-center text-sm text-[#A8A5A0]">
          Satu gerbang, dua jalan. Member masuk ke web brangkas dengan kode
          akses. Tamu dan calon Prospek lihat dulu portofolio keluarga.
        </p>

        <div className="mt-10 grid w-full max-w-3xl gap-4 sm:grid-cols-2">
          <Link
            href="/akses?next=%2Fbrangkas"
            className="group relative overflow-hidden rounded-lg border border-[#A71924]/70 bg-[#141414]/90 p-6 transition-colors hover:border-[#E32935] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E32935]"
          >
            <div
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(227,41,53,0.22),transparent_65%)]"
              aria-hidden="true"
            />
            <div className="relative">
              <span className="inline-flex items-center gap-2 rounded border border-[#A71924]/60 bg-[#A71924]/20 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-[#FF6B73]">
                <Lock className="h-3 w-3" aria-hidden="true" />
                {gateActive ? "Kode akses aktif" : "Kode belum diatur Owner"}
              </span>
              <h2 className="mt-4 font-display text-4xl font-bold uppercase tracking-[0.08em] text-[#F2F0EC]">
                Member
              </h2>
              <p className="mt-2 text-sm text-[#A8A5A0]">
                Web Brangkas 051: kas, setoran mingguan, kredit, standings,
                roster, dan aturan keluarga. Khusus member dengan kode akses.
              </p>
              <span className="mt-5 inline-flex items-center gap-2 font-display text-sm uppercase tracking-[0.18em] text-[#E32935]">
                Masuk Brangkas
                <ArrowRight
                  className="h-4 w-4 transition-transform group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </span>
            </div>
          </Link>

          <PortfolioPortalCard />
        </div>

      </main>
    </div>
  );
}
