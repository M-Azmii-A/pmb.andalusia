import { CheckCircle2, Clock3, AlertCircle, Lock } from 'lucide-react';

export type StatusKind = 'success' | 'warning' | 'danger' | 'info' | 'muted';

interface StatusLabelProps {
  kind: StatusKind;
  label: string;
  wrap?: boolean;
  className?: string;
}

const STYLES: Record<StatusKind, string> = {
  success:
    'text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-300 dark:bg-emerald-950/60 dark:border-emerald-800',
  warning:
    'text-amber-700 bg-amber-50 border-amber-200 dark:text-amber-300 dark:bg-amber-950/60 dark:border-amber-800',
  danger:
    'text-red-700 bg-red-50 border-red-200 dark:text-red-300 dark:bg-red-950/60 dark:border-red-800',
  info: 'text-teal-800 bg-teal-50 border-teal-200 dark:text-teal-300 dark:bg-teal-950/60 dark:border-teal-800',
  muted:
    'text-slate-600 bg-slate-100 border-slate-200 dark:text-slate-300 dark:bg-slate-800 dark:border-slate-700',
};

export function StatusLabel({
  kind,
  label,
  wrap = false,
  className = '',
}: StatusLabelProps) {
  const Icon =
    kind === 'success'
      ? CheckCircle2
      : kind === 'warning' || kind === 'info'
        ? Clock3
        : kind === 'danger'
          ? AlertCircle
          : Lock;

  return (
    <span
      className={`inline-flex gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors duration-300 motion-reduce:transition-none ${
        wrap
          ? 'max-w-full items-start leading-snug whitespace-normal break-words'
          : 'items-center whitespace-nowrap shrink-0'
      } ${STYLES[kind]} ${className}`.trim()}
    >
      <Icon
        className={`w-3.5 h-3.5 shrink-0 ${wrap ? 'mt-0.5' : ''}`}
        aria-hidden="true"
      />
      <span className={wrap ? 'min-w-0' : undefined}>{label}</span>
    </span>
  );
}
