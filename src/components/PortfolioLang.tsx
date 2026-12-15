"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useSyncExternalStore,
} from "react";
import {
  PORTFOLIO_COPY,
  PORTFOLIO_LANG_KEY,
  type PortfolioCopy,
  type PortfolioLang,
} from "@/lib/portfolio-content";

interface LangState {
  lang: PortfolioLang;
  setLang: (lang: PortfolioLang) => void;
  copy: PortfolioCopy;
}

const LangContext = createContext<LangState>({
  lang: "id",
  setLang: () => undefined,
  copy: PORTFOLIO_COPY.id,
});

export function PortfolioLangProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const lang = useSyncExternalStore(
    (onChange) => {
      window.addEventListener("storage", onChange);
      window.addEventListener("brangkas051-lang", onChange);
      return () => {
        window.removeEventListener("storage", onChange);
        window.removeEventListener("brangkas051-lang", onChange);
      };
    },
    () => {
      try {
        return window.localStorage.getItem(PORTFOLIO_LANG_KEY) === "en"
          ? "en"
          : "id";
      } catch {
        return "id";
      }
    },
    () => "id" as PortfolioLang
  );

  const setLang = useCallback((next: PortfolioLang) => {
    try {
      window.localStorage.setItem(PORTFOLIO_LANG_KEY, next);
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event("brangkas051-lang"));
  }, []);

  return (
    <LangContext.Provider
      value={{ lang, setLang, copy: PORTFOLIO_COPY[lang] }}
    >
      {children}
    </LangContext.Provider>
  );
}

export function usePortfolioLang(): LangState {
  return useContext(LangContext);
}

export function PortfolioLangToggle() {
  const { lang, setLang } = usePortfolioLang();
  return (
    <div
      className="flex overflow-hidden rounded border border-white/20"
      role="group"
      aria-label="Bahasa / Language"
    >
      {(["id", "en"] as const).map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => setLang(code)}
          aria-pressed={lang === code}
          className={`min-h-[40px] px-3 font-display text-xs uppercase tracking-[0.14em] transition-colors ${
            lang === code
              ? "bg-[#A71924] text-[#F2F0EC]"
              : "bg-[#191919] text-[#A8A5A0] hover:text-[#F2F0EC]"
          }`}
        >
          {code}
        </button>
      ))}
    </div>
  );
}
