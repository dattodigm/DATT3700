import type { Metadata, Viewport } from "next";
import { Alegreya_Sans, Federo, JetBrains_Mono, ZCOOL_XiaoWei } from "next/font/google";
import { LangProvider } from "@/components/lang";
import "./globals.css";

const body = Alegreya_Sans({ subsets: ["latin"], weight: ["400", "500", "700", "800"], variable: "--font-body", display: "swap" });
const display = Federo({ subsets: ["latin"], weight: "400", variable: "--font-federo", display: "swap" });
// Chinese headings. Split into many small files by the browser's needs, so never preloaded.
const displayZh = ZCOOL_XiaoWei({ weight: "400", variable: "--font-xiaowei", display: "swap", preload: false });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL("https://esp32garden.saikoro.me"),
  title: "The Garden's Response",
  authors: [{ name: "DATT3700" }],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f3ead2",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable} ${displayZh.variable} ${mono.variable}`}>
      <body
        className={`font-sans antialiased`}
      >
        <LangProvider>{children}</LangProvider>
      </body>
    </html>
  );
}
