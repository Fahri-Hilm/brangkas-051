"use client";

import React, { startTransition, useEffect, useState } from "react";
import { Package, PlusCircle } from "lucide-react";
import { RevealOnScroll, TextReveal } from "@/components/SceneMotion";
import { SpotlightCard } from "@/components/SpotlightCard";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import {
  INVENTORY_CATEGORY_LABELS,
  groupInventoryItems,
} from "@/lib/inventory-groups";

interface InvItem {
  id: string;
  name: string;
  category: string;
  currentQuantity: number;
  unit: string;
}

interface InvTx {
  id: string;
  txType: "IN" | "OUT" | "ADJUSTMENT";
  quantity: number;
  description: string;
  createdAt: string;
  item: { name: string; unit: string };
  user?: { displayName: string };
}

export default function DashboardInventoryPage() {
  const [items, setItems] = useState<InvItem[]>([]);
  const [txs, setTxs] = useState<InvTx[]>([]);
  const [itemId, setItemId] = useState("");
  const [txType, setTxType] = useState<"IN" | "OUT" | "ADJUSTMENT">("IN");
  const [quantity, setQuantity] = useState("50");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("ALL");

  async function loadData() {
    const res = await fetch("/api/inventory");
    const data = await res.json();
    setItems(data.items ?? []);
    setTxs(data.transactions ?? []);
    if (!itemId && data.items?.[0]?.id) {
      setItemId(data.items[0].id);
    }
  }

  useEffect(() => {
    startTransition(() => {
      void loadData();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    const res = await fetch("/api/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        itemId,
        txType,
        quantity: Number(quantity),
        description,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to update inventory.");
      return;
    }
    setMessage("Inventory transaction recorded.");
    setDescription("");
    loadData();
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#FF6B73]">
          BRANGKAS STOCK
        </p>
        <TextReveal as="h1" className="font-display text-3xl tracking-wider uppercase">
          Inventory Brangkas
        </TextReveal>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari item Averon… (Material, Kevlar, Toolkit)"
          className="min-h-[44px] flex-1 rounded bg-[#191919] border border-[#524E4C] px-3 py-2.5 text-sm"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="min-h-[44px] rounded bg-[#191919] border border-[#524E4C] px-3 py-2.5 text-sm"
        >
          <option value="ALL">SEMUA KATEGORI</option>
          {Object.entries(INVENTORY_CATEGORY_LABELS).map(([key, label]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </select>
      </div>

      {(() => {
        const filtered = items.filter(
          (i) =>
            (category === "ALL" || i.category === category) &&
            (!query.trim() || i.name.toLowerCase().includes(query.trim().toLowerCase()))
        );
        const weapons = filtered.filter((i) => i.category === "AMMO");
        const dirty = items.find((i) => i.name.toLowerCase() === "dirty money");
        return (
          <div className="space-y-6">
            {dirty && (
              <div className="rounded-lg border border-[#F59E0B]/50 bg-[#F59E0B]/10 px-4 py-3 text-sm">
                <span className="font-display uppercase tracking-wider">Dirty Money (terpisah dari kas bersih): </span>
                <span className="font-mono font-bold">${dirty.currentQuantity.toLocaleString("en-US")}</span>
                <span className="text-[#9E9A97]"> — hanya dashboard, tidak tampil ke publik.</span>
              </div>
            )}
            {weapons.length > 0 && (
              <section className="rounded-lg bg-[#141414] red-accent-border p-5">
                <h2 className="font-display text-lg tracking-wider uppercase mb-3">
                  Holster Senjata <span className="text-[#9E9A97] text-xs">(War Mode — internal)</span>
                </h2>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {weapons.map((w) => (
                    <div key={w.id} className="rounded bg-[#191919] metal-border p-3">
                      <p className="font-display">{w.name}</p>
                      <p className="font-mono text-xl font-bold">
                        <AnimatedNumber value={w.currentQuantity} />{" "}
                        <span className="text-xs font-normal text-[#9E9A97]">{w.unit}</span>
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}
            {groupInventoryItems(filtered.filter((i) => i.category !== "AMMO")).map((group) => (
              <section key={group.category} className="space-y-3">
                <h2 className="font-display text-lg tracking-wider uppercase text-[#FF6B73]">
                  {group.label}
                </h2>
                <RevealOnScroll staggerChildren=".dash-stock-card" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {group.items.map((item) => (
                    <SpotlightCard key={item.id} className="dash-stock-card p-4">
                      <div className="flex items-center justify-between text-[#9E9A97]">
                        <span className="font-mono text-[10px] uppercase">{item.category}</span>
                        <Package className="h-4 w-4 text-[#FF6B73]" />
                      </div>
                      <p className="font-display text-lg mt-1">{item.name}</p>
                      <p className="font-mono text-2xl font-bold mt-1">
                        <AnimatedNumber value={item.currentQuantity} />{" "}
                        <span className="text-xs font-normal text-[#9E9A97]">{item.unit}</span>
                      </p>
                    </SpotlightCard>
                  ))}
                </RevealOnScroll>
              </section>
            ))}
            {filtered.length === 0 && (
              <p className="text-sm text-[#9E9A97]">Tidak ada item cocok. Coba kata kunci/kategori lain, atau scan brangkas dari MoonLoader.</p>
            )}
          </div>
        );
      })()}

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

      <form
        onSubmit={handleSubmit}
        className="rounded-lg bg-[#141414] red-accent-border p-5 space-y-4"
      >
        <h2 className="font-display text-lg tracking-wider uppercase flex items-center gap-2">
          <PlusCircle className="h-4 w-4 text-[#E32935]" />
          Record Stock Movement
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <select
            value={itemId}
            onChange={(e) => setItemId(e.target.value)}
            className="rounded bg-[#191919] border border-[#524E4C] px-3 py-2.5 min-h-[44px] text-sm"
          >
            {items.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name} ({i.unit})
              </option>
            ))}
          </select>
          <select
            value={txType}
            onChange={(e) => setTxType(e.target.value as "IN" | "OUT" | "ADJUSTMENT")}
            className="rounded bg-[#191919] border border-[#524E4C] px-3 py-2.5 min-h-[44px] text-sm"
          >
            <option value="IN">IN (Barang Masuk)</option>
            <option value="OUT">OUT (Barang Keluar)</option>
            <option value="ADJUSTMENT">ADJUSTMENT (+/-)</option>
          </select>
          <input
            type="number"
            required
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            placeholder="Quantity"
            className="rounded bg-[#191919] border border-[#524E4C] px-3 py-2.5 min-h-[44px] font-mono text-sm"
          />
          <input
            type="text"
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Reason / Description"
            className="rounded bg-[#191919] border border-[#524E4C] px-3 py-2.5 min-h-[44px] text-sm"
          />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            className="rounded bg-[#A71924] px-5 py-2.5 min-h-[44px] font-display text-xs tracking-widest uppercase hover:bg-[#E32935]"
          >
            Record Transaction
          </button>
        </div>
      </form>

      <div className="rounded-lg bg-[#141414] metal-border p-5 space-y-2.5">
        <h2 className="font-display text-lg tracking-wider uppercase mb-2">
          Recent Stock Ledger
        </h2>
        {txs.map((t) => (
          <div
            key={t.id}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded bg-[#191919] px-4 py-3 metal-border text-xs font-mono"
          >
            <div>
              <span
                className={
                  t.txType === "IN"
                    ? "text-[#22C55E]"
                    : t.txType === "OUT"
                    ? "text-[#FF6B73]"
                    : "text-[#F59E0B]"
                }
              >
                [{t.txType}]
              </span>{" "}
              <strong className="text-[#F2EFE9]">
                {t.item.name} ({t.quantity} {t.item.unit})
              </strong>{" "}
              — <span className="text-[#9E9A97]">{t.description}</span>
            </div>
            <span className="text-[#9E9A97]">
              {t.user?.displayName} • {new Date(t.createdAt).toLocaleString("id-ID")}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
