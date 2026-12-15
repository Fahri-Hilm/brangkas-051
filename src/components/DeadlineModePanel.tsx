"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Hourglass, Lock } from "lucide-react";
import {
  DEADLINE_MODE_LABEL,
  getDeadlineMode,
} from "@/lib/deadline-mode";
import { rankDisplayLabel } from "@/lib/rank-labels";
import { OFFICIAL_CONTRIBUTION_RULES } from "@/lib/rules";
import type { WeeklyRecap } from "@/lib/treasurer-ops";

export interface BelumSetorMember {
  /** Display name only (rpNickname) — never username/email. */
  name: string;
  /** Contribution status; REVIEW renders as "menunggu review". */
  status?: string;
  rankName?: string | null;
}

export interface DeadlineRecapSummary {
  label?: string | null;
  recap: WeeklyRecap;
}

export interface DeadlineModePanelProps {
  /** Period endAt ISO string (Kamis 23:59:59.999 WIB). */
  periodEndAt: string;
  periodLabel?: string | null;
  belumSetor: BelumSetorMember[];
  completedCount?: number;
  activeMembersCount?: number;
  compliancePct?: number;
  previousRecap?: DeadlineRecapSummary | null;
  /** "portal" (default) or "dashboard" — same data, tighter heading. */
  variant?: "portal" | "dashboard";
  /** Render even in normal mode (dashboard preview / parent wiring). */
  forceShow?: boolean;
  className?: string;
}

const pad = (n: number) => String(n).padStart(2, "0");

function recapTotalLabel(
  method: keyof typeof OFFICIAL_CONTRIBUTION_RULES,
  total: number
): string {
  const rule = OFFICIAL_CONTRIBUTION_RULES[method];
  if (method === "UANG_IC") return `$${total.toLocaleString("id-ID")} IC`;
  const unit = method === "DAUN_KANABIS" ? "gram" : "pcs";
  return `${total.toLocaleString("id-ID")} ${unit} ${rule.label}`;
}

/**
 * Mode Tutup Buku panel — reusable on portal and dashboard.
 *
 * Self-hiding in `normal` mode (unless `forceShow`); takes over with
 * a giant countdown + belum-setor focus in h24/h6, and switches to
 * previous-period recap framing once the book is closed
 * (overdue-recap). All data arrives via props; this component never
 * fetches, so the parent controls exactly what is exposed.
 */
