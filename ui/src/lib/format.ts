import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { CostTotals, TokenCounts } from '../types/devday';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const HARNESS_COLORS: Record<string, string> = {
  antigravity: '#1d4ed8',
  'claude-code': '#2563eb',
  opencode: '#3b82f6',
  deepseek: '#60a5fa',
  codex: '#0284c7',
  kiro: '#0ea5e9',
  'gemini-cli': '#38bdf8',
  copilot: '#6366f1',
  pi: '#818cf8',
  cursor: '#93c5fd',
};

const FALLBACK = ['#1d4ed8', '#2563eb', '#3b82f6', '#60a5fa', '#0284c7', '#38bdf8'];

export function harnessColor(name: string, index = 0): string {
  return HARNESS_COLORS[name] ?? FALLBACK[index % FALLBACK.length];
}

export const TOKEN_COLORS = {
  input: '#1d4ed8',
  output: '#3b82f6',
  cache_read: '#60a5fa',
  cache_write: '#93c5fd',
  reasoning: '#0284c7',
};

export function tokenTotal(t: TokenCounts): number {
  return (
    (t.input || 0) +
    (t.output || 0) +
    (t.cache_read || 0) +
    (t.cache_write || 0) +
    (t.reasoning || 0)
  );
}

export function fmtTokens(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return String(Math.round(n || 0));
}

export function fmtUsd(n: number): string {
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function fmtCost(c: CostTotals): string {
  const parts: string[] = [];
  if (c.has_native_usd) parts.push(`${fmtUsd(c.native_usd)} native`);
  if (c.has_native_credits) parts.push(`${c.native_credits.toFixed(1)} cr`);
  if (c.has_estimated_usd) parts.push(`${fmtUsd(c.estimated_usd)} est`);
  return parts.length > 0 ? parts.join(' · ') : '-';
}

export function fmtCostBreakdown(c: CostTotals): {
  label: string;
  primary: string;
  sub: string;
} {
  if (c.has_estimated_usd) {
    const extras: string[] = [];
    if (c.has_native_usd) extras.push(`Native ${fmtUsd(c.native_usd)}`);
    if (c.has_native_credits) extras.push(`${c.native_credits.toFixed(1)} cr`);
    return {
      label: 'Est. API Value',
      primary: fmtUsd(c.estimated_usd),
      sub: extras.length > 0 ? extras.join(' · ') : 'API pay-as-you-go equiv.',
    };
  }
  if (c.has_native_usd) {
    return {
      label: 'Native Cost',
      primary: fmtUsd(c.native_usd),
      sub: c.has_native_credits ? `${c.native_credits.toFixed(1)} cr native` : 'reported by harness',
    };
  }
  if (c.has_native_credits) {
    return {
      label: 'Native Credits',
      primary: `${c.native_credits.toFixed(1)} cr`,
      sub: 'reported by harness',
    };
  }
  return {
    label: 'Est. API Value',
    primary: '$0.00',
    sub: 'no priced usage',
  };
}

export function fmtDuration(secs: number): string {
  const mins = Math.floor((secs || 0) / 60);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
}
