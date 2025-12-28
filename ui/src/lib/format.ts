import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { CostTotals, TokenCounts } from '../types/devday';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const HARNESS_COLORS: Record<string, string> = {
  antigravity: '#2563eb',
  'claude-code': '#c2410c',
  opencode: '#0f766e',
  kiro: '#7e22ce',
  codex: '#b45309',
  deepseek: '#0369a1',
  'gemini-cli': '#4f46e5',
  copilot: '#475569',
  pi: '#be123c',
  cursor: '#334155',
};

const FALLBACK = ['#2563eb', '#c2410c', '#0f766e', '#7e22ce', '#b45309', '#475569'];

export function harnessColor(name: string, index = 0): string {
  return HARNESS_COLORS[name] ?? FALLBACK[index % FALLBACK.length];
}

export const TOKEN_COLORS = {
  input: '#2563eb',
  cache_read: '#0f766e',
  cache_write: '#b45309',
  output: '#c2410c',
  reasoning: '#7e22ce',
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

export function fmtCost(c: CostTotals): string {
  const parts: string[] = [];
  if (c.has_native_usd) parts.push(`$${c.native_usd.toFixed(2)} native`);
  if (c.has_native_credits) parts.push(`${c.native_credits.toFixed(2)} cr`);
  if (c.has_estimated_usd) parts.push(`$${c.estimated_usd.toFixed(2)} est`);
  return parts.length > 0 ? parts.join(' · ') : '-';
}

export function fmtDuration(secs: number): string {
  const mins = Math.floor((secs || 0) / 60);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
}
