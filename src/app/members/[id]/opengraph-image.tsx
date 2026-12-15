import React from "react";
import { ImageResponse } from "next/og";
import { loadOgLogoDataUri, OgFrame, OG_SIZE } from "@/lib/og-image";
import { shapeOgProfile } from "@/lib/og-profile";
import { prisma } from "@/lib/prisma";
import { rankDisplayLabel } from "@/lib/rank-labels";

export const alt = "Profil member BRANGKAS 051";
export const size = OG_SIZE;
export const contentType = "image/png";
export const runtime = "nodejs";
// Refresh share cards hourly; platforms cache previews anyway.
export const revalidate = 3600;

export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // Public-safe fields only. Missing member, malformed id, or a DB
  // error all degrade to the generic 051 card instead of a 500.
  let member: {
    rpNickname: string;
    totalXp: number;
    weeklyStreak: number;
    status: string;
    currentRank: { name: string } | null;
  } | null = null;
  try {
    member = await prisma.member.findUnique({
      where: { id },
      select: {
        rpNickname: true,
        totalXp: true,
        weeklyStreak: true,
        status: true,
        currentRank: { select: { name: true } },
      },
    });
  } catch {
    member = null;
  }

  const og = shapeOgProfile(
    member
      ? {
          rpNickname: member.rpNickname,
          rankName: rankDisplayLabel(member.currentRank?.name),
          totalXp: member.totalXp,
          weeklyStreak: member.weeklyStreak,
          status: member.status,
        }
      : null
  );
  const logoSrc = await loadOgLogoDataUri();

  return new ImageResponse(
    (
      <OgFrame
        logoSrc={logoSrc}
        eyebrow="Profil Member · 051"
        title={og.nickname}
        subtitle={`Rank ${og.rankName}`}
        stats={[
          { label: "Total XP", value: og.xpLabel },
          { label: "Streak", value: og.streakLabel },
          { label: "Status", value: og.statusLabel },
        ]}
      />
    ),
    { ...size }
  );
}
