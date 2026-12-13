import { useCallback, useEffect, useState } from 'react';
import { Award, RefreshCw, UserCheck } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { reportsApi } from '../api/reports.api.js';
import { ApiError, mapApiErrorMessage } from '../api/client.js';
import { AlertBanner } from '../components/AlertBanner.jsx';
import { ReportShell } from '../components/ReportShell.jsx';
import { Skeleton } from '../components/Skeleton.jsx';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { NotFoundPage } from './NotFoundPage.jsx';

export function LearnerAnalysisPage() {
  const { runId, learnerId } = useParams();
  const navigate = useNavigate();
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
  const learners = report.learnerComparisons ?? [];
  const selectedLearner =
    learners.find((l) => l.learnerId === learnerId) ?? learners[0] ?? null;

  return (
    <ReportShell report={report}>
      {!selectedLearner ? (
        <AlertBanner variant="info">{t.reports.learnerAnalysis.noLearners}</AlertBanner>
      ) : (
        <div className="space-y-6">
          {/* Learner selector */}
          <section className="rounded-2xl border border-[#e2dfd6] bg-white p-5">
            <label
              htmlFor="learner-select"
              className="block text-xs font-semibold text-[#44575a]"
            >
              {t.reports.learnerAnalysis.selectLearnerLabel}
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              {learners.map((learner) => {
                const active = learner.learnerId === selectedLearner.learnerId;
                return (
                  <button
                    key={learner.learnerId}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      navigate(`/runs/${runId}/learners/${learner.learnerId}`, { replace: true })
                    }
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm font-medium transition ${
                      active
                        ? 'border-[#0d5c57] bg-[#e6f2f0] text-[#0b4743] font-semibold'
                        : 'border-[#d8d3c8] bg-white text-[#2c3e41] hover:bg-[#f6f5f0]'
                    }`}
                  >
                    <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{learner.learnerName}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Selected learner overview */}
          <section className="space-y-5 rounded-2xl border border-[#e2dfd6] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#ebe8e0] pb-4">
              <div>
                <h2 className="text-lg font-semibold text-[#142326]">
                  {selectedLearner.learnerName}
                </h2>
                {selectedLearner.cognitiveProfile ? (
                  <p className="text-sm text-[#44575a]">{selectedLearner.cognitiveProfile}</p>
                ) : null}
              </div>

              <div className="rounded-xl border border-[#b7dec9] bg-[#eef8f2] px-4 py-2.5 text-sm">
                <p className="flex items-center gap-1.5 text-xs font-medium text-[#114a30]">
                  <Award className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.reports.learnerAnalysis.bestExplanationForLearner}</span>
                </p>
                <p className="mt-0.5 font-semibold text-[#114a30]">
                  {selectedLearner.bestExplanationTitle || '—'} ({selectedLearner.bestOverallScore}
                  /100)
                </p>
              </div>
            </div>

            {/* Grounded reason why responses differed */}
            <div className="rounded-xl border border-[#e2dfd6] bg-[#faf9f5] p-4">
              <h3 className="text-xs font-semibold text-[#44575a]">
                {t.reports.learnerAnalysis.differenceExplanation}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#2c3e41]">
                {selectedLearner.differenceExplanation}
              </p>
            </div>

            {/* Per-explanation performance table for this learner */}
            <div className="overflow-x-auto rounded-xl border border-[#e2dfd6]">
              <table className="w-full min-w-[520px] border-collapse text-start text-sm">
                <caption className="border-b border-[#e2dfd6] bg-[#faf9f5] px-4 py-2.5 text-start text-xs font-semibold text-[#44575a]">
                  {t.reports.learnerAnalysis.outcomesHeading}
                </caption>
                <thead>
                  <tr className="border-b border-[#e2dfd6] bg-[#f6f5f0] text-xs font-semibold text-[#44575a]">
                    <th scope="col" className="px-4 py-2.5 text-start">
                      {t.reports.metrics.explanation}
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-start">
                      {t.reports.metrics.understanding}
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-start">
                      {t.reports.metrics.application}
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-start">
                      {t.reports.metrics.transfer}
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-start">
                      {t.reports.metrics.overall}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebe8e0]">
                  {(selectedLearner.outcomesByExplanation ?? []).map((outcome) => (
                    <tr key={outcome.explanationId}>
                      <th scope="row" className="px-4 py-2.5 text-start font-medium text-[#142326]">
                        {outcome.explanationTitle}
                      </th>
                      <td className="px-4 py-2.5 tabular-nums">{outcome.understandingLevel}</td>
                      <td className="px-4 py-2.5 tabular-nums">{outcome.applicationLevel}</td>
                      <td className="px-4 py-2.5 tabular-nums">{outcome.transferLevel}</td>
                      <td className="px-4 py-2.5 font-semibold text-[#0d5c57] tabular-nums">
                        {outcome.overallScore}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Understood, misunderstood, and errors */}
            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-[#ebe8e0] bg-[#faf9f5] p-4">
                <h3 className="text-xs font-semibold text-[#114a30]">
                  {t.reports.learnerAnalysis.understoodConcepts}
                </h3>
                <ul className="mt-2 list-disc space-y-1 ps-4 text-sm text-[#2c3e41]">
                  {(selectedLearner.understoodConcepts ?? []).map((c, idx) => (
                    <li key={idx}>{c}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-[#ebe8e0] bg-[#faf9f5] p-4">
                <h3 className="text-xs font-semibold text-[#7a3f0e]">
                  {t.reports.learnerAnalysis.misunderstoodConcepts}
                </h3>
                <ul className="mt-2 list-disc space-y-1 ps-4 text-sm text-[#2c3e41]">
                  {(selectedLearner.misunderstoodConcepts ?? []).map((c, idx) => (
                    <li key={idx}>{c}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-[#ebe8e0] bg-[#faf9f5] p-4">
                <h3 className="text-xs font-semibold text-[#8a231e]">
                  {t.reports.learnerAnalysis.errorsMade}
                </h3>
                <ul className="mt-2 list-disc space-y-1 ps-4 text-sm text-[#2c3e41]">
                  {(selectedLearner.errorsMade ?? []).map((e, idx) => (
                    <li key={idx}>{e}</li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        </div>
      )}
    </ReportShell>
  );
}
