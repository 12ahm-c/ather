import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  FlaskConical,
  LoaderCircle,
  RefreshCw,
  RotateCcw,
  WifiOff,
} from 'lucide-react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { experimentsApi } from '../api/experiments.api.js';
import { runsApi } from '../api/runs.api.js';
import { ApiError, mapApiErrorMessage } from '../api/client.js';
import { AlertBanner } from '../components/AlertBanner.jsx';
import { Skeleton } from '../components/Skeleton.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { NotFoundPage } from './NotFoundPage.jsx';

const ACTIVE_RUN_STATUSES = new Set([
  'Ready',
  'Initializing',
  'Simulating',
  'Assessing',
  'Analyzing',
]);

const PIPELINE_STAGES = [
  'Ready',
  'Initializing',
  'Simulating',
  'Assessing',
  'Analyzing',
  'Completed',
];

const DEFAULT_POLL_INTERVAL_MS = 3000;
const MAX_BACKOFF_MS = 30000;

function getStageVisualState(stageKey, run) {
  const currentIdx = PIPELINE_STAGES.indexOf(run.currentStage);
  const stageIdx = PIPELINE_STAGES.indexOf(stageKey);

  if (run.status === 'Completed') {
    return 'done';
  }
  if (run.status === 'Failed') {
    if (stageIdx < currentIdx) return 'done';
    if (stageIdx === currentIdx) return 'failed';
    return 'pending';
  }
  if (stageIdx < currentIdx) return 'done';
  if (stageIdx === currentIdx) return 'active';
  return 'pending';
}

