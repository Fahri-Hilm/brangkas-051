"use client";

import React, { useState } from "react";
import {
  Package,
  Search,
  CheckCircle2,
  AlertTriangle,
  Layers,
  ArrowDownLeft,
  ArrowUpRight,
  SlidersHorizontal,
} from "lucide-react";
import { SpotlightCard } from "./SpotlightCard";
import { AnimatedNumber } from "./AnimatedNumber";
import { LockedStockCard } from "./PublicPageHero";
import { groupInventoryItems } from "@/lib/inventory-groups";

export interface InventoryItemView {
  id: string;
  name: string;
  category: string;
  /** Null for sensitive categories (AMMO/KEVLAR) — quantity is internal. */
  currentQuantity: number | null;
  unit: string;
  updatedAt: string;
  sensitive?: boolean;
}

export interface InventoryTxView {
  id: string;
  txType: "IN" | "OUT" | "ADJUSTMENT";
  quantity: number;
  description: string;
  createdAt: string;
  item: { name: string; unit: string };
}

const CATEGORY_TABS = [
  { key: "ALL", label: "SEMUA" },
  { key: "MATERIAL", label: "MATERIAL" },
  { key: "DAUN_KANABIS", label: "KANABIS / GANJA" },
  { key: "KEVLAR", label: "KEVLAR" },
  { key: "AMMO", label: "AMMO" },
  { key: "OTHER_EQUIPMENT", label: "LAINNYA" },
] as const;

