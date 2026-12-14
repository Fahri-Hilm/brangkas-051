"use client";

import React, { startTransition, useCallback, useEffect, useState } from "react";
import { Inbox, UserRoundPlus } from "lucide-react";
import { TextReveal } from "@/components/SceneMotion";
import { EmptyState } from "@/components/EmptyState";
import { useConfirm, useToast } from "@/components/Toast";
import {
  RECRUITMENT_STATUSES,
  RECRUITMENT_STATUS_META,
  type RecruitmentStatusValue,
} from "@/lib/recruitment";

interface ApplicationRow {
  id: string;
  icName: string;
  nickname: string | null;
  contact: string | null;
  motivation: string | null;
  status: RecruitmentStatusValue;
  reviewedAt: string | null;
  createdAt: string;
  reviewedBy: { displayName: string } | null;
}

type StatusFilter = "ALL" | RecruitmentStatusValue;

const FILTER_LABELS: Record<StatusFilter, string> = {
  ALL: "SEMUA",
  PENDING: "MENUNGGU",
  REVIEWED: "DIREVIEW",
  ACCEPTED: "DITERIMA",
  REJECTED: "DITOLAK",
};

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function DashboardApplicationsPage() {
  const toast = useToast();
  const confirm = useConfirm();
  const [list, setList] = useState<ApplicationRow[]>([]);
  const [filter, setFilter] = useState<StatusFilter>("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/applications");
      const data = (await res.json().catch(() => ({}))) as {
        applications?: ApplicationRow[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Gagal memuat lamaran prospek.");
        return;
      }
      setError("");
      setList(data.applications ?? []);
    } catch {
      setError("Gagal memuat lamaran prospek. Periksa koneksi.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    startTransition(() => {
      void loadData();
    });
  }, [loadData]);

  async function handleStatusChange(
    row: ApplicationRow,
    nextStatus: RecruitmentStatusValue
  ) {
    if (nextStatus === "REJECTED" || nextStatus === "ACCEPTED") {
      const ok = await confirm({
        title:
          nextStatus === "ACCEPTED"
            ? "Terima prospek ini?"
            : "Tolak lamaran ini?",
        description:
          nextStatus === "ACCEPTED"
            ? `"${row.icName}" ditandai DITERIMA. Member tetap perlu dibuat manual lewat menu Member.`
            : `"${row.icName}" ditandai DITOLAK. Status masih bisa diubah lagi dari sini.`,
        confirmLabel: nextStatus === "ACCEPTED" ? "Ya, terima" : "Ya, tolak",
        destructive: nextStatus === "REJECTED",
      });
      if (!ok) return;
    }

    setUpdatingId(row.id);
    try {
      const res = await fetch("/api/applications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: row.id, status: nextStatus }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        application?: ApplicationRow;
        error?: string;
      };
      if (!res.ok || !data.application) {
        toast.error(data.error || "Gagal mengubah status lamaran.");
        return;
      }
      const updated = data.application;
      setList((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      toast.success(
        `Lamaran "${row.icName}" → ${RECRUITMENT_STATUS_META[nextStatus].label}.`
      );
    } catch {
      toast.error("Gagal mengubah status lamaran. Periksa koneksi.");
    } finally {
      setUpdatingId(null);
    }
  }

  const visible =
    filter === "ALL" ? list : list.filter((row) => row.status === filter);
  const pendingCount = list.filter((row) => row.status === "PENDING").length;

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#FF6B73]">
          REKRUTMEN PROSPEK — PRIVAT
        </p>
        <TextReveal
          as="h1"
          className="font-display flex items-center gap-2 text-3xl uppercase tracking-wider"
        >
          <UserRoundPlus className="h-6 w-6 text-[#E32935]" />
          Lamaran Prospek
        </TextReveal>
        <p className="mt-1 text-sm text-[#9E9A97]">
          Lamaran dari halaman publik /join. Hanya Owner &amp; Bendahara yang
          bisa melihat daftar ini.
          {pendingCount > 0 && (
            <>
              {" "}
              <span className="font-mono font-bold text-[#F59E0B]">
                {pendingCount} menunggu review.
              </span>
            </>
          )}
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded border border-[#FF6B73]/50 bg-[#FF6B73]/10 px-4 py-3 text-xs text-[#FF6B73]"
        >
          {error}
        </div>
      )}

      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label="Filter status lamaran"
      >
        {(["ALL", ...RECRUITMENT_STATUSES] as StatusFilter[]).map((value) => {
          const count =
            value === "ALL"
              ? list.length
              : list.filter((row) => row.status === value).length;
          const active = filter === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              aria-pressed={active}
              className={`min-h-[40px] rounded border px-3.5 py-2 font-display text-xs tracking-[0.14em] transition-colors ${
                active
                  ? "border-[#A71924] bg-[#410005] text-[#F2EFE9]"
                  : "border-[#524E4C] bg-[#191919] text-[#9E9A97] hover:text-[#F2EFE9]"
              }`}
            >
              {FILTER_LABELS[value]}{" "}
              <span className="font-mono text-[10px]">({count})</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <p className="font-mono text-xs uppercase tracking-wider text-[#9E9A97]">
          Memuat lamaran…
        </p>
      ) : visible.length === 0 ? (
        <EmptyState
          title={
            filter === "ALL"
              ? "Belum Ada Lamaran"
              : "Tidak Ada Lamaran di Status Ini"
          }
          description="Lamaran prospek yang masuk lewat halaman /join akan muncul di sini untuk direview pengurus."
        />
      ) : (
        <div className="space-y-3">
          {visible.map((row) => {
            const meta = RECRUITMENT_STATUS_META[row.status];
            const busy = updatingId === row.id;
            return (
              <article
                key={row.id}
                className="rounded-lg bg-[#191919] metal-border p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-display break-words text-xl uppercase tracking-wide text-[#F2EFE9]">
                      {row.icName}
                      {row.nickname && (
                        <span className="ml-2 font-mono text-xs normal-case tracking-normal text-[#9E9A97]">
                          “{row.nickname}”
                        </span>
                      )}
                    </h2>
                    <p className="mt-0.5 font-mono text-[11px] text-[#9E9A97]">
                      Masuk {formatDateTime(row.createdAt)} WIB
                      {row.reviewedBy && row.reviewedAt && (
                        <>
                          {" "}
                          • Direview {row.reviewedBy.displayName},{" "}
                          {formatDateTime(row.reviewedAt)} WIB
                        </>
                      )}
                    </p>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center rounded border px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider ${meta.colorClass}`}
                  >
                    {meta.label}
                  </span>
                </div>

                <dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-[220px_1fr]">
                  <div className="rounded bg-[#141414] px-3.5 py-3">
                    <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#9E9A97]">
                      Kontak
                    </dt>
                    <dd className="mt-1 break-words font-mono text-xs text-[#F2EFE9]">
                      {row.contact ?? "— tidak dicantumkan"}
                    </dd>
                  </div>
                  <div className="rounded bg-[#141414] px-3.5 py-3">
                    <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#9E9A97]">
                      Motivasi
                    </dt>
                    <dd className="mt-1 whitespace-pre-wrap break-words text-xs leading-relaxed text-[#B8B3AE]">
                      {row.motivation ?? "— tidak dicantumkan"}
                    </dd>
                  </div>
                </dl>

                <div className="mt-4 flex flex-wrap gap-2">
                  {row.status !== "REVIEWED" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleStatusChange(row, "REVIEWED")}
                      className="min-h-[40px] rounded border border-[#F59E0B]/50 px-3.5 py-2 font-mono text-xs text-[#FDE68A] transition-colors hover:bg-[#2B1D08] disabled:opacity-50"
                    >
                      Tandai Direview
                    </button>
                  )}
                  {row.status !== "ACCEPTED" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleStatusChange(row, "ACCEPTED")}
                      className="min-h-[40px] rounded border border-[#22C55E]/50 px-3.5 py-2 font-mono text-xs text-[#86EFAC] transition-colors hover:bg-[#0F291A] disabled:opacity-50"
                    >
                      Terima
                    </button>
                  )}
                  {row.status !== "REJECTED" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleStatusChange(row, "REJECTED")}
                      className="min-h-[40px] rounded border border-[#E32935]/50 px-3.5 py-2 font-mono text-xs text-[#FF6B73] transition-colors hover:bg-[#410005] disabled:opacity-50"
                    >
                      Tolak
                    </button>
                  )}
                  {row.status !== "PENDING" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleStatusChange(row, "PENDING")}
                      className="min-h-[40px] rounded border border-[#524E4C] px-3.5 py-2 font-mono text-xs text-[#9E9A97] transition-colors hover:text-[#F2EFE9] disabled:opacity-50"
                    >
                      Kembalikan Menunggu
                    </button>
                  )}
                  {busy && (
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#9E9A97]">
                      <Inbox className="h-3.5 w-3.5" aria-hidden="true" />
                      Menyimpan…
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
