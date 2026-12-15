import React from "react";
import type { Metadata } from "next";
import QRCode from "qrcode";

import { EmberCanvas } from "@/components/EmberCanvas";
import { PortfolioStory } from "@/components/PortfolioStory";
import { PublicNav } from "@/components/PublicNav";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Portofolio — BRANGKAS 051 Sex Money Murder",
  description:
    "Sejarah dan kultur 051: akar Chicago 051 Young Money, menyeberang ke Los Santos, menetap di Jefferson samping Glen Park. Loyalty, Family, Power.",
};

const DISCORD_INVITE_URL = "https://discord.gg/KMVa5WcXtR";

export default async function PortofolioPage() {
  const [activeMembers, hasMap, discordQr] = await Promise.all([
    prisma.member
      .count({ where: { status: "ACTIVE" } })
      .catch(() => 0),
    prisma.portfolioMap
      .count()
      .then((count) => count > 0)
      .catch(() => false),
    QRCode.toDataURL(DISCORD_INVITE_URL, {
      width: 480,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#0D0D0D", light: "#F2EFE9" },
    }),
  ]);

  return (
    <div className="public051 relative min-h-screen overflow-x-clip">
      <EmberCanvas />
      <PublicNav variant="portofolio" />
      <PortfolioStory
        activeMembers={activeMembers}
        discordQr={discordQr}
        hasMap={hasMap}
      />
    </div>
  );
}
