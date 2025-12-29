import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '../components/ui/primitives';
import { fmtCost, fmtTokens, harnessColor, tokenTotal } from '../lib/format';
import type { DashboardPayload, WrappedSummary } from '../types/devday';

type Ratio = 'mobile' | 'square' | 'wide';

function escXml(s: string): string {
  return s.replace(/[&<>"']/g, (ch) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] ?? ch),
  );
}

function buildSvg(w: WrappedSummary, ratio: Ratio): string {
  const [W, H] = ratio === 'mobile' ? [540, 960] : ratio === 'square' ? [720, 720] : [960, 540];
  const topTool = w.top_tools[0] ? `${w.top_tools[0].tool} (${w.top_tools[0].calls})` : '-';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="#f4f4f5"/>
  <rect x="28" y="28" width="${W - 56}" height="${H - 56}" rx="20" fill="#ffffff" stroke="#e4e4e7" stroke-width="2"/>
  <text x="56" y="76" fill="#c2410c" font-family="ui-monospace,monospace" font-size="14" font-weight="700">DEVDAY · YEAR IN REVIEW</text>
  <text x="56" y="136" fill="#111827" font-family="system-ui,sans-serif" font-size="60" font-weight="800">${escXml(String(w.year))}</text>
  <line x1="56" y1="164" x2="${W - 56}" y2="164" stroke="#d1d5db"/>
  <text x="56" y="196" fill="#4b5563" font-family="system-ui,sans-serif" font-size="13">TOTAL TOKENS</text>
  <text x="56" y="248" fill="#111827" font-family="ui-monospace,monospace" font-size="48" font-weight="700">${escXml(fmtTokens(tokenTotal(w.tokens)))}</text>
  <text x="56" y="276" fill="#4b5563" font-family="ui-monospace,monospace" font-size="14">${w.sessions} sessions · ${w.events} events · cache hit ${(w.cache_hit_ratio * 100).toFixed(1)}%</text>
  <line x1="56" y1="298" x2="${W - 56}" y2="298" stroke="#d1d5db"/>
  <text x="56" y="338" fill="#4b5563" font-family="system-ui,sans-serif" font-size="12">ACTIVE DAYS</text>
  <text x="56" y="366" fill="#111827" font-family="ui-monospace,monospace" font-size="24" font-weight="700">${w.active_days}</text>
  <text x="${Math.round(W / 2)}" y="338" fill="#4b5563" font-family="system-ui,sans-serif" font-size="12">LONGEST STREAK</text>
  <text x="${Math.round(W / 2)}" y="366" fill="#111827" font-family="ui-monospace,monospace" font-size="24" font-weight="700">${w.longest_streak} days</text>
  <text x="56" y="416" fill="#4b5563" font-family="system-ui,sans-serif" font-size="12">TOP HARNESS</text>
  <text x="56" y="444" fill="#2563eb" font-family="ui-monospace,monospace" font-size="22" font-weight="700">${escXml(w.favorite_harness ?? '-')}</text>
  <text x="${Math.round(W / 2)}" y="416" fill="#4b5563" font-family="system-ui,sans-serif" font-size="12">PEAK HOUR</text>
  <text x="${Math.round(W / 2)}" y="444" fill="#111827" font-family="ui-monospace,monospace" font-size="22" font-weight="700">${w.peak_hour != null ? `${String(w.peak_hour).padStart(2, '0')}:00` : '-'}</text>
  <text x="56" y="494" fill="#4b5563" font-family="system-ui,sans-serif" font-size="12">TOP MODEL · COST · TOP TOOL</text>
  <text x="56" y="520" fill="#111827" font-family="ui-monospace,monospace" font-size="14">${escXml(`${w.top_model ?? '-'} · ${fmtCost(w.costs)} · ${topTool}`)}</text>
  <text x="56" y="${H - 48}" fill="#4b5563" font-family="ui-monospace,monospace" font-size="12">devday · local-only · zero-pii</text>
  <text x="${W - 56}" y="${H - 48}" text-anchor="end" fill="#4b5563" font-family="ui-monospace,monospace" font-size="12">${escXml(w.timezone)}</text>
</svg>`;
}

export function WrappedView({ payload }: { payload: DashboardPayload }) {
  const years = useMemo(
    () => Object.keys(payload.wrapped_by_year).sort().reverse(),
    [payload.wrapped_by_year],
  );
  const [year, setYear] = useState(years[0] ?? String(payload.current_year));
  const [ratio, setRatio] = useState<Ratio>('mobile');

  const w = payload.wrapped_by_year[year];
  if (!w) return null;

  const sizeClass =
    ratio === 'mobile'
      ? 'w-[390px] min-h-[693px]'
      : ratio === 'square'
        ? 'w-[540px] min-h-[540px]'
        : 'w-full max-w-[780px] min-h-[440px]';

  function downloadSvg() {
    const blob = new Blob([buildSvg(w, ratio)], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `devday-wrapped-${w.year}-${ratio}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function downloadPng() {
    const blob = new Blob([buildSvg(w, ratio)], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width * 2;
      canvas.height = img.height * 2;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(2, 2);
        ctx.drawImage(img, 0, 0);
      }
      URL.revokeObjectURL(url);
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `devday-wrapped-${w.year}-${ratio}.png`;
      a.click();
    };
    img.src = url;
  }

  const topTool = w.top_tools[0] ? `${w.top_tools[0].tool} (${w.top_tools[0].calls})` : '-';

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 shadow-[0_1px_2px_0_rgba(9,9,11,0.04)]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[12px] font-medium text-[var(--muted)]">Year:</span>
          <select
            value={year}
            onChange={(e) => setYear(e.target.value)}
            className="cursor-pointer rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-[12px]"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <Button active={ratio === 'mobile'} onClick={() => setRatio('mobile')}>
            Mobile 9:16
          </Button>
          <Button active={ratio === 'square'} onClick={() => setRatio('square')}>
            Square 1:1
          </Button>
          <Button active={ratio === 'wide'} onClick={() => setRatio('wide')}>
            Desktop 16:9
          </Button>
        </div>
        <div className="flex gap-2">
          <Button onClick={downloadSvg} className="inline-flex items-center gap-1.5">
            <Download className="h-3.5 w-3.5" /> SVG
          </Button>
          <Button onClick={downloadPng} className="inline-flex items-center gap-1.5">
            <Download className="h-3.5 w-3.5" /> PNG
          </Button>
        </div>
      </div>

      <div className="flex justify-center py-2">
        <article
          className={`flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-7 shadow-[0_8px_30px_rgba(9,9,11,0.06)] ${sizeClass}`}
        >
          <div>
            <div className="font-mono text-[11px] font-bold tracking-[0.1em] text-[#c2410c] uppercase">
              devday · year in review
            </div>
            <div className="mt-1 text-[46px] leading-none font-extrabold tracking-[-0.04em]">
              {w.year}
            </div>

            <div className="mt-5 border-y border-[var(--border)] py-4">
              <div className="text-[11px] font-semibold tracking-[0.07em] text-[var(--muted)] uppercase">
                Total Tokens
              </div>
              <div className="mt-1 font-mono text-[36px] font-bold tracking-[-0.03em] tabular-nums">
                {fmtTokens(tokenTotal(w.tokens))}
              </div>
              <div className="mt-1 font-mono text-[11px] tabular-nums text-[var(--muted)]">
                {w.sessions} sessions · {w.events.toLocaleString()} events · cache hit{' '}
                {(w.cache_hit_ratio * 100).toFixed(1)}%
              </div>
            </div>

            <div
              className={`mt-4 grid gap-x-4 gap-y-3 ${
                ratio === 'wide' ? 'grid-cols-4' : 'grid-cols-2'
              }`}
            >
              <Stat label="Active Days" value={String(w.active_days)} />
              <Stat label="Longest Streak" value={`${w.longest_streak} days`} />
              <Stat label="Top Harness" value={w.favorite_harness ?? '-'} />
              <Stat
                label="Peak Hour"
                value={w.peak_hour != null ? `${String(w.peak_hour).padStart(2, '0')}:00` : '-'}
              />
              <Stat label="Top Model" value={w.top_model ?? '-'} small />
              <Stat label="Cost / Credits" value={fmtCost(w.costs)} small />
              <Stat label="Busiest Day" value={w.busiest_day ?? '-'} small />
              <Stat label="Top Tool" value={topTool} small />
            </div>

            {w.by_harness.length > 0 && (
              <div className="mt-4">
                <div className="mb-1 text-[11px] font-semibold tracking-[0.07em] text-[var(--muted)] uppercase">
                  Harness Split
                </div>
                {w.by_harness.slice(0, 4).map((h, i) => (
                  <div
                    key={h.harness}
                    className="flex justify-between border-b border-[var(--border)] py-1 font-mono text-[12px] last:border-0"
                  >
                    <span>
                      <span
                        className="mr-2 inline-block h-2 w-2 rounded-full"
                        style={{ backgroundColor: harnessColor(h.harness, i) }}
                      />
                      {h.harness}
                    </span>
                    <span className="tabular-nums">{fmtTokens(tokenTotal(h.tokens))}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-5 flex justify-between border-t border-[var(--border)] pt-2.5 font-mono text-[11px] text-[var(--muted)]">
            <span>devday · local-only · zero-pii</span>
            <span>{w.timezone}</span>
          </div>
        </article>
      </div>
    </div>
  );
}

function Stat({ label, value, small }: { label: string; value: string; small?: boolean }) {
  return (
    <div>
      <div className="text-[11px] font-semibold tracking-[0.06em] text-[var(--muted)] uppercase">
        {label}
      </div>
      <div
        className={`mt-0.5 font-mono font-semibold tabular-nums ${
          small ? 'text-[12px] break-all' : 'text-[16px]'
        }`}
      >
        {value}
      </div>
    </div>
  );
}
