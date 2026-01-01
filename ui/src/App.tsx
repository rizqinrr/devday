import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Calendar, Moon, RefreshCw, Sun } from 'lucide-react';
import { getLiveConfig, loadDashboardPayload } from './lib/data';
import type { DashboardPayload } from './types/devday';
import { AnalyticsView } from './views/AnalyticsView';
import { WrappedView } from './views/WrappedView';

type ViewTab = 'today' | 'month' | 'year' | 'all' | 'wrapped';

function DevdayWordmark() {
  return (
    <span
      className="select-none font-serif text-[24px] leading-none font-bold italic tracking-[-0.03em] text-[var(--ink)]"
    >
      devday<span className="text-[var(--accent)] not-italic">.</span>
    </span>
  );
}

function GithubMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 0.5C5.37 0.5 0 5.87 0 12.5c0 5.3 3.44 9.8 8.2 11.39.6.11.82-.26.82-.58 0-.29-.01-1.04-.02-2.04-3.34.73-4.04-1.61-4.04-1.61-.55-1.39-1.33-1.76-1.33-1.76-1.09-.74.08-.73.08-.73 1.2.09 1.84 1.24 1.84 1.24 1.07 1.83 2.81 1.3 3.5.99.11-.78.42-1.3.76-1.6-2.66-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.12-.3-.54-1.52.12-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23.66 1.66.24 2.88.12 3.18.77.84 1.24 1.91 1.24 3.22 0 4.61-2.81 5.62-5.49 5.92.43.37.82 1.1.82 2.22 0 1.6-.01 2.89-.01 3.29 0 .32.22.7.83.58C20.57 22.3 24 17.8 24 12.5 24 5.87 18.63 0.5 12 0.5z" />
    </svg>
  );
}

export function App() {
  const [payload, setPayload] = useState<DashboardPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<ViewTab>('all');
  const [selectedMonth, setSelectedMonth] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const live = useMemo(() => getLiveConfig(), []);
  const [dark, setDark] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('devday-theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try {
      window.localStorage.setItem('devday-theme', dark ? 'dark' : 'light');
    } catch {
      // ignore storage errors on file:// origins
    }
  }, [dark]);

  const refreshData = useCallback((force = false) => {
    setRefreshing(true);
    loadDashboardPayload(force)
      .then((data) => {
        setPayload(data);
        setSelectedMonth((prev) => {
          if (prev && data.by_month_current_year[prev]) return prev;
          const months = Object.keys(data.by_month_current_year).sort().reverse();
          return months[0] ?? `${data.current_year}-01`;
        });
        setSelectedYear((prev) => {
          if (prev && data.by_year[prev]) return prev;
          const years = Object.keys(data.by_year).sort().reverse();
          return years[0] ?? String(data.current_year);
        });
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Failed to load data');
      })
      .finally(() => setRefreshing(false));
  }, []);

  useEffect(() => {
    refreshData(false);
  }, [refreshData]);

  useEffect(() => {
    if (!live.enabled) return;
    const id = window.setInterval(() => {
      if (!document.hidden) {
        refreshData(false);
      }
    }, live.intervalMs);
    return () => window.clearInterval(id);
  }, [live, refreshData]);

  const monthKeys = useMemo(
    () => (payload ? Object.keys(payload.by_month_current_year).sort().reverse() : []),
    [payload],
  );
  const yearKeys = useMemo(
    () => (payload ? Object.keys(payload.by_year).sort().reverse() : []),
    [payload],
  );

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
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1220px] flex-wrap items-center justify-between gap-3 px-5 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <DevdayWordmark />
            {live.enabled && (
              <button
                type="button"
                onClick={() => refreshData(true)}
                title="Live auto-refresh active — click to refresh now"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#bbf7d0] bg-[#f0fdf4] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#15803d] dark:border-[#166534] dark:bg-[#052e16] dark:text-[#4ade80]"
              >
                <span className="h-2 w-2 rounded-full bg-[#16a34a]" />
                Live
                <RefreshCw className={`h-3 w-3 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
            )}
            <span className="hidden h-4 w-px bg-[var(--border)] sm:inline-block" />
            <span className="font-mono text-[12px] text-[var(--muted)]">
              {payload.all.timezone} · {payload.all.sessions.toLocaleString()} sessions ·{' '}
              {payload.all.events.toLocaleString()} events
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {view === 'month' && monthKeys.length > 0 && (
              <label className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-[12px] text-[var(--ink)]">
                <Calendar className="h-3.5 w-3.5 text-[var(--muted)]" />
                <select
                  aria-label="Select month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="cursor-pointer bg-transparent outline-none"
                >
                  {monthKeys.map((ym) => (
                    <option key={ym} value={ym} className="bg-[var(--surface)] text-[var(--ink)]">
                      {ym}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {view === 'year' && yearKeys.length > 0 && (
              <label className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-[12px] text-[var(--ink)]">
                <Calendar className="h-3.5 w-3.5 text-[var(--muted)]" />
                <select
                  aria-label="Select year"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="cursor-pointer bg-transparent outline-none"
                >
                  {yearKeys.map((y) => (
                    <option key={y} value={y} className="bg-[var(--surface)] text-[var(--ink)]">
                      {y}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <nav
              aria-label="Dashboard views"
              className="inline-flex items-center rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-1"
            >
              {tabs.map((t) => {
                const active = view === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setView(t.id)}
                    className={`cursor-pointer rounded-lg px-3 py-1 text-[12px] font-medium transition-all ${
                      active
                        ? 'bg-[var(--surface)] text-[var(--accent)] shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                        : 'text-[var(--muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              aria-label="Toggle color theme"
              title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] p-1 text-[var(--muted)] transition-colors hover:border-[var(--accent)]"
            >
              <span
                className={`inline-flex h-6 w-6 items-center justify-center rounded-full transition-colors ${
                  !dark ? 'bg-[var(--surface)] text-[var(--accent)] shadow-xs' : ''
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
              </span>
              <span
                className={`inline-flex h-6 w-6 items-center justify-center rounded-full transition-colors ${
                  dark ? 'bg-[var(--surface)] text-[var(--accent)] shadow-xs' : ''
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
              </span>
            </button>

            <a
              href="https://rizqinrr.github.io/devday/docs/"
              target="_blank"
              rel="noreferrer"
              aria-label="Open devday documentation"
              title="Documentation (rizqinrr.github.io/devday/docs)"
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[12px] font-medium text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Docs</span>
            </a>

            <a
              href="https://github.com/rizqinrr/devday"
              target="_blank"
              rel="noreferrer"
              aria-label="View devday on GitHub"
              title="github.com/rizqinrr/devday"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              <GithubMark />
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1220px] px-5 pt-5 pb-14">
        {view === 'wrapped' ? (
          <WrappedView payload={payload} />
        ) : (
          <AnalyticsView
            view={view}
            payload={payload}
            selectedMonth={selectedMonth}
            selectedYear={selectedYear}
          />
        )}
      </main>
    </div>
  );
}
