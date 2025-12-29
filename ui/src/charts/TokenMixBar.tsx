import { fmtTokens, TOKEN_COLORS, tokenTotal } from '../lib/format';
import type { UsageReport } from '../types/devday';
import { Badge, Card, CardHeader } from '../components/ui/primitives';

export function TokenMixBar({ report }: { report: UsageReport }) {
  const t = report.tokens;
  const total = Math.max(tokenTotal(t), 1);
  const parts = [
    { key: 'input', label: 'Input', value: t.input, color: TOKEN_COLORS.input },
    { key: 'cache_read', label: 'Cache Read', value: t.cache_read, color: TOKEN_COLORS.cache_read },
    { key: 'cache_write', label: 'Cache Write', value: t.cache_write, color: TOKEN_COLORS.cache_write },
    { key: 'output', label: 'Output', value: t.output, color: TOKEN_COLORS.output },
    { key: 'reasoning', label: 'Reasoning', value: t.reasoning, color: TOKEN_COLORS.reasoning },
  ];

  return (
    <Card>
      <CardHeader
        title="Token Composition"
        right={<Badge>cache hit {(report.cache_hit_ratio * 100).toFixed(1)}%</Badge>}
      />
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
        {parts.map((p) => {
          const pct = (p.value / total) * 100;
          if (pct <= 0) return null;
          return (
            <div
              key={p.key}
              style={{ width: `${pct}%`, backgroundColor: p.color }}
              title={`${p.label}: ${fmtTokens(p.value)} (${pct.toFixed(1)}%)`}
            />
          );
        })}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 font-mono text-[11px] text-[var(--muted)] sm:grid-cols-3">
        {parts.map((p) => (
          <div key={p.key} className="flex items-center gap-1.5 tabular-nums">
            <span
              className="inline-block h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: p.color }}
            />
            <span>
              {p.label}: <strong className="text-[var(--ink)]">{fmtTokens(p.value)}</strong> (
              {((p.value / total) * 100).toFixed(1)}%)
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}
