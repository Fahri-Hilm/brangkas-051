import type { Metadata } from "next";
import Image from "next/image";
import { headers } from "next/headers";
import QRCode from "qrcode";
import { PublicNav } from "@/components/PublicNav";
import { PrintPosterButton } from "@/components/PrintPosterButton";
import { prisma } from "@/lib/prisma";
import { resolvePortalUrl } from "@/lib/portal-url";
import { OFFICIAL_CONTRIBUTION_RULES } from "@/lib/rules";

export const metadata: Metadata = {
  title: "Poster Rekrutmen 051",
  description:
    "Poster A4 siap cetak BRANGKAS 051 — Sex Money Murder dengan QR ke portal publik.",
};

export const dynamic = "force-dynamic";

/**
 * Real active-member count for the stats strip. Any DB failure (or zero)
 * omits the figure entirely — the poster never prints invented numbers.
 */
async function loadActiveMemberCount(): Promise<number | null> {
  try {
    const count = await prisma.member.count({
      where: { status: "ACTIVE" },
    });
    return count > 0 ? count : null;
  } catch {
    return null;
  }
}

export default async function PosterPage() {
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  const proto = headerList.get("x-forwarded-proto") ?? "https";
  const portalUrl = resolvePortalUrl({
    appUrl: process.env.NEXT_PUBLIC_APP_URL,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
    requestOrigin: host ? `${proto}://${host}` : null,
  });

  const [qrDataUrl, activeMembers] = await Promise.all([
    QRCode.toDataURL(portalUrl, {
      width: 720,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#0D0D0D", light: "#F2EFE9" },
    }),
    loadActiveMemberCount(),
  ]);

  const portalHost = new URL(portalUrl).host;
  const rules = OFFICIAL_CONTRIBUTION_RULES;

  return (
    <div className="public051 min-h-screen">
      {/* Print rules live with the poster component (no globals.css edit):
          one exact A4 sheet, screen chrome hidden, colors preserved. */}
      <style>{`
        @page { size: A4 portrait; margin: 0; }
        .poster-sheet, .poster-sheet * {
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        @media print {
          .poster-no-print { display: none !important; }
          html, body { background: #0D0D0D !important; margin: 0 !important; padding: 0 !important; }
          .poster-stage { padding: 0 !important; margin: 0 !important; max-width: none !important; }
          .poster-sheet {
            width: 210mm !important;
            height: 297mm !important;
            max-width: none !important;
            aspect-ratio: auto !important;
            border: none !important;
            border-radius: 0 !important;
            box-shadow: none !important;
          }
        }
      `}</style>

      <div className="poster-no-print">
        <PublicNav variant="portofolio" />
      </div>

      <main
        id="main-content"
        className="poster-stage mx-auto max-w-4xl px-4 py-8 pb-24 sm:px-6 lg:pb-10"
      >
        <div className="poster-no-print mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.3em] text-[#FF6B73]">
              Poster Rekrutmen
            </p>
            <h1 className="font-display mt-1 text-3xl uppercase tracking-wide text-[#F2EFE9]">
              Poster QR 051
            </h1>
            <p className="mt-1 max-w-md text-sm text-[#9E9A97]">
              Siap cetak A4 satu halaman. QR mengarah ke portal publik{" "}
              <span className="font-mono text-[#F2EFE9]">{portalHost}</span> —
              aktifkan “Background graphics” di dialog cetak agar warna gelap
              ikut tercetak.
            </p>
          </div>
          <PrintPosterButton />
        </div>

        {/* A4 sheet. Sizes use container-query units so the same layout
            scales from phone preview to exact 210x297mm print. */}
        <div
          className="mx-auto w-full max-w-[210mm]"
          style={{ containerType: "inline-size" }}
        >
          <section
            aria-label="Poster rekrutmen BRANGKAS 051"
            className="poster-sheet relative flex aspect-[210/297] w-full flex-col items-center overflow-hidden rounded-lg border border-[#2E2C2B] bg-[#0D0D0D] px-[7cqw] py-[6cqw] text-center shadow-[0_24px_64px_rgba(0,0,0,0.6)]"
          >
            {/* Tactical pinstripe backdrop */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-[0.35]"
              style={{
                background:
                  "repeating-linear-gradient(45deg, rgba(242,239,233,0.03) 0 2px, transparent 2px 9px), radial-gradient(70% 42% at 50% 30%, rgba(167,25,36,0.28) 0%, transparent 70%)",
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-[3.5cqw] border border-[#A71924]/60"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-[4.4cqw] border border-[#2E2C2B]"
            />

            <div className="relative z-10 flex h-full w-full flex-col items-center">
              <p className="font-mono text-[3cqw] font-semibold uppercase tracking-[0.42em] text-[#FF6B73]">
                Rekrutmen Prospek Dibuka
              </p>

              {/* Giant emblem with static tactical rings */}
              <div className="relative mt-[4cqw] aspect-square w-[52cqw] shrink-0">
                <div
                  aria-hidden="true"
                  className="absolute inset-[-7%] rounded-full border border-dashed border-[#A71924]/70"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-[-3.5%] rounded-full border border-[#F2EFE9]/15"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-[6%] rounded-full"
                  style={{
                    background:
                      "radial-gradient(circle, rgba(227,41,53,0.30) 0%, rgba(167,25,36,0.12) 52%, transparent 72%)",
                  }}
                />
                <Image
                  src="/images/051-logo.png"
                  alt="Emblem resmi 051 Sex Money Murder"
                  fill
                  sizes="(max-width: 840px) 60vw, 440px"
                  className="object-contain drop-shadow-[0_10px_28px_rgba(167,25,36,0.45)]"
                  priority
                />
              </div>

              <h2 className="font-display mt-[4.5cqw] text-[13.5cqw] font-bold uppercase leading-[0.92] tracking-[0.04em] text-[#F2EFE9]">
                Sex Money
                <span className="block text-[#E32935]">Murder</span>
              </h2>
              <p className="mt-[2.2cqw] font-mono text-[3.1cqw] uppercase tracking-[0.3em] text-[#9E9A97]">
                One Family · One Responsibility · One Identity
              </p>

              {/* QR to the public portal */}
              <div className="mt-[5cqw] flex items-center gap-[5cqw]">
                <div className="rounded-[2cqw] bg-[#F2EFE9] p-[2.2cqw]">
                  {/* QR is a generated data URL, not a remote asset. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrDataUrl}
                    alt={`Kode QR ke portal ${portalHost}`}
                    className="block aspect-square w-[30cqw]"
                  />
                </div>
                <div className="text-left">
                  <p className="font-display text-[6.2cqw] font-bold uppercase leading-[1.02] tracking-wide text-[#F2EFE9]">
                    Scan untuk
                    <span className="block text-[#E32935]">masuk portal</span>
                  </p>
                  <p className="mt-[1.6cqw] max-w-[34cqw] text-[3cqw] leading-snug text-[#9E9A97]">
                    Roster, standings, setoran mingguan, aturan — dan formulir
                    lamaran prospek di{" "}
                    <span className="font-mono text-[#F2EFE9]">/join</span>.
                  </p>
                  <p className="mt-[2cqw] break-all font-mono text-[2.9cqw] font-semibold text-[#FF6B73]">
                    {portalHost}
                  </p>
                </div>
              </div>

              {/* Stats strip: real member count (if available) + official
                  weekly quotas from lib/rules. No invented figures. */}
              <div className="mt-auto w-full pt-[5cqw]">
                <p className="font-mono text-[2.7cqw] uppercase tracking-[0.32em] text-[#9E9A97]">
                  Setoran mingguan — pilih satu metode
                </p>
                <div className="mt-[2.2cqw] flex w-full items-stretch justify-center divide-x divide-[#2E2C2B] border-y border-[#2E2C2B] py-[2.6cqw]">
                  {activeMembers !== null && (
                    <div className="flex-1 px-[2cqw]">
                      <p className="font-mono text-[5.4cqw] font-bold leading-none text-[#F2EFE9]">
                        {activeMembers.toLocaleString("id-ID")}
                      </p>
                      <p className="mt-[1cqw] font-mono text-[2.5cqw] uppercase tracking-[0.18em] text-[#9E9A97]">
                        Member aktif
                      </p>
                    </div>
                  )}
                  <div className="flex-1 px-[2cqw]">
                    <p className="font-mono text-[5.4cqw] font-bold leading-none text-[#F2EFE9]">
                      {rules.DAUN_KANABIS.min}–{rules.DAUN_KANABIS.max}
                    </p>
                    <p className="mt-[1cqw] font-mono text-[2.5cqw] uppercase tracking-[0.18em] text-[#9E9A97]">
                      {rules.DAUN_KANABIS.label} ({rules.DAUN_KANABIS.unit})
                    </p>
                  </div>
                  <div className="flex-1 px-[2cqw]">
                    <p className="font-mono text-[5.4cqw] font-bold leading-none text-[#F2EFE9]">
                      {rules.MATERIAL.min}–{rules.MATERIAL.max}
                    </p>
                    <p className="mt-[1cqw] font-mono text-[2.5cqw] uppercase tracking-[0.18em] text-[#9E9A97]">
                      {rules.MATERIAL.label} ({rules.MATERIAL.unit})
                    </p>
                  </div>
                  <div className="flex-1 px-[2cqw]">
                    <p className="font-mono text-[5.4cqw] font-bold leading-none text-[#F2EFE9]">
                      ${rules.UANG_IC.min.toLocaleString("id-ID")}
                    </p>
                    <p className="mt-[1cqw] font-mono text-[2.5cqw] uppercase tracking-[0.18em] text-[#9E9A97]">
                      {rules.UANG_IC.label} / minggu
                    </p>
                  </div>
                </div>
                <p className="mt-[2.6cqw] font-display text-[3.6cqw] uppercase tracking-[0.24em] text-[#F2EFE9]">
                  Brangkas 051 <span className="text-[#E32935]">·</span> Jumat–
                  Kamis WIB
                </p>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
