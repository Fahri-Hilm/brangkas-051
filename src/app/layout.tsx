import type { Metadata, Viewport } from "next";
import {
  Barlow_Condensed,
  Commissioner,
  Fira_Code,
  Inter,
  JetBrains_Mono,
  Oswald,
  UnifrakturMaguntia,
} from "next/font/google";
import "./globals.css";
import { MotionProvider } from "@/components/MotionProvider";
import { PortfolioAudioPlayer } from "@/components/PortfolioAudioPlayer";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const oswald = Oswald({
  subsets: ["latin"],
  variable: "--font-oswald",
  display: "swap",
});

const blackletter = UnifrakturMaguntia({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-blackletter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

// Dashboard design system (DESIGN.md, exported from Google Stitch)
const barlowCondensed = Barlow_Condensed({
  weight: ["600", "700"],
  subsets: ["latin"],
  variable: "--font-barlow",
  display: "swap",
});

const commissioner = Commissioner({
  weight: ["400", "600"],
  subsets: ["latin"],
  variable: "--font-commissioner",
  display: "swap",
});

const firaCode = Fira_Code({
  weight: ["500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-fira",
  display: "swap",
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  "https://storage-051-fd7f036af047.herokuapp.com";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "BRANGKAS 051 — SEX MONEY MURDER",
    template: "%s — BRANGKAS 051",
  },
  description:
    "Portal publik BRANGKAS 051 — Sex Money Murder. Roster, standings, setoran mingguan, dan inventory brankas. One Family. One Responsibility. One Identity.",
  applicationName: "BRANGKAS 051",
  openGraph: {
    type: "website",
    locale: "id_ID",
    siteName: "BRANGKAS 051 — Sex Money Murder",
    title: "BRANGKAS 051 — SEX MONEY MURDER",
    description:
      "One Family. One Responsibility. One Identity. Portal publik roster, standings, dan setoran mingguan 051.",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "BRANGKAS 051 — SEX MONEY MURDER",
    description:
      "One Family. One Responsibility. One Identity. Portal publik roster, standings, dan setoran mingguan 051.",
  },
  icons: {
    icon: [
      { url: "/icon", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-icon", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    title: "051",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0d0d0d",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${inter.variable} ${oswald.variable} ${blackletter.variable} ${jetbrainsMono.variable} ${barlowCondensed.variable} ${commissioner.variable} ${firaCode.variable}`}
    >
      <body className="min-h-screen bg-[#080808] text-[#F2F0EC] font-sans antialiased selection:bg-[#A71924] selection:text-[#F2F0EC]">
        {/* Anti-flash: terapkan pilihan "Kurangi Efek" sebelum paint pertama */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(localStorage.getItem('brangkas051-reduce-effects')==='1')document.documentElement.classList.add('reduce-effects')}catch(e){}",
          }}
        />
        {/* Persistent theme song: one instance for the whole session so
            switching portfolio tabs never pauses/restarts playback. */}
        <PortfolioAudioPlayer />
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
