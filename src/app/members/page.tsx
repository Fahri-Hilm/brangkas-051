"use client";

import { rankDisplayLabel } from "@/lib/rank-labels";

import React, { startTransition, Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Search, UserCheck, Flame } from "lucide-react";
import { PublicNav } from "@/components/PublicNav";
import { StatusBadge } from "@/components/StatusBadge";
import { SpotlightCard } from "@/components/SpotlightCard";
import { RevealOnScroll } from "@/components/SceneMotion";
import { PublicPageHero } from "@/components/PublicPageHero";
import { StreetIdCard } from "@/components/StreetIdCard";
import { TiltCard } from "@/components/TiltCard";
import { Skeleton } from "@/components/Skeleton";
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

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E32935] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D0D0D]";
const RANK_OPTIONS = ["ALL", "Ketua", "Wakil", "Penasihat", "Senior", "Junior", "Prospek"];
type StatusFilter = "ALL" | "ACTIVE" | "INACTIVE";

function MembersDirectory() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [periodLabel, setPeriodLabel] = useState("");
  // Filter awal dibaca dari URL (?q=&status=&rank=) agar bisa dibagikan.
  const [query, setQuery] = useState(() => searchParams.get("q") ?? "");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(() => {
    const status = searchParams.get("status");
    return status === "ALL" || status === "INACTIVE" ? status : "ACTIVE";
  });
  const [rankFilter, setRankFilter] = useState<string>(() => {
    const rank = searchParams.get("rank") ?? "ALL";
    return RANK_OPTIONS.includes(rank) ? rank : "ALL";
  });
  const [loading, setLoading] = useState(true);

  // Tulis filter ke URL tanpa scroll/reload; nilai default dihilangkan.
  const syncUrl = (next: { q: string; status: StatusFilter; rank: string }) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next.q.trim()) params.set("q", next.q.trim());
    else params.delete("q");
    if (next.status !== "ACTIVE") params.set("status", next.status);
    else params.delete("status");
    if (next.rank !== "ALL") params.set("rank", next.rank);
    else params.delete("rank");
    const qs = params.toString();
    router.replace(qs ? `/members?${qs}` : "/members", { scroll: false });
  };
  const handleQuery = (value: string) => {
    setQuery(value);
    syncUrl({ q: value, status: statusFilter, rank: rankFilter });
  };
  const handleStatus = (value: StatusFilter) => {
    setStatusFilter(value);
    syncUrl({ q: query, status: value, rank: rankFilter });
  };
  const handleRank = (value: string) => {
    setRankFilter(value);
    syncUrl({ q: query, status: statusFilter, rank: value });
  };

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
    <div className="public051 min-h-screen">
      <PublicNav />
      <main id="main-content" className="mx-auto max-w-7xl px-4 py-8 pb-24 lg:pb-10 sm:px-6">
        <PublicPageHero
          kicker="051 Roster"
          title="Direktori"
          accent="Personel"
          description={
            periodLabel
              ? `Periode aktif: ${periodLabel}. Klik kartu member untuk melihat Street ID dan riwayat setorannya.`
              : "Klik kartu member untuk melihat Street ID dan riwayat setorannya."
          }
        />

        {!loading && members.length > 0 && (
          <RevealOnScroll y={24}>
            <section aria-label="Street ID unggulan" className="mb-8 mt-8">
              <p className="font-mono mb-3 text-xs uppercase tracking-[0.25em] text-[#FF6B73]">
                Street ID Unggulan — XP Tertinggi
              </p>
              {(() => {
                const top = [...members].sort((a, b) => b.totalXp - a.totalXp)[0];
                return (
                  <Link href={`/members/${top.id}`} className={`block rounded-lg ${FOCUS_RING}`}>
                    <TiltCard>
                    <StreetIdCard
                      id={top.id}
                      rpNickname={top.rpNickname}
                      profileImage={top.profileImage}
                      status={top.status}
                      joinDateIso={top.joinDate}
                      totalXp={top.totalXp}
                      weeklyStreak={top.weeklyStreak}
                      rankName={top.currentRank?.name ?? "Prospek"}
                      rankColor={top.currentRank?.badgeColor ?? "#9E9A97"}
                      nextRankName={null}
                      nextThreshold={null}
                      progressPct={100}
                    />
                    </TiltCard>
                  </Link>
                );
              })()}
            </section>
          </RevealOnScroll>
        )}

        {!loading && members.length > 0 && (
          <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter pangkat">
            {["ALL", "Ketua", "Wakil", "Penasihat", "Senior", "Junior", "Prospek"].map(
              (rank) => {
                const count =
                  rank === "ALL"
                    ? members.length
                    : members.filter(
                        (m) => (m.currentRank?.name ?? "Prospek") === rank
                      ).length;
                return (
                  <button
                    key={rank}
                    type="button"
                    onClick={() => handleRank(rank)}
                    aria-pressed={rankFilter === rank}
                    className={`min-h-[40px] rounded px-3.5 py-2 font-display text-xs uppercase tracking-widest transition-colors ${FOCUS_RING} ${
                      rankFilter === rank
                        ? "bg-[#A71924] text-[#F2EFE9]"
                        : "border border-[#2E2C2B] bg-[#191919] text-[#9E9A97] hover:text-[#F2EFE9]"
                    }`}
                  >
                    {rank === "ALL" ? "Semua" : rankDisplayLabel(rank)} {count}
                  </button>
                );
              }
            )}
          </div>
        )}

        {/* Search & Filter */}
        <div className="mb-6 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9E9A97]" />
            <input
              type="text"
              value={query}
              onChange={(e) => handleQuery(e.target.value)}
              placeholder="Cari nama IC member..."
              className={`w-full rounded bg-[#111111] border border-white/15 pl-10 pr-4 py-2.5 min-h-[44px] text-sm text-[#F2F0EC] placeholder:text-[#9E9A97] focus:border-[#A71924] ${FOCUS_RING}`}
            />
          </div>
          <select
            value={rankFilter}
            onChange={(e) => handleRank(e.target.value)}
            aria-label="Filter by rank"
            className={`rounded bg-[#111111] border border-white/15 px-3.5 py-2.5 min-h-[44px] font-mono text-xs text-[#F2F0EC] focus:border-[#A71924] ${FOCUS_RING}`}
          >
            <option value="ALL">SEMUA PANGKAT ({members.length})</option>
            <option value="Ketua">{rankDisplayLabel("Ketua")}</option>
            <option value="Wakil">{rankDisplayLabel("Wakil")}</option>
            <option value="Penasihat">Penasihat</option>
            <option value="Senior">Senior</option>
            <option value="Junior">{rankDisplayLabel("Junior")}</option>
            <option value="Prospek">Prospek</option>
          </select>
          <div className="flex gap-2">
            {(["ACTIVE", "INACTIVE", "ALL"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => handleStatus(s)}
                className={`rounded px-4 py-2.5 min-h-[44px] font-display text-xs tracking-widest uppercase transition-colors ${FOCUS_RING} ${
                  statusFilter === s
                    ? "bg-[#A71924] text-[#F2F0EC]"
                    : "bg-[#191919] text-[#9E9A97] border border-white/10 hover:text-[#F2F0EC]"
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
          <div className="rounded-lg bg-[#111111] metal-border p-10 text-center text-sm text-[#9E9A97]">
            Tidak ada member yang cocok.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredMembers.map((m) => (
              <SpotlightCard key={m.id} className="p-4">
                <Link
                  href={`/members/${m.id}`}
                  className={`group block rounded ${FOCUS_RING}`}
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
                          <UserCheck className="h-5 w-5 text-[#9E9A97]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h2 className="font-display text-lg tracking-wide text-[#F2F0EC] group-hover:text-[#E32935] truncate">
                          {m.rpNickname}
                        </h2>
                        <p className="font-mono text-xs text-[#9E9A97]">
                          {rankDisplayLabel(m.currentRank?.name)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`font-mono text-[10px] px-2 py-0.5 rounded border ${
                        m.status === "ACTIVE"
                          ? "border-[#36B56B]/40 text-[#36B56B] bg-[#36B56B]/10"
                          : "border-[#666666]/40 text-[#9E9A97] bg-[#666666]/10"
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

export default function MembersDirectoryPage() {
  return (
    <Suspense
      fallback={
        <div className="public051 min-h-screen">
          <PublicNav />
          <main id="main-content" className="mx-auto max-w-7xl px-4 py-8 pb-24 lg:pb-10 sm:px-6">
            <Skeleton variant="public" />
          </main>
        </div>
      }
    >
      <MembersDirectory />
    </Suspense>
  );
}
