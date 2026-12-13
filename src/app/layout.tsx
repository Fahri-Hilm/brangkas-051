import type { Metadata, Viewport } from "next";
import {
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
      className={`${inter.variable} ${oswald.variable} ${blackletter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-[#080808] text-[#F2F0EC] font-sans antialiased selection:bg-[#A71924] selection:text-[#F2F0EC]">
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
