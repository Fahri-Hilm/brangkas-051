import React from "react";
import { redirect } from "next/navigation";

import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const DAY = 24 * 60 * 60 * 1000;

function jakartaDayStart(offsetDays = 0): Date {
  const now = new Date(Date.now() + 7 * 60 * 60 * 1000 - offsetDays * DAY);
  now.setUTCHours(0, 0, 0, 0);
  return new Date(now.getTime() - 7 * 60 * 60 * 1000);
}

function fmtWib(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date) + " WIB";
}

const EVENT_LABELS: Record<string, string> = {
  pageview: "Buka halaman",
  click_join: "Klik gabung/approach",
  click_discord: "Klik Discord",
  click_act: "Klik ACT",
  click_bloodline: "Klik BLOODLINE",
  click_member: "Klik area member",
  click_portfolio: "Klik portofolio",
  audio_start: "Lagu mulai",
  gate_success: "Kode member benar",
  gate_fail: "Kode member salah",
};

function Bars({ title, rows }: { title: string; rows: [string, number][] }) {
  const max = Math.max(1, ...rows.map(([, n]) => n));
  return (
    <section className="rounded-lg border border-[#2E2C2B] bg-[#141414] p-5">
      <h2 className="font-display text-lg font-bold uppercase tracking-[0.08em] text-[#F2F0EC]">{title}</h2>
      <div className="mt-4 space-y-3">
        {rows.length === 0 && <p className="text-sm text-[#9E9A97]">Belum ada data.</p>}
        {rows.map(([label, n]) => (
          <div key={label}>
            <div className="flex justify-between text-sm">
              <span className="text-[#C9C5C0]">{label}</span>
              <span className="font-mono text-[#F2F0EC]">{n}</span>
            </div>
            <div className="mt-1 h-2 rounded bg-[#222222]">
              <div className="h-2 rounded bg-[#E32935]" style={{ width: `${(n / max) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default async function MonitoringPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "OWNER") redirect("/dashboard");

  const todayStart = jakartaDayStart();
  const since7 = new Date(todayStart.getTime() - 6 * DAY);
  const since30 = new Date(todayStart.getTime() - 29 * DAY);

  const [events30, recent] = await Promise.all([
    prisma.portfolioEvent.findMany({
      where: { createdAt: { gte: since30 } },
      select: {
        type: true, path: true, sessionHash: true, device: true,
        browser: true, os: true, referrer: true, country: true, createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 20000,
    }).catch(() => []),
    prisma.portfolioEvent.findMany({
      orderBy: { createdAt: "desc" },
      take: 40,
    }).catch(() => []),
  ]);

  const stats = (since: Date) => {
    const rows = events30.filter((e) => e.createdAt >= since);
    return {
      pageviews: rows.filter((e) => e.type === "pageview").length,
      visitors: new Set(rows.map((e) => e.sessionHash)).size,
      interactions: rows.filter((e) => e.type !== "pageview").length,
    };
  };
  const today = stats(todayStart);
  const week = stats(since7);
  const month = stats(since30);

  const countBy = (key: (e: (typeof events30)[number]) => string) => {
    const map = new Map<string, number>();
    for (const e of events30) map.set(key(e), (map.get(key(e)) ?? 0) + 1);
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  };

  const hourly = Array.from({ length: 24 }, (_, h) => {
    const n = events30.filter((e) => {
      const hour = Number(new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Jakarta", hour: "2-digit", hour12: false,
      }).format(e.createdAt));
      return hour === h;
    }).length;
    return [String(h).padStart(2, "0"), n] as [string, number];
  });
  const hourlyMax = Math.max(1, ...hourly.map(([, n]) => n));
  const gateOk = events30.filter((e) => e.type === "gate_success").length;
  const gateFail = events30.filter((e) => e.type === "gate_fail").length;

  return (
    <main className="space-y-6 p-4 sm:p-6">
      <header>
        <p className="font-mono text-[11px] uppercase tracking-[0.35em] text-[#E32935]">Owner only</p>
        <h1 className="mt-1 font-display text-4xl font-bold uppercase text-[#F2F0EC]">Monitoring Portofolio</h1>
        <p className="mt-2 max-w-2xl text-sm text-[#A8A5A0]">
          Siapa mampir, pakai device apa, dari mana, dan interaksi apa.
          IP dan sesi disimpan sebagai hash saja, data lama dari 90 hari dihapus otomatis.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ["Hari ini", today],
          ["7 hari", week],
          ["30 hari", month],
        ].map(([label, s]) => {
          const v = s as typeof today;
          return (
            <section key={label as string} className="rounded-lg border border-[#A71924]/50 bg-[#141414] p-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#9E9A97]">{label as string}</p>
              <p className="mt-2 font-display text-3xl font-bold text-[#F2F0EC]">{v.visitors} pengunjung</p>
              <p className="mt-1 text-sm text-[#A8A5A0]">{v.pageviews} pageview • {v.interactions} interaksi</p>
            </section>
          );
        })}
      </div>

      <section className="rounded-lg border border-[#2E2C2B] bg-[#141414] p-5">
        <h2 className="font-display text-lg font-bold uppercase text-[#F2F0EC]">Jam ramai (WIB, 30 hari)</h2>
        <div className="mt-4 flex h-28 items-end gap-1">
          {hourly.map(([h, n]) => (
            <div key={h} className="flex flex-1 flex-col items-center gap-1" title={`${h}:00 — ${n} event`}>
              <div className="w-full rounded-t bg-[#E32935]" style={{ height: `${Math.max(3, (n / hourlyMax) * 100)}%` }} />
              <span className="font-mono text-[9px] text-[#9E9A97]">{h}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm text-[#A8A5A0]">
          Gerbang member 30 hari: <span className="text-[#F2F0EC]">{gateOk} berhasil</span> •{" "}
          <span className="text-[#FF6B73]">{gateFail} gagal</span>
        </p>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Bars title="Halaman teratas" rows={countBy((e) => e.path)} />
        <Bars title="Sumber kunjungan" rows={countBy((e) => e.referrer)} />
        <Bars title="Device" rows={countBy((e) => e.device)} />
        <Bars title="Browser" rows={countBy((e) => e.browser)} />
        <Bars title="Sistem operasi" rows={countBy((e) => e.os)} />
        <Bars title="Interaksi" rows={countBy((e) => EVENT_LABELS[e.type] ?? e.type)} />
      </div>

      <section className="rounded-lg border border-[#2E2C2B] bg-[#141414] p-5">
        <h2 className="font-display text-lg font-bold uppercase text-[#F2F0EC]">Aktivitas terakhir</h2>
        <div className="mt-4 space-y-2">
          {recent.length === 0 && <p className="text-sm text-[#9E9A97]">Belum ada aktivitas tercatat.</p>}
          {recent.map((e) => (
            <div key={e.id} className="flex flex-wrap items-baseline gap-x-3 border-b border-[#222222] pb-2 text-sm">
              <span className="font-mono text-xs text-[#9E9A97]">{fmtWib(e.createdAt)}</span>
              <span className="font-medium text-[#F2F0EC]">{EVENT_LABELS[e.type] ?? e.type}</span>
              <span className="text-[#A8A5A0]">{e.path}</span>
              <span className="text-[#9E9A97]">
                {e.device} • {e.browser} • {e.os} • dari {e.referrer}
                {e.country ? ` • ${e.country}` : ""}
              </span>
              <span className="font-mono text-[10px] text-[#6E6A67]">sesi {e.sessionHash.slice(0, 8)}</span>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
