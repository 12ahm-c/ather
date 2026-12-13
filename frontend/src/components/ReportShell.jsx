import { ArrowLeft, ArrowRight, BarChart3, Award, Sparkles, Users } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { SimulationCaveatBanner } from './SimulationCaveatBanner.jsx';

export function ReportShell({ report, children }) {
  const { t, dir, locale } = useLocale();
  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;
  const firstLearnerId = report?.learnerComparisons?.[0]?.learnerId ?? '';

  const formattedDate = report?.generatedAt
    ? new Intl.DateTimeFormat(locale === 'ar' ? 'ar-SA' : 'en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(report.generatedAt))
    : '—';

  const tabs = [
    {
      to: `/runs/${report.runId}/results`,
      label: t.reports.tabs.dashboard,
      Icon: Award,
    },
    {
      to: `/runs/${report.runId}/comparison`,
      label: t.reports.tabs.comparison,
      Icon: BarChart3,
    },
    {
      to: firstLearnerId
        ? `/runs/${report.runId}/learners/${firstLearnerId}`
        : `/runs/${report.runId}/learners`,
      label: t.reports.tabs.learners,
      Icon: Users,
    },
    {
      to: `/runs/${report.runId}/recommendations`,
      label: t.reports.tabs.recommendations,
      Icon: Sparkles,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-[#e2dfd6] pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            to={`/experiments/${report.experimentId}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0d5c57] hover:underline"
          >
            <BackIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.experiments.backToDetails}</span>
          </Link>

          <span className="rounded-full border border-[#b7dec9] bg-[#e8f5ee] px-3 py-0.5 text-xs font-semibold text-[#114a30] tabular-nums">
            {t.reports.runBadge.replace('{number}', String(report.runNumber))}
          </span>
        </div>

        <div className="space-y-1">
          <h1 className="font-display text-2xl font-semibold text-[#142326] sm:text-3xl">
            {report.experimentTitle}
          </h1>
          <p className="text-sm text-[#44575a]">
            {report.subject} · {report.educationLevel} · {report.concept}
          </p>
          <p className="text-xs text-[#5f7174]">
            {t.reports.generatedAt.replace('{date}', formattedDate)}
          </p>
        </div>

        <nav aria-label="Report sections" className="flex flex-wrap gap-2 pt-1">
          {tabs.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm font-medium transition ${
                  isActive
                    ? 'border-[#0d5c57] bg-[#0d5c57] text-white'
                    : 'border-[#d8d3c8] bg-white text-[#2c3e41] hover:bg-[#f6f5f0]'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <SimulationCaveatBanner caveat={report.scientificCaveat} />

      {children}
    </div>
  );
}
