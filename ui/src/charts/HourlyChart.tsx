import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fmtTokens } from '../lib/format';
import { Badge, Card, CardHeader } from '../components/ui/primitives';

export function HourlyChart({ hourly }: { hourly: number[] }) {
  const safe = hourly.length === 24 ? hourly : new Array<number>(24).fill(0);
  let peakHour = -1;
  let peakVal = 0;
  safe.forEach((v, h) => {
    if (v > peakVal) {
      peakVal = v;
      peakHour = h;
    }
  });

  const data = safe.map((tokens, h) => ({
    hour: String(h).padStart(2, '0'),
    tokens,
    isPeak: h === peakHour && tokens > 0,
  }));

  return (
    <Card>
      <CardHeader
        title="24-Hour Activity (00–23)"
        right={
          <Badge>
            {peakHour >= 0 ? `peak ${String(peakHour).padStart(2, '0')}:00` : 'no activity'}
          </Badge>
        }
      />
      <div className="h-[150px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
            <XAxis
              dataKey="hour"
              interval={2}
              tick={{ fill: '#4b5563', fontSize: 11, fontFamily: 'ui-monospace, monospace' }}
              axisLine={{ stroke: '#d1d5db' }}
              tickLine={false}
            />
            <YAxis hide />
            <Tooltip
              formatter={(value) => fmtTokens(Number(value))}
              labelFormatter={(lbl) => `${lbl}:00`}
              contentStyle={{
                backgroundColor: '#ffffff',
                border: '1px solid #e4e4e7',
                borderRadius: 8,
                boxShadow: '0 4px 12px rgba(9,9,11,0.08)',
                fontSize: 12,
                fontFamily: 'ui-monospace, monospace',
              }}
            />
            <Bar dataKey="tokens" radius={[3, 3, 0, 0]} isAnimationActive={false}>
              {data.map((entry) => (
                <Cell
                  key={entry.hour}
                  fill={entry.isPeak ? '#c2410c' : entry.tokens > 0 ? '#2563eb' : '#d1d5db'}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
