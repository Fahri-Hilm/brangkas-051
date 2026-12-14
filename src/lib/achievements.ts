/**
 * Pure achievement derivation (identity/gamification slice).
 *
 * Every badge is computed only from data the app already stores:
 * - `weeklyStreak` is the member's *current* streak (the schema keeps no
 *   historical longest streak), so streak badges describe the streak as it
 *   stands today and can lock again if the streak resets.
 * - `verifiedCount` counts verified contributions (status COMPLETE/LATE,
 *   matching the rest of the app).
 * - Top-contributor flags are computed by the caller (the profile page
 *   ranks members by XP reward earned in the period; ties share the badge).
 * - The no-late badge is only emitted when the caller supplies
 *   `lateVerifiedCount`; without that data it is omitted entirely rather
 *   than guessed.
 *
 * No XP, fines, or other rewards are invented here — badges are display
 * only.
 */

export type AchievementCategory = "streak" | "kontribusi" | "top" | "ketepatan";

export interface AchievementInput {
  /** Current weekly streak as stored on the member. */
  weeklyStreak: number;
  /** All-time verified contributions (COMPLETE/LATE). */
  verifiedCount: number;
  /**
   * Verified contributions that were late. Pass `null`/omit when the
   * caller cannot know this; the no-late badge is then omitted.
   */
  lateVerifiedCount?: number | null;
  /** Caller-computed: top contributor of the current period. */
  isTopContributorCurrentPeriod?: boolean;
  /** Caller-computed: top contributor of the previous period. */
  isTopContributorPreviousPeriod?: boolean;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  category: AchievementCategory;
  unlocked: boolean;
  /** Progress toward the target, clamped to the target. */
  progressCurrent: number;
  progressTarget: number;
  /** 0–100, rounded. */
  progressPct: number;
  /** Human-readable progress, e.g. "3/4 minggu". */
  progressLabel: string;
}

export const STREAK_MILESTONES = [4, 8, 12, 18] as const;
export const VERIFIED_MILESTONES = [1, 4, 12, 26, 52] as const;
/** Minimum verified on-time contributions before "no late" can unlock. */
export const NO_LATE_MIN_VERIFIED = 4;

const STREAK_TITLES: Record<number, string> = {
  4: "Api 4 Minggu",
  8: "Api 8 Minggu",
  12: "Api 12 Minggu",
  18: "Api 18 Minggu",
};

const VERIFIED_TITLES: Record<number, string> = {
  1: "Setoran Pertama",
  4: "Empat Kali Terverifikasi",
  12: "Dua Belas Kali Terverifikasi",
  26: "Setengah Tahun Setoran",
  52: "Setahun Setoran",
};

function sanitizeCount(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.floor(value);
}

function milestoneBadge(args: {
  id: string;
  title: string;
  description: string;
  category: AchievementCategory;
  current: number;
  target: number;
  unit: string;
}): Achievement {
  const progressCurrent = Math.min(args.current, args.target);
  return {
    id: args.id,
    title: args.title,
    description: args.description,
    category: args.category,
    unlocked: args.current >= args.target,
    progressCurrent,
    progressTarget: args.target,
    progressPct:
      args.target === 0
        ? 100
        : Math.min(100, Math.round((progressCurrent / args.target) * 100)),
    progressLabel: `${progressCurrent.toLocaleString("id-ID")}/${args.target.toLocaleString("id-ID")} ${args.unit}`,
  };
}

export function deriveAchievements(input: AchievementInput): Achievement[] {
  const streak = sanitizeCount(input.weeklyStreak);
  const verified = sanitizeCount(input.verifiedCount);
  const badges: Achievement[] = [];

  for (const target of STREAK_MILESTONES) {
    badges.push(
      milestoneBadge({
        id: `streak-${target}`,
        title: STREAK_TITLES[target],
        description: `Streak setoran berjalan mencapai ${target} minggu berturut-turut.`,
        category: "streak",
        current: streak,
        target,
        unit: "minggu",
      })
    );
  }

  for (const target of VERIFIED_MILESTONES) {
    badges.push(
      milestoneBadge({
        id: `verified-${target}`,
        title: VERIFIED_TITLES[target],
        description:
          target === 1
            ? "Setoran pertama terverifikasi bendahara."
            : `${target} setoran terverifikasi sepanjang masa.`,
        category: "kontribusi",
        current: verified,
        target,
        unit: "setoran",
      })
    );
  }

  badges.push(
    milestoneBadge({
      id: "top-current-period",
      title: "Top Periode Ini",
      description:
        "XP reward setoran tertinggi pada periode berjalan (seri diakui bersama).",
      category: "top",
      current: input.isTopContributorCurrentPeriod === true ? 1 : 0,
      target: 1,
      unit: "periode",
    })
  );
  badges.push(
    milestoneBadge({
      id: "top-previous-period",
      title: "Top Periode Lalu",
      description:
        "XP reward setoran tertinggi pada periode sebelumnya (seri diakui bersama).",
      category: "top",
      current: input.isTopContributorPreviousPeriod === true ? 1 : 0,
      target: 1,
      unit: "periode",
    })
  );

  // No-late badge only when late data is actually known.
  if (input.lateVerifiedCount !== null && input.lateVerifiedCount !== undefined) {
    const late = sanitizeCount(input.lateVerifiedCount);
    const onTime = Math.max(0, verified - late);
    const unlocked = late === 0 && onTime >= NO_LATE_MIN_VERIFIED;
    badges.push({
      id: "no-late",
      title: "Tanpa Terlambat",
      description: `Minimal ${NO_LATE_MIN_VERIFIED} setoran terverifikasi dan belum pernah terlambat.`,
      category: "ketepatan",
      unlocked,
      // Once a late verified contribution exists this can no longer be
      // earned, so progress honestly drops to 0 instead of implying the
      // next on-time contribution would unlock it.
      progressCurrent: late > 0 ? 0 : Math.min(onTime, NO_LATE_MIN_VERIFIED),
      progressTarget: NO_LATE_MIN_VERIFIED,
      progressPct: unlocked
        ? 100
        : late > 0
          ? 0
          : Math.min(
              100,
              Math.round((onTime / NO_LATE_MIN_VERIFIED) * 100)
            ),
      progressLabel:
        late > 0
          ? `${late.toLocaleString("id-ID")} kali terlambat`
          : `${Math.min(onTime, NO_LATE_MIN_VERIFIED).toLocaleString("id-ID")}/${NO_LATE_MIN_VERIFIED} tepat waktu`,
    });
  }

  return badges;
}
