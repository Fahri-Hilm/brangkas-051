import { z } from "zod";

/** Guestbook/shoutout portofolio — shared validation, client-safe. */
export const GUESTBOOK_STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;
export type GuestbookStatusValue = (typeof GUESTBOOK_STATUSES)[number];
export const GUESTBOOK_LIMITS = { name: 40, message: 280 } as const;

export const GUESTBOOK_STATUS_META: Record<GuestbookStatusValue, { label: string; colorClass: string }> = {
  PENDING: { label: "MENUNGGU MODERASI", colorClass: "bg-[#2B1D08] text-[#FDE68A] border-[#F59E0B]/40" },
  APPROVED: { label: "TAYANG", colorClass: "bg-[#0F291A] text-[#86EFAC] border-[#22C55E]/40" },
  REJECTED: { label: "DITOLAK", colorClass: "bg-[#410005] text-[#FF6B73] border-[#E32935]/50" },
};

export const guestbookSubmitSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(GUESTBOOK_LIMITS.name, `Nama maksimal ${GUESTBOOK_LIMITS.name} karakter.`),
  message: z.string().trim().min(3, "Pesan minimal 3 karakter.").max(GUESTBOOK_LIMITS.message, `Pesan maksimal ${GUESTBOOK_LIMITS.message} karakter.`),
  website: z.string().max(200).optional().default(""),
});
export type GuestbookSubmitInput = z.infer<typeof guestbookSubmitSchema>;

export const guestbookModerationSchema = z.object({
  id: z.string().uuid("ID shoutout tidak valid."),
  status: z.enum(GUESTBOOK_STATUSES),
});

/** Basic anti-spam: links, repeated-char floods, shout-case floods. */
export function isSpammyGuestbook(name: string, message: string): boolean {
  const text = `${name} ${message}`;
  if (/https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|xyz|top|io|gg)\b/i.test(text)) return true;
  if (/(.)\1{9,}/.test(message)) return true;
  const letters = message.replace(/[^A-Za-z]/g, "");
  if (letters.length >= 30 && letters === letters.toUpperCase()) return true;
  return false;
}
