import { useCallback, useEffect, useState } from 'react';
import { Award, CheckCircle2, Lightbulb, RefreshCw } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { reportsApi } from '../api/reports.api.js';
import { ApiError, mapApiErrorMessage } from '../api/client.js';
import { AlertBanner } from '../components/AlertBanner.jsx';
import { ReportShell } from '../components/ReportShell.jsx';
import { ScoreComparisonChart } from '../components/ScoreComparisonChart.jsx';
import { Skeleton } from '../components/Skeleton.jsx';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { NotFoundPage } from './NotFoundPage.jsx';

export function ResultsDashboardPage() {
  const { runId } = useParams();
  const { t } = useLocale();

  const [state, setState] = useState({
    status: 'loading', // 'loading' | 'ready' | 'not_complete' | 'not_found' | 'error'
    report: null,
    error: '',
  });

  const loadReport = useCallback(async () => {
    setState({ status: 'loading', report: null, error: '' });
    try {
      const report = await reportsApi.getReport(runId);
      setState({ status: 'ready', report, error: '' });
    } catch (error) {
      if (error instanceof ApiError && (error.status === 404 || error.status === 400)) {
        setState({ status: 'not_found', report: null, error: '' });
        return;
      }
      if (error instanceof ApiError && error.code === 'RUN_NOT_COMPLETE') {
        setState({ status: 'not_complete', report: null, error: '' });
        return;
      }
      setState({
        status: 'error',
        report: null,
        error: mapApiErrorMessage(error, t),
      });
    }
  }, [runId, t]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  if (state.status === 'not_found') {
    return <NotFoundPage />;
  }

  if (state.status === 'not_complete') {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <AlertBanner variant="info" title={t.reports.notCompleteTitle}>
          <p>{t.reports.notCompleteBody}</p>
          <div className="mt-3">
            <Link
              to={`/runs/${runId}`}
              className="inline-flex items-center rounded-lg bg-[#0d5c57] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#094743]"
            >
              {t.reports.backToProcessing}
            </Link>
          </div>
        </AlertBanner>
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <div className="mx-auto max-w-2xl">
        <AlertBanner
          variant="error"
          title={t.reports.loadError}
          action={
            <button
              type="button"
              onClick={loadReport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#d69894] bg-white px-3 py-1.5 text-xs font-semibold text-[#7a1f1b]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.dashboard.retry}</span>
            </button>
          }
        >
          <p>{state.error}</p>
        </AlertBanner>
      </div>
    );
  }

  if (state.status === 'loading' || !state.report) {
    return <Skeleton className="h-80 w-full rounded-2xl" />;
  }

  const { report } = state;
  const summary = report.overallResults;

  return (
    <ReportShell report={report}>
      {/* Overall Summary KPI Strip */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl border border-[#e2dfd6] bg-white p-4">
          <p className="text-xs font-medium text-[#5f7174]">
            {t.reports.summary.explanationsTested}
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-[#142326] tabular-nums">
            {summary.explanationsTested}
          </p>
        </div>

        <div className="rounded-2xl border border-[#e2dfd6] bg-white p-4">
          <p className="text-xs font-medium text-[#5f7174]">
            {t.reports.summary.learnersParticipated}
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-[#142326] tabular-nums">
            {summary.learnersParticipated}
          </p>
        </div>

        <div className="rounded-2xl border border-[#b7dec9] bg-[#eef8f2] p-4 sm:col-span-2 lg:col-span-1">
          <p className="flex items-center gap-1 text-xs font-medium text-[#114a30]">
            <Award className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t.reports.summary.bestExplanation}</span>
          </p>
          <p className="mt-1 text-sm font-semibold text-[#114a30]">
            {summary.bestExplanationTitle || '—'}
          </p>
          <p className="mt-0.5 text-xs font-semibold text-[#114a30] tabular-nums">
            {summary.bestExplanationOverallScore}/100
          </p>
        </div>

        <div className="rounded-2xl border border-[#e2dfd6] bg-white p-4">
          <p className="text-xs font-medium text-[#5f7174]">
            {t.reports.summary.avgUnderstanding}
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-[#0d5c57] tabular-nums">
            {summary.averageUnderstandingScore}/100
          </p>
        </div>

        <div className="rounded-2xl border border-[#e2dfd6] bg-white p-4">
          <p className="text-xs font-medium text-[#5f7174]">
            {t.reports.summary.avgApplication}
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-[#0d5c57] tabular-nums">
            {summary.averageApplicationScore}/100
          </p>
        </div>
      </section>

      {/* Key Findings */}
      <section className="rounded-2xl border border-[#e2dfd6] bg-white p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-base font-semibold text-[#142326]">
          <CheckCircle2 className="h-4 w-4 text-[#0d5c57]" aria-hidden="true" />
          <span>{t.reports.summary.keyFindings}</span>
        </h2>
        <ul className="mt-3 list-disc space-y-2 ps-5 text-sm leading-relaxed text-[#2c3e41]">
          {(summary.keyFindings ?? []).map((finding, idx) => (
            <li key={idx}>{finding}</li>
          ))}
        </ul>
      </section>

      {/* Visual + Tabular Explanation Comparison */}
      <ScoreComparisonChart comparisons={report.explanationComparisons} />

      {/* Grounded Interpretation & Overall Strengths/Weaknesses */}
      <section className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#e2dfd6] bg-white p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#142326]">
            <Lightbulb className="h-4 w-4 text-[#8a5a19]" aria-hidden="true" />
            <span>{t.reports.summary.insightsHeading}</span>
          </h2>
          <ul className="mt-3 list-disc space-y-2 ps-5 text-sm leading-relaxed text-[#2c3e41]">
            {(report.insights ?? []).map((insight, idx) => (
              <li key={idx}>{insight}</li>
            ))}
          </ul>
        </div>

        <div className="space-y-4 rounded-2xl border border-[#e2dfd6] bg-white p-5 sm:p-6">
          <div>
            <h2 className="text-sm font-semibold text-[#114a30]">
              {t.reports.summary.overallStrengths}
            </h2>
            <ul className="mt-2 list-disc space-y-1.5 ps-5 text-sm text-[#2c3e41]">
              {(report.strengths ?? []).map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
          <div className="border-t border-[#ebe8e0] pt-4">
            <h2 className="text-sm font-semibold text-[#8a231e]">
              {t.reports.summary.overallWeaknesses}
            </h2>
            <ul className="mt-2 list-disc space-y-1.5 ps-5 text-sm text-[#2c3e41]">
              {(report.weaknesses ?? []).map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </ReportShell>
  );
}
