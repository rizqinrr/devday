import { useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fmtTokens, harnessColor } from '../lib/format';
import { Card } from '../components/ui/primitives';

export interface TrendPoint {
  label: string;
  total: number;
  byHarness: Record<string, number>;
}

export function UsageTrendChart({
  title,
  points,
  harnesses,
  defaultMode = 'bar',
}: {
  title: string;
  points: TrendPoint[];
  harnesses: string[];
  defaultMode?: 'bar' | 'line';
}) {
  const [mode, setMode] = useState<'bar' | 'line'>(defaultMode);
  const [disabled, setDisabled] = useState<Set<string>>(new Set());

  const activeHarnesses = useMemo(
    () => harnesses.filter((h) => !disabled.has(h)),
    [harnesses, disabled],
  );

  const chartData = useMemo(
    () =>
      points.map((pt) => {
        const row: Record<string, string | number> = { label: pt.label };
        let sum = 0;
        for (const h of activeHarnesses) {
          const val = pt.byHarness[h] ?? 0;
          row[h] = val;
          sum += val;
        }
        row.total = sum;
        return row;
      }),
    [points, activeHarnesses],
  );

  function toggleHarness(name: string) {
    setDisabled((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[var(--ink)]">{title}</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {harnesses.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {harnesses.map((h, i) => {
                const isOff = disabled.has(h);
                const color = harnessColor(h, i);
                return (
                  <button
                    key={h}
                    type="button"
                    onClick={() => toggleHarness(h)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] font-medium transition-all ${
                      isOff
                        ? 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted)] opacity-45'
                        : i === 0
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-white shadow-[0_1px_2px_rgba(37,99,235,0.25)]'
                          : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--accent)]'
                    }`}
                  >
                    {i > 0 && (
                      <span
                        className="inline-block h-2 w-2 rounded-full"
                        style={{ backgroundColor: color }}
                      />
                    )}
                    {h}
                  </button>
                );
              })}
            </div>
          )}

          <div className="inline-flex rounded-full border border-[var(--border)] bg-[var(--surface-muted)] p-0.5">
            <button
              type="button"
              onClick={() => setMode('bar')}
              className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                mode === 'bar'
                  ? 'bg-[var(--accent)] text-white'
                  : 'text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              Bar
            </button>
            <button
              type="button"
              onClick={() => setMode('line')}
              className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                mode === 'line'
                  ? 'bg-[var(--accent)] text-white'
                  : 'text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              Area
            </button>
          </div>
        </div>
      </div>

      {chartData.length === 0 ? (
        <div className="py-10 text-center text-[13px] text-[var(--muted)]">
          No usage entries in this range.
        </div>
      ) : (
        <div className="h-[250px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            {mode === 'bar' ? (
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 2 }}>
                <CartesianGrid stroke="var(--grid)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--muted)', fontSize: 11, fontFamily: 'ui-monospace, monospace' }}
                  axisLine={{ stroke: 'var(--border)' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => fmtTokens(Number(v))}
                  tick={{ fill: 'var(--muted)', fontSize: 11, fontFamily: 'ui-monospace, monospace' }}
                  axisLine={false}
                  tickLine={false}
                  width={54}
                />
                <Tooltip
                  formatter={(value) => fmtTokens(Number(value))}
                  contentStyle={{
                    backgroundColor: 'var(--surface)',
                    color: 'var(--ink)',
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    boxShadow: '0 8px 20px rgba(15,23,42,0.12)',
                    fontSize: 12,
                    fontFamily: 'ui-monospace, monospace',
                  }}
                />
                {activeHarnesses.map((h, i) => (
                  <Bar
                    key={h}
                    dataKey={h}
                    stackId="tokens"
                    fill={harnessColor(h, i)}
                    radius={i === activeHarnesses.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                    isAnimationActive={false}
                  />
                ))}
              </BarChart>
            ) : (
              <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 2 }}>
                <defs>
                  <linearGradient id="trendAreaFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="var(--accent)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--grid)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--muted)', fontSize: 11, fontFamily: 'ui-monospace, monospace' }}
                  axisLine={{ stroke: 'var(--border)' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => fmtTokens(Number(v))}
                  tick={{ fill: 'var(--muted)', fontSize: 11, fontFamily: 'ui-monospace, monospace' }}
                  axisLine={false}
                  tickLine={false}
                  width={54}
                />
                <Tooltip
                  formatter={(value) => fmtTokens(Number(value))}
                  contentStyle={{
                    backgroundColor: 'var(--surface)',
                    color: 'var(--ink)',
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    boxShadow: '0 8px 20px rgba(15,23,42,0.12)',
                    fontSize: 12,
                    fontFamily: 'ui-monospace, monospace',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  stroke="var(--accent)"
                  strokeWidth={2.2}
                  fill="url(#trendAreaFill)"
                  isAnimationActive={false}
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
