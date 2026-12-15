"use client";

import React, { startTransition, useEffect, useRef, useState } from "react";
import { KeyRound, ScanLine, Trash2, Upload } from "lucide-react";
import { TextReveal } from "@/components/SceneMotion";
import { EmptyState } from "@/components/EmptyState";
import { useConfirm, useToast } from "@/components/Toast";

interface DiffRow {
  name: string;
  category: string;
  current: number | null;
  scanned: number;
  diff: number | null;
  isNew: boolean;
}

interface ScanRow {
  id: string;
  source: string;
  scannerName: string;
  status: "PENDING" | "APPLIED" | "REJECTED";
  summary: {
    itemKinds: number;
    weaponKinds: number;
    logCount: number;
    cleanMoney: number | null;
    dirtyMoney: number | null;
  };
  diff: DiffRow[];
  appliedAt: string | null;
  createdAt: string;
  appliedBy: { displayName: string } | null;
  autoApplied: boolean;
  autoApplyBlockedReasons: string[] | null;
  apiKey: { label: string } | null;
  _count: { logEntries: number };
  missingFromScan: Array<{ name: string; current: number }>;
}

interface VaultLogRow {
  id: string;
  occurredAt: string;
  memberName: string;
  action: string;
  category: string | null;
  detail: string;
  matchedMember: { id: string; rpNickname: string; status: string } | null;
}

interface KeyRow {
  id: string;
  label: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  autoApply: boolean;
  createdAt: string;
  createdBy: { displayName: string };
}

const STATUS_LABEL: Record<ScanRow["status"], string> = {
  PENDING: "MENUNGGU REVIEW",
  APPLIED: "DITERAPKAN",
  REJECTED: "DITOLAK",
};

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function fmtMoney(value: number | null): string {
  return value == null ? "—" : `$${value.toLocaleString("en-US")}`;
}

