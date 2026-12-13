"use client";

import React, { startTransition, useEffect, useState } from "react";
import { Award, Zap } from "lucide-react";
import { TextReveal } from "@/components/SceneMotion";

interface RankRow {
  id: string;
  order: number;
  name: string;
  minXp: number | null;
  badgeColor: string;
}

interface MemberOption {
  id: string;
  rpNickname: string;
  totalXp: number;
}

export default function DashboardXpRanksPage() {
  const [ranks, setRanks] = useState<RankRow[]>([]);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [role, setRole] = useState<"OWNER" | "BENDAHARA" | null>(null);
  const [memberId, setMemberId] = useState("");
  const [xpAmount, setXpAmount] = useState("50");
  const [xpReason, setXpReason] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadData() {
    const [meRes, rRes, mRes] = await Promise.all([
      fetch("/api/auth/me"),
      fetch("/api/ranks"),
      fetch("/api/members"),
    ]);
    const meData = await meRes.json();
    const rData = await rRes.json();
    const mData = await mRes.json();
    setRole(meData.user?.role ?? null);
    setRanks(rData.ranks ?? []);
    setMembers(mData.members ?? []);
    if (!memberId && mData.members?.[0]?.id) {
      setMemberId(mData.members[0].id);
    }
  }

  useEffect(() => {
    startTransition(() => {
      void loadData();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSaveRanks(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    const res = await fetch("/api/ranks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ranks: ranks.map((r) => ({
          id: r.id,
          minXp: r.minXp,
          badgeColor: r.badgeColor,
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to update thresholds");
      return;
    }
    setMessage("Hood Rank thresholds updated and synced across all members.");
    loadData();
  }

  async function handleAdjustXp(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    const res = await fetch("/api/xp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        memberId,
        amount: Number(xpAmount),
        reason: xpReason,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to adjust XP");
      return;
    }
    setMessage("XP adjustment recorded.");
    setXpReason("");
    loadData();
  }

  const isOwner = role === "OWNER";

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#FF6B73]">
          PROGRESSION SYSTEM
        </p>
        <TextReveal as="h1" className="font-display text-3xl tracking-wider uppercase">
          Konfigurasi XP &amp; Rank
        </TextReveal>
      </div>

      {error && (
        <div className="rounded border border-[#FF6B73]/50 bg-[#FF6B73]/10 px-4 py-3 text-xs text-[#FF6B73]">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded border border-[#22C55E]/50 bg-[#22C55E]/10 px-4 py-3 text-xs text-[#22C55E]">
          {message}
        </div>
      )}

      {/* Hood Rank Thresholds */}
      <form
        onSubmit={handleSaveRanks}
        className="rounded-lg bg-[#141414] red-accent-border p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl tracking-wider uppercase flex items-center gap-2">
            <Award className="h-5 w-5 text-[#F59E0B]" />
            Hood Rank Thresholds (XP)
          </h2>
          {!isOwner && (
            <span className="font-mono text-[10px] text-[#9E9A97]">
              OWNER ONLY TO EDIT
            </span>
          )}
        </div>

        <div className="space-y-2.5">
          {ranks.map((r, idx) => (
            <div
              key={r.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded bg-[#191919] px-4 py-3 metal-border"
            >
              <span className="font-display text-base tracking-wide">
                {r.order}. {r.name}
              </span>
              <div className="flex items-center gap-3">
                <label className="font-mono text-xs text-[#9E9A97]">
                  Min XP:
                </label>
                <input
                  type="number"
                  min={0}
                  disabled={!isOwner}
                  value={r.minXp ?? ""}
                  placeholder="Unset"
                  onChange={(e) => {
                    const val = e.target.value === "" ? null : Number(e.target.value);
                    setRanks((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, minXp: val } : item
                      )
                    );
                  }}
                  className="w-32 rounded bg-[#141414] border border-[#524E4C] px-3 py-2 min-h-[40px] font-mono text-sm disabled:opacity-60"
                />
              </div>
            </div>
          ))}
        </div>

        {isOwner && (
          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded bg-[#A71924] px-5 py-2.5 min-h-[44px] font-display text-xs tracking-widest uppercase hover:bg-[#E32935]"
            >
              Save &amp; Sync Ranks
            </button>
          </div>
        )}
      </form>

      {/* Owner Manual XP Adjustment */}
      {isOwner && (
        <form
          onSubmit={handleAdjustXp}
          className="rounded-lg bg-[#141414] metal-border p-5 space-y-4"
        >
          <h2 className="font-display text-xl tracking-wider uppercase flex items-center gap-2">
            <Zap className="h-5 w-5 text-[#E32935]" />
            Manual XP Adjustment (Owner Only)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={memberId}
              onChange={(e) => setMemberId(e.target.value)}
              className="rounded bg-[#191919] border border-[#524E4C] px-3 py-2.5 min-h-[44px] text-sm"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.rpNickname} ({m.totalXp} XP)
                </option>
              ))}
            </select>
            <input
              type="number"
              required
              value={xpAmount}
              onChange={(e) => setXpAmount(e.target.value)}
              placeholder="XP Delta (+ / -)"
              className="rounded bg-[#191919] border border-[#524E4C] px-3 py-2.5 min-h-[44px] font-mono text-sm"
            />
            <input
              type="text"
              required
              value={xpReason}
              onChange={(e) => setXpReason(e.target.value)}
              placeholder="Required reason for audit log"
              className="rounded bg-[#191919] border border-[#524E4C] px-3 py-2.5 min-h-[44px] text-sm"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={members.length === 0}
              className="rounded bg-[#A71924] px-5 py-2.5 min-h-[44px] font-display text-xs tracking-widest uppercase hover:bg-[#E32935] disabled:opacity-50"
            >
              Apply XP Adjustment
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
