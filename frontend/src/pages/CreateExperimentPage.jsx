import { useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { experimentsApi } from '../api/experiments.api.js';
import { ApiError, mapApiErrorMessage } from '../api/client.js';
import { ExperimentForm } from '../components/ExperimentForm.jsx';
import { useLocale } from '../i18n/LocaleContext.jsx';

export function CreateExperimentPage() {
  const { t, dir } = useLocale();
  const navigate = useNavigate();
  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;

  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');
  const [serverFieldErrors, setServerFieldErrors] = useState({});

  async function handleCreate(payload) {
    setSubmitting(true);
    setServerError('');
    setServerFieldErrors({});
    try {
      const created = await experimentsApi.create(payload);
      navigate(`/experiments/${created.id}`, {
        replace: true,
        state: { created: true },
      });
    } catch (error) {
      if (error instanceof ApiError && error.fields) {
        setServerFieldErrors(error.fields);
      }
      setServerError(mapApiErrorMessage(error, t));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-2 border-b border-[#e2dfd6] pb-5">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0d5c57] hover:underline"
        >
          <BackIcon className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.placeholders.backToDashboard}</span>
        </Link>
        <h1 className="font-display text-2xl font-semibold text-[#142326] sm:text-3xl">
          {t.experiments.createTitle}
        </h1>
        <p className="text-sm leading-relaxed text-[#44575a]">{t.experiments.createSubtitle}</p>
      </div>

      <div className="rounded-2xl border border-[#e2dfd6] bg-white p-6 sm:p-8">
        <ExperimentForm
          submitLabel={t.experiments.createSubmit}
          submittingLabel={t.experiments.createSubmitting}
          submitting={submitting}
          serverError={serverError}
          serverFieldErrors={serverFieldErrors}
          onSubmit={handleCreate}
          onCancel={() => navigate('/dashboard')}
        />
      </div>
    </div>
  );
}
