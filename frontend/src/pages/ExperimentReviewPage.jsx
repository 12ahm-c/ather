import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Lightbulb,
  Play,
  RefreshCw,
  ShieldCheck,
  UsersRound,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { experimentsApi } from '../api/experiments.api.js';
import { explanationsApi } from '../api/explanations.api.js';
import { learnersApi } from '../api/learners.api.js';
import { runsApi } from '../api/runs.api.js';
import { ApiError, mapApiErrorMessage } from '../api/client.js';
import { AlertBanner } from '../components/AlertBanner.jsx';
import { Skeleton } from '../components/Skeleton.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { ExperimentStepNav } from '../components/ExperimentStepNav.jsx';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { NotFoundPage } from './NotFoundPage.jsx';

export function ExperimentReviewPage() {
  const { id } = useParams();
  const { t, dir } = useLocale();
  const navigate = useNavigate();
  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;
  const NextIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  const [state, setState] = useState({
    status: 'loading', // 'loading' | 'ready' | 'not_found' | 'error'
    experiment: null,
    explanations: [],
    selectedLearners: [],
    hasUnavailableLearners: false,
    error: '',
  });

  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState('');

  const loadReview = useCallback(async () => {
    setState((prev) => ({ ...prev, status: 'loading', error: '' }));
    try {
      const [experiment, explanationsRes] = await Promise.all([
        experimentsApi.getById(id),
        explanationsApi.listByExperiment(id, {
          page: 1,
          limit: 100,
          sortBy: 'sequence',
          sortOrder: 'asc',
        }),
      ]);

      const learnerIds = Array.isArray(experiment.selectedLearners)
        ? experiment.selectedLearners
        : [];
      const learnerResults = await Promise.allSettled(
        learnerIds.map((learnerId) => learnersApi.getById(learnerId))
      );

      const resolvedLearners = [];
      let unavailable = false;
      for (const result of learnerResults) {
        if (result.status === 'fulfilled') {
          resolvedLearners.push(result.value);
        } else {
          unavailable = true;
        }
      }

      setState({
        status: 'ready',
        experiment,
        explanations: explanationsRes.items,
        selectedLearners: resolvedLearners,
        hasUnavailableLearners: unavailable,
        error: '',
      });
    } catch (error) {
      if (error instanceof ApiError && (error.status === 404 || error.status === 400)) {
        setState((prev) => ({ ...prev, status: 'not_found' }));
        return;
      }
      setState((prev) => ({
        ...prev,
        status: 'error',
        error: mapApiErrorMessage(error, t),
      }));
    }
  }, [id, t]);

  useEffect(() => {
    loadReview();
  }, [loadReview]);

  async function handleStartRun() {
    if (starting) return;
    setStarting(true);
    setStartError('');
    try {
      const run = await runsApi.startRun(id);
      navigate(`/runs/${run.id}`, {
        state: { experimentTitle: state.experiment?.title ?? '' },
      });
    } catch (error) {
      setStartError(mapApiErrorMessage(error, t));
    } finally {
      setStarting(false);
    }
  }

  if (state.status === 'not_found') {
    return <NotFoundPage />;
  }

  const experiment = state.experiment;
  const missingExplanations = state.explanations.length === 0;
  const missingLearners = (experiment?.selectedLearners?.length ?? 0) === 0;
  const isConfigReady =
    !missingExplanations && !missingLearners && !state.hasUnavailableLearners;

  return (
    <div className="experiment-review-shell">
      <aside className="experiment-review-art" aria-hidden="true">
        <span className="review-art-ring review-art-ring-one" />
        <span className="review-art-ring review-art-ring-two" />
        <span className="review-art-ring review-art-three" />
        <span className="review-art-orbit review-art-orbit-book"><BookOpen /></span>
        <span className="review-art-orbit review-art-orbit-users"><UsersRound /></span>
        <span className="review-art-orbit review-art-orbit-gear">⚙</span>
        <span className="review-art-core"><Lightbulb aria-hidden="true" /></span>
      </aside>
      <div className="experiment-review-content">
        <ExperimentStepNav experimentId={id} activeStep={3} className="review-stepper" />
        <header className="review-reference-heading">
          <h1>{t.review.pageTitle}</h1>
        </header>

        {state.status === 'loading' ? (
          <div className="space-y-4" role="status" aria-label="Loading review">
            <Skeleton className="h-48 w-full rounded-2xl" />
            <Skeleton className="h-20 w-full rounded-2xl" />
          </div>
        ) : null}
        {state.status === 'error' ? (
          <AlertBanner variant="error" title={t.review.loadError}>
            <p>{state.error}</p>
            <button type="button" onClick={loadReview} className="mt-2 underline">{t.dashboard.retry}</button>
          </AlertBanner>
        ) : null}
        {startError ? <AlertBanner variant="error">{startError}</AlertBanner> : null}

        {state.status === 'ready' && experiment ? (
          <>
            {!isConfigReady ? (
              <div className="review-readiness-alert" role="alert">
                <AlertCircle aria-hidden="true" />
                <div>
                  <strong>{t.review.readinessHeading}</strong>
                  <ul>
                    {missingExplanations ? <li>{t.review.missingExplanations}</li> : null}
                    {missingLearners ? <li>{t.review.missingLearners}</li> : null}
                    {state.hasUnavailableLearners ? <li>{t.review.unavailableLearners}</li> : null}
                  </ul>
                </div>
              </div>
            ) : null}
            <section className="review-reference-cards" aria-label={t.review.pageTitle}>
              <article className="review-reference-card">
                <div className="review-reference-card-heading">
                  <span><BookOpen aria-hidden="true" /></span><h2>{t.review.conceptCardTitle}</h2>
                  <Link to={`/experiments/${id}/edit`} aria-label={t.experiments.backToDetails}><ChevronRight aria-hidden="true" /></Link>
                </div>
                <p className="review-reference-primary">{experiment.title}</p>
                <p className="review-reference-secondary">{[experiment.subject, experiment.educationLevel].filter(Boolean).join('　·　')}</p>
              </article>
              <article className="review-reference-card">
                <div className="review-reference-card-heading">
                  <span><Play aria-hidden="true" /></span><h2>{t.review.explanationsCardTitle}</h2>
                  <Link to={`/experiments/${id}/explanations`} aria-label={t.review.editExplanations}><ChevronRight aria-hidden="true" /></Link>
                </div>
                <p className="review-reference-primary">{t.review.explanationsReady.replace('{count}', String(state.explanations.length))}</p>
                <p className="review-reference-secondary">{t.review.explanationsSummary.replace('{count}', String(state.explanations.length))}</p>
              </article>
              <article className="review-reference-card">
                <div className="review-reference-card-heading">
                  <span><UsersRound aria-hidden="true" /></span><h2>{t.review.learnersCardTitle}</h2>
                  <Link to={`/experiments/${id}/learners`} aria-label={t.review.editLearners}><ChevronRight aria-hidden="true" /></Link>
                </div>
                <p className="review-reference-primary">{t.review.learnersReady.replace('{count}', String(state.selectedLearners.length))}</p>
                <p className="review-reference-secondary review-selected-names">{state.selectedLearners.map((learner) => learner.name).join(' · ')}</p>
              </article>
            </section>
            <div className="review-reference-notice">
              <ShieldCheck aria-hidden="true" /><p>{t.review.snapshotNotice}</p>
            </div>
            <footer className="review-reference-actions">
              <Link to={`/experiments/${id}/explanations`} className="review-back-button">
                <BackIcon aria-hidden="true" /><span>{t.review.backToEdit}</span>
              </Link>
              <button type="button" className="review-run-button" disabled={starting || !isConfigReady} onClick={handleStartRun}>
                <span>{starting ? t.review.startingRun : t.review.startRun}</span><NextIcon aria-hidden="true" />
              </button>
            </footer>
          </>
        ) : null}
      </div>
      <div className="review-legacy-content" aria-hidden="true">
      <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-[#e2dfd6] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Link
            to={`/experiments/${id}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0d5c57] hover:underline"
          >
            <BackIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.experiments.backToDetails}</span>
          </Link>

          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-semibold text-[#142326] sm:text-3xl">
              {t.review.pageTitle}
            </h1>
            {experiment ? <StatusBadge status={experiment.status} /> : null}
          </div>

          <p className="max-w-[65ch] text-sm text-[#44575a]">{t.review.pageSubtitle}</p>
        </div>

        {experiment ? (
          <button
            type="button"
            disabled={starting}
            onClick={handleStartRun}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#0d5c57] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#094642] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>{starting ? t.review.startingRun : t.review.startRun}</span>
          </button>
        ) : null}
      </div>

      {startError ? <AlertBanner variant="error">{startError}</AlertBanner> : null}

      {state.status === 'error' ? (
        <AlertBanner
          variant="error"
          title={t.review.loadError}
          action={
            <button
              type="button"
              onClick={loadReview}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#d69894] bg-white px-3 py-1.5 text-xs font-semibold text-[#7a1f1b]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.dashboard.retry}</span>
            </button>
          }
        >
          <p>{state.error}</p>
        </AlertBanner>
      ) : null}

      {state.status === 'loading' ? (
        <div className="space-y-4" role="status" aria-label="Loading review">
          <Skeleton className="h-28 w-full rounded-2xl" />
          <Skeleton className="h-56 w-full rounded-2xl" />
        </div>
      ) : experiment ? (
        <>
          <section
            aria-labelledby="readiness-heading"
            className="rounded-2xl border border-[#e2dfd6] bg-white p-5"
          >
            <div className="flex items-start gap-3">
              {isConfigReady ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#1a6844]" aria-hidden="true" />
              ) : (
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#9e5418]" aria-hidden="true" />
              )}
              <div className="space-y-1.5">
                <h2 id="readiness-heading" className="text-sm font-semibold text-[#142326]">
                  {t.review.readinessHeading}
                </h2>
                {isConfigReady ? (
                  <p className="text-sm text-[#44575a]">{t.review.readyMessage}</p>
                ) : (
                  <ul className="list-disc space-y-1 ps-5 text-sm text-[#7a3f0e]">
                    {missingExplanations ? <li>{t.review.missingExplanations}</li> : null}
                    {missingLearners ? <li>{t.review.missingLearners}</li> : null}
                    {state.hasUnavailableLearners ? <li>{t.review.unavailableLearners}</li> : null}
                  </ul>
                )}
              </div>
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-12">
            <section className="space-y-4 rounded-2xl border border-[#e2dfd6] bg-white p-6 lg:col-span-6">
              <div className="flex items-center justify-between gap-2 border-b border-[#e2dfd6] pb-3.5">
                <h2 className="text-base font-semibold text-[#142326]">
                  {t.review.explanationsSummary.replace('{count}', String(state.explanations.length))}
                </h2>
                <Link
                  to={`/experiments/${id}/explanations`}
                  className="text-xs font-semibold text-[#0d5c57] hover:underline"
                >
                  {t.review.editExplanations}
                </Link>
              </div>

              {state.explanations.length === 0 ? (
                <p className="text-sm text-[#44575a]">{t.review.missingExplanations}</p>
              ) : (
                <ul className="divide-y divide-[#e2dfd6]">
                  {state.explanations.map((item) => (
                    <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-[#142326]">
                          {item.title}
                        </p>
                        <span className="shrink-0 rounded-full bg-[#eeece4] px-2 py-0.5 text-[11px] font-medium text-[#354649] tabular-nums">
                          {t.experiments.details.versionBadge.replace(
                            '{version}',
                            String(item.version)
                          )}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-[#44575a]">{item.content}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="space-y-4 rounded-2xl border border-[#e2dfd6] bg-white p-6 lg:col-span-6">
              <div className="flex items-center justify-between gap-2 border-b border-[#e2dfd6] pb-3.5">
                <h2 className="text-base font-semibold text-[#142326]">
                  {t.review.learnersSummary.replace(
                    '{count}',
                    String(state.selectedLearners.length)
                  )}
                </h2>
                <Link
                  to={`/experiments/${id}/learners`}
                  className="text-xs font-semibold text-[#0d5c57] hover:underline"
                >
                  {t.review.editLearners}
                </Link>
              </div>

              {state.selectedLearners.length === 0 ? (
                <p className="text-sm text-[#44575a]">{t.review.missingLearners}</p>
              ) : (
                <ul className="divide-y divide-[#e2dfd6]">
                  {state.selectedLearners.map((learner) => (
                    <li key={learner.id} className="py-3 first:pt-0 last:pb-0">
                      <p className="text-sm font-semibold text-[#142326]">{learner.name}</p>
                      {learner.cognitiveProfile ? (
                        <p className="mt-0.5 text-xs text-[#44575a]">{learner.cognitiveProfile}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div className="flex items-start gap-3 rounded-2xl border border-[#e2dfd6] bg-[#eeece4] px-5 py-4 text-xs text-[#44575a]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0d5c57]" aria-hidden="true" />
            <p className="leading-relaxed">{t.review.snapshotNotice}</p>
          </div>
        </>
      ) : null}
      </div>
      </div>
    </div>
  );
}
