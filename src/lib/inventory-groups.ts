/**
 * Display grouping for Averon inventory items. Categories stay the DB enum;
 * this only labels/orders them and marks name-level sensitive items.
 *
 * Sensitive decision (conservative): AMMO + KEVLAR categories, plus
 * Heroin, Sabu, and Dirty Money by name, are War Mode on public surfaces.
 * Daun Ganja/Marijuana stay public because they are the gang's published
 * weekly contribution method and already shown on the portal.
 */
export const INVENTORY_CATEGORY_ORDER = [
  "MATERIAL",
  "DAUN_KANABIS",
  "AMMO",
  "KEVLAR",
  "UANG_IC",
  "OTHER_EQUIPMENT",
] as const;

export const INVENTORY_CATEGORY_LABELS: Record<string, string> = {
  MATERIAL: "Material & Olahan",
  DAUN_KANABIS: "Daun Ganja / Marijuana",
  AMMO: "Senjata & Ammo",
  KEVLAR: "Kevlar",
  UANG_IC: "Uang IC / Dirty Money",
  OTHER_EQUIPMENT: "Peralatan & Lainnya",
};

export const SENSITIVE_ITEM_NAMES = ["heroin", "sabu", "dirty money", "uang kotor"];

export function isSensitiveItemName(name: string): boolean {
  return SENSITIVE_ITEM_NAMES.includes(name.trim().toLowerCase());
}

export function groupInventoryItems<T extends { category: string; name: string }>(
  items: T[]
): Array<{ category: string; label: string; items: T[] }> {
  return INVENTORY_CATEGORY_ORDER.map((category) => ({
    category,
    label: INVENTORY_CATEGORY_LABELS[category],
    items: items
      .filter((item) => item.category === category)
      .sort((a, b) => a.name.localeCompare(b.name)),
  })).filter((group) => group.items.length > 0);
}
