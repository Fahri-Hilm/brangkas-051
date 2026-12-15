"use client";

import { rankDisplayLabel } from "@/lib/rank-labels";

import React, { startTransition, useEffect, useState } from "react";
import Link from "next/link";
import { Trophy, Flame } from "lucide-react";
import { PublicNav } from "@/components/PublicNav";
import { SpotlightCard } from "@/components/SpotlightCard";
import { RevealOnScroll } from "@/components/SceneMotion";
import { PublicPageHero } from "@/components/PublicPageHero";
import { AnimatedNumber } from "@/components/AnimatedNumber";

interface LeaderboardEntry {
  id: string;
  rpNickname: string;
  profileImage: string | null;
  totalXp: number;
  periodXp: number;
  weeklyStreak: number;
  currentRank: { name: string; badgeColor: string } | null;
}

export default function LeaderboardPage() {
  const [filter, setFilter] = useState<"weekly" | "monthly" | "all-time">("all-time");
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    startTransition(() => setLoading(true));
    fetch(`/api/leaderboard?filter=${filter}`)
      .then((r) => r.json())
      .then((data) => setEntries(data.leaderboard ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [filter]);

  return (
    <div className="public051 min-h-screen">
      <PublicNav />
      <main id="main-content" className="mx-auto max-w-6xl px-4 py-8 pb-24 lg:pb-10 sm:px-6">
        <PublicPageHero
          kicker="051 Standings"
          title="Papan"
          accent="Kehormatan"
          description="Peringkat member berdasarkan XP setoran terverifikasi. Streak menunjukkan konsistensi mingguan tanpa putus."
        />
        <div className="mb-6 mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#9E9A97]">
            Periode peringkat
          </p>

          <div className="flex gap-2">
            {(
              [
                ["weekly", "MINGGUAN"],
                ["monthly", "BULANAN"],
                ["all-time", "SEPANJANG MASA"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded px-4 py-2.5 min-h-[44px] font-display text-xs tracking-widest uppercase transition-colors ${
                  filter === key
                    ? "bg-[#A71924] text-[#F2F0EC]"
                    : "bg-[#191919] text-[#B8B3AE] border border-white/10 hover:text-[#F2F0EC]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="h-64 rounded-lg bg-[#191919] animate-pulse metal-border" />
        ) : entries.length === 0 ? (
          <div className="rounded-lg bg-[#111111] metal-border p-10 text-center text-sm text-[#9E9A97]">
            Belum ada data peringkat untuk periode ini.
          </div>
        ) : (
          <>
          {entries.length >= 3 && (
            <RevealOnScroll y={26}>
              <section
                aria-label="Podium tiga teratas"
                className="mb-8 grid grid-cols-1 items-end gap-4 sm:grid-cols-3"
              >
                {[entries[1], entries[0], entries[2]].map((m, slot) => {
                  const rank = slot === 1 ? 1 : slot === 0 ? 2 : 3;
                  const champion = rank === 1;
                  return (
                    <Link
                      key={m.id}
                      href={`/members/${m.id}`}
                      className={`pub-diagonal pub-glow-card relative overflow-hidden rounded-lg border p-6 text-center ${
                        champion
                          ? "border-[#E32935]/70 bg-[#410005]/60 sm:-translate-y-4"
                          : "border-[#2E2C2B] bg-[#191919]"
                      }`}
                    >
                      <span
                        className={`font-display block font-bold leading-none ${
                          champion
                            ? "text-8xl text-[#E32935]"
                            : "text-6xl text-[#524E4C]"
                        }`}
                      >
                        {String(rank).padStart(2, "0")}
                      </span>
                      {champion && (
                        <span className="mt-2 inline-block rounded border border-[#E32935]/60 bg-[#A71924] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#F2EFE9]">
                          051 Top
                        </span>
                      )}
                      <span className="font-display mt-3 block truncate text-2xl uppercase tracking-wide text-[#F2EFE9]">
                        {m.rpNickname}
                      </span>
                      <span className="font-mono mt-1 block text-xs text-[#9E9A97]">
                        {rankDisplayLabel(m.currentRank?.name)} • Streak {m.weeklyStreak} minggu
                      </span>
                      <span className="font-mono mt-3 block text-xl font-bold text-[#F2EFE9]">
                        <AnimatedNumber value={m.periodXp} /> XP
                      </span>
                    </Link>
                  );
                })}
              </section>
            </RevealOnScroll>
          )}
          <div className="space-y-2.5">
            {entries.map((m, idx) => (
              <SpotlightCard
                key={m.id}
                className={idx === 0 ? "red-accent-border" : ""}
              >
                <Link
                  href={`/members/${m.id}`}
                  className="flex items-center justify-between gap-3 p-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className={`font-mono text-lg font-bold w-8 text-center shrink-0 ${
                        idx === 0
                          ? "text-[#E4B94D]"
                          : idx === 1
                          ? "text-[#F2F0EC]"
                          : idx === 2
                          ? "text-[#A71924]"
                          : "text-[#9E9A97]"
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="font-display text-lg tracking-wide text-[#F2F0EC] truncate">
                        {m.rpNickname}
                      </p>
                      <p className="font-mono text-xs text-[#B8B3AE]">
                        {rankDisplayLabel(m.currentRank?.name)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0 font-mono">
                    <span className="hidden sm:inline-flex items-center gap-1 text-xs text-[#E4B94D]">
                      <Flame className="h-3.5 w-3.5" />
                      {m.weeklyStreak}w
                    </span>
                    <span className="text-base sm:text-lg font-bold text-[#F2F0EC]">
                      {m.periodXp.toLocaleString("id-ID")} XP
                    </span>
                  </div>
                </Link>
              </SpotlightCard>
            ))}
          </div>

          {entries.some((e) => e.weeklyStreak > 0) && (
            <section className="mt-10 rounded-lg border border-[#2E2C2B] bg-[#141414] p-5 sm:p-6">
              <h2 className="font-display flex items-center gap-2 text-2xl uppercase tracking-wide">
                <Trophy className="h-5 w-5 text-[#E32935]" aria-hidden="true" />
                Hall of Fame Streak
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {[...entries]
                  .sort((a, b) => b.weeklyStreak - a.weeklyStreak)
                  .slice(0, 3)
                  .map((m) => (
                    <Link
                      key={m.id}
                      href={`/members/${m.id}`}
                      className="pub-glow-card rounded-lg border border-[#2E2C2B] bg-[#191919] p-4"
                    >
                      <p className="font-display truncate text-lg uppercase tracking-wide">
                        {m.rpNickname}
                      </p>
                      <p className="font-mono mt-1 inline-flex items-center gap-1 text-sm font-bold text-[#F59E0B]">
                        <Flame className="h-4 w-4" aria-hidden="true" />
                        {m.weeklyStreak} Minggu
                      </p>
                    </Link>
                  ))}
              </div>
            </section>
          )}
          </>
        )}
      </main>
    </div>
  );
}
