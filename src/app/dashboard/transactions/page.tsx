"use client";

import React, { startTransition, useEffect, useState } from "react";
import { DollarSign, PlusCircle } from "lucide-react";
import { TextReveal } from "@/components/SceneMotion";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { formatCurrencyIc } from "@/lib/rules";
import { EmptyState } from "@/components/EmptyState";

interface FinTx {
  id: string;
  txType: "INCOMING" | "OUTGOING" | "ADJUSTMENT";
  amount: number;
  category: string;
  description: string;
  verificationStatus: string;
  publicVisible: boolean;
  createdAt: string;
  user?: { displayName: string };
}

export default function DashboardTransactionsPage() {
  const [balance, setBalance] = useState(0);
  const [txs, setTxs] = useState<FinTx[]>([]);
  const [txType, setTxType] = useState<"INCOMING" | "OUTGOING" | "ADJUSTMENT">("INCOMING");
  const [amount, setAmount] = useState("25000");
  const [category, setCategory] = useState("Operational");
  const [description, setDescription] = useState("");
  const [publicVisible, setPublicVisible] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadData() {
    const res = await fetch("/api/financial");
    const data = await res.json();
    setBalance(data.balance ?? 0);
    setTxs(data.transactions ?? []);
  }

  useEffect(() => {
    startTransition(() => {
      void loadData();
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    const res = await fetch("/api/financial", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        txType,
        amount: Number(amount),
        category,
        description,
        publicVisible,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to record financial transaction");
      return;
    }
    setMessage("Financial record saved.");
    setDescription("");
    loadData();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#FF6B73]">
            IC FINANCIAL LEDGER
          </p>
          <TextReveal as="h1" className="font-display text-3xl tracking-wider uppercase">
            Transaksi Brangkas
          </TextReveal>
        </div>
        <div className="dash-glow-card rounded-lg bg-[#191919] red-accent-border px-4 py-2.5">
          <span className="font-mono text-[10px] uppercase text-[#9E9A97] block">
            TOTAL VERIFIED KAS IC
          </span>
          <span className="font-mono text-xl font-bold text-[#F2EFE9] flex items-center gap-1">
            <DollarSign className="h-4 w-4 text-[#22C55E]" />
            $<AnimatedNumber value={balance} /> IC
          </span>
        </div>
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

      <form
        onSubmit={handleSubmit}
        className="rounded-lg bg-[#141414] metal-border p-5 space-y-4"
      >
        <h2 className="font-display text-lg tracking-wider uppercase flex items-center gap-2">
          <PlusCircle className="h-4 w-4 text-[#E32935]" />
          New Financial Record
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <select
            value={txType}
            onChange={(e) => setTxType(e.target.value as "INCOMING" | "OUTGOING" | "ADJUSTMENT")}
            className="rounded bg-[#191919] border border-[#524E4C] px-3 py-2.5 min-h-[44px] text-sm"
          >
            <option value="INCOMING">INCOMING (+)</option>
            <option value="OUTGOING">OUTGOING (-)</option>
            <option value="ADJUSTMENT">ADJUSTMENT (+/-)</option>
          </select>
          <input
            type="number"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Amount ($ IC)"
            className="rounded bg-[#191919] border border-[#524E4C] px-3 py-2.5 min-h-[44px] font-mono text-sm"
          />
          <input
            type="text"
            required
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Category (e.g. Ammo Purchase)"
            className="rounded bg-[#191919] border border-[#524E4C] px-3 py-2.5 min-h-[44px] text-sm"
          />
          <input
            type="text"
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description"
            className="rounded bg-[#191919] border border-[#524E4C] px-3 py-2.5 min-h-[44px] text-sm"
          />
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-mono text-[#9E9A97]">
            <input
              type="checkbox"
              checked={publicVisible}
              onChange={(e) => setPublicVisible(e.target.checked)}
              className="h-4 w-4 accent-[#A71924]"
            />
            Approved for public financial summary
          </label>
          <button
            type="submit"
            className="rounded bg-[#A71924] px-5 py-2.5 min-h-[44px] font-display text-xs tracking-widest uppercase hover:bg-[#E32935]"
          >
            Save Record
          </button>
        </div>
      </form>

      <div className="rounded-lg bg-[#141414] metal-border p-5 space-y-2.5">
        <h2 className="font-display text-lg tracking-wider uppercase mb-2">
          Immutable Financial Ledger
        </h2>
        {txs.length === 0 && (
          <EmptyState
            title="Belum Ada Transaksi"
            description="Buku kas masih kosong. Catat transaksi pertama lewat formulir di atas."
            className="border-0 bg-transparent"
          />
        )}
        {txs.map((t) => (
          <div
            key={t.id}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded bg-[#191919] px-4 py-3 metal-border text-xs font-mono"
          >
            <div>
              <span
                className={
                  t.txType === "INCOMING"
                    ? "text-[#22C55E]"
                    : t.txType === "OUTGOING"
                    ? "text-[#FF6B73]"
                    : "text-[#F59E0B]"
                }
              >
                [{t.txType}]
              </span>{" "}
              <strong className="text-[#F2EFE9]">
                {formatCurrencyIc(t.amount)}
              </strong>{" "}
              • {t.category} —{" "}
              <span className="text-[#9E9A97]">{t.description}</span>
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
