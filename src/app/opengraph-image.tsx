import { OG_SIZE } from "@/lib/og-image";
import { portfolioOgImageResponse } from "@/lib/portfolio-og-image";

export const alt = "051 Sex Money Murder — Portofolio, Jefferson Los Santos";
export const size = OG_SIZE;
export const contentType = "image/png";
export const runtime = "nodejs";

export default async function Image() {
  return portfolioOgImageResponse();
}
