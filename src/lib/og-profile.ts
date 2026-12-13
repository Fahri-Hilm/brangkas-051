/**
 * Pure text shaping for Open Graph / Twitter share cards.
 *
 * Only public-safe member fields ever reach this helper (nickname, rank,
 * XP, streak, status) — never email, username, proof, or private notes.
 * Kept dependency-free so it can be unit-tested without a database.
 */

export interface OgProfileInput {
  rpNickname?: string | null;
  rankName?: string | null;
  totalXp?: number | null;
  weeklyStreak?: number | null;
  status?: string | null;
}

export interface OgProfileText {
  nickname: string;
  rankName: string;
  xpLabel: string;
  streakLabel: string;
  statusLabel: string;
  title: string;
  description: string;
}

export const PORTAL_OG = {
  title: "BRANGKAS 051 — Sex Money Murder",
  description:
    "Portal brankas 051: setoran mingguan, rank & XP member, standings, dan inventory. Jumat–Kamis WIB.",
  alt: "Emblem 051 — BRANGKAS 051, Sex Money Murder",
} as const;

const FALLBACK_NICKNAME = "Member 051";
const FALLBACK_RANK = "Prospek";

/** Collapse whitespace and hard-truncate with an ellipsis. */
export function truncateOgText(
  value: string | null | undefined,
  maxLength: number
): string {
  const clean = (value ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLength) return clean;
  if (maxLength <= 1) return "…".slice(0, Math.max(0, maxLength));
  return `${clean.slice(0, maxLength - 1).trimEnd()}…`;
}

/** Indonesian thousands grouping (1.250), clamped to a non-negative integer. */
export function formatOgNumber(value: number | null | undefined): string {
  const safe =
    typeof value === "number" && Number.isFinite(value)
      ? Math.max(0, Math.round(value))
      : 0;
  return safe.toLocaleString("id-ID");
}

export function shapeOgProfile(
  input: OgProfileInput | null | undefined
): OgProfileText {
  const nickname =
    truncateOgText(input?.rpNickname, 32) || FALLBACK_NICKNAME;
  const rankName = truncateOgText(input?.rankName, 28) || FALLBACK_RANK;
  const xpLabel = `${formatOgNumber(input?.totalXp)} XP`;
  const streakLabel = `${formatOgNumber(input?.weeklyStreak)} minggu`;
  const statusLabel = input?.status === "INACTIVE" ? "Nonaktif" : "Aktif";

  return {
    nickname,
    rankName,
    xpLabel,
    streakLabel,
    statusLabel,
    title: truncateOgText(`${nickname} — BRANGKAS 051`, 70),
    description: truncateOgText(
      `${nickname} · Rank ${rankName} · ${xpLabel} · Streak ${streakLabel}. ` +
        "Profil member BRANGKAS 051 — Sex Money Murder.",
      180
    ),
  };
}
