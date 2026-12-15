/**
 * Display-only rank labels aligned with the 051 org chart.
 * Stored HoodRank names/enums are never changed: Ketua shows as OG,
 * Wakil as OOG, Junior as Anggota. Enforcer and Bendahara are org
 * roles, not XP ranks, so they only appear in the org chart.
 */
const RANK_DISPLAY_LABELS: Record<string, string> = {
  ketua: "OG",
  wakil: "OOG",
  penasihat: "Penasihat",
  senior: "Senior",
  junior: "Anggota",
  prospek: "Prospek",
};

export function rankDisplayLabel(name: string | null | undefined): string {
  if (!name) return "Prospek";
  return RANK_DISPLAY_LABELS[name.trim().toLowerCase()] ?? name;
}

export function isOgRank(name: string | null | undefined): boolean {
  const normalized = (name ?? "").trim().toLowerCase();
  return normalized === "ketua" || normalized === "og";
}
