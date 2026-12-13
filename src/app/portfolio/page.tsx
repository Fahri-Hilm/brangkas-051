import React from "react";
import { PublicNav } from "@/components/PublicNav";
import {
  PortfolioClient,
  type PortfolioActItem,
} from "@/components/PortfolioClient";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function PortfolioPage() {
  let acts: PortfolioActItem[] = [];
  try {
    acts = await prisma.portfolioAct.findMany({
      where: { isPublished: true },
      orderBy: [{ actNumber: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        actNumber: true,
        title: true,
        description: true,
        platform: true,
        sourceUrl: true,
        embedUrl: true,
        videoId: true,
      },
    });
  } catch {
    // Graceful empty state if DB isn't connected
  }

  return (
    <div className="min-h-screen bg-[#080808] text-[#F2F0EC] grain-overlay">
      <PublicNav />
      <PortfolioClient acts={acts} />
    </div>
  );
}
