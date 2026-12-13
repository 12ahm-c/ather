import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { experimentsApi } from '../api/experiments.api.js';
import { learnersApi } from '../api/learners.api.js';
import { ApiError, mapApiErrorMessage } from '../api/client.js';
import { AlertBanner } from '../components/AlertBanner.jsx';
import { LearnerProfileCard } from '../components/LearnerProfileCard.jsx';
import { Skeleton } from '../components/Skeleton.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { NotFoundPage } from './NotFoundPage.jsx';

export function LearnerSelectionPage() {
  const { id } = useParams();
  const { t, dir } = useLocale();
  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;
  const NextIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  const [loadStatus, setLoadStatus] = useState('loading'); // 'loading' | 'ready' | 'not_found' | 'error'
  const [loadError, setLoadError] = useState('');
  const [experiment, setExperiment] = useState(null);

  const [learners, setLearners] = useState([]);
  const [listLoading, setListLoading] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');

  const [selectedIds, setSelectedIds] = useState([]);
  const [saving, setSaving] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [feedback, setFeedback] = useState(null); // { variant, text }

  const [inspectedState, setInspectedState] = useState({
    open: false,
    loading: false,
    learner: null,
    error: '',
  });

  const loadInitial = useCallback(async () => {
    setLoadStatus('loading');
    setLoadError('');
    try {
      const [exp, learnersRes] = await Promise.all([
        experimentsApi.getById(id),
        learnersApi.list({ page: 1, limit: 100 }),
      ]);
      setExperiment(exp);
      setSelectedIds(Array.isArray(exp.selectedLearners) ? [...exp.selectedLearners] : []);
      setLearners(learnersRes.items);
      setAppliedSearch('');
      setSearchInput('');
      setLoadStatus('ready');
    } catch (error) {
      if (error instanceof ApiError && (error.status === 404 || error.status === 400)) {
        setLoadStatus('not_found');
        return;
      }
      setLoadError(mapApiErrorMessage(error, t));
      setLoadStatus('error');
    }
  }, [id, t]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  async function runSearch(queryText) {
    setListLoading(true);
    setFeedback(null);
    try {
      const params = { page: 1, limit: 100 };
      if (queryText.trim()) {
        params.search = queryText.trim();
      }
      const res = await learnersApi.list(params);
      setLearners(res.items);
      setAppliedSearch(queryText.trim());
    } catch (error) {
      setFeedback({ variant: 'error', text: mapApiErrorMessage(error, t) });
    } finally {
      setListLoading(false);
    }
  }

  function handleSearchSubmit(event) {
    event.preventDefault();
    runSearch(searchInput);
  }

  function handleToggle(learnerId) {
    setFeedback(null);
    setSelectedIds((prev) =>
      prev.includes(learnerId) ? prev.filter((item) => item !== learnerId) : [...prev, learnerId]
    );
  }

  async function handleInspect(learnerId) {
    setInspectedState({ open: true, loading: true, learner: null, error: '' });
    try {
      const profile = await learnersApi.getById(learnerId);
      setInspectedState({ open: true, loading: false, learner: profile, error: '' });
    } catch (error) {
      setInspectedState({
        open: true,
        loading: false,
        learner: null,
        error: mapApiErrorMessage(error, t) || t.learners.profileLoadError,
      });
    }
  }

  async function handleSuggestedGroup() {
    if (!experiment || suggesting) return;
    setSuggesting(true);
    setFeedback(null);
    try {
      const suggested = await learnersApi.getSuggestedGroup({
        subject: experiment.subject,
        educationLevel: experiment.educationLevel,
        concept: experiment.concept,
        learningObjectives:
          experiment.learningObjectives?.length > 0
            ? experiment.learningObjectives
            : [experiment.concept],
      });
      if (suggested.length === 0) {
        setFeedback({ variant: 'info', text: t.learners.suggestedEmpty });
      } else {
        setSelectedIds(suggested.map((item) => item.id));
        setFeedback({ variant: 'info', text: t.learners.suggestedApplied });
      }
    } catch (error) {
      setFeedback({ variant: 'error', text: mapApiErrorMessage(error, t) });
    } finally {
      setSuggesting(false);
    }
  }

  async function handleSaveSelection() {
    if (saving) return;
    setSaving(true);
    setFeedback(null);
    try {
      const updated = await experimentsApi.update(id, {
        selectedLearners: selectedIds,
      });
      setExperiment(updated);
      setSelectedIds([...(updated.selectedLearners ?? [])]);
      setFeedback({ variant: 'success', text: t.learners.savedSuccess });
    } catch (error) {
      setFeedback({ variant: 'error', text: mapApiErrorMessage(error, t) });
    } finally {
      setSaving(false);
    }
  }

  if (loadStatus === 'not_found') {
    return <NotFoundPage />;
  }

  return (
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
              {t.learners.pageTitle}
            </h1>
            {experiment ? <StatusBadge status={experiment.status} /> : null}
          </div>

          <p className="max-w-[65ch] text-sm text-[#44575a]">
            {experiment ? `${experiment.title} · ${experiment.concept}` : t.learners.pageSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={suggesting || loadStatus !== 'ready'}
            onClick={handleSuggestedGroup}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#c9c4b8] bg-white px-3.5 py-2 text-sm font-medium text-[#142326] hover:bg-[#f6f5f0] disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4 text-[#9e5418]" aria-hidden="true" />
            <span>{suggesting ? t.learners.suggesting : t.learners.suggestGroup}</span>
          </button>

          <button
            type="button"
            disabled={saving || loadStatus !== 'ready'}
            onClick={handleSaveSelection}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0d5c57] px-4 py-2 text-sm font-semibold text-white hover:bg-[#094642] disabled:opacity-50"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>{saving ? t.learners.savingSelection : t.learners.saveSelection}</span>
          </button>
        </div>
      </div>

      {feedback ? <AlertBanner variant={feedback.variant}>{feedback.text}</AlertBanner> : null}

      {loadStatus === 'error' ? (
        <AlertBanner
          variant="error"
          title={t.learners.loadError}
          action={
            <button
              type="button"
              onClick={loadInitial}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#d69894] bg-white px-3 py-1.5 text-xs font-semibold text-[#7a1f1b]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.dashboard.retry}</span>
            </button>
          }
        >
          <p>{loadError}</p>
        </AlertBanner>
      ) : null}

      {loadStatus === 'loading' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading learners">
          <Skeleton className="h-48 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
        </div>
      ) : loadStatus === 'ready' ? (
        <>
          <div className="flex flex-col gap-3 rounded-2xl border border-[#e2dfd6] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <form onSubmit={handleSearchSubmit} className="flex flex-1 gap-2">
              <div className="relative flex-1 max-w-md">
                <Search
                  className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-[#5f7174]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder={t.learners.searchPlaceholder}
                  aria-label={t.learners.searchPlaceholder}
                  className="w-full rounded-lg border border-[#c9c4b8] bg-white py-2 ps-9 pe-3 text-sm text-[#142326] placeholder:text-[#5f7174] focus:border-[#0d5c57]"
                />
              </div>
              <button
                type="submit"
                disabled={listLoading}
                className="rounded-lg border border-[#c9c4b8] bg-[#f6f5f0] px-3.5 py-2 text-sm font-medium text-[#142326] hover:bg-[#eeece4]"
              >
                {t.learners.searchAction}
              </button>
              {appliedSearch ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    runSearch('');
                  }}
                  className="rounded-lg px-2.5 py-2 text-xs font-medium text-[#44575a] hover:text-[#142326]"
                >
                  {t.learners.clearSearch}
                </button>
              ) : null}
            </form>

            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full bg-[#e6f2f0] px-3 py-1 text-xs font-semibold text-[#0b4743] tabular-nums">
                {t.learners.selectedSummary.replace('{count}', String(selectedIds.length))}
              </span>
              <Link
                to={`/experiments/${id}/review`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0d5c57] hover:underline"
              >
                <span>{t.learners.proceedToReview}</span>
                <NextIcon className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {listLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Skeleton className="h-48 rounded-2xl" />
              <Skeleton className="h-48 rounded-2xl" />
            </div>
          ) : learners.length === 0 ? (
            <section className="rounded-2xl border border-[#e2dfd6] bg-white p-8">
              <div className="flex items-start gap-3">
                <Users className="mt-0.5 h-6 w-6 shrink-0 text-[#0d5c57]" aria-hidden="true" />
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold text-[#142326]">
                    {appliedSearch
                      ? t.learners.noSearchResultsTitle
                      : t.learners.emptyCatalogueTitle}
                  </h2>
                  <p className="max-w-[65ch] text-sm leading-relaxed text-[#44575a]">
                    {appliedSearch
                      ? t.learners.noSearchResultsBody
                      : t.learners.emptyCatalogueBody}
                  </p>
                  {appliedSearch ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchInput('');
                        runSearch('');
                      }}
                      className="mt-2 rounded-lg border border-[#c9c4b8] bg-[#f6f5f0] px-3.5 py-2 text-xs font-semibold text-[#142326] hover:bg-[#eeece4]"
                    >
                      {t.learners.clearSearch}
                    </button>
                  ) : null}
                </div>
              </div>
            </section>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {learners.map((learner) => (
                <LearnerProfileCard
                  key={learner.id}
                  learner={learner}
                  selected={selectedIds.includes(learner.id)}
                  disabled={saving}
                  onToggle={handleToggle}
                  onInspect={handleInspect}
                />
              ))}
            </div>
          )}
        </>
      ) : null}

      {inspectedState.open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#142326]/45 p-4"
          role="presentation"
          onClick={() => setInspectedState({ open: false, loading: false, learner: null, error: '' })}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="learner-profile-dialog-title"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#e2dfd6] bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#e2dfd6] pb-4">
              <div>
                <h2
                  id="learner-profile-dialog-title"
                  className="text-lg font-semibold text-[#142326]"
                >
                  {inspectedState.learner?.name ?? t.learners.profileDetailsTitle}
                </h2>
                <p className="mt-1 text-xs text-[#44575a]">{t.learners.profileReadOnlyNote}</p>
              </div>
              <button
                type="button"
                aria-label={t.learners.closeProfile}
                onClick={() =>
                  setInspectedState({ open: false, loading: false, learner: null, error: '' })
                }
                className="rounded-lg p-1.5 text-[#5f7174] hover:bg-[#eeece4] hover:text-[#142326]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {inspectedState.loading ? (
              <div className="mt-5 space-y-3">
                <Skeleton className="h-5 w-40 rounded-md" />
                <Skeleton className="h-16 w-full rounded-lg" />
                <Skeleton className="h-16 w-full rounded-lg" />
              </div>
            ) : inspectedState.error ? (
              <div className="mt-5">
                <AlertBanner variant="error">{inspectedState.error}</AlertBanner>
              </div>
            ) : inspectedState.learner ? (
              <dl className="mt-5 space-y-4 text-sm">
                {inspectedState.learner.description ? (
                  <p className="leading-relaxed text-[#44575a]">
                    {inspectedState.learner.description}
                  </p>
                ) : null}

                <div>
                  <dt className="text-xs font-semibold text-[#5f7174]">
                    {t.learners.fields.cognitiveProfile}
                  </dt>
                  <dd className="mt-0.5 text-[#142326]">
                    {inspectedState.learner.cognitiveProfile || '—'}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs font-semibold text-[#5f7174]">
                    {t.learners.fields.initialKnowledge}
                  </dt>
                  <dd className="mt-0.5 text-[#142326]">
                    {inspectedState.learner.initialKnowledge || '—'}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs font-semibold text-[#5f7174]">
                    {t.learners.fields.learningBehavior}
                  </dt>
                  <dd className="mt-0.5 text-[#142326]">
                    {inspectedState.learner.learningBehavior || '—'}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs font-semibold text-[#5f7174]">
                    {t.learners.fields.responsePatterns}
                  </dt>
                  <dd className="mt-0.5 text-[#142326]">
                    {inspectedState.learner.responsePatterns || '—'}
                  </dd>
                </div>

                {inspectedState.learner.strengths?.length > 0 ? (
                  <div>
                    <dt className="text-xs font-semibold text-[#5f7174]">
                      {t.learners.fields.strengths}
                    </dt>
                    <dd className="mt-1">
                      <ul className="list-disc space-y-1 ps-5 text-[#142326]">
                        {inspectedState.learner.strengths.map((s, idx) => (
                          <li key={`${s}-${idx}`}>{s}</li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                ) : null}

                {inspectedState.learner.weaknesses?.length > 0 ? (
                  <div>
                    <dt className="text-xs font-semibold text-[#5f7174]">
                      {t.learners.fields.weaknesses}
                    </dt>
                    <dd className="mt-1">
                      <ul className="list-disc space-y-1 ps-5 text-[#142326]">
                        {inspectedState.learner.weaknesses.map((w, idx) => (
                          <li key={`${w}-${idx}`}>{w}</li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                ) : null}

                {inspectedState.learner.commonMisconceptions?.length > 0 ? (
                  <div>
                    <dt className="text-xs font-semibold text-[#5f7174]">
                      {t.learners.fields.commonMisconceptions}
                    </dt>
                    <dd className="mt-1">
                      <ul className="list-disc space-y-1 ps-5 text-[#142326]">
                        {inspectedState.learner.commonMisconceptions.map((m, idx) => (
                          <li key={`${m}-${idx}`}>{m}</li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                ) : null}
              </dl>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
