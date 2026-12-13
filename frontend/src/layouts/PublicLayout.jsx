import { FlaskConical, Globe } from 'lucide-react';
import { Link, Outlet } from 'react-router-dom';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { useAuth } from '../auth/AuthContext.jsx';

export function PublicLayout() {
  const { t, toggleLocale } = useLocale();
  const { isAuthenticated } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-[#f6f5f0] text-[#142326]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:start-3 focus:z-50 focus:rounded-lg focus:bg-[#0d5c57] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        {t.skipToContent}
      </a>

      <header className="border-b border-[#e2dfd6] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 text-[#142326] no-underline"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0d5c57] text-white">
              <FlaskConical className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="flex items-baseline gap-2">
              <span className="text-lg font-bold tracking-tight">{t.brand}</span>
              <span className="text-xs font-medium text-[#5f7174]">{t.brandLatin}</span>
            </span>
          </Link>

          <nav aria-label="Primary" className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={toggleLocale}
              aria-label={t.langSwitchAria}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2dfd6] bg-[#f6f5f0] px-3 py-1.5 text-xs font-medium text-[#142326] hover:border-[#c9c4b8] hover:bg-[#eeece4]"
            >
              <Globe className="h-3.5 w-3.5 text-[#0d5c57]" aria-hidden="true" />
              <span>{t.langSwitch}</span>
            </button>

            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="rounded-lg bg-[#0d5c57] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#094642]"
              >
                {t.nav.dashboard}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-3 py-2 text-sm font-medium text-[#142326] hover:bg-[#eeece4]"
                >
                  {t.nav.login}
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-[#0d5c57] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#094642]"
                >
                  {t.nav.register}
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main id="main-content" className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-[#e2dfd6] bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-[#44575a] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="font-medium text-[#142326]">
            {t.brand} ({t.brandLatin}) — {t.tagline}
          </p>
          <p>{t.landing.caveatBody}</p>
        </div>
      </footer>
    </div>
  );
}
