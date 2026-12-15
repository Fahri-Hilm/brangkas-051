import React from "react";
import type { Metadata } from "next";
import { EmberCanvas } from "@/components/EmberCanvas";
import { PortfolioActGallery } from "@/components/PortfolioActGallery";
import { PublicNav } from "@/components/PublicNav";

export const metadata: Metadata = {
  title: "ACT — BRANGKAS 051",
  description: "Setiap ACT adalah babak cerita keluarga 051: video dan sinopsisnya.",
};

export default function PortfolioActPage() {
  return (
    <div className="public051 relative min-h-screen overflow-x-clip">
      <EmberCanvas />
      <PublicNav variant="portofolio" />
      <PortfolioActGallery />
    </div>
  );
}
