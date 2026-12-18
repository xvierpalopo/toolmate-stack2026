"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import { supabase } from "@/lib/supabase";
import {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  pick,
  sanitizeLocale,
  translate,
  type Locale,
  type TranslationKey,
} from "@/lib/i18n";

interface LanguageContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: (
    key: TranslationKey,
    params?: Record<string, string | number>
  ) => string;
  /** Inline EN/ID pair for page-specific copy that has no shared dictionary key. */
  tr: (en: string, id: string) => string;
}

const listeners = new Set<() => void>();

function emitLocaleChange() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribeLocale(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === LOCALE_STORAGE_KEY) {
      listener();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

function getClientLocaleSnapshot(): Locale {
  if (typeof window === "undefined") return DEFAULT_LOCALE;
  try {
    return sanitizeLocale(window.localStorage.getItem(LOCALE_STORAGE_KEY));
  } catch {
    return DEFAULT_LOCALE;
  }
}

function getServerLocaleSnapshot(): Locale {
  return DEFAULT_LOCALE;
}

function writeStoredLocale(next: Locale) {
  if (typeof document !== "undefined") {
    document.documentElement.lang = next;
  }
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
  } catch {
    // Ignore storage errors
  }
  emitLocaleChange();
}

const LanguageContext = createContext<LanguageContextValue>({
  locale: DEFAULT_LOCALE,
  setLocale: () => {},
  t: (key, params) => translate(DEFAULT_LOCALE, key, params),
  tr: (en) => en,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const locale = useSyncExternalStore(
    subscribeLocale,
    getClientLocaleSnapshot,
    getServerLocaleSnapshot
  );

  // Keep <html lang> synced and pull Supabase Auth user_metadata.preferred_language for signed-in users
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        const metaLang = data?.session?.user?.user_metadata?.preferred_language;
        if (metaLang === "id" || metaLang === "en") {
          const current = getClientLocaleSnapshot();
          if (current !== metaLang) {
            writeStoredLocale(metaLang);
          }
        }
      })
      .catch(() => {
        // Offline or unconfigured Supabase
      });

    return () => {
      active = false;
    };
  }, []);

  const setLocale = useCallback((next: Locale) => {
    const safe = sanitizeLocale(next);
    writeStoredLocale(safe);

    // Best-effort sync to Supabase Auth user_metadata for signed-in users (0 SQL migrations)
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (data?.session?.user) {
          void supabase.auth
            .updateUser({
              data: { preferred_language: safe },
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
  }, []);

  const t = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>) =>
      translate(locale, key, params),
    [locale]
  );

  const tr = useCallback(
    (en: string, id: string) => pick(locale, en, id),
    [locale]
  );

  const value = useMemo(
    () => ({ locale, setLocale, t, tr }),
    [locale, setLocale, t, tr]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
