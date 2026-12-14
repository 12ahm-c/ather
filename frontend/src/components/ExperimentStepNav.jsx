import { Link } from 'react-router-dom';
import { useLocale } from '../i18n/LocaleContext.jsx';

const paths = ['edit', 'explanations', 'learners', 'review'];

export function ExperimentStepNav({ experimentId, activeStep, className = '' }) {
  const { t } = useLocale();
  return (
    <nav className={`concept-stepper ${className}`.trim()} aria-label={t.experiments.stepProgress}>
      {t.experiments.steps.map((step, index) => {
        const current = index === activeStep;
        const content = <><span className="concept-step-number">{index + 1}</span><span className="concept-step-label">{step}</span></>;
        return (
          <div className={`concept-step${current ? ' is-current' : ''}`} key={step} aria-current={current ? 'step' : undefined}>
            {experimentId && index < activeStep ? <Link className="concept-step-link" to={`/experiments/${experimentId}/${paths[index]}`}>{content}</Link> : content}
          </div>
        );
      })}
    </nav>
  );
}
