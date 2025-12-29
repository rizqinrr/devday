import { useMemo, useState } from 'react';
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
import { Button, Card, CardHeader } from '../components/ui/primitives';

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
      <CardHeader
        title={title}
        right={
          <div className="flex flex-wrap items-center gap-1.5">
            <Button active={mode === 'bar'} onClick={() => setMode('bar')}>
              Stacked Bar
            </Button>
            <Button active={mode === 'line'} onClick={() => setMode('line')}>
              Line / Area
            </Button>
          </div>
        }
      />

      {harnesses.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-1.5">
          {harnesses.map((h, i) => {
            const isOff = disabled.has(h);
            return (
              <button
                key={h}
                type="button"
                onClick={() => toggleHarness(h)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 font-mono text-[11px] transition-opacity ${
                  isOff ? 'opacity-35' : 'opacity-100'
                }`}
              >
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: harnessColor(h, i) }}
                />
                {h}
              </button>
            );
          })}
        </div>
      )}

      {chartData.length === 0 ? (
        <div className="py-8 text-center text-[13px] text-[var(--muted)]">
          No usage entries in this range.
        </div>
      ) : (
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            {mode === 'bar' ? (
              <BarChart data={chartData} margin={{ top: 6, right: 12, left: 4, bottom: 4 }}>
                <CartesianGrid stroke="#e5e7eb" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#4b5563', fontSize: 11, fontFamily: 'ui-monospace, monospace' }}
                  axisLine={{ stroke: '#d1d5db' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => fmtTokens(Number(v))}
                  tick={{ fill: '#4b5563', fontSize: 11, fontFamily: 'ui-monospace, monospace' }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip
                  formatter={(value) => fmtTokens(Number(value))}
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #e4e4e7',
                    borderRadius: 8,
                    boxShadow: '0 4px 12px rgba(9,9,11,0.08)',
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
              <AreaChart data={chartData} margin={{ top: 6, right: 12, left: 4, bottom: 4 }}>
                <CartesianGrid stroke="#e5e7eb" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#4b5563', fontSize: 11, fontFamily: 'ui-monospace, monospace' }}
                  axisLine={{ stroke: '#d1d5db' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => fmtTokens(Number(v))}
                  tick={{ fill: '#4b5563', fontSize: 11, fontFamily: 'ui-monospace, monospace' }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip
                  formatter={(value) => fmtTokens(Number(value))}
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #e4e4e7',
                    borderRadius: 8,
                    boxShadow: '0 4px 12px rgba(9,9,11,0.08)',
                    fontSize: 12,
                    fontFamily: 'ui-monospace, monospace',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  stroke="#1d4ed8"
                  strokeWidth={2}
                  fill="#2563eb"
                  fillOpacity={0.14}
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
