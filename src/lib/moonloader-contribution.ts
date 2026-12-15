import { z } from "zod";

/**
 * MoonLoader contribution ingest (v2): in-game deposit reports land as
 * REVIEW contributions for treasurer approval. Pure helpers here so the
 * mapping/dedupe rules are unit-testable without a database.
 */

export const moonloaderContributionSchema = z.object({
  memberName: z.string().trim().min(1).max(64),
  method: z.enum(["MATERIAL", "DAUN_KANABIS", "UANG_IC"]),
  quantity: z.number().int().positive().max(10_000_000),
  source: z.enum(["command", "logs"]).default("command"),
  clientId: z.string().trim().min(4).max(120),
  detail: z.string().trim().max(300).optional(),
});

export type MoonloaderContributionInput = z.infer<
  typeof moonloaderContributionSchema
>;

/** Marker embedded in contribution notes for dedupe + audit trail. */
export function moonloaderMarker(clientId: string): string {
  return `[ML:${clientId}]`;
}

export function notesContainMarker(
  notes: string | null | undefined,
  clientId: string
): boolean {
  return Boolean(notes && notes.includes(moonloaderMarker(clientId)));
}

/**
 * Map a Logs Brankas SIMPAN detail to a contribution method.
 * Returns null for anything that is not a quota deposit
 * (weapons, other items, dirty money) — those stay archive-only.
 */
export function methodFromLogDetail(
  category: string | null | undefined,
  detail: string
): "MATERIAL" | "DAUN_KANABIS" | "UANG_IC" | null {
  const text = `${category ?? ""} ${detail}`.toLowerCase();
  if (/dirty|kotor/.test(text)) return null;
  if (/material/.test(text)) return "MATERIAL";
  if (/marjun|daun|ganja|marijuana|kanabis/.test(text)) return "DAUN_KANABIS";
  if (/kas|uang|cash|money|saldo/.test(text)) return "UANG_IC";
  return null;
}

/** Extract the deposited amount from a log detail ("Material x200", "$25.000"). */
export function quantityFromLogDetail(detail: string): number | null {
  const match = detail.match(/([\d][\d.,]*)\s*(?:x|pcs|unit)?\s*$/i) ??
    detail.match(/\$?\s*([\d][\d.,]*)/);
  if (!match) return null;
  const value = Number(match[1].replace(/[.,]/g, ""));
  return Number.isInteger(value) && value > 0 ? value : null;
}

/** Normalize for matching: lowercase, underscore/space/dot equivalent. */
export function normalizeMemberName(name: string): string {
  return name.toLowerCase().replace(/[_\s.]+/g, " ").trim();
}

export type MemberNameMatch<T extends { rpNickname: string }> =
  | { kind: "exact" | "unique"; member: T }
  | { kind: "ambiguous"; candidates: T[] }
  | { kind: "none" };

/**
 * Match a partial name (first OR last name) to the member list.
 * Exact full-name wins; otherwise a token (split by underscore/space)
 * or substring match must be unique, else ambiguous — never guess.
 */
export function matchMemberName<T extends { rpNickname: string }>(
  query: string,
  members: T[]
): MemberNameMatch<T> {
  const q = normalizeMemberName(query);
  if (!q) return { kind: "none" };
  const exact = members.filter((m) => normalizeMemberName(m.rpNickname) === q);
  if (exact.length === 1) return { kind: "exact", member: exact[0] };
  if (exact.length > 1) return { kind: "ambiguous", candidates: exact };
  const token = members.filter((m) =>
    normalizeMemberName(m.rpNickname).split(" ").includes(q)
  );
  if (token.length === 1) return { kind: "unique", member: token[0] };
  if (token.length > 1) return { kind: "ambiguous", candidates: token };
  const partial = members.filter((m) =>
    normalizeMemberName(m.rpNickname).includes(q)
  );
  if (partial.length === 1) return { kind: "unique", member: partial[0] };
  if (partial.length > 1) return { kind: "ambiguous", candidates: partial };
  return { kind: "none" };
}
