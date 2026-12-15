import type {
  ContributionMethod,
  ContributionStatus,
} from "@/generated/prisma/client";

export const TIMEZONE = "Asia/Jakarta";

/**
 * Weekly quota per method (`min`). There is NO deposit cap: any amount at
 * or above quota is accepted. For item methods (Material, Daun Kanabis)
 * the excess becomes carryover credit that auto-applies to following
 * weeks; Uang IC goes to the treasury as-is with no credit
 * (see contribution-credit.ts).
 * Material quota is 200 per week (Owner decision 2026-12-16, replacing
 * the brief 500 quota; excess over 200 becomes carryover credit).
 */
export const OFFICIAL_CONTRIBUTION_RULES = {
  DAUN_KANABIS: {
    label: "Daun Kanabis",
    unit: "gram / pcs",
    min: 100,
    frequency: "Weekly",
  },
  MATERIAL: {
    label: "Material",
    unit: "pcs",
    min: 200,
    frequency: "Weekly",
  },
  UANG_IC: {
    label: "Uang IC",
    unit: "$ IC",
    min: 25000,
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
  { order: 1, name: "Prospek", badgeColor: "#666666" },
  { order: 2, name: "Junior", badgeColor: "#36B56B" },
  { order: 3, name: "Senior", badgeColor: "#E4B94D" },
  { order: 4, name: "Penasihat", badgeColor: "#E32935" },
  { order: 5, name: "Wakil", badgeColor: "#A71924" },
  { order: 6, name: "Ketua", badgeColor: "#F2F0EC" },
] as const;

export function validateContributionAmount(
  method: ContributionMethod,
  quantity: number
): { valid: boolean; reason?: string } {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return { valid: false, reason: "Quantity must be a positive integer." };
  }
  const rule = OFFICIAL_CONTRIBUTION_RULES[method];
  // No upper limit: overpayment is accepted, excess becomes credit.
  if (quantity < rule.min) {
    return {
      valid: false,
      reason:
        method === "UANG_IC"
          ? `Uang IC minimal $${rule.min.toLocaleString("id-ID")} IC per minggu.`
          : `${rule.label} minimal ${rule.min} per minggu (kelebihan jadi kredit minggu depan).`,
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
    colorClass: "bg-[#0F291A] text-[#86EFAC] border-[#22C55E]/40",
    hex: "#22C55E",
  },
  PENDING: {
    label: "PENDING",
    colorClass: "bg-[#242322] text-[#D6D3D1] border-[#9E9A97]/40",
    hex: "#9E9A97",
  },
  REVIEW: {
    label: "REVIEW",
    colorClass: "bg-[#2B1D08] text-[#FDE68A] border-[#F59E0B]/40",
    hex: "#F59E0B",
  },
  LATE: {
    label: "LATE",
    colorClass: "bg-[#2D1608] text-[#FDBA74] border-[#F97316]/40",
    hex: "#F97316",
  },
  INACTIVE: {
    label: "INACTIVE",
    colorClass: "bg-[#242322] text-[#9E9A97] border-[#524E4C]/60",
    hex: "#524E4C",
  },
};

/**
 * Computes Friday 00:00:00.000 WIB -> Thursday 23:59:59.999 WIB in UTC Date objects.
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

  const dayOfWeek = wibTime.getUTCDay(); // 0 = Sun, 1 = Mon, ..., 5 = Fri, 6 = Sat
  const diffToFriday = dayOfWeek >= 5 ? 5 - dayOfWeek : -(dayOfWeek + 2);

  const fridayWib = new Date(wibTime);
  fridayWib.setUTCDate(wibTime.getUTCDate() + diffToFriday);
  fridayWib.setUTCHours(0, 0, 0, 0);

  const thursdayWib = new Date(fridayWib);
  thursdayWib.setUTCDate(fridayWib.getUTCDate() + 6);
  thursdayWib.setUTCHours(23, 59, 59, 999);

  const startAt = new Date(fridayWib.getTime() - WIB_OFFSET_MS);
  const endAt = new Date(thursdayWib.getTime() - WIB_OFFSET_MS);

  // Week number anchored to the first Friday of the year
  const year = fridayWib.getUTCFullYear();
  const jan1 = new Date(Date.UTC(year, 0, 1));
  const jan1Day = jan1.getUTCDay(); // 0..6
  const offsetToFirstFriday = (5 - jan1Day + 7) % 7;
  const firstFriday = new Date(Date.UTC(year, 0, 1 + offsetToFirstFriday));
  const weekNum =
    fridayWib < firstFriday
      ? 1
      : Math.floor(
          (fridayWib.getTime() - firstFriday.getTime()) / (7 * 86400000)
        ) + 1;

  const weekKey = `${year}-W${String(weekNum).padStart(2, "0")}`;

  const fmt = (d: Date) =>
    `${String(d.getUTCDate()).padStart(2, "0")}/${String(
      d.getUTCMonth() + 1
    ).padStart(2, "0")}/${d.getUTCFullYear()}`;

  const label = `${weekKey} (${fmt(fridayWib)} – ${fmt(thursdayWib)} WIB)`;

  return { weekKey, label, startAt, endAt };
}

export function formatCurrencyIc(amount: number): string {
  return `$${amount.toLocaleString("id-ID")} IC`;
}
