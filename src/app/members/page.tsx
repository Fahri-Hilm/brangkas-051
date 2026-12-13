"use client";

import React, { startTransition, useEffect, useState } from "react";
import Link from "next/link";
import { Search, UserCheck, Flame } from "lucide-react";
import { PublicNav } from "@/components/PublicNav";
import { StatusBadge } from "@/components/StatusBadge";
import { SpotlightCard } from "@/components/SpotlightCard";
import { TextReveal } from "@/components/SceneMotion";
import type { ContributionStatus, MemberStatus } from "@/generated/prisma/client";

interface MemberRow {
  id: string;
  rpNickname: string;
  profileImage: string | null;
  joinDate: string;
  status: MemberStatus;
  totalXp: number;
  weeklyStreak: number;
  currentRank: { name: string; badgeColor: string } | null;
  currentContribution: { status: ContributionStatus } | null;
}

export default function MembersDirectoryPage() {
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [periodLabel, setPeriodLabel] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ACTIVE");
  const [rankFilter, setRankFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    startTransition(() => setLoading(true));
    const params = new URLSearchParams();
    if (statusFilter !== "ALL") params.set("status", statusFilter);
    if (query.trim()) params.set("q", query.trim());

    fetch(`/api/members?${params.toString()}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((data) => {
        setMembers(data.members ?? []);
        setPeriodLabel(data.period?.label ?? "");
      })
      .catch(() => {})
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [query, statusFilter]);

  const filteredMembers =
    rankFilter === "ALL"
      ? members
      : members.filter((m) => (m.currentRank?.name ?? "Prospek") === rankFilter);

  return (
    <div className="min-h-screen bg-[#080808] text-[#F2F0EC] grain-overlay">
      <PublicNav />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#A71924]">
              051 ROSTER
            </p>
            <TextReveal
              as="h1"
              className="font-display text-3xl sm:text-4xl tracking-wider uppercase"
            >
              Member Directory
            </TextReveal>
          </div>
          {periodLabel && (
            <span className="font-mono text-xs text-[#999999] bg-[#111111] border border-white/10 rounded px-3 py-1.5">
              {periodLabel}
            </span>
          )}
        </div>

        {/* Search & Filter */}
        <div className="mb-6 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#666666]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search RP nickname..."
              className="w-full rounded bg-[#111111] border border-white/15 pl-10 pr-4 py-2.5 min-h-[44px] text-sm text-[#F2F0EC] placeholder:text-[#666666] focus:border-[#A71924] focus:outline-none"
            />
          </div>
          <select
            value={rankFilter}
            onChange={(e) => setRankFilter(e.target.value)}
            aria-label="Filter by rank"
            className="rounded bg-[#111111] border border-white/15 px-3.5 py-2.5 min-h-[44px] font-mono text-xs text-[#F2F0EC] focus:border-[#A71924] focus:outline-none"
          >
            <option value="ALL">ALL RANKS ({members.length})</option>
            <option value="Ketua">Ketua</option>
            <option value="Wakil">Wakil</option>
            <option value="Penasihat">Penasihat</option>
            <option value="Senior">Senior</option>
            <option value="Junior">Junior</option>
            <option value="Prospek">Prospek</option>
          </select>
          <div className="flex gap-2">
            {(["ACTIVE", "INACTIVE", "ALL"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`rounded px-4 py-2.5 min-h-[44px] font-display text-xs tracking-widest uppercase transition-colors ${
                  statusFilter === s
                    ? "bg-[#A71924] text-[#F2F0EC]"
                    : "bg-[#191919] text-[#999999] border border-white/10 hover:text-[#F2F0EC]"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-32 rounded-lg bg-[#191919] animate-pulse metal-border"
              />
            ))}
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="rounded-lg bg-[#111111] metal-border p-10 text-center text-sm text-[#666666]">
            No members found.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredMembers.map((m) => (
              <SpotlightCard key={m.id} className="p-4">
                <Link
                  href={`/members/${m.id}`}
                  className="group block"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-12 w-12 shrink-0 rounded-md bg-[#222222] border border-white/10 overflow-hidden flex items-center justify-center">
                        {m.profileImage ? (
                          <>
                            {/* Profile images are arbitrary member-supplied URLs, so Next Image remote patterns cannot cover them safely. */}
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={m.profileImage}
                              alt={m.rpNickname}
                              className="h-full w-full object-cover"
                            />
                          </>
                        ) : (
                          <UserCheck className="h-5 w-5 text-[#666666]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h2 className="font-display text-lg tracking-wide text-[#F2F0EC] group-hover:text-[#E32935] truncate">
                          {m.rpNickname}
                        </h2>
                        <p className="font-mono text-xs text-[#999999]">
                          {m.currentRank?.name ?? "New Face"}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`font-mono text-[10px] px-2 py-0.5 rounded border ${
                        m.status === "ACTIVE"
                          ? "border-[#36B56B]/40 text-[#36B56B] bg-[#36B56B]/10"
                          : "border-[#666666]/40 text-[#999999] bg-[#666666]/10"
                      }`}
                    >
                      {m.status}
                    </span>
                  </div>

                  <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 font-mono text-xs">
                      <span className="text-[#F2F0EC] font-semibold">
                        {m.totalXp.toLocaleString("id-ID")} XP
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#E4B94D]">
                        <Flame className="h-3.5 w-3.5" />
                        {m.weeklyStreak}w
                      </span>
                    </div>
                    {m.status === "ACTIVE" && m.currentContribution ? (
                      <StatusBadge status={m.currentContribution.status} />
                    ) : (
                      <StatusBadge status="INACTIVE" />
                    )}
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
