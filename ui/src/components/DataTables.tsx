import { useState, type ReactNode } from 'react';
import { Cpu, FolderGit2, Monitor, Trophy, Wrench, X } from 'lucide-react';
import { fmtDuration, fmtTokens, tokenTotal } from '../lib/format';
import type { UsageReport } from '../types/devday';
import { Card } from './ui/primitives';

interface RankedRow {
  name: string;
  value: number;
  displayValue: string;
  pct: number;
  meta?: string;
}

function RankedCard({
  title,
  icon,
  rows,
  emptyText,
}: {
  title: string;
  icon: ReactNode;
  rows: RankedRow[];
  emptyText: string;
}) {
  const [open, setOpen] = useState(false);
  const top = rows.slice(0, 5);
  const maxPct = Math.max(...rows.map((r) => r.pct), 1);

  return (
    <>
      <Card className="flex flex-col justify-between p-4">
        <div>
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-[var(--accent)]">{icon}</span>
              <h3 className="text-[13px] font-semibold text-[var(--ink)]">{title}</h3>
            </div>
            {rows.length > 5 && (
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="cursor-pointer text-[11px] font-medium text-[var(--muted)] transition-colors hover:text-[var(--accent)]"
              >
                View all →
              </button>
            )}
          </div>

          {top.length === 0 ? (
            <p className="py-4 text-[12px] text-[var(--muted)]">{emptyText}</p>
          ) : (
            <div className="space-y-2.5">
              {top.map((r, idx) => (
                <div
                  key={r.name}
                  className="grid grid-cols-[minmax(0,1fr)_52px_46px] items-center gap-2 text-[12px]"
                  title={`${r.name}: ${r.displayValue}${r.meta ? ` (${r.meta})` : ''}`}
                >
                  <div className="truncate font-mono text-[11.5px] text-[var(--ink)]">
                    <span className="mr-1.5 text-[var(--muted)]">{idx + 1}.</span>
                    {r.name}
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                    <div
                      className="h-full rounded-full bg-[var(--accent)]"
                      style={{ width: `${Math.max(8, (r.pct / maxPct) * 100)}%` }}
                    />
                  </div>
                  <div className="text-right font-mono text-[11px] font-medium tabular-nums text-[var(--muted)]">
                    {r.pct.toFixed(1)}%
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
          onClick={() => setOpen(false)}
        >
          <div
            className="max-h-[80vh] w-full max-w-[540px] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <span className="text-[var(--accent)]">{icon}</span>
                <h3 className="text-[14px] font-semibold text-[var(--ink)]">
                  {title} ({rows.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close modal"
                className="cursor-pointer rounded-lg p-1 text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[65vh] overflow-y-auto px-5 py-3">
              {rows.map((r, idx) => (
                <div
                  key={r.name}
                  className="flex items-center justify-between gap-3 border-b border-[var(--border)] py-2 text-[12px] last:border-0"
                >
                  <div className="min-w-0 truncate font-mono text-[var(--ink)]">
                    <span className="mr-2 text-[var(--muted)]">{idx + 1}.</span>
                    {r.name}
                  </div>
                  <div className="flex shrink-0 items-center gap-3 font-mono text-[11px] tabular-nums">
                    <span className="text-[var(--ink)]">{r.displayValue}</span>
                    <span className="w-11 text-right text-[var(--muted)]">{r.pct.toFixed(1)}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function DataTables({ report }: { report: UsageReport }) {
  const harnessSum = Math.max(
    report.by_harness.reduce((acc, h) => acc + tokenTotal(h.tokens), 0),
    1,
  );
  const modelSum = Math.max(
    report.by_model.reduce((acc, m) => acc + tokenTotal(m.tokens), 0),
    1,
  );
  const toolSum = Math.max(
    report.top_tools.reduce((acc, t) => acc + t.calls, 0),
    1,
  );
  const projectSum = Math.max(
    report.by_project.reduce((acc, p) => acc + tokenTotal(p.tokens), 0),
    1,
  );

  const harnessRows: RankedRow[] = report.by_harness.map((h) => {
    const v = tokenTotal(h.tokens);
    return {
      name: h.harness,
      value: v,
      displayValue: fmtTokens(v),
      pct: (v / harnessSum) * 100,
      meta: `${h.sessions} sess`,
    };
  });

  const modelRows: RankedRow[] = report.by_model.map((m) => {
    const v = tokenTotal(m.tokens);
    return {
      name: m.model,
      value: v,
      displayValue: fmtTokens(v),
      pct: (v / modelSum) * 100,
      meta: `${m.events.toLocaleString()} events`,
    };
  });

  const toolRows: RankedRow[] = report.top_tools.map((t) => ({
    name: t.tool,
    value: t.calls,
    displayValue: `${t.calls.toLocaleString()} calls`,
    pct: (t.calls / toolSum) * 100,
  }));

  const projectRows: RankedRow[] = report.by_project.map((p) => {
    const v = tokenTotal(p.tokens);
    return {
      name: p.project,
      value: v,
      displayValue: fmtTokens(v),
      pct: (v / projectSum) * 100,
      meta: `${p.sessions} sess`,
    };
  });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-4">
        <RankedCard
          title="Top Harnesses"
          icon={<Trophy className="h-3.5 w-3.5" />}
          rows={harnessRows}
          emptyText="No harness data."
        />
        <RankedCard
          title="Top Models"
          icon={<Cpu className="h-3.5 w-3.5" />}
          rows={modelRows}
          emptyText="No model data."
        />
        <RankedCard
          title="Top Tools"
          icon={<Wrench className="h-3.5 w-3.5" />}
          rows={toolRows}
          emptyText="No tool calls recorded."
        />
        <RankedCard
          title="Local Projects"
          icon={<FolderGit2 className="h-3.5 w-3.5" />}
          rows={projectRows}
          emptyText="No local project metadata."
        />
      </div>

      {report.by_app.length > 0 && (
        <Card className="p-4">
          <div className="mb-3 flex items-center gap-2">
            <Monitor className="h-4 w-4 text-[var(--accent)]" />
            <h3 className="text-[13px] font-semibold text-[var(--ink)]">Focused Applications</h3>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {report.by_app.slice(0, 8).map((a) => (
              <div
                key={a.app_name}
                className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-[12px]"
              >
                <span className="truncate font-medium text-[var(--ink)]">{a.app_name}</span>
                <span className="font-mono text-[11px] tabular-nums text-[var(--muted)]">
                  {fmtDuration(a.duration_secs)}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
