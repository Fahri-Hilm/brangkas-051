import { z } from "zod";

/**
 * Rekrutmen Prospek — shared validation + status metadata.
 * Client-safe (no prisma/server imports) so the public /join form and the
 * API routes validate with exactly the same rules. Applications are
 * private: nothing here is ever rendered on a public page.
 */

export const RECRUITMENT_STATUSES = [
  "PENDING",
  "REVIEWED",
  "ACCEPTED",
  "REJECTED",
] as const;

export type RecruitmentStatusValue = (typeof RECRUITMENT_STATUSES)[number];

export const RECRUITMENT_STATUS_META: Record<
  RecruitmentStatusValue,
  { label: string; colorClass: string }
> = {
  PENDING: {
    label: "MENUNGGU REVIEW",
    colorClass: "bg-[#242322] text-[#D6D3D1] border-[#9E9A97]/40",
  },
  REVIEWED: {
    label: "SUDAH DIREVIEW",
    colorClass: "bg-[#2B1D08] text-[#FDE68A] border-[#F59E0B]/40",
  },
  ACCEPTED: {
    label: "DITERIMA",
    colorClass: "bg-[#0F291A] text-[#86EFAC] border-[#22C55E]/40",
  },
  REJECTED: {
    label: "DITOLAK",
    colorClass: "bg-[#410005] text-[#FF6B73] border-[#E32935]/50",
  },
};

/** Length caps — also enforced as maxLength on the form inputs. */
export const RECRUITMENT_LIMITS = {
  icName: 40,
  nickname: 40,
  contact: 80,
  motivation: 500,
} as const;

/** Optional free-text: trim, empty string becomes undefined (stored null). */
function optionalText(max: number, message: string) {
  return z
    .string()
    .trim()
    .max(max, message)
    .optional()
    .transform((value) => (value ? value : undefined));
}

export const joinApplicationSchema = z.object({
  icName: z
    .string()
    .trim()
    .min(2, "Nama IC minimal 2 karakter.")
    .max(
      RECRUITMENT_LIMITS.icName,
      `Nama IC maksimal ${RECRUITMENT_LIMITS.icName} karakter.`
    ),
  nickname: optionalText(
    RECRUITMENT_LIMITS.nickname,
    `Nama panggilan maksimal ${RECRUITMENT_LIMITS.nickname} karakter.`
  ),
  contact: optionalText(
    RECRUITMENT_LIMITS.contact,
    `Kontak maksimal ${RECRUITMENT_LIMITS.contact} karakter.`
  ),
  motivation: optionalText(
    RECRUITMENT_LIMITS.motivation,
    `Motivasi maksimal ${RECRUITMENT_LIMITS.motivation} karakter.`
  ),
  agreesToRules: z.literal(true, {
    message: "Kamu harus menyatakan siap mengikuti aturan setoran 051.",
  }),
  /**
   * Honeypot: real users never see or fill this field. The API silently
   * accepts-and-drops submissions where it is non-empty.
   */
  website: z.string().max(200).optional().default(""),
});

export type JoinApplicationInput = z.infer<typeof joinApplicationSchema>;

export const recruitmentStatusUpdateSchema = z.object({
  id: z.string().uuid("ID lamaran tidak valid."),
  status: z.enum(RECRUITMENT_STATUSES),
});