export function InventoryClient({
  items,
  transactions,
}: {
  items: InventoryItemView[];
  transactions: InventoryTxView[];
}) {
  const [category, setCategory] = useState<string>("ALL");
  const [query, setQuery] = useState("");

  const publicItems = items.filter((i) => i.currentQuantity !== null);
  const totalUnits = publicItems.reduce(
    (acc, i) => acc + (i.currentQuantity ?? 0),
    0
  );
  const stockedCount = publicItems.filter(
    (i) => (i.currentQuantity ?? 0) > 15
  ).length;
  const lowOrEmptyCount = publicItems.filter(
    (i) => (i.currentQuantity ?? 0) <= 15
  ).length;
  const maxQty = Math.max(
    1,
    ...publicItems.map((i) => i.currentQuantity ?? 0)
  );

  const filtered = items.filter((i) => {
    const matchCat = category === "ALL" || i.category === category;
    const matchQ =
      !query.trim() ||
      i.name.toLowerCase().includes(query.trim().toLowerCase());
    return matchCat && matchQ;
  });

  return (
    <div className="space-y-8">
      {/* Summary KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <SpotlightCard className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-[#A8A5A0] mb-1.5">
            <span className="font-display text-xs tracking-widest uppercase">
              Jenis Item
            </span>
            <Layers className="h-4 w-4 text-[#E32935]" aria-hidden="true" />
          </div>
          <p className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#F2F0EC]">
            <AnimatedNumber value={items.length} />
          </p>
        </SpotlightCard>

        <SpotlightCard className="p-4 sm:p-5 red-accent-border">
          <div className="flex items-center justify-between text-[#A8A5A0] mb-1.5">
            <span className="font-display text-xs tracking-widest uppercase">
              Total Stok Publik
            </span>
            <Package className="h-4 w-4 text-[#E32935]" aria-hidden="true" />
          </div>
          <p className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#F2F0EC]">
            <AnimatedNumber value={totalUnits} />
          </p>
        </SpotlightCard>

        <SpotlightCard className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-[#A8A5A0] mb-1.5">
            <span className="font-display text-xs tracking-widest uppercase">
              Stok Aman
            </span>
            <CheckCircle2 className="h-4 w-4 text-[#36B56B]" aria-hidden="true" />
          </div>
          <p className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#36B56B]">
            <AnimatedNumber value={stockedCount} />
          </p>
        </SpotlightCard>

        <SpotlightCard className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-[#A8A5A0] mb-1.5">
            <span className="font-display text-xs tracking-widest uppercase">
              Menipis / Kosong
            </span>
            <AlertTriangle className="h-4 w-4 text-[#E4B94D]" aria-hidden="true" />
          </div>
          <p className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#E4B94D]">
            <AnimatedNumber value={lowOrEmptyCount} />
          </p>
        </SpotlightCard>
      </section>

      {/* Search + Category Filter */}
      <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#A8A5A0]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama barang di lemari..."
            className="w-full rounded bg-[#111111] border border-white/15 pl-10 pr-4 py-2.5 min-h-[44px] text-sm text-[#F2F0EC] placeholder:text-[#7A7772] focus:border-[#A71924] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {CATEGORY_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setCategory(t.key)}
              className={`rounded px-3.5 py-2 min-h-[40px] font-display text-xs tracking-widest uppercase transition-colors ${
                category === t.key
                  ? "bg-[#A71924] text-[#F2F0EC]"
                  : "bg-[#191919] text-[#A8A5A0] border border-white/10 hover:text-[#F2F0EC]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Stock Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-lg bg-[#111111] metal-border p-10 text-center text-sm text-[#A8A5A0]">
          Tidak ada item yang cocok dengan filter.
        </div>
      ) : (
        <div className="space-y-8">
          {groupInventoryItems(filtered).map((group) => (
            <section key={group.category} className="space-y-3">
              <h2 className="font-display text-lg tracking-wider uppercase text-[#FF6B73]">
                {group.label}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {group.items.map((item) => {
            if (item.sensitive || item.currentQuantity === null) {
              return (
                <LockedStockCard
                  key={item.id}
                  name={item.name}
                  category={item.category}
                />
              );
            }
            const qty = item.currentQuantity;
            const pct =
              qty === 0
                ? 0
                : Math.max(4, Math.round((qty / maxQty) * 100));
            const status =
              qty === 0
                ? {
                    label: "KOSONG",
                    cls: "bg-[#D94B4B]/15 text-[#D94B4B] border-[#D94B4B]/40",
                    bar: "#D94B4B",
                  }
                : qty <= 15
                ? {
                    label: "MENIPIS",
                    cls: "bg-[#E4B94D]/15 text-[#E4B94D] border-[#E4B94D]/40",
                    bar: "#E4B94D",
                  }
                : {
                    label: "AMAN",
                    cls: "bg-[#36B56B]/15 text-[#36B56B] border-[#36B56B]/40",
                    bar: "#36B56B",
                  };

            return (
              <SpotlightCard key={item.id} className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#A8A5A0]">
                      {item.category.replace("_", " ")}
                    </span>
                    <h2 className="font-display text-xl tracking-wide text-[#F2F0EC] mt-0.5">
                      {item.name}
                    </h2>
                  </div>
                  <span
                    className={`font-mono text-[10px] font-semibold px-2 py-0.5 rounded border ${status.cls}`}
                  >
                    {status.label}
                  </span>
                </div>

                <p className="font-mono tabular-nums text-3xl font-bold text-[#F2F0EC] mt-3">
                  {qty.toLocaleString("id-ID")}{" "}
                  <span className="text-xs font-normal text-[#A8A5A0]">
                    {item.unit}
                  </span>
                </p>

                <div className="mt-3 h-1.5 w-full rounded-full bg-[#222222] overflow-hidden">
                  <div
                    className="h-full transition-all duration-500"
                    style={{ width: `${pct}%`, backgroundColor: status.bar }}
                  />
                </div>

                <p className="font-mono text-[11px] text-[#7A7772] mt-2.5">
                  Update: {new Date(item.updatedAt).toLocaleString("id-ID")}
                </p>
              </SpotlightCard>
            );
          })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Stock Movement History */}
      <section className="rounded-lg bg-[#111111] metal-border p-5 sm:p-6">
        <h2 className="font-display text-xl tracking-wider uppercase mb-4">
          Riwayat Keluar / Masuk Barang
        </h2>
        {transactions.length === 0 ? (
          <p className="text-sm text-[#A8A5A0] py-6 text-center">
            Belum ada riwayat transaksi inventaris.
          </p>
        ) : (
          <div className="space-y-2.5">
            {transactions.map((t) => (
              <div
                key={t.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded bg-[#191919] px-4 py-3 metal-border"
              >
                <div className="flex items-start gap-3">
                  <span className="mt-0.5">
                    {t.txType === "IN" ? (
                      <ArrowDownLeft className="h-4 w-4 text-[#36B56B]" />
                    ) : t.txType === "OUT" ? (
                      <ArrowUpRight className="h-4 w-4 text-[#D94B4B]" />
                    ) : (
                      <SlidersHorizontal className="h-4 w-4 text-[#E4B94D]" />
                    )}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-[#F2F0EC]">
                      {t.item.name} —{" "}
                      <span className="font-mono tabular-nums">
                        {t.txType === "OUT" ? "-" : "+"}
                        {Math.abs(t.quantity).toLocaleString("id-ID")}{" "}
                        {t.item.unit}
                      </span>
                    </p>
                    <p className="text-xs text-[#A8A5A0]">{t.description}</p>
                  </div>
                </div>
                <span className="font-mono text-[11px] text-[#7A7772]">
                  {new Date(t.createdAt).toLocaleString("id-ID")}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
