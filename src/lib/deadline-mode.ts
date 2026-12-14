import { getJakartaWeekBounds } from "./rules";

/**
 * Mode Tutup Buku — pure deadline classification for the weekly
 * contribution period (Jumat 00:00 WIB s.d. Kamis 23:59:59.999 WIB,
 * Asia/Jakarta). No database, env, or DOM access: safe on server,
 * client, and in unit tests.
 *
 * Modes:
 * - `normal`        : more than 24h before the deadline.
 * - `h24`           : (6h, 24h] before the deadline — H-24 focus.
 * - `h6`            : (0, 6h] before the deadline — final push.
 * - `overdue-recap` : at/after the deadline instant. Only reachable
 *   when the caller passes an explicit `deadlineAt` (e.g. the period
 *   row's `endAt`); without one, the deadline is derived from the
 *   current Jakarta week, which always rolls forward to next Kamis.
 *
 * The `<= 0` overdue boundary intentionally matches
 * `classifyReminderWindow` in treasurer-ops.ts so portal and
 * dashboard never disagree about when the book is closed.
 */

export type DeadlineMode = "normal" | "h24" | "h6" | "overdue-recap";

export const DEADLINE_H24_MS = 24 * 60 * 60 * 1000;
export const DEADLINE_H6_MS = 6 * 60 * 60 * 1000;

export interface DeadlineCountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export interface DeadlineModeInfo {
  mode: DeadlineMode;
  /** True for h24/h6 — the window where Mode Tutup Buku takes focus. */
  isTutupBukuWindow: boolean;
  /** Deadline instant (Kamis 23:59:59.999 WIB) as a UTC Date. */
  deadlineAt: Date;
  /** Start of the period the deadline belongs to, when derivable. */
  periodStartAt: Date | null;
  weekKey: string | null;
  periodLabel: string | null;
  /** Signed ms until the deadline; <= 0 once overdue. */
  msRemaining: number;
  /** Ms elapsed since the deadline; 0 while still open. */
  msOverdue: number;
  /** Countdown parts from max(0, msRemaining), for giant displays. */
  countdown: DeadlineCountdownParts;
}

function assertValidDate(value: Date, name: string): void {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
    throw new RangeError(`${name} must be a valid Date`);
  }
}

/** Classify a signed ms-remaining value into a deadline mode. */
export function classifyDeadlineMs(msRemaining: number): DeadlineMode {
  if (!Number.isFinite(msRemaining)) {
    throw new RangeError("msRemaining must be a finite number");
  }
  if (msRemaining <= 0) return "overdue-recap";
  if (msRemaining <= DEADLINE_H6_MS) return "h6";
  if (msRemaining <= DEADLINE_H24_MS) return "h24";
  return "normal";
}

/** Split a non-negative duration into d/h/m/s countdown parts. */
export function countdownParts(ms: number): DeadlineCountdownParts {
  const clamped = Math.max(0, Math.floor(ms));
  return {
    days: Math.floor(clamped / 86_400_000),
    hours: Math.floor((clamped % 86_400_000) / 3_600_000),
    minutes: Math.floor((clamped % 3_600_000) / 60_000),
    seconds: Math.floor((clamped % 60_000) / 1000),
  };
}

/**
 * Resolve the deadline mode for `now`.
 *
 * Pass `deadlineAt` (the period's `endAt`) whenever one is known —
 * that is what makes `overdue-recap` observable for a period whose
 * book has closed but whose successor has not been opened yet.
 * Without it, the current Asia/Jakarta week (Fri–Thu) is derived via
 * `getJakartaWeekBounds`, so the deadline is always the coming
 * Kamis 23:59:59.999 WIB.
 */
export function getDeadlineMode(
  now: Date = new Date(),
  deadlineAt?: Date
): DeadlineModeInfo {
  assertValidDate(now, "now");
  if (deadlineAt !== undefined) assertValidDate(deadlineAt, "deadlineAt");

  const bounds = deadlineAt ? null : getJakartaWeekBounds(now);
  const deadline = deadlineAt ?? bounds!.endAt;
  const msRemaining = deadline.getTime() - now.getTime();
  const mode = classifyDeadlineMs(msRemaining);

  return {
    mode,
    isTutupBukuWindow: mode === "h24" || mode === "h6",
    deadlineAt: deadline,
    periodStartAt: bounds ? bounds.startAt : null,
    weekKey: bounds ? bounds.weekKey : null,
    periodLabel: bounds ? bounds.label : null,
    msRemaining,
    msOverdue: msRemaining < 0 ? -msRemaining : 0,
    countdown: countdownParts(msRemaining),
  };
}

/** Indonesian label for each mode, shared by portal and dashboard. */
export const DEADLINE_MODE_LABEL: Record<DeadlineMode, string> = {
  normal: "Periode Berjalan",
  h24: "Mode Tutup Buku — H-24",
  h6: "Mode Tutup Buku — H-6",
  "overdue-recap": "Buku Ditutup — Rekap Periode",
};
