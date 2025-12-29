import { Activity, DollarSign, Layers, Zap } from 'lucide-react';
import { fmtCostBreakdown, fmtTokens, tokenTotal } from '../lib/format';
import type { UsageReport } from '../types/devday';
import { Card } from './ui/primitives';

function MiniSparkline({ values, id }: { values: number[]; id: string }) {
  const pts = values.length >= 2 ? values.slice(-14) : [0, 0];
  const max = Math.max(...pts, 1);
  const w = 68;
  const h = 28;
  const coords = pts.map((v, i) => {
    const x = (i / (pts.length - 1)) * w;
    const y = h - 3 - (v / max) * (h - 6);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const line = coords.join(' ');
  const area = `0,${h} ${line} ${w},${h}`;

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="shrink-0 overflow-visible">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={area} fill={`url(#${id})`} />
      <polyline
        fill="none"
        stroke="var(--accent)"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={line}
      />
    </svg>
  );
}

export function KpiStrip({ report }: { report: UsageReport }) {
  const churn = report.code_churn;
  const hasChurn = churn.additions > 0 || churn.deletions > 0;
  const cost = fmtCostBreakdown(report.costs);

  const tokenSeries =
    report.daily.length >= 2
      ? report.daily.map((d) => tokenTotal(d.tokens))
      : report.hourly_tokens;
  const cacheSeries =
    report.daily.length >= 2
      ? report.daily.map((d) => {
          const total = Math.max(tokenTotal(d.tokens), 1);
          return d.tokens.cache_read / total;
        })
      : report.hourly_tokens;
  const costSeries =
    report.daily.length >= 2
      ? report.daily.map(
          (d) => (d.costs.estimated_usd || 0) + (d.costs.native_usd || 0),
        )
      : report.hourly_tokens;
  const eventSeries =
    report.daily.length >= 2
      ? report.daily.map((d) => d.events)
      : report.hourly_tokens;

  const items = [
    {
      id: 'kpi-tokens',
      icon: <Layers className="h-4 w-4" />,
      label: 'Total Tokens',
      value: fmtTokens(tokenTotal(report.tokens)),
      sub: `in ${fmtTokens(report.tokens.input)} · out ${fmtTokens(report.tokens.output)}`,
      series: tokenSeries,
    },
    {
      id: 'kpi-cache',
      icon: <Zap className="h-4 w-4" />,
      label: 'Cache Efficiency',
      value: `${(report.cache_hit_ratio * 100).toFixed(1)}%`,
      sub: `read ${fmtTokens(report.tokens.cache_read)} · write ${fmtTokens(report.tokens.cache_write)}`,
      series: cacheSeries,
    },
    {
      id: 'kpi-cost',
      icon: <DollarSign className="h-4 w-4" />,
      label: cost.label,
      value: cost.primary,
      sub: cost.sub,
      series: costSeries,
    },
    {
      id: 'kpi-sessions',
      icon: <Activity className="h-4 w-4" />,
      label: 'Active Sessions',
      value: `${report.sessions.toLocaleString()} sess`,
      sub: hasChurn
        ? `+${churn.additions.toLocaleString()} / -${churn.deletions.toLocaleString()} lines`
        : `${report.events.toLocaleString()} events`,
      series: eventSeries,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => (
        <Card key={item.id} className="p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
                {item.icon}
              </span>
              <span className="text-[12px] font-medium text-[var(--muted)]">{item.label}</span>
            </div>
            <MiniSparkline values={item.series} id={item.id} />
          </div>
          <div className="mt-2.5 font-mono text-[24px] leading-tight font-bold tracking-[-0.02em] tabular-nums text-[var(--ink)]">
            {item.value}
          </div>
          <div className="mt-1 truncate font-mono text-[11px] tabular-nums text-[var(--muted)]">
            {item.sub}
          </div>
        </Card>
      ))}
    </div>
  );
}
