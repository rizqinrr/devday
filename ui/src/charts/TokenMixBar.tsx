import { PieChart } from 'lucide-react';
import { fmtTokens, TOKEN_COLORS, tokenTotal } from '../lib/format';
import type { UsageReport } from '../types/devday';
import { Badge, Card, CardHeader } from '../components/ui/primitives';

export function TokenMixBar({ report }: { report: UsageReport }) {
  const t = report.tokens;
  const total = Math.max(tokenTotal(t), 1);
  const baseParts = [
    { key: 'input', label: 'Input', value: t.input, color: TOKEN_COLORS.input },
    { key: 'output', label: 'Output', value: t.output, color: TOKEN_COLORS.output },
    { key: 'cache_read', label: 'Cache Read', value: t.cache_read, color: TOKEN_COLORS.cache_read },
    { key: 'cache_write', label: 'Cache Write', value: t.cache_write, color: TOKEN_COLORS.cache_write },
  ];
  const parts =
    t.reasoning > 0
      ? [...baseParts, { key: 'reasoning', label: 'Reasoning', value: t.reasoning, color: TOKEN_COLORS.reasoning }]
      : baseParts;

  const maxPct = Math.max(...parts.map((p) => (p.value / total) * 100), 1);

  return (
    <Card>
      <CardHeader
        title="Token Mix"
        icon={<PieChart className="h-4 w-4" />}
        right={<Badge>cache hit {(report.cache_hit_ratio * 100).toFixed(1)}%</Badge>}
      />
      <div
        className="grid items-end gap-3 pt-2"
        style={{ gridTemplateColumns: `repeat(${parts.length}, minmax(0, 1fr))` }}
      >
        {parts.map((p) => {
          const pct = (p.value / total) * 100;
          const barHeight = Math.max(8, Math.round((pct / maxPct) * 112));
          return (
            <div
              key={p.key}
              className="flex flex-col items-center"
              title={`${p.label}: ${fmtTokens(p.value)} (${pct.toFixed(1)}%)`}
            >
              <span className="font-mono text-[12.5px] font-bold tabular-nums text-[var(--ink)]">
                {fmtTokens(p.value)}
              </span>
              <span className="mb-1.5 font-mono text-[10.5px] tabular-nums text-[var(--muted)]">
                {pct.toFixed(1)}%
              </span>
              <div className="flex h-[108px] w-full max-w-[74px] items-end justify-center">
                <div
                  className="w-full rounded-t-lg transition-all"
                  style={{ height: `${barHeight}px`, backgroundColor: p.color }}
                />
              </div>
              <div className="mt-2 h-px w-full bg-[var(--border)]" />
              <span className="mt-2 text-center text-[11px] font-medium text-[var(--ink)]">
                {p.label}
              </span>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
