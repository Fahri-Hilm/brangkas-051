/**
 * Sensitive stock categories whose quantities must never reach
 * unauthenticated/public surfaces, regardless of the publicVisible flag.
 * The item may be acknowledged as existing (locked "WAR MODE" card),
 * but its quantity, unit-level detail and movement history stay internal.
 */
export const SENSITIVE_PUBLIC_CATEGORIES = ["AMMO", "KEVLAR"] as const;

export type SensitivePublicCategory =
  (typeof SENSITIVE_PUBLIC_CATEGORIES)[number];

export function isSensitivePublicCategory(category: string): boolean {
  return (SENSITIVE_PUBLIC_CATEGORIES as readonly string[]).includes(category);
}

export interface PublicInventoryItemView {
  id: string;
  name: string;
  category: string;
  currentQuantity: number | null;
  unit: string;
  updatedAt: string;
  sensitive: boolean;
}

/** Redact quantity for sensitive categories before public serialization. */
export function toPublicInventoryItem(item: {
  id: string;
  name: string;
  category: string;
  currentQuantity: number;
  unit: string;
  updatedAt: Date;
}): PublicInventoryItemView {
  const sensitive = isSensitivePublicCategory(item.category);
  return {
    id: item.id,
    name: item.name,
    category: item.category,
    currentQuantity: sensitive ? null : item.currentQuantity,
    unit: item.unit,
    updatedAt: item.updatedAt.toISOString(),
    sensitive,
  };
}

/** Public movement history must not leak sensitive quantities either. */
export function isPublicInventoryTx<T extends { item: { category: string } }>(
  tx: T
): boolean {
  return !isSensitivePublicCategory(tx.item.category);
}
