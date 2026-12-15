"use client";

import React, { startTransition, useEffect, useState } from "react";
import { KeyRound } from "lucide-react";

interface GateStatus {
  active: boolean;
  version: number;
  updatedAt: string | null;
}

/**
 * OWNER-only panel to set/rotate/deactivate the member access code.
 * Hidden entirely for Bendahara (the API returns 403).
 */
export function MemberGateSettings() {
  const [status, setStatus] = useState<GateStatus | null>(null);
  const [visible, setVisible] = useState(false);
  const [code, setCode] = useState("");
  const [confirmCode, setConfirmCode] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await fetch("/api/member-gate/code", { cache: "no-store" });
    if (!res.ok) {
      setVisible(false);
      return;
    }
    setStatus(await res.json());
    setVisible(true);
  }

  useEffect(() => {
    startTransition(() => {
      void load();
    });
  }, []);

  if (!visible) return null;

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/member-gate/code", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, confirmCode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan kode akses.");
        return;
      }
      setCode("");
      setConfirmCode("");
      setMessage(
        "Kode akses member aktif. Perangkat lama harus memasukkan kode baru."
      );
      await load();
    } catch {
      setError("Gagal menghubungi server. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  async function deactivate() {
    if (
      !window.confirm(
        "Nonaktifkan kode akses? Area member akan terbuka tanpa kode sampai kode baru diatur."
      )
    ) {
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/member-gate/code", { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Gagal menonaktifkan kode akses.");
        return;
      }
      setMessage("Kode akses dinonaktifkan. Gerbang member terbuka.");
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
        <KeyRound className="h-5 w-5 text-[#E32935]" aria-hidden="true" />
        Kode Akses Member
      </h2>
      <p className="text-sm text-[#A8A5A0]">
        Kode yang harus dimasukkan member di Portal sebelum masuk web
        Brangkas. Hanya Owner yang bisa mengatur atau mengganti kode ini;
        bendahara tidak bisa melihatnya. Kode tersimpan ter-hash dan tidak
        bisa dibaca balik.
      </p>

      <div
        className={`rounded border px-4 py-3 text-sm ${
          status?.active
            ? "border-[#22C55E]/50 bg-[#22C55E]/10 text-[#86EFAC]"
            : "border-[#F59E0B]/50 bg-[#F59E0B]/10 text-[#FCD34D]"
        }`}
      >
        {status?.active
          ? `Gerbang AKTIF (versi kode ${status.version}${
              status.updatedAt
                ? `, terakhir diganti ${new Date(status.updatedAt).toLocaleString("id-ID")}`
                : ""
            }).`
          : "Gerbang belum aktif — area member masih terbuka. Atur kode pertama di bawah untuk mengunci."}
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

      <form onSubmit={save} className="grid gap-3 sm:grid-cols-3">
        <input
          type="password"
          required
          minLength={6}
          maxLength={64}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Kode baru (min 6 karakter)"
          autoComplete="new-password"
          className="min-h-[48px] rounded border border-[#524E4C] bg-[#191919] px-3 py-2.5 text-sm"
        />
        <input
          type="password"
          required
          minLength={6}
          maxLength={64}
          value={confirmCode}
          onChange={(e) => setConfirmCode(e.target.value)}
          placeholder="Ulangi kode baru"
          autoComplete="new-password"
          className="min-h-[48px] rounded border border-[#524E4C] bg-[#191919] px-3 py-2.5 text-sm"
        />
        <button
          type="submit"
          disabled={busy}
          className="min-h-[48px] rounded bg-[#A71924] px-4 font-display text-sm uppercase tracking-widest hover:bg-[#E32935] disabled:opacity-60"
        >
          {status?.active ? "Ganti Kode" : "Aktifkan Kode"}
        </button>
      </form>

      {status?.active && (
        <button
          type="button"
          onClick={deactivate}
          disabled={busy}
          className="min-h-[44px] rounded border border-white/15 bg-[#191919] px-4 font-display text-xs uppercase tracking-widest text-[#A8A5A0] hover:text-[#F2F0EC] disabled:opacity-60"
        >
          Nonaktifkan Kode Akses
        </button>
      )}
    </section>
  );
}
