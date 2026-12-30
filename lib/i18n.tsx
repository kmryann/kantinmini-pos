"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { dictionaries, type Language } from "@/lib/dictionaries";

type Vars = Record<string, string | number>;

type LanguageContextValue = {
  lang: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string, vars?: Vars) => string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);
const STORAGE_KEY = "kantin-mini-language";

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang] = useState<Language>("id");

  useEffect(() => {
    document.documentElement.lang = "id";
    try {
      localStorage.setItem(STORAGE_KEY, "id");
    } catch {
      // Storage may be unavailable.
    }
  }, []);

  const setLanguage = useCallback((_next: Language) => {
    // Fokus Bahasa Indonesia saat ini.
  }, []);

  const t = useCallback(
    (key: string, vars: Vars = {}) => {
      const dict = dictionaries[lang] as Record<string, string>;
      let text = dict[key] ?? (dictionaries.id as Record<string, string>)[key] ?? key;
      Object.entries(vars).forEach(([name, value]) => {
        text = text.replaceAll(`{${name}}`, String(value));
      });
      return text;
    },
    [lang],
  );

  const value = useMemo(
    () => ({ lang, setLanguage, t }),
    [lang, setLanguage, t],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("useLanguage must be used inside LanguageProvider");
  return value;
}
