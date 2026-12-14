import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Cog,
  FlaskConical,
  Lightbulb,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { experimentsApi } from '../api/experiments.api.js';
import { mapApiErrorMessage } from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { AlertBanner } from '../components/AlertBanner.jsx';
import { Skeleton } from '../components/Skeleton.jsx';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { getExperimentDestination } from '../utils/experimentNavigation.js';

const ACTIVE_STATUSES = new Set([
  'Draft',
  'Ready',
  'Initializing',
  'Simulating',
  'Assessing',
  'Analyzing',
]);

function DashboardOrbit() {
  return (
    <aside className="dashboard-art" aria-hidden="true">
      <div className="dashboard-orbit">
        <span className="dashboard-orbit-ring dashboard-orbit-ring-outer" />
        <span className="dashboard-orbit-ring dashboard-orbit-ring-middle" />
        <span className="dashboard-orbit-ring dashboard-orbit-ring-inner" />
        <svg className="dashboard-orbit-lines" viewBox="0 0 500 590" fill="none">
          <path d="M158 142 C270 143 327 196 337 274" />
          <path d="M104 335 C220 335 273 312 313 306" />
          <path d="M179 506 C274 476 326 425 338 354" />
          <circle cx="158" cy="142" r="8" />
          <circle cx="104" cy="335" r="8" />
          <circle cx="179" cy="506" r="8" />
          <circle className="dashboard-orbit-star" cx="438" cy="182" r="2.5" />
          <circle className="dashboard-orbit-star" cx="439" cy="465" r="2.5" />
          <circle className="dashboard-orbit-star" cx="28" cy="265" r="2.5" />
        </svg>
        <span className="dashboard-orbit-node dashboard-orbit-book"><BookOpen /></span>
        <span className="dashboard-orbit-node dashboard-orbit-flask"><FlaskConical /></span>
        <span className="dashboard-orbit-node dashboard-orbit-cog"><Cog /></span>
        <span className="dashboard-orbit-core"><Lightbulb /></span>
      </div>
    </aside>
  );
}

function ExperimentStatus({ status, t }) {
  const completed = status === 'Completed';
  const failed = status === 'Failed';
  const label = t.statuses[status] ?? status;

  return (
    <span className={`dashboard-status ${completed ? 'is-completed' : ''} ${failed ? 'is-failed' : ''}`}>
      {completed ? <CheckCircle2 aria-hidden="true" /> : null}
      {!completed && !failed ? <span className="dashboard-status-dot" aria-hidden="true" /> : null}
      {label}
    </span>
  );
}

function ExperimentRow({ experiment, t, active = false }) {
  const details = [experiment.subject, experiment.educationLevel].filter(Boolean).join(' · ');
  const destination = getExperimentDestination(experiment);

  return (
    <li className={`dashboard-experiment-row ${active ? 'is-active' : ''}`}>
      <span className="dashboard-experiment-icon" aria-hidden="true">
        {active ? <BookOpen /> : <FlaskConical />}
      </span>
      <div className="dashboard-experiment-copy">
        <Link to={destination} className="dashboard-experiment-title">
          {experiment.title}
        </Link>
        <p>
          {details || t.dashboard.experimentDetailsPending}
          {details && experiment.concept ? <span className="dashboard-meta-separator">·</span> : null}
          {experiment.concept || ''}
        </p>
      </div>
      <ExperimentStatus status={experiment.status} t={t} />
      {active ? (
        <Link to={destination} className="dashboard-experiment-action">
          <span>{t.dashboard.continueSetup}</span>
          <ArrowRight aria-hidden="true" />
        </Link>
      ) : (
        <Link
          to={destination}
          className="dashboard-row-open"
          aria-label={`${t.dashboard.openExperiment}: ${experiment.title}`}
        >
          <ArrowRight aria-hidden="true" />
        </Link>
      )}
    </li>
  );
}

