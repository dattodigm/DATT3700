"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LINKS } from "@/lib/content/home";
import { useLang } from "./lang";

/** Rising sun over two leaves: the fanlight of the glasshouse, reduced. */
export function SunMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <g stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
        {[-75, -45, -15, 15, 45, 75].map((a) => (
          <path key={a} d="M20 9V4" transform={`rotate(${a} 20 22)`} />
        ))}
      </g>
      <path d="M11 22a9 9 0 0 1 18 0z" fill="currentColor" />
      <path d="M19 37C8 37 3 31 3 25c9 0 15 4 16 12zM21 37c11 0 16-6 16-12-9 0-15 4-16 12z" fill="var(--leaf-mark, #3f7a45)" />
    </svg>
  );
}

/** One header for the story and the console. */
export function SiteHeader({ leading, status, fixed }: { leading?: ReactNode; status?: ReactNode; fixed?: boolean }) {
  const { lang, setLang, t } = useLang();
  const path = usePathname();
  return (
    <header className={fixed ? "site-header site-header-fixed" : "site-header"}>
      {leading}
      <Link href="/" className="site-name">
        <SunMark />
        <span>The Garden&rsquo;s Response</span>
      </Link>
      {status && <p className="site-status">{status}</p>}
      <nav>
        <Link href="/" aria-current={path === "/" ? "page" : undefined}>{t({ zh: "花园", en: "Garden" })}</Link>
        <Link href="/console" aria-current={path === "/console" ? "page" : undefined}>{t({ zh: "控制台", en: "Console" })}</Link>
        <a href={LINKS.repo} className="site-repo">GitHub</a>
        <button onClick={() => setLang(lang === "zh" ? "en" : "zh")} lang={lang === "zh" ? "en" : "zh-CN"}>
          {lang === "zh" ? "EN" : "中文"}
        </button>
      </nav>
    </header>
  );
}
