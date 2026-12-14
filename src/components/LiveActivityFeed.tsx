"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Megaphone,
  Package,
  RefreshCw,
  Radio,
} from "lucide-react";
import type { PublicFeedItem, PublicFeedItemType } from "@/lib/public-feed";

const POLL_MS = 30_000;

const TYPE_META: Record<
  PublicFeedItemType,
  { label: string; icon: typeof CheckCircle2; iconClass: string }
> = {
  contribution: {
    label: "Setoran",
    icon: CheckCircle2,
    iconClass: "text-[#22C55E]",
  },
  announcement: {
    label: "Pengumuman",
    icon: Megaphone,
    iconClass: "text-[#FF6B73]",
  },
  inventory: {
    label: "Inventory",
    icon: Package,
    iconClass: "text-[#F59E0B]",
  },
};

function relativeTime(iso: string, nowMs: number): string {
  const diffMs = Math.max(0, nowMs - new Date(iso).getTime());
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "baru saja";
  if (minutes < 60) return `${minutes} mnt lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} hari lalu`;
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
  }).format(new Date(iso));
}

/**
 * Live activity feed (portal). Polls /api/public/feed every 30s,
 * pauses while the tab is hidden, and refreshes immediately when
 * the tab becomes visible again. The endpoint is public-safe by
 * construction (see lib/public-feed.ts) — this component only ever
 * renders title/detail/time.
 */
export function LiveActivityFeed({
  limit = 12,
  className = "",
}: {
  limit?: number;
  className?: string;
}) {
  const [items, setItems] = useState<PublicFeedItem[] | null>(null);
  const [error, setError] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const inFlight = useRef(false);

  const load = useCallback(async () => {
    if (inFlight.current || document.hidden) return;
    inFlight.current = true;
    try {
      const response = await fetch(`/api/public/feed?limit=${limit}`, {
        headers: { accept: "application/json" },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = (await response.json()) as { items?: PublicFeedItem[] };
      setItems(Array.isArray(data.items) ? data.items : []);
      setError(false);
      setNowMs(Date.now());
    } catch {
      setError(true);
    } finally {
      inFlight.current = false;
    }
  }, [limit]);

  useEffect(() => {
    // Initial fetch on mount; load() guards hidden tab / overlap.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const timer = window.setInterval(() => {
      if (!document.hidden) void load();
    }, POLL_MS);
    const onVisibility = () => {
      if (!document.hidden) void load();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [load]);

  return (
    <section
      aria-labelledby="live-feed-heading"
      className={`rounded-lg bg-[#111111] metal-border p-5 sm:p-6 ${className}`}
    >
      <div className="flex items-center justify-between gap-3">
        <h3
          id="live-feed-heading"
          className="flex items-center gap-2 font-display text-xl uppercase tracking-wider text-[#F2EFE9]"
        >
          <Radio className="h-5 w-5 text-[#E32935]" aria-hidden="true" />
          Aktivitas Keluarga
        </h3>
        <span className="inline-flex shrink-0 items-center gap-2 rounded border border-[#E32935]/50 bg-[#410005] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#FF6B73]">
          <span className="relative flex h-2 w-2" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#E32935] opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#E32935]" />
          </span>
          Live
        </span>
      </div>
      <p className="mt-1 font-mono text-[11px] uppercase tracking-wider text-[#9E9A97]">
        Setoran terverifikasi • Pengumuman • Stok publik — diperbarui tiap 30
        detik
      </p>

      {items === null && !error ? (
        <ul className="mt-4 space-y-2" aria-label="Memuat aktivitas">
          {[0, 1, 2, 3].map((row) => (
            <li
              key={row}
              className="h-14 animate-pulse rounded bg-[#191919] metal-border"
            />
          ))}
        </ul>
      ) : error && (items === null || items.length === 0) ? (
        <div className="mt-4 rounded bg-[#191919] p-4 text-center metal-border">
          <p className="text-sm text-[#B8B3AE]">
            Feed belum bisa dimuat. Coba lagi sebentar.
          </p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded border border-white/20 bg-[#141414] px-4 py-2 font-display text-xs tracking-[0.14em] text-[#F2F0EC] transition-colors hover:border-[#A71924] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E32935]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            MUAT ULANG
          </button>
        </div>
      ) : items && items.length === 0 ? (
        <p className="py-8 text-center text-sm text-[#9E9A97]">
          Belum ada aktivitas publik tercatat.
        </p>
      ) : (
        <ul className="mt-4 space-y-2">
          {(items ?? []).map((item) => {
            const meta = TYPE_META[item.type];
            const Icon = meta.icon;
            return (
              <li
                key={item.id}
                className="flex items-start gap-3 rounded bg-[#191919] px-4 py-3 metal-border"
              >
                <Icon
                  className={`mt-0.5 h-4 w-4 shrink-0 ${meta.iconClass}`}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[#F2EFE9]">
                    {item.title}
                    <span className="ml-2 font-mono text-[10px] uppercase tracking-wider text-[#9E9A97]">
                      {meta.label}
                    </span>
                  </p>
                  <p className="mt-0.5 break-words text-sm leading-relaxed text-[#B8B3AE]">
                    {item.detail}
                  </p>
                </div>
                <time
                  dateTime={item.occurredAt}
                  className="shrink-0 font-mono text-[11px] tabular-nums text-[#9E9A97]"
                >
                  {relativeTime(item.occurredAt, nowMs)}
                </time>
              </li>
            );
          })}
        </ul>
      )}
      {error && items && items.length > 0 ? (
        <p className="mt-3 font-mono text-[11px] text-[#F59E0B]">
          Pembaruan terakhir gagal — menampilkan data sebelumnya.
        </p>
      ) : null}
    </section>
  );
}
