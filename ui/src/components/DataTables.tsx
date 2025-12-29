import { fmtCost, fmtDuration, fmtTokens, harnessColor, tokenTotal } from '../lib/format';
import type { UsageReport } from '../types/devday';
import { Badge, Card, CardHeader } from './ui/primitives';

export function DataTables({ report }: { report: UsageReport }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="By Harness" />
          {report.by_harness.length === 0 ? (
            <p className="text-[13px] text-[var(--muted)]">No harness data.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[11px] tracking-[0.05em] text-[var(--muted)] uppercase">
                    <th className="py-2 text-left font-semibold">Harness</th>
                    <th className="py-2 text-right font-semibold">Sessions</th>
                    <th className="py-2 text-right font-semibold">Events</th>
                    <th className="py-2 text-right font-semibold">Tokens</th>
                    <th className="py-2 text-right font-semibold">Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {report.by_harness.map((h, i) => (
                    <tr key={h.harness} className="border-b border-[var(--border)] last:border-0">
                      <td className="py-2">
                        <span
                          className="mr-2 inline-block h-2 w-2 rounded-full align-middle"
                          style={{ backgroundColor: harnessColor(h.harness, i) }}
                        />
                        {h.harness}
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums">{h.sessions}</td>
                      <td className="py-2 text-right font-mono tabular-nums">
                        {h.events.toLocaleString()}
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums">
                        {fmtTokens(tokenTotal(h.tokens))}
                      </td>
                      <td className="py-2 text-right font-mono text-[12px] tabular-nums">
                        {fmtCost(h.costs)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card>
          <CardHeader title="Top Models" />
          {report.by_model.length === 0 ? (
            <p className="text-[13px] text-[var(--muted)]">No model data.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[11px] tracking-[0.05em] text-[var(--muted)] uppercase">
                    <th className="py-2 text-left font-semibold">Model</th>
                    <th className="py-2 text-right font-semibold">Events</th>
                    <th className="py-2 text-right font-semibold">Tokens</th>
                  </tr>
                </thead>
                <tbody>
                  {report.by_model.slice(0, 12).map((m) => (
                    <tr key={m.model} className="border-b border-[var(--border)] last:border-0">
                      <td className="py-2 font-mono text-[12px]">{m.model}</td>
                      <td className="py-2 text-right font-mono tabular-nums">
                        {m.events.toLocaleString()}
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums">
                        {fmtTokens(tokenTotal(m.tokens))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Top Tools" right={<Badge>names only</Badge>} />
          {report.top_tools.length === 0 ? (
            <p className="text-[13px] text-[var(--muted)]">No tool calls recorded.</p>
          ) : (
            <table className="w-full border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-[var(--border)] text-[11px] tracking-[0.05em] text-[var(--muted)] uppercase">
                  <th className="py-2 text-left font-semibold">Tool</th>
                  <th className="py-2 text-right font-semibold">Calls</th>
                </tr>
              </thead>
              <tbody>
                {report.top_tools.slice(0, 10).map((t) => (
                  <tr key={t.tool} className="border-b border-[var(--border)] last:border-0">
                    <td className="py-2 font-mono text-[12px]">{t.tool}</td>
                    <td className="py-2 text-right font-mono tabular-nums">
                      {t.calls.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>

        <Card>
          <CardHeader title="Projects" right={<Badge>local-only</Badge>} />
          {report.by_project.length === 0 ? (
            <p className="text-[13px] text-[var(--muted)]">No project metadata.</p>
          ) : (
            <table className="w-full border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-[var(--border)] text-[11px] tracking-[0.05em] text-[var(--muted)] uppercase">
                  <th className="py-2 text-left font-semibold">Project</th>
                  <th className="py-2 text-right font-semibold">Sessions</th>
                  <th className="py-2 text-right font-semibold">Tokens</th>
                </tr>
              </thead>
              <tbody>
                {report.by_project.slice(0, 10).map((p) => (
                  <tr key={p.project} className="border-b border-[var(--border)] last:border-0">
                    <td className="py-2 font-mono text-[12px]">{p.project}</td>
                    <td className="py-2 text-right font-mono tabular-nums">{p.sessions}</td>
                    <td className="py-2 text-right font-mono tabular-nums">
                      {fmtTokens(tokenTotal(p.tokens))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader title="Focused Applications" />
        {report.by_app.length === 0 ? (
          <p className="text-[13px] text-[var(--muted)]">
            No app activity recorded yet. Run <code className="font-mono">devday watch</code> to
            track focused applications.
          </p>
        ) : (
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-[var(--border)] text-[11px] tracking-[0.05em] text-[var(--muted)] uppercase">
                <th className="py-2 text-left font-semibold">Application</th>
                <th className="py-2 text-right font-semibold">Duration</th>
              </tr>
            </thead>
            <tbody>
              {report.by_app.slice(0, 12).map((a) => (
                <tr key={a.app_name} className="border-b border-[var(--border)] last:border-0">
                  <td className="py-2">{a.app_name}</td>
                  <td className="py-2 text-right font-mono tabular-nums">
                    {fmtDuration(a.duration_secs)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
