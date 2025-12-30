import { CalendarDays } from 'lucide-react';
import { fmtTokens, tokenTotal } from '../lib/format';
import type { DailySummary } from '../types/devday';
import { Badge, Card, CardHeader } from '../components/ui/primitives';

const LEVELS = ['var(--surface-muted)', '#bbf7d0', '#4ade80', '#16a34a', '#166534'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function CalendarHeatmap({ daily }: { daily: DailySummary[] }) {
  if (daily.length <= 1) return null;

  const map = new Map<string, number>();
  let maxVal = 1;
  for (const d of daily) {
    const val = tokenTotal(d.tokens);
    map.set(d.date, val);
    if (val > maxVal) maxVal = val;
  }

  const dates = [...map.keys()].sort();
  const endDate = new Date(`${dates[dates.length - 1]}T00:00:00Z`);
  const startDate = new Date(endDate);
  startDate.setUTCDate(startDate.getUTCDate() - 364);
  startDate.setUTCDate(startDate.getUTCDate() - startDate.getUTCDay());

  const cell = 13;
  const gap = 3;
  const padL = 6;
  const padT = 6;
  let col = 0;
  let lastMonth = -1;

  const rects: { x: number; y: number; fill: string; title: string }[] = [];
  const monthLabels: { x: number; text: string }[] = [];
  const cur = new Date(startDate);

  while (cur <= endDate) {
    const dow = cur.getUTCDay();
    const iso = cur.toISOString().slice(0, 10);
    const val = map.get(iso) ?? 0;
    const lvl = val === 0 ? 0 : Math.min(4, 1 + Math.floor((val / maxVal) * 3.99));
    const x = padL + col * (cell + gap);
    const y = padT + dow * (cell + gap);
    rects.push({ x, y, fill: LEVELS[lvl], title: `${iso}: ${fmtTokens(val)} tokens` });

    if (dow === 0 && cur.getUTCMonth() !== lastMonth) {
      lastMonth = cur.getUTCMonth();
      monthLabels.push({ x, text: MONTHS[lastMonth] });
    }
    cur.setUTCDate(cur.getUTCDate() + 1);
    if (cur.getUTCDay() === 0) col += 1;
  }

  const W = padL + (col + 1) * (cell + gap) + 8;
  const H = padT + 7 * (cell + gap) + 20;

  return (
    <Card>
      <CardHeader
        title="Contribution Calendar (Last 1 Year)"
        icon={<CalendarDays className="h-4 w-4 text-[#16a34a]" />}
        right={<Badge>{daily.length} active days</Badge>}
      />
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="min-w-0 flex-1 overflow-x-auto">
          <svg className="block h-auto w-full min-w-[680px]" viewBox={`0 0 ${W} ${H}`}>
            {rects.map((r, i) => (
              <rect key={i} x={r.x} y={r.y} width={cell} height={cell} rx={3} fill={r.fill}>
                <title>{r.title}</title>
              </rect>
            ))}
            {monthLabels.map((m, i) => (
              <text
                key={`${m.text}-${i}`}
                x={m.x}
                y={H - 4}
                fill="var(--muted)"
                fontFamily="ui-monospace, monospace"
                fontSize={11}
              >
                {m.text}
              </text>
            ))}
          </svg>
        </div>

        <div className="flex shrink-0 items-center gap-3 self-end font-mono text-[11px] text-[var(--muted)] lg:flex-col lg:items-start lg:gap-1.5 lg:self-center">
          {[
            { fill: LEVELS[0], label: '0' },
            { fill: LEVELS[1], label: 'Low' },
            { fill: LEVELS[2], label: 'Mid' },
            { fill: LEVELS[3], label: 'High' },
            { fill: LEVELS[4], label: 'Peak' },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-1.5">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full border border-[var(--border)]"
                style={{ backgroundColor: item.fill }}
              />
              <span>{item.label}</span>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
