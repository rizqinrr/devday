import { useEffect, useState } from 'react';
import { Button } from './components/ui/primitives';
import { loadDashboardPayload } from './lib/data';
import type { DashboardPayload } from './types/devday';
import { AnalyticsView } from './views/AnalyticsView';
import { WrappedView } from './views/WrappedView';

type ViewTab = 'today' | 'month' | 'year' | 'all' | 'wrapped';

export function App() {
  const [payload, setPayload] = useState<DashboardPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<ViewTab>('all');
  const [selectedMonth, setSelectedMonth] = useState('');
  const [selectedYear, setSelectedYear] = useState('');

  useEffect(() => {
    loadDashboardPayload()
      .then((data) => {
        setPayload(data);
        const months = Object.keys(data.by_month_current_year).sort().reverse();
        const years = Object.keys(data.by_year).sort().reverse();
        setSelectedMonth(months[0] ?? `${data.current_year}-01`);
        setSelectedYear(years[0] ?? String(data.current_year));
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Failed to load data');
      });
  }, []);

  if (error) {
    return (
      <div className="mx-auto max-w-[680px] p-8 font-mono text-[13px] text-[#b91c1c]">
        devday: {error}
      </div>
    );
  }

  if (!payload) {
    return (
      <div className="mx-auto max-w-[680px] p-8 font-mono text-[13px] text-[var(--muted)]">
        Loading…
      </div>
    );
  }

  const tabs: { id: ViewTab; label: string }[] = [
    { id: 'today', label: 'Today' },
    { id: 'month', label: 'Month' },
    { id: 'year', label: 'Year' },
    { id: 'all', label: 'All' },
    { id: 'wrapped', label: 'Wrapped' },
  ];

  return (
    <div className="mx-auto max-w-[1160px] px-5 pt-7 pb-16">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-[var(--border)] pb-4">
        <div>
          <h1 className="m-0 text-[22px] font-bold tracking-[-0.02em]">devday</h1>
          <div className="mt-0.5 font-mono text-[12px] text-[var(--muted)]">
            {payload.all.timezone} · {payload.all.sessions} sessions ·{' '}
            {payload.all.events.toLocaleString()} events
          </div>
        </div>
        <nav className="flex flex-wrap gap-1.5">
          {tabs.map((t) => (
            <Button key={t.id} active={view === t.id} onClick={() => setView(t.id)}>
              {t.label}
            </Button>
          ))}
        </nav>
      </header>

      {view === 'wrapped' ? (
        <WrappedView payload={payload} />
      ) : (
        <AnalyticsView
          view={view}
          payload={payload}
          selectedMonth={selectedMonth}
          selectedYear={selectedYear}
          onSelectMonth={setSelectedMonth}
          onSelectYear={setSelectedYear}
        />
      )}
    </div>
  );
}
