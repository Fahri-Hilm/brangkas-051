export type ContributionMethodName = "DAUN_KANABIS" | "MATERIAL" | "UANG_IC";
export type ContributionStatusName =
  | "COMPLETE"
  | "PENDING"
  | "REVIEW"
  | "LATE"
  | "INACTIVE";

export const CONTRIBUTION_ITEM_SETTING_KEYS = {
  DAUN_KANABIS: "contribution_item_daun_kanabis",
  MATERIAL: "contribution_item_material",
} as const;

const DEFAULT_CONTRIBUTION_ITEMS = {
  DAUN_KANABIS: { itemName: "Daun Ganja", category: "DAUN_KANABIS" },
  MATERIAL: { itemName: "Material", category: "MATERIAL" },
} as const;

/**
 * A contribution method always credits one named inventory item. The item can
 * be changed through SystemSetting, but approval never guesses by category.
 */
export function contributionInventoryTarget(
  method: ContributionMethodName,
  settings: Partial<Record<string, string | null | undefined>> = {}
): { itemName: string; category: "DAUN_KANABIS" | "MATERIAL" } | null {
  if (method === "UANG_IC") return null;

  const fallback = DEFAULT_CONTRIBUTION_ITEMS[method];
  const configured = settings[CONTRIBUTION_ITEM_SETTING_KEYS[method]]?.trim();

  return {
    itemName: configured || fallback.itemName,
    category: fallback.category,
  };
}

export function contributionInventoryIdempotencyKey(contributionId: string) {
  // Keep the original key format so existing inventory ledger rows still
  // deduplicate against approvals after this change.
  return `contrib:${contributionId}`;
}

export function contributionFinancialIdempotencyKey(contributionId: string) {
  return `contrib:${contributionId}:financial`;
}

export function shouldResetStreak(
  status: ContributionStatusName | null | undefined,
  latePreservesStreak: boolean
): boolean {
  if (status === "COMPLETE") return false;
  if (status === "LATE" && latePreservesStreak) return false;
  return true;
}

export interface RankThreshold {
  id: string;
  order: number;
  name: string;
  minXp: number | null;
}

/**
 * Automatic rank is all-or-nothing. Partial thresholds are unsafe: with only
 * Prospek configured at 0 XP, every XP grant would demote everyone to Prospek.
 * All-null means promotion stays manual until the Owner configures every rank.
 */
export function validateRankThresholds(
  ranks: RankThreshold[]
): string | null {
  if (ranks.length === 0) return "At least one rank must exist.";

  const sorted = [...ranks].sort((a, b) => a.order - b.order);
  const configured = sorted.filter((rank) => rank.minXp !== null);

  if (configured.length === 0) return null;
  if (configured.length !== sorted.length) {
    return "Set minXp for all ranks, or clear all ranks for manual promotion.";
  }
  if (sorted[0].minXp !== 0) {
    return "The first rank threshold must be 0 XP.";
  }

  for (let i = 1; i < sorted.length; i += 1) {
    if ((sorted[i].minXp ?? 0) <= (sorted[i - 1].minXp ?? 0)) {
      return "Rank XP thresholds must strictly increase by rank order.";
    }
  }

  return null;
}

export function selectAutoRank<T extends RankThreshold>(
  totalXp: number,
  ranks: T[]
): T | null {
  if (validateRankThresholds(ranks) !== null) return null;
  if (ranks.every((rank) => rank.minXp === null)) return null;

  return (
    [...ranks]
      .sort((a, b) => b.order - a.order)
      .find((rank) => (rank.minXp ?? Number.POSITIVE_INFINITY) <= totalXp) ??
    null
  );
}

export type FinancialTxTypeName = "INCOMING" | "OUTGOING" | "ADJUSTMENT";

export function financialLedgerDelta(tx: {
  txType: FinancialTxTypeName;
  amount: number;
}): number {
  if (tx.txType === "OUTGOING") return -tx.amount;
  return tx.amount;
}

export function expectedFinancialReversal(original: {
  txType: FinancialTxTypeName;
  amount: number;
}): { txType: FinancialTxTypeName; amount: number } {
  if (original.txType === "INCOMING") {
    return { txType: "OUTGOING", amount: original.amount };
  }
  if (original.txType === "OUTGOING") {
    return { txType: "INCOMING", amount: original.amount };
  }
  return { txType: "ADJUSTMENT", amount: -original.amount };
}

export type InventoryTxTypeName = "IN" | "OUT" | "ADJUSTMENT";

export function inventoryLedgerDelta(tx: {
  txType: InventoryTxTypeName;
  quantity: number;
}): number {
  if (tx.txType === "OUT") return -tx.quantity;
  return tx.quantity;
}

export function reconcileInventory(
  items: Array<{ id: string; name: string; currentQuantity: number }>,
  transactions: Array<{
    itemId: string;
    txType: InventoryTxTypeName;
    quantity: number;
  }>
) {
  const ledgerByItem = new Map<string, number>();
  for (const tx of transactions) {
    ledgerByItem.set(
      tx.itemId,
      (ledgerByItem.get(tx.itemId) ?? 0) + inventoryLedgerDelta(tx)
    );
  }

  return items.map((item) => {
    const ledgerQuantity = ledgerByItem.get(item.id) ?? 0;
    return {
      itemId: item.id,
      name: item.name,
      storedQuantity: item.currentQuantity,
      ledgerQuantity,
      difference: item.currentQuantity - ledgerQuantity,
    };
  });
}

export function reconcileFinancial(
  transactions: Array<{
    txType: FinancialTxTypeName;
    amount: number;
    verificationStatus: string;
  }>
) {
  let verifiedBalance = 0;
  let verifiedCount = 0;
  let pendingCount = 0;

  for (const tx of transactions) {
    if (tx.verificationStatus === "VERIFIED") {
      verifiedBalance += financialLedgerDelta(tx);
      verifiedCount += 1;
    } else {
      pendingCount += 1;
    }
  }

  return { verifiedBalance, verifiedCount, pendingCount };
}

export function reconcileXp(
  members: Array<{ id: string; rpNickname: string; totalXp: number }>,
  transactions: Array<{ memberId: string; amount: number }>
) {
  const ledgerByMember = new Map<string, number>();
  for (const tx of transactions) {
    ledgerByMember.set(
      tx.memberId,
      (ledgerByMember.get(tx.memberId) ?? 0) + tx.amount
    );
  }

  return members.map((member) => {
    const ledgerXp = ledgerByMember.get(member.id) ?? 0;
    return {
      memberId: member.id,
      rpNickname: member.rpNickname,
      storedXp: member.totalXp,
      ledgerXp,
      difference: member.totalXp - ledgerXp,
    };
  });
}
