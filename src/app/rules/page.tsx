import React from "react";
import { ShieldCheck, Award, Clock, Crosshair } from "lucide-react";
import { PublicNav } from "@/components/PublicNav";
import { RevealOnScroll, TextReveal } from "@/components/SceneMotion";
import {
  AMMO_OFFICIAL_PRICE,
  OFFICIAL_CONTRIBUTION_RULES,
  OFFICIAL_DEFAULT_HOOD_RANKS,
  XP_REWARDS,
} from "@/lib/rules";

export default function RulesPage() {
  return (
    <div className="min-h-screen bg-[#080808] text-[#F2F0EC] grain-overlay">
      <PublicNav />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-8">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#A71924]">
            OFFICIAL FAMILY REGULATIONS
          </p>
          <TextReveal
            as="h1"
            className="font-display text-3xl sm:text-4xl tracking-wider uppercase"
          >
            051 Contribution &amp; Rank Rules
          </TextReveal>
          <p className="mt-2 text-sm text-[#999999]">
            Setiap anggota aktif wajib memilih <strong>SATU</strong> metode
            setoran per minggu. Periode aktif berjalan Senin 00:00 WIB hingga
            Minggu 23:59 WIB.
          </p>
        </div>

        {/* 3 Official Methods */}
        <RevealOnScroll y={24} staggerChildren=".rule-method-card">
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rule-method-card rounded-lg bg-[#191919] red-accent-border card-interactive p-5">
            <p className="font-mono text-xs text-[#E32935] uppercase">
              Method A
            </p>
            <h2 className="font-display text-2xl tracking-wide uppercase mt-1">
              {OFFICIAL_CONTRIBUTION_RULES.DAUN_KANABIS.label}
            </h2>
            <p className="font-mono text-2xl font-bold mt-3">100 – 150</p>
            <p className="text-xs text-[#999999] mt-1">Weekly obligation</p>
          </div>

          <div className="rule-method-card rounded-lg bg-[#191919] red-accent-border card-interactive p-5">
            <p className="font-mono text-xs text-[#E32935] uppercase">
              Method B
            </p>
            <h2 className="font-display text-2xl tracking-wide uppercase mt-1">
              {OFFICIAL_CONTRIBUTION_RULES.MATERIAL.label}
            </h2>
            <p className="font-mono text-2xl font-bold mt-3">200 – 250</p>
            <p className="text-xs text-[#999999] mt-1">Weekly obligation</p>
          </div>

          <div className="rule-method-card rounded-lg bg-[#191919] red-accent-border card-interactive p-5">
            <p className="font-mono text-xs text-[#E32935] uppercase">
              Method C
            </p>
            <h2 className="font-display text-2xl tracking-wide uppercase mt-1">
              {OFFICIAL_CONTRIBUTION_RULES.UANG_IC.label}
            </h2>
            <p className="font-mono text-2xl font-bold mt-3">$25.000 IC</p>
            <p className="text-xs text-[#999999] mt-1">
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
                Official Ammunition Price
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
                Kevlar &amp; Other Equipment
              </h3>
            </div>
            <p className="text-sm text-[#999999]">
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
                XP Reward System
              </h3>
            </div>
            <div className="space-y-2.5 font-mono text-sm">
              <div className="flex justify-between rounded bg-[#191919] px-4 py-3">
                <span>Valid &amp; On Time</span>
                <span className="text-[#36B56B] font-bold">
                  +{XP_REWARDS.VALID_ON_TIME} XP
                </span>
              </div>
              <div className="flex justify-between rounded bg-[#191919] px-4 py-3">
                <span>Valid but Late</span>
                <span className="text-[#E4B94D] font-bold">
                  +{XP_REWARDS.VALID_LATE} XP
                </span>
              </div>
              <div className="flex justify-between rounded bg-[#191919] px-4 py-3">
                <span>No / Invalid Contribution</span>
                <span className="text-[#D94B4B] font-bold">0 XP</span>
              </div>
            </div>
          </section>

          <section className="rounded-lg bg-[#111111] metal-border p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <Award className="h-5 w-5 text-[#E4B94D]" />
              <h3 className="font-display text-xl tracking-wider uppercase">
                Official Hood Ranks
              </h3>
            </div>
            <ol className="space-y-2 font-mono text-sm">
              {OFFICIAL_DEFAULT_HOOD_RANKS.map((r) => (
                <li
                  key={r.order}
                  className="flex items-center justify-between rounded bg-[#191919] px-4 py-2.5"
                >
                  <span>
                    {r.order}. {r.name}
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
      </main>
    </div>
  );
}
