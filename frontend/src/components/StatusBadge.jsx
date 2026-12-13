import {
  CheckCircle2,
  Clock,
  FileEdit,
  LoaderCircle,
  XCircle,
} from 'lucide-react';
import { useLocale } from '../i18n/LocaleContext.jsx';

const STATUS_META = {
  Draft: {
    classes: 'border-[#d8d3c8] bg-[#eeece4] text-[#354649]',
    Icon: FileEdit,
  },
  Ready: {
    classes: 'border-[#bdd9d5] bg-[#e6f2f0] text-[#0b4743]',
    Icon: Clock,
  },
  Initializing: {
    classes: 'border-[#e6caa8] bg-[#fbf1e6] text-[#7a3f0e]',
    Icon: LoaderCircle,
  },
  Simulating: {
    classes: 'border-[#e6caa8] bg-[#fbf1e6] text-[#7a3f0e]',
    Icon: LoaderCircle,
  },
  Assessing: {
    classes: 'border-[#e6caa8] bg-[#fbf1e6] text-[#7a3f0e]',
    Icon: LoaderCircle,
  },
  Analyzing: {
    classes: 'border-[#e6caa8] bg-[#fbf1e6] text-[#7a3f0e]',
    Icon: LoaderCircle,
  },
  Completed: {
    classes: 'border-[#b7dec9] bg-[#e8f5ee] text-[#114a30]',
    Icon: CheckCircle2,
  },
  Failed: {
    classes: 'border-[#e8b8b5] bg-[#fdeceb] text-[#8a231e]',
    Icon: XCircle,
  },
};

const ACTIVE_SPIN_STATUSES = new Set(['Initializing', 'Simulating', 'Assessing', 'Analyzing']);

export function StatusBadge({ status }) {
  const { t } = useLocale();
  const meta = STATUS_META[status] ?? STATUS_META.Draft;
  const Icon = meta.Icon;
  const shouldSpin = ACTIVE_SPIN_STATUSES.has(status);

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.classes}`}
    >
      <Icon
        className={`h-3.5 w-3.5 shrink-0 ${shouldSpin ? 'motion-safe:animate-spin' : ''}`}
        aria-hidden="true"
      />
      <span>{t.statuses[status] ?? status}</span>
    </span>
  );
}
