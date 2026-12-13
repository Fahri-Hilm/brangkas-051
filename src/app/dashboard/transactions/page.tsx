"use client";

import React, { startTransition, useEffect, useState } from "react";
import { DollarSign, PlusCircle } from "lucide-react";
import { formatCurrencyIc } from "@/lib/rules";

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
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#A71924]">
            IC FINANCIAL LEDGER
          </p>
          <h1 className="font-display text-3xl tracking-wider uppercase">
            Financial Records &amp; Transactions
          </h1>
        </div>
        <div className="rounded-lg bg-[#191919] red-accent-border px-4 py-2.5">
          <span className="font-mono text-[10px] uppercase text-[#999999] block">
            TOTAL VERIFIED KAS IC
          </span>
          <span className="font-mono text-xl font-bold text-[#F2F0EC] flex items-center gap-1">
            <DollarSign className="h-4 w-4 text-[#36B56B]" />
            {formatCurrencyIc(balance)}
          </span>
        </div>
      </div>

      {error && (
        <div className="rounded border border-[#D94B4B]/50 bg-[#D94B4B]/10 px-4 py-3 text-xs text-[#D94B4B]">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded border border-[#36B56B]/50 bg-[#36B56B]/10 px-4 py-3 text-xs text-[#36B56B]">
          {message}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-lg bg-[#111111] metal-border p-5 space-y-4"
      >
        <h2 className="font-display text-lg tracking-wider uppercase flex items-center gap-2">
          <PlusCircle className="h-4 w-4 text-[#E32935]" />
          New Financial Record
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <select
            value={txType}
            onChange={(e) => setTxType(e.target.value as "INCOMING" | "OUTGOING" | "ADJUSTMENT")}
            className="rounded bg-[#191919] border border-white/15 px-3 py-2.5 min-h-[44px] text-sm"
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
            className="rounded bg-[#191919] border border-white/15 px-3 py-2.5 min-h-[44px] font-mono text-sm"
          />
          <input
            type="text"
            required
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Category (e.g. Ammo Purchase)"
            className="rounded bg-[#191919] border border-white/15 px-3 py-2.5 min-h-[44px] text-sm"
          />
          <input
            type="text"
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description"
            className="rounded bg-[#191919] border border-white/15 px-3 py-2.5 min-h-[44px] text-sm"
          />
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-mono text-[#999999]">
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

      <div className="rounded-lg bg-[#111111] metal-border p-5 space-y-2.5">
        <h2 className="font-display text-lg tracking-wider uppercase mb-2">
          Immutable Financial Ledger
        </h2>
        {txs.map((t) => (
          <div
            key={t.id}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded bg-[#191919] px-4 py-3 metal-border text-xs font-mono"
          >
            <div>
              <span
                className={
                  t.txType === "INCOMING"
                    ? "text-[#36B56B]"
                    : t.txType === "OUTGOING"
                    ? "text-[#D94B4B]"
                    : "text-[#E4B94D]"
                }
              >
                [{t.txType}]
              </span>{" "}
              <strong className="text-[#F2F0EC]">
                {formatCurrencyIc(t.amount)}
              </strong>{" "}
              • {t.category} —{" "}
              <span className="text-[#999999]">{t.description}</span>
            </div>
            <span className="text-[#666666]">
              {t.user?.displayName} • {new Date(t.createdAt).toLocaleString("id-ID")}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
