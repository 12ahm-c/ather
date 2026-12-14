import { useCallback, useEffect, useState } from 'react';
import {
  Copy,
  FlaskConical,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { experimentsApi } from '../api/experiments.api.js';
import { mapApiErrorMessage } from '../api/client.js';
import { AlertBanner } from '../components/AlertBanner.jsx';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { Skeleton } from '../components/Skeleton.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { getExperimentDestination } from '../utils/experimentNavigation.js';

const STATUS_OPTIONS = [
  'Draft',
  'Ready',
  'Initializing',
  'Simulating',
  'Assessing',
  'Analyzing',
  'Completed',
  'Failed',
];

function formatDate(isoString, locale) {
  try {
    return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-SA' : 'en-US', {
      dateStyle: 'medium',
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}

export function ExperimentHistoryPage() {
  const { t, locale } = useLocale();
  const navigate = useNavigate();

  const [draftFilters, setDraftFilters] = useState({
    search: '',
    status: '',
    subject: '',
    educationLevel: '',
    sort: 'updatedAt:desc',
  });
  const [appliedFilters, setAppliedFilters] = useState({
    search: '',
    status: '',
    subject: '',
    educationLevel: '',
    sort: 'updatedAt:desc',
    page: 1,
  });

  const [state, setState] = useState({
    status: 'loading', // 'loading' | 'ready' | 'error'
    items: [],
    meta: { page: 1, limit: 10, total: 0 },
    error: '',
  });
  const [actionError, setActionError] = useState('');
  const [pendingAction, setPendingAction] = useState(null); // { type: 'copy' | 'delete', experiment }
  const [busy, setBusy] = useState(false);

  const loadHistory = useCallback(async () => {
    setState((prev) => ({ ...prev, status: 'loading', error: '' }));
    const [sortBy, sortOrder] = appliedFilters.sort.split(':');
    const params = {
      page: appliedFilters.page,
      limit: 10,
      sortBy,
      sortOrder,
    };
    if (appliedFilters.search.trim()) params.search = appliedFilters.search.trim();
    if (appliedFilters.status) params.status = appliedFilters.status;
    if (appliedFilters.subject.trim()) params.subject = appliedFilters.subject.trim();
    if (appliedFilters.educationLevel.trim()) {
      params.educationLevel = appliedFilters.educationLevel.trim();
    }

    try {
      const res = await experimentsApi.list(params);
      setState({
        status: 'ready',
        items: res.items,
        meta: res.meta,
        error: '',
      });
    } catch (error) {
      setState((prev) => ({
        ...prev,
        status: 'error',
        error: mapApiErrorMessage(error, t),
      }));
    }
  }, [appliedFilters, t]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const hasActiveFilters = Boolean(
    appliedFilters.search.trim() ||
      appliedFilters.status ||
      appliedFilters.subject.trim() ||
      appliedFilters.educationLevel.trim()
  );

  function handleApplyFilters(event) {
    event.preventDefault();
    setAppliedFilters({ ...draftFilters, page: 1 });
  }

  function handleResetFilters() {
    const clean = {
      search: '',
      status: '',
      subject: '',
      educationLevel: '',
      sort: 'updatedAt:desc',
    };
    setDraftFilters(clean);
    setAppliedFilters({ ...clean, page: 1 });
  }

  async function handleConfirmAction() {
    if (!pendingAction) return;
    setBusy(true);
    setActionError('');
    try {
      if (pendingAction.type === 'copy') {
        const copied = await experimentsApi.copy(pendingAction.experiment.id);
        setPendingAction(null);
        navigate(getExperimentDestination(copied));
        return;
      }
      if (pendingAction.type === 'delete') {
        await experimentsApi.remove(pendingAction.experiment.id);
        setPendingAction(null);
        await loadHistory();
      }
    } catch (error) {
      setActionError(mapApiErrorMessage(error, t));
      setPendingAction(null);
    } finally {
      setBusy(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil((state.meta.total ?? 0) / (state.meta.limit || 10)));

  return (
    <div className="experiment-history-page">
      <div className="flex flex-col gap-4 border-b border-[#e2dfd6] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-semibold text-[#142326] sm:text-3xl">
            {t.history.title}
          </h1>
          <p className="text-sm text-[#44575a]">{t.history.subtitle}</p>
        </div>

        <Link
          to="/experiments/new"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#0d5c57] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#094642]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{t.dashboard.newExperiment}</span>
        </Link>
      </div>

      <form
        onSubmit={handleApplyFilters}
        className="grid gap-3 rounded-2xl border border-[#e2dfd6] bg-white p-4 sm:grid-cols-2 lg:grid-cols-6"
      >
        <div className="relative lg:col-span-2">
          <Search
            className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-[#5f7174]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={draftFilters.search}
            onChange={(e) => setDraftFilters((prev) => ({ ...prev, search: e.target.value }))}
            placeholder={t.history.searchPlaceholder}
            aria-label={t.history.searchPlaceholder}
            className="w-full rounded-lg border border-[#c9c4b8] bg-white py-2 ps-9 pe-3 text-sm text-[#142326] placeholder:text-[#5f7174] focus:border-[#0d5c57]"
          />
        </div>

        <select
          value={draftFilters.status}
          onChange={(e) => setDraftFilters((prev) => ({ ...prev, status: e.target.value }))}
          aria-label={t.history.statusFilterLabel}
          className="rounded-lg border border-[#c9c4b8] bg-white px-3 py-2 text-sm text-[#142326] focus:border-[#0d5c57]"
        >
          <option value="">{t.history.allStatuses}</option>
          {STATUS_OPTIONS.map((status) => (
            <option key={status} value={status}>
              {t.statuses[status] ?? status}
            </option>
          ))}
        </select>

        <input
          type="text"
          value={draftFilters.subject}
          onChange={(e) => setDraftFilters((prev) => ({ ...prev, subject: e.target.value }))}
          placeholder={t.history.subjectFilterPlaceholder}
          aria-label={t.history.subjectFilterPlaceholder}
          className="rounded-lg border border-[#c9c4b8] bg-white px-3 py-2 text-sm text-[#142326] placeholder:text-[#5f7174] focus:border-[#0d5c57]"
        />

        <select
          value={draftFilters.sort}
          onChange={(e) => setDraftFilters((prev) => ({ ...prev, sort: e.target.value }))}
          aria-label={t.history.sortLabel}
          className="rounded-lg border border-[#c9c4b8] bg-white px-3 py-2 text-sm text-[#142326] focus:border-[#0d5c57]"
        >
          <option value="updatedAt:desc">{t.history.sortUpdatedDesc}</option>
          <option value="createdAt:desc">{t.history.sortCreatedDesc}</option>
          <option value="updatedAt:asc">{t.history.sortUpdatedAsc}</option>
        </select>

        <div className="flex items-center gap-2">
          <button
            type="submit"
            className="flex-1 rounded-lg bg-[#0d5c57] px-3 py-2 text-sm font-semibold text-white hover:bg-[#094642]"
          >
            {t.history.applyFilters}
          </button>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={handleResetFilters}
              className="rounded-lg border border-[#c9c4b8] bg-white px-3 py-2 text-sm font-medium text-[#142326] hover:bg-[#f6f5f0]"
            >
              {t.history.resetFilters}
            </button>
          ) : null}
        </div>
      </form>

      {actionError ? <AlertBanner variant="error">{actionError}</AlertBanner> : null}

      {state.status === 'error' ? (
        <AlertBanner
          variant="error"
          title={t.history.loadError}
          action={
            <button
              type="button"
              onClick={loadHistory}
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

      <section className="rounded-2xl border border-[#e2dfd6] bg-white p-6">
        {state.status === 'loading' ? (
          <div className="space-y-3" role="status" aria-label="Loading history">
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
          </div>
        ) : state.items.length === 0 ? (
          <div className="flex flex-col items-start gap-3 rounded-xl bg-[#f6f5f0] p-6">
            <FlaskConical className="h-6 w-6 text-[#0d5c57]" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-[#142326]">
                {hasActiveFilters ? t.history.noResultsTitle : t.history.emptyTitle}
              </h2>
              <p className="max-w-[55ch] text-sm text-[#44575a]">
                {hasActiveFilters ? t.history.noResultsBody : t.history.emptyBody}
              </p>
            </div>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="rounded-lg border border-[#c9c4b8] bg-white px-3.5 py-2 text-xs font-semibold text-[#142326] hover:bg-[#eeece4]"
              >
                {t.history.resetFilters}
              </button>
            ) : (
              <Link
                to="/experiments/new"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0d5c57] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#094642]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.dashboard.newExperiment}</span>
              </Link>
            )}
          </div>
        ) : (
          <>
            <ul className="divide-y divide-[#e2dfd6]">
              {state.items.map((exp) => {
                const canDelete = exp.status === 'Draft' && exp.lastRunAt === null;
                return (
                  <li
                    key={exp.id}
                    className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 lg:flex-row lg:items-center lg:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <Link
                          to={getExperimentDestination(exp)}
                          className="truncate text-sm font-semibold text-[#142326] hover:text-[#0d5c57] hover:underline"
                        >
                          {exp.title}
                        </Link>
                        <StatusBadge status={exp.status} />
                      </div>
                      <p className="text-xs text-[#44575a]">
                        {exp.subject} · {exp.educationLevel} · {exp.concept} ·{' '}
                        <span className="tabular-nums">
                          {t.dashboard.explanationsCount.replace(
                            '{count}',
                            String(exp.explanationCount ?? 0)
                          )}
                        </span>{' '}
                        ·{' '}
                        <span className="tabular-nums">
                          {t.dashboard.updatedAt.replace(
                            '{date}',
                            formatDate(exp.updatedAt, locale)
                          )}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {exp.latestCompletedRunId ? (
                        <Link
                          to={`/runs/${exp.latestCompletedRunId}/results`}
                          className="rounded-lg bg-[#0d5c57] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#094642]"
                        >
                          {t.reports.viewReportAction}
                        </Link>
                      ) : exp.latestRunId ? (
                        <Link
                          to={`/runs/${exp.latestRunId}`}
                          className="rounded-lg border border-[#0d5c57] bg-white px-3 py-1.5 text-xs font-semibold text-[#0d5c57] hover:bg-[#e6f2f0]"
                        >
                          {t.reports.viewStatusAction}
                        </Link>
                      ) : null}
                      <Link
                        to={getExperimentDestination(exp)}
                        className="rounded-lg border border-[#c9c4b8] bg-white px-3 py-1.5 text-xs font-semibold text-[#142326] hover:bg-[#f6f5f0]"
                      >
                        {exp.status === 'Draft'
                          ? t.history.continueDraft
                          : t.history.openExperiment}
                      </Link>
                      <button
                        type="button"
                        onClick={() => setPendingAction({ type: 'copy', experiment: exp })}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#e2dfd6] bg-white px-3 py-1.5 text-xs font-medium text-[#142326] hover:bg-[#f6f5f0]"
                      >
                        <Copy className="h-3.5 w-3.5 text-[#44575a]" aria-hidden="true" />
                        <span>{t.history.copyAction}</span>
                      </button>
                      <button
                        type="button"
                        disabled={!canDelete}
                        title={!canDelete ? t.experiments.details.deleteDisabledHint : undefined}
                        onClick={() => setPendingAction({ type: 'delete', experiment: exp })}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#e8b8b5] bg-white px-3 py-1.5 text-xs font-medium text-[#b3322c] hover:bg-[#fdeceb] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t.history.deleteAction}</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            {totalPages > 1 ? (
              <div className="mt-6 flex items-center justify-between border-t border-[#e2dfd6] pt-4 text-xs text-[#44575a]">
                <span className="tabular-nums">
                  {t.history.pageIndicator
                    .replace('{page}', String(appliedFilters.page))
                    .replace('{totalPages}', String(totalPages))}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={appliedFilters.page <= 1}
                    onClick={() =>
                      setAppliedFilters((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))
                    }
                    className="rounded-lg border border-[#c9c4b8] bg-white px-3 py-1.5 font-medium text-[#142326] hover:bg-[#f6f5f0] disabled:opacity-45"
                  >
                    {t.history.previousPage}
                  </button>
                  <button
                    type="button"
                    disabled={appliedFilters.page >= totalPages}
                    onClick={() =>
                      setAppliedFilters((prev) => ({
                        ...prev,
                        page: Math.min(totalPages, prev.page + 1),
                      }))
                    }
                    className="rounded-lg border border-[#c9c4b8] bg-white px-3 py-1.5 font-medium text-[#142326] hover:bg-[#f6f5f0] disabled:opacity-45"
                  >
                    {t.history.nextPage}
                  </button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </section>

      <ConfirmDialog
        open={pendingAction?.type === 'copy'}
        title={t.experiments.details.copyConfirmTitle}
        description={t.experiments.details.copyConfirmBody}
        confirmLabel={busy ? t.experiments.details.copying : t.experiments.details.copyExperiment}
        cancelLabel={t.experiments.cancel}
        busy={busy}
        onConfirm={handleConfirmAction}
        onCancel={() => setPendingAction(null)}
      />

      <ConfirmDialog
        open={pendingAction?.type === 'delete'}
        title={t.experiments.details.deleteConfirmTitle}
        description={t.experiments.details.deleteConfirmBody}
        confirmLabel={
          busy ? t.experiments.details.deleting : t.experiments.details.deleteExperiment
        }
        cancelLabel={t.experiments.cancel}
        destructive
        busy={busy}
        onConfirm={handleConfirmAction}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
}