export default function DashboardScanPage() {
  const toast = useToast();
  const confirm = useConfirm();
  const fileRef = useRef<HTMLInputElement>(null);
  const [scans, setScans] = useState<ScanRow[]>([]);
  const [keys, setKeys] = useState<KeyRow[]>([]);
  const [globalAutoApply, setGlobalAutoApply] = useState(true);
  const [cashBalance, setCashBalance] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [keyLabel, setKeyLabel] = useState("");
  const [newKey, setNewKey] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [mappings, setMappings] = useState<Record<string, Record<string, string>>>({});
  const [zeroMissing, setZeroMissing] = useState<Record<string, boolean>>({});
  const [logs, setLogs] = useState<VaultLogRow[]>([]);
  const [simpanInsight, setSimpanInsight] = useState<
    Array<{ memberName: string; simpanCount: number; matched: boolean }>
  >([]);
  const [logMembers, setLogMembers] = useState<string[]>([]);
  const [logCategories, setLogCategories] = useState<string[]>([]);
  const [logFilter, setLogFilter] = useState({ member: "", action: "", category: "" });

  async function loadLogs(filter: { member: string; action: string; category: string }) {
      try {
        const params = new URLSearchParams();
        if (filter.member) params.set("member", filter.member);
        if (filter.action) params.set("action", filter.action);
        if (filter.category) params.set("category", filter.category);
        const res = await fetch(`/api/scan/logs?${params.toString()}`);
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return;
        startTransition(() => {
          setLogs(data.logs ?? []);
          setSimpanInsight(data.simpanInsight ?? []);
          setLogMembers(data.members ?? []);
          setLogCategories(data.categories ?? []);
        });
      } catch {
        // timeline is best-effort
      }
  }

  async function load() {
    try {
      const [scanRes, keyRes] = await Promise.all([
        fetch("/api/scan"),
        fetch("/api/scan/keys"),
      ]);
      void loadLogs(logFilter);
      const scanData = await scanRes.json().catch(() => ({}));
      const keyData = await keyRes.json().catch(() => ({}));
      if (!scanRes.ok) throw new Error(scanData.error ?? "Gagal memuat scan.");
      startTransition(() => {
        setScans(scanData.scans ?? []);
        setCashBalance(scanData.cashBalance ?? null);
        setKeys(keyData.keys ?? []);
        setGlobalAutoApply(keyData.globalAutoApply !== false);
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal memuat data scan.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function act(scan: ScanRow, action: "apply" | "reject") {
    if (action === "apply") {
      const ok = await confirm({
        title: "Terapkan scan ini?",
        description: `Stok ${scan.diff.length} item akan diset ke hasil scan ${scan.scannerName}, kas disesuaikan, dan log brangkas diimpor. Item yang tidak ter-scan tidak berubah.`,
        confirmLabel: "Terapkan",
      });
      if (!ok) return;
    }
    setBusyId(scan.id);
    try {
      const res = await fetch(`/api/scan/${scan.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          nameMappings: mappings[scan.id] ?? {},
          zeroMissing: Boolean(zeroMissing[scan.id]),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Gagal memproses scan.");
      toast.success(
        action === "apply"
          ? `Scan diterapkan: ${data.result?.itemsUpdated ?? 0} item berubah, ${data.result?.itemsCreated ?? 0} baru, ${data.result?.logsImported ?? 0} log masuk.`
          : "Scan ditolak."
      );
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal memproses scan.");
    } finally {
      setBusyId(null);
    }
  }

  async function createKey() {
    if (keyLabel.trim().length < 2) {
      toast.error("Isi label kunci dulu, mis. PC Bendahara.");
      return;
    }
    try {
      const res = await fetch("/api/scan/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: keyLabel.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Gagal membuat kunci.");
      setNewKey(data.apiKey);
      setKeyLabel("");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal membuat kunci.");
    }
  }

  async function revokeKey(key: KeyRow) {
    const ok = await confirm({
      title: "Cabut kunci ini?",
      description: `Kunci "${key.label}" tidak bisa dipakai kirim scan lagi.`,
      confirmLabel: "Cabut",
      destructive: true,
    });
    if (!ok) return;
    const res = await fetch("/api/scan/keys", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: key.id }),
    });
    if (res.ok) {
      toast.success("Kunci dicabut.");
      await load();
    } else {
      toast.error("Gagal mencabut kunci.");
    }
  }

  async function toggleKeyAutoApply(key: KeyRow) {
    const next = !key.autoApply;
    if (next) {
      const ok = await confirm({
        title: "Aktifkan auto-apply kunci ini?",
        description: `Scan lengkap dari kunci "${key.label}" akan otomatis diterapkan bila semua pengaman lulus (tanpa item baru/hilang, tanpa penurunan >50%, kas tidak berubah ekstrem). Scan yang gagal pengaman tetap masuk review manual.`,
        confirmLabel: "Aktifkan",
      });
      if (!ok) return;
    }
    const res = await fetch("/api/scan/keys", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: key.id, autoApply: next }),
    });
    if (res.ok) {
      toast.success(next ? "Auto-apply kunci aktif." : "Auto-apply kunci dimatikan.");
      await load();
    } else toast.error("Gagal mengubah auto-apply.");
  }

  async function toggleGlobalAutoApply() {
    const next = !globalAutoApply;
    const res = await fetch("/api/scan/keys", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ globalAutoApply: next }),
    });
    if (res.ok) {
      toast.success(next ? "Auto-apply global aktif." : "Auto-apply global dimatikan (kill switch).");
      await load();
    } else toast.error("Gagal mengubah saklar global.");
  }

  async function importFile(file: File) {
    try {
      const payload = JSON.parse(await file.text());
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Import gagal.");
      toast.success(data.duplicate ? "Scan sama sudah ada." : "Scan terimport, menunggu review.");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "File JSON tidak valid.");
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 p-4 sm:p-6">
      <header>
        <p className="font-mono text-[11px] tracking-[0.3em] text-[#FF6B73]">
          MOONLOADER · AVERON ROLEPLAY
        </p>
        <TextReveal
          as="h1"
          className="font-display text-4xl font-bold uppercase tracking-wide text-[#F5F0EE] sm:text-5xl"
        >
          SCAN BRANGKAS
        </TextReveal>
        <p className="mt-2 max-w-2xl text-sm text-[#B8B3AE]">
          Scan lengkap dari kunci yang auto-apply-nya aktif akan otomatis
          diterapkan bila semua pengaman lulus. Selain itu scan masuk antrean
          review dan stok hanya berubah setelah kamu menerapkan di sini.
          {cashBalance != null && (
            <>
              {" "}Kas website saat ini:{" "}
              <span className="font-mono font-bold text-[#F5F0EE]">{fmtMoney(cashBalance)}</span>
            </>
          )}
        </p>
      </header>

      <section className="rounded-lg border border-[#A71924]/60 bg-[#141414] p-4 sm:p-5 text-sm text-[#B8B3AE]">
        <h2 className="font-display text-xl font-bold uppercase tracking-wide text-[#F5F0EE]">Alur Scan MoonLoader</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>Di game buka <b className="text-[#F5F0EE]">Lemari Badside</b> semua halaman, lalu <b className="text-[#F5F0EE]">Weapon Brankas</b>, <b className="text-[#F5F0EE]">Saldo Finansial</b>, dan <b className="text-[#F5F0EE]">Logs Brankas</b>.</li>
          <li>Dengan <span className="font-mono">auto_send=1</span> di config, scan terkirim otomatis beberapa detik setelah semua bagian terbaca (jeda memberi waktu membuka Logs). Manual tetap bisa: <span className="font-mono text-[#FF6B73]">/scan051kirim</span>.</li>
          <li>Bila auto-apply kunci aktif dan pengaman lulus, scan langsung <b className="text-[#F5F0EE]">DITERAPKAN (AUTO)</b>. Bila tertahan, alasannya tertulis dan scan menunggu review manual.</li>
          <li>Cek selisih per item, edit mapping nama bila perlu, lalu <b className="text-[#F5F0EE]">Terapkan</b>. Item yang hilang dari scan tidak dinolkan kecuali kamu centang konfirmasinya.</li>
        </ol>
      </section>

      <section className="rounded-lg border border-[#2E2C2B] bg-[#141414] p-4 sm:p-5">
        <h2 className="flex items-center gap-2 font-display text-xl font-bold uppercase tracking-wide text-[#F5F0EE]">
          <KeyRound className="h-5 w-5 text-[#E32935]" /> Kunci API Scanner
        </h2>
        <p className="mt-1 text-sm text-[#B8B3AE]">
          Buat kunci, tempel ke <span className="font-mono">moonloader/config/brangkas051.ini</span>{" "}
          di PC bendahara. Kunci hanya ditampilkan sekali.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-md border border-[#2E2C2B] bg-[#0D0D0D] p-3">
          <span className="text-sm font-bold text-[#F5F0EE]">
            Auto-apply global: {globalAutoApply ? "AKTIF" : "MATI (kill switch)"}
          </span>
          <button
            onClick={() => void toggleGlobalAutoApply()}
            className="rounded-md border border-[#524E4C] px-3 py-1.5 font-display text-xs font-bold uppercase tracking-wider text-[#F5F0EE] hover:border-[#E32935]"
          >
            {globalAutoApply ? "Matikan semua" : "Aktifkan"}
          </button>
          <span className="text-xs text-[#9E9A97]">
            Kunci lama default auto-apply MATI sampai kamu aktifkan per kunci di bawah.
          </span>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <input
            value={keyLabel}
            onChange={(e) => setKeyLabel(e.target.value)}
            placeholder="Label, mis. PC Bendahara"
            className="min-w-[220px] flex-1 rounded-md border border-[#524E4C] bg-[#0D0D0D] px-3 py-2 text-sm text-[#F5F0EE] outline-none focus:border-[#E32935]"
          />
          <button
            onClick={() => void createKey()}
            className="rounded-md bg-[#A71924] px-4 py-2 font-display text-sm font-bold uppercase tracking-wider text-white hover:bg-[#E32935]"
          >
            Buat Kunci
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-md border border-[#524E4C] px-4 py-2 font-display text-sm font-bold uppercase tracking-wider text-[#F5F0EE] hover:border-[#E32935]"
          >
            <Upload className="h-4 w-4" /> Import JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void importFile(file);
              e.target.value = "";
            }}
          />
        </div>
        {newKey && (
          <div className="mt-4 rounded-md border border-[#A71924] bg-[#1A0B0D] p-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#FF6B73]">
              Salin sekarang — tidak ditampilkan lagi
            </p>
            <code className="mt-1 block break-all font-mono text-sm text-[#F5F0EE]">{newKey}</code>
            <button
              onClick={() => setNewKey(null)}
              className="mt-2 text-xs font-bold uppercase tracking-wider text-[#B8B3AE] hover:text-white"
            >
              Sudah saya salin, sembunyikan
            </button>
          </div>
        )}
        {keys.length > 0 && (
          <ul className="mt-4 divide-y divide-[#2E2C2B]">
            {keys.map((key) => (
              <li key={key.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                <span className="font-bold text-[#F5F0EE]">{key.label}</span>
                <span className="text-[#9E9A97]">
                  oleh {key.createdBy.displayName} · {fmtDate(key.createdAt)}
                  {key.lastUsedAt ? ` · terakhir dipakai ${fmtDate(key.lastUsedAt)}` : " · belum dipakai"}
                </span>
                {!key.revokedAt && (
                  <button
                    onClick={() => void toggleKeyAutoApply(key)}
                    className={`ml-auto rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                      key.autoApply
                        ? "bg-[#22C55E] text-black"
                        : "bg-[#2E2C2B] text-[#9E9A97]"
                    }`}
                  >
                    AUTO-APPLY {key.autoApply ? "ON" : "OFF"}
                  </button>
                )}
                {key.revokedAt ? (
                  <span className="rounded bg-[#2E2C2B] px-2 py-0.5 font-mono text-[10px] font-bold text-[#9E9A97]">
                    DICABUT
                  </span>
                ) : (
                  <button
                    onClick={() => void revokeKey(key)}
                    className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[#FF6B73] hover:text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Cabut
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="flex items-center gap-2 font-display text-xl font-bold uppercase tracking-wide text-[#F5F0EE]">
          <ScanLine className="h-5 w-5 text-[#E32935]" /> Antrean Scan
        </h2>
        {loading ? (
          <p className="text-sm text-[#9E9A97]">Memuat…</p>
        ) : scans.length === 0 ? (
          <EmptyState
            title="Belum ada scan"
            description="Buka brangkas di game, jalankan /scan051kirim dari MoonLoader, atau import file JSON hasil scan."
          />
        ) : (
          scans.map((scan) => (
            <article
              key={scan.id}
              className="rounded-lg border border-[#2E2C2B] bg-[#141414] p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                    scan.status === "PENDING"
                      ? "bg-[#F59E0B] text-black"
                      : scan.status === "APPLIED"
                        ? "bg-[#22C55E] text-black"
                        : "bg-[#2E2C2B] text-[#9E9A97]"
                  }`}
                >
                  {STATUS_LABEL[scan.status]}
                </span>
                {scan.autoApplied && (
                  <span className="rounded bg-[#22C55E]/20 px-2 py-0.5 font-mono text-[10px] font-bold text-[#22C55E]">
                    AUTO-APPLY{scan.apiKey ? ` · ${scan.apiKey.label}` : ""}
                  </span>
                )}
                <span className="font-bold text-[#F5F0EE]">{scan.scannerName}</span>
                <span className="text-sm text-[#9E9A97]">
                  {scan.source} · {fmtDate(scan.createdAt)}
                  {scan.appliedBy ? ` · diproses ${scan.appliedBy.displayName}` : ""}
                </span>
                <span className="ml-auto font-mono text-xs text-[#B8B3AE]">
                  {scan.summary.itemKinds} item · {scan.summary.weaponKinds} senjata ·{" "}
                  {scan.summary.logCount} log · kas {fmtMoney(scan.summary.cleanMoney)} ·
                  dirty {fmtMoney(scan.summary.dirtyMoney)}
                </span>
              </div>

              {scan.status === "PENDING" &&
                scan.autoApplyBlockedReasons &&
                scan.autoApplyBlockedReasons.length > 0 && (
                  <div className="mt-3 rounded-md border border-[#F59E0B]/50 bg-[#F59E0B]/10 p-3 text-sm">
                    <p className="font-bold text-[#F59E0B]">Auto-apply tertahan — perlu review manual:</p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[#B8B3AE]">
                      {scan.autoApplyBlockedReasons.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                  </div>
                )}
              <button
                onClick={() => setOpenId(openId === scan.id ? null : scan.id)}
                className="mt-3 text-xs font-bold uppercase tracking-wider text-[#FF6B73] hover:text-white"
              >
                {openId === scan.id ? "Sembunyikan selisih stok" : "Lihat selisih stok"}
              </button>

              {openId === scan.id && (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#2E2C2B] font-mono text-[11px] uppercase tracking-wider text-[#9E9A97]">
                        <th className="py-2 pr-3">Item</th>
                        <th className="py-2 pr-3">Kategori</th>
                        <th className="py-2 pr-3 text-right">Website</th>
                        <th className="py-2 pr-3 text-right">Scan</th>
                        <th className="py-2 text-right">Selisih</th>
                      </tr>
                    </thead>
                    <tbody>
                      {scan.diff.map((row) => (
                        <tr key={row.name} className="border-b border-[#1E1C1B]">
                          <td className="py-1.5 pr-3 font-bold text-[#F5F0EE]">
                            {scan.status === "PENDING" ? (
                              <input
                                aria-label={`Mapping nama ${row.name}`}
                                value={mappings[scan.id]?.[row.name] ?? row.name}
                                onChange={(e) =>
                                  setMappings((prev) => ({
                                    ...prev,
                                    [scan.id]: { ...prev[scan.id], [row.name]: e.target.value },
                                  }))
                                }
                                className="w-40 rounded border border-[#524E4C] bg-[#0D0D0D] px-2 py-1 text-sm font-bold"
                              />
                            ) : (
                              row.name
                            )}
                            {row.isNew && (
                              <span className="ml-2 rounded bg-[#A71924] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                                BARU
                              </span>
                            )}
                          </td>
                          <td className="py-1.5 pr-3 font-mono text-xs text-[#9E9A97]">{row.category}</td>
                          <td className="py-1.5 pr-3 text-right font-mono text-[#B8B3AE]">
                            {row.current ?? "—"}
                          </td>
                          <td className="py-1.5 pr-3 text-right font-mono text-[#F5F0EE]">{row.scanned}</td>
                          <td
                            className={`py-1.5 text-right font-mono font-bold ${
                              row.diff == null || row.diff === 0
                                ? "text-[#9E9A97]"
                                : row.diff > 0
                                  ? "text-[#22C55E]"
                                  : "text-[#FF6B73]"
                            }`}
                          >
                            {row.diff == null ? "—" : row.diff > 0 ? `+${row.diff}` : row.diff}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {scan.summary.cleanMoney != null && cashBalance != null && (
                    <p className="mt-2 font-mono text-xs text-[#B8B3AE]">
                      Kas bersih: website {fmtMoney(cashBalance)} → scan{" "}
                      {fmtMoney(scan.summary.cleanMoney)} (selisih{" "}
                      {fmtMoney(scan.summary.cleanMoney - cashBalance)})
                    </p>
                  )}
                </div>
              )}

              {scan.status === "PENDING" && scan.missingFromScan.length > 0 && (
                <div className="mt-4 rounded-md border border-[#F59E0B]/50 bg-[#F59E0B]/10 p-3 text-sm">
                  <p className="font-bold text-[#F59E0B]">
                    {scan.missingFromScan.length} item website tidak ada di scan ini
                    (tidak otomatis dinolkan):
                  </p>
                  <p className="mt-1 font-mono text-xs text-[#B8B3AE]">
                    {scan.missingFromScan.map((m) => `${m.name} (${m.current})`).join(" · ")}
                  </p>
                  <label className="mt-2 flex items-center gap-2 text-sm text-[#F5F0EE]">
                    <input
                      type="checkbox"
                      checked={Boolean(zeroMissing[scan.id])}
                      onChange={(e) =>
                        setZeroMissing((prev) => ({ ...prev, [scan.id]: e.target.checked }))
                      }
                    />
                    Saya konfirmasi: nolkan item yang hilang dari scan saat diterapkan
                  </label>
                </div>
              )}

              {scan.status === "PENDING" && (
                <div className="mt-4 flex gap-2">
                  <button
                    disabled={busyId === scan.id}
                    onClick={() => void act(scan, "apply")}
                    className="rounded-md bg-[#A71924] px-4 py-2 font-display text-sm font-bold uppercase tracking-wider text-white hover:bg-[#E32935] disabled:opacity-50"
                  >
                    Terapkan
                  </button>
                  <button
                    disabled={busyId === scan.id}
                    onClick={() => void act(scan, "reject")}
                    className="rounded-md border border-[#524E4C] px-4 py-2 font-display text-sm font-bold uppercase tracking-wider text-[#F5F0EE] hover:border-[#E32935] disabled:opacity-50"
                  >
                    Tolak
                  </button>
                </div>
              )}
            </article>
          ))
        )}
      </section>
      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold uppercase tracking-wide text-[#F5F0EE]">
          Timeline Logs Brankas
        </h2>
        <div className="flex flex-wrap gap-2">
          <select
            value={logFilter.member}
            onChange={(e) => { const f = { ...logFilter, member: e.target.value }; setLogFilter(f); void loadLogs(f); }}
            className="min-h-[44px] rounded border border-[#524E4C] bg-[#0D0D0D] px-3 py-2 text-sm"
          >
            <option value="">Semua anggota</option>
            {logMembers.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          <select
            value={logFilter.action}
            onChange={(e) => { const f = { ...logFilter, action: e.target.value }; setLogFilter(f); void loadLogs(f); }}
            className="min-h-[44px] rounded border border-[#524E4C] bg-[#0D0D0D] px-3 py-2 text-sm"
          >
            <option value="">SIMPAN + AMBIL</option>
            <option value="SIMPAN">SIMPAN</option>
            <option value="AMBIL">AMBIL</option>
          </select>
          <select
            value={logFilter.category}
            onChange={(e) => { const f = { ...logFilter, category: e.target.value }; setLogFilter(f); void loadLogs(f); }}
            className="min-h-[44px] rounded border border-[#524E4C] bg-[#0D0D0D] px-3 py-2 text-sm"
          >
            <option value="">Semua kategori</option>
            {logCategories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        {simpanInsight.length > 0 && (
          <p className="text-sm text-[#B8B3AE]">
            Insight SIMPAN dari logs (bukan setoran resmi):{" "}
            {simpanInsight.map((s) => `${s.memberName} ${s.simpanCount}×${s.matched ? "" : " (belum cocok member website)"}`).join(" · ")}
          </p>
        )}
        {logs.length === 0 ? (
          <EmptyState
            title="Belum ada log brangkas"
            description="Scan halaman Logs Brankas di game lalu terapkan scan-nya; timeline aktivitas SIMPAN/AMBIL akan muncul di sini."
          />
        ) : (
          <ul className="divide-y divide-[#2E2C2B] rounded-lg border border-[#2E2C2B] bg-[#141414] px-4">
            {logs.map((log) => (
              <li key={log.id} className="flex flex-wrap items-center gap-2 py-2.5 text-sm">
                <span className="font-mono text-xs text-[#9E9A97]">{log.occurredAt}</span>
                <span className="font-bold text-[#F5F0EE]">{log.memberName}</span>
                {log.matchedMember ? (
                  <span className="rounded bg-[#22C55E]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#22C55E]">MEMBER WEBSITE</span>
                ) : (
                  <span className="rounded bg-[#2E2C2B] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#9E9A97]">BELUM COCOK</span>
                )}
                <span className={log.action === "SIMPAN" ? "font-mono font-bold text-[#22C55E]" : "font-mono font-bold text-[#FF6B73]"}>
                  {log.action === "SIMPAN" ? "+ SIMPAN" : "- AMBIL"}
                </span>
                <span className="text-[#B8B3AE]">
                  {log.category ? `[${log.category}] ` : ""}{log.detail}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
