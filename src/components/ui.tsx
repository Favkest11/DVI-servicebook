import type { ReactNode } from 'react';
import { SEVERITY_META, type Severity } from '@/lib/constants';
import { formatPlate } from '@/lib/format';

export function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('rounded-2xl border border-slate-200 bg-white shadow-sm', className)}>{children}</div>;
}

export function SeverityDot({ severity, className }: { severity: Severity; className?: string }) {
  return <span className={cx('inline-block h-2.5 w-2.5 shrink-0 rounded-full', SEVERITY_META[severity].dot, className)} />;
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  const m = SEVERITY_META[severity];
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1', m.badge)}>
      <SeverityDot severity={severity} />
      {m.label}
    </span>
  );
}

/** License plate badge */
export function Plate({ value, size = 'md' }: { value: string; size?: 'sm' | 'md' }) {
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-md border-2 border-slate-800 bg-white font-mono font-bold tracking-wider text-slate-900',
        size === 'sm' ? 'px-1.5 py-0 text-xs' : 'px-2 py-0.5 text-sm',
      )}
    >
      {formatPlate(value)}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const done = status === 'COMPLETED';
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1',
        done ? 'bg-brand-50 text-brand-700 ring-brand-100' : 'bg-slate-100 text-slate-600 ring-slate-200',
      )}
    >
      {done ? 'Completed' : 'Draft'}
    </span>
  );
}

export function SeverityCounts({ items }: { items: { severity: string | null }[] }) {
  const red = items.filter((i) => i.severity === 'RED').length;
  const yellow = items.filter((i) => i.severity === 'YELLOW').length;
  const green = items.filter((i) => i.severity === 'GREEN').length;
  return (
    <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-600">
      <span className="inline-flex items-center gap-1"><SeverityDot severity="RED" />{red}</span>
      <span className="inline-flex items-center gap-1"><SeverityDot severity="YELLOW" />{yellow}</span>
      <span className="inline-flex items-center gap-1"><SeverityDot severity="GREEN" />{green}</span>
    </span>
  );
}

export const inputClass =
  'block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100 disabled:bg-slate-50 disabled:text-slate-500';

export const buttonPrimary =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-base font-semibold text-white shadow-sm transition hover:bg-brand-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60';

export const buttonSecondary =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-base font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60';
