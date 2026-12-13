import { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  FlaskConical,
  History,
  Plus,
  RefreshCw,
  UserCog,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { experimentsApi } from '../api/experiments.api.js';
import { mapApiErrorMessage } from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { AlertBanner } from '../components/AlertBanner.jsx';
import { Skeleton } from '../components/Skeleton.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { useLocale } from '../i18n/LocaleContext.jsx';

function formatDate(isoString, locale) {
  try {
    return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-SA' : 'en-US', {
      dateStyle: 'medium',
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}

export function DashboardPage() {
  const { t, locale } = useLocale();
  const { user } = useAuth();

  const [state, setState] = useState({
    status: 'loading', // 'loading' | 'ready' | 'error'
    recent: [],
    completedCount: 0,
    inProgressCount: 0,
    totalCount: 0,
    errorMessage: '',
  });

  const loadDashboard = useCallback(async () => {
    setState((prev) => ({ ...prev, status: 'loading', errorMessage: '' }));
    try {
      const [recentRes, completedRes, failedRes] = await Promise.all([
        experimentsApi.list({
          page: 1,
          limit: 5,
          sortBy: 'updatedAt',
          sortOrder: 'desc',
        }),
        experimentsApi.list({
          page: 1,
          limit: 1,
          status: 'Completed',
        }),
        experimentsApi.list({
          page: 1,
          limit: 1,
          status: 'Failed',
        }),
      ]);

      const totalCount = recentRes.meta.total ?? 0;
      const completedCount = completedRes.meta.total ?? 0;
      const failedCount = failedRes.meta.total ?? 0;
      const inProgressCount = Math.max(0, totalCount - completedCount - failedCount);

      setState({
        status: 'ready',
        recent: recentRes.items,
        completedCount,
        inProgressCount,
        totalCount,
        errorMessage: '',
      });
    } catch (error) {
      setState((prev) => ({
        ...prev,
        status: 'error',
        errorMessage: mapApiErrorMessage(error, t) || t.dashboard.loadError,
      }));
    }
  }, [t]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const welcomeHeading = t.dashboard.welcome.replace('{name}', user?.fullName ?? '');

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-[#e2dfd6] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-semibold text-[#142326] sm:text-3xl">
            {welcomeHeading}
          </h1>
          <p className="text-sm text-[#44575a]">{t.dashboard.subtitle}</p>
        </div>

        <Link
          to="/experiments/new"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#0d5c57] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#094642]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{t.dashboard.newExperiment}</span>
        </Link>
      </div>

      {state.status === 'error' ? (
        <AlertBanner
          variant="error"
          title={t.dashboard.loadError}
          action={
            <button
              type="button"
              onClick={loadDashboard}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#d69894] bg-white px-3 py-1.5 text-xs font-semibold text-[#7a1f1b] hover:bg-[#fdeceb]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.dashboard.retry}</span>
            </button>
          }
        >
          <p>{state.errorMessage}</p>
        </AlertBanner>
      ) : null}

      <section
        aria-label="Experiment summary"
        className="grid divide-y divide-[#e2dfd6] rounded-2xl border border-[#e2dfd6] bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0 rtl:sm:divide-x-reverse"
      >
        <div className="p-5">
          <p className="text-xs font-medium text-[#44575a]">{t.dashboard.completedLabel}</p>
          {state.status === 'loading' ? (
            <Skeleton className="mt-2.5 h-8 w-14 rounded-md" />
          ) : (
            <p className="mt-1.5 text-3xl font-semibold text-[#142326] tabular-nums">
              {state.completedCount}
            </p>
          )}
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-[#44575a]">{t.dashboard.inProgressLabel}</p>
          {state.status === 'loading' ? (
            <Skeleton className="mt-2.5 h-8 w-14 rounded-md" />
          ) : (
            <p className="mt-1.5 text-3xl font-semibold text-[#142326] tabular-nums">
              {state.inProgressCount}
            </p>
          )}
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-[#44575a]">{t.dashboard.totalLabel}</p>
          {state.status === 'loading' ? (
            <Skeleton className="mt-2.5 h-8 w-14 rounded-md" />
          ) : (
            <p className="mt-1.5 text-3xl font-semibold text-[#142326] tabular-nums">
              {state.totalCount}
            </p>
          )}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <section
          aria-labelledby="recent-experiments-heading"
          className="rounded-2xl border border-[#e2dfd6] bg-white p-6 lg:col-span-8"
        >
          <div className="flex items-center justify-between gap-4 border-b border-[#e2dfd6] pb-4">
            <h2
              id="recent-experiments-heading"
              className="text-base font-semibold text-[#142326]"
            >
              {t.dashboard.recentTitle}
            </h2>
            <Link
              to="/history"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0d5c57] hover:underline"
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.dashboard.viewHistory}</span>
            </Link>
          </div>

          {state.status === 'loading' ? (
            <div className="mt-5 space-y-3" role="status" aria-label="Loading experiments">
              <Skeleton className="h-16 w-full rounded-xl" />
              <Skeleton className="h-16 w-full rounded-xl" />
              <Skeleton className="h-16 w-full rounded-xl" />
            </div>
          ) : state.recent.length === 0 ? (
            <div className="mt-6 flex flex-col items-start gap-3 rounded-xl bg-[#f6f5f0] p-6">
              <FlaskConical className="h-6 w-6 text-[#0d5c57]" aria-hidden="true" />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-[#142326]">
                  {t.dashboard.emptyRecentTitle}
                </h3>
                <p className="max-w-[55ch] text-sm leading-relaxed text-[#44575a]">
                  {t.dashboard.emptyRecentBody}
                </p>
              </div>
              <Link
                to="/experiments/new"
                className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-[#0d5c57] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#094642]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.dashboard.newExperiment}</span>
              </Link>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-[#e2dfd6]">
              {state.recent.map((exp) => (
                <li
                  key={exp.id}
                  className="flex flex-col gap-2 py-4 first:pt-2 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <Link
                      to={`/experiments/${exp.id}`}
                      className="block truncate text-sm font-semibold text-[#142326] hover:text-[#0d5c57] hover:underline"
                    >
                      {exp.title}
                    </Link>
                    <p className="text-xs text-[#44575a]">
                      {exp.subject} · {exp.educationLevel} · {exp.concept}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#44575a]">
                    <span className="tabular-nums">
                      {t.dashboard.explanationsCount.replace(
                        '{count}',
                        String(exp.explanationCount ?? 0)
                      )}
                    </span>
                    <StatusBadge status={exp.status} />
                    <span className="tabular-nums">
                      {t.dashboard.updatedAt.replace(
                        '{date}',
                        formatDate(exp.updatedAt, locale)
                      )}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-6 lg:col-span-4">
          <section
            aria-labelledby="best-explanations-heading"
            className="rounded-2xl border border-[#e2dfd6] bg-white p-6"
          >
            <div className="flex items-center gap-2 border-b border-[#e2dfd6] pb-3.5">
              <Award className="h-4 w-4 text-[#9e5418]" aria-hidden="true" />
              <h2
                id="best-explanations-heading"
                className="text-base font-semibold text-[#142326]"
              >
                {t.dashboard.bestTitle}
              </h2>
            </div>

            <div className="mt-4 space-y-1.5">
              <p className="text-sm font-medium text-[#142326]">{t.dashboard.bestEmptyTitle}</p>
              <p className="text-xs leading-relaxed text-[#44575a]">{t.dashboard.bestEmptyBody}</p>
            </div>
          </section>

          <section
            aria-labelledby="teacher-profile-heading"
            className="rounded-2xl border border-[#e2dfd6] bg-white p-6"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#e2dfd6] pb-3.5">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-[#0d5c57]" aria-hidden="true" />
                <h2
                  id="teacher-profile-heading"
                  className="text-base font-semibold text-[#142326]"
                >
                  {t.dashboard.profileCardTitle}
                </h2>
              </div>
              <Link
                to="/profile"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0d5c57] hover:underline"
              >
                <UserCog className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.dashboard.editProfile}</span>
              </Link>
            </div>

            {user ? (
              <dl className="mt-4 space-y-2.5 text-sm">
                <div>
                  <dt className="text-xs text-[#5f7174]">{t.auth.fields.subject}</dt>
                  <dd className="font-medium text-[#142326]">{user.subject}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#5f7174]">{t.auth.fields.specialization}</dt>
                  <dd className="font-medium text-[#142326]">{user.specialization}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#5f7174]">{t.auth.fields.educationLevel}</dt>
                  <dd className="font-medium text-[#142326]">{user.educationLevel}</dd>
                </div>
              </dl>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}