export function DashboardPage() {
  const { t, dir } = useLocale();
  const { user } = useAuth();
  const [state, setState] = useState({ status: 'loading', recent: [], errorMessage: '' });

  const loadDashboard = useCallback(async () => {
    setState((prev) => ({ ...prev, status: 'loading', errorMessage: '' }));
    try {
      const result = await experimentsApi.list({
        page: 1,
        limit: 20,
        sortBy: 'updatedAt',
        sortOrder: 'desc',
      });
      setState({ status: 'ready', recent: result.items, errorMessage: '' });
    } catch (error) {
      setState((prev) => ({
        ...prev,
        status: 'error',
        errorMessage: mapApiErrorMessage(error, t) || t.dashboard.loadError,
      }));
    }
  }, [t]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? t.dashboard.goodMorning : hour < 18 ? t.dashboard.goodAfternoon : t.dashboard.goodEvening;
  const inProgress = state.recent.filter((experiment) => ACTIVE_STATUSES.has(experiment.status)).slice(0, 3);
  const recent = state.recent.filter((experiment) => !ACTIVE_STATUSES.has(experiment.status)).slice(0, 3);

  return (
    <div className="dashboard-page" dir={dir}>
      <DashboardOrbit />
      <div className="dashboard-content">
        <header className="dashboard-heading">
          <div>
            <p className="dashboard-greeting">{greeting}, {user?.fullName ?? ''}</p>
            <h1>{t.dashboard.pageTitle}</h1>
            <p className="dashboard-subtitle">{t.dashboard.experimentsSubtitle}</p>
          </div>
          <Link to="/experiments/new" className="dashboard-new-experiment">
            <Plus aria-hidden="true" />
            <span>{t.dashboard.newExperiment}</span>
          </Link>
        </header>

        {state.status === 'error' ? (
          <AlertBanner
            variant="error"
            title={t.dashboard.loadError}
            action={(
              <button type="button" onClick={loadDashboard} className="dashboard-retry">
                <RefreshCw aria-hidden="true" /><span>{t.dashboard.retry}</span>
              </button>
            )}
          >
            <p>{state.errorMessage}</p>
          </AlertBanner>
        ) : null}

        <section className="dashboard-experiment-section" aria-labelledby="in-progress-heading">
          <h2 id="in-progress-heading">{t.dashboard.inProgressTitle}</h2>
          {state.status === 'loading' ? (
            <div className="dashboard-loading-list" role="status" aria-label={t.dashboard.loadingExperiments}>
              <Skeleton className="h-32 w-full rounded-2xl" />
            </div>
          ) : inProgress.length ? (
            <ul className="dashboard-experiment-list">
              {inProgress.map((experiment) => (
                <ExperimentRow key={experiment.id} experiment={experiment} active t={t} />
              ))}
            </ul>
          ) : (
            <div className="dashboard-empty-row">
              <BookOpen aria-hidden="true" />
              <span>{t.dashboard.noInProgress}</span>
            </div>
          )}
        </section>

        <section className="dashboard-experiment-section dashboard-recent-section" aria-labelledby="recent-experiments-heading">
          <div className="dashboard-section-heading">
            <h2 id="recent-experiments-heading">{t.dashboard.recentTitle}</h2>
            <Link to="/history">{t.dashboard.viewHistory}<ArrowRight aria-hidden="true" /></Link>
          </div>
          {state.status === 'loading' ? (
            <div className="dashboard-loading-list" role="status" aria-label={t.dashboard.loadingExperiments}>
              <Skeleton className="h-28 w-full rounded-2xl" />
              <Skeleton className="h-28 w-full rounded-2xl" />
            </div>
          ) : recent.length ? (
            <ul className="dashboard-experiment-list">
              {recent.map((experiment) => (
                <ExperimentRow key={experiment.id} experiment={experiment} t={t} />
              ))}
            </ul>
          ) : (
            <div className="dashboard-empty-row">
              <FlaskConical aria-hidden="true" />
              <span>{state.recent.length ? t.dashboard.noRecentCompleted : t.dashboard.emptyRecentTitle}</span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
