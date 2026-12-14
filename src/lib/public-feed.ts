import { isPublicInventoryTx } from "./public-inventory";
import { OFFICIAL_CONTRIBUTION_RULES } from "./rules";

/**
 * Public live-activity feed — pure whitelist mappers.
 *
 * PRIVACY CONTRACT: every mapper below builds a fresh object from an
 * explicit field list. Raw rows may carry proofUrl/proof, notes,
 * usernames, emails, privateNotes, descriptions, etc. — none of that
 * can leak because it is never copied. Sensitive inventory categories
 * (AMMO/KEVLAR) are excluded here as a second line of defence on top
 * of the query-level filter in the route, via `isPublicInventoryTx`.
 */

export type PublicFeedItemType = "contribution" | "announcement" | "inventory";

export interface PublicFeedItem {
  id: string;
  type: PublicFeedItemType;
  /** Short Indonesian headline, e.g. display name or announcement title. */
  title: string;
  /** One-line public detail (method + amount, category, movement). */
  detail: string;
  occurredAt: string;
}

export interface PublicFeedContributionRow {
  id: string;
  status: string;
  method: string | null;
  quantity: number;
  verifiedAt: Date | null;
  submittedAt: Date | null;
  member: { rpNickname: string };
  // Index signature tolerated so tests can prove extra fields are dropped.
  [key: string]: unknown;
}

export interface PublicFeedAnnouncementRow {
  id: string;
  title: string;
  content: string;
  category: string;
  publishedAt: Date | null;
  [key: string]: unknown;
}

export interface PublicFeedInventoryRow {
  id: string;
  txType: string;
  quantity: number;
  createdAt: Date;
  item: { name: string; unit: string; category: string };
  [key: string]: unknown;
}

const METHOD_LABEL: Record<string, string> = {
  DAUN_KANABIS: OFFICIAL_CONTRIBUTION_RULES.DAUN_KANABIS.label,
  MATERIAL: OFFICIAL_CONTRIBUTION_RULES.MATERIAL.label,
  UANG_IC: OFFICIAL_CONTRIBUTION_RULES.UANG_IC.label,
};

function amountLabel(method: string, quantity: number): string {
  const qty = quantity.toLocaleString("id-ID");
  if (method === "UANG_IC") return `$${qty} IC`;
  if (method === "DAUN_KANABIS") return `${qty} gram`;
  return `${qty} pcs`;
}

/** Only verified (COMPLETE/LATE) contributions with a method are public. */
export function toPublicFeedContribution(
  row: PublicFeedContributionRow
): PublicFeedItem | null {
  if (row.status !== "COMPLETE" && row.status !== "LATE") return null;
  if (!row.method || !(row.method in METHOD_LABEL)) return null;
  const occurredAt = row.verifiedAt ?? row.submittedAt;
  if (!occurredAt) return null;
  const late = row.status === "LATE" ? " (terlambat)" : "";
  return {
    id: `contribution:${row.id}`,
    type: "contribution",
    title: row.member.rpNickname,
    detail: `Setoran ${METHOD_LABEL[row.method]} ${amountLabel(row.method, row.quantity)} terverifikasi${late}`,
    occurredAt: occurredAt.toISOString(),
  };
}

export function toPublicFeedAnnouncement(
  row: PublicFeedAnnouncementRow
): PublicFeedItem | null {
  if (!row.publishedAt) return null;
  const excerpt =
    row.content.length > 140
      ? `${row.content.slice(0, 140).trimEnd()}…`
      : row.content;
  return {
    id: `announcement:${row.id}`,
    type: "announcement",
    title: row.title,
    detail: excerpt,
    occurredAt: row.publishedAt.toISOString(),
  };
}

const TX_LABEL: Record<string, string> = {
  IN: "Stok masuk",
  OUT: "Stok keluar",
  ADJUSTMENT: "Penyesuaian stok",
};

/**
 * Public inventory movement. Description/relatedRef/user are never
 * copied; AMMO/KEVLAR movements are dropped entirely.
 */
export function toPublicFeedInventory(
  row: PublicFeedInventoryRow
): PublicFeedItem | null {
  if (!isPublicInventoryTx(row)) return null;
  const label = TX_LABEL[row.txType] ?? "Pergerakan stok";
  return {
    id: `inventory:${row.id}`,
    type: "inventory",
    title: row.item.name,
    detail: `${label} ${Math.abs(row.quantity).toLocaleString("id-ID")} ${row.item.unit}`,
    occurredAt: row.createdAt.toISOString(),
  };
}

/** Merge the three sources newest-first and cap the result. */
export function mergePublicFeed(
  groups: Array<Array<PublicFeedItem | null>>,
  limit: number
): PublicFeedItem[] {
  const capped = Math.min(50, Math.max(1, Math.floor(limit) || 20));
  return groups
    .flat()
    .filter((item): item is PublicFeedItem => item !== null)
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
    .slice(0, capped);
}

/** Parse/clamp the `?limit=` query param (default 20, max 50). */
export function parseFeedLimit(raw: string | null): number {
  const parsed = Number(raw);
  if (!raw || !Number.isFinite(parsed)) return 20;
  return Math.min(50, Math.max(1, Math.floor(parsed)));
}
