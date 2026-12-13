import { ArrowLeft, ArrowRight, FlaskConical, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { useAuth } from '../auth/AuthContext.jsx';

export function LandingPage() {
  const { t, dir } = useLocale();
  const { isAuthenticated } = useAuth();
  const ArrowIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
      <section className="grid gap-10 lg:grid-cols-12 lg:items-start">
        <div className="space-y-6 lg:col-span-7">
          <h1 className="font-display text-3xl leading-tight font-semibold text-[#142326] sm:text-5xl sm:leading-[1.14]">
            {t.landing.title}
          </h1>

          <p className="max-w-[65ch] text-base leading-relaxed text-[#44575a] sm:text-lg">
            {t.landing.subtitle}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-lg bg-[#0d5c57] px-5 py-3 text-sm font-semibold text-white hover:bg-[#094642]"
              >
                <span>{t.landing.dashboardCta}</span>
                <ArrowIcon className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              <>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0d5c57] px-5 py-3 text-sm font-semibold text-white hover:bg-[#094642]"
                >
                  <span>{t.landing.primaryCta}</span>
                  <ArrowIcon className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-lg border border-[#c9c4b8] bg-white px-5 py-3 text-sm font-semibold text-[#142326] hover:border-[#8f8a7d] hover:bg-[#eeece4]"
                >
                  <span>{t.landing.secondaryCta}</span>
                </Link>
              </>
            )}
          </div>
        </div>

        <aside
          aria-labelledby="workflow-heading"
          className="rounded-2xl border border-[#e2dfd6] bg-white p-6 sm:p-7 lg:col-span-5"
        >
          <div className="flex items-center gap-2.5 border-b border-[#e2dfd6] pb-4">
            <FlaskConical className="h-5 w-5 text-[#0d5c57]" aria-hidden="true" />
            <h2 id="workflow-heading" className="text-base font-semibold text-[#142326]">
              {t.landing.workflowTitle}
            </h2>
          </div>

          <ol className="mt-5 space-y-5">
            {t.landing.steps.map((step, index) => (
              <li key={step.title} className="flex gap-3.5">
                <span
                  aria-hidden="true"
                  className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e6f2f0] text-xs font-semibold text-[#0b4743] tabular-nums"
                >
                  {index + 1}
                </span>
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-[#142326]">{step.title}</h3>
                  <p className="text-sm leading-relaxed text-[#44575a]">{step.description}</p>
                </div>
              </li>
            ))}
          </ol>
        </aside>
      </section>

      <section
        aria-labelledby="caveat-heading"
        className="mt-12 rounded-2xl border border-[#e2dfd6] bg-[#eeece4] px-6 py-5"
      >
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#0d5c57]" aria-hidden="true" />
          <div className="space-y-1">
            <h2 id="caveat-heading" className="text-sm font-semibold text-[#142326]">
              {t.landing.caveatTitle}
            </h2>
            <p className="max-w-[75ch] text-sm leading-relaxed text-[#44575a]">
              {t.landing.caveatBody}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
