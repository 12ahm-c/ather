import { CheckCircle2, CheckSquare, Eye, Layers, Square, Triangle, User } from 'lucide-react';
import { useLocale } from '../i18n/LocaleContext.jsx';

export function LearnerProfileCard({
  learner,
  selected = false,
  disabled = false,
  onToggle,
  onInspect,
  referenceStyle = false,
  visualIndex = 0,
}) {
  const { t } = useLocale();

  if (referenceStyle) {
    const characterShapes = { maya: 'triangle', omar: 'layers', lian: 'sphere' };
    const visualType = characterShapes[learner.name?.trim().toLowerCase()] ?? ['triangle', 'layers', 'sphere'][visualIndex % 3];
    return (
      <article className={`learner-reference-card${selected ? ' is-selected' : ''}`}>
        <button
          type="button"
          className="learner-reference-select"
          aria-pressed={selected}
          aria-label={`${selected ? t.learners.removeLearner : t.learners.selectLearner}: ${learner.name}`}
          disabled={disabled}
          onClick={() => onToggle?.(learner.id)}
        >
          <span className="learner-reference-check">
            {selected ? <CheckCircle2 aria-hidden="true" /> : <span aria-hidden="true" />}
          </span>
          <span className={`learner-reference-avatar is-${visualType}`} aria-hidden="true">
            {visualType === 'triangle' ? <Triangle /> : null}
            {visualType === 'layers' ? <Layers /> : null}
            {visualType === 'sphere' ? <span /> : null}
          </span>
          <span className="learner-reference-name">{learner.name}</span>
          <span className="learner-reference-description">
            {learner.description || learner.cognitiveProfile || learner.initialKnowledge || ''}
          </span>
        </button>
        {onInspect ? (
          <button
            type="button"
            className="learner-reference-inspect"
            aria-label={`${t.learners.viewProfile}: ${learner.name}`}
            onClick={() => onInspect(learner.id)}
          >
            <Eye aria-hidden="true" />
          </button>
        ) : null}
      </article>
    );
  }

  return (
    <article
      className={[
        'flex flex-col justify-between rounded-2xl border p-5 transition-colors',
        selected
          ? 'border-[#0d5c57] bg-[#e6f2f0]/45'
          : 'border-[#e2dfd6] bg-white hover:border-[#c9c4b8]',
      ].join(' ')}
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#e2dfd6] bg-[#f6f5f0] text-[#0d5c57]">
              <User className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-semibold text-[#142326]">{learner.name}</h3>
              {learner.cognitiveProfile ? (
                <p className="truncate text-xs text-[#44575a]">{learner.cognitiveProfile}</p>
              ) : null}
            </div>
          </div>

          {selected ? (
            <span className="shrink-0 rounded-full bg-[#0d5c57] px-2.5 py-0.5 text-[11px] font-medium text-white">
              {t.learners.selectedBadge}
            </span>
          ) : null}
        </div>

        {learner.description ? (
          <p className="line-clamp-3 text-xs leading-relaxed text-[#44575a]">
            {learner.description}
          </p>
        ) : null}

        {learner.initialKnowledge ? (
          <p className="text-xs text-[#44575a]">
            <span className="font-medium text-[#142326]">{t.learners.fields.initialKnowledge}:</span>{' '}
            {learner.initialKnowledge}
          </p>
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#e2dfd6] pt-3.5">
        {onToggle ? (
          <button
            type="button"
            disabled={disabled}
            aria-pressed={selected}
            onClick={() => onToggle(learner.id)}
            className={[
              'inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors disabled:opacity-50',
              selected
                ? 'bg-[#0d5c57] text-white hover:bg-[#094642]'
                : 'border border-[#c9c4b8] bg-white text-[#142326] hover:bg-[#f6f5f0]',
            ].join(' ')}
          >
            {selected ? (
              <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{selected ? t.learners.removeLearner : t.learners.selectLearner}</span>
          </button>
        ) : null}

        {onInspect ? (
          <button
            type="button"
            onClick={() => onInspect(learner.id)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#e2dfd6] bg-white px-3 py-2 text-xs font-medium text-[#142326] hover:bg-[#f6f5f0]"
          >
            <Eye className="h-3.5 w-3.5 text-[#44575a]" aria-hidden="true" />
            <span>{t.learners.viewProfile}</span>
          </button>
        ) : null}
      </div>
    </article>
  );
}
