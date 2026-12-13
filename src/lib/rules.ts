import type {
  ContributionMethod,
  ContributionStatus,
} from "@/generated/prisma/client";

export const TIMEZONE = "Asia/Jakarta";

export const OFFICIAL_CONTRIBUTION_RULES = {
  DAUN_KANABIS: {
    label: "Daun Kanabis",
    unit: "gram / pcs",
    min: 100,
    max: 150,
    frequency: "Weekly",
  },
  MATERIAL: {
    label: "Material",
    unit: "pcs",
    min: 200,
    max: 250,
    frequency: "Weekly",
  },
  UANG_IC: {
    label: "Uang IC",
    unit: "$ IC",
    min: 25000,
    max: 25000,
    frequency: "Weekly",
  },
} as const;

export const AMMO_OFFICIAL_PRICE = {
  quantity: 50,
  priceIc: 17500,
  label: "50 Ammo = $17.500 IC",
};

export const XP_REWARDS = {
  VALID_ON_TIME: 100,
  VALID_LATE: 50,
  NONE_OR_INVALID: 0,
} as const;

export const OFFICIAL_DEFAULT_HOOD_RANKS = [
  { order: 1, name: "New Face", badgeColor: "#666666" },
  { order: 2, name: "Block Member", badgeColor: "#999999" },
  { order: 3, name: "Recognized Member", badgeColor: "#36B56B" },
  { order: 4, name: "Street Veteran", badgeColor: "#E4B94D" },
  { order: 5, name: "Hood Veteran", badgeColor: "#E32935" },
  { order: 6, name: "Original Member", badgeColor: "#A71924" },
  { order: 7, name: "Hood Legend", badgeColor: "#F2F0EC" },
] as const;

export function validateContributionAmount(
  method: ContributionMethod,
  quantity: number
): { valid: boolean; reason?: string } {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return { valid: false, reason: "Quantity must be a positive integer." };
  }
  const rule = OFFICIAL_CONTRIBUTION_RULES[method];
  if (quantity < rule.min || quantity > rule.max) {
    if (method === "UANG_IC") {
      return {
        valid: false,
        reason: `Uang IC contribution must be exactly $${rule.min.toLocaleString("id-ID")} IC.`,
      };
    }
    return {
      valid: false,
      reason: `${rule.label} must be between ${rule.min} and ${rule.max}.`,
    };
  }
  return { valid: true };
}

export const CONTRIBUTION_STATUS_META: Record<
  ContributionStatus,
  { label: string; colorClass: string; hex: string }
> = {
  COMPLETE: {
    label: "COMPLETE",
    colorClass: "bg-[#36B56B]/15 text-[#36B56B] border-[#36B56B]/40",
    hex: "#36B56B",
  },
  PENDING: {
    label: "PENDING",
    colorClass: "bg-[#D94B4B]/15 text-[#D94B4B] border-[#D94B4B]/40",
    hex: "#D94B4B",
  },
  REVIEW: {
    label: "REVIEW",
    colorClass: "bg-[#E4B94D]/15 text-[#E4B94D] border-[#E4B94D]/40",
    hex: "#E4B94D",
  },
  LATE: {
    label: "LATE",
    colorClass: "bg-orange-500/15 text-orange-400 border-orange-500/40",
    hex: "#F97316",
  },
  INACTIVE: {
    label: "INACTIVE",
    colorClass: "bg-[#666666]/20 text-[#999999] border-[#666666]/40",
    hex: "#666666",
  },
};

/**
 * Computes Monday 00:00:00.000 WIB -> Sunday 23:59:59.999 WIB in UTC Date objects.
 * WIB is fixed at UTC+7 (Asia/Jakarta has no DST).
 */
export function getJakartaWeekBounds(referenceDate: Date = new Date()): {
  weekKey: string;
  label: string;
  startAt: Date;
  endAt: Date;
} {
  const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
  const wibTime = new Date(referenceDate.getTime() + WIB_OFFSET_MS);

  const dayOfWeek = wibTime.getUTCDay(); // 0 = Sun, 1 = Mon, ... 6 = Sat
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

  const mondayWib = new Date(wibTime);
  mondayWib.setUTCDate(wibTime.getUTCDate() + diffToMonday);
  mondayWib.setUTCHours(0, 0, 0, 0);

  const sundayWib = new Date(mondayWib);
  sundayWib.setUTCDate(mondayWib.getUTCDate() + 6);
  sundayWib.setUTCHours(23, 59, 59, 999);

  const startAt = new Date(mondayWib.getTime() - WIB_OFFSET_MS);
  const endAt = new Date(sundayWib.getTime() - WIB_OFFSET_MS);

  // ISO week number calculation based on Thursday of the WIB week
  const thursdayWib = new Date(mondayWib);
  thursdayWib.setUTCDate(mondayWib.getUTCDate() + 3);
  const isoYear = thursdayWib.getUTCFullYear();
  const jan4 = new Date(Date.UTC(isoYear, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const firstMonday = new Date(jan4);
  firstMonday.setUTCDate(jan4.getUTCDate() - jan4Day + 1);
  const weekNum =
    Math.floor((mondayWib.getTime() - firstMonday.getTime()) / (7 * 86400000)) +
    1;

  const weekKey = `${isoYear}-W${String(weekNum).padStart(2, "0")}`;

  const fmt = (d: Date) =>
    `${String(d.getUTCDate()).padStart(2, "0")}/${String(
      d.getUTCMonth() + 1
    ).padStart(2, "0")}/${d.getUTCFullYear()}`;

  const label = `${weekKey} (${fmt(mondayWib)} – ${fmt(sundayWib)} WIB)`;

  return { weekKey, label, startAt, endAt };
}

export function formatCurrencyIc(amount: number): string {
  return `$${amount.toLocaleString("id-ID")} IC`;
}
