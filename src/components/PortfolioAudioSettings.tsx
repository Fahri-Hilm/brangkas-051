"use client";

import React, { startTransition, useEffect, useState } from "react";
import { Music, Trash2, Upload } from "lucide-react";

import { DEFAULT_PORTFOLIO_AUDIO_TITLE } from "@/lib/portfolio-audio";

/**
 * OWNER-only portfolio theme-song upload. The MP3 is stored in PostgreSQL
 * and streamed publicly to the portfolio player. Hidden for Bendahara.
 */
export function PortfolioAudioSettings() {
  const [isOwner, setIsOwner] = useState(false);
  const [available, setAvailable] = useState<boolean | null>(null);
  const [currentTitle, setCurrentTitle] = useState("");
  const [title, setTitle] = useState(DEFAULT_PORTFOLIO_AUDIO_TITLE);
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const me = await fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null);
    setIsOwner(me?.user?.role === "OWNER");
    const head = await fetch("/api/portfolio-audio", {
      method: "HEAD",
      cache: "no-store",
    }).catch(() => null);
    setAvailable(Boolean(head?.ok));
    const headerTitle = head?.headers.get("x-audio-title");
    if (head?.ok && headerTitle) {
      setCurrentTitle(decodeURIComponent(headerTitle));
    }
  }

  useEffect(() => {
    startTransition(() => {
      void load();
    });
  }, []);

  if (!isOwner) return null;

  async function upload(event: React.FormEvent) {
    event.preventDefault();
    if (!file) {
      setError("Pilih file MP3 dulu.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("title", title);
      const res = await fetch("/api/portfolio-audio", {
        method: "POST",
        body: form,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Gagal upload audio portofolio.");
        return;
      }
      setFile(null);
      setMessage(
        "Audio portofolio tersimpan. Lagu akan diputar saat pengunjung klik PORTOFOLIO dari Portal."
      );
      await load();
    } catch {
      setError("Gagal menghubungi server. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm("Hapus audio portofolio? Lagu tema akan berhenti diputar.")) {
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/portfolio-audio", { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Gagal menghapus audio portofolio.");
        return;
      }
      setMessage("Audio portofolio dihapus.");
      await load();
    } catch {
      setError("Gagal menghubungi server. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4 rounded-lg bg-[#141414] p-5 red-accent-border">
      <h2 className="flex items-center gap-2 font-display text-xl uppercase tracking-wider">
        <Music className="h-5 w-5 text-[#E32935]" aria-hidden="true" />
        Audio Portofolio
      </h2>
      <p className="text-sm text-[#A8A5A0]">
        Lagu tema yang diputar saat pengunjung klik PORTOFOLIO dari Portal.
        Upload file MP3 (maksimal 8 MB) — tersimpan di database, hanya Owner
        yang bisa mengganti atau menghapus.
      </p>

      <div
        className={`rounded border px-4 py-3 text-sm ${
          available
            ? "border-[#22C55E]/50 bg-[#22C55E]/10 text-[#86EFAC]"
            : "border-[#F59E0B]/50 bg-[#F59E0B]/10 text-[#FCD34D]"
        }`}
      >
        {available
          ? `Audio aktif: ${currentTitle || DEFAULT_PORTFOLIO_AUDIO_TITLE}`
          : "Audio belum diupload — Portofolio masih senyap."}
      </div>

      {error && (
        <div className="rounded border border-[#FF6B73]/50 bg-[#FF6B73]/10 px-4 py-3 text-xs text-[#FF6B73]">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded border border-[#22C55E]/50 bg-[#22C55E]/10 px-4 py-3 text-xs text-[#22C55E]">
          {message}
        </div>
      )}

      <form onSubmit={upload} className="grid gap-3 sm:grid-cols-3">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Judul lagu"
          maxLength={120}
          className="min-h-[48px] rounded border border-[#524E4C] bg-[#191919] px-3 py-2.5 text-sm"
        />
        <input
          type="file"
          accept="audio/mpeg,.mp3"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="min-h-[48px] rounded border border-[#524E4C] bg-[#191919] px-3 py-2.5 text-sm file:mr-3 file:rounded file:border-0 file:bg-[#A71924] file:px-3 file:py-1.5 file:font-display file:text-xs file:uppercase file:text-[#F2F0EC]"
        />
        <button
          type="submit"
          disabled={busy || !file}
          className="flex min-h-[48px] items-center justify-center gap-2 rounded bg-[#A71924] px-4 font-display text-sm uppercase tracking-widest hover:bg-[#E32935] disabled:opacity-60"
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          {available ? "Ganti Audio" : "Upload Audio"}
        </button>
      </form>

      {available && (
        <button
          type="button"
          onClick={remove}
          disabled={busy}
          className="flex min-h-[44px] items-center gap-2 rounded border border-white/15 bg-[#191919] px-4 font-display text-xs uppercase tracking-widest text-[#A8A5A0] hover:text-[#F2F0EC] disabled:opacity-60"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Hapus Audio
        </button>
      )}
    </section>
  );
}
