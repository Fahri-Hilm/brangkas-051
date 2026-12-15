import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { EmberCanvas } from "@/components/EmberCanvas";
import { MemberCodeForm } from "@/components/MemberCodeForm";
import { OfficialLogo } from "@/components/OfficialLogo";
import { safeGateNextPath } from "@/lib/member-gate";
import { getMemberGateState } from "@/lib/member-gate-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kode Akses Member — BRANGKAS 051",
  description: "Masukkan kode akses member untuk membuka web Brangkas 051.",
};

export default async function AksesPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const nextPath = safeGateNextPath(params.next);
  const gate = await getMemberGateState().catch(() => null);

  return (
    <div className="public051 relative min-h-screen overflow-x-clip">
      <EmberCanvas />
      <main
        id="main-content"
        className="relative z-10 mx-auto flex min-h-screen w-full max-w-md flex-col items-center justify-center px-4 py-14"
      >
        <OfficialLogo size="lg" withStage />
        <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.35em] text-[#E32935]">
          Area Member
        </p>
        <h1 className="mt-2 text-center font-display text-4xl font-bold uppercase tracking-[0.08em] text-[#F2F0EC]">
          Kode Akses
        </h1>
        <p className="mb-8 mt-3 text-center text-sm text-[#A8A5A0]">
          Web Brangkas 051 khusus member keluarga. Masukkan kode akses untuk
          membuka kas, setoran, inventory, dan standings.
        </p>

        <MemberCodeForm gateActive={gate?.active ?? false} nextPath={nextPath} />

        <div className="mt-8 flex items-center gap-5 text-xs">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-display uppercase tracking-[0.18em] text-[#A8A5A0] hover:text-[#F2F0EC]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Portal
          </Link>
          <Link
            href="/portofolio"
            className="font-display uppercase tracking-[0.18em] text-[#A8A5A0] hover:text-[#F2F0EC]"
          >
            Portofolio
          </Link>
          <Link
            href="/dashboard"
            className="font-display uppercase tracking-[0.18em] text-[#A8A5A0] hover:text-[#F2F0EC]"
          >
            Login Bendahara
          </Link>
        </div>
      </main>
    </div>
  );
}
