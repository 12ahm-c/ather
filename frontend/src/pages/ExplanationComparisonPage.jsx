import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { reportsApi } from '../api/reports.api.js';
import { ApiError, mapApiErrorMessage } from '../api/client.js';
import { AlertBanner } from '../components/AlertBanner.jsx';
import { ReportShell } from '../components/ReportShell.jsx';
import { ScoreComparisonChart } from '../components/ScoreComparisonChart.jsx';
import { Skeleton } from '../components/Skeleton.jsx';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { NotFoundPage } from './NotFoundPage.jsx';

function DetailList({ title, items, emptyText }) {
  return (
    <div>
      <h4 className="text-xs font-semibold text-[#44575a]">{title}</h4>
      {items && items.length > 0 ? (
        <ul className="mt-1.5 list-disc space-y-1 ps-4 text-sm text-[#2c3e41]">
          {items.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-xs text-[#6d7d80]">{emptyText}</p>
      )}
    </div>
  );
}

export function ExplanationComparisonPage() {
  const { runId } = useParams();
  const { t } = useLocale();

  const [state, setState] = useState({
    status: 'loading',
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
      setState({ status: 'error', report: null, error: mapApiErrorMessage(error, t) });
    }
  }, [runId, t]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  if (state.status === 'not_found') return <NotFoundPage />;
  if (state.status === 'not_complete') {
    return (
      <div className="mx-auto max-w-2xl">
        <AlertBanner variant="info" title={t.reports.notCompleteTitle}>
          <p>{t.reports.notCompleteBody}</p>
          <div className="mt-3">
            <Link
              to={`/runs/${runId}`}
              className="inline-flex items-center rounded-lg bg-[#0d5c57] px-3.5 py-2 text-xs font-semibold text-white"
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
    );
  }
  if (state.status === 'loading' || !state.report) {
    return <Skeleton className="h-80 w-full rounded-2xl" />;
  }

  const { report } = state;
  const compMap = new Map(
    (report.explanationComparisons ?? []).map((c) => [c.explanationId, c])
  );

  return (
    <ReportShell report={report}>
      <ScoreComparisonChart comparisons={report.explanationComparisons} />

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#142326]">
          {t.reports.explanationDetails.heading}
        </h2>

        <div className="grid gap-5">
          {(report.explanationAnalyses ?? []).map((analysis) => {
            const metrics = compMap.get(analysis.explanationId);
            return (
              <article
                key={analysis.explanationId}
                className="space-y-4 rounded-2xl border border-[#e2dfd6] bg-white p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ebe8e0] pb-3">
                  <h3 className="text-base font-semibold text-[#142326]">{analysis.title}</h3>
                  {metrics ? (
                    <span className="rounded-full bg-[#e6f2f0] px-3 py-0.5 text-xs font-semibold text-[#0b4743] tabular-nums">
                      {t.reports.metrics.overall}: {metrics.overallPerformance}/100
                    </span>
                  ) : null}
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <DetailList
                    title={t.reports.explanationDetails.strengths}
                    items={analysis.strengths}
                    emptyText={t.reports.explanationDetails.noneRecorded}
                  />
                  <DetailList
                    title={t.reports.explanationDetails.weaknesses}
                    items={analysis.weaknesses}
                    emptyText={t.reports.explanationDetails.noneRecorded}
                  />
                  <DetailList
                    title={t.reports.explanationDetails.supportingElements}
                    items={analysis.supportingElements}
                    emptyText={t.reports.explanationDetails.noneRecorded}
                  />
                  <DetailList
                    title={t.reports.explanationDetails.difficultyElements}
                    items={analysis.difficultyElements}
                    emptyText={t.reports.explanationDetails.noneRecorded}
                  />
                  <DetailList
                    title={t.reports.explanationDetails.misconceptions}
                    items={analysis.resultingMisconceptions}
                    emptyText={t.reports.explanationDetails.noneRecorded}
                  />
                  <div className="space-y-3">
                    <DetailList
                      title={t.reports.explanationDetails.benefitedProfiles}
                      items={analysis.benefitedLearnerProfiles}
                      emptyText={t.reports.explanationDetails.noneRecorded}
                    />
                    <DetailList
                      title={t.reports.explanationDetails.strugglingProfiles}
                      items={analysis.strugglingLearnerProfiles}
                      emptyText={t.reports.explanationDetails.noneRecorded}
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </ReportShell>
  );
}
