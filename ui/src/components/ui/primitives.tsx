import type { ReactNode } from 'react';
import { cn } from '../../lib/format';

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  icon,
  right,
  className,
}: {
  title: string;
  icon?: ReactNode;
  right?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('mb-4 flex flex-wrap items-center justify-between gap-2', className)}>
      <div className="flex items-center gap-2">
        {icon && <span className="text-[var(--accent)]">{icon}</span>}
        <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-[var(--ink)]">{title}</h2>
      </div>
      {right}
    </div>
  );
}

export function Badge({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[var(--muted)]',
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Button({
  children,
  active,
  onClick,
  className,
  title,
}: {
  children: ReactNode;
  active?: boolean;
  onClick?: () => void;
  className?: string;
  title?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={cn(
        'cursor-pointer rounded-lg border px-3 py-1.5 text-[12px] font-medium transition-colors',
        active
          ? 'border-[var(--accent)] bg-[var(--accent)] text-white shadow-[0_1px_2px_rgba(37,99,235,0.28)]'
          : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-muted)]',
        className,
      )}
    >
      {children}
    </button>
  );
}
