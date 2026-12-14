"use client";

/**
 * Overlay perayaan singkat saat setoran berhasil diverifikasi.
 *
 * - Hanya menampilkan fakta dari respons API (nama member + XP yang
 *   benar-benar diberikan). Tidak ada klaim rank-up: respons verify
 *   tidak membawa data rank, jadi tidak ditampilkan.
 * - Jika "Kurangi Efek" aktif atau OS meminta reduced-motion, overlay
 *   tidak dirender sama sekali — toast sukses statis tetap jadi
 *   satu-satunya umpan balik.
 * - Bisa ditutup dengan klik di mana saja, tombol Tutup, Esc, atau
 *   otomatis setelah ~2,6 detik. Fokus tidak dicuri dari pekerjaan.
 */

import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { OfficialLogo } from "./OfficialLogo";
import { REDUCE_EFFECTS_CLASS } from "./EffectsToggle";

export interface Celebration {
  /** Unik per kejadian, agar animasi + timer jalan lagi tiap approve. */
  id: number;
  memberName: string;
  /** XP dari respons API; tampil hanya bila > 0. */
  xpGranted?: number;
}

const AUTO_DISMISS_MS = 2600;

/** Partikel burst: sudut + jarak + jeda, murni dekorasi (aria-hidden). */
const PARTICLES = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2;
  const distance = 92 + (i % 3) * 34;
  return {
    x: Math.round(Math.cos(angle) * distance),
    y: Math.round(Math.sin(angle) * distance),
    delay: (i % 6) * 28,
    size: i % 3 === 0 ? 5 : 3,
    color: i % 4 === 0 ? "#F2EFE9" : i % 2 === 0 ? "#E32935" : "#F59E0B",
  };
});

function effectsReduced(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.classList.contains(REDUCE_EFFECTS_CLASS)) {
    return true;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function CelebrationOverlay({
  celebration,
  onDismiss,
}: {
  celebration: Celebration | null;
  onDismiss: () => void;
}) {
  const [reduced, setReduced] = useState(true);

  // Cek ulang tiap perayaan baru: toggle bisa berubah kapan saja.
  useEffect(() => {
    if (!celebration) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReduced(effectsReduced());
  }, [celebration]);

  useEffect(() => {
    if (!celebration || reduced) return;
    const timer = setTimeout(onDismiss, AUTO_DISMISS_MS);
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onDismiss();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [celebration, reduced, onDismiss]);

  if (!celebration || reduced) return null;

  const showXp =
    typeof celebration.xpGranted === "number" && celebration.xpGranted > 0;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`Setoran ${celebration.memberName} terverifikasi${showXp ? `, plus ${celebration.xpGranted} XP` : ""}.`}
      onClick={onDismiss}
      className="fixed inset-0 z-[90] flex items-center justify-center overflow-hidden bg-black/70 p-4"
    >
      <style>{`
        @keyframes brangkas-celebrate-pop {
          0% { opacity: 0; transform: scale(0.72); }
          55% { opacity: 1; transform: scale(1.06); }
          100% { opacity: 1; transform: scale(1); }
        }
        @keyframes brangkas-celebrate-ring {
          0% { opacity: 0.85; transform: scale(0.35); }
          100% { opacity: 0; transform: scale(1.9); }
        }
        @keyframes brangkas-celebrate-particle {
          0% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
          100% { opacity: 0; transform: translate(calc(-50% + var(--burst-x)), calc(-50% + var(--burst-y))) scale(0.4); }
        }
        @keyframes brangkas-celebrate-rise {
          0% { opacity: 0; transform: translateY(14px); letter-spacing: 0.32em; }
          100% { opacity: 1; transform: translateY(0); letter-spacing: 0.18em; }
        }
        .brangkas-celebrate-pop { animation: brangkas-celebrate-pop 420ms cubic-bezier(0.2, 0, 0, 1) both; }
        .brangkas-celebrate-ring { animation: brangkas-celebrate-ring 900ms ease-out both; }
        .brangkas-celebrate-particle { animation: brangkas-celebrate-particle 950ms cubic-bezier(0.16, 1, 0.3, 1) both; }
        .brangkas-celebrate-rise { animation: brangkas-celebrate-rise 480ms cubic-bezier(0.2, 0, 0, 1) 120ms both; }
      `}</style>

      <button
        type="button"
        onClick={onDismiss}
        aria-label="Tutup perayaan"
        className="absolute right-4 top-4 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded border border-[#524E4C] bg-[#191919]/90 text-[#F2EFE9] hover:border-[#E32935]"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>

      <div className="relative flex max-w-full flex-col items-center text-center">
        <div className="relative flex items-center justify-center" aria-hidden="true">
          <span className="brangkas-celebrate-ring absolute h-44 w-44 rounded-full border-2 border-[#E32935]" />
          <span
            className="brangkas-celebrate-ring absolute h-44 w-44 rounded-full border border-[#F59E0B]/70"
            style={{ animationDelay: "140ms" }}
          />
          {PARTICLES.map((p, i) => (
            <span
              key={i}
              className="brangkas-celebrate-particle absolute left-1/2 top-1/2 rounded-full"
              style={
                {
                  width: p.size,
                  height: p.size,
                  backgroundColor: p.color,
                  animationDelay: `${p.delay}ms`,
                  "--burst-x": `${p.x}px`,
                  "--burst-y": `${p.y}px`,
                } as React.CSSProperties
              }
            />
          ))}
          <div className="brangkas-celebrate-pop">
            <OfficialLogo size="lg" withStage />
          </div>
        </div>

        <p className="brangkas-celebrate-rise mt-6 font-display text-3xl uppercase text-[#F2EFE9] sm:text-4xl">
          Setoran Terverifikasi
        </p>
        <p className="mt-2 max-w-full truncate font-mono text-sm text-[#9E9A97]">
          {celebration.memberName}
          {showXp && (
            <span className="text-[#22C55E]">
              {" "}
              • +{celebration.xpGranted} XP diberikan
            </span>
          )}
        </p>
        <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.2em] text-[#9E9A97]">
          Ketuk untuk menutup
        </p>
      </div>
    </div>
  );
}
