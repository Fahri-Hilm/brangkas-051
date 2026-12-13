"use client";

import React, { startTransition, useEffect, useState } from "react";
import Link from "next/link";
import { Trophy, Flame } from "lucide-react";
import { PublicNav } from "@/components/PublicNav";
import { SpotlightCard } from "@/components/SpotlightCard";
import { TextReveal } from "@/components/SceneMotion";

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
    <div className="min-h-screen bg-[#080808] text-[#F2F0EC] grain-overlay">
      <PublicNav />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#A71924]">
              051 STANDINGS
            </p>
            <TextReveal
              as="h1"
              className="font-display text-3xl sm:text-4xl tracking-wider uppercase flex items-center gap-2.5"
            >
              <Trophy className="h-7 w-7 text-[#E4B94D]" />
              Member Leaderboard
            </TextReveal>
          </div>

          <div className="flex gap-2">
            {(
              [
                ["weekly", "WEEKLY"],
                ["monthly", "MONTHLY"],
                ["all-time", "ALL-TIME"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded px-4 py-2.5 min-h-[44px] font-display text-xs tracking-widest uppercase transition-colors ${
                  filter === key
                    ? "bg-[#A71924] text-[#F2F0EC]"
                    : "bg-[#191919] text-[#999999] border border-white/10 hover:text-[#F2F0EC]"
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
          <div className="rounded-lg bg-[#111111] metal-border p-10 text-center text-sm text-[#666666]">
            No leaderboard data for this timeframe yet.
          </div>
        ) : (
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
                          : "text-[#666666]"
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="font-display text-lg tracking-wide text-[#F2F0EC] truncate">
                        {m.rpNickname}
                      </p>
                      <p className="font-mono text-xs text-[#999999]">
                        {m.currentRank?.name ?? "New Face"}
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
        )}
      </main>
    </div>
  );
}
