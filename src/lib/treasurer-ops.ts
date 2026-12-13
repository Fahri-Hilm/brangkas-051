/**
 * Pure treasurer operations logic (Fase 4). No database or env access here,
 * so every rule is unit-testable in isolation.
 */

export type InventoryCategoryName =
  | "DAUN_KANABIS"
  | "MATERIAL"
  | "UANG_IC"
  | "AMMO"
  | "KEVLAR"
  | "OTHER_EQUIPMENT";

export type ContributionMethodName = "DAUN_KANABIS" | "MATERIAL" | "UANG_IC";

export type ContributionStatusName =
  | "COMPLETE"
  | "PENDING"
  | "REVIEW"
  | "LATE"
  | "INACTIVE";

export const LOW_STOCK_SETTING_KEY = "low_stock_thresholds";
export const WEEKLY_CASH_TARGET_SETTING_KEY = "weekly_cash_target_ic";

/** Default low-stock threshold per category. 0 means "no alert". */
export const DEFAULT_LOW_STOCK_THRESHOLDS: Record<InventoryCategoryName, number> = {
  AMMO: 100,
  KEVLAR: 5,
  MATERIAL: 200,
  DAUN_KANABIS: 100,
  UANG_IC: 0,
  OTHER_EQUIPMENT: 0,
};

export type LowStockThresholds = Record<string, number>;

function validThreshold(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return null;
  }
  return Math.floor(value);
}

/**
 * Parses the `low_stock_thresholds` SystemSetting JSON. Keys may be an
 * inventory item name or a category name. Anything invalid falls back to
 * the category defaults; a single bad entry never breaks the rest.
 */
export function parseLowStockThresholds(
  raw: string | null | undefined
): LowStockThresholds {
  const thresholds: LowStockThresholds = { ...DEFAULT_LOW_STOCK_THRESHOLDS };
  if (!raw) return thresholds;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return thresholds;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return thresholds;
  }
  for (const [key, value] of Object.entries(parsed)) {
    const threshold = validThreshold(value);
    if (threshold !== null && key.trim().length > 0) {
      thresholds[key] = threshold;
    }
  }
  return thresholds;
}

export function thresholdForItem(
  item: { name: string; category: InventoryCategoryName },
  thresholds: LowStockThresholds
): number {
  if (Object.prototype.hasOwnProperty.call(thresholds, item.name)) {
    return thresholds[item.name];
  }
  return thresholds[item.category] ?? 0;
}

export interface LowStockItem {
  name: string;
  category: InventoryCategoryName;
  currentQuantity: number;
  unit: string;
  threshold: number;
}

export function findLowStockItems(
  items: Array<{
    name: string;
    category: InventoryCategoryName;
    currentQuantity: number;
    unit: string;
  }>,
  rawThresholds: string | null | undefined
): LowStockItem[] {
  const thresholds = parseLowStockThresholds(rawThresholds);
  return items
    .map((item) => ({ ...item, threshold: thresholdForItem(item, thresholds) }))
    .filter(
      (item) => item.threshold > 0 && item.currentQuantity <= item.threshold
    );
}

export interface CashTargetProgress {
  target: number;
  collected: number;
  remaining: number;
  percent: number;
}

/**
 * Weekly Uang IC target progress. Returns null when the target setting is
 * missing/invalid/non-positive, so the dashboard hides the target instead
 * of inventing a number.
 */
export function cashTargetProgress(
  rawTarget: string | null | undefined,
  collectedIc: number
): CashTargetProgress | null {
  const target = Number(rawTarget);
  if (!rawTarget || !Number.isFinite(target) || target <= 0) return null;
  const collected = Math.max(0, Math.floor(collectedIc) || 0);
  const wholeTarget = Math.floor(target);
  return {
    target: wholeTarget,
    collected,
    remaining: Math.max(0, wholeTarget - collected),
    percent: Math.min(100, Math.round((collected / wholeTarget) * 100)),
  };
}

export type ReminderWindow = "H24" | "H6" | "OVERDUE";

/** Classifies how close a period deadline is. Null means "not yet". */
export function classifyReminderWindow(
  endAt: Date,
  now: Date
): ReminderWindow | null {
  const msLeft = endAt.getTime() - now.getTime();
  if (msLeft <= 0) return "OVERDUE";
  if (msLeft <= 6 * 3600 * 1000) return "H6";
  if (msLeft <= 24 * 3600 * 1000) return "H24";
  return null;
}

export interface RecapContribution {
  status: ContributionStatusName;
  method: ContributionMethodName | null;
  quantity: number;
  memberName: string;
  weeklyStreak: number;
}

export interface WeeklyRecap {
  obligated: number;
  verified: number;
  compliancePercent: number;
  totalsByMethod: Record<ContributionMethodName, number>;
  pendingCount: number;
  reviewCount: number;
  topStreaks: Array<{ name: string; streak: number }>;
}

/**
 * Recap over one period's contribution rows. INACTIVE rows carry no
 * obligation and are excluded entirely. Only verified (COMPLETE/LATE)
 * quantities count toward method totals.
 */
export function computeWeeklyRecap(
  contributions: RecapContribution[]
): WeeklyRecap {
  const obligated = contributions.filter((c) => c.status !== "INACTIVE");
  const verifiedRows = obligated.filter(
    (c) => c.status === "COMPLETE" || c.status === "LATE"
  );
  const totalsByMethod: Record<ContributionMethodName, number> = {
    DAUN_KANABIS: 0,
    MATERIAL: 0,
    UANG_IC: 0,
  };
  for (const row of verifiedRows) {
    if (row.method) totalsByMethod[row.method] += row.quantity;
  }
  const topStreaks = obligated
    .filter((c) => c.weeklyStreak > 0)
    .map((c) => ({ name: c.memberName, streak: c.weeklyStreak }))
    .sort((a, b) => b.streak - a.streak || a.name.localeCompare(b.name))
    .slice(0, 5);

  return {
    obligated: obligated.length,
    verified: verifiedRows.length,
    compliancePercent:
      obligated.length === 0
        ? 0
        : Math.round((verifiedRows.length / obligated.length) * 100),
    totalsByMethod,
    pendingCount: obligated.filter((c) => c.status === "PENDING").length,
    reviewCount: obligated.filter((c) => c.status === "REVIEW").length,
    topStreaks,
  };
}
