"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/Toast";

/**
 * Owner-only editor for asset unit prices + alert thresholds.
 * Prices are NEVER prefilled with invented values: blank = unset, and the
 * composition chart stays quantity-based until every stocked item is priced.
 */
export function DataSettingsEditor({
  isOwner,
  itemNames,
  initialPrices,
  initialThresholds,
}: {
  isOwner: boolean;
  itemNames: string[];
  initialPrices: Record<string, number>;
  initialThresholds: { dropPct: number; dirtyCashMax: number; noScanDays: number };
}) {
  const router = useRouter();
  const toast = useToast();
  const [prices, setPrices] = useState<Record<string, string>>(() =>
    Object.fromEntries(itemNames.map((n) => [n, initialPrices[n.toLowerCase()]?.toString() ?? ""]))
  );
  const [thresholds, setThresholds] = useState({
    dropPct: String(initialThresholds.dropPct),
    dirtyCashMax: String(initialThresholds.dirtyCashMax),
    noScanDays: String(initialThresholds.noScanDays),
  });
  const [saving, setSaving] = useState(false);

  if (!isOwner) {
    return (
      <p className="font-mono text-xs text-[#9E9A97]">
        Harga satuan dan ambang alert hanya bisa diubah OWNER. Nilai yang tampil
        sekarang adalah nilai tersimpan / default yang dinyatakan di halaman ini.
      </p>
    );
  }

  async function save() {
    setSaving(true);
    try {
      const priceObj: Record<string, number> = {};
      for (const [name, raw] of Object.entries(prices)) {
        const v = Number(raw.replace(/[.,\s]/g, ""));
        if (raw.trim() && Number.isFinite(v) && v >= 0) priceObj[name] = v;
      }
      const thresholdObj = {
        dropPct: Number(thresholds.dropPct) || 30,
        dirtyCashMax: Number(thresholds.dirtyCashMax.replace(/[.,\s]/g, "")) || 25000,
        noScanDays: Number(thresholds.noScanDays) || 3,
      };
      for (const [key, value] of [
        ["asset_unit_prices", JSON.stringify(priceObj)],
        ["data_alert_thresholds", JSON.stringify(thresholdObj)],
      ] as const) {
        const res = await fetch("/api/settings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key, value }),
        });
        if (!res.ok) throw new Error(key);
      }
      toast.success("Harga satuan & ambang alert tersimpan.");
      router.refresh();
    } catch {
      toast.error("Gagal menyimpan pengaturan data.");
    } finally {
      setSaving(false);
    }
  }

  const inputCls =
    "w-full rounded border border-[#2E2C2B] bg-[#0D0D0D] px-2.5 py-2 font-mono text-sm text-[#F2EFE9] focus:border-[#A71924] focus:outline-none";

  return (
    <div className="space-y-5">
      <div>
        <h3 className="font-display text-sm tracking-[0.14em] uppercase text-[#F2EFE9]">
          Harga satuan item ($ IC)
        </h3>
        <p className="mt-1 text-xs text-[#9E9A97]">
          Kosongkan bila belum tahu harganya — komposisi aset tetap berbasis
          jumlah, tidak dikarang. Isi semua item berstok untuk nilai dolar.
        </p>
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {itemNames.map((name) => (
            <label key={name} className="block">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#9E9A97]">{name}</span>
              <input
                className={inputCls}
                inputMode="numeric"
                placeholder="belum diisi"
                value={prices[name] ?? ""}
                onChange={(e) => setPrices((p) => ({ ...p, [name]: e.target.value }))}
              />
            </label>
          ))}
        </div>
      </div>
      <div>
        <h3 className="font-display text-sm tracking-[0.14em] uppercase text-[#F2EFE9]">
          Ambang alert cerdas
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <label className="block">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#9E9A97]">Penurunan drastis (%)</span>
            <input className={inputCls} inputMode="numeric" value={thresholds.dropPct}
              onChange={(e) => setThresholds((t) => ({ ...t, dropPct: e.target.value }))} />
          </label>
          <label className="block">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#9E9A97]">Dirty money maks ($)</span>
            <input className={inputCls} inputMode="numeric" value={thresholds.dirtyCashMax}
              onChange={(e) => setThresholds((t) => ({ ...t, dirtyCashMax: e.target.value }))} />
          </label>
          <label className="block">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#9E9A97]">Belum scan (hari)</span>
            <input className={inputCls} inputMode="numeric" value={thresholds.noScanDays}
              onChange={(e) => setThresholds((t) => ({ ...t, noScanDays: e.target.value }))} />
          </label>
        </div>
      </div>
      <button
        type="button"
        disabled={saving}
        onClick={save}
        className="min-h-[44px] rounded bg-[#A71924] px-5 py-2.5 font-display text-xs tracking-[0.14em] uppercase text-white transition-colors hover:bg-[#E32935] disabled:opacity-50"
      >
        {saving ? "Menyimpan…" : "Simpan Pengaturan Data"}
      </button>
    </div>
  );
}
