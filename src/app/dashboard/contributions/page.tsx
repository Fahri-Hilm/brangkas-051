"use client";

import React, { startTransition, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  X,
  PlusCircle,
  Upload,
  Trash2,
  Eye,
  ExternalLink,
  Loader2,
} from "lucide-react";
import { TextReveal } from "@/components/SceneMotion";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState } from "@/components/EmptyState";
import { useConfirm, useToast } from "@/components/Toast";
import {
  CelebrationOverlay,
  type Celebration,
} from "@/components/CelebrationOverlay";
import type { ContributionMethod, ContributionStatus } from "@/generated/prisma/client";

interface ContributionRow {
  id: string;
  method: ContributionMethod | null;
  quantity: number;
  creditApplied?: number;
  creditEarned?: number;
  status: ContributionStatus;
  isLate: boolean;
  notes: string | null;
  proofUrl: string | null;
  hasProof?: boolean;
  proofExpiresAt?: string | null;
  member: {
    id: string;
    rpNickname: string;
    credits?: Array<{ method: ContributionMethod; balance: number }>;
  };
}

interface MemberOption {
  id: string;
  rpNickname: string;
}

const MAX_PROOF_BYTES = 1_000_000;
const PROOF_TYPES = ["image/jpeg", "image/png", "image/webp"];

type ProofStage = "idle" | "compressing" | "uploading" | "saved" | "failed";

const PROOF_STAGE_LABEL: Record<Exclude<ProofStage, "idle">, string> = {
  compressing: "Mengompres bukti…",
  uploading: "Mengunggah bukti…",
  saved: "Bukti tersimpan.",
  failed: "Bukti gagal diproses. Coba lagi.",
};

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


const SWIPE_THRESHOLD_PX = 72;
const SWIPE_MAX_PX = 120;

/**
 * Geser kartu review di layar sentuh: kanan = setujui, kiri = tolak
 * (tolak tetap lewat konfirmasi di handleVerify). Hanya pointer
 * "touch" — mouse/desktop tidak berubah dan tombol tetap fallback.
 * touch-action: pan-y menjaga scroll vertikal tetap jalan.
 */
function SwipeReviewCard({
  enabled,
  onApprove,
  onReject,
  children,
}: {
  enabled: boolean;
  onApprove: () => void;
  onReject: () => void;
  children: React.ReactNode;
}) {
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startRef = useRef<{ x: number; y: number; id: number } | null>(null);
  const cancelledRef = useRef(false);
  const suppressClickRef = useRef(false);

  function reset() {
    startRef.current = null;
    cancelledRef.current = false;
    setDragging(false);
    setDx(0);
  }

  if (!enabled) return <>{children}</>;

  return (
    <div className="relative max-w-full overflow-hidden rounded-lg">
      {/* Latar yang terungkap saat kartu digeser */}
      <div aria-hidden="true" className="absolute inset-0 flex">
        <div
          className={`flex flex-1 items-center gap-1.5 bg-[#0F291A] px-4 font-display text-xs tracking-[0.14em] text-[#22C55E] transition-opacity ${dx > 8 ? "opacity-100" : "opacity-0"}`}
        >
          <Check className="h-4 w-4" /> SETUJUI
        </div>
        <div
          className={`flex flex-1 items-center justify-end gap-1.5 bg-[#410005] px-4 font-display text-xs tracking-[0.14em] text-[#FF6B73] transition-opacity ${dx < -8 ? "opacity-100" : "opacity-0"}`}
        >
          TOLAK <X className="h-4 w-4" />
        </div>
      </div>
      <div
        className="relative [touch-action:pan-y]"
        style={{
          transform: `translateX(${dx}px)`,
          transition: dragging ? "none" : "transform 180ms ease-out",
        }}
        onPointerDown={(e) => {
          if (e.pointerType !== "touch") return;
          startRef.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
          cancelledRef.current = false;
          setDragging(true);
        }}
        onPointerMove={(e) => {
          const start = startRef.current;
          if (!start || start.id !== e.pointerId || cancelledRef.current) return;
          const moveX = e.clientX - start.x;
          const moveY = e.clientY - start.y;
          // Gerakan dominan vertikal = scroll halaman, batalkan swipe.
          if (Math.abs(moveY) > Math.abs(moveX) + 10 && Math.abs(dx) < 8) {
            cancelledRef.current = true;
            setDx(0);
            return;
          }
          setDx(Math.max(-SWIPE_MAX_PX, Math.min(SWIPE_MAX_PX, moveX)));
        }}
        onPointerUp={(e) => {
          const start = startRef.current;
          if (!start || start.id !== e.pointerId) return;
          const finalDx = cancelledRef.current ? 0 : dx;
          if (Math.abs(finalDx) > 12) {
            // Cegah klik tombol di bawah jari ikut terpicu setelah swipe.
            suppressClickRef.current = true;
            setTimeout(() => {
              suppressClickRef.current = false;
            }, 400);
          }
          reset();
          if (finalDx >= SWIPE_THRESHOLD_PX) onApprove();
          else if (finalDx <= -SWIPE_THRESHOLD_PX) onReject();
        }}
        onPointerCancel={reset}
        onClickCapture={(e) => {
          if (suppressClickRef.current) {
            e.preventDefault();
            e.stopPropagation();
            suppressClickRef.current = false;
          }
        }}
      >
        {children}
      </div>
    </div>
  );
}

