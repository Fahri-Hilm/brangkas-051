import React from "react";
import { ImageResponse } from "next/og";
import { loadOgLogoDataUri, OgFrame, OG_SIZE } from "@/lib/og-image";
import { PORTAL_OG } from "@/lib/og-profile";

export const alt = PORTAL_OG.alt;
export const size = OG_SIZE;
export const contentType = "image/png";
export const runtime = "nodejs";

export default async function Image() {
  const logoSrc = await loadOgLogoDataUri();
  return new ImageResponse(
    (
      <OgFrame
        logoSrc={logoSrc}
        eyebrow="Portal Resmi"
        title="BRANGKAS 051"
        subtitle="Sex Money Murder"
        stats={[
          { label: "Setoran", value: "Mingguan" },
          { label: "Periode", value: "Jumat–Kamis" },
          { label: "Zona", value: "WIB" },
        ]}
      />
    ),
    { ...size }
  );
}
