import { useMemo } from 'react';
import { CalendarHeatmap } from '../charts/CalendarHeatmap';
import { HourlyChart } from '../charts/HourlyChart';
import { TokenMixBar } from '../charts/TokenMixBar';
import { UsageTrendChart, type TrendPoint } from '../charts/UsageTrendChart';
import { DataTables } from '../components/DataTables';
import { KpiStrip } from '../components/KpiStrip';
import { tokenTotal } from '../lib/format';
import type { DashboardPayload, UsageReport } from '../types/devday';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function AnalyticsView({
  view,
  payload,
  selectedMonth,
  selectedYear,
  onSelectMonth,
  onSelectYear,
}: {
  view: 'today' | 'month' | 'year' | 'all';
  payload: DashboardPayload;
  selectedMonth: string;
  selectedYear: string;
  onSelectMonth: (ym: string) => void;
  onSelectYear: (y: string) => void;
}) {
  const monthKeys = useMemo(
    () => Object.keys(payload.by_month_current_year).sort().reverse(),
    [payload.by_month_current_year],
  );
  const yearKeys = useMemo(
    () => Object.keys(payload.by_year).sort().reverse(),
    [payload.by_year],
  );

  const report: UsageReport = useMemo(() => {
    if (view === 'today') return payload.today;
    if (view === 'month') {
      return payload.by_month_current_year[selectedMonth] ?? payload.today;
    }
    if (view === 'year') {
      return payload.by_year[selectedYear] ?? payload.all;
    }
    return payload.all;
  }, [view, payload, selectedMonth, selectedYear]);

  const trend = useMemo((): {
    title: string;
    points: TrendPoint[];
    defaultMode: 'bar' | 'line';
  } => {
    if (view === 'all') {
      return {
        title: 'Monthly Usage (All Time)',
        defaultMode: 'line',
        points: payload.all_monthly.map((m) => ({
          label: m.month,
          total: m.tokens,
          byHarness: m.by_harness,
        })),
      };
    }

    if (view === 'year') {
      const buckets = MONTH_NAMES.map((name) => ({
        label: name,
        total: 0,
        byHarness: {} as Record<string, number>,
      }));
      for (const d of report.daily) {
        const idx = Number(d.date.slice(5, 7)) - 1;
        if (idx < 0 || idx > 11) continue;
        buckets[idx].total += tokenTotal(d.tokens);
        for (const h of d.by_harness) {
          buckets[idx].byHarness[h.harness] =
            (buckets[idx].byHarness[h.harness] ?? 0) + tokenTotal(h.tokens);
        }
      }
      return { title: `Monthly Usage (${selectedYear})`, defaultMode: 'bar', points: buckets };
    }

    if (view === 'month') {
      return {
        title: `Daily Usage (${selectedMonth})`,
        defaultMode: 'bar',
        points: report.daily.map((d) => {
          const byHarness: Record<string, number> = {};
          for (const h of d.by_harness) {
            byHarness[h.harness] = (byHarness[h.harness] ?? 0) + tokenTotal(h.tokens);
          }
          return { label: d.date.slice(8, 10), total: tokenTotal(d.tokens), byHarness };
        }),
      };
    }

    return {
      title: '24-Hour Usage Breakdown',
      defaultMode: 'bar',
      points: report.hourly_tokens.map((val, h) => ({
        label: String(h).padStart(2, '0'),
        total: val,
        byHarness: {},
      })),
    };
  }, [view, payload.all_monthly, report, selectedYear, selectedMonth]);

  const harnesses = useMemo(() => report.by_harness.map((h) => h.harness), [report.by_harness]);

  return (
    <div className="space-y-4">
      {(view === 'month' || view === 'year') && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 shadow-[0_1px_2px_0_rgba(9,9,11,0.04)]">
          {view === 'month' && (
            <>
              <span className="text-[12px] font-medium text-[var(--muted)]">
                Month ({payload.current_year}):
              </span>
              <select
                value={selectedMonth}
                onChange={(e) => onSelectMonth(e.target.value)}
                className="cursor-pointer rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-[12px]"
              >
                {monthKeys.map((ym) => (
                  <option key={ym} value={ym}>
                    {ym}
                  </option>
                ))}
              </select>
            </>
          )}
          {view === 'year' && (
            <>
              <span className="text-[12px] font-medium text-[var(--muted)]">Year:</span>
              <select
                value={selectedYear}
                onChange={(e) => onSelectYear(e.target.value)}
                className="cursor-pointer rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-[12px]"
              >
                {yearKeys.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
      )}

      <KpiStrip report={report} />

      {view !== 'today' && (
        <UsageTrendChart
          key={`${view}-${selectedMonth}-${selectedYear}`}
          title={trend.title}
          points={trend.points}
          harnesses={harnesses}
          defaultMode={trend.defaultMode}
        />
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <TokenMixBar report={report} />
        <HourlyChart hourly={report.hourly_tokens} />
      </div>

      {(view === 'year' || view === 'all') && <CalendarHeatmap daily={report.daily} />}

      <DataTables report={report} />
    </div>
  );
}
