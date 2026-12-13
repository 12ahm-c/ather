import { useState } from 'react';
import {
  FlaskConical,
  Globe,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  UserCog,
  X,
} from 'lucide-react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { useAuth } from '../auth/AuthContext.jsx';

export function TeacherLayout() {
  const { t, toggleLocale } = useLocale();
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const navItems = [
    { to: '/dashboard', label: t.nav.dashboard, Icon: LayoutDashboard },
    { to: '/history', label: t.nav.history, Icon: History },
    { to: '/profile', label: t.nav.profile, Icon: UserCog },
  ];

  async function handleSignOut() {
    setSigningOut(true);
    await signOut();
    setSigningOut(false);
    navigate('/login', { replace: true });
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f6f5f0] text-[#142326]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:start-3 focus:z-50 focus:rounded-lg focus:bg-[#0d5c57] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        {t.skipToContent}
      </a>

      <header className="sticky top-0 z-30 border-b border-[#e2dfd6] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              to="/dashboard"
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

            <nav aria-label="Workspace" className="hidden items-center gap-1 md:flex">
              {navItems.map(({ to, label, Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    [
                      'inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-[#e6f2f0] text-[#0b4743]'
                        : 'text-[#44575a] hover:bg-[#eeece4] hover:text-[#142326]',
                    ].join(' ')
                  }
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="hidden items-center gap-2.5 md:flex">
            <button
              type="button"
              onClick={toggleLocale}
              aria-label={t.langSwitchAria}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2dfd6] bg-[#f6f5f0] px-3 py-1.5 text-xs font-medium text-[#142326] hover:border-[#c9c4b8] hover:bg-[#eeece4]"
            >
              <Globe className="h-3.5 w-3.5 text-[#0d5c57]" aria-hidden="true" />
              <span>{t.langSwitch}</span>
            </button>

            {user ? (
              <span className="max-w-[180px] truncate text-xs font-medium text-[#44575a]">
                {user.fullName}
              </span>
            ) : null}

            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2dfd6] bg-white px-3 py-1.5 text-sm font-medium text-[#142326] hover:border-[#c9c4b8] hover:bg-[#f6f5f0] disabled:opacity-60"
            >
              <LogOut className="h-4 w-4 text-[#44575a]" aria-hidden="true" />
              <span>{signingOut ? t.nav.signingOut : t.nav.signOut}</span>
            </button>
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              onClick={toggleLocale}
              aria-label={t.langSwitchAria}
              className="inline-flex items-center gap-1 rounded-lg border border-[#e2dfd6] bg-[#f6f5f0] px-2.5 py-1.5 text-xs font-medium text-[#142326]"
            >
              <Globe className="h-3.5 w-3.5 text-[#0d5c57]" aria-hidden="true" />
              <span>{t.langSwitch}</span>
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-label={menuOpen ? t.nav.closeMenu : t.nav.openMenu}
              className="inline-flex items-center justify-center rounded-lg border border-[#e2dfd6] p-2 text-[#142326] hover:bg-[#f6f5f0]"
            >
              {menuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {menuOpen ? (
          <div className="border-t border-[#e2dfd6] bg-white px-4 py-3 md:hidden">
            <nav aria-label="Mobile workspace" className="flex flex-col gap-1">
              {navItems.map(({ to, label, Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) =>
                    [
                      'inline-flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium',
                      isActive
                        ? 'bg-[#e6f2f0] text-[#0b4743]'
                        : 'text-[#44575a] hover:bg-[#eeece4] hover:text-[#142326]',
                    ].join(' ')
                  }
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{label}</span>
                </NavLink>
              ))}
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="mt-2 inline-flex items-center gap-2.5 rounded-lg border border-[#e2dfd6] px-3 py-2.5 text-start text-sm font-medium text-[#142326] hover:bg-[#f6f5f0]"
              >
                <LogOut className="h-4 w-4 text-[#44575a]" aria-hidden="true" />
                <span>{signingOut ? t.nav.signingOut : t.nav.signOut}</span>
              </button>
            </nav>
          </div>
        ) : null}
      </header>

      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
