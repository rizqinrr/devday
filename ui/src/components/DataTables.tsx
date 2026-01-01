import { useState, type ReactNode } from 'react';
import { Cpu, FolderGit2, Monitor, Trophy, Wrench, X } from 'lucide-react';
import { fmtDuration, fmtTokens, harnessColor, tokenTotal } from '../lib/format';
import { detectProvider } from '../lib/providerIcons';
import type { UsageReport } from '../types/devday';
import { Card } from './ui/primitives';

interface RankedRow {
  name: string;
  value: number;
  displayValue: string;
  shortValue: string;
  pct: number;
  meta?: string;
  color?: string;
}

function RankedCard({
  title,
  icon,
  rows,
  emptyText,
  showAll = false,
}: {
  title: string;
  icon: ReactNode;
  rows: RankedRow[];
  emptyText: string;
  showAll?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const visible = showAll ? rows : rows.slice(0, 5);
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
            {!showAll && rows.length > 5 && (
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="cursor-pointer text-[11px] font-medium text-[var(--muted)] transition-colors hover:text-[var(--accent)]"
              >
                View all →
              </button>
            )}
            {showAll && rows.length > 0 && (
              <span className="font-mono text-[11px] text-[var(--muted)]">{rows.length}</span>
            )}
          </div>

          {visible.length === 0 ? (
            <p className="py-4 text-[12px] text-[var(--muted)]">{emptyText}</p>
          ) : (
            <div className="space-y-3">
              {visible.map((r, idx) => (
                <div
                  key={r.name}
                  className="space-y-1 text-[12px]"
                  title={`${r.name}: ${r.displayValue}${r.meta ? ` (${r.meta})` : ''} · ${r.pct.toFixed(1)}%`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 truncate font-mono text-[11.5px] text-[var(--ink)]">
                      <span className="mr-1.5 text-[var(--muted)]">{idx + 1}.</span>
                      {r.name}
                    </div>
                    <div className="flex shrink-0 items-baseline gap-1.5 font-mono tabular-nums">
                      <span className="text-[12px] font-semibold text-[var(--ink)]">
                        {r.shortValue}
                      </span>
                      <span className="text-[10.5px] text-[var(--muted)]">
                        {r.pct.toFixed(0)}%
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(6, (r.pct / maxPct) * 100)}%`,
                        backgroundColor: r.color ?? 'var(--accent)',
                      }}
                    />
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

  const harnessRows: RankedRow[] = report.by_harness.map((h, i) => {
    const v = tokenTotal(h.tokens);
    return {
      name: h.harness,
      value: v,
      displayValue: `${fmtTokens(v)} tokens`,
      shortValue: fmtTokens(v),
      pct: (v / harnessSum) * 100,
      meta: `${h.sessions} sess`,
      color: harnessColor(h.harness, i),
    };
  });

  const modelRows: RankedRow[] = report.by_model.map((m) => {
    const v = tokenTotal(m.tokens);
    return {
      name: m.model,
      value: v,
      displayValue: `${fmtTokens(v)} tokens`,
      shortValue: fmtTokens(v),
      pct: (v / modelSum) * 100,
      meta: `${m.events.toLocaleString()} events`,
      color: '#7c3aed',
    };
  });

  const toolRows: RankedRow[] = report.top_tools.map((t) => ({
    name: t.tool,
    value: t.calls,
    displayValue: `${t.calls.toLocaleString()} calls`,
    shortValue: t.calls >= 1000 ? `${(t.calls / 1000).toFixed(1)}K` : String(t.calls),
    pct: (t.calls / toolSum) * 100,
    color: '#ea580c',
  }));

  const projectRows: RankedRow[] = report.by_project.map((p) => {
    const v = tokenTotal(p.tokens);
    return {
      name: p.project,
      value: v,
      displayValue: `${fmtTokens(v)} tokens`,
      shortValue: fmtTokens(v),
      pct: (v / projectSum) * 100,
      meta: `${p.sessions} sess`,
      color: '#059669',
    };
  });

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Cpu className="h-3.5 w-3.5 text-[#7c3aed]" />
            <h3 className="text-[13px] font-semibold text-[var(--ink)]">All Models</h3>
          </div>
          {modelRows.length > 0 && (
            <span className="font-mono text-[11px] text-[var(--muted)]">
              {modelRows.length} models
            </span>
          )}
        </div>
        {modelRows.length === 0 ? (
          <p className="py-3 text-[12px] text-[var(--muted)]">No model data.</p>
        ) : (
          <div className="grid grid-cols-1 gap-x-6 gap-y-3 md:grid-cols-2 lg:grid-cols-3">
            {modelRows.map((r, idx) => {
              const provider = detectProvider(r.name);
              const maxModelPct = Math.max(...modelRows.map((m) => m.pct), 1);
              return (
                <div
                  key={r.name}
                  className="space-y-1 text-[12px]"
                  title={`${r.name}: ${r.displayValue}${r.meta ? ` (${r.meta})` : ''} · ${r.pct.toFixed(1)}%`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5 font-mono text-[11.5px] text-[var(--ink)]">
                      <span className="w-4 shrink-0 text-[10.5px] text-[var(--muted)]">
                        {idx + 1}.
                      </span>
                      <svg
                        width={13}
                        height={13}
                        viewBox="0 0 24 24"
                        className="shrink-0"
                        style={{ color: provider.color }}
                        aria-label={provider.label}
                        dangerouslySetInnerHTML={{ __html: provider.svgInner }}
                      />
                      <span className="truncate">{r.name}</span>
                    </div>
                    <div className="flex shrink-0 items-baseline gap-1.5 font-mono tabular-nums">
                      <span className="text-[12px] font-semibold text-[var(--ink)]">
                        {r.shortValue}
                      </span>
                      <span className="text-[10.5px] text-[var(--muted)]">
                        {r.pct.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(4, (r.pct / maxModelPct) * 100)}%`,
                        backgroundColor: provider.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
        <RankedCard
          title="Top Harnesses"
          icon={<Trophy className="h-3.5 w-3.5" />}
          rows={harnessRows}
          emptyText="No harness data."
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