export default function DashboardContributionsPage() {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [rows, setRows] = useState<ContributionRow[]>([]);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [periods, setPeriods] = useState<Array<{ id: string; label: string }>>([]);
  const [periodId, setPeriodId] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyRowId, setBusyRowId] = useState<string | null>(null);
  const [celebration, setCelebration] = useState<Celebration | null>(null);

  // Record form
  const [memberId, setMemberId] = useState("");
  const [method, setMethod] = useState<ContributionMethod>("DAUN_KANABIS");
  const [quantity, setQuantity] = useState("100");
  const [notes, setNotes] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreviewUrl, setProofPreviewUrl] = useState<string | null>(null);
  const [proofStage, setProofStage] = useState<ProofStage>("idle");
  const [dragOver, setDragOver] = useState(false);
  const proofInputRef = useRef<HTMLInputElement>(null);

  // Proof lightbox
  const [lightbox, setLightbox] = useState<ContributionRow | null>(null);
  const [lightboxError, setLightboxError] = useState(false);
  const lightboxCloseRef = useRef<HTMLButtonElement>(null);
  const lightboxTriggerRef = useRef<HTMLElement | null>(null);

  // Revoke the preview object URL whenever it is replaced or unmounted.
  useEffect(() => {
    if (!proofPreviewUrl) return;
    return () => URL.revokeObjectURL(proofPreviewUrl);
  }, [proofPreviewUrl]);

  function selectProofFile(file: File | null) {
    if (file && !PROOF_TYPES.includes(file.type)) {
      setProofStage("failed");
      toast.error("Bukti harus gambar JPEG, PNG, atau WebP.");
      return;
    }
    setProofFile(file);
    setProofPreviewUrl(file ? URL.createObjectURL(file) : null);
    setProofStage("idle");
    if (!file && proofInputRef.current) proofInputRef.current.value = "";
  }

  function openLightbox(row: ContributionRow, trigger: HTMLElement) {
    lightboxTriggerRef.current = trigger;
    setLightboxError(false);
    setLightbox(row);
  }

  function closeLightbox() {
    setLightbox(null);
    lightboxTriggerRef.current?.focus();
    lightboxTriggerRef.current = null;
  }

  useEffect(() => {
    if (!lightbox) return;
    lightboxCloseRef.current?.focus();
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") closeLightbox();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [lightbox]);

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
    setSubmitting(true);
    try {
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
        toast.error(data.error || "Gagal mencatat setoran.");
        return;
      }
      let proofNote = "";
      if (proofFile && data.contribution?.id) {
        try {
          setProofStage("compressing");
          const compressed = await compressProofImage(proofFile);
          const form = new FormData();
          form.append(
            "file",
            new File([compressed], "proof.jpg", { type: compressed.type || "image/jpeg" })
          );
          setProofStage("uploading");
          const proofRes = await fetch(
            `/api/contributions/${data.contribution.id}/proof`,
            { method: "POST", body: form }
          );
          const proofData = await proofRes.json();
          if (!proofRes.ok) {
            setProofStage("failed");
            toast.error(
              `Setoran sudah tercatat ke REVIEW, tapi upload bukti gagal: ${proofData.error || proofRes.status}. Catat ulang untuk mencoba lagi.`
            );
            loadAll(periodId);
            router.refresh();
            return;
          }
          setProofStage("saved");
          proofNote = ` Bukti tersimpan (${Math.round(proofData.proof.sizeBytes / 1024)} KB).`;
        } catch (err) {
          setProofStage("failed");
          toast.error(
            `Setoran sudah tercatat ke REVIEW, tapi bukti gagal diproses: ${err instanceof Error ? err.message : "error tidak dikenal"}`
          );
          loadAll(periodId);
          router.refresh();
          return;
        }
      }
      toast.success(
        (data.validationWarning
          ? `Tercatat ke REVIEW dengan peringatan: ${data.validationWarning}`
          : "Setoran tercatat ke REVIEW. Verifikasi di bawah untuk memberi XP.") +
          proofNote
      );
      setNotes("");
      setProofUrl("");
      selectProofFile(null);
      if (proofNote) setProofStage("saved");
      loadAll(periodId);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerify(row: ContributionRow, action: "APPROVE" | "REJECT") {
    if (action === "REJECT") {
      const ok = await confirm({
        title: `Tolak setoran ${row.member.rpNickname}?`,
        description:
          "Setoran dikembalikan ke status PENDING dan member harus setor ulang. Bukti yang sudah diunggah tetap tersimpan.",
        confirmLabel: "Ya, tolak",
        destructive: true,
      });
      if (!ok) return;
    }
    setBusyRowId(row.id);
    try {
      const res = await fetch(`/api/contributions/${row.id}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Verifikasi gagal.");
        return;
      }
      toast.success(
        action === "APPROVE"
          ? `Setoran ${row.member.rpNickname} terverifikasi. +${data.xpGranted} XP diberikan.`
          : `Setoran ${row.member.rpNickname} ditolak dan kembali ke PENDING.`
      );
      if (action === "APPROVE") {
        // Hanya fakta respons API (nama + XP).
        setCelebration({
          id: Date.now(),
          memberName: row.member.rpNickname,
          xpGranted:
            typeof data.xpGranted === "number" ? data.xpGranted : undefined,
        });
      }
      loadAll(periodId);
      router.refresh();
    } finally {
      setBusyRowId(null);
    }
  }

  async function handleDeleteProof(row: ContributionRow) {
    const ok = await confirm({
      title: `Hapus bukti ${row.member.rpNickname}?`,
      description:
        "Gambar bukti dihapus permanen dari brankas. Setoran tetap tercatat, tapi tanpa bukti gambar.",
      confirmLabel: "Ya, hapus bukti",
      destructive: true,
    });
    if (!ok) return;
    setBusyRowId(row.id);
    try {
      const res = await fetch(`/api/contributions/${row.id}/proof`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Gagal menghapus bukti.");
        return;
      }
      toast.success(`Bukti setoran ${row.member.rpNickname} dihapus.`);
      loadAll(periodId);
      router.refresh();
    } finally {
      setBusyRowId(null);
    }
  }

  const proofBusy = proofStage === "compressing" || proofStage === "uploading";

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
          aria-label="Pilih periode setoran"
          className="rounded bg-[#141414] border border-[#524E4C] px-3.5 py-2.5 min-h-[44px] font-mono text-xs"
        >
          {periods.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </div>

      {/* Record Contribution Form */}
      <form
        id="catat-setoran"
        onSubmit={handleRecord}
        className="scroll-mt-24 rounded-lg bg-[#141414] red-accent-border p-5 space-y-4"
      >
        <h2 className="font-display text-lg tracking-wider uppercase flex items-center gap-2">
          <PlusCircle className="h-4 w-4 text-[#E32935]" />
          Catat Setoran Member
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
              Metode
            </label>
            <select
              value={method}
              onChange={(e) => {
                const val = e.target.value as ContributionMethod;
                setMethod(val);
                if (val === "DAUN_KANABIS") setQuantity("100");
                if (val === "MATERIAL") setQuantity("500");
                if (val === "UANG_IC") setQuantity("25000");
              }}
              className="w-full rounded bg-[#191919] border border-[#524E4C] px-3 py-2.5 min-h-[44px] text-sm"
            >
              <option value="DAUN_KANABIS">Daun Kanabis (kuota 100+, lebihnya kredit)</option>
              <option value="MATERIAL">Material (kuota 500+, lebihnya kredit)</option>
              <option value="UANG_IC">Uang IC ($25.000+, tanpa kredit)</option>
            </select>
          </div>
          <div>
            <label className="block font-mono text-xs text-[#9E9A97] mb-1">
              Jumlah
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
              Catatan (opsional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan IC"
              className="w-full rounded bg-[#191919] border border-[#524E4C] px-3 py-2.5 min-h-[44px] text-sm"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <label className="block font-mono text-xs text-[#9E9A97] mb-1">
              Link Bukti (https, opsional)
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
            <span className="block font-mono text-xs text-[#9E9A97] mb-1">
              Upload Bukti Gambar (opsional, otomatis dikompres, maks 1 MB)
            </span>
            <div
              role="button"
              tabIndex={0}
              aria-label="Pilih atau seret gambar bukti setoran"
              onClick={() => proofInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  proofInputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                selectProofFile(e.dataTransfer.files?.[0] ?? null);
              }}
              className={`flex cursor-pointer items-center gap-4 rounded border border-dashed px-4 py-4 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E32935] ${
                dragOver
                  ? "border-[#E32935] bg-[#410005]/60"
                  : "border-[#524E4C] bg-[#191919] hover:border-[#A71924]"
              }`}
            >
              {proofPreviewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={proofPreviewUrl}
                  alt="Pratinjau bukti setoran"
                  className="h-16 w-16 shrink-0 rounded border border-[#2E2C2B] object-cover"
                />
              ) : (
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded border border-[#2E2C2B] bg-[#141414]">
                  <Upload className="h-6 w-6 text-[#E32935]" aria-hidden="true" />
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-[#F2EFE9]">
                  {proofFile
                    ? proofFile.name
                    : "Seret gambar ke sini atau klik untuk memilih"}
                </span>
                <span className="mt-0.5 block font-mono text-xs text-[#9E9A97]">
                  {proofFile
                    ? `${(proofFile.size / 1024).toFixed(0)} KB — akan dikompres sebelum upload`
                    : "JPEG, PNG, atau WebP"}
                </span>
              </span>
              {proofFile && (
                <button
                  type="button"
                  aria-label="Hapus gambar bukti terpilih"
                  onClick={(e) => {
                    e.stopPropagation();
                    selectProofFile(null);
                  }}
                  className="shrink-0 rounded border border-[#524E4C] bg-[#222222] p-2 text-[#9E9A97] hover:border-[#E32935] hover:text-[#FF6B73]"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
            <input
              ref={proofInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              aria-label="Pilih gambar bukti setoran"
              onChange={(e) => selectProofFile(e.target.files?.[0] ?? null)}
            />
            {proofStage !== "idle" && (
              <p
                role="status"
                aria-live="polite"
                className={`mt-2 flex items-center gap-2 font-mono text-xs ${
                  proofStage === "saved"
                    ? "text-[#22C55E]"
                    : proofStage === "failed"
                      ? "text-[#FF6B73]"
                      : "text-[#F59E0B]"
                }`}
              >
                {proofBusy && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                )}
                {proofStage === "saved" && (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {PROOF_STAGE_LABEL[proofStage]}
              </p>
            )}
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={members.length === 0 || submitting}
            className="inline-flex items-center gap-2 rounded bg-[#A71924] px-5 py-2.5 min-h-[44px] font-display text-xs tracking-widest uppercase hover:bg-[#E32935] disabled:opacity-50"
          >
            {submitting && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            Kirim ke Review
          </button>
        </div>
      </form>

      {/* Contribution List */}
      {loading ? (
        <div className="h-48 rounded-lg bg-[#191919] animate-pulse metal-border" />
      ) : rows.length === 0 ? (
        <EmptyState
          title="Belum Ada Setoran"
          description="Belum ada baris setoran pada periode ini. Catat setoran member lewat formulir di atas."
        />
      ) : (
        <div id="antrean-review" className="scroll-mt-24 space-y-3">
          {rows.map((r) => (
            <SwipeReviewCard
              key={r.id}
              enabled={r.status === "REVIEW" && busyRowId !== r.id}
              onApprove={() => void handleVerify(r, "APPROVE")}
              onReject={() => void handleVerify(r, "REJECT")}
            >
            <div className="rounded-lg bg-[#191919] metal-border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="font-display text-lg tracking-wide">
                    {r.member.rpNickname}
                  </span>
                  <StatusBadge status={r.status} />
                </div>
                <p className="font-mono text-xs text-[#9E9A97] mt-1">
                  {r.method ? r.method.replace("_", " ") : "Belum ada metode"} •{" "}
                  {r.quantity > 0 ? r.quantity.toLocaleString("id-ID") : "0"}
                  {r.creditApplied
                    ? ` (termasuk kredit ${r.creditApplied.toLocaleString("id-ID")})`
                    : ""}
                  {r.creditEarned
                    ? ` • kredit minggu depan +${r.creditEarned.toLocaleString("id-ID")}`
                    : ""}
                </p>
                {(r.member.credits ?? []).some((c) => c.balance !== 0) && (
                  <p className="font-mono text-xs text-[#E4B94D] mt-1">
                    Saldo kredit:{" "}
                    {(r.member.credits ?? [])
                      .filter((c) => c.balance !== 0)
                      .map(
                        (c) =>
                          `${c.method.replace("_", " ")} ${c.balance.toLocaleString("id-ID")}`
                      )
                      .join(" • ")}
                  </p>
                )}
                {r.notes && (
                  <p className="text-xs text-[#F59E0B] mt-1">{r.notes}</p>
                )}
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                  {r.hasProof && (
                    <button
                      type="button"
                      onClick={(e) => openLightbox(r, e.currentTarget)}
                      className="inline-flex items-center gap-1 font-mono text-xs text-[#22C55E] hover:underline"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      Lihat Bukti
                    </button>
                  )}
                  {r.hasProof && (r.status === "PENDING" || r.status === "REVIEW") && (
                    <button
                      type="button"
                      disabled={busyRowId === r.id}
                      onClick={() => handleDeleteProof(r)}
                      className="inline-flex items-center gap-1 font-mono text-xs text-[#FF6B73] hover:underline disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Hapus Bukti
                    </button>
                  )}
                  {r.status === "REVIEW" && r.proofUrl && (
                    <a
                      href={r.proofUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-xs text-[#E32935] hover:underline"
                    >
                      Bukti (link)
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>

              {r.status === "REVIEW" && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busyRowId === r.id}
                    onClick={() => handleVerify(r, "APPROVE")}
                    className="inline-flex items-center gap-1.5 rounded bg-[#22C55E]/20 border border-[#22C55E]/50 px-3.5 py-2 min-h-[44px] font-mono text-xs text-[#22C55E] hover:bg-[#22C55E] hover:text-black disabled:opacity-50"
                  >
                    <Check className="h-4 w-4" />
                    Verifikasi &amp; Beri XP
                  </button>
                  <button
                    type="button"
                    disabled={busyRowId === r.id}
                    onClick={() => handleVerify(r, "REJECT")}
                    className="inline-flex items-center gap-1.5 rounded bg-[#FF6B73]/20 border border-[#FF6B73]/50 px-3.5 py-2 min-h-[44px] font-mono text-xs text-[#FF6B73] hover:bg-[#A71924] hover:text-[#F2EFE9] disabled:opacity-50"
                  >
                    <X className="h-4 w-4" />
                    Tolak
                  </button>
                  <p className="w-full font-mono text-[10px] uppercase tracking-[0.14em] text-[#9E9A97] sm:hidden">
                    Geser kanan untuk setujui • kiri untuk tolak
                  </p>
                </div>
              )}
            </div>
            </SwipeReviewCard>
          ))}
        </div>
      )}

      <CelebrationOverlay
        celebration={celebration}
        onDismiss={() => setCelebration(null)}
      />

      {/* Proof lightbox */}
      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Bukti setoran ${lightbox.member.rpNickname}`}
          className="fixed inset-0 z-[75] flex items-center justify-center bg-black/90 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeLightbox();
          }}
        >
          <div className="flex max-h-full w-full max-w-3xl flex-col rounded-lg border border-[#A71924]/70 bg-[#141414] p-4 shadow-[0_24px_64px_rgba(0,0,0,0.7)]">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="min-w-0 truncate font-display text-lg tracking-[0.08em] uppercase">
                Bukti — {lightbox.member.rpNickname}
              </h2>
              <div className="flex shrink-0 items-center gap-2">
                <a
                  href={`/api/contributions/${lightbox.id}/proof`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded border border-[#524E4C] bg-[#191919] px-3 py-2 min-h-[40px] font-mono text-xs text-[#9E9A97] hover:text-[#F2EFE9]"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Tab baru
                </a>
                <button
                  ref={lightboxCloseRef}
                  type="button"
                  onClick={closeLightbox}
                  aria-label="Tutup bukti"
                  className="inline-flex items-center justify-center rounded border border-[#524E4C] bg-[#191919] p-2 min-h-[40px] min-w-[40px] text-[#F2EFE9] hover:border-[#E32935]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            {lightboxError ? (
              <p role="alert" className="py-10 text-center text-sm text-[#FF6B73]">
                Bukti gagal dimuat. Mungkin sudah kedaluwarsa atau terhapus.
              </p>
            ) : (
              // Authenticated endpoint: plain <img> sends the session cookie.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`/api/contributions/${lightbox.id}/proof`}
                alt={`Bukti setoran ${lightbox.member.rpNickname}`}
                onError={() => setLightboxError(true)}
                className="mx-auto max-h-[75vh] w-auto max-w-full rounded border border-[#2E2C2B] object-contain"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
