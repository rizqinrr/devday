import type { ReactNode } from 'react';
import { cn } from '../../lib/format';

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        'rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[0_1px_2px_0_rgba(9,9,11,0.04)]',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  right,
  className,
}: {
  title: string;
  right?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('mb-3.5 flex flex-wrap items-center justify-between gap-2', className)}>
      <h2 className="text-[12px] font-semibold tracking-[0.02em] text-[var(--ink)]">{title}</h2>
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
}: {
  children: ReactNode;
  active?: boolean;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'cursor-pointer rounded-md border px-3 py-1.5 text-[12px] font-medium transition-colors',
        active
          ? 'border-[var(--ink)] bg-[var(--ink)] text-white shadow-[0_1px_2px_0_rgba(9,9,11,0.12)]'
          : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-muted)]',
        className,
      )}
    >
      {children}
    </button>
  );
}
