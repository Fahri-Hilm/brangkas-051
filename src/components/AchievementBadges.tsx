import React from "react";
import { BadgeCheck, Crown, Flame, Lock, Timer, Trophy } from "lucide-react";
import type { Achievement } from "@/lib/achievements";

const CATEGORY_ICON = {
  streak: Flame,
  kontribusi: BadgeCheck,
  top: Trophy,
  ketepatan: Timer,
} as const;

/**
 * Achievement badge grid: unlocked badges carry the blood-red/gold
 * treatment, locked ones stay muted with a progress bar toward the
 * target. Pure display — derivation lives in `@/lib/achievements`.
 */
export function AchievementBadges({ badges }: { badges: Achievement[] }) {
  const unlockedCount = badges.filter((b) => b.unlocked).length;

  return (
    <div>
      <p className="mb-4 font-mono text-xs text-[#B8B3AE]">
        <strong className="text-[#F2F0EC]">{unlockedCount}</strong> dari{" "}
        {badges.length} pencapaian terbuka
      </p>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {badges.map((badge) => {
          const Icon =
            badge.id === "top-current-period" || badge.id === "top-previous-period"
              ? Crown
              : CATEGORY_ICON[badge.category];
          return (
            <li
              key={badge.id}
              className={`rounded-lg border p-4 ${
                badge.unlocked
                  ? "border-[#A71924]/70 bg-gradient-to-br from-[#2B0D10] via-[#191919] to-[#111111] shadow-[0_10px_28px_rgba(167,25,36,0.22)]"
                  : "border-white/10 bg-[#141414]"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md border ${
                    badge.unlocked
                      ? "border-[#E4B94D]/60 bg-[#E4B94D]/10 text-[#E4B94D]"
                      : "border-white/10 bg-[#191919] text-[#9E9A97]"
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                    badge.unlocked
                      ? "border-[#36B56B]/50 bg-[#36B56B]/10 text-[#36B56B]"
                      : "border-white/15 bg-[#191919] text-[#9E9A97]"
                  }`}
                >
                  {!badge.unlocked && (
                    <Lock className="h-3 w-3" aria-hidden="true" />
                  )}
                  {badge.unlocked ? "Terbuka" : "Terkunci"}
                </span>
              </div>

              <h3
                className={`font-display mt-3 text-lg uppercase tracking-wide ${
                  badge.unlocked ? "text-[#F2F0EC]" : "text-[#B8B3AE]"
                }`}
              >
                {badge.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#B8B3AE]">
                {badge.description}
              </p>

              <div className="mt-3">
                <div
                  className="h-2 w-full overflow-hidden rounded-full bg-[#222222]"
                  role="progressbar"
                  aria-label={`Progres ${badge.title}`}
                  aria-valuemin={0}
                  aria-valuemax={badge.progressTarget}
                  aria-valuenow={badge.progressCurrent}
                  aria-valuetext={badge.progressLabel}
                >
                  <div
                    className={`h-full rounded-full ${
                      badge.unlocked
                        ? "bg-gradient-to-r from-[#A71924] to-[#E4B94D]"
                        : "bg-[#524E4C]"
                    }`}
                    style={{ width: `${badge.progressPct}%` }}
                  />
                </div>
                <p className="mt-1.5 font-mono text-[11px] tabular-nums text-[#9E9A97]">
                  {badge.progressLabel}
                  {!badge.unlocked && badge.progressPct > 0
                    ? ` · ${badge.progressPct}%`
                    : ""}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
