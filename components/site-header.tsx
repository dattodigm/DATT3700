"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LINKS } from "@/lib/content/home";
import { useLang } from "./lang";

/** A sun, a gear and an iris at once: a ring of teeth around a pupil. */
export function SunMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <g stroke="currentColor" strokeWidth="3.2">
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d="M20 6.5V1" transform={`rotate(${i * 30} 20 20)`} />
        ))}
      </g>
      <circle cx="20" cy="20" r="10.5" fill="none" stroke="currentColor" strokeWidth="3.2" />
      <circle cx="20" cy="20" r="4.2" fill="currentColor" />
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
