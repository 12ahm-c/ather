import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { useLocale } from '../i18n/LocaleContext.jsx';

export function NotFoundPage() {
  const { t } = useLocale();
  const { isAuthenticated } = useAuth();

  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-20 text-center">
      <p className="text-4xl font-semibold text-[#0d5c57] tabular-nums">404</p>
      <h1 className="font-display mt-3 text-2xl font-semibold text-[#142326]">
        {t.notFound.title}
      </h1>
      <p className="mt-2 text-sm text-[#44575a]">{t.notFound.body}</p>
      <Link
        to={isAuthenticated ? '/dashboard' : '/'}
        className="mt-6 rounded-lg bg-[#0d5c57] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#094642]"
      >
        {isAuthenticated ? t.notFound.backDashboard : t.notFound.backHome}
      </Link>
    </div>
  );
}
