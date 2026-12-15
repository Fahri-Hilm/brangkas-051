import type { Metadata } from "next";

/**
 * Portfolio-forward share metadata. Discord/social embeds must sell the
 * gang portfolio (history, ACT, BLOODLINE), not the treasury roster.
 * The versioned image URL busts Discord's embed cache on changes.
 */
export const PORTFOLIO_OG_TITLE = "051 Sex Money Murder — Portofolio";
export const PORTFOLIO_OG_DESCRIPTION =
  "Dari akar Chicago 051 Young Money, cabut ke Los Santos, rumah kita di Jefferson samping Glen Park. Sejarah, kultur, ACT, sama BLOODLINE 051 — Loyalty, Family, Power. No cap, ini keluarga.";
export const PORTFOLIO_OG_IMAGE_URL = "/portofolio/opengraph-image?v=051-2";
export const PORTAL_OG_IMAGE_URL = "/opengraph-image?v=051-2";

export function portfolioShareMetadata(url: string, imageUrl: string): Metadata {
  return {
    title: PORTFOLIO_OG_TITLE,
    description: PORTFOLIO_OG_DESCRIPTION,
    openGraph: {
      type: "website",
      locale: "id_ID",
      siteName: "051 Sex Money Murder",
      title: PORTFOLIO_OG_TITLE,
      description: PORTFOLIO_OG_DESCRIPTION,
      url,
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 630,
          alt: "051 Sex Money Murder — Portofolio, Jefferson Los Santos",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: PORTFOLIO_OG_TITLE,
      description: PORTFOLIO_OG_DESCRIPTION,
      images: [imageUrl],
    },
  };
}
