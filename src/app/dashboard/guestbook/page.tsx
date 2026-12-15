"use client";
import React, { startTransition, useCallback, useEffect, useState } from "react";
import { BookOpenCheck, Check, Trash2, X } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { useConfirm, useToast } from "@/components/Toast";
import { GUESTBOOK_STATUSES, GUESTBOOK_STATUS_META, type GuestbookStatusValue } from "@/lib/guestbook";

interface Row { id: string; name: string; message: string; status: GuestbookStatusValue; reviewedAt: string | null; createdAt: string; reviewedBy: { displayName: string } | null }
type Filter = "ALL" | GuestbookStatusValue;
const FILTER_LABELS: Record<Filter, string> = { ALL: "SEMUA", PENDING: "MENUNGGU", APPROVED: "TAYANG", REJECTED: "DITOLAK" };

function fmt(iso: string) {
  return new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function DashboardGuestbookPage() {
  const toast = useToast();
  const confirm = useConfirm();
  const [list, setList] = useState<Row[]>([]);
  const [filter, setFilter] = useState<Filter>("PENDING");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/portfolio/guestbook/moderation");
      const data = (await res.json().catch(() => ({}))) as { entries?: Row[]; error?: string };
      if (!res.ok) { setError(data.error || "Gagal memuat guestbook."); return; }
      setError(""); setList(data.entries ?? []);
    } catch { setError("Gagal memuat guestbook. Periksa koneksi."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { startTransition(() => { void load(); }); }, [load]);

  async function moderate(row: Row, status: GuestbookStatusValue) {
    setBusyId(row.id);
    try {
      const res = await fetch("/api/portfolio/guestbook/moderation", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: row.id, status }) });
      const data = (await res.json().catch(() => ({}))) as { entry?: Row; error?: string };
      if (!res.ok || !data.entry) { toast.error(data.error || "Gagal moderasi."); return; }
      setList((prev) => prev.map((r) => (r.id === row.id ? data.entry! : r)));
      toast.success(status === "APPROVED" ? "Shoutout tayang di portofolio." : status === "REJECTED" ? "Shoutout ditolak." : "Shoutout balik menunggu.");
    } catch { toast.error("Gagal moderasi. Periksa koneksi."); }
    finally { setBusyId(null); }
  }

  async function remove(row: Row) {
    const ok = await confirm({ title: "Hapus shoutout?", description: `Pesan dari ${row.name} dihapus permanen.`, confirmLabel: "Hapus", destructive: true });
    if (!ok) return;
    setBusyId(row.id);
    try {
      const res = await fetch(`/api/portfolio/guestbook/moderation?id=${row.id}`, { method: "DELETE" });
      if (!res.ok) { const d = (await res.json().catch(() => ({}))) as { error?: string }; toast.error(d.error || "Gagal hapus."); return; }
      setList((prev) => prev.filter((r) => r.id !== row.id));
      toast.success("Shoutout dihapus.");
    } catch { toast.error("Gagal hapus. Periksa koneksi."); }
    finally { setBusyId(null); }
  }

  const visible = filter === "ALL" ? list : list.filter((r) => r.status === filter);
  const counts = (f: Filter) => (f === "ALL" ? list.length : list.filter((r) => r.status === f).length);

  return (
    <div className="space-y-6">
      <header>
        <p className="font-mono text-[11px] uppercase tracking-[0.35em] text-[#E32935]">Portofolio — Moderasi Owner</p>
        <h1 className="mt-1 flex items-center gap-3 font-display text-3xl font-bold uppercase tracking-[0.06em] text-[#F2F0EC]"><BookOpenCheck className="h-7 w-7 text-[#E32935]" aria-hidden="true" /> Guestbook 051</h1>
        <p className="mt-2 text-sm text-[#A8A5A0]">Shoutout pengunjung portofolio. Approve biar tayang, reject atau hapus yang nggak sopan.</p>
      </header>
      <div className="flex flex-wrap gap-2">
        {(["ALL", ...GUESTBOOK_STATUSES] as Filter[]).map((f) => (
          <button key={f} type="button" onClick={() => setFilter(f)} aria-pressed={filter === f}
            className={`min-h-[44px] rounded border px-4 font-display text-sm uppercase tracking-[0.14em] ${filter === f ? "border-[#E32935] bg-[#A71924] text-white" : "border-[#2E2C2B] bg-[#141414] text-[#A8A5A0] hover:text-white"}`}>
            {FILTER_LABELS[f]} ({counts(f)})
          </button>
        ))}
      </div>
      {loading && <p className="text-sm text-[#A8A5A0]">Memuat shoutout...</p>}
      {error && <p role="alert" className="rounded border border-[#E32935]/50 bg-[#410005] px-4 py-3 text-sm text-[#FF6B73]">{error}</p>}
      {!loading && !error && visible.length === 0 && <EmptyState title="Kosong, fam" description="Belum ada shoutout di filter ini." />}
      <ul className="space-y-3">
        {visible.map((row) => (
          <li key={row.id} className="rounded-lg border border-[#2E2C2B] bg-[#141414] p-5">
            <div className="flex flex-wrap items-center gap-3">
              <p className="font-display text-lg uppercase tracking-wider text-[#F2F0EC]">{row.name}</p>
              <span className={`rounded border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.16em] ${GUESTBOOK_STATUS_META[row.status].colorClass}`}>{GUESTBOOK_STATUS_META[row.status].label}</span>
              <span className="font-mono text-[11px] text-[#6E6A66]">{fmt(row.createdAt)} WIB{row.reviewedBy ? ` • oleh ${row.reviewedBy.displayName}` : ""}</span>
            </div>
            <p className="mt-2 whitespace-pre-wrap break-words text-base leading-relaxed text-[#E8E4DE]">{row.message}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {row.status !== "APPROVED" && <button type="button" disabled={busyId === row.id} onClick={() => moderate(row, "APPROVED")} className="inline-flex min-h-[44px] items-center gap-2 rounded bg-[#A71924] px-4 font-display text-sm uppercase tracking-[0.14em] text-white hover:bg-[#E32935] disabled:opacity-60"><Check className="h-4 w-4" aria-hidden="true" /> Approve</button>}
              {row.status !== "REJECTED" && <button type="button" disabled={busyId === row.id} onClick={() => moderate(row, "REJECTED")} className="inline-flex min-h-[44px] items-center gap-2 rounded border border-[#E32935]/60 px-4 font-display text-sm uppercase tracking-[0.14em] text-[#FF6B73] hover:bg-[#410005] disabled:opacity-60"><X className="h-4 w-4" aria-hidden="true" /> Reject</button>}
              <button type="button" disabled={busyId === row.id} onClick={() => remove(row)} className="inline-flex min-h-[44px] items-center gap-2 rounded border border-[#2E2C2B] px-4 font-display text-sm uppercase tracking-[0.14em] text-[#A8A5A0] hover:border-[#E32935] hover:text-white disabled:opacity-60"><Trash2 className="h-4 w-4" aria-hidden="true" /> Hapus</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
