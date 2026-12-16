"use client";

import React, { startTransition, useCallback, useEffect, useState } from "react";
import { Check, Clapperboard, Link2, Trash2 } from "lucide-react";
import { useConfirm, useToast } from "@/components/Toast";

interface Act { id: string; title: string; youtubeId: string; synopsisId: string; synopsisEn: string; isPublished: boolean; createdAt: string }

const inputCls = "w-full rounded border border-[#2E2C2B] bg-[#0D0D0D] px-3 py-2.5 text-sm text-[#F2F0EC] outline-none focus:border-[#E32935]";

export default function DashboardActPage() {
  const toast = useToast();
  const confirm = useConfirm();
  const [acts, setActs] = useState<Act[]>([]);
  const [title, setTitle] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [synopsisId, setSynopsisId] = useState("");
  const [synopsisEn, setSynopsisEn] = useState("");
  const [isPublished, setIsPublished] = useState(true);
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/portfolio/acts?all=1", { cache: "no-store" }).catch(() => null);
    if (res?.ok) { const d = await res.json().catch(() => ({})); setActs(Array.isArray(d.acts) ? d.acts : []); }
  }, []);
  useEffect(() => { startTransition(() => { void load(); }); }, [load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      const res = await fetch("/api/portfolio/acts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, youtubeUrl, synopsisId, synopsisEn, isPublished, sortOrder: 0 }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(d.error || "Gagal upload ACT."); return; }
      toast.success(isPublished ? "ACT terbaru tayang paling atas di portofolio." : "ACT disimpan sebagai draft.");
      setTitle(""); setYoutubeUrl(""); setSynopsisId(""); setSynopsisEn("");
      await load();
    } catch { toast.error("Gagal upload ACT. Periksa koneksi."); }
    finally { setBusy(false); }
  }

  async function copyLink(act: Act) {
    const url = `${window.location.origin}/portofolio/act#act-${act.id}`;
    try { await navigator.clipboard.writeText(url); } catch { window.prompt("Salin link ACT:", url); }
    setCopiedId(act.id); setTimeout(() => setCopiedId(null), 2000);
    toast.success("Link ACT kesalin. Setor ke web Badside biar mereka nonton lewat web 051.");
  }

  async function togglePublish(act: Act) {
    const res = await fetch(`/api/portfolio/acts/${act.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: act.title, youtubeUrl: `https://www.youtube.com/watch?v=${act.youtubeId}`, synopsisId: act.synopsisId, synopsisEn: act.synopsisEn, isPublished: !act.isPublished, sortOrder: 0 }) });
    if (res.ok) { toast.success(!act.isPublished ? "ACT tayang." : "ACT jadi draft."); await load(); }
    else toast.error("Gagal ubah status ACT.");
  }

  async function remove(act: Act) {
    const ok = await confirm({ title: "Hapus ACT?", description: `"${act.title}" dihapus permanen dari portofolio.`, confirmLabel: "Hapus", destructive: true });
    if (!ok) return;
    const res = await fetch(`/api/portfolio/acts/${act.id}`, { method: "DELETE" });
    if (res.ok) { toast.success("ACT dihapus."); await load(); } else toast.error("Gagal hapus ACT.");
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-8 p-4 sm:p-6">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.35em] text-[#E32935]">Owner Only</p>
        <h1 className="mt-1 flex items-center gap-3 font-display text-4xl font-bold uppercase tracking-wide text-[#F2F0EC]">
          <Clapperboard className="h-9 w-9 text-[#E32935]" /> Upload ACT Terbaru
        </h1>
        <p className="mt-2 text-sm text-[#A8A5A0]">Tempel link YouTube ACT terbaru, kasih judul + sinopsis, publish. ACT terbaru otomatis paling atas di portofolio dengan badge ACT TERBARU. Salin link-nya buat setor ke web Badside.</p>
      </div>

      <form onSubmit={submit} className="space-y-4 rounded-lg border border-[#2E2C2B] bg-[#141414] p-5">
        <div>
          <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-widest text-[#9E9A97]">Link YouTube</label>
          <input required value={youtubeUrl} onChange={(e) => setYoutubeUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=..." className={inputCls} />
        </div>
        <div>
          <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-widest text-[#9E9A97]">Judul ACT</label>
          <input required maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Contoh: Cross The Line" className={inputCls} />
        </div>
        <div>
          <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-widest text-[#9E9A97]">Sinopsis (Indonesia slang)</label>
          <textarea required maxLength={2000} rows={3} value={synopsisId} onChange={(e) => setSynopsisId(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-widest text-[#9E9A97]">Synopsis (English hood, opsional)</label>
          <textarea maxLength={2000} rows={3} value={synopsisEn} onChange={(e) => setSynopsisEn(e.target.value)} className={inputCls} />
        </div>
        <label className="flex items-center gap-2 text-sm text-[#D6D3D1]">
          <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} className="h-4 w-4 accent-[#E32935]" />
          Publish langsung (tayang paling atas)
        </label>
        <button disabled={busy} className="w-full rounded bg-[#A71924] px-4 py-3 font-display text-sm font-bold uppercase tracking-widest text-white hover:bg-[#E32935] disabled:opacity-50">
          {busy ? "Mengupload..." : "Upload ACT"}
        </button>
      </form>

      <div className="space-y-3">
        <h2 className="font-display text-2xl uppercase tracking-wide text-[#F2F0EC]">Daftar ACT (terbaru di atas)</h2>
        {acts.length === 0 && <p className="text-sm text-[#A8A5A0]">Belum ada ACT dari dashboard. Portofolio masih menampilkan ACT bawaan.</p>}
        {acts.map((act, i) => (
          <div key={act.id} className={`flex flex-wrap items-center gap-3 rounded-lg bg-[#141414] p-4 ${i === 0 && act.isPublished ? "border-2 border-[#E32935]" : "border border-[#2E2C2B]"}`}>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 font-semibold text-[#F2F0EC]">
                {act.title}
                {i === 0 && act.isPublished && <span className="rounded bg-[#E32935] px-2 py-0.5 font-display text-[11px] font-bold uppercase tracking-widest text-white">🔥 ACT Terbaru</span>}
                {!act.isPublished && <span className="rounded border border-[#2E2C2B] px-2 py-0.5 font-mono text-[10px] uppercase text-[#9E9A97]">Draft</span>}
              </p>
              <p className="mt-0.5 truncate font-mono text-xs text-[#9E9A97]">youtube.com/watch?v={act.youtubeId}</p>
            </div>
            <button onClick={() => copyLink(act)} className="inline-flex items-center gap-1.5 rounded border border-[#2E2C2B] px-3 py-2 font-mono text-[11px] uppercase text-[#D6D3D1] hover:border-[#E32935] hover:text-white">
              {copiedId === act.id ? <Check className="h-3.5 w-3.5 text-[#22C55E]" /> : <Link2 className="h-3.5 w-3.5" />}
              {copiedId === act.id ? "Kesalin" : "Salin link ACT"}
            </button>
            <button onClick={() => togglePublish(act)} className="rounded border border-[#2E2C2B] px-3 py-2 font-mono text-[11px] uppercase text-[#D6D3D1] hover:border-[#E32935] hover:text-white">
              {act.isPublished ? "Draft" : "Publish"}
            </button>
            <button onClick={() => remove(act)} aria-label={`Hapus ${act.title}`} className="rounded border border-[#2E2C2B] p-2 text-[#9E9A97] hover:border-[#E32935] hover:text-[#FF6B73]">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
