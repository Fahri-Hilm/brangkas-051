"use client";

import React, { useEffect, useState } from "react";
import { Zap, ZapOff } from "lucide-react";

export const REDUCE_EFFECTS_KEY = "brangkas051-reduce-effects";
export const REDUCE_EFFECTS_CLASS = "reduce-effects";

function applyReduced(reduced: boolean) {
  document.documentElement.classList.toggle(REDUCE_EFFECTS_CLASS, reduced);
}

/**
 * Saklar "Kurangi Efek": memasang kelas `reduce-effects` di <html>
 * (CSS-nya di globals.css: sembunyikan ember canvas, matikan
 * animasi/transisi) dan menyimpan pilihan di localStorage.
 */
export function EffectsToggle({ className = "" }: { className?: string }) {
  const [reduced, setReduced] = useState(false);

  // Pulihkan pilihan tersimpan saat mount.
  useEffect(() => {
    let stored = false;
    try {
      stored = window.localStorage.getItem(REDUCE_EFFECTS_KEY) === "1";
    } catch {
      stored = false;
    }
    applyReduced(stored);
    // Sinkronkan state tombol dengan kelas yang baru dipulihkan.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReduced(stored);
  }, []);

  const toggle = () => {
    const next = !reduced;
    setReduced(next);
    applyReduced(next);
    try {
      if (next) {
        window.localStorage.setItem(REDUCE_EFFECTS_KEY, "1");
      } else {
        window.localStorage.removeItem(REDUCE_EFFECTS_KEY);
      }
    } catch {
      // localStorage tidak tersedia — kelas tetap berlaku sesi ini.
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={reduced}
      aria-label="Kurangi Efek"
      title="Kurangi Efek"
      className={`inline-flex min-h-[44px] items-center gap-2 rounded border px-3 py-2 font-display text-xs tracking-[0.12em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E32935] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D0D0D] ${
        reduced
          ? "border-[#A71924]/60 bg-[#A71924]/25 text-[#F2F0EC]"
          : "border-white/15 bg-[#191919] text-[#A8A5A0] hover:border-[#A71924] hover:text-[#F2F0EC]"
      } ${className}`}
    >
      {reduced ? (
        <ZapOff className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <Zap className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      <span className="hidden md:inline">KURANGI EFEK</span>
    </button>
  );
}
