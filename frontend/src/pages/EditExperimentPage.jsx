import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, RefreshCw } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { experimentsApi } from '../api/experiments.api.js';
import { ApiError, mapApiErrorMessage } from '../api/client.js';
import { AlertBanner } from '../components/AlertBanner.jsx';
import { ExperimentForm } from '../components/ExperimentForm.jsx';
import { Skeleton } from '../components/Skeleton.jsx';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { NotFoundPage } from './NotFoundPage.jsx';

export function EditExperimentPage() {
  const { id } = useParams();
  const { t, dir } = useLocale();
  const navigate = useNavigate();
  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;

  const [loadState, setLoadState] = useState('loading'); // 'loading' | 'ready' | 'not_found' | 'error'
  const [experiment, setExperiment] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');
  const [serverFieldErrors, setServerFieldErrors] = useState({});

  const loadExperiment = useCallback(async () => {
    setLoadState('loading');
    setLoadError('');
    try {
      const data = await experimentsApi.getById(id);
      setExperiment(data);
      setLoadState('ready');
    } catch (error) {
      if (error instanceof ApiError && (error.status === 404 || error.status === 400)) {
        setLoadState('not_found');
        return;
      }
      setLoadError(mapApiErrorMessage(error, t));
      setLoadState('error');
    }
  }, [id, t]);

  useEffect(() => {
    loadExperiment();
  }, [loadExperiment]);

  async function handleUpdate(payload) {
    setSubmitting(true);
    setServerError('');
    setServerFieldErrors({});
    try {
      await experimentsApi.update(id, payload);
      navigate(`/experiments/${id}`, { replace: true });
    } catch (error) {
      if (error instanceof ApiError && error.fields) {
        setServerFieldErrors(error.fields);
      }
      setServerError(mapApiErrorMessage(error, t));
    } finally {
      setSubmitting(false);
    }
  }

  if (loadState === 'not_found') {
    return <NotFoundPage />;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-2 border-b border-[#e2dfd6] pb-5">
        <Link
          to={`/experiments/${id}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0d5c57] hover:underline"
        >
          <BackIcon className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.experiments.backToDetails}</span>
        </Link>
        <h1 className="font-display text-2xl font-semibold text-[#142326] sm:text-3xl">
          {t.experiments.editTitle}
        </h1>
        <p className="text-sm leading-relaxed text-[#44575a]">{t.experiments.editSubtitle}</p>
      </div>

      {loadState === 'loading' ? (
        <div
          className="space-y-4 rounded-2xl border border-[#e2dfd6] bg-white p-6"
          role="status"
          aria-label="Loading experiment"
        >
          <Skeleton className="h-11 w-full rounded-lg" />
          <Skeleton className="h-11 w-full rounded-lg" />
          <Skeleton className="h-24 w-full rounded-lg" />
        </div>
      ) : loadState === 'error' ? (
        <AlertBanner
          variant="error"
          title={t.experiments.details.loadError}
          action={
            <button
              type="button"
              onClick={loadExperiment}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#d69894] bg-white px-3 py-1.5 text-xs font-semibold text-[#7a1f1b]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.dashboard.retry}</span>
            </button>
          }
        >
          <p>{loadError}</p>
        </AlertBanner>
      ) : (
        <div className="rounded-2xl border border-[#e2dfd6] bg-white p-6 sm:p-8">
          <ExperimentForm
            initialValues={experiment}
            submitLabel={t.experiments.editSubmit}
            submittingLabel={t.experiments.editSubmitting}
            submitting={submitting}
            serverError={serverError}
            serverFieldErrors={serverFieldErrors}
            onSubmit={handleUpdate}
            onCancel={() => navigate(`/experiments/${id}`)}
          />
        </div>
      )}
    </div>
  );
}
