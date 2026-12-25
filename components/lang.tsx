"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { CONSOLE_ZH } from "@/lib/content/console";
import type { Lang } from "@/lib/content/home";

type Text = Record<Lang, string>;

const LangContext = createContext<{ lang: Lang; setLang: (l: Lang) => void; t: (v: Text) => string }>({
  lang: "en",
  setLang: () => {},
  t: (v) => v.en,
});

const KEY = "garden-lang";

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, set] = useState<Lang>("en");
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(KEY);
    } catch {
      // Storage can be blocked; fall back to the browser language.
    }
    const next = saved === "zh" || saved === "en" ? saved : navigator.language.startsWith("zh") ? "zh" : "en";
    set(next);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
  }, [lang]);
  const setLang = useCallback((l: Lang) => {
    set(l);
    try {
      localStorage.setItem(KEY, l);
    } catch {
      // Not remembered, still switched.
    }
  }, []);
  return <LangContext.Provider value={{ lang, setLang, t: (v) => v[lang] }}>{children}</LangContext.Provider>;
}

export const useLang = () => useContext(LangContext);

/** For the console, whose English strings double as keys. */
export function useT() {
  const { lang } = useLang();
  return useCallback((s: string) => (lang === "zh" ? (CONSOLE_ZH[s] ?? s) : s), [lang]);
}
