import { useMemo, useState } from 'react';
import { Download, Sparkles } from 'lucide-react';
import { Button } from '../components/ui/primitives';
import { fmtCostBreakdown, fmtTokens, tokenTotal } from '../lib/format';
import {
  buildWrappedSvg,
  computeMonthly12,
  getArchetypes,
  getRarityTier,
  WRAPPED_THEMES,
  type WrappedRatio,
  type WrappedThemeId,
} from '../lib/wrappedExport';
import type { DashboardPayload, WrappedSummary } from '../types/devday';

const MONTH_INITIALS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

function MiniMonthlyBars({
  monthly,
  barColor,
  emptyColor,
  labelColor,
}: {
  monthly: number[];
  barColor: string;
  emptyColor: string;
  labelColor: string;
}) {
  const max = Math.max(...monthly, 1);
  return (
    <div className="grid grid-cols-12 items-end gap-1">
      {monthly.map((v, idx) => {
        const h = v > 0 ? Math.max(8, Math.round((v / max) * 44)) : 4;
        return (
          <div key={idx} className="flex flex-col items-center gap-1">
            <div className="flex h-[46px] w-full items-end">
              <div
                className="w-full rounded-t-xs"
                style={{ height: `${h}px`, backgroundColor: v > 0 ? barColor : emptyColor }}
              />
            </div>
            <span className="font-mono text-[10px]" style={{ color: labelColor }}>
              {MONTH_INITIALS[idx]}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function BarcodeStrip({ color = '#09090b' }: { color?: string }) {
  const widths = [2, 1, 3, 1, 2, 4, 1, 2, 1, 3, 2, 1, 4, 1, 2, 1, 3, 2, 1, 2, 3, 1, 2, 4, 1, 2];
  return (
    <div className="flex h-9 w-full items-stretch justify-between gap-[2px] overflow-hidden">
      {widths.map((w, i) => (
        <span
          key={i}
          style={{
            flexGrow: w,
            backgroundColor: i % 2 === 0 ? color : 'transparent',
          }}
        />
      ))}
    </div>
  );
}

function WrappedCardContent({
  theme,
  w,
  ratio,
  monthly12,
}: {
  theme: WrappedThemeId;
  w: WrappedSummary;
  ratio: WrappedRatio;
  monthly12: number[];
}) {
  const total = tokenTotal(w.tokens);
  const totalStr = fmtTokens(total);
  const cost = fmtCostBreakdown(w.costs);
  const archetypes = getArchetypes(w);
  const rarity = getRarityTier(total);
  const peak = w.peak_hour != null ? `${String(w.peak_hour).padStart(2, '0')}:00` : '-';
  const topTool = w.top_tools[0] ? `${w.top_tools[0].tool} (${w.top_tools[0].calls})` : '-';
  const topHarnesses = w.by_harness.slice(0, 4);

  const sizeClass =
    ratio === 'mobile'
      ? 'w-[390px] min-h-[693px]'
      : ratio === 'square'
        ? 'w-[540px] min-h-[540px]'
        : 'w-full max-w-[820px] min-h-[460px]';

  // 1. POP COLLAGE (Neo-Brutalist Vibrant)
  if (theme === 'pop') {
    return (
      <article
        className={`flex flex-col justify-between rounded-2xl border-[3px] border-[#09090b] bg-[#fef08a] p-5 text-[#09090b] shadow-[6px_6px_0_#09090b] ${sizeClass}`}
      >
        <div className="space-y-3">
          <div className="flex items-start justify-between rounded-xl border-2 border-[#09090b] bg-[#2563eb] p-4 text-white shadow-[3px_3px_0_#09090b]">
            <div>
              <div className="font-mono text-[11px] font-bold tracking-[0.08em] text-[#fef08a] uppercase">
                // devday wrapped
              </div>
              <div className="mt-0.5 text-[44px] leading-none font-black tracking-[-0.04em]">
                {w.year}
              </div>
            </div>
            <div className="flex flex-col items-end gap-1">
              {archetypes.map((b, i) => (
                <span
                  key={b}
                  className={`rounded-full border-2 border-[#09090b] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#09090b] ${
                    i === 0 ? '-rotate-2 bg-[#fde047]' : 'rotate-2 bg-[#fb7185]'
                  }`}
                >
                  {b}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-xl border-2 border-[#09090b] bg-white p-4 shadow-[3px_3px_0_#09090b]">
            <div className="font-mono text-[11px] font-bold tracking-[0.06em] text-[#475569] uppercase">
              Total Tokens Shipped
            </div>
            <div className="mt-0.5 font-mono text-[42px] leading-none font-black tracking-[-0.03em] tabular-nums">
              {totalStr}
            </div>
            <div className="mt-1.5 font-mono text-[11px] font-medium text-[#334155]">
              {w.sessions.toLocaleString()} sessions · {(w.cache_hit_ratio * 100).toFixed(1)}% cache ·{' '}
              {cost.primary}
            </div>
          </div>

          <div className={`grid gap-2.5 ${ratio === 'wide' ? 'grid-cols-4' : 'grid-cols-2'}`}>
            <div className="rounded-xl border-2 border-[#09090b] bg-[#fb7185] p-3 shadow-[3px_3px_0_#09090b]">
              <div className="font-mono text-[11px] font-bold uppercase">Active Days</div>
              <div className="mt-0.5 font-mono text-[22px] font-black">{w.active_days}</div>
            </div>
            <div className="rounded-xl border-2 border-[#09090b] bg-[#93c5fd] p-3 shadow-[3px_3px_0_#09090b]">
              <div className="font-mono text-[11px] font-bold uppercase">Best Streak</div>
              <div className="mt-0.5 font-mono text-[22px] font-black">{w.longest_streak}d</div>
            </div>
            <div className="rounded-xl border-2 border-[#09090b] bg-[#86efac] p-3 shadow-[3px_3px_0_#09090b]">
              <div className="font-mono text-[11px] font-bold uppercase">Top Harness</div>
              <div className="mt-0.5 truncate font-mono text-[16px] font-black">
                {w.favorite_harness ?? '-'}
              </div>
            </div>
            <div className="rounded-xl border-2 border-[#09090b] bg-white p-3 shadow-[3px_3px_0_#09090b]">
              <div className="font-mono text-[11px] font-bold uppercase">Peak Hour</div>
              <div className="mt-0.5 font-mono text-[22px] font-black">{peak}</div>
            </div>
          </div>

          <div className="rounded-xl border-2 border-[#09090b] bg-white p-3.5 shadow-[3px_3px_0_#09090b]">
            <div className="mb-2 flex items-center justify-between font-mono text-[11px] font-bold uppercase">
              <span>12-Month Pulse</span>
              <span>{w.top_model ?? '-'}</span>
            </div>
            <MiniMonthlyBars
              monthly={monthly12}
              barColor="#2563eb"
              emptyColor="#e2e8f0"
              labelColor="#09090b"
            />
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between font-mono text-[11px] font-bold">
          <span>devday · zero-pii</span>
          <span>{w.timezone}</span>
        </div>
      </article>
    );
  }

  // 2. DEV RECEIPT (Thermal Paper Print)
  if (theme === 'receipt') {
    return (
      <article
        className={`flex flex-col justify-between rounded-xl border border-[#cbd5e1] bg-[#ffffff] p-6 font-mono text-[#09090b] shadow-[0_12px_32px_rgba(15,23,42,0.10)] ${sizeClass}`}
      >
        <div>
          <div className="text-center">
            <div className="text-[20px] font-black tracking-[0.06em]">DEVDAY STORE</div>
            <div className="mt-0.5 text-[11px] text-[#64748b]">
              ORDER #{w.year}-WRAPPED · {w.timezone}
            </div>
            <div className="mt-0.5 text-[11px] text-[#64748b]">LOCAL-ONLY · ZERO-PII RECEIPT</div>
          </div>

          <div className="my-4 border-t border-dashed border-[#94a3b8]" />

          <div className="flex justify-between text-[11px] font-bold text-[#64748b]">
            <span>ITEM</span>
            <span>QTY / VALUE</span>
          </div>

          <div className="mt-2 space-y-1.5 text-[12px]">
            {topHarnesses.map((h) => (
              <div key={h.harness} className="flex justify-between gap-2">
                <span className="truncate">{h.harness.toUpperCase()}</span>
                <span className="shrink-0 font-bold tabular-nums">
                  {fmtTokens(tokenTotal(h.tokens))}
                </span>
              </div>
            ))}
          </div>

          <div className="my-4 border-t border-dashed border-[#94a3b8]" />

          <div className="space-y-1.5 text-[12px]">
            <div className="flex justify-between">
              <span className="text-[#475569]">SESSIONS / EVENTS</span>
              <span className="font-semibold tabular-nums">
                {w.sessions} / {w.events.toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#475569]">ACTIVE / STREAK</span>
              <span className="font-semibold tabular-nums">
                {w.active_days}d / {w.longest_streak}d
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#475569]">CACHE HIT / PEAK</span>
              <span className="font-semibold tabular-nums">
                {(w.cache_hit_ratio * 100).toFixed(1)}% / {peak}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#475569]">TOP MODEL</span>
              <span className="max-w-[180px] truncate font-semibold">{w.top_model ?? '-'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#475569]">TOP TOOL</span>
              <span className="max-w-[180px] truncate font-semibold">{topTool}</span>
            </div>
          </div>

          <div className="my-4 border-t-2 border-dashed border-[#09090b]" />

          <div className="flex items-baseline justify-between">
            <span className="text-[14px] font-bold">TOTAL TOKENS</span>
            <span className="text-[30px] font-black tracking-[-0.03em] text-[#2563eb] tabular-nums">
              {totalStr}
            </span>
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-[#475569]">
            <span>EST. API VALUE</span>
            <span className="font-bold text-[#09090b]">{cost.primary}</span>
          </div>
        </div>

        <div className="mt-6 space-y-2.5">
          <div className="border-t border-dashed border-[#94a3b8] pt-4">
            <BarcodeStrip color="#09090b" />
          </div>
          <div className="text-center text-[11px] tracking-[0.12em] text-[#64748b]">
            *** THANK YOU FOR SHIPPING ***
          </div>
        </div>
      </article>
    );
  }

  // 3. BOARDING PASS (Airline Ticket with Tear Line)
  if (theme === 'boarding') {
    return (
      <article
        className={`flex flex-col justify-between overflow-hidden rounded-2xl border border-[#bfdbfe] bg-white text-[#09090b] shadow-[0_14px_34px_rgba(37,99,235,0.12)] ${sizeClass}`}
      >
        <div className="bg-[#2563eb] px-6 py-5 text-white">
          <div className="flex items-center justify-between font-mono text-[11px] tracking-[0.1em] text-[#dbeafe] uppercase">
            <span>// devday air · boarding pass</span>
            <span>class: {archetypes[0] ?? 'builder'}</span>
          </div>
          <div className="mt-3 flex items-center justify-between">
            <div>
              <div className="font-mono text-[11px] text-[#bfdbfe]">DEPART</div>
              <div className="font-mono text-[26px] font-extrabold">{w.year}-01</div>
            </div>
            <div className="font-mono text-[18px] text-[#93c5fd]">✈ ———</div>
            <div className="text-right">
              <div className="font-mono text-[11px] text-[#bfdbfe]">ARRIVE</div>
              <div className="font-mono text-[26px] font-extrabold">{w.year}-12</div>
            </div>
          </div>
        </div>

        <div className="flex-1 px-6 py-5">
          <div className="flex items-baseline justify-between">
            <div>
              <div className="text-[11px] font-semibold tracking-[0.06em] text-[#64748b] uppercase">
                Total Distance (Tokens)
              </div>
              <div className="mt-0.5 font-mono text-[38px] leading-none font-extrabold text-[#1d4ed8] tabular-nums">
                {totalStr}
              </div>
            </div>
            <div className="text-right font-mono text-[11px] text-[#475569]">
              <div>{w.sessions} sess</div>
              <div>{(w.cache_hit_ratio * 100).toFixed(1)}% cache</div>
            </div>
          </div>

          <div className={`mt-5 grid gap-3 ${ratio === 'wide' ? 'grid-cols-4' : 'grid-cols-2'}`}>
            <div className="rounded-xl bg-[#f8fafc] p-2.5">
              <div className="text-[11px] text-[#64748b]">GATE (HARNESS)</div>
              <div className="truncate font-mono text-[14px] font-bold text-[#09090b]">
                {w.favorite_harness ?? '-'}
              </div>
            </div>
            <div className="rounded-xl bg-[#f8fafc] p-2.5">
              <div className="text-[11px] text-[#64748b]">PEAK FLIGHT</div>
              <div className="font-mono text-[14px] font-bold text-[#09090b]">{peak}</div>
            </div>
            <div className="rounded-xl bg-[#f8fafc] p-2.5">
              <div className="text-[11px] text-[#64748b]">ACTIVE / STREAK</div>
              <div className="font-mono text-[14px] font-bold text-[#09090b]">
                {w.active_days}d / {w.longest_streak}d
              </div>
            </div>
            <div className="rounded-xl bg-[#f8fafc] p-2.5">
              <div className="text-[11px] text-[#64748b]">EST. FARE</div>
              <div className="font-mono text-[14px] font-bold text-[#09090b]">{cost.primary}</div>
            </div>
          </div>

          <div className="mt-4">
            <MiniMonthlyBars
              monthly={monthly12}
              barColor="#2563eb"
              emptyColor="#e2e8f0"
              labelColor="#64748b"
            />
          </div>
        </div>

        <div className="relative border-t-2 border-dashed border-[#cbd5e1] bg-[#f8fafc] px-6 py-4">
          <span className="absolute -top-3 -left-3 h-6 w-6 rounded-full border border-[#bfdbfe] bg-[var(--bg)]" />
          <span className="absolute -top-3 -right-3 h-6 w-6 rounded-full border border-[#bfdbfe] bg-[var(--bg)]" />
          <BarcodeStrip color="#0f172a" />
          <div className="mt-2 flex justify-between font-mono text-[11px] text-[#64748b]">
            <span className="truncate">{w.top_model ?? '-'}</span>
            <span>{w.timezone}</span>
          </div>
        </div>
      </article>
    );
  }

  // 4. COLLECTOR / STAT CARD (TCG / RPG Vibe)
  if (theme === 'collector') {
    const cachePct = Math.round(w.cache_hit_ratio * 100);
    const activePct = Math.min(100, Math.round((w.active_days / 365) * 100));
    const streakPct = Math.min(100, Math.round((w.longest_streak / 60) * 100));
    return (
      <article
        className={`flex flex-col justify-between rounded-2xl border-2 border-[#38bdf8] bg-[#0b1120] p-5 text-[#f8fafc] shadow-[0_16px_40px_rgba(2,132,199,0.28)] ${sizeClass}`}
      >
        <div>
          <div className="flex items-center justify-between rounded-xl border border-[#1e3a5f] bg-[#111c33] px-3.5 py-2">
            <span className="font-mono text-[11px] font-bold tracking-[0.08em] text-[#38bdf8]">
              {rarity}
            </span>
            <span className="font-mono text-[12px] font-bold text-[#f8fafc]">#{w.year}</span>
          </div>

          <div className="mt-3 rounded-xl border border-[#1e3a5f] bg-[#0f172a] p-4">
            <div className="flex items-baseline justify-between">
              <div>
                <div className="text-[11px] tracking-[0.06em] text-[#94a3b8] uppercase">
                  Power Output
                </div>
                <div className="font-mono text-[38px] leading-tight font-black text-[#38bdf8] tabular-nums">
                  {totalStr}
                </div>
              </div>
              <div className="text-right font-mono text-[11px] text-[#94a3b8]">
                <div className="font-semibold text-[#f8fafc]">{w.favorite_harness ?? '-'}</div>
                <div>{cost.primary}</div>
              </div>
            </div>
            <div className="mt-3">
              <MiniMonthlyBars
                monthly={monthly12}
                barColor="#38bdf8"
                emptyColor="#1e293b"
                labelColor="#94a3b8"
              />
            </div>
          </div>

          <div className="mt-3 space-y-2.5 rounded-xl border border-[#1e293b] bg-[#111827] p-4 font-mono text-[11px]">
            {[
              { lbl: 'CACHE EFFICIENCY', val: `${cachePct}%`, pct: cachePct },
              { lbl: 'YEARLY CONSISTENCY', val: `${w.active_days} days`, pct: activePct },
              { lbl: 'STREAK POWER', val: `${w.longest_streak} days`, pct: streakPct },
            ].map((s) => (
              <div key={s.lbl}>
                <div className="mb-1 flex justify-between text-[#cbd5e1]">
                  <span>{s.lbl}</span>
                  <span className="font-bold text-[#38bdf8]">{s.val}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#1e293b]">
                  <div className="h-full rounded-full bg-[#38bdf8]" style={{ width: `${s.pct}%` }} />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {archetypes.map((b) => (
              <span
                key={b}
                className="rounded-full border border-[#38bdf8]/40 bg-[#0ea5e9]/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#7dd3fc]"
              >
                {b}
              </span>
            ))}
            <span className="rounded-full border border-[#334155] bg-[#1e293b] px-2.5 py-0.5 font-mono text-[11px] text-[#cbd5e1]">
              peak {peak}
            </span>
          </div>
        </div>

        <div className="mt-4 flex justify-between border-t border-[#1e293b] pt-2.5 font-mono text-[11px] text-[#94a3b8]">
          <span className="truncate">{w.top_model ?? '-'}</span>
          <span>devday · zero-pii</span>
        </div>
      </article>
    );
  }

  // 5. TERMINAL / NEOFETCH
  if (theme === 'terminal') {
    return (
      <article
        className={`flex flex-col justify-between overflow-hidden rounded-2xl border border-[#1e293b] bg-[#0b0f17] font-mono text-[#e2e8f0] shadow-[0_16px_40px_rgba(0,0,0,0.35)] ${sizeClass}`}
      >
        <div className="flex items-center justify-between border-b border-[#1e293b] bg-[#111827] px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#ef4444]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#f59e0b]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#22c55e]" />
          </div>
          <span className="text-[11px] text-[#94a3b8]">devday — zsh</span>
          <span className="text-[11px] text-[#64748b]">{w.year}</span>
        </div>

        <div className="flex-1 space-y-3 p-5 text-[12px]">
          <div className="text-[#22c55e]">
            $ <span className="text-[#f8fafc]">devday wrapped {w.year} --fetch</span>
          </div>

          <div className="rounded-xl border border-[#1e293b] bg-[#0f172a] p-3.5">
            <div className="text-[11px] text-[#38bdf8]">// total_tokens</div>
            <div className="mt-0.5 text-[36px] leading-none font-bold text-[#f8fafc] tabular-nums">
              {totalStr}
            </div>
            <div className="mt-3">
              <MiniMonthlyBars
                monthly={monthly12}
                barColor="#22c55e"
                emptyColor="#1e293b"
                labelColor="#64748b"
              />
            </div>
          </div>

          <div className="space-y-1 text-[12px]">
            {[
              ['sessions', `${w.sessions.toLocaleString()} (${w.events.toLocaleString()} events)`],
              ['cache_hit', `${(w.cache_hit_ratio * 100).toFixed(1)}%`],
              ['est_value', cost.primary],
              ['active_days', `${w.active_days}d (streak ${w.longest_streak}d)`],
              ['top_harness', w.favorite_harness ?? '-'],
              ['top_model', w.top_model ?? '-'],
              ['peak_hour', peak],
              ['top_tool', topTool],
            ].map(([k, v]) => (
              <div key={k} className="flex gap-2">
                <span className="w-24 shrink-0 text-[#38bdf8]">{k}</span>
                <span className="text-[#64748b]">:</span>
                <span className="truncate text-[#f8fafc]">{v}</span>
              </div>
            ))}
          </div>

          <div className="flex gap-1.5 pt-2">
            {['#1d4ed8', '#2563eb', '#3b82f6', '#22c55e', '#f59e0b', '#f8fafc'].map((c) => (
              <span key={c} className="h-3.5 w-6 rounded-xs" style={{ backgroundColor: c }} />
            ))}
          </div>
        </div>

        <div className="flex justify-between border-t border-[#1e293b] px-5 py-2.5 text-[11px] text-[#64748b]">
          <span>devday · local-only</span>
          <span>{w.timezone}</span>
        </div>
      </article>
    );
  }

  // 6. SWISS POSTER (Cobalt Blue Bold Graphic)
  if (theme === 'swiss') {
    return (
      <article
        className={`flex flex-col justify-between rounded-2xl bg-[#1d4ed8] p-7 text-white shadow-[0_18px_40px_rgba(29,78,216,0.32)] ${sizeClass}`}
      >
        <div>
          <div className="flex items-center justify-between border-b border-white/30 pb-3 font-mono text-[11px] tracking-[0.1em] uppercase">
            <span>// devday</span>
            <span>{archetypes.join(' / ') || 'YEAR IN REVIEW'}</span>
          </div>

          <div className="mt-4 flex items-end justify-between gap-2">
            <div className="text-[74px] leading-[0.88] font-black tracking-[-0.05em]">{w.year}</div>
            <div className="text-right font-mono text-[12px] text-[#dbeafe]">
              <div>{w.active_days} ACTIVE DAYS</div>
              <div>{w.longest_streak}D STREAK</div>
            </div>
          </div>

          <div className="mt-6 border-y border-white/30 py-4">
            <div className="font-mono text-[11px] tracking-[0.08em] text-[#bfdbfe] uppercase">
              Total Tokens
            </div>
            <div className="mt-1 font-mono text-[44px] leading-none font-black tabular-nums">
              {totalStr}
            </div>
            <div className="mt-2 font-mono text-[12px] text-[#dbeafe]">
              {w.sessions.toLocaleString()} sessions · {(w.cache_hit_ratio * 100).toFixed(1)}% cache ·{' '}
              {cost.primary}
            </div>
          </div>

          <div className="mt-4">
            <MiniMonthlyBars
              monthly={monthly12}
              barColor="#ffffff"
              emptyColor="rgba(255,255,255,0.22)"
              labelColor="#dbeafe"
            />
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 font-mono text-[12px]">
            <div>
              <div className="text-[11px] text-[#bfdbfe]">HARNESS</div>
              <div className="truncate text-[16px] font-bold">{w.favorite_harness ?? '-'}</div>
            </div>
            <div>
              <div className="text-[11px] text-[#bfdbfe]">PEAK HOUR</div>
              <div className="text-[16px] font-bold">{peak}</div>
            </div>
            <div className="col-span-2">
              <div className="text-[11px] text-[#bfdbfe]">TOP MODEL</div>
              <div className="truncate text-[14px] font-bold">{w.top_model ?? '-'}</div>
            </div>
          </div>
        </div>

        <div className="mt-5 flex justify-between border-t border-white/30 pt-3 font-mono text-[11px] text-[#dbeafe]">
          <span>LOCAL-ONLY · ZERO-PII</span>
          <span>{w.timezone}</span>
        </div>
      </article>
    );
  }

  // 7. BLUEPRINT SPEC (Engineering Sheet)
  if (theme === 'blueprint') {
    return (
      <article
        className={`relative flex flex-col justify-between rounded-2xl border-2 border-[#38bdf8]/60 bg-[#0f2942] p-6 font-mono text-[#e0f2fe] shadow-[0_16px_40px_rgba(15,41,66,0.38)] ${sizeClass}`}
        style={{
          backgroundImage:
            'linear-gradient(rgba(56,189,248,0.09) 1px, transparent 1px), linear-gradient(90deg, rgba(56,189,248,0.09) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      >
        <div>
          <div className="flex items-center justify-between border-b border-[#38bdf8]/40 pb-2 text-[11px] text-[#7dd3fc]">
            <span>SPEC SHEET // DEVDAY-{w.year}</span>
            <span>SCALE 1:1</span>
          </div>

          <div className="mt-4">
            <div className="text-[11px] text-[#7dd3fc]">PRIMARY METRIC [TOKENS]</div>
            <div className="mt-0.5 text-[44px] leading-none font-bold text-white tabular-nums">
              {totalStr}
            </div>
            <div className="mt-1.5 text-[11px] text-[#bae6fd]">
              SESS={w.sessions} · EV={w.events.toLocaleString()} · CACHE=
              {(w.cache_hit_ratio * 100).toFixed(1)}% · VAL={cost.primary}
            </div>
          </div>

          <div className="mt-5 border border-[#38bdf8]/40 bg-[#0c2238]/70 p-3">
            <div className="mb-2 text-[11px] text-[#7dd3fc]">FIG 1. MONTHLY DISTRIBUTION</div>
            <MiniMonthlyBars
              monthly={monthly12}
              barColor="#38bdf8"
              emptyColor="rgba(56,189,248,0.2)"
              labelColor="#7dd3fc"
            />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 text-[12px]">
            <div className="border border-[#38bdf8]/35 p-2.5">
              <div className="text-[10px] text-[#7dd3fc]">ACTIVE / STREAK</div>
              <div className="font-bold text-white">
                {w.active_days}d / {w.longest_streak}d
              </div>
            </div>
            <div className="border border-[#38bdf8]/35 p-2.5">
              <div className="text-[10px] text-[#7dd3fc]">PEAK HOUR</div>
              <div className="font-bold text-white">{peak}</div>
            </div>
            <div className="border border-[#38bdf8]/35 p-2.5">
              <div className="text-[10px] text-[#7dd3fc]">TOP HARNESS</div>
              <div className="truncate font-bold text-white">{w.favorite_harness ?? '-'}</div>
            </div>
            <div className="border border-[#38bdf8]/35 p-2.5">
              <div className="text-[10px] text-[#7dd3fc]">TOP MODEL</div>
              <div className="truncate font-bold text-white">{w.top_model ?? '-'}</div>
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 border border-[#38bdf8]/50 bg-[#0c2238] text-[10px]">
          <div className="border-r border-[#38bdf8]/40 p-2">
            <div className="text-[#7dd3fc]">PROJECT</div>
            <div className="font-bold text-white">DEVDAY</div>
          </div>
          <div className="border-r border-[#38bdf8]/40 p-2">
            <div className="text-[#7dd3fc]">PRIVACY</div>
            <div className="font-bold text-white">ZERO-PII</div>
          </div>
          <div className="p-2">
            <div className="text-[#7dd3fc]">TZ / REV</div>
            <div className="truncate font-bold text-white">
              {w.timezone} · {w.year}
            </div>
          </div>
        </div>
      </article>
    );
  }

  // 8. OBSIDIAN BENTO (Dark Modern)
  return (
    <article
      className={`flex flex-col justify-between rounded-2xl border border-[#27272a] bg-[#09090b] p-6 text-[#f8fafc] shadow-[0_18px_40px_rgba(0,0,0,0.38)] ${sizeClass}`}
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="font-mono text-[11px] font-bold tracking-[0.08em] text-[#3b82f6] uppercase">
              // devday wrapped
            </div>
            <div className="text-[40px] leading-none font-extrabold tracking-[-0.04em]">
              {w.year}
            </div>
          </div>
          <div className="flex flex-wrap justify-end gap-1.5">
            {archetypes.map((b) => (
              <span
                key={b}
                className="rounded-full border border-[#27272a] bg-[#18181b] px-2.5 py-0.5 font-mono text-[11px] text-[#93c5fd]"
              >
                {b}
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#27272a] bg-[#111318] p-4">
          <div className="text-[11px] font-medium text-[#94a3b8]">Total Tokens</div>
          <div className="mt-0.5 font-mono text-[40px] leading-none font-bold tracking-[-0.03em] tabular-nums">
            {totalStr}
          </div>
          <div className="mt-1.5 font-mono text-[11px] text-[#94a3b8]">
            {w.sessions.toLocaleString()} sessions · {(w.cache_hit_ratio * 100).toFixed(1)}% cache ·{' '}
            {cost.primary}
          </div>
        </div>

        <div className={`grid gap-2.5 ${ratio === 'wide' ? 'grid-cols-4' : 'grid-cols-2'}`}>
          <div className="rounded-xl border border-[#27272a] bg-[#111318] p-3">
            <div className="text-[11px] text-[#94a3b8]">Active Days</div>
            <div className="mt-0.5 font-mono text-[18px] font-bold">{w.active_days}</div>
          </div>
          <div className="rounded-xl border border-[#27272a] bg-[#111318] p-3">
            <div className="text-[11px] text-[#94a3b8]">Longest Streak</div>
            <div className="mt-0.5 font-mono text-[18px] font-bold">{w.longest_streak}d</div>
          </div>
          <div className="rounded-xl border border-[#27272a] bg-[#111318] p-3">
            <div className="text-[11px] text-[#94a3b8]">Top Harness</div>
            <div className="mt-0.5 truncate font-mono text-[15px] font-bold text-[#60a5fa]">
              {w.favorite_harness ?? '-'}
            </div>
          </div>
          <div className="rounded-xl border border-[#27272a] bg-[#111318] p-3">
            <div className="text-[11px] text-[#94a3b8]">Peak Hour</div>
            <div className="mt-0.5 font-mono text-[18px] font-bold">{peak}</div>
          </div>
        </div>

        <div className="rounded-xl border border-[#27272a] bg-[#111318] p-3.5">
          <div className="mb-2 flex justify-between font-mono text-[11px] text-[#94a3b8]">
            <span>Monthly Rhythm</span>
            <span className="truncate text-[#f8fafc]">{w.top_model ?? '-'}</span>
          </div>
          <MiniMonthlyBars
            monthly={monthly12}
            barColor="#3b82f6"
            emptyColor="#27272a"
            labelColor="#71717a"
          />
        </div>
      </div>

      <div className="mt-4 flex justify-between border-t border-[#27272a] pt-2.5 font-mono text-[11px] text-[#71717a]">
        <span>devday · local-only · zero-pii</span>
        <span>{w.timezone}</span>
      </div>
    </article>
  );
}

export function WrappedView({ payload }: { payload: DashboardPayload }) {
  const years = useMemo(
    () => Object.keys(payload.wrapped_by_year).sort().reverse(),
    [payload.wrapped_by_year],
  );
  const [year, setYear] = useState(years[0] ?? String(payload.current_year));
  const [ratio, setRatio] = useState<WrappedRatio>('mobile');
  const [theme, setTheme] = useState<WrappedThemeId>('pop');

  const w = payload.wrapped_by_year[year];
  const monthly12 = useMemo(() => computeMonthly12(payload.by_year[year]), [payload.by_year, year]);

  if (!w) return null;

  function downloadSvg() {
    const svg = buildWrappedSvg(theme, w, ratio, monthly12);
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `devday-wrapped-${w.year}-${theme}-${ratio}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function downloadPng() {
    const svg = buildWrappedSvg(theme, w, ratio, monthly12);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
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
      a.download = `devday-wrapped-${w.year}-${theme}-${ratio}.png`;
      a.click();
    };
    img.src = url;
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--ink)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" /> Wrapped Studio
            </span>
            <select
              aria-label="Wrapped year"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-[12px] text-[var(--ink)]"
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
            <Button active onClick={downloadPng} className="inline-flex items-center gap-1.5">
              <Download className="h-3.5 w-3.5" /> PNG
            </Button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[var(--border)] pt-3">
          {WRAPPED_THEMES.map((t) => {
            const active = theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTheme(t.id)}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-all ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-muted)]'
                }`}
              >
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full border border-black/15"
                  style={{ backgroundColor: t.swatch }}
                />
                <span>{t.name}</span>
                <span className="font-mono text-[11px] text-[var(--muted)]">{t.tag}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex justify-center py-2">
        <WrappedCardContent theme={theme} w={w} ratio={ratio} monthly12={monthly12} />
      </div>
    </div>
  );
}
