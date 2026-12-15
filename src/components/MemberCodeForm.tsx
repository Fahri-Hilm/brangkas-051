"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Lock } from "lucide-react";

/**
 * Member code entry. When the gate is inactive (OWNER has not set a code
 * yet) this becomes a setup notice with a direct enter button, so the
 * rollout never locks members out.
 */
export function MemberCodeForm({
  gateActive,
  nextPath,
}: {
  gateActive: boolean;
  nextPath: string;
}) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/member-gate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, remember }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Kode salah — akses ditolak.");
        setShake(true);
        window.setTimeout(() => setShake(false), 450);
        return;
      }
      router.push(nextPath);
      router.refresh();
    } catch {
      setError("Gagal menghubungi server. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  if (!gateActive) {
    return (
      <form onSubmit={submit} className="w-full space-y-4">
        <div className="rounded border border-[#F59E0B]/50 bg-[#F59E0B]/10 px-4 py-3 text-sm text-[#FCD34D]">
          Kode akses member belum diatur Owner, jadi gerbang masih terbuka.
          Owner bisa mengaktifkan kode di Dashboard → Pengaturan → Kode Akses
          Member.
        </div>
        <button
          type="submit"
          disabled={busy}
          className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded bg-[#A71924] px-4 font-display text-base uppercase tracking-[0.18em] text-[#F2F0EC] transition-colors hover:bg-[#E32935] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E32935]"
        >
          {busy ? "Membuka…" : "Masuk Brangkas"}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>
    );
  }

  return (
    <form
      onSubmit={submit}
      className={`w-full space-y-4 ${shake ? "animate-[gate-shake_0.45s_ease-in-out]" : ""}`}
    >
      <style>{`@keyframes gate-shake { 0%,100%{transform:translateX(0)} 20%{transform:translateX(-8px)} 40%{transform:translateX(8px)} 60%{transform:translateX(-5px)} 80%{transform:translateX(5px)} } @media (prefers-reduced-motion: reduce) { form { animation: none !important; } }`}</style>
      <label className="block">
        <span className="mb-2 block font-mono text-[11px] uppercase tracking-[0.25em] text-[#A8A5A0]">
          Kode akses member
        </span>
        <span className="relative block">
          <Lock
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#E32935]"
            aria-hidden="true"
          />
          <input
            type="password"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoComplete="current-password"
            autoFocus
            required
            placeholder="••••••"
            className="min-h-[56px] w-full rounded border border-[#524E4C] bg-[#191919] py-3 pl-10 pr-4 text-center font-mono text-xl tracking-[0.4em] text-[#F2F0EC] placeholder:text-[#524E4C] focus:border-[#E32935] focus:outline-none focus:ring-2 focus:ring-[#E32935]/50"
          />
        </span>
      </label>

      {error && (
        <p
          role="alert"
          className="rounded border border-[#FF6B73]/50 bg-[#FF6B73]/10 px-4 py-3 text-center text-sm font-semibold uppercase tracking-wider text-[#FF6B73]"
        >
          {error}
        </p>
      )}

      <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-sm text-[#A8A5A0]">
        <input
          type="checkbox"
          checked={remember}
          onChange={(e) => setRemember(e.target.checked)}
          className="h-4 w-4 accent-[#A71924]"
        />
        Ingat perangkat ini (30 hari)
      </label>

      <button
        type="submit"
        disabled={busy || code.trim().length === 0}
        className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded bg-[#A71924] px-4 font-display text-base uppercase tracking-[0.18em] text-[#F2F0EC] transition-colors hover:bg-[#E32935] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E32935]"
      >
        {busy ? "Memeriksa…" : "Masuk Brangkas"}
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>

      <p className="text-center text-xs text-[#9E9A97]">
        Kode diatur dan diganti oleh Owner lewat Pengaturan Owner. Belum punya
        kode? Minta ke Owner atau bendahara keluarga.
      </p>
    </form>
  );
}
