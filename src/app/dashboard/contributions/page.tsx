"use client";

import React, { startTransition, useEffect, useState } from "react";
import { Check, X, PlusCircle } from "lucide-react";
import { TextReveal } from "@/components/SceneMotion";
import { StatusBadge } from "@/components/StatusBadge";
import type { ContributionMethod, ContributionStatus } from "@/generated/prisma/client";

interface ContributionRow {
  id: string;
  method: ContributionMethod | null;
  quantity: number;
  status: ContributionStatus;
  isLate: boolean;
  notes: string | null;
  proofUrl: string | null;
  hasProof?: boolean;
  proofExpiresAt?: string | null;
  member: { id: string; rpNickname: string };
}

interface MemberOption {
  id: string;
  rpNickname: string;
}


const MAX_PROOF_BYTES = 1_000_000;
const PROOF_TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * Compress in the browser before upload so uncompressed phone screenshots
 * never reach PostgreSQL: max 1600px, JPEG q0.82, retry smaller if needed.
 * The server still enforces a hard 1 MB cap and magic-byte check.
 */
async function compressProofImage(file: File): Promise<Blob> {
  if (!PROOF_TYPES.includes(file.type)) {
    throw new Error("Bukti harus gambar JPEG, PNG, atau WebP.");
  }
  try {
    const bitmap = await createImageBitmap(file);
    const attempts: Array<[number, number]> = [
      [1600, 0.82],
      [1600, 0.65],
      [1200, 0.65],
    ];
    for (const [maxDim, quality] of attempts) {
      const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) break;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", quality)
      );
      if (blob && blob.size <= MAX_PROOF_BYTES) return blob;
    }
    bitmap.close();
    throw new Error("Gambar bukti masih di atas 1 MB setelah dikompres.");
  } catch (err) {
    if (err instanceof Error && err.message.includes("1 MB")) throw err;
    // Compression unsupported/failed: original only if already small enough.
    if (file.size <= MAX_PROOF_BYTES) return file;
    throw new Error(
      "Gambar bukti di atas 1 MB dan gagal dikompres di browser ini. Kecilkan dulu gambarnya."
    );
  }
}

