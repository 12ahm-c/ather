import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

const STYLES = {
  error: {
    container: 'border-[#e8b8b5] bg-[#fdeceb] text-[#7a1f1b]',
    Icon: AlertCircle,
    role: 'alert',
  },
  success: {
    container: 'border-[#b7dec9] bg-[#e8f5ee] text-[#114a30]',
    Icon: CheckCircle2,
    role: 'status',
  },
  info: {
    container: 'border-[#bdd9d5] bg-[#e6f2f0] text-[#0c4440]',
    Icon: Info,
    role: 'status',
  },
};

export function AlertBanner({ variant = 'info', title, children, action }) {
  const { container, Icon, role } = STYLES[variant] ?? STYLES.info;

  return (
    <div
      role={role}
      aria-live={variant === 'error' ? 'assertive' : 'polite'}
      className={`rounded-xl border px-4 py-3.5 text-sm ${container}`}
    >
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div className="min-w-0 flex-1 space-y-1">
          {title ? <p className="font-semibold">{title}</p> : null}
          {children ? <div className="leading-relaxed">{children}</div> : null}
          {action ? <div className="pt-2">{action}</div> : null}
        </div>
      </div>
    </div>
  );
}
