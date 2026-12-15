/**
 * Pure sidebar-badge logic for the dashboard shell. No database access:
 * the dashboard layout fetches raw counts/rows and passes them here so
 * every badge definition is unit-testable in isolation.
 *
 * Badge definitions:
 * - SETORAN (`contributions`): contributions still in REVIEW awaiting
 *   verification (all periods — a stale REVIEW still needs an operator).
 * - MEMBER (`members`): ACTIVE members who have not submitted in the
 *   current period, i.e. their current-period row is missing or still
 *   PENDING. REVIEW/COMPLETE/LATE count as submitted; an INACTIVE row
 *   carries no obligation for that period and is not counted.
 * - INVENTORY (`inventory`): items at/below their low-stock threshold
 *   (see findLowStockItems in treasurer-ops).
 */

export interface DashboardBadges {
  contributions: number;
  members: number;
  inventory: number;
  scan: number;
}

export const EMPTY_DASHBOARD_BADGES: DashboardBadges = {
  contributions: 0,
  members: 0,
  inventory: 0,
  scan: 0,
};

export type BadgeContributionStatus =
  | "COMPLETE"
  | "PENDING"
  | "REVIEW"
  | "LATE"
  | "INACTIVE";

const SUBMITTED_STATUSES: ReadonlySet<string> = new Set([
  "REVIEW",
  "COMPLETE",
  "LATE",
]);

function sanitizeCount(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.floor(value);
}

/**
 * Counts ACTIVE members without a submission in the current period.
 * `currentContributions` must be the current period's rows only.
 */
export function countMembersWithoutContribution(
  activeMemberIds: readonly string[],
  currentContributions: ReadonlyArray<{
    memberId: string;
    status: BadgeContributionStatus;
  }>
): number {
  const statusByMember = new Map<string, BadgeContributionStatus>();
  for (const row of currentContributions) {
    statusByMember.set(row.memberId, row.status);
  }
  let count = 0;
  for (const memberId of new Set(activeMemberIds)) {
    const status = statusByMember.get(memberId);
    if (status === undefined || status === "PENDING") count += 1;
    // REVIEW/COMPLETE/LATE = already submitted; INACTIVE = no obligation.
    else if (!SUBMITTED_STATUSES.has(status) && status !== "INACTIVE") {
      count += 1;
    }
  }
  return count;
}

export function computeDashboardBadges(input: {
  reviewCount: number;
  activeMemberIds: readonly string[];
  currentContributions: ReadonlyArray<{
    memberId: string;
    status: BadgeContributionStatus;
  }>;
  lowStockCount: number;
  pendingScanCount?: number;
}): DashboardBadges {
  return {
    contributions: sanitizeCount(input.reviewCount),
    members: countMembersWithoutContribution(
      input.activeMemberIds,
      input.currentContributions
    ),
    inventory: sanitizeCount(input.lowStockCount),
    scan: sanitizeCount(input.pendingScanCount ?? 0),
  };
}

export interface NavBadge {
  count: number;
  /** Indonesian screen-reader description, e.g. "3 setoran menunggu review". */
  ariaLabel: string;
}

/** Maps a sidebar href to its badge, or null when hidden (count 0 / no badge). */
export function badgeForNavHref(
  href: string,
  badges: DashboardBadges
): NavBadge | null {
  switch (href) {
    case "/dashboard/contributions":
      return badges.contributions > 0
        ? {
            count: badges.contributions,
            ariaLabel: `${badges.contributions} setoran menunggu review`,
          }
        : null;
    case "/dashboard/members":
      return badges.members > 0
        ? {
            count: badges.members,
            ariaLabel: `${badges.members} member aktif belum setor periode ini`,
          }
        : null;
    case "/dashboard/scan":
      return badges.scan > 0
        ? {
            count: badges.scan,
            ariaLabel: `${badges.scan} scan brangkas menunggu review`,
          }
        : null;
    case "/dashboard/inventory":
      return badges.inventory > 0
        ? {
            count: badges.inventory,
            ariaLabel: `${badges.inventory} item stok menipis`,
          }
        : null;
    default:
      return null;
  }
}