export function DeadlineModePanel({
  periodEndAt,
  periodLabel,
  belumSetor,
  completedCount,
  activeMembersCount,
  compliancePct,
  previousRecap,
  variant = "portal",
  forceShow = false,
  className = "",
}: DeadlineModePanelProps) {
  const deadline = useMemo(() => new Date(periodEndAt), [periodEndAt]);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  if (Number.isNaN(deadline.getTime())) return null;

  const info = getDeadlineMode(new Date(nowMs), deadline);
  if (info.mode === "normal" && !forceShow) return null;

  const overdue = info.mode === "overdue-recap";
  const finalPush = info.mode === "h6";
  const { days, hours, minutes, seconds } = info.countdown;
  const giant =
    days > 0
      ? `${days}H ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
      : `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;

  const belum = belumSetor.filter((m) => m.status !== "REVIEW");
  const review = belumSetor.filter((m) => m.status === "REVIEW");
  const deadlineText = `${new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(deadline)} WIB`;

  return (
    <section
      aria-labelledby="tutup-buku-heading"
      className={`pub-locked relative overflow-hidden rounded-lg border p-5 sm:p-7 ${
        finalPush || overdue
          ? "border-[#E32935]/70"
          : "border-[#A71924]/50"
      } ${className}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded border border-[#E32935]/60 bg-[#410005] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#FF6B73]">
          {overdue ? (
            <Lock className="h-3 w-3" aria-hidden="true" />
          ) : (
            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
          )}
          {DEADLINE_MODE_LABEL[info.mode]}
        </span>
        {periodLabel ? (
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#9E9A97]">
            {periodLabel}
          </span>
        ) : null}
      </div>

      <h2
        id="tutup-buku-heading"
        className="mt-3 font-display text-2xl uppercase tracking-wider text-[#F2EFE9] sm:text-3xl"
      >
        {overdue
          ? "Buku Periode Ini Ditutup"
          : finalPush
            ? "Enam Jam Terakhir — Setor Sekarang"
            : "Tutup Buku Dalam 24 Jam"}
      </h2>
      <p className="mt-1 text-sm text-[#B8B3AE]">
        Deadline {deadlineText}
        {typeof compliancePct === "number" &&
        typeof completedCount === "number" &&
        typeof activeMembersCount === "number"
          ? ` • Kepatuhan ${compliancePct}% (${completedCount}/${activeMembersCount} terverifikasi)`
          : ""}
        {variant === "dashboard"
          ? " • Fokuskan pengingat ke nama di bawah."
          : ""}
      </p>

      <p
        className={`mt-4 font-mono font-bold tabular-nums leading-none tracking-tight ${
          finalPush || overdue ? "text-[#E32935]" : "text-[#F2EFE9]"
        } text-[clamp(2.6rem,11vw,5.5rem)]`}
        aria-label={
          overdue
            ? "Deadline sudah lewat"
            : `Sisa waktu ${days} hari ${hours} jam ${minutes} menit ${seconds} detik`
        }
      >
        {overdue ? "00:00:00" : giant}
      </p>
      <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.25em] text-[#9E9A97]">
        {overdue
          ? "Menunggu periode Jumat berikutnya"
          : "Jam : Menit : Detik menuju Kamis 23:59 WIB"}
      </p>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Belum-setor focus */}
        <div className="rounded bg-[#141414]/90 p-4 metal-border">
          <h3 className="flex items-center gap-2 font-display text-base uppercase tracking-wider text-[#F2EFE9]">
            <Hourglass className="h-4 w-4 text-[#E32935]" aria-hidden="true" />
            Belum Setor ({belum.length})
            {review.length > 0 ? (
              <span className="font-mono text-[11px] normal-case tracking-normal text-[#F59E0B]">
                + {review.length} menunggu review
              </span>
            ) : null}
          </h3>
          {belumSetor.length === 0 ? (
            <p className="mt-3 flex items-center gap-2 text-sm text-[#86EFAC]">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Semua member aktif sudah terverifikasi. Buku bersih.
            </p>
          ) : (
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {[...belum, ...review].map((member, index) => (
                <li
                  key={`${member.name}-${index}`}
                  className={`max-w-full truncate rounded border px-2.5 py-1.5 font-mono text-xs ${
                    member.status === "REVIEW"
                      ? "border-[#F59E0B]/50 bg-[#2B1D08] text-[#FDE68A]"
                      : "border-[#E32935]/40 bg-[#410005]/60 text-[#FFDAD7]"
                  }`}
                  title={
                    member.status === "REVIEW"
                      ? `${member.name} — menunggu review`
                      : `${member.name} — belum setor`
                  }
                >
                  {member.name}
                  {member.rankName ? (
                    <span className="text-[#9E9A97]"> • {rankDisplayLabel(member.rankName)}</span>
                  ) : null}
                  {member.status === "REVIEW" ? " • review" : ""}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Previous period recap */}
        <div className="rounded bg-[#141414]/90 p-4 metal-border">
          <h3 className="font-display text-base uppercase tracking-wider text-[#F2EFE9]">
            Rekap Periode Sebelumnya
          </h3>
          {previousRecap ? (
            <div className="mt-3 space-y-2 text-sm text-[#B8B3AE]">
              {previousRecap.label ? (
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#9E9A97]">
                  {previousRecap.label}
                </p>
              ) : null}
              <p>
                Kepatuhan{" "}
                <strong className="font-mono text-[#F2EFE9]">
                  {previousRecap.recap.compliancePercent}%
                </strong>{" "}
                ({previousRecap.recap.verified}/{previousRecap.recap.obligated}{" "}
                terverifikasi)
              </p>
              <ul className="space-y-1 font-mono text-xs">
                {(
                  Object.keys(
                    OFFICIAL_CONTRIBUTION_RULES
                  ) as Array<keyof typeof OFFICIAL_CONTRIBUTION_RULES>
                ).map((method) => (
                  <li key={method} className="flex justify-between gap-3">
                    <span>{OFFICIAL_CONTRIBUTION_RULES[method].label}</span>
                    <span className="tabular-nums text-[#F2EFE9]">
                      {recapTotalLabel(
                        method,
                        previousRecap.recap.totalsByMethod[method]
                      )}
                    </span>
                  </li>
                ))}
              </ul>
              {previousRecap.recap.topStreaks.length > 0 ? (
                <p className="font-mono text-[11px] text-[#9E9A97]">
                  Streak teratas:{" "}
                  {previousRecap.recap.topStreaks
                    .map((s) => `${s.name} (${s.streak} mgg)`)
                    .join(" • ")}
                </p>
              ) : null}
            </div>
          ) : (
            <p className="mt-3 text-sm text-[#9E9A97]">
              Belum ada periode sebelumnya tercatat.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
