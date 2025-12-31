import { Clock } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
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
  }));

  return (
    <Card>
      <CardHeader
        title="24-Hour Activity"
        icon={<Clock className="h-4 w-4 text-[#059669]" />}
        right={
          <Badge>
            {peakHour >= 0
              ? `peak ${String(peakHour).padStart(2, '0')}:00 · ${fmtTokens(peakVal)}`
              : 'no activity'}
          </Badge>
        }
      />
      <div className="h-[186px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="hourlyAreaFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#059669" stopOpacity={0.28} />
                <stop offset="100%" stopColor="#059669" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--grid)" vertical={false} />
            <XAxis
              dataKey="hour"
              interval={1}
              tick={{ fill: 'var(--muted)', fontSize: 11, fontFamily: 'ui-monospace, monospace' }}
              axisLine={{ stroke: 'var(--border)' }}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(v) => fmtTokens(Number(v))}
              tick={{ fill: 'var(--muted)', fontSize: 11, fontFamily: 'ui-monospace, monospace' }}
              axisLine={false}
              tickLine={false}
              width={48}
            />
            <Tooltip
              formatter={(value) => fmtTokens(Number(value))}
              labelFormatter={(lbl) => `${lbl}:00`}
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
              dataKey="tokens"
              stroke="#059669"
              strokeWidth={2.2}
              fill="url(#hourlyAreaFill)"
              dot={{ r: 2.5, fill: '#059669', strokeWidth: 0 }}
              activeDot={{ r: 4.5, fill: '#059669' }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
