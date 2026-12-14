"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Lock, Send } from "lucide-react";
import { StreetIdCard } from "./StreetIdCard";
import { OFFICIAL_DEFAULT_HOOD_RANKS } from "@/lib/rules";
import {
  RECRUITMENT_LIMITS,
  joinApplicationSchema,
} from "@/lib/recruitment";

const INPUT_CLASS =
  "w-full rounded border border-[#524E4C] bg-[#191919] px-3.5 py-2.5 min-h-[44px] text-sm text-[#F2EFE9] placeholder:text-[#6E6A66] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E32935]";
const LABEL_CLASS =
  "block font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9E9A97]";

interface FieldErrors {
  icName?: string;
  nickname?: string;
  contact?: string;
  motivation?: string;
  agreesToRules?: string;
}

export function JoinForm() {
  const [icName, setIcName] = useState("");
  const [nickname, setNickname] = useState("");
  const [contact, setContact] = useState("");
  const [motivation, setMotivation] = useState("");
  const [agreesToRules, setAgreesToRules] = useState(false);
  // Honeypot: stays empty for humans; bots that fill every field trip it.
  const [website, setWebsite] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const prospekRank = OFFICIAL_DEFAULT_HOOD_RANKS[0];
  const previewDateIso = useMemo(() => new Date().toISOString(), []);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError("");

    const parsed = joinApplicationSchema.safeParse({
      icName,
      nickname,
      contact,
      motivation,
      agreesToRules,
      website,
    });
    if (!parsed.success) {
      const next: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof FieldErrors;
        if (field && !next[field]) next[field] = issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      const res = await fetch("/api/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        details?: { path: string; message: string }[];
      };
      if (!res.ok) {
        if (data.details?.length) {
          const next: FieldErrors = {};
          for (const detail of data.details) {
            const field = detail.path as keyof FieldErrors;
            if (!next[field]) next[field] = detail.message;
          }
          setErrors(next);
          setFormError("Periksa lagi isian yang ditandai.");
        } else {
          setFormError(data.error || "Gagal mengirim lamaran. Coba lagi.");
        }
        return;
      }
      setSubmitted(true);
    } catch {
      setFormError("Koneksi gagal. Periksa jaringanmu lalu coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <section className="rounded-lg border border-[#22C55E]/40 bg-[#0F291A] p-6 text-center sm:p-10">
        <CheckCircle2
          className="mx-auto h-12 w-12 text-[#22C55E]"
          aria-hidden="true"
        />
        <h2 className="font-display mt-4 text-3xl uppercase tracking-wide text-[#F2EFE9]">
          Lamaran Diterima
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#B8B3AE]">
          Lamaran prospekmu sudah masuk antrean review pengurus 051. Pantau
          kontak yang kamu cantumkan — keputusan diterima atau tidak
          disampaikan langsung oleh pengurus, bukan di halaman publik.
        </p>
        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href="/rules"
            className="inline-flex min-h-[48px] items-center rounded bg-[#A71924] px-6 py-3 font-display text-sm uppercase tracking-[0.16em] text-[#F2EFE9] transition-colors hover:bg-[#E32935]"
          >
            Pelajari Aturan 051
          </Link>
          <Link
            href="/members"
            className="inline-flex min-h-[48px] items-center rounded border border-[#524E4C] bg-[#191919] px-6 py-3 font-display text-sm uppercase tracking-[0.16em] text-[#F2EFE9] transition-colors hover:border-[#E32935]"
          >
            Lihat Roster
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
      {/* Live Street ID preview */}
      <div className="space-y-3 lg:sticky lg:top-24">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#FF6B73]">
          Pratinjau Street ID — Prospek
        </p>
        <StreetIdCard
          id="PROSPEK"
          rpNickname={icName.trim() || "Nama IC Kamu"}
          profileImage={null}
          status="INACTIVE"
          badgeLabel="PROSPEK — MENUNGGU REVIEW"
          hideXpProgress
          joinDateIso={previewDateIso}
          totalXp={0}
          weeklyStreak={0}
          rankName={prospekRank.name}
          rankColor={prospekRank.badgeColor}
          nextRankName={null}
          nextThreshold={null}
          progressPct={0}
        />
        <p className="text-xs leading-relaxed text-[#9E9A97]">
          Ini hanya pratinjau. Street ID resmi diterbitkan pengurus setelah
          lamaranmu diterima
          {nickname.trim() ? (
            <>
              {" "}
              — panggilanmu tercatat sebagai{" "}
              <span className="font-mono text-[#F2EFE9]">
                “{nickname.trim()}”
              </span>
              .
            </>
          ) : (
            "."
          )}
        </p>
        <p className="flex items-start gap-2 rounded border border-[#2E2C2B] bg-[#141414] px-4 py-3 text-xs leading-relaxed text-[#9E9A97]">
          <Lock
            className="mt-0.5 h-4 w-4 shrink-0 text-[#E32935]"
            aria-hidden="true"
          />
          Lamaran bersifat privat: hanya Owner dan Bendahara 051 yang bisa
          melihatnya. Nama, kontak, dan motivasimu tidak pernah tampil di
          halaman publik.
        </p>
      </div>

      {/* Application form */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4 rounded-lg bg-[#141414] red-accent-border p-5 sm:p-6"
      >
        <h2 className="font-display text-xl uppercase tracking-wider text-[#F2EFE9]">
          Formulir Lamaran Prospek
        </h2>

        {formError && (
          <div
            role="alert"
            className="rounded border border-[#FF6B73]/50 bg-[#FF6B73]/10 px-4 py-3 text-xs text-[#FF6B73]"
          >
            {formError}
          </div>
        )}

        <div>
          <label htmlFor="join-ic-name" className={LABEL_CLASS}>
            Nama IC *
          </label>
          <input
            id="join-ic-name"
            type="text"
            required
            autoComplete="off"
            maxLength={RECRUITMENT_LIMITS.icName}
            value={icName}
            onChange={(e) => setIcName(e.target.value)}
            placeholder="Contoh: Nama Karakter IC kamu"
            aria-invalid={Boolean(errors.icName)}
            className={`${INPUT_CLASS} mt-1.5`}
          />
          {errors.icName && (
            <p className="mt-1 text-xs text-[#FF6B73]">{errors.icName}</p>
          )}
        </div>

        <div>
          <label htmlFor="join-nickname" className={LABEL_CLASS}>
            Nama Panggilan <span className="normal-case">(opsional)</span>
          </label>
          <input
            id="join-nickname"
            type="text"
            autoComplete="off"
            maxLength={RECRUITMENT_LIMITS.nickname}
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="Panggilan di kota"
            aria-invalid={Boolean(errors.nickname)}
            className={`${INPUT_CLASS} mt-1.5`}
          />
          {errors.nickname && (
            <p className="mt-1 text-xs text-[#FF6B73]">{errors.nickname}</p>
          )}
        </div>

        <div>
          <label htmlFor="join-contact" className={LABEL_CLASS}>
            Kontak <span className="normal-case">(opsional)</span>
          </label>
          <input
            id="join-contact"
            type="text"
            autoComplete="off"
            maxLength={RECRUITMENT_LIMITS.contact}
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="Discord / nomor IC yang bisa dihubungi pengurus"
            aria-invalid={Boolean(errors.contact)}
            className={`${INPUT_CLASS} mt-1.5`}
          />
          <p className="mt-1 text-[11px] leading-relaxed text-[#6E6A66]">
            Cukup kontak untuk dihubungi pengurus. Jangan isi data sensitif
            seperti kata sandi atau data pribadi di luar kebutuhan RP.
          </p>
          {errors.contact && (
            <p className="mt-1 text-xs text-[#FF6B73]">{errors.contact}</p>
          )}
        </div>

        <div>
          <label htmlFor="join-motivation" className={LABEL_CLASS}>
            Motivasi <span className="normal-case">(opsional)</span>
          </label>
          <textarea
            id="join-motivation"
            rows={4}
            maxLength={RECRUITMENT_LIMITS.motivation}
            value={motivation}
            onChange={(e) => setMotivation(e.target.value)}
            placeholder="Kenapa kamu mau bergabung dengan 051?"
            aria-invalid={Boolean(errors.motivation)}
            className={`${INPUT_CLASS} mt-1.5 resize-y`}
          />
          <p className="mt-1 text-right font-mono text-[10px] text-[#6E6A66]">
            {motivation.length}/{RECRUITMENT_LIMITS.motivation}
          </p>
          {errors.motivation && (
            <p className="mt-1 text-xs text-[#FF6B73]">{errors.motivation}</p>
          )}
        </div>

        {/* Honeypot — hidden from humans, tempting for bots. */}
        <div aria-hidden="true" className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden">
          <label htmlFor="join-website">Website</label>
          <input
            id="join-website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </div>

        <div>
          <label className="flex cursor-pointer items-start gap-3 rounded border border-[#2E2C2B] bg-[#191919] px-4 py-3 text-sm leading-relaxed text-[#B8B3AE]">
            <input
              type="checkbox"
              checked={agreesToRules}
              onChange={(e) => setAgreesToRules(e.target.checked)}
              aria-invalid={Boolean(errors.agreesToRules)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-[#A71924]"
            />
            <span>
              Saya siap mengikuti aturan setoran mingguan 051 sejak periode
              pertama sebagai prospek.
            </span>
          </label>
          {errors.agreesToRules && (
            <p className="mt-1 text-xs text-[#FF6B73]">
              {errors.agreesToRules}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded bg-[#A71924] px-6 py-3 font-display text-sm uppercase tracking-[0.16em] text-[#F2EFE9] transition-colors hover:bg-[#E32935] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          {submitting ? "Mengirim…" : "Kirim Lamaran Prospek"}
        </button>
      </form>
    </div>
  );
}
