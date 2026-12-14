import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { messages } from './messages.js';

const LOCALE_KEY = 'ather.locale';
const LocaleContext = createContext(null);

export function LocaleProvider({ children, initialLocale }) {
  const [locale, setLocale] = useState(() => {
    if (initialLocale === 'ar' || initialLocale === 'en') {
      return initialLocale;
    }
    try {
      const saved = window.localStorage.getItem(LOCALE_KEY);
      if (saved === 'ar' || saved === 'en') {
        return saved;
      }
    } catch {
      // Ignore storage failures
    }
    return 'en';
  });

  const dir = locale === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
    try {
      window.localStorage.setItem(LOCALE_KEY, locale);
    } catch {
      // Ignore storage failures
    }
  }, [locale, dir]);

  const value = useMemo(
    () => ({
      locale,
      dir,
      t: messages[locale],
      toggleLocale: () => setLocale((prev) => (prev === 'ar' ? 'en' : 'ar')),
      setLocale,
    }),
    [locale, dir]
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    throw new Error('useLocale must be used inside LocaleProvider');
  }
  return ctx;
}
