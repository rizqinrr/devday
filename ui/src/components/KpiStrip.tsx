import { fmtCost, fmtTokens, tokenTotal } from '../lib/format';
import type { UsageReport } from '../types/devday';
import { Card } from './ui/primitives';

export function KpiStrip({ report }: { report: UsageReport }) {
  const churn = report.code_churn;
  const hasChurn = churn.additions > 0 || churn.deletions > 0;
  const items = [
    {
      label: 'Total Tokens',
      value: fmtTokens(tokenTotal(report.tokens)),
      sub: `in ${fmtTokens(report.tokens.input)} · out ${fmtTokens(report.tokens.output)}`,
    },
    {
      label: 'Cache Efficiency',
      value: `${(report.cache_hit_ratio * 100).toFixed(1)}%`,
      sub: `read ${fmtTokens(report.tokens.cache_read)} · write ${fmtTokens(report.tokens.cache_write)}`,
    },
    {
      label: 'Cost / Credits',
      value: fmtCost(report.costs),
      sub: `mode: ${report.cost_mode}`,
    },
    {
      label: 'Sessions / Events',
      value: `${report.sessions} sess`,
      sub: hasChurn
        ? `+${churn.additions.toLocaleString()} / -${churn.deletions.toLocaleString()} lines`
        : `${report.events.toLocaleString()} events`,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => (
        <Card key={item.label}>
          <div className="text-[11px] font-semibold tracking-[0.07em] text-[var(--muted)] uppercase">
            {item.label}
          </div>
          <div className="mt-1.5 font-mono text-[21px] font-semibold tabular-nums text-[var(--ink)]">
            {item.value}
          </div>
          <div className="mt-1 font-mono text-[11px] tabular-nums text-[var(--muted)]">
            {item.sub}
          </div>
        </Card>
      ))}
    </div>
  );
}
