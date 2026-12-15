"use client";

import React, { useEffect, useState } from "react";
import { Download, Printer } from "lucide-react";
import { Magnetic, TextReveal } from "@/components/SceneMotion";
import { ReportsCharts } from "@/components/ReportsCharts";

const EXPORT_TYPES = [
  {
    type: "contributions",
    title: "Weekly & Historical Contributions",
    desc: "All recorded member contributions, verification status, and timestamps.",
  },
  {
    type: "inventory",
    title: "Inventory Stock Movements",
    desc: "Complete IN, OUT, and ADJUSTMENT ledger with responsible users.",
  },
  {
    type: "financial",
    title: "Financial Records (Uang IC)",
    desc: "Incoming, outgoing, and adjustment records for internal Kas IC.",
  },
  {
    type: "leaderboard",
    title: "Member XP & Hood Rank Standings",
    desc: "Active and inactive members with total XP, rank, and weekly streak.",
  },
];

export default function DashboardReportsPage() {
  const [cash, setCash] = useState<{ clean: number | null; dirty: number | null }>({
    clean: null,
    dirty: null,
  });
  useEffect(() => {
    void (async () => {
      try {
        const [finRes, invRes] = await Promise.all([
          fetch("/api/financial"),
          fetch("/api/inventory"),
        ]);
        const fin = await finRes.json().catch(() => ({}));
        const inv = await invRes.json().catch(() => ({}));
        const dirtyItem = (inv.items ?? []).find(
          (i: { name: string }) => i.name.toLowerCase() === "dirty money"
        );
        setCash({
          clean: typeof fin.balance === "number" ? fin.balance : null,
          dirty: dirtyItem ? dirtyItem.currentQuantity : null,
        });
      } catch {
        // card stays with dashes
      }
    })();
  }, []);
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#FF6B73]">
            ANALYTICS &amp; EXPORTS
          </p>
          <TextReveal as="h1" className="font-display text-3xl tracking-wider uppercase">
            Laporan &amp; Rekonsiliasi
          </TextReveal>
        </div>
        <Magnetic>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-2 rounded border border-[#524E4C] bg-[#191919] px-4 py-2.5 min-h-[44px] font-display text-xs tracking-widest uppercase hover:border-[#A71924]"
          >
            <Printer className="h-4 w-4" />
            Print Report
          </button>
        </Magnetic>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-lg bg-[#191919] metal-border p-5">
          <h2 className="font-display text-lg tracking-wide uppercase">Kas Bersih</h2>
          <p className="font-mono text-2xl font-bold mt-1">
            {cash.clean == null ? "—" : `$${cash.clean.toLocaleString("en-US")}`}
          </p>
          <p className="text-xs text-[#9E9A97] mt-1">Saldo finansial terverifikasi website.</p>
        </div>
        <div className="rounded-lg bg-[#191919] border border-[#F59E0B]/50 p-5">
          <h2 className="font-display text-lg tracking-wide uppercase">Dirty Money</h2>
          <p className="font-mono text-2xl font-bold mt-1">
            {cash.dirty == null ? "—" : `$${cash.dirty.toLocaleString("en-US")}`}
          </p>
          <p className="text-xs text-[#9E9A97] mt-1">
            Terpisah dari kas bersih, internal dashboard saja, tidak tampil ke publik.
          </p>
        </div>
      </div>

      <ReportsCharts />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {EXPORT_TYPES.map((item) => (
          <div
            key={item.type}
            className="dash-glow-card rounded-lg bg-[#191919] metal-border p-5 flex flex-col justify-between gap-4"
          >
            <div>
              <h2 className="font-display text-xl tracking-wide uppercase">
                {item.title}
              </h2>
              <p className="text-xs text-[#9E9A97] mt-1">{item.desc}</p>
            </div>
            <a
              href={`/api/reports/export?type=${item.type}`}
              download
              className="inline-flex items-center justify-center gap-2 rounded bg-[#A71924] px-4 py-2.5 min-h-[44px] font-display text-xs tracking-widest uppercase hover:bg-[#E32935] transition-colors"
            >
              <Download className="h-4 w-4" />
              Download CSV
            </a>
          </div>
        ))}
      </div>
    </div>
  );
}
