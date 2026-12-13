"use client";

import React from "react";
import { Flame, Award, Calendar, UserCheck, Shield } from "lucide-react";
import { SpotlightCard } from "./SpotlightCard";
import { OfficialLogo } from "./OfficialLogo";

interface StreetIdCardProps {
  id: string;
  rpNickname: string;
  profileImage: string | null;
  status: "ACTIVE" | "INACTIVE";
  joinDateIso: string;
  totalXp: number;
  weeklyStreak: number;
  rankName: string;
  rankColor: string;
  nextRankName: string | null;
  nextThreshold: number | null;
  progressPct: number;
}

export function StreetIdCard({
  id,
  rpNickname,
  profileImage,
  status,
  joinDateIso,
  totalXp,
  weeklyStreak,
  rankName,
  rankColor,
  nextRankName,
  nextThreshold,
  progressPct,
}: StreetIdCardProps) {
  const shortCode = `051-${id.slice(0, 6).toUpperCase()}`;

  return (
    <SpotlightCard className="red-accent-border bg-gradient-to-br from-[#191919] via-[#111111] to-[#080808] p-5 sm:p-7">
      {/* Subtle top tactical strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-5 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <OfficialLogo size="sm" />
          <div>
            <p className="font-display text-xs tracking-[0.22em] text-[#E32935] uppercase">
              051 SEX MONEY MURDER
            </p>
            <p className="font-mono text-[10px] text-[#A8A5A0]">
              OFFICIAL STREET ID PASS • {shortCode}
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold px-3 py-1 rounded border ${
            status === "ACTIVE"
              ? "border-[#36B56B]/50 text-[#36B56B] bg-[#36B56B]/10"
              : "border-[#666666]/50 text-[#A8A5A0] bg-[#666666]/10"
          }`}
        >
          <Shield className="h-3 w-3" aria-hidden="true" />
          {status}
        </span>
      </div>

      {/* Main Identity */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="h-20 w-20 sm:h-24 sm:w-24 rounded-xl bg-[#191919] border border-[#A71924]/50 overflow-hidden flex items-center justify-center shrink-0 shadow-lg shadow-[#A71924]/15">
            {profileImage ? (
              <>
                {/* Profile images are arbitrary member-supplied URLs, so Next Image remote patterns cannot cover them safely. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={profileImage}
                  alt={rpNickname}
                  className="h-full w-full object-cover"
                />
              </>
            ) : (
              <UserCheck className="h-9 w-9 text-[#A8A5A0]" />
            )}
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#A8A5A0]">
              RP IDENTITY
            </p>
            <h1 className="font-display text-2xl sm:text-4xl tracking-wider uppercase text-[#F2F0EC] mt-0.5">
              {rpNickname}
            </h1>
            <div className="flex flex-wrap items-center gap-3 mt-2 font-mono text-xs text-[#A8A5A0]">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-[#E32935]" />
                Joined {new Date(joinDateIso).toLocaleDateString("id-ID")}
              </span>
            </div>
          </div>
        </div>

        {/* Rank & Streak Badges */}
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-3">
          <div className="rounded-lg bg-[#191919] border border-white/10 px-4 py-3">
            <span className="font-mono text-[10px] uppercase tracking-widest text-[#A8A5A0] block">
              RANK
            </span>
            <span className="font-display text-lg tracking-wider uppercase text-[#F2F0EC] flex items-center gap-2 mt-0.5">
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: rankColor }}
              />
              {rankName}
            </span>
          </div>

          <div className="rounded-lg bg-[#191919] border border-white/10 px-4 py-3">
            <span className="font-mono text-[10px] uppercase tracking-widest text-[#A8A5A0] block">
              STREAK
            </span>
            <span className="font-mono text-lg font-bold text-[#E4B94D] flex items-center gap-1.5 mt-0.5">
              <Flame className="h-4 w-4" aria-hidden="true" />
              {weeklyStreak}w
            </span>
          </div>
        </div>
      </div>

      {/* XP Progress */}
      <div className="mt-6 pt-5 border-t border-white/10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mb-2">
          <span className="inline-flex items-center gap-2 font-display text-xs tracking-wider uppercase text-[#F2F0EC]">
            <Award className="h-4 w-4 text-[#E32935]" aria-hidden="true" />
            XP Progression
          </span>
          <span className="font-mono tabular-nums text-xs text-[#A8A5A0]">
            <strong className="text-[#F2F0EC]">
              {totalXp.toLocaleString("id-ID")} XP
            </strong>
            {nextRankName && nextThreshold !== null
              ? ` / ${nextThreshold.toLocaleString("id-ID")} XP → ${nextRankName}`
              : " (Top Configured Rank)"}
          </span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-[#222222] overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#A71924] to-[#E32935] transition-all duration-700"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>
    </SpotlightCard>
  );
}
