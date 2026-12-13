import { useLocale } from '../i18n/LocaleContext.jsx';

const BAR_METRICS = [
  { key: 'understandingScore', labelKey: 'understanding', color: '#0d5c57' },
  { key: 'applicationScore', labelKey: 'application', color: '#2b7a78' },
  { key: 'conceptDistinctionScore', labelKey: 'conceptDistinction', color: '#8a5a19' },
  { key: 'transferScore', labelKey: 'transfer', color: '#4c5f7a' },
  { key: 'overallPerformance', labelKey: 'overall', color: '#142326' },
];

export function ScoreComparisonChart({ comparisons = [] }) {
  const { t } = useLocale();

  if (!comparisons.length) {
    return null;
  }

  return (
    <div className="space-y-6">
      {/* Accessible visual comparison chart */}
      <section
        aria-label={t.reports.metrics.chartTitle}
        className="rounded-2xl border border-[#e2dfd6] bg-white p-5 sm:p-6"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[#142326]">
            {t.reports.metrics.chartTitle}
          </h2>
          <div className="flex flex-wrap gap-3 text-xs text-[#44575a]">
            {BAR_METRICS.map((metric) => (
              <span key={metric.key} className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-sm"
                  style={{ backgroundColor: metric.color }}
                  aria-hidden="true"
                />
                <span>{t.reports.metrics[metric.labelKey]}</span>
              </span>
            ))}
          </div>
        </div>

        <div className="space-y-5">
          {comparisons.map((item) => (
            <div
              key={item.explanationId}
              className="space-y-2 rounded-xl border border-[#ebe8e0] bg-[#faf9f5] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#142326]">{item.title}</h3>
                <span className="rounded-full bg-[#e6f2f0] px-2.5 py-0.5 text-xs font-semibold text-[#0b4743] tabular-nums">
                  {t.reports.metrics.overall}: {item.overallPerformance}/100
                </span>
              </div>

              <div className="space-y-2">
                {BAR_METRICS.map((metric) => {
                  const val = Math.max(0, Math.min(100, Number(item[metric.key] ?? 0)));
                  return (
                    <div key={metric.key} className="grid grid-cols-[140px_1fr_48px] items-center gap-3 text-xs">
                      <span className="truncate font-medium text-[#354649]">
                        {t.reports.metrics[metric.labelKey]}
                      </span>
                      <svg
                        role="img"
                        aria-label={`${item.title} — ${t.reports.metrics[metric.labelKey]}: ${val} / 100`}
                        viewBox="0 0 100 8"
                        preserveAspectRatio="none"
                        className="h-2.5 w-full overflow-hidden rounded-full bg-[#e6e3da]"
                      >
                        <rect
                          x="0"
                          y="0"
                          width={val}
                          height="8"
                          rx="4"
                          fill={metric.color}
                        />
                      </svg>
                      <span className="text-end font-semibold text-[#142326] tabular-nums">
                        {val}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Equivalent accessible semantic table */}
      <section
        aria-label={t.reports.metrics.tableTitle}
        className="overflow-x-auto rounded-2xl border border-[#e2dfd6] bg-white"
      >
        <table className="w-full min-w-[600px] border-collapse text-start text-sm">
          <caption className="border-b border-[#e2dfd6] bg-[#faf9f5] px-5 py-3 text-start text-sm font-semibold text-[#142326]">
            {t.reports.metrics.tableTitle}
          </caption>
          <thead>
            <tr className="border-b border-[#e2dfd6] bg-[#f6f5f0] text-xs font-semibold text-[#44575a]">
              <th scope="col" className="px-4 py-3 text-start">
                {t.reports.metrics.explanation}
              </th>
              <th scope="col" className="px-4 py-3 text-start">
                {t.reports.metrics.understanding}
              </th>
              <th scope="col" className="px-4 py-3 text-start">
                {t.reports.metrics.application}
              </th>
              <th scope="col" className="px-4 py-3 text-start">
                {t.reports.metrics.conceptDistinction}
              </th>
              <th scope="col" className="px-4 py-3 text-start">
                {t.reports.metrics.transfer}
              </th>
              <th scope="col" className="px-4 py-3 text-start">
                {t.reports.metrics.overall}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#ebe8e0]">
            {comparisons.map((item) => (
              <tr key={item.explanationId} className="hover:bg-[#faf9f5]">
                <th scope="row" className="px-4 py-3 text-start font-medium text-[#142326]">
                  {item.title}
                </th>
                <td className="px-4 py-3 tabular-nums">{item.understandingScore}</td>
                <td className="px-4 py-3 tabular-nums">{item.applicationScore}</td>
                <td className="px-4 py-3 tabular-nums">{item.conceptDistinctionScore}</td>
                <td className="px-4 py-3 tabular-nums">{item.transferScore}</td>
                <td className="px-4 py-3 font-semibold text-[#0d5c57] tabular-nums">
                  {item.overallPerformance}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
