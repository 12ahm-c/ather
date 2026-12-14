import { Info } from 'lucide-react';
import { useLocale } from '../i18n/LocaleContext.jsx';

export function SimulationCaveatBanner({ caveat }) {
  const { t } = useLocale();

  return (
    <aside
      aria-label={t.landing.caveatTitle}
      className="report-caveat flex items-start gap-3 rounded-xl border border-[#c8dcd9] bg-[#eef6f5] p-4 text-sm text-[#173c3a]"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0d5c57]" aria-hidden="true" />
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#0b4743]">
          {t.landing.caveatTitle}
        </p>
        <p className="leading-relaxed">{t.landing.caveatBody}</p>
        {caveat && caveat !== t.landing.caveatBody ? (
          <p className="text-xs text-[#315452]">{caveat}</p>
        ) : null}
      </div>
    </aside>
  );
}
