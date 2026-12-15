"use client";

import React, { startTransition, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Clapperboard,
  Edit3,
  Images,
  MapPin,
  PlusCircle,
  Trash2,
  Upload,
  X,
} from "lucide-react";

/**
 * OWNER-only portfolio content manager: ACT videos (YouTube), BLOODLINE
 * family photos, and the territory map. Hidden for Bendahara (same
 * /api/auth/me gate as PortfolioAudioSettings); the API routes also
 * enforce OWNER server-side.
 */

const MAX_PHOTO_BYTES = 1_500_000;
const MAX_MAP_BYTES = 3_000_000;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

interface PortfolioAct {
  id: string;
  title: string;
  youtubeId: string;
  synopsisId: string;
  synopsisEn: string;
  sortOrder: number;
  isPublished: boolean;
}

interface PortfolioPhoto {
  id: string;
  captionId: string;
  captionEn: string;
  sortOrder: number;
  sizeBytes: number;
}

const inputCls =
  "min-h-[44px] w-full rounded border border-[#524E4C] bg-[#191919] px-3 py-2.5 text-sm text-[#F2EFE9] placeholder:text-[#6E6A67]";
const labelCls =
  "mb-1 block font-mono text-[11px] uppercase tracking-[0.15em] text-[#9E9A97]";
const primaryBtnCls =
  "flex min-h-[44px] items-center justify-center gap-2 rounded bg-[#A71924] px-4 font-display text-xs uppercase tracking-widest text-[#F2F0EC] hover:bg-[#E32935] disabled:opacity-60";
const ghostBtnCls =
  "flex min-h-[40px] items-center justify-center gap-1.5 rounded border border-white/15 bg-[#191919] px-3 font-display text-[11px] uppercase tracking-widest text-[#A8A5A0] hover:text-[#F2F0EC] disabled:opacity-60";
const fileInputCls =
  "min-h-[48px] w-full rounded border border-[#524E4C] bg-[#191919] px-3 py-2.5 text-sm text-[#A8A5A0] file:mr-3 file:rounded file:border-0 file:bg-[#A71924] file:px-3 file:py-1.5 file:font-display file:text-xs file:uppercase file:text-[#F2F0EC]";

/**
 * Compress in the browser before upload so uncompressed phone photos never
 * reach PostgreSQL: max 1600px, JPEG q0.82, retry smaller if still over the
 * 1.5 MB cap. The server enforces the same cap + magic-byte check.
 */
async function compressPhoto(file: File): Promise<Blob> {
  if (!IMAGE_TYPES.includes(file.type)) {
    throw new Error("Foto harus gambar JPEG, PNG, atau WebP.");
  }
  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(file);
    const attempts: Array<[number, number]> = [
      [1600, 0.82],
      [1600, 0.65],
      [1200, 0.65],
      [1000, 0.5],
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
      if (blob && blob.size <= MAX_PHOTO_BYTES) return blob;
    }
    throw new Error("Foto masih di atas 1,5 MB setelah dikompres. Kecilkan dulu fotonya.");
  } catch (err) {
    if (err instanceof Error && err.message.includes("1,5 MB")) throw err;
    // Compression unsupported/failed: original only if already small enough.
    if (file.size <= MAX_PHOTO_BYTES) return file;
    throw new Error(
      "Foto di atas 1,5 MB dan gagal dikompres di browser ini. Kecilkan dulu fotonya."
    );
  } finally {
    bitmap?.close();
  }
}

function parseSortOrder(value: string, fallback = 0): number {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(0, Math.min(9999, parsed));
}

async function readError(res: Response, fallback: string): Promise<string> {
  const data = await res.json().catch(() => ({}));
  return typeof data?.error === "string" && data.error ? data.error : fallback;
}

