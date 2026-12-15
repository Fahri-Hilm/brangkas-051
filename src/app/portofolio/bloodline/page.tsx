import React from "react";
import type { Metadata } from "next";
import { EmberCanvas } from "@/components/EmberCanvas";
import { PortfolioBloodline } from "@/components/PortfolioBloodline";
import { PublicNav } from "@/components/PublicNav";

export const metadata: Metadata = {
  title: "BLOODLINE 051 — Album Keluarga",
  description: "Satu darah, satu keluarga. Album foto keluarga 051 Sex Money Murder.",
};

export default function PortfolioBloodlinePage() {
  return (
    <div className="public051 relative min-h-screen overflow-x-clip">
      <EmberCanvas />
      <PublicNav variant="portofolio" />
      <PortfolioBloodline />
    </div>
  );
}
