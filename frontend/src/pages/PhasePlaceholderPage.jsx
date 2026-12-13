import { FlaskConical } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useLocale } from '../i18n/LocaleContext.jsx';

export function PhasePlaceholderPage({ kind }) {
  const { id } = useParams();
  const { t } = useLocale();

  const isLearners = kind === 'learners';
  const backTo = isLearners && id ? `/experiments/${id}` : '/dashboard';
  const backLabel = isLearners && id ? t.placeholders.backToExperiment : t.placeholders.backToDashboard;

  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-[#e2dfd6] bg-white p-8">
      <FlaskConical className="h-7 w-7 text-[#0d5c57]" aria-hidden="true" />
      <h1 className="font-display mt-4 text-2xl font-semibold text-[#142326]">
        {t.placeholders.learnersTitle}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-[#44575a]">
        {t.placeholders.learnersBody}
      </p>
      <Link
        to={backTo}
        className="mt-6 inline-flex items-center rounded-lg bg-[#0d5c57] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#094642]"
      >
        {backLabel}
      </Link>
    </div>
  );
}
