import { useCallback, useEffect, useState } from 'react';
import { Check, RefreshCw, Sparkles, X } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { aiApi } from '../api/ai.api.js';
import { explanationsApi } from '../api/explanations.api.js';
import { reportsApi } from '../api/reports.api.js';
import { ApiError, mapApiErrorMessage } from '../api/client.js';
import { AlertBanner } from '../components/AlertBanner.jsx';
import { ReportShell } from '../components/ReportShell.jsx';
import { Skeleton } from '../components/Skeleton.jsx';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { NotFoundPage } from './NotFoundPage.jsx';

export function RecommendationsPage() {
  const { runId } = useParams();
  const { t } = useLocale();

  const [state, setState] = useState({
    status: 'loading',
    report: null,
    error: '',
  });
  const [guidanceByExp, setGuidanceByExp] = useState({});
  const [proposingExpId, setProposingExpId] = useState(null);
  const [proposalState, setProposalState] = useState(null); // { explanationId, explanationTitle, proposal }
  const [proposalError, setProposalError] = useState('');
  const [savingApproval, setSavingApproval] = useState(false);
  const [approvedSuccess, setApprovedSuccess] = useState('');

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

  async function handleRequestProposal(explanationId, explanationTitle) {
    setProposingExpId(explanationId);
    setProposalError('');
    setApprovedSuccess('');
    try {
      const proposal = await aiApi.improveExplanation({
        explanationId,
        instruction: guidanceByExp[explanationId] ?? '',
      });
      setProposalState({
        explanationId,
        explanationTitle,
        proposal,
      });
    } catch (error) {
      setProposalError(mapApiErrorMessage(error, t));
    } finally {
      setProposingExpId(null);
    }
  }

  async function handleApproveAndSave() {
    if (!proposalState || savingApproval) return;
    setSavingApproval(true);
    setProposalError('');
    try {
      await explanationsApi.update(proposalState.explanationId, {
        title: proposalState.proposal.title,
        content: proposalState.proposal.content,
        examples: proposalState.proposal.examples ?? [],
        analogies: proposalState.proposal.analogies ?? [],
      });
      setProposalState(null);
      setApprovedSuccess(t.reports.recommendations.approvedSaved);
    } catch (error) {
      setProposalError(mapApiErrorMessage(error, t));
    } finally {
      setSavingApproval(false);
    }
  }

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

  const priorityLabel = (priority) => {
    if (priority === 'high') return t.reports.recommendations.priorityHigh;
    if (priority === 'low') return t.reports.recommendations.priorityLow;
    return t.reports.recommendations.priorityMedium;
  };

  return (
    <ReportShell report={report}>
      <div className="space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-[#142326]">
            {t.reports.recommendations.heading}
          </h2>
          <p className="mt-1 text-sm text-[#44575a]">{t.reports.recommendations.subtitle}</p>
        </div>

        {proposalError ? <AlertBanner variant="error">{proposalError}</AlertBanner> : null}

        {approvedSuccess ? (
          <AlertBanner variant="success">
            <p>{approvedSuccess}</p>
            <div className="mt-2">
              <Link
                to={`/experiments/${report.experimentId}/review`}
                className="inline-flex items-center rounded-lg bg-[#0d5c57] px-3 py-1.5 text-xs font-semibold text-white"
              >
                {t.reports.recommendations.rerunLink}
              </Link>
            </div>
          </AlertBanner>
        ) : null}

        {/* Transient AI proposal preview — requires explicit teacher approval before saving */}
        {proposalState ? (
          <section
            aria-label={t.reports.recommendations.proposalPreviewTitle}
            className="space-y-4 rounded-2xl border-2 border-[#0d5c57] bg-[#f4faf9] p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-base font-semibold text-[#0b4743]">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>{t.reports.recommendations.proposalPreviewTitle}</span>
              </h3>
              <span className="text-xs font-medium text-[#355654]">
                {proposalState.explanationTitle}
              </span>
            </div>

            <AlertBanner variant="info">{t.reports.recommendations.proposalNotice}</AlertBanner>

            <div className="space-y-3 rounded-xl border border-[#d4e4e2] bg-white p-4">
              <p className="text-sm font-semibold text-[#142326]">
                {proposalState.proposal.title}
              </p>
              <p className="whitespace-pre-line text-sm leading-relaxed text-[#2c3e41]">
                {proposalState.proposal.content}
              </p>
              {proposalState.proposal.examples?.length > 0 ? (
                <div>
                  <p className="text-xs font-semibold text-[#44575a]">
                    {t.explanations.fields.examples}
                  </p>
                  <ul className="mt-1 list-disc space-y-1 ps-4 text-xs text-[#2c3e41]">
                    {proposalState.proposal.examples.map((ex, idx) => (
                      <li key={idx}>{ex}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {proposalState.proposal.analogies?.length > 0 ? (
                <div>
                  <p className="text-xs font-semibold text-[#44575a]">
                    {t.explanations.fields.analogies}
                  </p>
                  <ul className="mt-1 list-disc space-y-1 ps-4 text-xs text-[#2c3e41]">
                    {proposalState.proposal.analogies.map((an, idx) => (
                      <li key={idx}>{an}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={savingApproval}
                onClick={handleApproveAndSave}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0d5c57] px-4 py-2 text-sm font-semibold text-white hover:bg-[#094743] disabled:opacity-60"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>
                  {savingApproval
                    ? t.reports.recommendations.savingApproval
                    : t.reports.recommendations.approveAndSave}
                </span>
              </button>
              <button
                type="button"
                disabled={savingApproval}
                onClick={() => setProposalState(null)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#c9c4b8] bg-white px-4 py-2 text-sm font-medium text-[#2c3e41] hover:bg-[#f6f5f0]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                <span>{t.reports.recommendations.discardProposal}</span>
              </button>
            </div>
          </section>
        ) : null}

        {/* Persisted recommendations list */}
        <div className="grid gap-4">
          {(report.recommendations ?? []).map((rec, idx) => (
            <article
              key={`${rec.explanationId ?? 'general'}-${idx}`}
              className="space-y-3 rounded-2xl border border-[#e2dfd6] bg-white p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  {rec.explanationTitle ? (
                    <p className="text-xs font-semibold text-[#0d5c57]">{rec.explanationTitle}</p>
                  ) : null}
                  <h3 className="text-base font-semibold text-[#142326]">{rec.title}</h3>
                </div>
                <span className="rounded-full border border-[#d8d3c8] bg-[#f6f5f0] px-2.5 py-0.5 text-xs font-medium text-[#354649]">
                  {priorityLabel(rec.priority)}
                </span>
              </div>

              <p className="text-sm leading-relaxed text-[#142326]">{rec.action}</p>
              <p className="text-xs leading-relaxed text-[#44575a]">{rec.rationale}</p>

              {rec.targetLearnerProfiles?.length > 0 ? (
                <p className="text-xs text-[#5f7174]">
                  <span className="font-semibold">{t.reports.recommendations.targetProfiles}:</span>{' '}
                  {rec.targetLearnerProfiles.join(', ')}
                </p>
              ) : null}

              {rec.explanationId ? (
                <div className="space-y-2 border-t border-[#ebe8e0] pt-3">
                  <label className="block text-xs font-medium text-[#44575a]">
                    {t.reports.recommendations.guidanceLabel}
                    <input
                      type="text"
                      value={guidanceByExp[rec.explanationId] ?? ''}
                      onChange={(e) =>
                        setGuidanceByExp((prev) => ({
                          ...prev,
                          [rec.explanationId]: e.target.value,
                        }))
                      }
                      placeholder={t.reports.recommendations.guidancePlaceholder}
                      className="mt-1 block w-full rounded-lg border border-[#d0ccc0] bg-white px-3 py-2 text-sm text-[#142326]"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={proposingExpId === rec.explanationId}
                    onClick={() =>
                      handleRequestProposal(rec.explanationId, rec.explanationTitle)
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#0d5c57] bg-white px-3.5 py-2 text-xs font-semibold text-[#0d5c57] hover:bg-[#e6f2f0] disabled:opacity-60"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {proposingExpId === rec.explanationId
                        ? t.reports.recommendations.requestingProposal
                        : t.reports.recommendations.requestProposal}
                    </span>
                  </button>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      </div>
    </ReportShell>
  );
}
