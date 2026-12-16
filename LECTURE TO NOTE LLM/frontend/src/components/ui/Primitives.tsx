import { ReactNode } from 'react';

export function Button({
  children,
  variant = 'primary',
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost';
}) {
  const styles =
    variant === 'primary'
      ? 'btn-primary'
      : variant === 'secondary'
        ? 'btn-secondary'
        : 'btn-ghost';
  return (
    <button className={`${styles} ${className}`} {...props}>
      {children}
    </button>
  );
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'brand' | 'success' | 'warn' }) {
  const map = {
    neutral: 'bg-ink-100 text-ink-700 dark:bg-ink-700 dark:text-ink-100',
    brand: 'bg-brand-50 text-brand-800 dark:bg-brand-900/40 dark:text-brand-100',
    success: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-100',
    warn: 'bg-amber-50 text-amber-800 dark:bg-amber-900/30 dark:text-amber-100',
  };
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${map[tone]}`}>
      {children}
    </span>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <h2 className="font-display text-2xl font-semibold text-ink-900 dark:text-ink-50">{title}</h2>
      <p className="mt-3 max-w-xl text-ink-600 dark:text-ink-300">{description}</p>
      {action ? <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div> : null}
    </div>
  );
}