export default function DashboardContributionsPage() {
  const [rows, setRows] = useState<ContributionRow[]>([]);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [periods, setPeriods] = useState<Array<{ id: string; label: string }>>([]);
  const [periodId, setPeriodId] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Record form
  const [memberId, setMemberId] = useState("");
  const [method, setMethod] = useState<ContributionMethod>("DAUN_KANABIS");
  const [quantity, setQuantity] = useState("100");
  const [notes, setNotes] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofInfo, setProofInfo] = useState("");
  const [proofInputKey, setProofInputKey] = useState(0);

  async function loadAll(targetPeriodId?: string) {
    setLoading(true);
    const params = new URLSearchParams();
    if (targetPeriodId) params.set("periodId", targetPeriodId);
    const [cRes, mRes] = await Promise.all([
      fetch(`/api/contributions?${params.toString()}`),
      fetch("/api/members?status=ACTIVE"),
    ]);
    const cData = await cRes.json();
    const mData = await mRes.json();
    setRows(cData.contributions ?? []);
    setPeriods(cData.periods ?? []);
    if (!targetPeriodId && cData.selectedPeriodId) {
      setPeriodId(cData.selectedPeriodId);
    }
    setMembers(mData.members ?? []);
    if (!memberId && mData.members?.[0]?.id) {
      setMemberId(mData.members[0].id);
    }
    setLoading(false);
  }

  useEffect(() => {
    startTransition(() => {
      void loadAll(periodId || undefined);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodId]);

  async function handleRecord(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    const res = await fetch("/api/contributions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        memberId,
        periodId: periodId || undefined,
        method,
        quantity: Number(quantity),
        notes: notes || undefined,
        proofUrl: proofUrl.trim() || undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to record contribution.");
      return;
    }
    let proofNote = "";
    if (proofFile && data.contribution?.id) {
      try {
        const compressed = await compressProofImage(proofFile);
        const form = new FormData();
        form.append(
          "file",
          new File([compressed], "proof.jpg", { type: compressed.type || "image/jpeg" })
        );
        const proofRes = await fetch(
          `/api/contributions/${data.contribution.id}/proof`,
          { method: "POST", body: form }
        );
        const proofData = await proofRes.json();
        if (!proofRes.ok) {
          setError(
            `Setoran sudah tercatat ke REVIEW, tapi upload bukti gagal: ${proofData.error || proofRes.status}. Catat ulang untuk mencoba lagi.`
          );
          loadAll(periodId);
          return;
        }
        proofNote = ` Bukti tersimpan (${Math.round(proofData.proof.sizeBytes / 1024)} KB).`;
      } catch (err) {
        setError(
          `Setoran sudah tercatat ke REVIEW, tapi bukti gagal diproses: ${err instanceof Error ? err.message : "error tidak dikenal"}`
        );
        loadAll(periodId);
        return;
      }
    }
    setMessage(
      (data.validationWarning
        ? `Recorded into REVIEW with warning: ${data.validationWarning}`
        : "Contribution recorded into REVIEW. Verify below to grant XP.") + proofNote
    );
    setNotes("");
    setProofUrl("");
    setProofFile(null);
    setProofInfo("");
    setProofInputKey((k) => k + 1);
    loadAll(periodId);
  }

  async function handleVerify(id: string, action: "APPROVE" | "REJECT") {
    setError("");
    setMessage("");
    const res = await fetch(`/api/contributions/${id}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Verification failed.");
      return;
    }
    setMessage(
      action === "APPROVE"
        ? `Verified! Granted +${data.xpGranted} XP.`
        : "Contribution rejected and returned to PENDING."
    );
    loadAll(periodId);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#FF6B73]">
            WEEKLY SETORAN
          </p>
          <TextReveal as="h1" className="font-display text-3xl tracking-wider uppercase">
            Manajemen Setoran
          </TextReveal>
        </div>
        <select
          value={periodId}
          onChange={(e) => setPeriodId(e.target.value)}
          className="rounded bg-[#141414] border border-[#524E4C] px-3.5 py-2.5 min-h-[44px] font-mono text-xs"
        >
          {periods.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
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

      {/* Record Contribution Form */}
      <form
        onSubmit={handleRecord}
        className="rounded-lg bg-[#141414] red-accent-border p-5 space-y-4"
      >
        <h2 className="font-display text-lg tracking-wider uppercase flex items-center gap-2">
          <PlusCircle className="h-4 w-4 text-[#E32935]" />
          Record Member Submission
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block font-mono text-xs text-[#9E9A97] mb-1">
              Member
            </label>
            <select
              value={memberId}
              onChange={(e) => setMemberId(e.target.value)}
              required
              className="w-full rounded bg-[#191919] border border-[#524E4C] px-3 py-2.5 min-h-[44px] text-sm"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.rpNickname}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-mono text-xs text-[#9E9A97] mb-1">
              Method
            </label>
            <select
              value={method}
              onChange={(e) => {
                const val = e.target.value as ContributionMethod;
                setMethod(val);
                if (val === "DAUN_KANABIS") setQuantity("100");
                if (val === "MATERIAL") setQuantity("200");
                if (val === "UANG_IC") setQuantity("25000");
              }}
              className="w-full rounded bg-[#191919] border border-[#524E4C] px-3 py-2.5 min-h-[44px] text-sm"
            >
              <option value="DAUN_KANABIS">Daun Kanabis (100–150)</option>
              <option value="MATERIAL">Material (200–250)</option>
              <option value="UANG_IC">Uang IC ($25.000)</option>
            </select>
          </div>
          <div>
            <label className="block font-mono text-xs text-[#9E9A97] mb-1">
              Quantity
            </label>
            <input
              type="number"
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full rounded bg-[#191919] border border-[#524E4C] px-3 py-2.5 min-h-[44px] font-mono text-sm"
            />
          </div>
          <div>
            <label className="block font-mono text-xs text-[#9E9A97] mb-1">
              Notes (optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="IC note"
              className="w-full rounded bg-[#191919] border border-[#524E4C] px-3 py-2.5 min-h-[44px] text-sm"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <label className="block font-mono text-xs text-[#9E9A97] mb-1">
              Link Bukti (https, optional)
            </label>
            <input
              type="url"
              value={proofUrl}
              onChange={(e) => setProofUrl(e.target.value)}
              placeholder="https://… (screenshot setoran)"
              maxLength={500}
              className="w-full rounded bg-[#191919] border border-[#524E4C] px-3 py-2.5 min-h-[44px] text-sm"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <label className="block font-mono text-xs text-[#9E9A97] mb-1">
              Upload Bukti Gambar (optional, otomatis dikompres, maks 1 MB)
            </label>
            <input
              key={proofInputKey}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                setProofFile(f);
                setProofInfo(
                  f
                    ? `${f.name} — ${(f.size / 1024).toFixed(0)} KB, akan dikompres sebelum upload`
                    : ""
                );
              }}
              className="w-full rounded bg-[#191919] border border-[#524E4C] px-3 py-2.5 min-h-[44px] text-sm file:mr-3 file:rounded file:border-0 file:bg-[#A71924] file:px-3 file:py-1.5 file:font-mono file:text-xs file:text-white"
            />
            {proofInfo && (
              <p className="font-mono text-xs text-[#9E9A97] mt-1">{proofInfo}</p>
            )}
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={members.length === 0}
            className="rounded bg-[#A71924] px-5 py-2.5 min-h-[44px] font-display text-xs tracking-widest uppercase hover:bg-[#E32935] disabled:opacity-50"
          >
            Submit to Review
          </button>
        </div>
      </form>

      {/* Contribution List */}
      {loading ? (
        <div className="h-48 rounded-lg bg-[#191919] animate-pulse metal-border" />
      ) : (
        <div className="space-y-3">
          {rows.map((r) => (
            <div
              key={r.id}
              className="rounded-lg bg-[#191919] metal-border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="font-display text-lg tracking-wide">
                    {r.member.rpNickname}
                  </span>
                  <StatusBadge status={r.status} />
                </div>
                <p className="font-mono text-xs text-[#9E9A97] mt-1">
                  {r.method ? r.method.replace("_", " ") : "No method"} •{" "}
                  {r.quantity > 0 ? r.quantity.toLocaleString("id-ID") : "0"}
                </p>
                {r.notes && (
                  <p className="text-xs text-[#F59E0B] mt-1">{r.notes}</p>
                )}
                {r.status === "REVIEW" && r.hasProof && (
                  <a
                    href={`/api/contributions/${r.id}/proof`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block font-mono text-xs text-[#22C55E] hover:underline mt-1 mr-3"
                  >
                    Lihat Bukti ↗
                  </a>
                )}
                {r.status === "REVIEW" && r.proofUrl && (
                  <a
                    href={r.proofUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block font-mono text-xs text-[#E32935] hover:underline mt-1"
                  >
                    Bukti ↗
                  </a>
                )}
              </div>

              {r.status === "REVIEW" && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleVerify(r.id, "APPROVE")}
                    className="inline-flex items-center gap-1.5 rounded bg-[#22C55E]/20 border border-[#22C55E]/50 px-3.5 py-2 min-h-[44px] font-mono text-xs text-[#22C55E] hover:bg-[#22C55E] hover:text-black"
                  >
                    <Check className="h-4 w-4" />
                    Verify &amp; Grant XP
                  </button>
                  <button
                    type="button"
                    onClick={() => handleVerify(r.id, "REJECT")}
                    className="inline-flex items-center gap-1.5 rounded bg-[#FF6B73]/20 border border-[#FF6B73]/50 px-3.5 py-2 min-h-[44px] font-mono text-xs text-[#FF6B73] hover:bg-[#A71924] hover:text-[#F2EFE9]"
                  >
                    <X className="h-4 w-4" />
                    Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
