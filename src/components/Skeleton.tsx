import React from "react";

interface SkeletonProps {
  variant?: "public" | "dashboard";
  label?: string;
}

const BLOCK =
  "rounded-lg border border-[#2E2C2B] bg-[#191919] motion-safe:animate-pulse";
const BAR = "rounded bg-[#222222] motion-safe:animate-pulse";

/**
 * Kerangka muat 051 — blok arang berdenyut halus (mati saat
 * prefers-reduced-motion). Dipakai loading.tsx publik & dashboard.
 */
export function Skeleton({
  variant = "public",
  label = "Memuat data brankas…",
}: SkeletonProps) {
  return (
    <div role="status" aria-busy="true" aria-label={label}>
      <span className="sr-only">{label}</span>
      <div aria-hidden="true">
        {/* Tajuk halaman */}
        <div className="mb-8">
          <div className="mb-3 h-1 w-16 rounded bg-[#A71924] motion-safe:animate-pulse" />
          <div className={`${BAR} h-9 w-64 max-w-full`} />
          <div className={`${BAR} mt-3 h-4 w-96 max-w-full`} />
        </div>

        {/* Baris statistik */}
        <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((n) => (
            <div key={n} className={`${BLOCK} p-5`}>
              <div className={`${BAR} h-3 w-20`} />
              <div className={`${BAR} mt-3 h-7 w-24`} />
            </div>
          ))}
        </div>

        {variant === "dashboard" ? (
          /* Tabel dashboard */
          <div className={`${BLOCK} overflow-hidden`}>
            <div className="border-b border-[#2E2C2B] bg-[#141414] px-5 py-4">
              <div className={`${BAR} h-3 w-40`} />
            </div>
            {[0, 1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="flex items-center justify-between gap-4 border-b border-white/5 px-5 py-4 last:border-b-0"
              >
                <div className={`${BAR} h-4 w-44 max-w-[50%]`} />
                <div className={`${BAR} h-4 w-20`} />
                <div className={`${BAR} hidden h-6 w-24 sm:block`} />
              </div>
            ))}
          </div>
        ) : (
          /* Grid kartu publik */
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <div key={n} className={`${BLOCK} p-4`}>
                <div className="flex items-center gap-3">
                  <div className={`${BAR} h-12 w-12 shrink-0`} />
                  <div className="min-w-0 flex-1">
                    <div className={`${BAR} h-4 w-32 max-w-full`} />
                    <div className={`${BAR} mt-2 h-3 w-20`} />
                  </div>
                </div>
                <div className="mt-4 border-t border-white/10 pt-3">
                  <div className={`${BAR} h-3 w-28`} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
