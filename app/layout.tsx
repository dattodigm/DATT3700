import type { Metadata, Viewport } from "next";
import { Archivo, Instrument_Serif, JetBrains_Mono, Noto_Sans_SC } from "next/font/google";
import { LangProvider } from "@/components/lang";
import "./globals.css";

// One grotesque for text and, at its widest and heaviest, for poster headings.
const body = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-body", display: "swap" });
// Specimen names are set like binomials on a botanical plate.
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-serif", display: "swap" });
// Chinese headings. Split into many small files by the browser's needs, so never preloaded.
const displayZh = Noto_Sans_SC({ weight: "900", variable: "--font-hei", display: "swap", preload: false });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL("https://esp32garden.saikoro.me"),
  title: "The Garden's Response",
  authors: [{ name: "DATT3700" }],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f1f2ec",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${body.variable} ${serif.variable} ${displayZh.variable} ${mono.variable}`}>
      <body
        className="font-sans antialiased"
      >
        <LangProvider>{children}</LangProvider>
      </body>
    </html>
  );
}
