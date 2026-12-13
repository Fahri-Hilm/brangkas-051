"use client";

import React from "react";
import { Download, Printer } from "lucide-react";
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
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#A71924]">
            ANALYTICS &amp; EXPORTS
          </p>
          <h1 className="font-display text-3xl tracking-wider uppercase">
            Reports &amp; CSV Export
          </h1>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center justify-center gap-2 rounded border border-white/15 bg-[#191919] px-4 py-2.5 min-h-[44px] font-display text-xs tracking-widest uppercase hover:border-[#A71924]"
        >
          <Printer className="h-4 w-4" />
          Print Report
        </button>
      </div>

      <ReportsCharts />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {EXPORT_TYPES.map((item) => (
          <div
            key={item.type}
            className="rounded-lg bg-[#191919] metal-border p-5 flex flex-col justify-between gap-4"
          >
            <div>
              <h2 className="font-display text-xl tracking-wide uppercase">
                {item.title}
              </h2>
              <p className="text-xs text-[#999999] mt-1">{item.desc}</p>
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
