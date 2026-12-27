import type { Metadata, Viewport } from "next";
import { Archivo, Federo, JetBrains_Mono, Noto_Serif_SC } from "next/font/google";
import { LangProvider } from "@/components/lang";
import "./globals.css";

// Text and controls.
const body = Archivo({ subsets: ["latin"], variable: "--font-body", display: "swap" });
// The site name and every heading.
const display = Federo({ subsets: ["latin"], weight: "400", variable: "--font-federo", display: "swap" });
// Chinese headings. Split into many small files by the browser's needs, so never preloaded.
const displayZh = Noto_Serif_SC({ weight: "600", variable: "--font-song", display: "swap", preload: false });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL("https://esp32garden.saikoro.me"),
  title: "The Garden's Response",
  authors: [{ name: "DATT3700" }],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#e2e3de",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable} ${displayZh.variable} ${mono.variable}`}>
      <body
        className="font-sans antialiased"
      >
        <LangProvider>{children}</LangProvider>
      </body>
    </html>
  );
}