export function RunStatusPage({ pollIntervalMs = DEFAULT_POLL_INTERVAL_MS }) {
  const { runId } = useParams();
  const location = useLocation();
  const { t, dir, locale } = useLocale();
  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;

  const initialExperimentTitle = location.state?.experimentTitle ?? '';

  const [state, setState] = useState({
    status: 'loading', // 'loading' | 'ready' | 'not_found' | 'error'
    run: null,
    error: '',
  });
  const [experimentTitle, setExperimentTitle] = useState(initialExperimentTitle);
  const [refreshing, setRefreshing] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState('');

  const mountedRef = useRef(true);
  const runRef = useRef(null);
  const pollTimerRef = useRef(null);
  const failureCountRef = useRef(0);
  const fetchedExperimentIdRef = useRef(null);
  const inFlightRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (pollTimerRef.current) {
        clearTimeout(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, []);

  const clearScheduledPoll = useCallback(() => {
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const loadExperimentTitleIfNeeded = useCallback(async (experimentId) => {
    if (!experimentId || fetchedExperimentIdRef.current === experimentId) {
      return;
    }
    fetchedExperimentIdRef.current = experimentId;
    try {
      const exp = await experimentsApi.getById(experimentId);
      if (mountedRef.current && exp?.title) {
        setExperimentTitle(exp.title);
      }
    } catch {
      // Best-effort enrichment only; never block Simulation Processing if experiment lookup fails
    }
  }, []);

  const scheduleNextPoll = useCallback(
    (status, pollFn) => {
      clearScheduledPoll();
      if (!mountedRef.current || !ACTIVE_RUN_STATUSES.has(status)) {
        return;
      }
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      const backoffFactor = 2 ** Math.min(failureCountRef.current, 4);
      const delay = Math.min(pollIntervalMs * backoffFactor, MAX_BACKOFF_MS);
      pollTimerRef.current = setTimeout(() => {
        pollFn({ silent: true, fromPoll: true });
      }, delay);
    },
    [clearScheduledPoll, pollIntervalMs]
  );

  const loadRunStatus = useCallback(
    async ({ silent = false, fromPoll = false } = {}) => {
      if (inFlightRef.current && fromPoll) {
        return;
      }
      inFlightRef.current = true;

      if (!silent) {
        setState((prev) => ({ ...prev, status: 'loading', error: '' }));
      } else {
        setRefreshing(true);
      }

      try {
        const nextRun = await runsApi.getStatus(runId);
        if (!mountedRef.current) {
          return;
        }

        // Guard against empty mock responses on background polls
        if (!nextRun || !nextRun.id) {
          if (runRef.current && ACTIVE_RUN_STATUSES.has(runRef.current.status)) {
            scheduleNextPoll(runRef.current.status, loadRunStatus);
          }
          return;
        }

        failureCountRef.current = 0;
        runRef.current = nextRun;
        setReconnecting(false);
        setState({ status: 'ready', run: nextRun, error: '' });

        if (!initialExperimentTitle && nextRun.experimentId) {
          loadExperimentTitleIfNeeded(nextRun.experimentId);
        }

        if (ACTIVE_RUN_STATUSES.has(nextRun.status)) {
          scheduleNextPoll(nextRun.status, loadRunStatus);
        } else {
          clearScheduledPoll();
        }
      } catch (error) {
        if (!mountedRef.current) {
          return;
        }
        if (error instanceof ApiError && (error.status === 404 || error.status === 400)) {
          clearScheduledPoll();
          setState({ status: 'not_found', run: null, error: '' });
          return;
        }
        if (error instanceof ApiError && error.status === 401) {
          clearScheduledPoll();
          return;
        }

        // If we already have a persisted run loaded, preserve it and enter safe reconnecting state
        if (runRef.current) {
          failureCountRef.current += 1;
          setReconnecting(true);
          if (ACTIVE_RUN_STATUSES.has(runRef.current.status)) {
            scheduleNextPoll(runRef.current.status, loadRunStatus);
          }
        } else {
          setState((prev) => ({
            ...prev,
            status: 'error',
            error: mapApiErrorMessage(error, t),
          }));
        }
      } finally {
        inFlightRef.current = false;
        if (mountedRef.current) {
          setRefreshing(false);
        }
      }
    },
    [
      runId,
      t,
      initialExperimentTitle,
      loadExperimentTitleIfNeeded,
      scheduleNextPoll,
      clearScheduledPoll,
    ]
  );

  // Initial load when runId changes
  useEffect(() => {
    runRef.current = null;
    failureCountRef.current = 0;
    fetchedExperimentIdRef.current = null;
    setRetryError('');
    setReconnecting(false);
    loadRunStatus();
    return () => {
      clearScheduledPoll();
    };
  }, [runId, loadRunStatus, clearScheduledPoll]);

  // Pause polling when tab hidden; refetch immediately on visibility return or network online
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') {
      return undefined;
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        clearScheduledPoll();
      } else if (runRef.current && ACTIVE_RUN_STATUSES.has(runRef.current.status)) {
        loadRunStatus({ silent: true });
      }
    };

    const handleReconnect = () => {
      if (runRef.current && (ACTIVE_RUN_STATUSES.has(runRef.current.status) || reconnecting)) {
        loadRunStatus({ silent: true });
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('online', handleReconnect);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('online', handleReconnect);
    };
  }, [clearScheduledPoll, loadRunStatus, reconnecting]);

  async function handleRetryRun() {
    if (retrying || !state.run) {
      return;
    }
    setRetrying(true);
    setRetryError('');
    try {
      const retriedRun = await runsApi.retryRun(runId);
      if (!mountedRef.current) {
        return;
      }
      failureCountRef.current = 0;
      runRef.current = retriedRun;
      setReconnecting(false);
      setState({ status: 'ready', run: retriedRun, error: '' });
      if (ACTIVE_RUN_STATUSES.has(retriedRun.status)) {
        scheduleNextPoll(retriedRun.status, loadRunStatus);
      }
    } catch (error) {
      if (!mountedRef.current) {
        return;
      }
      setRetryError(mapApiErrorMessage(error, t));
    } finally {
      if (mountedRef.current) {
        setRetrying(false);
      }
    }
  }

  if (state.status === 'not_found') {
    return <NotFoundPage />;
  }

  const run = state.run;
  const isActive = run ? ACTIVE_RUN_STATUSES.has(run.status) : false;
  const isFailed = run?.status === 'Failed';
  const isCompleted = run?.status === 'Completed';
  const stageDescription = run
    ? t.runs.stageDescriptions?.[run.currentStage] ?? ''
    : '';

  const formatDate = (value) =>
    value
      ? new Intl.DateTimeFormat(locale === 'ar' ? 'ar-SA' : 'en-US', {
          dateStyle: 'medium',
          timeStyle: 'short',
        }).format(new Date(value))
      : '—';

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-col gap-4 border-b border-[#e2dfd6] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Link
            to={run ? `/experiments/${run.experimentId}` : '/dashboard'}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0d5c57] hover:underline"
          >
            <BackIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {run ? t.experiments.backToDetails : t.placeholders.backToDashboard}
            </span>
          </Link>
          <h1 className="font-display text-2xl font-semibold text-[#142326] sm:text-3xl">
            {t.runs.pageTitle}
          </h1>
          <p className="text-sm text-[#44575a]">{t.runs.pageSubtitle}</p>
        </div>

        {run ? (
          <button
            type="button"
            disabled={refreshing}
            onClick={() => loadRunStatus({ silent: true })}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#c9c4b8] bg-white px-3.5 py-2 text-sm font-medium text-[#142326] hover:bg-[#f6f5f0] disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 text-[#44575a] ${refreshing ? 'motion-safe:animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{refreshing ? t.runs.refreshing : t.runs.refreshStatus}</span>
          </button>
        ) : null}
      </div>

      {state.status === 'error' ? (
        <AlertBanner
          variant="error"
          title={t.runs.loadError}
          action={
            <button
              type="button"
              onClick={() => loadRunStatus()}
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

      {reconnecting && run ? (
        <AlertBanner
          variant="warning"
          title={t.runs.reconnectingTitle}
          action={
            <button
              type="button"
              onClick={() => loadRunStatus({ silent: true })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#d8b48a] bg-white px-3 py-1.5 text-xs font-semibold text-[#6b3609]"
            >
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.runs.refreshStatus}</span>
            </button>
          }
        >
          <p>{t.runs.reconnectingBody}</p>
        </AlertBanner>
      ) : null}

      {state.status === 'loading' ? (
        <Skeleton className="h-64 w-full rounded-2xl" />
      ) : run ? (
        <section
          aria-live="polite"
          className="space-y-6 rounded-2xl border border-[#e2dfd6] bg-white p-6 sm:p-8"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#e2dfd6] pb-4">
            <div className="space-y-1">
              {experimentTitle ? (
                <p className="text-xs font-medium text-[#5f7174]">
                  {t.runs.experimentLabel}:{' '}
                  <span className="font-semibold text-[#142326]">{experimentTitle}</span>
                </p>
              ) : null}
              <div className="flex items-center gap-2.5">
                <FlaskConical className="h-5 w-5 text-[#0d5c57]" aria-hidden="true" />
                <h2 className="text-base font-semibold text-[#142326] tabular-nums">
                  {t.runs.runNumberLabel}: #{run.runNumber}
                </h2>
              </div>
            </div>
            <StatusBadge status={run.status} />
          </div>

          {/* Factual current stage summary — zero fabricated percentage progress */}
          <div className="rounded-xl border border-[#e2dfd6] bg-[#faf9f5] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#5f7174]">
                {t.runs.stageDescriptionLabel}
              </span>
              <span className="text-xs font-semibold text-[#0d5c57]">
                {t.statuses[run.currentStage] ?? run.currentStage}
              </span>
            </div>
            {stageDescription ? (
              <p className="mt-1.5 text-sm leading-relaxed text-[#2c3e41]">{stageDescription}</p>
            ) : null}
          </div>

          {/* Key persisted run metrics */}
          <dl className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl bg-[#f6f5f0] p-4">
              <dt className="text-xs font-medium text-[#5f7174]">{t.runs.stageLabel}</dt>
              <dd className="mt-1 text-base font-semibold text-[#142326]">
                {t.statuses[run.currentStage] ?? run.currentStage}
              </dd>
            </div>

            <div className="rounded-xl bg-[#f6f5f0] p-4">
              <dt className="text-xs font-medium text-[#5f7174]">{t.runs.startedAtLabel}</dt>
              <dd className="mt-1 text-sm font-semibold text-[#142326] tabular-nums">
                {formatDate(run.startedAt)}
              </dd>
            </div>

            <div className="rounded-xl bg-[#f6f5f0] p-4">
              <dt className="text-xs font-medium text-[#5f7174]">{t.runs.explanationsLabel}</dt>
              <dd className="mt-1 text-2xl font-semibold text-[#142326] tabular-nums">
                {run.explanationCount}
              </dd>
            </div>

            <div className="rounded-xl bg-[#f6f5f0] p-4">
              <dt className="text-xs font-medium text-[#5f7174]">{t.runs.learnersLabel}</dt>
              <dd className="mt-1 text-2xl font-semibold text-[#142326] tabular-nums">
                {run.learnerCount}
              </dd>
            </div>
          </dl>

          {/* Non-color-only stage pipeline */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5f7174]">
              {t.runs.stagePipelineHeading}
            </h3>
            <ol className="grid gap-2 sm:grid-cols-3">
              {PIPELINE_STAGES.map((stageKey) => {
                const visual = getStageVisualState(stageKey, run);
                const styles =
                  visual === 'done'
                    ? 'border-[#b7dec9] bg-[#eef8f2] text-[#114a30]'
                    : visual === 'active'
                      ? 'border-[#0d5c57] bg-[#e6f2f0] text-[#0b4743] font-semibold'
                      : visual === 'failed'
                        ? 'border-[#e8b8b5] bg-[#fdeceb] text-[#8a231e] font-semibold'
                        : 'border-[#e2dfd6] bg-[#faf9f5] text-[#5f7174]';

                return (
                  <li
                    key={stageKey}
                    aria-current={visual === 'active' ? 'step' : undefined}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${styles}`}
                  >
                    {visual === 'done' ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    ) : visual === 'active' ? (
                      <LoaderCircle
                        className="h-4 w-4 shrink-0 motion-safe:animate-spin"
                        aria-hidden="true"
                      />
                    ) : visual === 'failed' ? (
                      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <Circle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>{t.statuses[stageKey] ?? stageKey}</span>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* Failed state with safe error summary & resumable Retry action */}
          {isFailed ? (
            <div className="space-y-3">
              <AlertBanner variant="error" title={t.statuses.Failed}>
                <p>{run.error || t.errors.INTERNAL}</p>
                <p className="mt-1.5 text-xs opacity-90">{t.runs.retrySavedWorkNote}</p>
              </AlertBanner>

              {retryError ? (
                <AlertBanner variant="error" title={t.runs.retryError}>
                  <p>{retryError}</p>
                </AlertBanner>
              ) : null}

              <div>
                <button
                  type="button"
                  disabled={retrying}
                  onClick={handleRetryRun}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0d5c57] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#094743] disabled:opacity-60"
                >
                  <RotateCcw
                    className={`h-4 w-4 ${retrying ? 'motion-safe:animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{retrying ? t.runs.retryingRun : t.runs.retryRun}</span>
                </button>
              </div>
            </div>
          ) : null}

          {isActive ? (
            <AlertBanner variant="info">
              <p>{t.runs.pollingActiveNote}</p>
              <p className="mt-1 text-xs opacity-90">{t.runs.processingGatingNote}</p>
            </AlertBanner>
          ) : null}

          {isCompleted ? (
            <AlertBanner variant="success" title={t.runs.completedNoticeTitle}>
              <p>{t.runs.completedNoticeBody}</p>
              <div className="mt-3">
                <Link
                  to={`/runs/${run.id}/results`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0d5c57] px-4 py-2 text-xs font-semibold text-white hover:bg-[#094743]"
                >
                  {t.runs.viewResultsReport}
                </Link>
              </div>
            </AlertBanner>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
