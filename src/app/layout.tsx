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

export const metadata: Metadata = {
  title: "BRANGKAS 051 — SEX MONEY MURDER",
  description:
    "051 Family Management System — One Family. One Responsibility. One Identity.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#080808",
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
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
