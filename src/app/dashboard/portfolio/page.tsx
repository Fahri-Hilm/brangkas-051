"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Film, PlusCircle, Trash2, ExternalLink } from "lucide-react";

interface ActRow {
  id: string;
  actNumber: number;
  title: string;
  description: string | null;
  platform: "YOUTUBE" | "TIKTOK";
  sourceUrl: string;
  embedUrl: string;
  isPublished: boolean;
}

export default function DashboardPortfolioPage() {
  const [acts, setActs] = useState<ActRow[]>([]);
  const [title, setTitle] = useState("");
  const [actNumber, setActNumber] = useState("");
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadActs() {
    setLoading(true);
    try {
      const res = await fetch("/api/portfolio-acts");
      const data = await res.json();
      setActs(data.acts ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadActs();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/portfolio-acts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          url,
          actNumber: actNumber ? Number(actNumber) : undefined,
          description: description || undefined,
          isPublished: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menambahkan ACT.");
        return;
      }
      setTitle("");
      setActNumber("");
      setUrl("");
      setDescription("");
      setMessage(
        `ACT ${String(data.act.actNumber).padStart(2, "0")} (${data.act.platform}) berhasil ditambahkan ke /portfolio!`
      );
      loadActs();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    setError("");
    setMessage("");
    const res = await fetch(`/api/portfolio-acts?id=${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setMessage("ACT dihapus.");
      loadActs();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#A71924]">
            051 DOSSIER CMS
          </p>
          <h1 className="font-display text-3xl tracking-wider uppercase flex items-center gap-2">
            <Film className="h-6 w-6 text-[#E32935]" />
            Portfolio ACT Videos
          </h1>
        </div>
        <Link
          href="/portfolio"
          className="inline-flex items-center gap-2 rounded border border-white/15 bg-[#191919] px-4 py-2.5 min-h-[44px] font-mono text-xs hover:border-[#A71924]"
        >
          Preview /portfolio
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>

      {error && (
        <div className="rounded border border-[#D94B4B]/50 bg-[#D94B4B]/10 px-4 py-3 text-xs text-[#D94B4B]">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded border border-[#36B56B]/50 bg-[#36B56B]/10 px-4 py-3 text-xs text-[#36B56B]">
          {message}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="rounded-lg bg-[#111111] red-accent-border p-5 space-y-4"
      >
        <h2 className="font-display text-lg tracking-wider uppercase flex items-center gap-2">
          <PlusCircle className="h-4 w-4 text-[#E32935]" />
          Tambah ACT Baru (Paste Link YouTube / TikTok)
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="sm:col-span-3">
            <label className="block font-mono text-xs text-[#A8A5A0] mb-1">
              Judul ACT *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Eastside Hood Takeover / Convoy 051"
              className="w-full rounded bg-[#191919] border border-white/15 px-3.5 py-2.5 min-h-[44px] text-sm"
            />
          </div>
          <div>
            <label className="block font-mono text-xs text-[#A8A5A0] mb-1">
              Nomor ACT (Opsional)
            </label>
            <input
              type="number"
              min={1}
              value={actNumber}
              onChange={(e) => setActNumber(e.target.value)}
              placeholder="Auto"
              className="w-full rounded bg-[#191919] border border-white/15 px-3.5 py-2.5 min-h-[44px] font-mono text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block font-mono text-xs text-[#A8A5A0] mb-1">
            Link YouTube / TikTok *
          </label>
          <input
            type="url"
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=... atau https://www.tiktok.com/@user/video/..."
            className="w-full rounded bg-[#191919] border border-white/15 px-3.5 py-2.5 min-h-[44px] font-mono text-sm"
          />
        </div>

        <div>
          <label className="block font-mono text-xs text-[#A8A5A0] mb-1">
            Deskripsi Singkat (Opsional)
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Cerita singkat atau konteks scene RP..."
            className="w-full rounded bg-[#191919] border border-white/15 px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="rounded bg-[#A71924] px-5 py-2.5 min-h-[44px] font-display text-xs tracking-widest uppercase hover:bg-[#E32935] disabled:opacity-50"
          >
            {submitting ? "Memproses Link..." : "Publish ACT"}
          </button>
        </div>
      </form>

      {/* Existing ACTs */}
      <div className="space-y-3">
        {loading ? (
          <div className="h-32 rounded-lg bg-[#191919] animate-pulse metal-border" />
        ) : acts.length === 0 ? (
          <div className="rounded-lg bg-[#111111] metal-border p-8 text-center text-sm text-[#A8A5A0]">
            Belum ada ACT. Paste link YouTube atau TikTok di atas untuk mulai menampilkan video di halaman Portfolio.
          </div>
        ) : (
          acts.map((act) => (
            <div
              key={act.id}
              className="rounded-lg bg-[#191919] metal-border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="rounded bg-[#A71924] px-2 py-0.5 font-mono text-[10px] font-bold">
                    ACT {String(act.actNumber).padStart(2, "0")}
                  </span>
                  <span className="font-mono text-[10px] text-[#E32935]">
                    {act.platform}
                  </span>
                  <span className="font-display text-lg truncate">
                    {act.title}
                  </span>
                </div>
                <p className="font-mono text-xs text-[#999999] truncate mt-1">
                  {act.sourceUrl}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(act.id)}
                className="inline-flex items-center gap-1.5 rounded border border-[#D94B4B]/40 bg-[#D94B4B]/10 px-3.5 py-2 min-h-[40px] font-mono text-xs text-[#D94B4B] hover:bg-[#D94B4B] hover:text-white shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Hapus
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