function PhotoRow({
  photo,
  busy,
  onSave,
  onDelete,
}: {
  photo: PortfolioPhoto;
  busy: boolean;
  onSave: (
    id: string,
    fields: { captionId: string; captionEn: string; sortOrder: number }
  ) => void;
  onDelete: (photo: PortfolioPhoto) => void;
}) {
  const [captionId, setCaptionId] = useState(photo.captionId);
  const [captionEn, setCaptionEn] = useState(photo.captionEn);
  const [sortOrder, setSortOrder] = useState(String(photo.sortOrder));
  const dirty =
    captionId.trim() !== photo.captionId ||
    captionEn.trim() !== photo.captionEn ||
    parseSortOrder(sortOrder, photo.sortOrder) !== photo.sortOrder;

  return (
    <div className="flex flex-col gap-3 rounded bg-[#191919] p-3 metal-border sm:flex-row">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/api/portfolio/photos/${photo.id}`}
        alt={photo.captionId || "Foto BLOODLINE"}
        loading="lazy"
        className="h-28 w-full shrink-0 rounded object-cover sm:w-36"
      />
      <div className="grid flex-1 gap-2 sm:grid-cols-2">
        <div>
          <label className={labelCls} htmlFor={`photo-caption-id-${photo.id}`}>
            Caption (Indonesia)
          </label>
          <input
            id={`photo-caption-id-${photo.id}`}
            type="text"
            value={captionId}
            maxLength={300}
            onChange={(e) => setCaptionId(e.target.value)}
            placeholder="Caption foto"
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls} htmlFor={`photo-caption-en-${photo.id}`}>
            Caption (English)
          </label>
          <input
            id={`photo-caption-en-${photo.id}`}
            type="text"
            value={captionEn}
            maxLength={300}
            onChange={(e) => setCaptionEn(e.target.value)}
            placeholder="Photo caption"
            className={inputCls}
          />
        </div>
        <div className="flex items-end gap-2 sm:col-span-2">
          <div className="w-28">
            <label className={labelCls} htmlFor={`photo-sort-${photo.id}`}>
              Urutan
            </label>
            <input
              id={`photo-sort-${photo.id}`}
              type="number"
              min={0}
              max={9999}
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className={inputCls}
            />
          </div>
          <button
            type="button"
            disabled={busy || !dirty}
            onClick={() =>
              onSave(photo.id, {
                captionId: captionId.trim(),
                captionEn: captionEn.trim(),
                sortOrder: parseSortOrder(sortOrder, photo.sortOrder),
              })
            }
            className={primaryBtnCls}
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Simpan
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onDelete(photo)}
            className={ghostBtnCls}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Hapus
          </button>
          <span className="ml-auto hidden font-mono text-[11px] text-[#6E6A67] sm:block">
            {(photo.sizeBytes / 1000).toFixed(0)} KB
          </span>
        </div>
      </div>
    </div>
  );
}

export function PortfolioContentSettings() {
  const [isOwner, setIsOwner] = useState(false);
  const [acts, setActs] = useState<PortfolioAct[]>([]);
  const [photos, setPhotos] = useState<PortfolioPhoto[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  // ACT form (create + edit share one form)
  const [editingActId, setEditingActId] = useState<string | null>(null);
  const [actTitle, setActTitle] = useState("");
  const [actYoutubeUrl, setActYoutubeUrl] = useState("");
  const [actSynopsisId, setActSynopsisId] = useState("");
  const [actSynopsisEn, setActSynopsisEn] = useState("");
  const [actSortOrder, setActSortOrder] = useState("");
  const [actPublished, setActPublished] = useState(true);

  // BLOODLINE upload form
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoCaptionId, setPhotoCaptionId] = useState("");
  const [photoCaptionEn, setPhotoCaptionEn] = useState("");
  const [photoSortOrder, setPhotoSortOrder] = useState("");
  const photoInputRef = useRef<HTMLInputElement>(null);

  // Territory map
  const [mapFile, setMapFile] = useState<File | null>(null);
  const [mapState, setMapState] = useState<"unknown" | "available" | "missing">(
    "unknown"
  );
  const [mapVersion, setMapVersion] = useState(0);
  const mapInputRef = useRef<HTMLInputElement>(null);

  async function loadActs() {
    const res = await fetch("/api/portfolio/acts?all=1", { cache: "no-store" }).catch(
      () => null
    );
    if (res?.ok) {
      const data = await res.json().catch(() => ({}));
      setActs(Array.isArray(data.acts) ? data.acts : []);
    }
  }

  async function loadPhotos() {
    const res = await fetch("/api/portfolio/photos", { cache: "no-store" }).catch(
      () => null
    );
    if (res?.ok) {
      const data = await res.json().catch(() => ({}));
      setPhotos(Array.isArray(data.photos) ? data.photos : []);
    }
  }

  useEffect(() => {
    startTransition(() => {
      void (async () => {
        const me = await fetch("/api/auth/me", { cache: "no-store" })
          .then((res) => (res.ok ? res.json() : null))
          .catch(() => null);
        if (me?.user?.role !== "OWNER") return;
        setIsOwner(true);
        await Promise.all([loadActs(), loadPhotos()]);
      })();
    });
  }, []);

  if (!isOwner) return null;

  function resetActForm() {
    setEditingActId(null);
    setActTitle("");
    setActYoutubeUrl("");
    setActSynopsisId("");
    setActSynopsisEn("");
    setActSortOrder("");
    setActPublished(true);
  }

  function startEditAct(act: PortfolioAct) {
    setEditingActId(act.id);
    setActTitle(act.title);
    setActYoutubeUrl(`https://www.youtube.com/watch?v=${act.youtubeId}`);
    setActSynopsisId(act.synopsisId);
    setActSynopsisEn(act.synopsisEn);
    setActSortOrder(String(act.sortOrder));
    setActPublished(act.isPublished);
    setError("");
    setMessage("");
  }

  async function submitAct(event: React.FormEvent) {
    event.preventDefault();
    setBusy("act-save");
    setError("");
    setMessage("");
    try {
      const body = {
        title: actTitle.trim(),
        youtubeUrl: actYoutubeUrl.trim(),
        synopsisId: actSynopsisId.trim(),
        synopsisEn: actSynopsisEn.trim(),
        sortOrder: parseSortOrder(actSortOrder, acts.length),
        isPublished: actPublished,
      };
      const res = await fetch(
        editingActId ? `/api/portfolio/acts/${editingActId}` : "/api/portfolio/acts",
        {
          method: editingActId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );
      if (!res.ok) {
        setError(await readError(res, "Gagal menyimpan ACT."));
        return;
      }
      setMessage(editingActId ? "ACT diperbarui." : "ACT ditambahkan.");
      resetActForm();
      await loadActs();
    } catch {
      setError("Gagal menghubungi server. Coba lagi.");
    } finally {
      setBusy(null);
    }
  }

  async function toggleActPublished(act: PortfolioAct) {
    setBusy(`act-${act.id}`);
    setError("");
    setMessage("");
    try {
      const res = await fetch(`/api/portfolio/acts/${act.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: !act.isPublished }),
      });
      if (!res.ok) {
        setError(await readError(res, "Gagal mengubah status publish ACT."));
        return;
      }
      setMessage(
        act.isPublished ? `ACT "${act.title}" disembunyikan.` : `ACT "${act.title}" dipublish.`
      );
      await loadActs();
    } catch {
      setError("Gagal menghubungi server. Coba lagi.");
    } finally {
      setBusy(null);
    }
  }

  async function deleteAct(act: PortfolioAct) {
    if (!window.confirm(`Hapus ACT "${act.title}"? Video hilang dari Portofolio.`)) {
      return;
    }
    setBusy(`act-${act.id}`);
    setError("");
    setMessage("");
    try {
      const res = await fetch(`/api/portfolio/acts/${act.id}`, { method: "DELETE" });
      if (!res.ok) {
        setError(await readError(res, "Gagal menghapus ACT."));
        return;
      }
      if (editingActId === act.id) resetActForm();
      setMessage(`ACT "${act.title}" dihapus.`);
      await loadActs();
    } catch {
      setError("Gagal menghubungi server. Coba lagi.");
    } finally {
      setBusy(null);
    }
  }

  async function uploadPhoto(event: React.FormEvent) {
    event.preventDefault();
    if (!photoFile) {
      setError("Pilih file foto dulu.");
      return;
    }
    setBusy("photo-upload");
    setError("");
    setMessage("");
    try {
      const compressed = await compressPhoto(photoFile);
      const form = new FormData();
      form.set(
        "file",
        compressed,
        photoFile.name.replace(/\.[^.]+$/, "") + ".jpg"
      );
      form.set("captionId", photoCaptionId.trim());
      form.set("captionEn", photoCaptionEn.trim());
      form.set("sortOrder", String(parseSortOrder(photoSortOrder, photos.length)));
      const res = await fetch("/api/portfolio/photos", { method: "POST", body: form });
      if (!res.ok) {
        setError(await readError(res, "Gagal upload foto BLOODLINE."));
        return;
      }
      setPhotoFile(null);
      if (photoInputRef.current) photoInputRef.current.value = "";
      setPhotoCaptionId("");
      setPhotoCaptionEn("");
      setPhotoSortOrder("");
      setMessage("Foto BLOODLINE tersimpan.");
      await loadPhotos();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menghubungi server. Coba lagi."
      );
    } finally {
      setBusy(null);
    }
  }

  async function savePhoto(
    id: string,
    fields: { captionId: string; captionEn: string; sortOrder: number }
  ) {
    setBusy(`photo-${id}`);
    setError("");
    setMessage("");
    try {
      const res = await fetch(`/api/portfolio/photos/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fields),
      });
      if (!res.ok) {
        setError(await readError(res, "Gagal menyimpan caption foto."));
        return;
      }
      setMessage("Caption foto diperbarui.");
      await loadPhotos();
    } catch {
      setError("Gagal menghubungi server. Coba lagi.");
    } finally {
      setBusy(null);
    }
  }

  async function deletePhoto(photo: PortfolioPhoto) {
    if (
      !window.confirm(
        `Hapus foto "${photo.captionId || "BLOODLINE"}"? Foto hilang dari Portofolio.`
      )
    ) {
      return;
    }
    setBusy(`photo-${photo.id}`);
    setError("");
    setMessage("");
    try {
      const res = await fetch(`/api/portfolio/photos/${photo.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setError(await readError(res, "Gagal menghapus foto."));
        return;
      }
      setMessage("Foto BLOODLINE dihapus.");
      await loadPhotos();
    } catch {
      setError("Gagal menghubungi server. Coba lagi.");
    } finally {
      setBusy(null);
    }
  }

  async function uploadMap(event: React.FormEvent) {
    event.preventDefault();
    if (!mapFile) {
      setError("Pilih file peta dulu.");
      return;
    }
    if (!IMAGE_TYPES.includes(mapFile.type)) {
      setError("Peta harus gambar JPEG, PNG, atau WebP.");
      return;
    }
    if (mapFile.size > MAX_MAP_BYTES) {
      setError("Peta maksimal 3 MB. Kompres dulu gambarnya.");
      return;
    }
    setBusy("map");
    setError("");
    setMessage("");
    try {
      const form = new FormData();
      form.set("file", mapFile);
      const res = await fetch("/api/portfolio/map", { method: "POST", body: form });
      if (!res.ok) {
        setError(await readError(res, "Gagal upload peta teritori."));
        return;
      }
      setMapFile(null);
      if (mapInputRef.current) mapInputRef.current.value = "";
      setMapState("unknown");
      setMapVersion(Date.now());
      setMessage("Peta teritori tersimpan.");
    } catch {
      setError("Gagal menghubungi server. Coba lagi.");
    } finally {
      setBusy(null);
    }
  }

  async function deleteMap() {
    if (!window.confirm("Hapus peta teritori? Peta hilang dari Portofolio.")) {
      return;
    }
    setBusy("map");
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/portfolio/map", { method: "DELETE" });
      if (!res.ok) {
        setError(await readError(res, "Gagal menghapus peta teritori."));
        return;
      }
      setMapState("missing");
      setMessage("Peta teritori dihapus.");
    } catch {
      setError("Gagal menghubungi server. Coba lagi.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="space-y-8 rounded-lg bg-[#141414] p-5 red-accent-border">
      <div>
        <h2 className="flex items-center gap-2 font-display text-xl uppercase tracking-wider">
          <Clapperboard className="h-5 w-5 text-[#E32935]" aria-hidden="true" />
          Konten Portofolio
        </h2>
        <p className="mt-1 text-sm text-[#A8A5A0]">
          ACT video, foto BLOODLINE, dan peta teritori yang tampil di halaman
          Portofolio publik. Hanya Owner yang bisa mengubah.
        </p>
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

      {/* ACT CRUD */}
      <div className="space-y-4">
        <h3 className="flex items-center gap-2 font-display text-base uppercase tracking-wider">
          <Clapperboard className="h-4 w-4 text-[#E32935]" aria-hidden="true" />
          ACT — Video YouTube
        </h3>

        <form
          onSubmit={submitAct}
          className="grid gap-3 rounded bg-[#191919] p-4 metal-border sm:grid-cols-2"
        >
          <div>
            <label className={labelCls} htmlFor="act-title">
              Judul ACT
            </label>
            <input
              id="act-title"
              type="text"
              required
              maxLength={160}
              value={actTitle}
              onChange={(e) => setActTitle(e.target.value)}
              placeholder="ACT I — …"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls} htmlFor="act-youtube">
              Link YouTube
            </label>
            <input
              id="act-youtube"
              type="url"
              required
              maxLength={500}
              value={actYoutubeUrl}
              onChange={(e) => setActYoutubeUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=…"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls} htmlFor="act-synopsis-id">
              Sinopsis (Indonesia)
            </label>
            <textarea
              id="act-synopsis-id"
              required
              maxLength={2000}
              rows={3}
              value={actSynopsisId}
              onChange={(e) => setActSynopsisId(e.target.value)}
              placeholder="Sinopsis ACT dalam Bahasa Indonesia"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls} htmlFor="act-synopsis-en">
              Synopsis (English, opsional)
            </label>
            <textarea
              id="act-synopsis-en"
              maxLength={2000}
              rows={3}
              value={actSynopsisEn}
              onChange={(e) => setActSynopsisEn(e.target.value)}
              placeholder="ACT synopsis in English"
              className={inputCls}
            />
          </div>
          <div className="flex flex-wrap items-end gap-3 sm:col-span-2">
            <div className="w-28">
              <label className={labelCls} htmlFor="act-sort">
                Urutan tampil
              </label>
              <input
                id="act-sort"
                type="number"
                min={0}
                max={9999}
                value={actSortOrder}
                onChange={(e) => setActSortOrder(e.target.value)}
                placeholder={String(acts.length)}
                className={inputCls}
              />
            </div>
            <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm text-[#A8A5A0]">
              <input
                type="checkbox"
                checked={actPublished}
                onChange={(e) => setActPublished(e.target.checked)}
                className="h-4 w-4 accent-[#E32935]"
              />
              Publish ke Portofolio
            </label>
            <div className="ml-auto flex gap-2">
              {editingActId && (
                <button
                  type="button"
                  onClick={resetActForm}
                  disabled={busy !== null}
                  className={ghostBtnCls}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  Batal Edit
                </button>
              )}
              <button
                type="submit"
                disabled={busy !== null}
                className={primaryBtnCls}
              >
                {editingActId ? (
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <PlusCircle className="h-4 w-4" aria-hidden="true" />
                )}
                {editingActId ? "Simpan ACT" : "Tambah ACT"}
              </button>
            </div>
          </div>
        </form>

        {acts.length === 0 ? (
          <p className="text-sm text-[#9E9A97]">
            Belum ada ACT. Tambahkan video pertama lewat form di atas.
          </p>
        ) : (
          <div className="space-y-2">
            {acts.map((act) => (
              <div
                key={act.id}
                className="flex flex-col gap-2 rounded bg-[#191919] p-4 metal-border sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#F2EFE9]">
                    <span className="font-mono text-[11px] text-[#6E6A67]">
                      #{act.sortOrder}
                    </span>
                    {act.title}
                    <span
                      className={`rounded px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest ${
                        act.isPublished
                          ? "bg-[#22C55E]/15 text-[#86EFAC]"
                          : "bg-[#F59E0B]/15 text-[#FCD34D]"
                      }`}
                    >
                      {act.isPublished ? "Published" : "Draft"}
                    </span>
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs text-[#9E9A97]">
                    {act.synopsisId}
                  </p>
                  <a
                    href={`https://www.youtube.com/watch?v=${act.youtubeId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-block font-mono text-[11px] text-[#FF6B73] hover:underline"
                  >
                    youtube.com/watch?v={act.youtubeId}
                  </a>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => toggleActPublished(act)}
                    className={ghostBtnCls}
                  >
                    {act.isPublished ? "Sembunyikan" : "Publish"}
                  </button>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => startEditAct(act)}
                    className={ghostBtnCls}
                  >
                    <Edit3 className="h-4 w-4" aria-hidden="true" />
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => deleteAct(act)}
                    className={ghostBtnCls}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* BLOODLINE photos */}
      <div className="space-y-4">
        <h3 className="flex items-center gap-2 font-display text-base uppercase tracking-wider">
          <Images className="h-4 w-4 text-[#E32935]" aria-hidden="true" />
          BLOODLINE — Foto Keluarga
        </h3>
        <p className="text-sm text-[#A8A5A0]">
          Foto dikompres otomatis di browser (maksimal 1600px, JPEG, di bawah
          1,5 MB) sebelum upload. Album maksimal 60 foto.
        </p>

        <form
          onSubmit={uploadPhoto}
          className="grid gap-3 rounded bg-[#191919] p-4 metal-border sm:grid-cols-2"
        >
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="photo-file">
              File foto (JPEG, PNG, atau WebP)
            </label>
            <input
              id="photo-file"
              ref={photoInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
              className={fileInputCls}
            />
          </div>
          <div>
            <label className={labelCls} htmlFor="photo-caption-id">
              Caption (Indonesia)
            </label>
            <input
              id="photo-caption-id"
              type="text"
              maxLength={300}
              value={photoCaptionId}
              onChange={(e) => setPhotoCaptionId(e.target.value)}
              placeholder="Caption foto"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls} htmlFor="photo-caption-en">
              Caption (English)
            </label>
            <input
              id="photo-caption-en"
              type="text"
              maxLength={300}
              value={photoCaptionEn}
              onChange={(e) => setPhotoCaptionEn(e.target.value)}
              placeholder="Photo caption"
              className={inputCls}
            />
          </div>
          <div className="flex flex-wrap items-end gap-3 sm:col-span-2">
            <div className="w-28">
              <label className={labelCls} htmlFor="photo-sort">
                Urutan tampil
              </label>
              <input
                id="photo-sort"
                type="number"
                min={0}
                max={9999}
                value={photoSortOrder}
                onChange={(e) => setPhotoSortOrder(e.target.value)}
                placeholder={String(photos.length)}
                className={inputCls}
              />
            </div>
            <button
              type="submit"
              disabled={busy !== null || !photoFile}
              className={`${primaryBtnCls} ml-auto`}
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              {busy === "photo-upload" ? "Mengompres & Upload…" : "Upload Foto"}
            </button>
          </div>
        </form>

        {photos.length === 0 ? (
          <p className="text-sm text-[#9E9A97]">
            Belum ada foto BLOODLINE. Upload foto pertama lewat form di atas.
          </p>
        ) : (
          <div className="space-y-2">
            {photos.map((photo) => (
              <PhotoRow
                key={photo.id}
                photo={photo}
                busy={busy !== null}
                onSave={savePhoto}
                onDelete={deletePhoto}
              />
            ))}
          </div>
        )}
      </div>

      {/* Territory map */}
      <div className="space-y-4">
        <h3 className="flex items-center gap-2 font-display text-base uppercase tracking-wider">
          <MapPin className="h-4 w-4 text-[#E32935]" aria-hidden="true" />
          Peta Teritori
        </h3>
        <p className="text-sm text-[#A8A5A0]">
          Satu gambar peta teritori (JPEG, PNG, atau WebP, maksimal 3 MB).
          Upload baru menggantikan peta lama.
        </p>

        {mapState === "missing" ? (
          <div className="rounded border border-[#F59E0B]/50 bg-[#F59E0B]/10 px-4 py-3 text-sm text-[#FCD34D]">
            Peta teritori belum diupload.
          </div>
        ) : (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            key={mapVersion}
            src={`/api/portfolio/map?v=${mapVersion}`}
            alt="Peta teritori 051 — preview"
            onLoad={() => setMapState("available")}
            onError={() => setMapState("missing")}
            className={`max-h-80 w-full rounded border border-white/10 object-contain ${
              mapState === "unknown" ? "hidden" : ""
            }`}
          />
        )}

        <form onSubmit={uploadMap} className="flex flex-col gap-3 sm:flex-row">
          <input
            ref={mapInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-label="File peta teritori"
            onChange={(e) => setMapFile(e.target.files?.[0] ?? null)}
            className={fileInputCls}
          />
          <button
            type="submit"
            disabled={busy !== null || !mapFile}
            className={`${primaryBtnCls} shrink-0`}
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            {mapState === "available" ? "Ganti Peta" : "Upload Peta"}
          </button>
          {mapState === "available" && (
            <button
              type="button"
              disabled={busy !== null}
              onClick={deleteMap}
              className={`${ghostBtnCls} shrink-0`}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Hapus Peta
            </button>
          )}
        </form>
      </div>
    </section>
  );
}
