"use client";
import React, { useState } from "react";
import { MessageSquareHeart, Send } from "lucide-react";
import { usePortfolioLang } from "./PortfolioLang";
import { GUESTBOOK_LIMITS } from "@/lib/guestbook";

export interface GuestbookEntry { id: string; name: string; message: string; createdAt: string }

export function PortfolioGuestbook({ initialEntries }: { initialEntries: GuestbookEntry[] }) {
  const { copy } = usePortfolioLang();
  const g = copy.guestbook;
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending"); setError("");
    try {
      const res = await fetch("/api/portfolio/guestbook", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, message, website }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) { setError(data.error || "Gagal kirim shoutout."); setState("error"); return; }
      setState("done"); setName(""); setMessage("");
    } catch { setError("Gagal kirim shoutout. Periksa koneksi."); setState("error"); }
  }

  return (
    <section id="guestbook">
      <div className="mb-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.35em] text-[#E32935]">{g.kicker}</p>
        <h2 className="mt-1 font-display text-3xl font-bold uppercase tracking-[0.06em] text-[#F2F0EC] sm:text-4xl">{g.title} <span className="text-[#E32935]">{g.accent}</span></h2>
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-[#C9C5C0]">{g.lead}</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
        <form onSubmit={submit} className="h-fit rounded-lg border border-[#A71924]/50 bg-[#141414]/95 p-5">
          <label className="block text-sm text-[#C9C5C0]">{g.nameLabel}
            <input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={GUESTBOOK_LIMITS.name} placeholder={g.namePlaceholder}
              className="mt-1.5 w-full rounded border border-[#2E2C2B] bg-[#0D0D0D] px-3 py-2.5 text-[#F2F0EC] placeholder:text-[#6E6A66] focus:border-[#E32935] focus:outline-none" />
          </label>
          <label className="mt-4 block text-sm text-[#C9C5C0]">{g.messageLabel}
            <textarea value={message} onChange={(e) => setMessage(e.target.value)} required minLength={3} maxLength={GUESTBOOK_LIMITS.message} rows={4} placeholder={g.messagePlaceholder}
              className="mt-1.5 w-full resize-none rounded border border-[#2E2C2B] bg-[#0D0D0D] px-3 py-2.5 text-[#F2F0EC] placeholder:text-[#6E6A66] focus:border-[#E32935] focus:outline-none" />
          </label>
          <input value={website} onChange={(e) => setWebsite(e.target.value)} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
          <p className="mt-2 text-right font-mono text-[11px] text-[#6E6A66]">{message.length}/{GUESTBOOK_LIMITS.message}</p>
          {state === "done" && <p role="status" className="mt-3 rounded border border-[#22C55E]/40 bg-[#0F291A] px-3 py-2 text-sm text-[#86EFAC]">{g.success}</p>}
          {state === "error" && <p role="alert" className="mt-3 rounded border border-[#E32935]/50 bg-[#410005] px-3 py-2 text-sm text-[#FF6B73]">{error}</p>}
          <button type="submit" disabled={state === "sending"} className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded bg-[#A71924] px-5 font-display text-sm uppercase tracking-[0.18em] text-white transition-colors hover:bg-[#E32935] disabled:opacity-60">
            <Send className="h-4 w-4" aria-hidden="true" />{state === "sending" ? g.sending : g.submit}
          </button>
          <p className="mt-3 text-xs leading-relaxed text-[#9E9A97]">{g.moderationNote}</p>
        </form>
        <div>
          {initialEntries.length === 0 ? (
            <p className="rounded-lg border border-[#2E2C2B] bg-[#141414]/90 p-6 text-[#A8A5A0]">{g.empty}</p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {initialEntries.map((entry) => (
                <li key={entry.id} className="rounded-lg border border-[#2E2C2B] bg-[#141414]/95 p-5">
                  <MessageSquareHeart className="h-5 w-5 text-[#E32935]" aria-hidden="true" />
                  <p className="mt-2 text-base leading-relaxed text-[#F2F0EC]">&ldquo;{entry.message}&rdquo;</p>
                  <p className="mt-3 font-display text-sm uppercase tracking-[0.14em] text-[#E32935]">— {entry.name}</p>
                  <p className="mt-1 font-mono text-[11px] text-[#6E6A66]">{new Date(entry.createdAt).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "short", year: "numeric" })}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
