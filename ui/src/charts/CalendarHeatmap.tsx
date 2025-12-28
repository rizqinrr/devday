import { fmtTokens, tokenTotal } from '../lib/format';
import type { DailySummary } from '../types/devday';
import { Badge, Card, CardHeader } from '../components/ui/primitives';

const LEVELS = ['#e5e7eb', '#bfdbfe', '#60a5fa', '#2563eb', '#1e3a8a'];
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
  const padL = 32;
  const padT = 18;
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
  const H = padT + 7 * (cell + gap) + 4;

  return (
    <Card>
      <CardHeader title="Calendar Heatmap" right={<Badge>{daily.length} active days</Badge>} />
      <div className="overflow-x-auto">
        <svg className="block h-auto w-full min-w-[680px]" viewBox={`0 0 ${W} ${H}`}>
          {monthLabels.map((m, i) => (
            <text
              key={`${m.text}-${i}`}
              x={m.x}
              y={12}
              fill="#4b5563"
              fontFamily="ui-monospace, monospace"
              fontSize={11}
            >
              {m.text}
            </text>
          ))}
          {[
            [1, 'Mon'],
            [3, 'Wed'],
            [5, 'Fri'],
          ].map(([row, lbl]) => (
            <text
              key={lbl as string}
              x={0}
              y={padT + (row as number) * (cell + gap) + 10}
              fill="#4b5563"
              fontFamily="ui-monospace, monospace"
              fontSize={11}
            >
              {lbl}
            </text>
          ))}
          {rects.map((r, i) => (
            <rect key={i} x={r.x} y={r.y} width={cell} height={cell} rx={2} fill={r.fill}>
              <title>{r.title}</title>
            </rect>
          ))}
        </svg>
      </div>
    </Card>
  );
}
